'use strict';

/**
 * Live overlay (#926): what changed since the last full index, applied at read time.
 *
 * WHY THIS EXISTS
 * ---------------
 * The retrieval index (`.context/sig-index.json`) is rewritten only by a full
 * `generate`. Between two runs the code keeps changing, and three writers tried
 * to keep queries honest — the MCP notify hooks, the read-time `freshen`, and
 * (now) the watcher. They wrote into `.sigmap-cache.json`, which the reader then
 * MERGED with the index under "the entry with more signatures wins". So an edit
 * could only ever add: rename a function, drop one, or delete a file and the
 * stale entry won, because the old list was as long or longer. Reproduced on
 * v8.71.0: after `freshen()` a renamed symbol was still listed and its new name
 * was not.
 *
 * This store is the authoritative half of that arrangement. An entry says "as of
 * `at`, this file contributes exactly these signatures" (or: nothing, it is gone),
 * and it REPLACES the base entry for as long as it is newer than the base index.
 * Once a full run starts after `at`, the base has seen the change and the entry
 * is simply ignored — no invalidation protocol, no version stamp to disagree about.
 *
 * It is a separate file from `.sigmap-cache.json` on purpose: that cache is
 * version-stamped by SigMap's own VERSION when `generate` writes it and by the
 * PROJECT's package.json version when the hooks write it, so two writers busted
 * each other's entries. This store has no stamp to bust.
 *
 * Entry shapes (keys are repo-relative, forward slashes):
 *   { at, sigs: string[] }                 replace the file's signatures
 *   { at, deleted: true }                  the file contributes nothing now
 *   { at, sigs: string[], additive: true } add these to whatever the file has
 *   any of the above with `src`            the entry was built from the bytes `src` describes
 *
 * SOURCE IDENTITY (`src`)
 * -----------------------
 * A producer reads a file, extracts, and publishes later. In between the file may
 * change, and an older extraction must never overwrite a newer one. So a producer
 * records what it READ (`observeFile`: SHA-1 of the bytes, size, mtime, ctime, inode),
 * extracts outside the writer lock, and publishes with `updateObserved`, which re-reads
 * the file under the lock and commits only when those bytes are still the current ones.
 * Commit order and timestamps play no part: a stale extraction cannot pass the check.
 *
 * `isUnchanged` lets a reader trust a stored `src` from the stat alone, following the
 * racy-clean rule of the extraction cache: a file last modified less than RACY_MS before
 * the entry was observed is re-read, because a second write within the same clock tick
 * can keep the size, mtime and ctime.
 *
 * WRITER LOCK AND FAILURES
 * ------------------------
 * `updateEx` and `updateObserved` report why a write did not land (`failure.category`),
 * and the text the user sees is `describeFailure`. A malformed, truncated, invalid or
 * unreadable overlay is never replaced: writers refuse, and the file is left byte for byte.
 * The lock is never reclaimed automatically (see the lock section). Readers keep working
 * on the base index when the overlay cannot be read.
 *
 * Zero-dependency, bundle-safe (fs, os, path, and the extraction cache's content hash).
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { contentHash, RACY_MS } = require('./extract-cache');

const DIR = '.context';
const OVERLAY_FILE = 'overlay.json';
const LIVE_FILE = 'live.json';
const SCHEMA = 1;

// An entry stamped further ahead than this is not a clock error SigMap can reason
// about (an NTP step backwards, a VM resume, a hand-edited file): it would outlive
// every full run and shadow the fresh base entry, so it is not trusted.
const MAX_FUTURE_SKEW_MS = 5 * 60 * 1000;

const LOCK_FILE = 'overlay.json.lock';
const LOCK_WAIT_MS = 2000;
const LOCK_POLL_MS = 5;
const MAX_ATTEMPTS = 3;
const DEDUPE_MS = 60 * 1000;

const SHOWN_OVERLAY = path.posix.join(DIR, OVERLAY_FILE);
const SHOWN_LOCK = path.posix.join(DIR, LOCK_FILE);

function overlayPath(cwd) { return path.join(cwd, DIR, OVERLAY_FILE); }
function livePath(cwd) { return path.join(cwd, DIR, LIVE_FILE); }
function lockPath(cwd) { return path.join(cwd, DIR, LOCK_FILE); }

/** Repo-relative key with forward slashes, or null for a path outside `cwd` or one the store cannot hold. */
function relKey(cwd, p) {
  const rel = path.relative(cwd, path.resolve(cwd, p)).replace(/\\/g, '/');
  // The reader's key rule decides: a key it rejects, once written, makes every later write refuse the store.
  return rel.startsWith('..') || !_validKey(rel) ? null : rel;
}

