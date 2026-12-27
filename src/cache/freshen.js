'use strict';

/**
 * Read-time self-heal (IMPL.md Layer 1, "safety net" tier).
 *
 * Keeps the live overlay (cache/overlay.js) in line with the current source tree
 * so the index reflects on-disk reality even when no write hook was called.
 * Re-extracts files modified since the index was built (bounded to actual
 * session edits, not the whole tree) and records them as overlay entries.
 * buildSigIndex applies the overlay over the base index and an entry REPLACES
 * the file's base entry, so the next read is fresh — including a renamed or
 * removed symbol, which the old additive cache merge could never show (#926).
 *
 * An entry is trusted from its stat alone only while the stat matches and the
 * racy-clean rule holds (overlay.isUnchanged). Any other entry is checked against
 * the bytes on disk, and a file whose content changed is re-extracted. A stale
 * extraction is never published (overlay.publish re-checks the source under the
 * writer lock).
 *
 * Throttled per cwd. Skips entirely when there is no generated index to heal
 * (a cold repo should run `generate` or use the notify hooks). A file that is
 * gone is recorded only when an overlay entry already describes it, so a removal
 * costs one stat per overlay entry, not a stat per indexed file. A removal the walk cannot see
 * (watcher off) is recorded by _reconcileRemovals: at most RECONCILE_LIMIT stats per call, and none under a
 * root that is missing or unreadable. The watcher and `notify_file_deleted` record removals sooner.
 *
 * Zero-dependency, bundle-safe (fs + dispatch + overlay).
 */

const fs = require('fs');
const path = require('path');
const overlay = require('./overlay');
const { readIndexStamp, readIndexPaths } = require('../retrieval/sig-index-store');
const { entryConfig, entryParts } = require('./entry');
const { langFor } = require('../extractors/dispatch');
const { loadIgnorePatterns, matchesIgnore } = require('../util/ignore');
const { resolveGraphDirs } = require('../graph/src-dirs');
const { isVendoredName, isEnvironmentRoot } = require('../util/vendored-dir');

const DEFAULT_SRC_DIRS = ['src', 'app', 'lib', 'packages', 'services', 'api'];
const DEFAULT_EXCLUDE = [
  'node_modules', '.git', 'dist', 'build', 'out', '__pycache__',
  '.next', 'coverage', 'target', 'vendor', '.context',
];
const CONTEXT_PATHS = [
  ['.github', 'copilot-instructions.md'],
  ['CLAUDE.md'], ['AGENTS.md'], ['.github', 'context-cold.md'],
];
const THROTTLE_MS = 1500;
// A file time this far ahead of the clock cannot be ordered against any entry's stamp. The slack
// keeps whole-millisecond clocks and filesystem timestamp granularity from tripping the rule.
const FUTURE_SLACK_MS = 1000;
const _lastRun = new Map();

function _readConfig(cwd) {
  try {
    const cfg = JSON.parse(fs.readFileSync(path.join(cwd, 'gen-context.config.json'), 'utf8'));
    return cfg && typeof cfg === 'object' ? cfg : {};
  } catch (_) { return {}; }
}

/** Newest mtime among existing generated context files, or 0 if none. */
function _contextMtime(cwd) {
  let newest = 0;
  for (const parts of CONTEXT_PATHS) {
    try { newest = Math.max(newest, fs.statSync(path.join(cwd, ...parts)).mtimeMs); } catch (_) {}
  }
  return newest;
}

function _walk(dir, exclude, out, depth, maxDepth, failed) {
  if (depth > maxDepth) return;
  let entries;
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch (_) { if (failed) failed.push(dir); return; }
  if (isEnvironmentRoot(entries)) return; // a virtualenv: the generator never indexed it
  for (const e of entries) {
    if (exclude.has(e.name) || isVendoredName(e.name)) continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) _walk(full, exclude, out, depth + 1, maxDepth, failed);
    else if (e.isFile() && langFor(e.name)) out.push(full);
  }
}

// Removals the walk cannot see (watcher off). See the header: a path is judged only under a root that is
// present and was read completely, and only by lstat. RECONCILE_LIMIT bounds the stats per call.
const RECONCILE_LIMIT = 200;
// The window's start lives in .context/reconcile.json, not in memory. A one-shot CLI process starts with
// no memory: an in-memory cursor reinspects the same first 200 paths on every run and starves the rest.
// The file exists only while a backlog remains (pending > 0), so a refresh with nothing pending writes nothing.
const RECONCILE_FILE = 'reconcile.json';

