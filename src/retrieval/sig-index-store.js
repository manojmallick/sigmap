// @ts-check
'use strict';

/**
 * Complete, unbudgeted signature index for retrieval.
 *
 * WHY THIS EXISTS
 * ---------------
 * The generated context file (CLAUDE.md / AGENTS.md / copilot-instructions.md)
 * is a BUDGETED VIEW: `applyTokenBudget` drops and collapses files so the
 * artifact stays under `maxTokens`, because it is injected into every prompt.
 *
 * `buildSigIndex` used to parse that same artifact to build the ranker's index,
 * so retrieval inherited the prompt budget. Every file the budget dropped became
 * permanently unreachable by `sigmap ask` — no ranking change can surface a file
 * that is not in the index. On this repo that was 53 of 155 source files (34%),
 * and restoring them moved hit@5 from 50% to 90% on the retrieval corpus.
 *
 * The two artifacts have opposite requirements — the prompt file wants to be
 * small, the index wants to be complete — so they are now separate. This store
 * is written by `generate` BEFORE the budget is applied, and lives under
 * `.context/` (gitignored, never injected into a prompt).
 *
 * Zero-dependency, bundle-safe (fs + path only).
 */

const { swallow } = require('../util/swallow');
const fs = require('fs');
const path = require('path');

const INDEX_DIR = '.context';
const INDEX_FILE = 'sig-index.json';
const SCHEMA = 1;

/** Absolute path to the retrieval index artifact. */
function indexPath(cwd) {
  return path.join(cwd, INDEX_DIR, INDEX_FILE);
}

/**
 * Persist the complete signature index.
 *
 * @param {string} cwd
 * @param {Array<{filePath: string, sigs: string[], more?: string[]}>} fileEntries - every
 *        extracted entry, BEFORE applyTokenBudget has dropped or collapsed any.
 * @param {{ version?: string, bare?: string[], startedAt?: number }} [opts] `bare`: project-relative paths of
 *        source files the extractors read nothing from (src/retrieval/bare-files.js). They are
 *        kept in a field of their own, so `files` stays exactly what it was.
 * @returns {{ path: string, files: number }}
 */