// ── Failures ────────────────────────────────────────────────────────────────
// A failure is { ok: false, category, code, message }. `category` is stable and is what
// callers and tests match on; `message` names only the file (relative), the OS error code,
// and what to do. It never contains file contents or absolute paths.

const PERMISSION_CODES = new Set(['EACCES', 'EPERM', 'EROFS']);

const FAILURE_TEXT = {
  corrupt: () => `${SHOWN_OVERLAY} is not a valid overlay (malformed, truncated or invalid structure). `
    + `Writes are refused and the file is left unchanged. Run \`sigmap doctor\` for detail. To recover, `
    + `move or delete ${SHOWN_OVERLAY} (keep a copy if you want to inspect it), then run \`sigmap\`. `
    + 'The next change re-creates the overlay.',
  unreadable: (code) => `${SHOWN_OVERLAY} cannot be read (${code}). Writes are refused and the file is left unchanged. `
    + `Restore read access to ${SHOWN_OVERLAY}, or move or delete it as for a corrupt overlay, then run \`sigmap\`.`,
  permission: (code) => `the .context directory cannot be written (${code}). The overlay is unchanged. `
    + 'Fix the permissions on .context/ and retry the change.',
  'temp-write': (code) => `a temporary overlay file could not be written (${code}). The overlay is unchanged. `
    + 'Free disk space or fix permissions, then retry the change.',
  rename: (code) => `${SHOWN_OVERLAY} could not be replaced (${code}). The previous overlay is still in place. `
    + 'Retry the change; if this repeats, check the filesystem.',
  'lock-create': (code) => `the writer lock ${SHOWN_LOCK} could not be created (${code}). The change was not recorded. `
    + 'Fix the permissions on .context/ and retry.',
  'lock-held': (code, pid) => `another process (pid ${pid || 'unknown'}) still held ${SHOWN_LOCK} after `
    + `${LOCK_WAIT_MS / 1000} s. The change was not recorded. Retry; the next full run supersedes it.`,
  'lock-stale': (code, pid) => `${SHOWN_LOCK} was left by process ${pid}, which is no longer running. `
    + 'Automatic recovery is disabled because it cannot be made safe. Check for a running watcher or MCP server with '
    + '`sigmap daemon status`; if none is running, delete '
    + `${SHOWN_LOCK} and retry.`,
  'lock-unreadable': () => `${SHOWN_LOCK} exists but holds no readable owner record. A writer may have stopped while `
    + 'creating it. If no sigmap process is running (check with `sigmap daemon status`), delete it and retry.',
  'lock-lost': () => `${SHOWN_LOCK} was removed or replaced while this change was being written, so the change may `
    + 'not be safe to keep. Run `sigmap` to rebuild the index from the sources, then retry.',
  'lock-release': () => `${SHOWN_LOCK} could not be removed after the change was written. A later writer will report `
    + `it as held; check the filesystem, then delete ${SHOWN_LOCK} when no sigmap process is running.`,
  callback: (code) => `the change could not be computed (${code}). Nothing was written.`,
  'stale-source': () => 'the source file kept changing or could not be read, so the change was not recorded. '
    + 'Check that the file is readable and save it once more; sigmap will record it on the next read.',
};

function _fail(category, code, pid) {
  const text = FAILURE_TEXT[category];
  // Every write failure starts the same way, so a caller can recognise it and the category says why.
  const message = `could not write ${SHOWN_OVERLAY} (${category}). ${text ? text(code || 'unknown', pid) : ''}`.trim();
  return { ok: false, category, code: code || null, message };
}

/** The user-facing sentence for a failure returned by this module. */
function describeFailure(failure) {
  return failure && failure.message ? failure.message : 'the overlay was not updated';
}

// Stderr output for failures that a long-lived caller would otherwise repeat on every
// read: one line per (category, file) per DEDUPE_MS, with the number suppressed since.
const _reported = new Map();

/**
 * Write a failure to stderr, at most once per category per minute. Never writes to stdout:
 * the MCP server speaks JSON-RPC on stdout.
 * @returns {boolean} whether a line was written
 */
