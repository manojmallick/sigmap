// @ts-check
'use strict';

/**
 * SigMap zero-dependency relevance ranker.
 *
 * Ranks all files in a signature index against a natural-language query.
 * Scoring weights:
 *   - keyword overlap (exact token match against sigs)
 *   - symbol match (token appears in a top-level identifier / function name)
 *   - partial prefix match (token is prefix of a sig token, length ≥ 4)
 *   - path relevance (query token appears in the file path)
 *   - recency boost (applied externally via recency map)
 *
 * Usage:
 *   const { rank } = require('./src/retrieval/ranker');
 *   const results = rank(query, sigIndex, { topK: 10 });
 *   // results: [{ file, score, sigs, tokens }]
 */
const path = require('path');
const { loadWeights } = require('../learning/weights');
const { tokenize, STOP_WORDS } = require('./tokenizer');
const { bm25rank, MODULE_DOC_RE, stem } = require('./bm25');

const { detectIntent, detectIntents, formatExplainTable, formatRankJSON, formatRankTable } = require('./ranker-format');
const { buildSigIndex } = require('./ranker-index');
const { DEFAULT_WEIGHTS, GRAPH_BOOST_AMOUNTS, SIGNAL_BLEND, _computeHubs, _graphGet, _hop1Bonus, _isDataHolder, _isHub, _pathIdf, _queryWants, _registerKeys, _tokenCoverage, scoreFile } = require('./ranker-signals');

// Max additive prior for import-graph centrality (opt-in retrieval.centralityBlend)
const CENTRALITY_BLEND_WEIGHT = 0.3;

// Per-intent weight profiles were removed in favour of a single weight set.
// They were provably inert: scoreFile's score was discarded by rank(), so the
// profiles only ever reached the explain table. Once the signal WAS wired into
// the score (see SIGNAL_BLEND below), a sweep over the leak-free hard corpus
// showed intent-specific profiles produced byte-identical metrics to the flat
// DEFAULT_WEIGHTS at every blend value — so they earn nothing and are gone.
// `detectIntent` is retained: it is still reported to the user and is the right
// hook for shaping OUTPUT depth later.

/**
 * Rank all files in a signature index against a query.
 *
 * @param {string}              query     - natural language query
 * @param {Map<string,string[]>} sigIndex - Map<file, sigs[]>
 * @param {object}  [opts]
 * @param {number}  [opts.topK=10]               - max results to return
 * @param {number}  [opts.recencyBoost=1.5]       - multiplier for recent files
 * @param {Set<string>} [opts.recencySet]         - set of recently-changed file paths
 * @param {Record<string, any>}  [opts.weights]               - override scoring weights
 * @param {boolean} [opts.learned=true]          - apply local learned weights when false is not set
 * @param {number}  [opts.nearMiss=5]            - number of near-miss items under opts.explain
 * @param {string}  [opts.cwd]                   - project root for learned ranking weights
 * @param {{ forward: Map<string,string[]> }} [opts.graph] - dependency graph for neighbor boost
 * @param {{ forward: Map<string,string[]> }} [opts.callGraph] - file-level call-graph edges
 *        (from buildCallFileGraph) for the opt-in call-neighbor boost
 * @param {boolean} [opts.includeZeroScore=false] - keep files that scored 0.
 *        Off by default: a rank is a claim of relevance and 0.00 is the absence
 *        of one (#807). Multi-stage callers that boost after ranking opt in.
 * @param {boolean} [opts.explain=false] - attach the `--explain` surfaces
 *        (nearMiss, tokenCoverage, pathIdf, totalCandidates, indexSize) as
 *        properties on the returned array.
 * @param {Map<string,number>} [opts.centrality] - absolute file → normalized
 *        centrality (from computeCentrality) for the opt-in centrality blend
 * @param {Map<string,string>} [opts.bodyWords] - file → the rare words of its source
 *        (from body-words.loadOrBuild) for the retrieval.bodyWords signal (on by default)
 * @param {{maxBonuses?:number, maxShare?:number, decay?:number}} [opts.graphDamping]
 *        bounds how much hop-1 boost one file may ACCUMULATE from the import graph (#935):
 *        at most `maxBonuses` bonuses, at most `maxShare` x its own score in total, or each
 *        successive bonus scaled by `decay`. The first bonus is never damped. No rule is
 *        switched on by any config: the option exists so `run-graph-damping-sweep.mjs` can
 *        measure one, and the measured result is in docs-vp/guide/retrieval-benchmark.md.
 * @returns {Array<{ file: string, score: number, sigs: string[], tokens: number, intent: string, signals: Record<string, any> }> & { nearMiss?: any[], tokenCoverage?: any[], pathIdf?: Map<string, number>, totalCandidates?: number, indexSize?: number }}
 */
