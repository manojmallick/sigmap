// @ts-check
'use strict';

const { swallow } = require('../util/swallow'); // silent catches route through here (#1113)
const path = require('path');

/**
 * All paths where sigmap adapters write their context files, in probe order.
 * The first existing file with a non-empty index wins when no explicit path
 * is supplied.
 */
const ADAPTER_OUTPUT_PATHS = [
  ['.github', 'copilot-instructions.md'], // copilot (default)
  ['CLAUDE.md'],                           // claude
  ['AGENTS.md'],                           // codex
  ['.cursorrules'],                        // cursor
  ['.windsurfrules'],                      // windsurf
  ['.github', 'openai-context.md'],        // openai
  ['.github', 'gemini-context.md'],        // gemini
  ['llm-full.txt'],                        // llm-full
  ['llm.txt'],                             // llm
];

/**
 * Parse a single context file into a Map<filePath, string[]>.
 *
 * Files that contain human-written content before an
 * "## Auto-generated signatures" marker (e.g. CLAUDE.md) are handled
 * by skipping everything above the marker before scanning for ### headers.
 *
 * @param {string} contextPath  - absolute path to the context file
 * @returns {Map<string, string[]>}
 */
function _parseContextFile(contextPath) {
  const fs = require('fs');
  const index = new Map();

  if (!fs.existsSync(contextPath)) return index;

  let content = fs.readFileSync(contextPath, 'utf8');

  // Skip any human-written preamble that sits above the auto-generated block.
  const section = require('../util/managed-section').findManagedSection(content);
  if (section) content = content.slice(section.index);

  const lines = content.split('\n');
  let currentFile = null;
  let inBlock = false;
  let sigs = [];

  for (const line of lines) {
    const headerMatch = line.match(/^###\s+(\S+)\s*$/);
    if (headerMatch) {
      if (currentFile !== null) index.set(currentFile, sigs);
      currentFile = headerMatch[1];
      sigs = [];
      inBlock = false;
      continue;
    }
    if (line.startsWith('```')) { inBlock = !inBlock; continue; }
    if (inBlock && currentFile && line.trim()) sigs.push(line.trim());
  }
  if (currentFile !== null) index.set(currentFile, sigs);

  return index;
}

/** Merge source index into target; prefer non-empty sig lists. */
function _mergeSigIndex(target, source) {
  for (const [file, sigs] of source.entries()) {
    if (!sigs || sigs.length === 0) continue;
    if (!target.has(file) || target.get(file).length < sigs.length) {
      target.set(file, sigs);
    }
  }
  return target;
}

/**
 * Load signatures from .sigmap-cache.json (absolute paths → repo-relative keys).
 * @param {string} cwd
 * @returns {Map<string, string[]>}
 */
function _buildSigIndexFromCache(cwd) {
  const fs = require('fs');
  const path = require('path');
  const index = new Map();
  try {
    const { loadCache } = require('../cache/sig-cache');
    const pkgPath = path.join(cwd, 'package.json');
    let version = '0.0.0';
    if (fs.existsSync(pkgPath)) {
      version = JSON.parse(fs.readFileSync(pkgPath, 'utf8')).version || version;
    }
    const cache = loadCache(cwd, version);
    // The cache holds the raw extraction, up to what the index keeps (#982); this fallback is
    // merged under the rule "the entry with more signatures wins", so it is cut to what the
    // index file's entries hold, or a raw, unredacted list would outrank a redacted one.
    let limit = 25;
    try { limit = require('../cache/entry').entryConfig(cwd).maxSigsPerFile; } catch (_) { /* default */ swallow(_, 'retrieval/ranker-index _buildSigIndexFromCache'); }
    for (const [absPath, entry] of cache.entries()) {
      if (!entry || !entry.sigs || entry.sigs.length === 0) continue;
      const rel = path.relative(cwd, absPath).replace(/\\/g, '/');
      if (!rel || rel.startsWith('..')) continue;
      index.set(rel, entry.sigs.length > limit ? entry.sigs.slice(0, limit) : entry.sigs);
    }
  } catch (_) { swallow(_, 'retrieval/ranker-index _buildSigIndexFromCache'); }
  return index;
}

/**
 * Hot-cold and per-module strategies store most signatures outside the primary
 * copilot-instructions.md file. MCP tools must merge all sources.
 * @param {string} cwd
 * @returns {Map<string, string[]>}
 */
function _enrichSigIndexFromStrategy(cwd, index, opts) {
  const fs = require('fs');
  const path = require('path');
  // Merge every strategy split file: context-cold.md (hot-cold) AND each
  // per-module context-<module>.md — the per-module strategy stores ALL
  // signatures in these, leaving the primary file as a thin overview, so
  // skipping them made ask/query_context see an empty index (#534).
  // Sorted for deterministic merge order.
  try {
    const ghDir = path.join(cwd, '.github');
    const splits = fs.readdirSync(ghDir)
      .filter((f) => /^context-[\w.-]+\.md$/.test(f))
      .sort();
    for (const f of splits) {
      _mergeSigIndex(index, _parseContextFile(path.join(ghDir, f)));
    }
  } catch (_) { swallow(_, 'retrieval/ranker-index _enrichSigIndexFromStrategy'); }
  // The extraction cache is a fallback for a repo with no complete retrieval index. With one
  // it adds nothing, and a raw entry (unredacted, from a run under other settings) must not
  // outrank the index's own (#982).
  let full = null;
  try { full = require('./sig-index-store').readFullIndexMeta(cwd); } catch (_) { /* absent */ swallow(_, 'retrieval/ranker-index _enrichSigIndexFromStrategy'); }
  if (!full || full.index.size === 0) _mergeSigIndex(index, _buildSigIndexFromCache(cwd));

  // The complete retrieval index (written by generate before applyTokenBudget)
  // takes precedence: it is the only source containing files the budget dropped,
  // and full signatures for files the budget collapsed to line anchors. It is
  // merged as the BASE rather than on top because _mergeSigIndex only replaces
  // when the source has MORE signatures — a collapsed entry has the same count
  // as its full form, so merging the other way would keep the anchors.
  let merged = index;
  let baseMs = null;
  // The signatures past what the ranker reads (#982), tracked only for a caller that asks.
  const wantMore = !!(opts && opts.full);
  let more = null;
  try {
    if (full && full.index.size > 0) {
      const base = wantMore ? new Map(full.index) : null;
      merged = _mergeSigIndex(full.index, index);
      baseMs = full.baseMs;
      if (wantMore) {
        more = new Map(full.more);
        // an entry the merge replaced is no longer the one these belong to
        for (const rel of [...more.keys()]) if (merged.get(rel) !== base.get(rel)) more.delete(rel);
      }
    }
  } catch (_) { /* absent → budgeted view is still served */ swallow(_, 'retrieval/ranker-index _enrichSigIndexFromStrategy'); }

  // Source files the extractors read nothing from (src/retrieval/bare-files.js): an entry with no
  // signatures, so the ranker can match them on their path. Only for a caller that ranks and asks;
  // before the overlay, so a file that was deleted or has been edited since is handled like any other.
  if (opts && opts.bare && full && full.bare && full.bare.length > 0) {
    for (const rel of full.bare) if (!merged.has(rel)) merged.set(rel, []);
  }

  const live = _applyLiveOverlay(cwd, merged, baseMs, more);
  if (!more || more.size === 0) return live;
  const out = new Map();
  for (const [rel, sigs] of live) out.set(rel, more.has(rel) ? sigs.concat(more.get(rel)) : sigs);
  return out;
}

/**
 * Put the live overlay (cache/overlay.js) over a merged index. Unlike the merge
 * above it REPLACES: an entry newer than the base index is the file's current
 * truth, whatever its signature count — which is what lets a rename, a removed
 * symbol or a deleted file show up before the next full run.
 *
 * "Base" is when the index began, or — with no retrieval index — when the newest
 * generated context file was written, so a freshly generated repo is never
 * overlaid with entries its own generation already saw.
 */
function _applyLiveOverlay(cwd, index, baseMs, more) {
  try {
    const overlay = require('../cache/overlay');
    const entries = overlay.load(cwd);
    if (entries.size === 0) return index;
    let since = baseMs;
    if (!Number.isFinite(since)) {
      const fs = require('fs');
      const path = require('path');
      since = 0;
      for (const parts of ADAPTER_OUTPUT_PATHS) {
        try { since = Math.max(since, fs.statSync(path.join(cwd, ...parts)).mtimeMs); } catch (_) { swallow(_, 'retrieval/ranker-index _applyLiveOverlay'); }
      }
    }
    overlay.apply(index, entries, since, more);
  } catch (_) { /* the overlay is an accelerator; the base index stands without it */ swallow(_, 'retrieval/ranker-index _applyLiveOverlay'); }
  return index;
}

/**
 * Build a signature index from the generated context file.
 * Returns Map<filePath, string[]> where filePath is the relative path
 * as it appears in the ### headers of the context file.
 *
 * Resolution priority:
 *  1. `opts.contextPath` — explicit path from --output or --adapter flag
 *  2. `customOutput` key in gen-context.config.json — persisted from a
 *     previous `--output <file>` generation run
 *  3. All known adapter output paths probed in order (first non-empty wins)
 *
 * `opts.full` returns every signature the index keeps (#982), the ones past what the ranker
 * reads included. Use it to look a symbol up (`verify`, `get_callee_signatures`); ranking and
 * the tools that list a file's signatures read the default, which is what they always read.
 *
 * @param {string} cwd
 * @param {{ contextPath?: string, full?: boolean, bare?: boolean }} [opts] `bare`: also return the
 *        source files that have no signatures, as entries with an empty list, for a caller that ranks
 * @returns {Map<string, string[]>}
 */
function buildSigIndex(cwd, opts) {
  const fs   = require('fs');
  const path = require('path');

  // 1. Caller supplied an explicit path — use it directly.
  if (opts && opts.contextPath) {
    const index = _parseContextFile(opts.contextPath);
    return _enrichSigIndexFromStrategy(cwd, index, opts);
  }

  // 2. Check gen-context.config.json for a persisted customOutput path.
  try {
    const cfgPath = path.join(cwd, 'gen-context.config.json');
    if (fs.existsSync(cfgPath)) {
      const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
      if (cfg.customOutput) {
        const customPath = path.resolve(cwd, cfg.customOutput);
        const index = _parseContextFile(customPath);
        if (index.size > 0) return _enrichSigIndexFromStrategy(cwd, index, opts);
      }
    }
  } catch (_) { swallow(_, 'retrieval/ranker-index buildSigIndex'); }

  // 3. Probe all known adapter output paths; return first non-empty index.
  for (const parts of ADAPTER_OUTPUT_PATHS) {
    const contextPath = path.join(cwd, ...parts);
    const index = _parseContextFile(contextPath);
    if (index.size > 0) return _enrichSigIndexFromStrategy(cwd, index, opts);
  }

  // 4. Primary file empty/missing (hot-cold) — still serve cold + cache.
  const fallback = new Map();
  return _enrichSigIndexFromStrategy(cwd, fallback, opts);
}

module.exports = { buildSigIndex };
