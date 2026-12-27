'use strict';

/**
 * Overlay durability (Wave 0 decisions D1, D2 and D3).
 *
 * D1: a malformed, unreadable or structurally invalid overlay refuses writes and keeps its bytes.
 *     Only an ABSENT overlay is initialised. Every refusal is checked byte for byte: SHA-256,
 *     size and mtime before and after, and no temp or lock file left behind.
 * D2: a failed write is reported with a stable category and an explanation, never as success.
 * D3: a parse of an older source state never overwrites a newer observation, whatever the
 *     timestamps say. The checks compare with a clean rebuild of the same project.
 *
 * Faults are injected by replacing one fs call inside this test process. Nothing is injected
 * into the shipped code.
 */

const { test, after } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '../..');
const GEN = path.join(ROOT, 'gen-context.js');
const overlay = require('../../src/cache/overlay');
const { entryParts, entryConfig } = require('../../src/cache/entry');
const { freshen } = require('../../src/cache/freshen');
const { buildSigIndex } = require('../../src/retrieval/ranker');

const IS_ROOT = typeof process.getuid === 'function' && process.getuid() === 0;
const dirs = [];

after(() => {
  for (const d of dirs) {
    try { fs.chmodSync(path.join(d, '.context'), 0o755); } catch (_) { /* absent */ }
    try { fs.rmSync(d, { recursive: true, force: true }); } catch (_) { /* best effort */ }
  }
});

function project(files) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'sigmap-durable-'));
  dirs.push(d);
  for (const [rel, text] of Object.entries(files)) {
    const p = path.join(d, rel);
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, text);
  }
  return d;
}

function seed(d, text) {
  fs.mkdirSync(path.join(d, '.context'), { recursive: true });
  fs.writeFileSync(overlay.overlayPath(d), text);
}

/** The byte-level state of a file: SHA-256, size, mtime and inode. */
function snap(file) {
  const st = fs.statSync(file);
  const bytes = fs.readFileSync(file);
  return {
    sha256: crypto.createHash('sha256').update(bytes).digest('hex'),
    size: st.size,
    mtimeMs: st.mtimeMs,
    ino: st.ino,
  };
}

/** Temp and lock files a writer could leave behind in .context/. */
function leftovers(d) {
  const ctx = path.join(d, '.context');
  if (!fs.existsSync(ctx)) return [];
  return fs.readdirSync(ctx).filter((n) => /\.tmp$|\.lock$/.test(n));
}

function assertRefused(r, categories, d, before) {
  assert.strictEqual(r.ok, false, 'the write must be refused');
  assert.ok(categories.includes(r.failure.category), `category ${r.failure.category}`);
  assert.match(r.failure.message, /^could not write \.context\/overlay\.json \([a-z-]+\)\. /);
  assert.deepStrictEqual(snap(overlay.overlayPath(d)), before, 'the overlay bytes, size or mtime changed');
  assert.deepStrictEqual(leftovers(d), [], 'a temp or lock file was left behind');
}

const addA = (m) => overlay.put(m, 'src/b.js', { at: Date.now(), sigs: ['function b()'] });

// ---------------------------------------------------------------- D1: refuse writes to a bad store

test('D1 missing overlay: absent, and the first change initialises it normally', () => {
  const d = project({ 'src/a.js': 'function a() {}\n' });
  assert.strictEqual(overlay.inspect(d).state, 'absent');
  const r = overlay.updateEx(d, (m) => overlay.put(m, 'src/a.js', { at: Date.now(), sigs: ['function a()'] }));
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.changed, true);
  assert.strictEqual(overlay.inspect(d).state, 'ok');
  assert.ok(overlay.load(d).has('src/a.js'));
  assert.deepStrictEqual(leftovers(d), []);
});

test('D1 invalid JSON: refused, bytes preserved, readers see no entries', () => {
  const d = project({ 'src/a.js': 'function a() {}\n' });
  seed(d, '{not json at all');
  const before = snap(overlay.overlayPath(d));
  const r = overlay.updateEx(d, addA);
  assertRefused(r, ['corrupt'], d, before);
  assert.strictEqual(r.failure.code, 'malformed-json');
  assert.strictEqual(overlay.load(d).size, 0);
  assert.match(r.failure.message, /sigmap doctor/, 'the recovery names a supported command');
});