function rank(query, sigIndex, opts) {
  if (!query || typeof query !== 'string') return [];
  if (!sigIndex || !(sigIndex instanceof Map) || sigIndex.size === 0) return [];

  const topK = (opts && opts.topK) || 10;
  const recencyMultiplier = (opts && opts.recencyBoost) || DEFAULT_WEIGHTS.recencyBoost;
  const recencySet = (opts && opts.recencySet) || null;
  const graph = (opts && opts.graph && opts.graph.forward instanceof Map) ? opts.graph : null;
  const cwd = (opts && opts.cwd) || null;

  // Intent is reported to the user and shapes output depth; it no longer
  // selects scoring weights (see SIGNAL_BLEND).
  const intent = detectIntent(query);
  const weights = (opts && opts.weights) ? Object.assign({}, DEFAULT_WEIGHTS, opts.weights) : DEFAULT_WEIGHTS;
  // Learned per-file multipliers are a LOCAL, evolving signal (.context/weights.json).
  // Benchmarks and CI gates must opt out via { learned: false }, or a developer's
  // local learned state silently changes the score and CI stops being reproducible.
  const useLearned = !(opts && opts.learned === false);
  const learnedWeights = opts && opts.cwd && useLearned ? loadWeights(opts.cwd) : null;

  const queryTokens = tokenize(query);
  const queryWants = _queryWants(queryTokens);
  if (queryTokens.length === 0) {
    // Empty query: return top-K by file count (most signatures = most useful)
    const all = [];
    for (const [file, sigs] of sigIndex.entries()) {
      all.push({ file, score: sigs.length, sigs, tokens: Math.ceil(sigs.join('\n').length / 4), intent, signals: {} });
    }
    all.sort((a, b) => b.score - a.score || a.file.localeCompare(b.file));
    return all.slice(0, topK);
  }

  // Identifier-aware BM25 base relevance over the whole index (#395). BM25
  // splits camelCase/snake_case, stems, and boosts path tokens, so queries
  // whose terms live inside identifiers (e.g. "component emit" → componentEmits)
  // are matched. The existing negative-signal penalty and recency/graph/learned
  // boosts are layered on top; the per-token signals stay for the explain table.
  const bm25Scores = new Map();
  for (const c of bm25rank(query, [...sigIndex.entries()].map(([file, sigs]) => ({ file, sigs })), opts)) {
    bm25Scores.set(c.file, c.score);
  }

  // Two passes: scoreFile's weighted signal needs the max across the corpus to
  // normalise against, so collect first, then combine.
  const pathIdf = _pathIdf(sigIndex, queryTokens);

  const prescored = [];
  let maxSignal = 0;
  for (const [file, sigs] of sigIndex.entries()) {
    const result = scoreFile(file, sigs, queryTokens, weights, queryWants, pathIdf);
    if (result.score > maxSignal) maxSignal = result.score;
    prescored.push({ file, sigs, result });
  }

  const scored = [];
  for (const { file, sigs, result } of prescored) {
    const penalty = result.signals.penalty;
    const base = bm25Scores.get(file) || 0;
    // Blend the weighted keyword/symbol/path signal into the BM25 base. This
    // was previously computed and thrown away — `result.score` was never read,
    // which silently made DEFAULT_WEIGHTS and every intent profile dead config.
    const signalNorm = maxSignal > 0 ? result.score / maxSignal : 0;
    let score = base * penalty * (1 + SIGNAL_BLEND * signalNorm);
    const signals = result.signals;
    signals.bm25 = base;
    signals.signalBlend = signalNorm;

    // Recency boost
    if (recencySet && recencySet.has(file) && score > 0) {
      score *= recencyMultiplier;
      signals.recencyBoost = recencyMultiplier;
    }

    if (learnedWeights && score > 0) {
      const multiplier = learnedWeights[file] || 1.0;
      score *= multiplier;
      signals.learnedWeights = multiplier;
    }

    scored.push({
      file,
      score,
      sigs,
      tokens: Math.ceil(sigs.join('\n').length / 4),
      intent,
      signals,
    });
  }

  // Graph neighbor boost: 2-hop traversal with decay (v6.7)
  // Hop 1: add hop1 amount to direct import neighbors (score > 0)
  // Hop 2: add hop2 amount to neighbors of hop1 files (with decay)
  // Hub suppression: files with high fanout (>20%) are not boosted
  if (graph && cwd) {
    // Every graph node is keyed by `path.normalize(p).toLowerCase()` (see
    // normalizePath in src/graph/builder.js and src/graph/call-graph.js).
    // Lookups MUST use the same key space: a bare path.resolve() preserves
    // case, so on any repo whose absolute path contains an uppercase letter
    // every .get() missed and this entire block was silently inert.
    const keyToIdx = new Map();
    for (let i = 0; i < scored.length; i++) {
      _registerKeys(keyToIdx, path.resolve(cwd, scored[i].file), i);
    }

    const hubs = _computeHubs(graph);
    const hop1Files = new Set(); // normalised keys that received a hop1 boost
    const hop1Seeds = [];        // original (un-normalised) paths, for hop-2 lookup

    // Hop 1: direct neighbors of scored files. Seeds snapshotted BEFORE the
    // loop (as the call-graph block below already does) so boosts never
    // cascade: a file whose only score is a hop-1 boost must not become a seed
    // itself mid-loop, or the effective seed set — and every boost total —
    // depends on index insertion order, which git history changes via the
    // recent-commits hoist. That made gate scores differ between a shallow CI
    // checkout and a developer clone of the same commit (#596).
    const hop1SeedEntries = scored.filter((e) => e.score > 0);
    // #851: a file may take ONE hop-1 bonus for free — that is the designed
    // lift for a direct neighbour of a match, and #596 pins it — but it may
    // only ACCUMULATE further bonuses if it matched the query on its own.
    //
    // Without that, hop1 was added once per importing seed, so popularity
    // became relevance: a shared utility with 23 importing seeds and bm25 0
    // collected 23 x 0.40 = 9.2 and ranked 3rd for a query it shares no token
    // with — above every genuine match but the top two. Whether it happened at
    // all turned on `_computeHubs`' threshold, `ceil(fileCount * 0.2)`, which
    // any single added file can step past: that utility has exactly 36
    // importers, so it was hub-suppressed at 180 graph nodes and not at 181.
    //
    // Capping everyone at one bonus instead was tried and is wrong: files that
    // DO match legitimately accumulate, and flattening them reordered the
    // matches among themselves, costing a real rank-5 answer its place.
    const hop1Matched = scored.map((e) => e.score > 0);
    const hop1Base = scored.map((e) => e.score);
    const hop1Count = new Map();
    const damping = (opts && opts.graphDamping) || null;
    for (const entry of hop1SeedEntries) {
      const neighbors = _graphGet(graph.forward, path.resolve(cwd, entry.file)) || [];
      for (const neighborAbs of neighbors) {
        const nk = path.normalize(neighborAbs);
        if (_isHub(nk) || hubs.has(nk) || hubs.has(nk.toLowerCase())) continue;
        const idx = _graphGet(keyToIdx, nk);
        if (idx !== undefined && (hop1Matched[idx] || !hop1Count.has(idx))) {
          const taken = hop1Count.get(idx) || 0;
          const bonus = _hop1Bonus(damping, hop1Base[idx], taken);
          if (bonus <= 0) continue;
          hop1Count.set(idx, taken + 1);
          scored[idx].score += bonus;
          scored[idx].signals.graphBoost = (scored[idx].signals.graphBoost || 0) + bonus;
          hop1Files.add(nk);
          hop1Seeds.push(neighborAbs);
        }
      }
    }

    // Hop 2: neighbors of hop1 files (only if they didn't get a direct score).
    // Eligibility frozen after hop-1 for the same reason: a file whose first
    // score is a hop-2 boost must not become hop-2-eligible mid-loop (#596).
    const hop2Eligible = scored.map((e) => e.score > 0);
    for (const hop1Key of hop1Seeds) {
      if (_graphGet(keyToIdx, hop1Key) === undefined) continue; // skip files not in index
      const neighbors = _graphGet(graph.forward, hop1Key) || [];
      for (const neighborAbs of neighbors) {
        const nk = path.normalize(neighborAbs);
        if (_isHub(nk) || hubs.has(nk) || hubs.has(nk.toLowerCase())) continue;
        if (hop1Files.has(nk)) continue; // skip already hop1-boosted
        const idx = _graphGet(keyToIdx, nk);
        if (idx !== undefined && hop2Eligible[idx]) {
          // Only boost files that have some baseline score (not noise)
          scored[idx].score += GRAPH_BOOST_AMOUNTS.hop2;
          scored[idx].signals.graphBoost = (scored[idx].signals.graphBoost || 0) + GRAPH_BOOST_AMOUNTS.hop2;
        }
      }
    }
  }

  // Call-graph neighbor boost (opt-in via retrieval.callGraphBoost): a file
  // whose functions call into — or are called by — a positively-scored file is
  // relevant even when no import edge exists (Go/Java same-package, dynamic
  // dispatch). Single hop; seeds snapshotted first so boosts never cascade.
  const callGraph = (opts && opts.callGraph && opts.callGraph.forward instanceof Map) ? opts.callGraph : null;
  if (callGraph && cwd) {
    // buildCallFileGraph keys by a CASE-PRESERVING path.resolve, unlike the
    // import graph builder which lowercases — hence the dual-form probe.
    const keyToIdx = new Map();
    for (let i = 0; i < scored.length; i++) _registerKeys(keyToIdx, path.resolve(cwd, scored[i].file), i);
    const hubs = _computeHubs(callGraph);
    const seeds = scored.filter((e) => e.score > 0).map((e) => e.file);
    for (const file of seeds) {
      for (const neighborAbs of (_graphGet(callGraph.forward, path.resolve(cwd, file)) || [])) {
        const nk = path.normalize(neighborAbs);
        if (_isHub(nk) || hubs.has(nk) || hubs.has(nk.toLowerCase())) continue;
        const idx = _graphGet(keyToIdx, nk);
        if (idx !== undefined && scored[idx].file !== file) {
          scored[idx].score += GRAPH_BOOST_AMOUNTS.callHop;
          scored[idx].signals.callGraphBoost = (scored[idx].signals.callGraphBoost || 0) + GRAPH_BOOST_AMOUNTS.callHop;
        }
      }
    }
  }

  // Centrality blend (opt-in via retrieval.centralityBlend): a small additive
  // prior from import-graph centrality so heavily-referenced files rank above
  // one-off helpers on ambiguous queries. Applied only to positively-scored
  // files — a tie-breaker among matches, never a way to surface non-matches.
  const centrality = (opts && opts.centrality instanceof Map && opts.centrality.size > 0) ? opts.centrality : null;
  if (centrality && cwd) {
    for (const entry of scored) {
      if (entry.score <= 0) continue;
      const abs = path.resolve(cwd, entry.file);
      // The graph builder lowercases paths (normalizePath) — probe both forms.
      const c = centrality.get(abs) || centrality.get(abs.toLowerCase());
      if (c) {
        const bonus = CENTRALITY_BLEND_WEIGHT * c;
        entry.score += bonus;
        entry.signals.centrality = bonus;
      }
    }
  }

  // Compute confidence levels based on score distribution
  if (scored.length > 0) {
    // A loop, not `Math.max(...scores)`: spread passes one argument per file,
    // which overflows the stack past ~125k files (#855).
    let maxScore = -Infinity;
    let minScore = Infinity;
    for (const { score } of scored) {
      if (score > maxScore) maxScore = score;
      if (score < minScore) minScore = score;
    }
    const scoreRange = maxScore - minScore || 1;

    // Confidence tiers: top 33% = high, next 33% = medium, rest = low
    for (const entry of scored) {
      if (entry.score <= 0) {
        entry.confidence = 'low';
      } else {
        const normalized = (entry.score - minScore) / scoreRange;
        entry.confidence = normalized > 0.66 ? 'high' : normalized > 0.33 ? 'medium' : 'low';
      }
    }
  }

  scored.sort((a, b) => b.score - a.score || a.file.localeCompare(b.file));

  // Zero-score suppression (#807). A rank is a claim of relevance, and 0.00 is
  // the absence of one — yet `slice(0, topK)` padded the table with whatever
  // sorted first among the files that matched nothing, so four
  // `.github/workflows/*.yml` scoring exactly zero were numbered 3-6 of a
  // routing query. When nothing scores, callers get an empty array and render
  // "no match" rather than filler.
  // `includeZeroScore` is for multi-stage callers that apply their OWN boost
  // after ranking and therefore need the full pool: a session note naming a
  // file is explicit user evidence, and `applyNoteBoost` is additive, so the
  // named file must still be present for the note to lift it into the
  // selection (#776). Those callers filter at their own selection boundary.
  const keepZero = !!(opts && opts.includeZeroScore);
  const ranked = keepZero ? scored : scored.filter((e) => e.score > 0);
  /** @type {any} */
  const out = ranked.slice(0, topK);

  // Explain surfaces (#813), attached as ARRAY PROPERTIES so the return value
  // stays a plain array for every existing caller and `JSON.stringify` output
  // is byte-identical unless a caller opts in.
  if (opts && opts.explain) {
    const nearMissCount = Number.isInteger(opts.nearMiss) && opts.nearMiss > 0 ? opts.nearMiss : 5;
    out.nearMiss = ranked.slice(topK, topK + nearMissCount);
    out.tokenCoverage = _tokenCoverage(sigIndex, queryTokens);
    out.pathIdf = pathIdf;
    out.totalCandidates = ranked.length;
    out.indexSize = sigIndex.size;
  }
  return out;
}

module.exports = { rank, buildSigIndex, scoreFile, _queryWants, _isDataHolder, detectIntents, formatRankTable, formatRankJSON, formatExplainTable, DEFAULT_WEIGHTS, GRAPH_BOOST_AMOUNTS, CENTRALITY_BLEND_WEIGHT, detectIntent };
