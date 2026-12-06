// @ts-check
'use strict';

const path = require('path');
const { bm25rank, MODULE_DOC_RE, stem } = require('./bm25');
const { isTestFile, isMockFile, isGeneratedDir, isDocsFile, isCiFile } = require('../util/file-class');
const { tokenize, STOP_WORDS } = require('./tokenizer');

// ---------------------------------------------------------------------------
// Default weights
// ---------------------------------------------------------------------------
const DEFAULT_WEIGHTS = {
  exactToken: 1.0,       // query token exactly in sig tokens
  // symbolMatch ABOVE pathMatch: defining the thing beats mentioning it.
  // Inverted (0.5 vs 0.8) until #808 — a test file naming the behaviour
  // repeatedly, or a path that merely contains the token, outscored the
  // implementation. Raising symbolMatch is the half that carries the fix;
  // pathMatch stays at 0.8 because a well-organised path is genuinely
  // informative, and cutting it too (to 0.45) on top of the IDF scaling below
  // double-suppressed it and cost 4.5pp of hit@5 on the hard corpus.
  symbolMatch: 0.9,      // bonus if token appears in a function/class name line
  prefixMatch: 0.3,      // partial prefix hit (query token ≥ 4 chars)
  pathMatch: 0.8,        // query token appears in the file path (scaled by path IDF)
  recencyBoost: 1.5,     // multiplier applied when file is in recencySet
  graphBoost: 0.4,       // additive bonus for 1-hop import neighbors of matching files
};

// Graph boost amounts for 2-hop traversal with decay (v6.7)
const GRAPH_BOOST_AMOUNTS = {
  hop1: 0.40,   // direct import neighbor of a file with score > 0
  hop2: 0.15,   // 2 hops away (transitive), with decay
  callHop: 0.30, // call-graph file neighbor (opt-in retrieval.callGraphBoost)
};

// How much the weighted keyword/symbol/path signal modulates the BM25 base.
// Multiplicative and bounded, so it can only reorder files that already match —
// it can never lift a zero-BM25 file into the results. Tuned on the leak-free
// corpus: 0.5 gave hit@5 50.0% -> 56.7% and MRR 0.419 -> 0.447; higher values
// held hit@5 but degraded MRR.
const SIGNAL_BLEND = 0.5;

// TRIED AND REJECTED: a same-line co-occurrence bonus, on the theory that a file
// declaring `parseAuthToken` should outrank one mentioning `parseAuth` and
// `token` on separate lines. Swept 0.15-1.0: hit@5 did not move on either the
// 90-task authored corpus or the 32-task mined one, and MRR degraded
// monotonically as the weight rose. Signatures are short and dense enough that
// BM25's bag already captures this. Not reinstated without new evidence.

// Penalty multipliers for negative signals
const PENALTY_SIGNALS = {
  testFile:      0.4,    // every test convention, via util/file-class
  mockFile:      0.3,    // mocks/stubs/fakes/fixtures: test scaffolding
  generatedCode: 0.3,    // dist/build/.next in path
  docsFile:      0.2,    // docs/ dirs AND the root README/CHANGELOG family
  ciFile:        0.15,   // .github/workflows & friends: indexed, rarely the answer
  nodeModules:   0.0,    // node_modules (zero score)
  dataHolder:    0.3,    // generated POJO/entity: almost entirely accessors
};