test('D1 truncated JSON: refused as truncated, bytes preserved', () => {
  const d = project({ 'src/a.js': 'function a() {}\n' });
  const whole = JSON.stringify({ schema: 1, entries: { 'src/a.js': { at: Date.now(), sigs: ['function a()'] } } });
  seed(d, whole.slice(0, Math.floor(whole.length / 2)));
  const before = snap(overlay.overlayPath(d));
  const r = overlay.updateEx(d, addA);
  assertRefused(r, ['corrupt'], d, before);
  assert.strictEqual(r.failure.code, 'malformed-json');
});

test('D1 valid JSON, invalid structure: refused, bytes preserved, readers keep the well-formed entries', () => {
  const d = project({ 'src/a.js': 'function a() {}\n' });
  seed(d, JSON.stringify({
    schema: 1,
    entries: {
      'src/bad.js': { at: 5, sigs: ['ok', 7] },
      'src/good.js': { at: 5, sigs: ['function good()'] },
    },
  }));
  const before = snap(overlay.overlayPath(d));
  const r = overlay.updateEx(d, addA);
  assertRefused(r, ['corrupt'], d, before);
  assert.strictEqual(r.failure.code, 'entry-shape');
  assert.deepStrictEqual([...overlay.load(d).keys()], ['src/good.js'], 'readers keep the good entry');
});

test('D1 unknown schema: refused, bytes preserved, nothing is trusted', () => {
  const d = project({ 'src/a.js': 'function a() {}\n' });
  seed(d, JSON.stringify({ schema: 99, entries: { 'src/a.js': { at: 5, sigs: ['x'] } } }));
  const before = snap(overlay.overlayPath(d));
  const r = overlay.updateEx(d, addA);
  assertRefused(r, ['corrupt'], d, before);
  assert.strictEqual(r.failure.code, 'schema');
  assert.strictEqual(overlay.load(d).size, 0);
});

test('D1 read-permission failure: refused as unreadable, bytes preserved', { skip: IS_ROOT && 'root ignores file modes' }, () => {
  const d = project({ 'src/a.js': 'function a() {}\n' });
  seed(d, JSON.stringify({ schema: 1, entries: { 'src/a.js': { at: 5, sigs: ['function a()'] } } }));
  const before = snap(overlay.overlayPath(d));
  fs.chmodSync(overlay.overlayPath(d), 0o000);
  try {
    const r = overlay.updateEx(d, addA);
    assert.strictEqual(r.ok, false);
    assert.strictEqual(r.failure.category, 'unreadable');
    assert.strictEqual(r.failure.code, 'EACCES');
    assert.strictEqual(overlay.load(d).size, 0);
  } finally {
    fs.chmodSync(overlay.overlayPath(d), 0o600);
  }
  assert.deepStrictEqual(snap(overlay.overlayPath(d)), before, 'the overlay bytes, size or mtime changed');
  assert.deepStrictEqual(leftovers(d), []);
});

test('D1 write-permission failure: the directory is read-only, nothing is written, the overlay is unchanged', { skip: IS_ROOT && 'root ignores file modes' }, () => {
  const d = project({ 'src/a.js': 'function a() {}\n' });
  seed(d, JSON.stringify({ schema: 1, entries: { 'src/a.js': { at: 5, sigs: ['function a()'] } } }));
  const before = snap(overlay.overlayPath(d));
  fs.chmodSync(path.join(d, '.context'), 0o500);
  try {
    const r = overlay.updateEx(d, addA);
    assert.strictEqual(r.ok, false);
    assert.ok(['lock-create', 'permission'].includes(r.failure.category), r.failure.category);
    assert.match(r.failure.message, /EACCES|EPERM/);
  } finally {
    fs.chmodSync(path.join(d, '.context'), 0o755);
  }
  assert.deepStrictEqual(snap(overlay.overlayPath(d)), before, 'the overlay bytes, size or mtime changed');
  assert.deepStrictEqual(leftovers(d), []);
});