function _reconcilePath(cwd) { return path.join(cwd, '.context', RECONCILE_FILE); }

function _readCursor(cwd) {
  try {
    const d = JSON.parse(fs.readFileSync(_reconcilePath(cwd), 'utf8'));
    return d && d.schema === 1 && Number.isInteger(d.cursor) && d.cursor >= 0 ? d.cursor : 0;
  } catch (_) { return 0; }
}

// Advisory and never throws: a lost write repeats one window, it cannot stop the window from moving.
function _writeCursor(cwd, cursor, pending) {
  const file = _reconcilePath(cwd);
  const tmp = `${file}.${process.pid}.tmp`;
  try {
    fs.writeFileSync(tmp, JSON.stringify({ schema: 1, cursor, pending, limit: RECONCILE_LIMIT }) + '\n');
    fs.renameSync(tmp, file);
  } catch (_) {
    try { fs.unlinkSync(tmp); } catch (_e) { /* nothing was written */ }
  }
}

function _clearCursor(cwd) {
  try { fs.unlinkSync(_reconcilePath(cwd)); } catch (_) { /* absent: no backlog was recorded */ }
}

// Relative path with forward slashes; "" for the project root itself.
function _relPosix(cwd, abs) {
  return path.relative(cwd, abs).split(path.sep).join('/');
}

// A path is in scope unless it sits under an out-of-scope root. "" (the project root) and an ancestor of it
// ("..", "../..") contain every path, so either one puts every path out of scope. Any other root outside the
// project can hold only its own "../" keys, so it leaves the rest of the project in scope.
function _inScope(key, outOfScope) {
  for (const r of outOfScope) {
    if (r === '' || /^\.\.(\/\.\.)*$/.test(r) || key.startsWith(r + '/')) return false;
  }
  return true;
}

function _reconcileRemovals(cwd, o) {
  const idx = readIndexPaths(cwd);
  if (!idx || idx.rels.length === 0) { _clearCursor(cwd); return { removals: [], next: null }; }
  const unseen = [];
  for (let i = 0; i < idx.rels.length; i++) {
    if (o.reached.has(idx.abs[i])) continue;
    const k = idx.rels[i];
    if (o.entries.has(k)) continue;
    if (matchesIgnore(k, o.ignore) || !_inScope(k, o.outOfScope)) continue;
    unseen.push(k);
  }
  if (unseen.length === 0) { _clearCursor(cwd); return { removals: [], next: null }; }
  unseen.sort();
  let start = _readCursor(cwd);
  if (start >= unseen.length) start = 0;
  const n = Math.min(RECONCILE_LIMIT, unseen.length);
  const removals = [];
  for (let i = 0; i < n; i++) {
    const k = unseen[(start + i) % unseen.length];
    try {
      fs.lstatSync(path.join(cwd, k));
    } catch (err) {
      // ENOENT/ENOTDIR: the path is gone. Any other error (EACCES, EIO) is not evidence of removal.
      if (err.code === 'ENOENT' || err.code === 'ENOTDIR') removals.push(k);
    }
  }
  // Paths not yet inspected remain: the next window starts at `next`. Written by the caller after the window's removals are recorded.
  if (unseen.length > n) return { removals, next: { cursor: (start + n) % unseen.length, pending: unseen.length - n } };
  _clearCursor(cwd);
  return { removals, next: null };
}

/**
 * Whether a legacy (unverified) entry has been superseded by a change to its file.
 * Entries with `src` are judged by overlay.isUnchanged instead.
 */
function _legacyCurrent(have, changed, now) {
  if (have.additive) return false;
  // A timestamp in the future (clock skew, a restored file) cannot be ordered against any
  // entry's stamp, so a whole-file entry that exists covers it.
  return have.at >= Math.floor(changed) || changed > now + FUTURE_SLACK_MS;
}

/**
 * Re-extract source files changed since the last generate.
 * @param {string} cwd
 * @param {{force?:boolean, now?:number}} [opts]
 * @returns {number} overlay entries persisted (a failed write is reported, not counted)
 */
