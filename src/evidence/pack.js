'use strict';

/**
 * Evidence Pack v2 (v8.0 E1; schema v2 adds a published schema URL, per-file
 * multi-factor risk labels, measured test-discovery provenance, and generator
 * identity — all additive over v1).
 *
 * A deterministic, machine-consumable signature-and-evidence map. Replaces the
 * "paste this into your prompt" workflow with a byte-stable JSON artifact that
 * an agent or CI can ingest directly — every entry anchored to a real file,
 * symbol, and line range. The published schema lives at
 * docs-vp/public/schemas/evidence-pack-2.json (sigmap.io/schemas/).
 *
 * Composed entirely from shipped zero-dep modules:
 *   - retrieval/ranker        → ranked files, scores, signals
 *   - extractors/line-anchor  → `:start-end` suffix parsing (sourceLines)
 *   - security/scanner        → secret redaction of symbols
 *   - map/knowledge-map       → relatedTests view over the store's tests edges
 *   - crypto (node builtin)    → sha256 grounding hash
 *
 * Determinism: the pack carries NO wall-clock timestamp. Given an unchanged
 * repository, `buildEvidencePack` returns a byte-identical object, and
 * `grounding.contextHash` is stable. This is the point — the pack is auditable.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const { buildSigIndex, rank, detectIntent } = require('../retrieval/ranker');
const { scan } = require('../security/scanner');

const SCHEMA_VERSION = '2.0';
const SCHEMA_URL = 'https://sigmap.io/schemas/evidence-pack-2.json';
const DEFAULT_BUDGET = 6000;
const DEFAULT_TOP = 12;

// Measured accuracy of the stem-affix test-discovery method (C2). Constants
// are sourced from the committed benchmarks/reports/test-discovery.json and
// guarded by a test that fails on drift — re-run `npm run
// benchmark:test-discovery` and update together, never hand-invent.
const TEST_DISCOVERY = {
  method: 'stem-affix-match',
  measured: { f1: 0.974, precision: 0.964, recall: 0.985, pairs: 2926, repos: 13 },
  benchmark: 'npm run benchmark:test-discovery',
};

const GENERATED_RE = /(^|\/)(dist|build|out|vendor|node_modules)\/|\.(generated|min|bundle)\.|\.(pb|_pb)\.|\.pb\.go$|_pb2\.py$/;
const TEST_RE = /(^|\/)(tests?|__tests__|spec|specs)\/|\.(test|spec)\.[a-z]+$|(^|\/)test_[^/]+\.py$|_test\.(go|py|rb)$/;
const CONFIG_RE = /\.(json|ya?ml|toml|ini|conf|config|properties|env)$|(^|\/)(\.?[a-z]+rc)$|\.config\.[a-z]+$/i;
// DB migrations: framework dirs (Rails/Alembic/Prisma), Flyway `V1__x.sql`,
// timestamped migration files, and `*_migration.*` naming.
const MIGRATION_RE = /(^|\/)(migrations?|alembic\/versions|prisma\/migrations)(\/|$)|(^|\/)db\/migrate\/|(^|\/)V\d+(_\d+)*__[^/]+\.(sql|java)$|(^|\/)\d{8,}[_-][^/]+\.(sql|rb|py|js|ts)$|[._-]migration[s]?[._-]/i;
const PAYMENT_RE = /(^|\/|[._-])(payment|payments|billing|checkout|invoice|invoicing|subscription|stripe|paypal|braintree|charge|refund|payout)([._-]|\/|$)/i;
const AUTH_RE = /(^|\/|[._-])(auth|authn|authz|login|logout|signin|signup|password|passwd|session|oauth|jwt|permission|permissions|acl|rbac|credential|credentials)([._-]|\/|$)/i;
const SECURITY_RE = /(^|\/|[._-])(secret|secrets|crypto|cipher|encrypt|decrypt|token|signing|keystore|vault)([._-]|\/|$)/i;
// Public API surface: `api/` dirs, `public-api`, and module barrel entrypoints.
const PUBLIC_API_RE = /(^|\/)api(\/|$)|(^|\/)public[-_]?api(\/|$)|(^|\/)index\.(js|ts|mjs|cjs)$/i;

/**
 * Split a signature's `  :start-end` line anchor from its symbol text.
 * @param {string} sig
 * @returns {{ symbol: string, start: number|null, end: number|null }}
 */