test('D1 deliberate repair: after the corrupt file is removed the next change initialises it; a hand repair keeps good entries', () => {
  const d = project({ 'src/a.js': 'function a() {}\n' });
  seed(d, '{"schema":1,"entries":{');
  assert.strictEqual(overlay.updateEx(d, addA).ok, false, 'the corrupt store is refused first');
  fs.rmSync(overlay.overlayPath(d));
  assert.strictEqual(overlay.updateEx(d, addA).ok, true, 'after removal the store is initialised');
  assert.ok(overlay.load(d).has('src/b.js'));

  // A hand repair: the file is made valid again with an entry the user kept.
  seed(d, JSON.stringify({ schema: 1, entries: { 'src/kept.js': { at: Date.now(), sigs: ['function kept()'] } } }));
  assert.strictEqual(overlay.updateEx(d, addA).ok, true);
  assert.deepStrictEqual([...overlay.load(d).keys()].sort(), ['src/b.js', 'src/kept.js']);
});

test('D1 doctor reports a refused store with its reason and the recovery, never as healthy', () => {
  const { diagnose } = require('../../src/doctor/diagnose');
  const d = project({ 'src/a.js': 'function a() {}\n', 'CLAUDE.md': '# x\n' });
  seed(d, '{not json');
  const row = diagnose(d).checks.find((c) => c.id === 'live');
  assert.ok(row, 'no live-index row for a refused store');
  assert.strictEqual(row.status, 'warn');
  assert.match(row.detail, /overlay\.json is not a valid overlay \(malformed-json\)/);
  assert.match(row.fix, /sigmap/);
});

// ---------------------------------------------------------------- D2: observable write failures

test('D2 lock held by a live process past the wait limit: category lock-held, names the owner', () => {
  const d = project({ 'src/a.js': 'function a() {}\n' });
  const owner = require('child_process').spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'ignore' });
  try {
    fs.mkdirSync(path.join(d, '.context'), { recursive: true });
    fs.writeFileSync(overlay.lockPath(d), JSON.stringify({ token: 'live', pid: owner.pid, host: os.hostname(), at: Date.now() }));
    const r = overlay.updateEx(d, addA);
    assert.strictEqual(r.ok, false);
    assert.strictEqual(r.failure.category, 'lock-held');
    assert.ok(r.failure.message.includes(String(owner.pid)), 'the message names the owner pid');
    assert.strictEqual(overlay.inspect(d).state, 'absent', 'nothing was written');
  } finally {
    owner.kill();
    fs.rmSync(overlay.lockPath(d), { force: true });
  }
});

test('D2 temp-file write failure: category temp-write, the temp file is removed, the overlay is unchanged', () => {
  const d = project({ 'src/a.js': 'function a() {}\n' });
  seed(d, JSON.stringify({ schema: 1, entries: { 'src/a.js': { at: 5, sigs: ['function a()'] } } }));
  const before = snap(overlay.overlayPath(d));
  const real = fs.writeFileSync;
  fs.writeFileSync = function (p, ...rest) {
    if (String(p).endsWith('.tmp')) { const e = new Error('no space left'); e.code = 'ENOSPC'; throw e; }
    return real.call(fs, p, ...rest);
  };
  try {
    const r = overlay.updateEx(d, addA);
    assertRefused(r, ['temp-write'], d, before);
    assert.strictEqual(r.failure.code, 'ENOSPC');
  } finally {
    fs.writeFileSync = real;
  }
});

test('D2 atomic rename failure: category rename, the previous overlay stays in place', () => {
  const d = project({ 'src/a.js': 'function a() {}\n' });
  seed(d, JSON.stringify({ schema: 1, entries: { 'src/a.js': { at: 5, sigs: ['function a()'] } } }));
  const before = snap(overlay.overlayPath(d));
  const real = fs.renameSync;
  fs.renameSync = function (from, to) {
    if (String(to) === overlay.overlayPath(d)) { const e = new Error('cross-device link'); e.code = 'EXDEV'; throw e; }
    return real.call(fs, from, to);
  };
  try {
    const r = overlay.updateEx(d, addA);
    assertRefused(r, ['rename'], d, before);
    assert.strictEqual(r.failure.code, 'EXDEV');
  } finally {
    fs.renameSync = real;
  }
});