function warnOnce(failure, sink) {
  if (!failure || failure.ok !== false) return false;
  const key = failure.category;
  const now = Date.now();
  const seen = _reported.get(key);
  if (seen && now - seen.at < DEDUPE_MS) { seen.suppressed++; return false; }
  const suppressed = seen ? seen.suppressed : 0;
  _reported.set(key, { at: now, suppressed: 0 });
  const note = suppressed ? ` (${suppressed} similar warning${suppressed === 1 ? '' : 's'} suppressed)` : '';
  const line = `[sigmap] overlay: ${describeFailure(failure)}${note}\n`;
  (sink || ((s) => process.stderr.write(s)))(line);
  return true;
}

function _stage(category, err) {
  const e = new Error(category);
  e.stage = category;
  e.code = (err && err.code) || 'EIO';
  return e;
}

// ── Writer lock ─────────────────────────────────────────────────────────────
// Every writer runs its read-merge-write inside this lock, so two processes (the
// watcher, the MCP server, the CLI) cannot each save a map missing the other's
// entries. Readers take no lock: writeAtomic makes each save a complete file.
//
// The lock is a file created with O_EXCL. Its record holds the owner's pid, host and a
// random token. Only the owner removes it, and only after checking the token.
//
// NO AUTOMATIC RECLAIM. A lock left by a dead owner is reported (`lock-stale`) and left in
// place. Removing it needs a check of the owner and a separate unlink; between those two
// calls another process can create a successor lock, and the unlink then removes the
// successor's lock. Two reclaimers can do this, so no compare-and-unlink is safe with only
// create, read, rename and unlink. The failure is bounded and the recovery is explicit.

function _sleep(ms) { Atomics.wait(_sleepCell, 0, 0, ms); }
const _sleepCell = new Int32Array(new SharedArrayBuffer(4));

function _readRaw(file) {
  try { return fs.readFileSync(file, 'utf8'); } catch (_) { return null; }
}

function _parseOwner(raw) {
  try {
    const o = JSON.parse(raw);
    return o && typeof o.token === 'string' && Number.isInteger(o.pid) && o.pid > 0 && typeof o.host === 'string' ? o : null;
  } catch (_) { return null; }
}

/** True only when the owner is provably gone: same host, and its pid no longer exists. */
function _ownerGone(owner) {
  if (owner.host !== os.hostname() || owner.pid === process.pid) return false;
  try { process.kill(owner.pid, 0); return false; } catch (err) { return err.code === 'ESRCH'; }
}

function _lockError(category, pid) {
  const e = new Error(category);
  e.stage = category;
  e.code = null;
  e.pid = pid || null;
  return e;
}

/** Take the lock; returns its token. Throws a stage error when it cannot, without waiting past LOCK_WAIT_MS. */
function _acquire(cwd) {
  const file = lockPath(cwd);
  try { fs.mkdirSync(path.dirname(file), { recursive: true }); } catch (err) { throw _stage('permission', err); }
  const token = `${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 10)}`;
  const record = JSON.stringify({ token, pid: process.pid, host: os.hostname(), at: Date.now() });
  const deadline = Date.now() + LOCK_WAIT_MS;
  for (;;) {
    let fd = null;
    try {
      fd = fs.openSync(file, 'wx');
    } catch (err) {
      if (err.code !== 'EEXIST') throw _stage(PERMISSION_CODES.has(err.code) ? 'permission' : 'lock-create', err);
    }
    if (fd !== null) {
      try {
        fs.writeSync(fd, record);
      } catch (err) {
        fs.closeSync(fd);
        try { fs.unlinkSync(file); } catch (_) { /* the lock was ours; nothing else to undo */ }
        throw _stage('lock-create', err);
      }
      fs.closeSync(fd);
      return token;
    }
    const raw = _readRaw(file);
    if (raw === null) {
      // Removed between the failed create and the read: try again straight away.
      if (Date.now() >= deadline) throw _lockError('lock-held', null);
      continue;
    }
    const owner = _parseOwner(raw);
    if (owner && _ownerGone(owner)) throw _lockError('lock-stale', owner.pid);
    if (Date.now() >= deadline) throw _lockError(owner ? 'lock-held' : 'lock-unreadable', owner ? owner.pid : null);
    _sleep(LOCK_POLL_MS);
  }
}