function writeFullIndex(cwd, fileEntries, opts = {}) {
  const files = {};
  const more = {};
  let count = 0;
  for (const e of fileEntries || []) {
    if (!e || !e.filePath || !Array.isArray(e.sigs) || e.sigs.length === 0) continue;
    const rel = path.relative(cwd, e.filePath).replace(/\\/g, '/');
    if (!rel || rel.startsWith('..')) continue;
    files[rel] = e.sigs;
    // The signatures of a file past what the ranker reads (#982): kept for the tools that
    // look a symbol up, in a field of their own so `files` stays exactly what it was.
    if (Array.isArray(e.more) && e.more.length > 0) more[rel] = e.more;
    count++;
  }

  const bare = [...new Set((Array.isArray(opts.bare) ? opts.bare : []).filter((rel) => typeof rel === 'string' && rel && !rel.startsWith('..') && !(rel in files)))].sort();

  const out = indexPath(cwd);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  // Write-then-rename so a concurrent `ask` never observes a half-written index.
  const tmp = `${out}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify({
    schema: SCHEMA,
    sigmapVersion: opts.version || null,
    generated: new Date().toISOString(),
    // When the run began reading files (`generated` is when it finished). The
    // live overlay (cache/overlay.js) is measured against THIS: an overlay entry
    // older than it describes a change the run has already seen.
    startedAt: Number.isFinite(opts.startedAt) ? opts.startedAt : null,
    files,
    ...(Object.keys(more).length > 0 ? { more } : {}),
    ...(bare.length > 0 ? { bare } : {}),
  }), 'utf8');
  fs.renameSync(tmp, out);
  return { path: out, files: count };
}

/**
 * Paths the index holds (files with signatures, and bare files), for the removal check in cache/freshen.
 * Parsed once per index file: cached by its mtime, size and inode, so a rewritten index is read again.
 * A corrupt or foreign-schema index yields an empty list, which removes nothing.
 * @param {string} cwd
 * @returns {{rels: string[], abs: string[]}|null} the relative paths and, at the same index, their absolute
 *   forms (computed once per index version); null when there is no index file
 */
const _pathCache = new Map();
function readIndexPaths(cwd) {
  let st;
  try { st = fs.statSync(indexPath(cwd)); } catch (_) { return null; }
  const sig = `${st.mtimeMs}:${st.size}:${st.ino}`;
  const hit = _pathCache.get(cwd);
  if (hit && hit.sig === sig) return hit.paths;
  const meta = readFullIndexMeta(cwd);
  const rels = [...meta.index.keys(), ...meta.bare];
  const paths = { rels, abs: rels.map((k) => path.join(cwd, k)) };
  _pathCache.set(cwd, { sig, paths });
  return paths;
}

/**
 * Load the complete signature index, or an empty Map when absent/unreadable.
 *
 * Deliberately NOT version-busted (unlike .sigmap-cache.json): a stale but
 * complete index still retrieves the right files, whereas discarding it drops
 * retrieval back to the budgeted view — the exact failure this store exists to
 * prevent. Staleness is handled by re-running generate or by cache/freshen.
 *
 * @param {string} cwd
 * @returns {Map<string, string[]>}
 */
function readFullIndex(cwd) {
  return readFullIndexMeta(cwd).index;
}

/**
 * The index together with the instant its run began, from a single parse.
 *
 * `baseMs` is `startedAt` when the index carries it, else the `generated`
 * stamp of an index written before `startedAt` existed (a few seconds late, so
 * an overlay entry made during that run is conservatively treated as superseded),
 * else null.
 *
 * `more` holds, for a file the index cut at what the ranker reads, the signatures after
 * that point (#982). `index` alone is what the ranker, `ask` and the listing tools read.
 *
 * @param {string} cwd
 * `bare` lists the source files the extractors read nothing from (src/retrieval/bare-files.js):
 * not in `index`, and added to it only by a caller that ranks and asks for them.
 *
 * @returns {{ index: Map<string, string[]>, baseMs: number|null, more: Map<string, string[]>, bare: string[] }}
 */
function readFullIndexMeta(cwd) {
  const index = new Map();
  const more = new Map();
  const bare = [];
  let baseMs = null;
  try {
    const data = JSON.parse(fs.readFileSync(indexPath(cwd), 'utf8'));
    if (!data || data.schema !== SCHEMA || !data.files) return { index, baseMs, more, bare };
    for (const [rel, sigs] of Object.entries(data.files)) {
      if (Array.isArray(sigs) && sigs.length > 0) index.set(rel, sigs);
    }
    if (data.more && typeof data.more === 'object') {
      for (const [rel, sigs] of Object.entries(data.more)) {
        if (Array.isArray(sigs) && sigs.length > 0 && index.has(rel)) more.set(rel, sigs);
      }
    }
    if (Array.isArray(data.bare)) {
      for (const rel of data.bare) if (typeof rel === 'string' && rel && !index.has(rel)) bare.push(rel);
    }
    if (Number.isFinite(data.startedAt)) baseMs = data.startedAt;
    else if (data.generated && Number.isFinite(Date.parse(data.generated))) baseMs = Date.parse(data.generated);
  } catch (_) { /* absent or corrupt → caller falls back to the context file */ swallow(_, 'retrieval/sig-index-store readFullIndexMeta'); }
  return { index, baseMs, more, bare };
}

/**
 * When the index's run began, without parsing the index.
 *
 * `writeFullIndex` emits `generated` and `startedAt` BEFORE `files`, so both sit
 * in the first few hundred bytes. Callers that run on every command (the `ask`
 * staleness check, `status`) read only that head instead of the whole artifact.
 * An index that does not carry the stamp in its head falls back to a full parse.
 *
 * @param {string} cwd
 * @returns {number|null}
 */
function readIndexStamp(cwd) {
  let fd = null;
  try {
    fd = fs.openSync(indexPath(cwd), 'r');
    const buf = Buffer.alloc(512);
    const n = fs.readSync(fd, buf, 0, buf.length, 0);
    const head = buf.toString('utf8', 0, n);
    // An index the reader would not accept (another schema) has no usable stamp.
    const schema = /"schema":(\d+)/.exec(head);
    if (schema && Number(schema[1]) !== SCHEMA) return null;
    const started = /"startedAt":(\d+)/.exec(head);
    if (started) return Number(started[1]);
    const gen = /"generated":"([^"]+)"/.exec(head);
    if (gen && Number.isFinite(Date.parse(gen[1]))) return Date.parse(gen[1]);
  } catch (_) {
    return null; // absent
  } finally {
    if (fd !== null) { try { fs.closeSync(fd); } catch (_) { swallow(_, 'retrieval/sig-index-store readIndexStamp'); } }
  }
  return readFullIndexMeta(cwd).baseMs;
}

module.exports = { writeFullIndex, readFullIndex, readFullIndexMeta, readIndexStamp, readIndexPaths, indexPath, SCHEMA, INDEX_FILE };