test('D2 unexpected callback failure: category callback, nothing written, no lock left behind', () => {
  const d = project({ 'src/a.js': 'function a() {}\n' });
  const r = overlay.updateEx(d, () => { const e = new Error('internal'); e.code = 'ERR_BOOM'; throw e; });
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.failure.category, 'callback');
  assert.strictEqual(r.failure.code, 'ERR_BOOM');
  assert.strictEqual(overlay.inspect(d).state, 'absent');
  assert.deepStrictEqual(leftovers(d), []);
});

test('D2 repeated identical warnings are printed once per window, with a count of the rest', () => {
  const lines = [];
  const sink = (s) => lines.push(s);
  const failure = { ok: false, category: 'corrupt', message: 'could not write .context/overlay.json (corrupt). x' };
  assert.strictEqual(overlay.warnOnce(failure, sink), true);
  assert.strictEqual(overlay.warnOnce(failure, sink), false);
  assert.strictEqual(overlay.warnOnce(failure, sink), false);
  assert.strictEqual(lines.length, 1, 'one line for the repeated category');
  assert.strictEqual(overlay.warnOnce({ ok: false, category: 'lock-held', message: 'y' }, sink), true, 'another category still prints');
  assert.ok(lines[0].startsWith('[sigmap] overlay: '));
});

test('D2 the message carries the category and never the source text', () => {
  const d = project({ 'src/a.js': 'function a() {}\n' });
  seed(d, '{not json');
  const secret = 'SIGMAP_MARKER_DO_NOT_LEAK_12345';
  const r = overlay.updateEx(d, (m) => overlay.put(m, 'src/s.js', { at: Date.now(), sigs: [`function ${secret}()`] }));
  assert.strictEqual(r.ok, false);
  assert.ok(!r.failure.message.includes(secret));
  assert.ok(!r.failure.message.includes(d), 'no absolute path in the message');
});

// ---------------------------------------------------------------- D3: stale parses never win

/** A real extraction of one file, as freshen does it: observation, then entryParts. */
function realBuild(cwd, cfg) {
  return (rel) => {
    const abs = path.join(cwd, rel);
    const obs = overlay.observeFile(abs);
    if (obs.kind || obs.missing) return { abs, obs, entry: { at: obs.at, deleted: true } };
    const { sigs, more } = entryParts(abs, obs.text, cwd, cfg);
    const entry = { at: obs.at, sigs };
    if (more && more.length) entry.more = more;
    return { abs, obs, entry };
  };
}

/** The same project indexed from scratch by the real CLI, with no overlay at all. */
function cleanIndex(d) {
  const clone = fs.mkdtempSync(path.join(os.tmpdir(), 'sigmap-clean-'));
  dirs.push(clone);
  fs.cpSync(d, clone, { recursive: true, filter: (src) => !src.includes(`${path.sep}.context`) });
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'sigmap-clean-home-'));
  dirs.push(home);
  const res = spawnSync(process.execPath, [GEN], { cwd: clone, encoding: 'utf8', env: { ...process.env, HOME: home, USERPROFILE: home } });
  assert.strictEqual(res.status, 0, res.stderr);
  return buildSigIndex(clone);
}