/**
 * Remove the lock if it still carries our token.
 * @returns {'released'|'lost'|'failed'} 'lost': the record was gone or belongs to someone else
 */
function _release(file, token) {
  const raw = _readRaw(file);
  if (raw === null) return 'lost';
  const owner = _parseOwner(raw);
  if (!owner || owner.token !== token) return 'lost';
  try { fs.unlinkSync(file); return 'released'; } catch (_) { return 'failed'; }
}

// ── Reading the store ───────────────────────────────────────────────────────

function _valid(e) {
  return !!e && typeof e === 'object' && Number.isFinite(e.at)
    && (e.deleted === true || (Array.isArray(e.sigs) && e.sigs.every((s) => typeof s === 'string')))
    && (e.more === undefined || (Array.isArray(e.more) && e.more.every((s) => typeof s === 'string')));
}

function _validSrc(s) {
  if (s === undefined) return true;
  return !!s && typeof s === 'object'
    && typeof s.h === 'string' && /^[0-9a-f]{40}$/.test(s.h)
    && Number.isFinite(s.z) && s.z >= 0 && Number.isFinite(s.m) && Number.isFinite(s.c) && Number.isFinite(s.i);
}

function _validKey(rel) {
  if (typeof rel !== 'string' || rel.length === 0 || rel.startsWith('/') || /^[A-Za-z]:/.test(rel)) return false;
  // Same rule as split('/') with no empty and no '..' segment, without allocating an array per key.
  let start = 0;
  for (let i = 0; i <= rel.length; i++) {
    if (i === rel.length || rel.charCodeAt(i) === 47) {
      const len = i - start;
      if (len === 0) return false;
      if (len === 2 && rel.charCodeAt(start) === 46 && rel.charCodeAt(start + 1) === 46) return false;
      start = i + 1;
    }
  }
  return true;
}

/**
 * The state of the store on disk, without changing it.
 * @returns {{state:'absent'|'ok', entries:Map} | {state:'corrupt', reason:string} | {state:'unreadable', code:string}}
 */
function _inspect(cwd) {
  let raw;
  try {
    raw = fs.readFileSync(overlayPath(cwd), 'utf8');
  } catch (err) {
    if (err.code === 'ENOENT') return { state: 'absent', entries: new Map() };
    return { state: 'unreadable', code: err.code || 'EIO' };
  }
  let data;
  try { data = JSON.parse(raw); } catch (_) {
    // Any parse failure is 'malformed-json': a truncated file and a garbled one need the same recovery.
    return { state: 'corrupt', reason: 'malformed-json' };
  }
  if (!data || typeof data !== 'object' || Array.isArray(data) || data.schema !== SCHEMA) {
    return { state: 'corrupt', reason: 'schema' };
  }
  if (!data.entries || typeof data.entries !== 'object' || Array.isArray(data.entries)) {
    return { state: 'corrupt', reason: 'entries' };
  }
  const horizon = Date.now() + MAX_FUTURE_SKEW_MS;
  const entries = new Map();
  let malformed = false;
  for (const [rel, e] of Object.entries(data.entries)) {
    // A malformed entry makes the store 'corrupt' for WRITES (nothing is rewritten, the bytes stay as
    // they are). Readers keep the well-formed entries, as they always have.
    if (!_validKey(rel) || !_valid(e) || !_validSrc(e.src)) { malformed = true; continue; }
    if (e.at <= horizon) entries.set(rel, e);
  }
  return malformed ? { state: 'corrupt', reason: 'entry-shape', entries } : { state: 'ok', entries };
}

/** The state of the overlay file: 'absent', 'ok', 'corrupt' or 'unreadable' (for `sigmap doctor`). */
function inspect(cwd) {
  const r = _inspect(cwd);
  return { state: r.state, reason: r.reason || null, code: r.code || null, entries: r.state === 'ok' ? r.entries.size : 0 };
}

/**
 * Every well-formed overlay entry. An empty Map when the store is absent, unreadable, not parseable
 * as an overlay, or of another schema: then the base index stands. A store with a malformed entry
 * still serves its good entries.
 * @param {string} cwd
 * @returns {Map<string, {at:number, sigs?:string[], deleted?:boolean, additive?:boolean, src?:object}>}
 */
function load(cwd) {
  const r = _inspect(cwd);
  return r.state === 'ok' || r.reason === 'entry-shape' ? r.entries : new Map();
}

