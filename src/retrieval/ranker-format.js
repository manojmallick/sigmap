// @ts-check
'use strict';

const path = require('path');
const { isTestFile, isMockFile, isGeneratedDir, isDocsFile, isCiFile } = require('../util/file-class');
const { tokenize, expandQuery } = require('./bm25');

/** Choose the indexed signature with the strongest exact or curated expanded overlap. */
function previewSignature(signatures, query) {
  const values = Array.isArray(signatures) ? signatures : [];
  if (!values.length) return null;
  const weights = expandQuery(tokenize(query));
  let best = null;
  let bestScore = 0;
  for (const signature of values) {
    const terms = new Set(tokenize(signature));
    let score = 0;
    for (const [term, weight] of weights) if (terms.has(term)) score += weight;
    if (score > bestScore) {
      best = signature;
      bestScore = score;
    }
  }
  return best || values[0];
}

/**
 * Format ranked results as a markdown table string.
 *
 * @param {{ file: string, score: number, sigs: string[], tokens: number, intent: string, signals: Record<string, any> }[]} results
 * @param {string} query
 * @returns {string}
 */
function formatRankTable(results, query) {
  if (!results || results.length === 0) {
    return `No matching files found for query: "${query}"\n`;
  }

  const intent = (results[0] && results[0].intent) || 'search';
  const lines = [
    `## Query: ${query}`,
    `Intent: ${intent}`,
    '',
    '| Rank | File | Score | Sigs | Penalty |',
    '|------|------|-------|------|---------|',
    ...results.map((r, i) => {
      const penalty = r.signals && r.signals.penalty ? r.signals.penalty.toFixed(2) : '1.00';
      return `| ${i + 1} | ${r.file} | ${r.score.toFixed(2)} | ${r.sigs.length} | ${penalty} |`;
    }),
    '',
  ];

  // Add signature details for top results
  for (const r of results.slice(0, 3)) {
    if (r.sigs.length > 0) {
      lines.push(`### ${r.file}`);
      if (r.signals) {
        const sig = r.signals;
        lines.push(`Signals: exactToken=${(sig.exactToken || 0).toFixed(2)} symbolMatch=${(sig.symbolMatch || 0).toFixed(2)} prefixMatch=${(sig.prefixMatch || 0).toFixed(2)} pathMatch=${(sig.pathMatch || 0).toFixed(2)} penalty=${(sig.penalty || 1).toFixed(2)}`);
      }
      lines.push('```');
      lines.push(...r.sigs.slice(0, 10));
      if (r.sigs.length > 10) lines.push(`... (${r.sigs.length - 10} more)`);
      lines.push('```');
      lines.push('');
    }
  }

  return lines.join('\n');
}

/**
 * Format ranked results as a structured JSON-serialisable object.
 *
 * @param {{ file: string, score: number, sigs: string[], tokens: number, intent: string, signals: Record<string, any> }[]} results
 * @param {string} query
 * @returns {object}
 */
function formatRankJSON(results, query) {
  const intent = (results && results[0] && results[0].intent) || 'search';
  return {
    query,
    intent,
    results: (results || []).map((r, i) => ({
      rank: i + 1,
      file: r.file,
      score: r.score,
      sigs: r.sigs,
      previewSignature: previewSignature(r.sigs, query),
      tokens: r.tokens,
      signals: r.signals || {},
    })),
    totalResults: (results || []).length,
  };
}

// ---------------------------------------------------------------------------
// Intent detection — 7 intents
// ---------------------------------------------------------------------------
// Nouns carry an optional plural: `\btest\b` does not match "tests", so
// "write unit tests for the ranker" matched NO intent at all and fell through
// to the 'search' default.
/**
 * Human-readable reason a file was demoted, or '' when it was not.
 * Derived from the same predicates that set the multiplier, so the explain
 * output can never disagree with the score it is explaining.
 */
function _penaltyReason(filePath, penalty) {
  if (!(penalty < 1)) return '';
  if (String(filePath).toLowerCase().includes('node_modules')) return 'node_modules';
  if (isTestFile(filePath)) return 'test file';
  if (isMockFile(filePath)) return 'mock/fixture';
  if (isGeneratedDir(filePath)) return 'build output';
  if (isCiFile(filePath)) return 'CI definition';
  if (isDocsFile(filePath)) return 'documentation';
  return 'data holder (accessors only)';
}

/**
 * Render the `--explain` diagnostic view (#813).
 *
 * Three sections, in the order a miss is actually diagnosed:
 *   1. per-token corpus coverage — a token matching zero files is the answer
 *      to "why did my query miss" far more often than anything else;
 *   2. the selected files with every contributing signal and, when demoted,
 *      the reason;
 *   3. near-miss candidates that scored above zero but below the cutoff.
 *
 * Opt-in: `rank()` only attaches these surfaces under `opts.explain`, so
 * default output is untouched.
 *
 * @param {any} results - the array returned by rank(query, index, { explain: true })
 * @param {string} query
 * @returns {string}
 */