test('D3 same size, identical mtime, different content: freshen re-extracts because the content differs', () => {
  const d = project({ 'src/a.js': 'function alpha() {}\n' });
  const abs = path.join(d, 'src/a.js');
  const res = spawnSync(process.execPath, [GEN], { cwd: d, encoding: 'utf8', env: { ...process.env, HOME: os.tmpdir() } });
  assert.strictEqual(res.status, 0, res.stderr);
  const v1Time = fs.statSync(abs).mtime;
  // The overlay records v1 as the verified state of the file.
  overlay.publish(d, ['src/a.js'], realBuild(d, entryConfig(d)));
  assert.ok(overlay.load(d).get('src/a.js').src, 'the entry carries a source identity');

  // Same length, same mtime: a stat-only check would call this unchanged.
  fs.writeFileSync(abs, 'function bravo() {}\n');
  fs.utimesSync(abs, v1Time, v1Time);
  assert.strictEqual(fs.statSync(abs).size, 20);
  freshen(d, { force: true });

  const served = buildSigIndex(d).get('src/a.js');
  assert.ok(served.some((s) => /bravo/.test(s)), `served: ${JSON.stringify(served)}`);
  assert.ok(!served.some((s) => /alpha/.test(s)), 'the stale symbol is still served');
  assert.deepStrictEqual(served, cleanIndex(d).get('src/a.js'), 'the settled result equals a clean rebuild');
});

test('D3 an isUnchanged stat match within the racy window is not trusted', () => {
  const d = project({ 'src/a.js': 'function a() {}\n' });
  const abs = path.join(d, 'src/a.js');
  const obs = overlay.observeFile(abs);
  const entry = { at: obs.at, sigs: ['function a()'], src: { h: obs.h, z: obs.fp.z, m: obs.fp.m, c: obs.fp.c, i: obs.fp.i } };
  const st = fs.statSync(abs);
  // The file was written in the same tick as the observation: the stat cannot prove it unchanged.
  const racy = Object.assign({}, st, { mtimeMs: entry.at - 100, ctimeMs: entry.at - 100, size: obs.fp.z, ino: obs.fp.i });
  assert.strictEqual(overlay.isUnchanged(abs, entry, racy), false);
});

test('D3 an older parse finishing after a newer one never overwrites it, even with equal timestamps', () => {
  for (const sameAt of [false, true]) {
    const d = project({ 'src/a.js': 'function v1() {}\n' });
    const abs = path.join(d, 'src/a.js');
    const oldObs = overlay.observeFile(abs);
    fs.writeFileSync(abs, 'function v2() {}\n');
    const newObs = overlay.observeFile(abs);
    const at = Date.now();
    const newer = overlay.updateObserved(d, [{ rel: 'src/a.js', abs, obs: newObs, entry: { at: sameAt ? at : newObs.at, sigs: ['function v2()'] } }]);
    assert.strictEqual(newer.ok, true);
    assert.strictEqual(newer.written, 1);
    const older = overlay.updateObserved(d, [{ rel: 'src/a.js', abs, obs: oldObs, entry: { at: sameAt ? at : oldObs.at, sigs: ['function v1()'] } }]);
    assert.deepStrictEqual(older.stale, ['src/a.js'], `sameAt=${sameAt}`);
    assert.deepStrictEqual(overlay.load(d).get('src/a.js').sigs, ['function v2()'], `sameAt=${sameAt}`);
  }
});

test('D3 a file changed during extraction is re-observed and re-extracted before it is committed', () => {
  const d = project({ 'src/a.js': 'function v1() {}\n' });
  const abs = path.join(d, 'src/a.js');
  let calls = 0;
  const r = overlay.publish(d, ['src/a.js'], (rel) => {
    calls++;
    const obs = overlay.observeFile(path.join(d, rel));
    const version = obs.text.match(/v\d/)[0];
    if (calls === 1) fs.writeFileSync(abs, 'function v2() {}\n'); // edited while the extraction runs
    return { abs, obs, entry: { at: obs.at, sigs: [`function ${version}()`] } };
  });
  assert.strictEqual(r.ok, true);
  assert.strictEqual(calls, 2, 'the stale result was rebuilt once');
  assert.deepStrictEqual(overlay.load(d).get('src/a.js').sigs, ['function v2()'], 'the committed parse is the new one');
});