// A file whose members are overwhelmingly trivial accessors is a data holder,
// not logic. Path-based detection cannot see these: generated JPA/MyBatis
// entities live in ordinary source trees. They match a query on any column
// name they happen to carry (`getNote`/`setNote` matches "note" as strongly as
// the service that actually implements order notes), so on an entity-heavy
// repo they crowd real code out of the top results.
const ACCESSOR_RE = /^\s*(get|set|is)[A-Z]\w*\s*\(/;

const DATA_HOLDER_RATIO = 0.8;

const DATA_HOLDER_MIN_MEMBERS = 6;

// Query terms that mean the penalised category IS the target. Read from the
// query tokens directly, NOT via detectIntent: that classifier is first-match-
// wins over its pattern object, and `debug` precedes `test`, so "fix the failing
// test" classifies as debug and never reaches the test branch.
const WANTS_TESTS = new Set(['test', 'tests', 'spec', 'specs', 'unit', 'integration', 'e2e', 'assertion', 'assert', 'mock', 'fixture', 'coverage', 'testing']);

const WANTS_DOCS = new Set(['doc', 'docs', 'documentation', 'readme', 'changelog', 'guide', 'tutorial']);

const WANTS_CI = new Set(['ci', 'cd', 'pipeline', 'pipelines', 'workflow', 'workflows', 'actions', 'jenkins', 'travis', 'circleci', 'buildkite', 'deploy', 'deployment', 'release', 'publish']);

const WANTS_MODELS = new Set(['entity', 'entities', 'model', 'models', 'pojo', 'dto', 'bean', 'getter', 'getters', 'setter', 'setters', 'accessor', 'accessors', 'field', 'fields', 'column', 'columns', 'schema']);

/** Which penalised categories the query is explicitly asking for. */
function _queryWants(queryTokens) {
  const wants = { tests: false, docs: false, models: false, ci: false };
  for (const t of queryTokens || []) {
    if (WANTS_TESTS.has(t)) wants.tests = true;
    if (WANTS_DOCS.has(t)) wants.docs = true;
    if (WANTS_MODELS.has(t)) wants.models = true;
    if (WANTS_CI.has(t)) wants.ci = true;
  }
  return wants;
}

/**
 * True when a file's members are overwhelmingly trivial accessors — a generated
 * entity or POJO rather than logic. Type declarations are excluded from the
 * ratio so a small class is not misjudged by its own `class X` line.
 */
function _isDataHolder(sigs) {
  if (!Array.isArray(sigs)) return false;
  const members = sigs.filter((line) => /^\s/.test(line) || !/^(class|interface|enum|struct|function|module\.exports)\b/.test(line));
  if (members.length < DATA_HOLDER_MIN_MEMBERS) return false;
  const accessors = members.filter((line) => ACCESSOR_RE.test(line)).length;
  return accessors / members.length >= DATA_HOLDER_RATIO;
}

function _computePenalty(filePath, wants, sigs) {
  const pathLower = filePath.toLowerCase();
  if (pathLower.includes('node_modules')) return PENALTY_SIGNALS.nodeModules;
  // Every path category below is classified by `src/util/file-class.js`, the
  // same predicates the token-budget drop order uses. The ranker previously
  // inlined weaker copies that recognised only `foo.test.js` and `test/`, so
  // `routes_test.go` was never penalised (#808).
  //
  // A penalty must never fire on the very thing the user asked for. Before
  // this, "write tests for the ranker" multiplied every test file by 0.4 —
  // the query and the penalty were pulling in opposite directions.
  if (isTestFile(filePath)) {
    return (wants && wants.tests) ? 1.0 : PENALTY_SIGNALS.testFile;
  }
  if (isMockFile(filePath)) {
    return (wants && wants.tests) ? 1.0 : PENALTY_SIGNALS.mockFile;
  }
  if (isGeneratedDir(filePath)) return PENALTY_SIGNALS.generatedCode;
  if (isCiFile(filePath)) {
    return (wants && wants.ci) ? 1.0 : PENALTY_SIGNALS.ciFile;
  }
  if (isDocsFile(filePath)) {
    return (wants && wants.docs) ? 1.0 : PENALTY_SIGNALS.docsFile;
  }
  // Content-based, and last: a data holder is still a real source file, so it
  // is only demoted once the path-based categories have had their say.
  if (_isDataHolder(sigs)) {
    return (wants && wants.models) ? 1.0 : PENALTY_SIGNALS.dataHolder;
  }
  return 1.0;
}

// Detect hub files: those with fanout > 20% of all files in the graph
function _computeHubs(graph) {
  if (!graph || !graph.reverse) return new Set();
  const fileCount = Math.max(1, graph.reverse.size);
  const threshold = Math.ceil(fileCount * 0.2);
  const hubs = new Set();
  for (const [file, deps] of graph.reverse) {
    if ((deps && deps.size >= threshold) || (Array.isArray(deps) && deps.length >= threshold)) {
      hubs.add(file);
    }
  }
  return hubs;
}

/**
 * The hop-1 bonus a file takes for its (count + 1)-th importing seed (#935).
 *
 * Undamped it is `GRAPH_BOOST_AMOUNTS.hop1` every time — the behaviour that was
 * calibrated on graphs of a few hundred files and that grows with a complete
 * graph. A damping rule bounds the ACCUMULATION only: the first bonus is the
 * designed lift for a direct neighbour of a match and is never damped, so a
 * rule can reorder files that matched on their own but never hide a neighbour.
 *
 * @param {{maxBonuses?:number, maxShare?:number, decay?:number}|null} damping
 * @param {number} base the file's score before any graph boost
 * @param {number} count hop-1 bonuses the file has already taken
 * @returns {number} the bonus to add; 0 means the seed adds nothing
 */
function _hop1Bonus(damping, base, count) {
  const amount = GRAPH_BOOST_AMOUNTS.hop1;
  if (!damping || count === 0) return amount;
  if (damping.maxBonuses !== undefined && count >= damping.maxBonuses) return 0;
  if (damping.maxShare !== undefined && (count + 1) * amount > damping.maxShare * base) return 0;
  if (damping.decay !== undefined) return amount * Math.pow(damping.decay, count);
  return amount;
}

// Common utility paths that should be treated as hubs regardless of fanout
// The graph builders disagree on key case: src/graph/builder.js lowercases every
// node (normalizePath), while src/graph/call-graph.js keys by a case-preserving
// path.resolve. Assuming either one breaks the other, so every graph lookup in
// this file probes both forms — the same thing the centrality blend already does.
function _graphKeys(p) {
  const norm = require('path').normalize(p);
  const lower = norm.toLowerCase();
  return lower === norm ? [norm] : [norm, lower];
}

function _graphGet(map, absPath) {
  for (const k of _graphKeys(absPath)) {
    const hit = map.get(k);
    if (hit !== undefined) return hit;
  }
  return undefined;
}

function _registerKeys(map, absPath, value) {
  for (const k of _graphKeys(absPath)) if (!map.has(k)) map.set(k, value);
}

function _isHub(filePath) {
  return /\/(utils|helpers|shared|common|constants|types|interfaces|index|zzz|globals)\.(ts|tsx|js|jsx|r|R)$/.test(filePath)
      || filePath.endsWith('/index.ts') || filePath.endsWith('/index.js')
      || filePath.endsWith('/R/utils.R') || filePath.endsWith('/R/zzz.R') || filePath.endsWith('/R/globals.R');
}

/**
 * Per-token corpus coverage: how many indexed files carry each query token in
 * their signatures, and how many carry it in their path.
 *
 * This is the diagnostic that answers "why did my query miss" — a token
 * matching zero files is the single most useful thing to show, and `ask` had
 * no way to surface it (#813). Computed only under `opts.explain`, so the
 * default ranking path pays nothing for it.
 *
 * @param {Map<string,string[]>} sigIndex
 * @param {string[]} queryTokens
 * @returns {Array<{token: string, sigFiles: number, pathFiles: number}>}
 */
function _tokenCoverage(sigIndex, queryTokens) {
  const uniq = [...new Set(queryTokens)].filter((t) => !STOP_WORDS.has(t));
  const sigDf = new Map();
  const pathDf = new Map();
  // Counted over STEMS, because BM25 — which supplies the base score every
  // other signal multiplies — matches on stems. Counting raw tokens made this
  // table report "users matched nothing" on a query BM25 scored 1.24 via
  // `loginUser`: precisely the confidently-wrong reporting this view exists
  // to eliminate.
  const stems = new Map(uniq.map((t) => [t, stem(t)]));
  for (const [file, sigs] of sigIndex.entries()) {
    const sigTokens = new Set(tokenize((sigs || []).filter((l) => !MODULE_DOC_RE.test(l)).join(' ')).map(stem));
    const pathTokens = new Set(tokenize(file).map(stem));
    for (const t of uniq) {
      const st = stems.get(t);
      if (sigTokens.has(st)) sigDf.set(t, (sigDf.get(t) || 0) + 1);
      if (pathTokens.has(st)) pathDf.set(t, (pathDf.get(t) || 0) + 1);
    }
  }
  return uniq.map((t) => ({ token: t, sigFiles: sigDf.get(t) || 0, pathFiles: pathDf.get(t) || 0 }));
}

/**
 * Inverse document frequency of each query token across the corpus's PATH
 * tokens.
 *
 * `pathMatch` was a flat bonus, so a token that happens to equal the project
 * name lifted every file whose path contains it. On `gin`, "gin" matched the
 * repo name and pushed `ginS/gins.go` and `.github/workflows/gin.yml` over the
 * real source (#807). A token present in a large share of paths carries no
 * discriminating power, which is exactly what IDF encodes — the same intuition
 * the ranker already applies to signature tokens via BM25, now applied to
 * paths.
 *
 * Normalised to (0, 1] so a maximally rare token earns the full `pathMatch`
 * weight and a token present in every path earns ~0.
 *
 * @param {Map<string,string[]>} sigIndex
 * @param {string[]} queryTokens
 * @returns {Map<string, number>} token -> idf multiplier in (0, 1]
 */
function _pathIdf(sigIndex, queryTokens) {
  const idf = new Map();
  const n = sigIndex.size;
  if (n === 0) return idf;
  const uniq = [...new Set(queryTokens)].filter((t) => !STOP_WORDS.has(t));
  if (uniq.length === 0) return idf;

  const df = new Map();
  for (const file of sigIndex.keys()) {
    const pathTokens = new Set(tokenize(file));
    for (const t of uniq) if (pathTokens.has(t)) df.set(t, (df.get(t) || 0) + 1);
  }
  const denom = Math.log(1 + n);
  for (const t of uniq) {
    const d = df.get(t) || 0;
    idf.set(t, denom > 0 ? Math.log(1 + (n - d) / (1 + d)) / denom : 1);
  }
  return idf;
}

/**
 * Score a single file against a query, returning detailed signal breakdown.
 *
 * @param {string}   filePath   - relative file path (e.g. 'src/extractors/python.js')
 * @param {string[]} sigs       - signature strings for this file
 * @param {string[]} queryTokens - pre-tokenized query
 * @param {Record<string, any>}   weights
 * @returns {{ score: number, signals: { exactToken: number, symbolMatch: number, prefixMatch: number, pathMatch: number, penalty: number } }}
 */
function scoreFile(filePath, sigs, queryTokens, weights, wants, pathIdf) {
  if (!sigs || sigs.length === 0) return { score: 0, signals: { exactToken: 0, symbolMatch: 0, prefixMatch: 0, pathMatch: 0, penalty: 1.0 } };

  const w = weights || DEFAULT_WEIGHTS;
  const signals = { exactToken: 0, symbolMatch: 0, prefixMatch: 0, pathMatch: 0, penalty: _computePenalty(filePath, wants, sigs) };

  // Module-doc prose is excluded here on purpose. This signal measures overlap
  // with DECLARED IDENTIFIERS; prose relevance is BM25's job, where it is scored
  // as its own weighted field. Letting descriptive text inflate the identifier
  // signal double-counts it and measurably degraded MRR.
  const codeSigs = sigs.filter((line) => !MODULE_DOC_RE.test(line));
  const sigText = codeSigs.join(' ');
  const sigTokenSet = new Set(tokenize(sigText));

  // Build token set from the file path
  const pathTokenSet = new Set(tokenize(filePath));

  let score = 0;

  for (const qt of queryTokens) {
    if (STOP_WORDS.has(qt)) continue;

    // Exact token match in sigs
    if (sigTokenSet.has(qt)) {
      const bonus = w.exactToken;
      score += bonus;
      signals.exactToken += bonus;

      // Bonus: appears directly in a function/class/method name line
      const nameLineMatch = codeSigs.some((sig) => {
        const nt = tokenize(sig.replace(/[^a-zA-Z0-9_\s]/g, ' '));
        return nt.includes(qt);
      });
      if (nameLineMatch) {
        score += w.symbolMatch;
        signals.symbolMatch += w.symbolMatch;
      }
    }

    // Prefix match (e.g. query "python" matches "pythonDeps")
    if (qt.length >= 4) {
      for (const st of sigTokenSet) {
        if (st !== qt && st.startsWith(qt)) {
          score += w.prefixMatch;
          signals.prefixMatch += w.prefixMatch;
          break; // one bonus per query token
        }
      }
    }

    // Path token match, scaled by how discriminating the token is across all
    // indexed paths. A direct caller that passes no index (tests, external
    // consumers of the exported scoreFile) keeps the unscaled behaviour.
    if (pathTokenSet.has(qt)) {
      const scale = pathIdf && pathIdf.has(qt) ? pathIdf.get(qt) : 1;
      const bonus = w.pathMatch * scale;
      score += bonus;
      signals.pathMatch += bonus;
    }
  }

  // Apply penalty multiplier
  score *= signals.penalty;

  return { score, signals };
}

module.exports = { DEFAULT_WEIGHTS, GRAPH_BOOST_AMOUNTS, SIGNAL_BLEND, _computeHubs, _graphGet, _hop1Bonus, _isDataHolder, _isHub, _pathIdf, _queryWants, _registerKeys, _tokenCoverage, scoreFile };