function parseAnchor(sig) {
  const m = /\s*:(\d+)-(\d+)\s*$/.exec(sig);
  if (!m) return { symbol: sig.trim(), start: null, end: null };
  return {
    symbol: sig.slice(0, m.index).trim(),
    start: parseInt(m[1], 10),
    end: parseInt(m[2], 10),
  };
}

/**
 * Classify a file into a risk label (C3, v8.5). Path-based, deterministic.
 * Precedence is strict, most-specific-risk first: a migration touching payments
 * is labeled `migration` (a schema change is the dominant risk), payment/auth
 * outrank the generic `security` bucket, and `config`/`public-api` resolve
 * before the `source` fallback. `test`/`generated` semantics are preserved so
 * existing consumers (findRelatedTests, verifier) keep working.
 * @param {string} relPath
 * @returns {'generated'|'test'|'migration'|'payment'|'auth'|'security'|'config'|'public-api'|'source'}
 */
function riskLabelFor(relPath) {
  return riskFactorsFor(relPath)[0];
}

/**
 * Every risk category a file matches, in the same strict precedence order
 * riskLabelFor uses (schema v2). Where v1 collapsed a migration touching
 * payments to `migration`, the factors list carries both. Always non-empty:
 * a file matching nothing is `['source']`.
 * @param {string} relPath
 * @returns {string[]}
 */
function riskFactorsFor(relPath) {
  const p = relPath.replace(/\\/g, '/');
  const factors = [];
  if (GENERATED_RE.test(p)) factors.push('generated');
  if (TEST_RE.test(p)) factors.push('test');
  if (MIGRATION_RE.test(p)) factors.push('migration');
  if (PAYMENT_RE.test(p)) factors.push('payment');
  if (AUTH_RE.test(p)) factors.push('auth');
  if (SECURITY_RE.test(p)) factors.push('security');
  if (CONFIG_RE.test(p)) factors.push('config');
  if (PUBLIC_API_RE.test(p)) factors.push('public-api');
  return factors.length ? factors : ['source'];
}

/** Filename stem (basename minus the first extension chain). */
function stemOf(relPath) {
  const base = path.basename(relPath);
  return base.replace(/\.[^.]+$/, '').replace(/\.(test|spec)$/i, '');
}

/**
 * Infer the implementation stem a test file targets, by stripping the
 * conventional test affixes across languages (measured in the C2 benchmark):
 *   foo.test.js / foo.spec.ts    → foo   (JS/TS)
 *   test_foo.py                  → foo   (Python / pytest)
 *   foo_test.go / foo_test.py    → foo   (Go, unittest)
 *   FooTest.java / BarSpec.scala → Foo   (JVM, PascalCase)
 * @param {string} relPath
 * @returns {string}
 */
function testTargetStem(relPath) {
  let s = stemOf(relPath);               // strips ext + trailing .test/.spec
  s = s.replace(/^test[_-]/i, '');       // Python: test_foo
  s = s.replace(/[_-]test$/i, '');       // Go / unittest: foo_test
  s = s.replace(/(Tests?|Specs?)$/, ''); // JVM PascalCase: FooTest, BarSpec
  return s;
}

/**
 * Impl→test discovery (C2, v8.5). Matches test files back to their
 * implementation by normalizing conventional test affixes, so JS/TS, Python,
 * Go, and JVM naming conventions all resolve. Deterministic; accuracy is
 * measured by `scripts/run-test-discovery-benchmark.mjs`.
 * @param {string} relPath
 * @param {string[]} allFiles  - universe of indexed files (relative paths)
 * @returns {string[]}
 */
function findRelatedTests(relPath, allFiles) {
  if (riskLabelFor(relPath) === 'test') return [];
  const stem = stemOf(relPath).toLowerCase();
  if (!stem) return [];
  const out = [];
  for (const f of allFiles) {
    if (f === relPath) continue;
    if (riskLabelFor(f) !== 'test') continue;
    if (testTargetStem(f).toLowerCase() === stem) out.push(f);
  }
  return out.sort();
}

/**
 * `findRelatedTests` for many lookups against one universe: the same stem rule,
 * indexed once instead of rescanned per file. `lookup(relPath)` returns exactly
 * what `findRelatedTests(relPath, allFiles)` would — pinned by a test over this
 * repo's own files, so the two cannot drift.
 * @param {string[]} allFiles - universe of files (relative paths)
 * @returns {(relPath: string) => string[]}
 */