test('D3 atomic replacement (write temp, rename over the target) makes an older observation stale', () => {
  const d = project({ 'src/a.js': 'function v1() {}\n' });
  const abs = path.join(d, 'src/a.js');
  const oldObs = overlay.observeFile(abs);
  const swap = path.join(d, 'src/a.js.save');
  fs.writeFileSync(swap, 'function v2() {}\n');
  fs.renameSync(swap, abs); // an editor's atomic save: a new inode under the same path
  const r = overlay.updateObserved(d, [{ rel: 'src/a.js', abs, obs: oldObs, entry: { at: oldObs.at, sigs: ['function v1()'] } }]);
  assert.deepStrictEqual(r.stale, ['src/a.js']);
  assert.strictEqual(overlay.load(d).has('src/a.js'), false, 'the stale parse was not written');
  const fresh = overlay.publish(d, ['src/a.js'], (rel) => {
    const obs = overlay.observeFile(path.join(d, rel));
    return { abs: path.join(d, rel), obs, entry: { at: obs.at, sigs: ['function v2()'] } };
  });
  assert.strictEqual(fresh.ok, true);
  assert.deepStrictEqual(overlay.load(d).get('src/a.js').sigs, ['function v2()']);
});

test('D3 delete and recreate at the same path: the older observation is stale, nothing resurrects', () => {
  const d = project({ 'src/a.js': 'function v1() {}\n' });
  const abs = path.join(d, 'src/a.js');
  const oldObs = overlay.observeFile(abs);
  fs.unlinkSync(abs);
  fs.writeFileSync(abs, 'function v2() {}\n');
  const r = overlay.updateObserved(d, [{ rel: 'src/a.js', abs, obs: oldObs, entry: { at: oldObs.at, sigs: ['function v1()'] } }]);
  assert.deepStrictEqual(r.stale, ['src/a.js']);
  assert.strictEqual(overlay.load(d).size, 0);
});

test('D3 a second writer commits between extraction and publication: the final state is the clean rebuild', () => {
  const d = project({ 'src/a.js': 'function v1() {}\n' });
  const abs = path.join(d, 'src/a.js');
  const cfg = entryConfig(d);
  const build = realBuild(d, cfg);
  let calls = 0;
  const r = overlay.publish(d, ['src/a.js'], (rel) => {
    calls++;
    if (calls === 1) {
      // Writer B saves v2 and commits its own observation while writer A is still extracting v1.
      fs.writeFileSync(abs, 'function v2() {}\n');
      overlay.publish(d, ['src/a.js'], build);
    }
    return build(rel);
  });
  assert.strictEqual(r.ok, true);
  const served = buildSigIndex(d).get('src/a.js');
  assert.ok(served.some((s) => /v2/.test(s)), `served: ${JSON.stringify(served)}`);
  assert.ok(!served.some((s) => /v1/.test(s)), 'writer A committed its stale v1 parse');
  assert.deepStrictEqual(served, cleanIndex(d).get('src/a.js'));
});

test('D3 a file that changes on every attempt is declined as stale-source, never committed', () => {
  const d = project({ 'src/a.js': 'function n0() {}\n' });
  const abs = path.join(d, 'src/a.js');
  let n = 0;
  const r = overlay.publish(d, ['src/a.js'], (rel) => {
    const obs = overlay.observeFile(path.join(d, rel));
    n++;
    fs.writeFileSync(abs, `function n${n}() {}\n`);
    return { abs, obs, entry: { at: obs.at, sigs: [`function n${n - 1}()`] } };
  });
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.failure.category, 'stale-source');
  assert.strictEqual(overlay.inspect(d).state, 'absent', 'nothing was committed');
});

/**
 * Make reads of chosen paths fail with EACCES, as an unreadable file does, by replacing fs.openSync
 * for this process. Mode bits are not used, so the result is the same for root and for other users.
 * `blocked` is the set of paths to fail; `restore()` puts the real fs.openSync back.
 */
function unreadableReads() {
  const real = fs.openSync;
  const blocked = new Set();
  fs.openSync = function openSync(p, ...rest) {
    if (blocked.has(p)) {
      const e = new Error(`EACCES: permission denied, open '${p}'`);
      e.code = 'EACCES';
      throw e;
    }
    return real.call(fs, p, ...rest);
  };
  return { blocked, restore: () => { fs.openSync = real; } };
}