function formatExplainTable(results, query) {
  const lines = [`## Explain: ${query}`, ''];
  const coverage = (results && results.tokenCoverage) || [];
  const idf = (results && results.pathIdf) || new Map();

  if (coverage.length > 0) {
    const dead = coverage.filter((c) => c.sigFiles === 0 && c.pathFiles === 0);
    lines.push(`Index: ${results.indexSize || 0} files · ${results.totalCandidates || 0} scored above zero`);
    lines.push('');
    lines.push('| Query token | Files w/ token in sigs | in path | Path IDF |');
    lines.push('|-------------|------------------------|---------|----------|');
    for (const c of coverage) {
      const v = idf.has(c.token) ? idf.get(c.token).toFixed(2) : '1.00';
      lines.push(`| ${c.token} | ${c.sigFiles} | ${c.pathFiles} | ${v} |`);
    }
    lines.push('');
    if (dead.length > 0) {
      lines.push(`Matched nothing: ${dead.map((d) => d.token).join(', ')} — these tokens contributed no score.`);
      lines.push('');
    }
  }

  if (!results || results.length === 0) {
    lines.push('No file scored above zero for this query.');
    lines.push('');
    return lines.join('\n');
  }

  lines.push('### Selected');
  lines.push('');
  lines.push('| Rank | File | Score | exact | symbol | prefix | path | bm25 | graph | call | central | learned | penalty | demoted for |');
  lines.push('|------|------|-------|-------|--------|--------|------|------|-------|------|---------|---------|---------|-------------|');
  results.forEach((r, i) => {
    const g = r.signals || {};
    const n = (v, d) => (typeof v === 'number' ? v : (d === undefined ? 0 : d)).toFixed(2);
    lines.push(`| ${i + 1} | ${r.file} | ${r.score.toFixed(2)} | ${n(g.exactToken)} | ${n(g.symbolMatch)} | ${n(g.prefixMatch)} | ${n(g.pathMatch)} | ${n(g.bm25)} | ${n(g.graphBoost)} | ${n(g.callGraphBoost)} | ${n(g.centrality)} | ${n(g.learnedWeights, 1)} | ${n(g.penalty, 1)} | ${_penaltyReason(r.file, g.penalty === undefined ? 1 : g.penalty) || '—'} |`);
  });
  lines.push('');

  const nearMiss = (results && results.nearMiss) || [];
  if (nearMiss.length > 0) {
    const cutoff = results[results.length - 1].score;
    lines.push(`### Near misses (below the cutoff of ${cutoff.toFixed(2)})`);
    lines.push('');
    lines.push('| File | Score | penalty | demoted for |');
    lines.push('|------|-------|---------|-------------|');
    for (const r of nearMiss) {
      const pen = r.signals && r.signals.penalty !== undefined ? r.signals.penalty : 1;
      lines.push(`| ${r.file} | ${r.score.toFixed(2)} | ${pen.toFixed(2)} | ${_penaltyReason(r.file, pen) || '—'} |`);
    }
    lines.push('');
  }

  return lines.join('\n');
}

const INTENT_PATTERNS = {
  debug:    /\b(bugs?|fix(es|ed)?|errors?|crash(es)?|exceptions?|broken|failing|failures?|issues?|problems?|regressions?)\b/i,
  explain:  /\b(explain|how does|what is|understand|overview|architecture|describe|walk me|teach)\b/i,
  refactor: /\b(refactor|restructure|redesign|clean up|extract|move|rename|simplify|optimi[sz]e)\b/i,
  review:   /\b(review|check|audit|security|pr|pull request|assess|validate)\b/i,
  test:     /\b(tests?|unit tests?|integration tests?|testing|specs?|assert(ion)?s?|mocks?|fixtures?)\b/i,
  integrate:/\b(imports?|integrate|connect|wire|bind|requires?|exports?|depends?|dependenc(y|ies)|graph)\b/i,
  navigate: /\b(find|locate|where|search|look for|show me|navigate|browse|list)\b/i,
};

/**
 * Every intent whose pattern matches, strongest first.
 *
 * A real request is routinely multi-intent — "fix the failing test" is both a
 * debug task and a test task — and reporting one label discards that. Worse,
 * the single-label version returned the FIRST key in INTENT_PATTERNS order, so
 * `debug` permanently shadowed `test`: no query containing "fix" or "failing"
 * could ever be labelled a test, no matter how test-shaped it was.
 *
 * Ranked by how many distinct terms each pattern matched, so the dominant
 * intent leads; ties fall back to declaration order for determinism.
 *
 * @param {string} query
 * @returns {string[]} matched intents, never empty (defaults to ['search'])
 */
function detectIntents(query) {
  if (!query || typeof query !== 'string') return ['search'];
  const scored = [];
  let order = 0;
  for (const [intent, re] of Object.entries(INTENT_PATTERNS)) {
    const hits = query.match(new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g'));
    if (hits && hits.length) {
      scored.push({ intent, hits: new Set(hits.map((h) => h.toLowerCase())).size, order: order });
    }
    order++;
  }
  if (scored.length === 0) return ['search'];
  scored.sort((a, b) => (b.hits - a.hits) || (a.order - b.order));
  return scored.map((s) => s.intent);
}

/** Primary intent. Kept for callers that want a single label. */
function detectIntent(query) {
  return detectIntents(query)[0];
}

module.exports = { detectIntent, detectIntents, formatExplainTable, formatRankJSON, formatRankTable };