function relatedTestsIndex(allFiles) {
  const byStem = new Map();
  for (const f of allFiles) {
    if (riskLabelFor(f) !== 'test') continue;
    const key = testTargetStem(f).toLowerCase();
    if (!byStem.has(key)) byStem.set(key, []);
    byStem.get(key).push(f);
  }
  return function lookup(relPath) {
    if (riskLabelFor(relPath) === 'test') return [];
    const stem = stemOf(relPath).toLowerCase();
    if (!stem) return [];
    return (byStem.get(stem) || []).filter((f) => f !== relPath).sort();
  };
}

/** Map a ranker `signals` object into a short human-readable reason string. */
function reasonFor(signals) {
  if (!signals) return 'ranked match';
  const parts = [];
  if (signals.symbolMatch > 0) parts.push('symbol-name match');
  if (signals.exactToken > 0) parts.push('exact token match');
  if (signals.prefixMatch > 0) parts.push('prefix match');
  if (signals.pathMatch > 0) parts.push('path match');
  if (signals.graphBoost > 0) parts.push('dependency-graph neighbor');
  if (signals.recencyBoost > 1) parts.push('recently changed');
  if (signals.learnedWeights && signals.learnedWeights !== 1) parts.push('learned weight');
  return parts.length ? parts.join('; ') : 'ranked match';
}

/** Token estimate for a signature block (matches the ranker's heuristic). */
function sigTokens(sigs) {
  return Math.ceil(sigs.join('\n').length / 4);
}

/**
 * Stable stringify with recursively sorted object keys, for hashing.
 * @param {*} value
 * @returns {string}
 */
function canonicalize(value) {
  return JSON.stringify(sortKeys(value));
}

function sortKeys(value) {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value && typeof value === 'object') {
    const out = {};
    for (const k of Object.keys(value).sort()) out[k] = sortKeys(value[k]);
    return out;
  }
  return value;
}

/**
 * Build an Evidence Pack for a query.
 *
 * @param {string} query
 * @param {string} cwd
 * @param {object} [opts]
 * @param {number} [opts.budget=6000]      - token budget for included files
 * @param {number} [opts.top=12]           - max ranked files to consider
 * @param {Map<string,string[]>} [opts.sigIndex] - pre-built index (else built from cwd)
 * @param {object} [opts.map]             - pre-loaded knowledge map (else loaded from cwd)
 * @returns {object} Evidence Pack v1
 */