// ── Source identity ─────────────────────────────────────────────────────────

function _sameStat(a, b) {
  return a.size === b.size && a.mtimeMs === b.mtimeMs && a.ctimeMs === b.ctimeMs && a.ino === b.ino;
}

function _readBytes(fd, size) {
  const buf = Buffer.alloc(size);
  let off = 0;
  while (off < size) {
    const n = fs.readSync(fd, buf, off, size - off, off);
    if (n === 0) break;
    off += n;
  }
  return off === size ? buf : buf.subarray(0, off);
}

/**
 * What a file holds right now: its bytes' SHA-1 and text, and its stat. The stat is taken
 * before and after the read, and the read is repeated if the file changed in between.
 *
 * @param {string} abs
 * @returns {{at:number, missing:true} | {at:number, kind:'dir'|'other'|'changing'} |
 *           {at:number, missing:false, h:string, text:string, fp:{z:number,m:number,c:number,i:number}}}
 */
function observeFile(abs) {
  const at = Date.now();
  let fd;
  try {
    // O_NONBLOCK: opening a named pipe for reading otherwise waits for a writer, before fstat can
    // tell that it is not a file. It has no effect on a regular file and is undefined on Windows.
    fd = fs.openSync(abs, fs.constants.O_RDONLY | (fs.constants.O_NONBLOCK || 0));
  } catch (err) {
    if (err.code === 'ENOENT' || err.code === 'ENOTDIR') return { at, missing: true };
    throw err;
  }
  try {
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      const before = fs.fstatSync(fd);
      if (!before.isFile()) return { at, kind: before.isDirectory() ? 'dir' : 'other' };
      const buf = _readBytes(fd, before.size);
      const after = fs.fstatSync(fd);
      if (_sameStat(before, after) && buf.length === before.size) {
        return {
          at, missing: false, h: contentHash(buf), text: buf.toString('utf8'),
          fp: { z: before.size, m: before.mtimeMs, c: before.ctimeMs, i: before.ino },
        };
      }
    }
    return { at, kind: 'changing' };
  } finally {
    fs.closeSync(fd);
  }
}

/** Whether an observation still describes the file: same bytes, or both absent. */
function _sameSource(obs, cur) {
  if (obs.kind || cur.kind) return false;
  if (obs.missing || cur.missing) return obs.missing === cur.missing;
  return obs.h === cur.h;
}

// Files whose content was verified after their last change was RACY_MS in the past. Keyed by
// absolute path: the stat at verification time, so a later stat that matches needs no read.
const _final = new Map();

/**
 * Record that `obs` (a complete observation) matched the file, so a later stat that is
 * unchanged can be trusted without reading. Only final observations are recorded.
 */
function markVerified(abs, obs) {
  if (!obs || obs.missing || obs.kind) return;
  const settled = Math.max(obs.fp.m, obs.fp.c) <= obs.at - RACY_MS;
  if (settled) _final.set(abs, { h: obs.h, z: obs.fp.z, m: obs.fp.m, c: obs.fp.c, i: obs.fp.i });
}

/**
 * Whether an entry's stored `src` still describes the file from its stat alone, so no read
 * is needed. False when the stat differs, or when the file changed within RACY_MS of the
 * entry's stamp (the stat can then not be trusted; re-read it instead).
 * @param {string} abs - the file's absolute path
 * @param {object} entry
 * @param {{size:number, mtimeMs:number, ctimeMs:number, ino:number}} st
 */
function isUnchanged(abs, entry, st) {
  const s = entry && entry.src;
  if (!s || !st) return false;
  if (s.z !== st.size || s.m !== st.mtimeMs || s.c !== st.ctimeMs || s.i !== st.ino) return false;
  if (Math.max(s.m, s.c) <= entry.at - RACY_MS) return true;
  const f = _final.get(abs);
  return !!f && f.z === st.size && f.m === st.mtimeMs && f.c === st.ctimeMs && f.i === st.ino;
}

// ── Writing the store ───────────────────────────────────────────────────────

/** Write-then-rename so a concurrent reader never sees half a file. Throws a stage error. */
/** The store as the file holds it. Serialized once per check; a no-op is a byte-equal result. */
function _text(entries) {
  return JSON.stringify({ schema: SCHEMA, entries: Object.fromEntries(entries) });
}