test('D3 an unreadable file on the verify-only path is planned again, not thrown', () => {
  const d = project({ 'src/a.js': 'function aOne() {}\n', 'src/b.js': 'function bOne() {}\n' });
  // The verify-only pass reads the store only when the store exists, so write one first.
  overlay.publish(d, ['src/b.js'], realBuild(d, entryConfig(d)));
  const abs = path.join(d, 'src/a.js');
  const obs = overlay.observeFile(abs);
  const io = unreadableReads();
  try {
    let builds = 0;
    const r = overlay.publish(d, ['src/a.js'], () => {
      builds++;
      // The first attempt makes a.js unreadable before the verify-only pass reads it.
      if (builds === 1) io.blocked.add(abs);
      return { abs, obs };
    }, { beforeAttempt: () => io.blocked.delete(abs) });
    assert.strictEqual(r.ok, true, JSON.stringify(r));
    assert.strictEqual(builds, 2, 'the unreadable file is planned again on the next attempt');
    assert.strictEqual(r.written, 0, 'a verify-only pass writes nothing');
  } finally {
    io.restore();
  }
  assert.deepStrictEqual(leftovers(d), [], 'a lock file was left behind');
});

test('D3 an unreadable file under the writer lock is planned again and committed on the next attempt', () => {
  const d = project({ 'src/a.js': 'function aOne() {}\n' });
  const abs = path.join(d, 'src/a.js');
  const build = realBuild(d, entryConfig(d));
  const io = unreadableReads();
  try {
    let builds = 0;
    const r = overlay.publish(d, ['src/a.js'], (rel) => {
      builds++;
      const item = build(rel);
      // Planned from a readable file; the writer lock then finds it unreadable, on the first attempt only.
      if (builds === 1) io.blocked.add(abs);
      return item;
    }, { beforeAttempt: () => io.blocked.delete(abs) });
    assert.strictEqual(r.ok, true, JSON.stringify(r));
    assert.strictEqual(builds, 2, 'the unreadable file is planned again on the next attempt');
    assert.strictEqual(r.written, 1);
  } finally {
    io.restore();
  }
  const entry = overlay.load(d).get('src/a.js');
  assert.ok(entry && entry.sigs.some((s) => /aOne/.test(s)), `recorded: ${JSON.stringify(entry)}`);
  assert.deepStrictEqual(leftovers(d), [], 'a lock file was left behind');
});

test('D3 a named pipe at a tracked path is not a file, and reading it does not wait for a writer',
  { skip: process.platform === 'win32' && 'mkfifo is not available on Windows' }, () => {
    const d = project({ 'src/a.js': 'function aOne() {}\n' });
    const abs = path.join(d, 'src/a.js');
    fs.rmSync(abs);
    assert.strictEqual(spawnSync('mkfifo', [abs]).status, 0, 'mkfifo');
    // In a child with a time limit: a blocking open would hang this run instead of failing it.
    const r = spawnSync(process.execPath, ['-e',
      'const o = require(process.argv[1]); process.stdout.write(String(o.observeFile(process.argv[2]).kind));',
      path.join(ROOT, 'src/cache/overlay.js'), abs], { encoding: 'utf8', timeout: 20000 });
    assert.strictEqual(r.status, 0, `observeFile did not return: ${r.signal || r.stderr}`);
    assert.strictEqual(r.stdout, 'other');
  });

test('D3 a file unreadable under the lock on every attempt is declined, and the message says it could not be read', () => {
  const d = project({ 'src/a.js': 'function aOne() {}\n' });
  const abs = path.join(d, 'src/a.js');
  const io = unreadableReads();
  try {
    const r = overlay.publish(d, ['src/a.js'], () => {
      io.blocked.delete(abs);
      const obs = overlay.observeFile(abs);
      io.blocked.add(abs);
      return { abs, obs, entry: { at: obs.at, sigs: ['function aOne()'] } };
    });
    assert.strictEqual(r.failure.category, 'stale-source');
    assert.match(r.failure.message, /could not be read/);
  } finally {
    io.restore();
  }
});