function freshen(cwd, opts = {}) {
  const now = opts.now != null ? opts.now : Date.now();
  if (!opts.force) {
    if (now - (_lastRun.get(cwd) || 0) < THROTTLE_MS) return 0;
  }
  _lastRun.set(cwd, now);

  try {
    // When the base index began: the retrieval index knows exactly (read from its
    // head, not parsed); a repo with only a context file falls back to that
    // file's mtime.
    const stamp = readIndexStamp(cwd);
    const base = Number.isFinite(stamp) ? stamp : _contextMtime(cwd);
    const entries = overlay.load(cwd);
    // Nothing to heal: no generated context AND no live overlay.
    if (base === 0 && entries.size === 0) return 0;

    const cfg = _readConfig(cwd);
    // A pin wins; without one, the roots detection chose (#934) — otherwise a
    // zero-config repo whose code sits in `django/` or `internal/` never has an
    // edit healed, and `ask` answers from the pre-edit index.
    const srcDirs = Array.isArray(cfg.srcDirs) && cfg.srcDirs.length
      ? cfg.srcDirs
      : resolveGraphDirs(cwd, DEFAULT_SRC_DIRS).srcDirs;
    const exclude = new Set([...DEFAULT_EXCLUDE, ...(Array.isArray(cfg.exclude) ? cfg.exclude : [])]);
    const maxDepth = Number.isFinite(cfg.maxDepth) ? cfg.maxDepth : 8;

    const walked = [];
    const failedDirs = [];
    const outOfScope = [];
    for (const d of srcDirs) {
      const abs = path.isAbsolute(d) ? d : path.join(cwd, d);
      if (fs.existsSync(abs)) _walk(abs, exclude, walked, 0, maxDepth, failedDirs);
      else outOfScope.push(_relPosix(cwd, abs));
    }
    for (const d of failedDirs) outOfScope.push(_relPosix(cwd, d));
    // Roots may nest (`.` beside `src`); a file is healed once however often the
    // walk reached it.
    // The walk may reach a file more than once (nested roots): the Set keeps one.
    const reached = new Set(walked); // every file the walk saw, whether or not it changed
    const files = [...reached];
    const ignore = loadIgnorePatterns(cwd); // the same filter a full run applies

    // Candidates = files whose recorded picture may be wrong. "Changed" is the later of
    // mtime and ctime: `mv`, `git mv` and `cp -p` keep a file's mtime but move its ctime,
    // and a moved file is new to the index.
    const candidates = [];
    const walkedKeys = new Set();
    // Entry keys by absolute path: a walked file with an entry is found by a map lookup, not a path
    // computation. A file with no entry needs its key only when it changed after the index.
    const keyOfAbs = new Map();
    for (const k of entries.keys()) keyOfAbs.set(path.join(cwd, k), k);
    for (const f of files) {
      let st;
      try { st = fs.statSync(f); } catch (_) { continue; }
      let key = keyOfAbs.get(f);
      if (key === undefined) {
        if (Math.max(st.mtimeMs, st.ctimeMs) <= base) continue;
        key = overlay.relKey(cwd, f);
      }
      if (!key || matchesIgnore(key, ignore)) continue;
      walkedKeys.add(key);
      const have = entries.get(key);
      // A removal recorded earlier is not evidence the file is still gone: a directory moved back
      // keeps its children's ctime, so the restored file would look older than the removal. The file
      // is observed again instead, and the removal is replaced only by a read that finds signatures.
      if (have && have.deleted) { candidates.push(key); continue; }
      if (have && have.src) {
        if (!overlay.isUnchanged(f, have, st)) candidates.push(key);
        continue;
      }
      const changed = Math.max(st.mtimeMs, st.ctimeMs);
      if (changed <= base) continue;
      if (have && _legacyCurrent(have, changed, Date.now())) continue;
      candidates.push(key);
    }
    // Overlay entries for files the walk did not reach: a removal the watcher or a hook has not
    // recorded yet, or a file that changed outside the walk.
    // An unverified entry (its content came from notify_file_created, not from disk) is removed only when the
    // base index holds its path: the file existed at the last refresh, so its absence is a removal. A path the
    // index never held keeps the content the agent supplied, as the notify contract states; notify_file_deleted,
    // the watcher or a full run removes it.
    let baseKeys = null;
    const inBase = (key) => {
      if (baseKeys === null) { const idx = readIndexPaths(cwd); baseKeys = new Set(idx ? idx.rels : []); }
      return baseKeys.has(key);
    };
    for (const [key, have] of entries) {
      if (walkedKeys.has(key) || matchesIgnore(key, ignore)) continue;
      if (!have.src) {
        if (!have.deleted && inBase(key)) { try { fs.lstatSync(path.join(cwd, key)); } catch (err) { if (err.code === 'ENOENT' || err.code === 'ENOTDIR') candidates.push(key); } }
        continue;
      }
      const abs = path.join(cwd, key);
      let st;
      try { st = fs.statSync(abs); } catch (err) {
        if ((err.code === 'ENOENT' || err.code === 'ENOTDIR') && !have.deleted) candidates.push(key);
        continue;
      }
      if (!overlay.isUnchanged(abs, have, st)) candidates.push(key);
    }
    // Base-index paths the walk did not reach and that are confirmed absent (watcher off). Only these get
    // a removal entry; the planning step below sends them to the writer lock, which re-checks them.
    const { removals, next } = _reconcileRemovals(cwd, { reached, entries, ignore, outOfScope });
    for (const key of removals) candidates.push(key);
    const reconciled = new Set(removals);
    if (candidates.length === 0) { if (next) _writeCursor(cwd, next.cursor, next.pending); return 0; }

    // One python3 process for the stale Python files, not one each (#970).
    try { require('../extractors/python').prefetch(candidates.map((k) => path.join(cwd, k))); } catch (_) {}
    const entryCfg = entryConfig(cwd);
    // Planning reads the view loaded above, once per attempt, not once per file. Each item carries the
    // entry it was planned from, and publish checks it against the store under the writer lock. A view a
    // concurrent writer has changed is planned again; nothing is written from it.
    let planning = entries;
    const build = (rel) => {
      const abs = path.join(cwd, rel);
      let obs;
      // A file that cannot be read is skipped, as the parent did: one unreadable candidate must not stop the
      // refresh for every other file. Nothing is recorded for it, so neither a removal nor a stale entry is written.
      try { obs = overlay.observeFile(abs); } catch (_) { return null; }
      if (obs.kind) return null;
      const have = planning.get(rel);
      if (obs.missing) {
        // A removal is recorded only over an entry that holds something to remove. With nothing planned to
        // remove, the item still goes to the lock, which decides against the store as it is then.
        // Nothing to remove. A path confirmed absent by reconciliation (no entry yet) is recorded as removed;
        // the lock re-observes it, so a path re-created in the meantime is planned again instead.
        if (!have || have.deleted) {
          const removal = !have && reconciled.has(rel);
          return { abs, obs, entry: removal ? { at: obs.at, deleted: true } : null, plan: have };
        }
        return { abs, obs, entry: { at: obs.at, deleted: true }, plan: have };
      }
      // Same bytes as the entry already describes: nothing to record. This is the racy-clean case (the stat
      // is not trusted yet). The lock confirms the store still agrees; no write happens when it does.
      if (have && have.src && have.src.h === obs.h) return { abs, obs, entry: null, plan: have };
      try {
        const { sigs, more } = entryParts(abs, obs.text, cwd, entryCfg);
        // An empty result is not recorded: this tier cannot tell a file with no
        // signatures from an extractor that failed, and a wrong removal is worse
        // than a stale entry the next full run replaces. A scanner that cannot
        // run throws and lands here too — nothing unredacted is ever stored.
        if (sigs.length === 0) return null;
        const entry = { at: obs.at, sigs };
        if (more.length > 0) entry.more = more;
        return { abs, obs, entry, plan: have };
      } catch (_) {
        return null;
      }
    };
    const r = overlay.publish(cwd, candidates, build, {
      beforeAttempt: () => { planning = overlay.load(cwd); },
    });
    if (!r.ok) { overlay.warnOnce(r.failure); }
    // A window that had removals advances only once they are recorded; a window without removals advances at once.
    if (next && (removals.length === 0 || r.ok)) _writeCursor(cwd, next.cursor, next.pending);
    return r.written;
  } catch (_) {
    return 0;
  }
}

module.exports = { freshen };