function _save(cwd, text) {
  const file = overlayPath(cwd);
  try { fs.mkdirSync(path.dirname(file), { recursive: true }); } catch (err) { throw _stage('permission', err); }
  const tmp = `${file}.${process.pid}.tmp`;
  try {
    fs.writeFileSync(tmp, text, 'utf8');
  } catch (err) {
    _unlinkQuiet(tmp);
    throw _stage(PERMISSION_CODES.has(err.code) ? 'permission' : 'temp-write', err);
  }
  try {
    fs.renameSync(tmp, file);
  } catch (err) {
    _unlinkQuiet(tmp);
    throw _stage('rename', err);
  }
}

function _unlinkQuiet(file) {
  try { fs.unlinkSync(file); } catch (_) { /* nothing to remove */ }
}


/**
 * Run `fn` on the entries under the writer lock and save them if they changed.
 * Never throws; returns the outcome.
 * @returns {{ok:boolean, changed:boolean, value?:any, failure?:object}}
 */
function _run(cwd, fn) {
  let token;
  try {
    token = _acquire(cwd);
  } catch (err) {
    return { ok: false, changed: false, failure: _fail(err.stage || 'lock-create', err.code, err.pid) };
  }
  let out;
  try {
    out = _apply(cwd, fn);
  } finally {
    // Release whatever happened inside. The outcome is decided below, not here.
    out = _settle(out, _release(lockPath(cwd), token));
  }
  return out;
}

/** The read, the callback and the save, under the lock. Returns the outcome; never throws. */
function _apply(cwd, fn) {
  const r = _inspect(cwd);
  if (r.state === 'corrupt') return { ok: false, changed: false, failure: _fail('corrupt', r.reason) };
  if (r.state === 'unreadable') return { ok: false, changed: false, failure: _fail('unreadable', r.code) };
  const entries = r.entries;
  const before = _text(entries);
  let value;
  try {
    value = fn(entries);
  } catch (err) {
    return { ok: false, changed: false, failure: _fail('callback', err && err.code ? err.code : (err && err.name) || 'Error') };
  }
  const after = _text(entries);
  if (after === before) return { ok: true, changed: false, value };
  try {
    _save(cwd, after);
  } catch (err) {
    return { ok: false, changed: false, failure: _fail(err.stage || 'rename', err.code) };
  }
  return { ok: true, changed: true, value };
}

/** A successful outcome stays successful only if the lock was ours to the end. */
function _settle(out, released) {
  if (!out.ok) return out;
  if (released === 'lost') return { ok: false, changed: out.changed, failure: _fail('lock-lost') };
  if (released === 'failed') return { ok: false, changed: out.changed, failure: _fail('lock-release') };
  return out;
}

/** Whether two stored entries are the same record (undefined equals only undefined). */
function _sameEntry(a, b) {
  if (a === undefined || b === undefined) return a === b;
  return JSON.stringify(a) === JSON.stringify(b);
}

/**
 * Read-modify-write the store in one step, under the writer lock, so no other writer's
 * entries can be lost between the read and the write. The function receives the live Map.
 *
 * @param {string} cwd
 * @param {(entries: Map) => void} fn
 * @returns {boolean} whether the store is now as `fn` left it (true for a no-op)
 */
function update(cwd, fn) {
  return updateEx(cwd, fn).ok;
}

/**
 * `update` with the reason for a failure. A no-op is `ok: true, changed: false`; a failed write
 * is `ok: false` with `failure.category` and `failure.message`. The stored overlay is never
 * changed by a failed call.
 * @returns {{ok:boolean, changed:boolean, value?:any, failure?:{category:string,code:string|null,message:string}}}
 */
function updateEx(cwd, fn) {
  const r = _run(cwd, fn);
  return { ok: r.ok, changed: r.changed, value: r.value, failure: r.failure };
}

/**
 * Record one entry unless the store already holds a NEWER one for the file.
 *
 * Entries with `src` were verified against the file under the lock, so each one describes
 * the current bytes at its commit and either may replace the other. A removal has no `src`,
 * but it is recorded only after the file was found missing, so it counts as verified too. An
 * unverified entry may not replace an entry stamped at or after its own time; a verified one
 * wins a tie with it. Ties between unverified entries keep the existing one.
 *
 * @returns {boolean} whether the entry was recorded
 */