function buildEvidencePack(query, cwd, opts = {}) {
  const budget = Number.isFinite(opts.budget) ? opts.budget : DEFAULT_BUDGET;
  const top = Number.isFinite(opts.top) ? opts.top : DEFAULT_TOP;

  const sigIndex = opts.sigIndex instanceof Map ? opts.sigIndex : buildSigIndex(cwd);
  const intent = detectIntent(query);
  const allFiles = Array.from(sigIndex.keys());

  // An injected index is not this repository's: its words are not built from `cwd` (as the map below is not).
  const bodyWords = opts.sigIndex instanceof Map ? null : require('../retrieval/body-words').forRepo(cwd, sigIndex);
  const ranked = rank(query, sigIndex, { topK: top, cwd, bodyWords })
    .filter((r) => r.score > 0 || ranked0Empty(query));
  const maxScore = ranked.reduce((m, r) => Math.max(m, r.score), 0);

  // Related tests are a view over the knowledge-map store (#635) — same bytes
  // as per-file discovery (the store's tests edges come from findRelatedTests
  // over the same index). Injected-index callers keep the legacy path: loading
  // the store would build and cache under an arbitrary cwd.
  let kmap = opts.map || null;
  if (!kmap && !(opts.sigIndex instanceof Map)) {
    try { kmap = require('../map/knowledge-map').loadOrBuild(cwd); } catch (_) { kmap = null; }
  }
  let storeTests = null;
  if (kmap) {
    try { storeTests = require('../map/knowledge-map').relatedTestsView(kmap, ranked.map((r) => r.file)); } catch (_) { storeTests = null; }
  }

  // Greedy budget fill in rank order; the remainder is reported as dropped.
  const files = [];
  const droppedFiles = [];
  let used = 0;

  for (const r of ranked) {
    const tokens = sigTokens(r.sigs);
    if (files.length > 0 && used + tokens > budget) {
      droppedFiles.push({ path: r.file, reason: `budget: would exceed ${budget}-token limit` });
      continue;
    }
    used += tokens;

    const safe = scan(r.sigs, r.file).safe;
    const symbols = [];
    const sourceLines = [];
    for (const sig of safe) {
      const { symbol, start, end } = parseAnchor(sig);
      symbols.push(symbol);
      if (start !== null) sourceLines.push({ symbol, start, end });
    }

    const riskFactors = riskFactorsFor(r.file);
    files.push({
      path: r.file,
      symbols,
      reason: reasonFor(r.signals),
      confidence: maxScore > 0 ? Math.round((r.score / maxScore) * 100) / 100 : 0,
      sourceLines,
      relatedTests: storeTests && storeTests.has(r.file) ? storeTests.get(r.file) : findRelatedTests(r.file, allFiles),
      riskLabel: riskFactors[0],
      riskFactors,
    });
  }

  const symbolCount = files.reduce((n, f) => n + f.symbols.length, 0);
  const anchoredSymbols = files.reduce((n, f) => n + f.sourceLines.length, 0);

  const pack = {
    schemaVersion: SCHEMA_VERSION,
    schemaUrl: SCHEMA_URL,
    generator: { name: 'sigmap', version: typeof opts.version === 'string' ? opts.version : null },
    query,
    intent,
    files,
    tokenBudget: { limit: budget, used, remaining: Math.max(0, budget - used) },
    droppedFiles,
    testDiscovery: TEST_DISCOVERY,
    grounding: {
      symbolCount,
      anchoredSymbols,
      anchorCoverage: symbolCount > 0 ? Math.round((anchoredSymbols / symbolCount) * 1000) / 1000 : 0,
      contextHash: null,
      deterministic: true,
    },
  };

  // Hash everything except the hash field itself.
  const forHash = Object.assign({}, pack, {
    grounding: Object.assign({}, pack.grounding, { contextHash: undefined }),
  });
  pack.grounding.contextHash = 'sha256:' + crypto.createHash('sha256').update(canonicalize(forHash)).digest('hex');

  return pack;
}

// rank() returns [] for an empty/whitespace query; keep the filter readable.
function ranked0Empty(query) {
  return !query || !query.trim();
}

/** Pretty-printed canonical JSON rendering of a pack. */
function formatJSON(pack) {
  return JSON.stringify(pack, null, 2);
}

/** Markdown handoff rendering of a pack. */
function formatMarkdown(pack) {
  const L = [];
  L.push(`# Evidence Pack — \`${pack.query}\``);
  L.push('');
  L.push(`- **Schema:** v${pack.schemaVersion}`);
  L.push(`- **Intent:** ${pack.intent}`);
  L.push(`- **Budget:** ${pack.tokenBudget.used} / ${pack.tokenBudget.limit} tokens used (${pack.tokenBudget.remaining} remaining)`);
  L.push(`- **Grounding:** ${pack.grounding.anchoredSymbols}/${pack.grounding.symbolCount} symbols anchored (${Math.round(pack.grounding.anchorCoverage * 100)}%)`);
  L.push(`- **Hash:** \`${pack.grounding.contextHash}\``);
  L.push('');

  for (const f of pack.files) {
    const risk = (f.riskFactors && f.riskFactors.length > 1) ? f.riskFactors.join(' + ') : f.riskLabel;
    L.push(`## \`${f.path}\`  _(${risk}, confidence ${f.confidence})_`);
    L.push(`_${f.reason}_`);
    if (f.relatedTests.length) L.push(`Related tests: ${f.relatedTests.map((t) => `\`${t}\``).join(', ')}`);
    L.push('');
    L.push('```');
    for (const s of f.symbols) L.push(s);
    L.push('```');
    L.push('');
  }

  if (pack.droppedFiles.length) {
    L.push('## Dropped (over budget)');
    for (const d of pack.droppedFiles) L.push(`- \`${d.path}\` — ${d.reason}`);
    L.push('');
  }

  return L.join('\n');
}

module.exports = {
  buildEvidencePack,
  formatJSON,
  formatMarkdown,
  parseAnchor,
  riskLabelFor,
  riskFactorsFor,
  findRelatedTests,
  relatedTestsIndex,
  SCHEMA_VERSION,
  SCHEMA_URL,
  TEST_DISCOVERY,
};