function put(entries, rel, entry) {
  // Not every key comes through relKey (removals use base-index paths).
  if (!_validKey(rel)) return false;
  const cur = entries.get(rel);
  if (cur) {
    if (entry.src && cur.src) { entries.set(rel, entry); return true; }
    if (entry.src || entry.deleted) { if (cur.at > entry.at) return false; }
    else if (cur.at >= entry.at) return false;
  }
  entries.set(rel, entry);
  return true;
}

/**
 * Publish entries built from observations, committing each one only if its file still holds
 * the observed bytes. The comparison happens under the writer lock; the caller has already
 * extracted outside it.
 *
 * An item may carry `plan`: the entry the caller planned from. Under the lock the store's entry must
 * still equal `plan`; otherwise the item is stale and is planned again. `opts.beforeAttempt(n)` runs
 * before each retry so the caller can re-read its planning view once per attempt.
 *
 * @param {string} cwd
 * @param {Array<{rel:string, abs:string, obs:object, entry:object}>} items
 *        `entry` carries `at` (the observation's `at`) and either `sigs`, `more` or `deleted: true`.
 *        A `deleted` entry for a file that is still present is an unverified removal and goes stale.
 * @returns {{ok:boolean, changed:boolean, written:number, stale:string[], failure?:object}}
 */
/**
 * Items that write nothing are checked against one read of the store, without the writer lock, so an
 * unchanged refresh takes no lock and creates no lock file. A batch with a write takes the locked path.
 */
function _verifyOnly(cwd, items) {
  const r = _inspect(cwd);
  if (!r.entries) return { ok: true, changed: false, written: 0, stale: [] };
  const stale = [];
  for (const it of items) {
    let cur;
    // Unreadable now: not evidence of the bytes it was planned from, so it is stale and planned again.
    try { cur = observeFile(it.abs); } catch (_) { stale.push(it.rel); continue; }
    if (!_sameSource(it.obs, cur)) { stale.push(it.rel); continue; }
    if ('plan' in it && !_sameEntry(it.plan, r.entries.get(it.rel))) { stale.push(it.rel); continue; }
    if (!cur.missing) markVerified(it.abs, cur);
  }
  return { ok: true, changed: false, written: 0, stale };
}

function updateObserved(cwd, items) {
  if (items.every((it) => !it.entry)) {
    const v = _verifyOnly(cwd, items);
    return { ok: true, changed: false, written: 0, stale: v.stale };
  }
  const r = _run(cwd, (entries) => {
    const stale = [];
    let written = 0;
    for (const it of items) {
      let cur;
      // Unreadable under the lock: stale, so it is planned again. This keeps one unreadable file from failing the batch.
      try { cur = observeFile(it.abs); } catch (_) { stale.push(it.rel); continue; }
      // An item with no entry only verifies its plan: nothing to write if the store agrees.
      const wantsGone = !it.entry || it.entry.deleted === true;
      if (!_sameSource(it.obs, cur) || (!wantsGone && cur.missing)) { stale.push(it.rel); continue; }
      if ('plan' in it && !_sameEntry(it.plan, entries.get(it.rel))) { stale.push(it.rel); continue; }
      if (!it.entry) { if (!cur.missing) markVerified(it.abs, cur); continue; }
      const entry = Object.assign({}, it.entry);
      if (cur.missing) delete entry.src;
      else entry.src = { h: cur.h, z: cur.fp.z, m: cur.fp.m, c: cur.fp.c, i: cur.fp.i };
      if (put(entries, it.rel, entry)) {
        written++;
        if (!cur.missing) markVerified(it.abs, cur);
      }
    }
    return { stale, written };
  });
  if (!r.ok) return { ok: false, changed: false, written: 0, stale: [], failure: r.failure };
  return { ok: true, changed: r.changed, written: r.value.written, stale: r.value.stale };
}

/**
 * Build and publish entries for a set of files, re-observing the files that changed while
 * they were read. `build(rel)` runs outside the lock and returns `{abs, obs, entry}`, or null
 * when there is nothing to record for that file.
 *
 * @returns {{ok:boolean, written:number, failure?:object, unstable?:string[]}}
 */
function publish(cwd, rels, build, opts = {}) {
  let todo = rels.slice();
  let written = 0;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS && todo.length > 0; attempt++) {
    if (attempt > 1 && typeof opts.beforeAttempt === 'function') opts.beforeAttempt(attempt);
    const items = [];
    for (const rel of todo) {
      const it = build(rel);
      if (it) items.push(Object.assign({ rel }, it));
    }
    if (items.length === 0) return { ok: true, written };
    const r = updateObserved(cwd, items);
    if (!r.ok) return { ok: false, written, failure: r.failure };
    written += r.written;
    todo = r.stale;
  }
  if (todo.length > 0) {
    return { ok: false, written, failure: _fail('stale-source'), unstable: todo };
  }
  return { ok: true, written };
}

/**
 * Apply the overlay to an index, in place. Entries not newer than the base are
 * skipped — a full run has already seen them.
 *
 * @param {Map<string,string[]>} index
 * @param {Map} entries
 * @param {number|null} baseMs - when the base index began; null/0 → every entry is newer
 * @param {Map<string,string[]>} [more] the signatures past what the ranker reads (#982), kept
 *        in step: an entry that replaces a file's signatures carries its own, a deleted file
 *        loses them, an additive entry leaves them
 * @returns {number} entries applied
 */
function apply(index, entries, baseMs, more) {
  // `at` is whole milliseconds and a base derived from a file mtime is fractional.
  const since = Number.isFinite(baseMs) ? Math.floor(baseMs) : 0;
  let applied = 0;
  for (const [rel, e] of entries) {
    if (e.at < since) continue;
    if (e.deleted) { if (more) more.delete(rel); if (index.delete(rel)) applied++; continue; }
    if (!e.sigs || e.sigs.length === 0) continue;
    if (e.additive) {
      const have = index.get(rel) || [];
      const merged = have.slice();
      for (const s of e.sigs) if (!merged.includes(s)) merged.push(s);
      index.set(rel, merged);
    } else {
      index.set(rel, e.sigs);
      if (more) { if (e.more && e.more.length > 0) more.set(rel, e.more); else more.delete(rel); }
    }
    applied++;
  }
  return applied;
}

/** Entries that are still newer than the base — the overlay's live depth. */
function pending(entries, baseMs) {
  const since = Number.isFinite(baseMs) ? Math.floor(baseMs) : 0;
  const out = new Map();
  for (const [rel, e] of entries) if (e.at >= since) out.set(rel, e);
  return out;
}

/**
 * Drop entries a full run has superseded. Called after a full generate, with the
 * instant that run began.
 * @returns {number} entries removed (0 also when the store could not be updated; see warnOnce)
 */
function prune(cwd, baseMs) {
  let removed = 0;
  // Nothing superseded → leave the store (and its mtime) alone, and never create it.
  let any = false;
  for (const e of load(cwd).values()) if (e.at < baseMs) { any = true; break; }
  if (!any) return 0;
  const r = updateEx(cwd, (entries) => {
    for (const [rel, e] of [...entries]) {
      if (e.at < baseMs) { entries.delete(rel); removed++; }
    }
  });
  if (!r.ok) { warnOnce(r.failure); return 0; }
  return removed;
}

// ── Live telemetry (.context/live.json) ──────────────────────────────────────
// Facts only the watcher can measure. Written by the watcher process alone;
// everything derivable (overlay depth, staleness) is computed at read time so it
// can never disagree with the overlay it describes.

function writeAtomic(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  try {
    fs.writeFileSync(tmp, text, 'utf8');
    fs.renameSync(tmp, file);
  } catch (err) {
    _unlinkQuiet(tmp);
    throw err;
  }
}

/** @returns {object|null} the recorded watcher telemetry, or null when none */
function readLive(cwd) {
  try {
    const data = JSON.parse(fs.readFileSync(livePath(cwd), 'utf8'));
    return data && data.schema === SCHEMA ? data : null;
  } catch (_) { return null; }
}

/**
 * Merge `patch` into the telemetry and persist it (`opts.replace` starts from
 * nothing — a fresh watcher must not inherit a dead one's numbers). Never throws.
 */
function writeLive(cwd, patch, opts = {}) {
  try {
    const cur = opts.replace ? {} : (readLive(cwd) || {});
    writeAtomic(livePath(cwd), JSON.stringify(Object.assign({}, cur, patch, { schema: SCHEMA })));
    return true;
  } catch (_) { return false; }
}

module.exports = {
  SCHEMA, overlayPath, livePath, lockPath, relKey,
  load, inspect, update, updateEx, updateObserved, publish, put, apply, pending, prune,
  observeFile, isUnchanged, markVerified,
  describeFailure, warnOnce,
  readLive, writeLive,
};
