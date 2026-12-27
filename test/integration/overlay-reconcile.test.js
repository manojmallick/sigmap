'use strict';

/**
 * Wave 0 decision R2: a path the base index holds that a watcher-off refresh cannot see is recorded as
 * removed, but only when the removal is confirmed under a root that was present and readable.
 *
 *   - A deletion is recorded, and a second refresh records nothing and leaves no lock behind.
 *   - A rename is a removal of the old path and an addition of the new one.
 *   - Removals are bounded per refresh (RECONCILE_LIMIT = 200) and converge over later refreshes.
 *   - A missing source root, a directory the walk cannot read, and an ignored path are not removals.
 *   - A path re-created between planning and the writer lock is extracted, never removed.
 */

const { test, after } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '../..');
const GEN = path.join(ROOT, 'gen-context.js');
const overlay = require('../../src/cache/overlay');
const { freshen } = require('../../src/cache/freshen');
const { buildSigIndex } = require('../../src/retrieval/ranker');

const dirs = [];
const restore = [];

after(() => {
  for (const fn of restore) { try { fn(); } catch (_) { /* best effort */ } }
  for (const d of dirs) { try { fs.rmSync(d, { recursive: true, force: true }); } catch (_) { /* best effort */ } }
});

function home() {
  const h = fs.mkdtempSync(path.join(os.tmpdir(), 'sigmap-recon-home-'));
  dirs.push(h);
  return h;
}

/** A project with a generated base index. */
function project(files, config = { srcDirs: ['src'] }) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'sigmap-recon-'));
  dirs.push(d);
  for (const [rel, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(d, rel)), { recursive: true });
    fs.writeFileSync(path.join(d, rel), text);
  }
  fs.writeFileSync(path.join(d, 'gen-context.config.json'), JSON.stringify(config));
  const h = home();
  const res = spawnSync(process.execPath, [GEN], { cwd: d, encoding: 'utf8', env: { ...process.env, HOME: h, USERPROFILE: h } });
  assert.strictEqual(res.status, 0, res.stderr);
  return d;
}

const symbols = (dir, rel) => (buildSigIndex(dir).get(rel) || []).join('\n');
const recordOf = (dir, rel) => overlay.load(dir).get(rel);

test('R2 a file deleted with the watcher off is recorded as removed by the next refresh', () => {
  const d = project({ 'src/a.js': 'function aOne() {}\n', 'src/b.js': 'function bOne() {}\n' });
  assert.ok(symbols(d, 'src/b.js').includes('bOne'), 'precondition: b.js is in the base index');
  fs.unlinkSync(path.join(d, 'src/b.js'));

  assert.strictEqual(freshen(d, { force: true }), 1, 'one removal is recorded');
  assert.ok(recordOf(d, 'src/b.js') && recordOf(d, 'src/b.js').deleted === true, 'a tombstone describes the removal');
  assert.strictEqual(symbols(d, 'src/b.js'), '', 'the removed file is no longer served');
  assert.ok(symbols(d, 'src/a.js').includes('aOne'), 'a neighbour is untouched');
});

test('R2 an unchanged refresh writes nothing and leaves no writer lock behind', () => {
  const d = project({ 'src/a.js': 'function aOne() {}\n', 'src/b.js': 'function bOne() {}\n' });
  fs.unlinkSync(path.join(d, 'src/b.js'));
  assert.strictEqual(freshen(d, { force: true }), 1);

  assert.strictEqual(freshen(d, { force: true }), 0, 'a second refresh finds nothing to record');
  assert.ok(!fs.existsSync(overlay.lockPath(d)), 'no writer lock is left behind');
});

test('R2 a rename is a removal of the old path and an addition of the new one', () => {
  const d = project({ 'src/a.js': 'function aOne() {}\n', 'src/b.js': 'function bOne() {}\n' });
  fs.renameSync(path.join(d, 'src/b.js'), path.join(d, 'src/c.js'));

  freshen(d, { force: true });
  assert.strictEqual(symbols(d, 'src/b.js'), '', 'the old path is gone');
  assert.ok(symbols(d, 'src/c.js').includes('bOne'), 'the new path is indexed');
});

test('R2 removals are bounded per refresh and converge over later refreshes', () => {
  const files = {};
  for (let i = 0; i < 450; i++) files[`src/f${i}.js`] = `function f${i}() {}\n`;
  const d = project(files);
  for (let i = 0; i < 450; i++) fs.unlinkSync(path.join(d, `src/f${i}.js`));

  const counts = [1, 2, 3, 4].map(() => freshen(d, { force: true }));
  assert.deepStrictEqual(counts, [200, 200, 50, 0], 'at most 200 removals per refresh; the cursor carries the rest');
  const left = [...buildSigIndex(d).keys()].filter((k) => k.startsWith('src/f'));
  assert.deepStrictEqual(left, [], 'every removed file is gone from the index after the fourth refresh');
});

test('R2 a missing source root removes nothing: its paths are out of scope', () => {
  const d = project(
    { 'src/a.js': 'function aOne() {}\n', 'lib/x.js': 'function xOne() {}\n' },
    { srcDirs: ['src', 'lib'] },
  );
  fs.renameSync(path.join(d, 'lib'), path.join(d, 'lib.away'));

  freshen(d, { force: true });
  assert.ok(!(recordOf(d, 'lib/x.js') || {}).deleted, 'no removal is recorded under a missing root');
  assert.ok(symbols(d, 'lib/x.js').includes('xOne'), 'the base entry is kept until a full run decides');
});

test('R2 a deletion under a directory the walk cannot read is not a removal', () => {
  const d = project({ 'src/keep/a.js': 'function aOne() {}\n', 'src/other/b.js': 'function bOne() {}\n' });
  const keep = path.join(d, 'src/keep');
  fs.unlinkSync(path.join(keep, 'a.js'));
  // Search and write, not read: the walk's listing of this directory fails, but a stat of its child still
  // answers ENOENT. Only the scope check keeps this path from being recorded as removed. The failing listing
  // is made by replacing fs.readdirSync for this one directory, so the result is the same for root and others.
  const realReaddir = fs.readdirSync;
  fs.readdirSync = function readdirSync(p, ...rest) {
    if (p === keep) {
      const e = new Error(`EACCES: permission denied, scandir '${p}'`);
      e.code = 'EACCES';
      throw e;
    }
    return realReaddir.call(fs, p, ...rest);
  };
  try {
    freshen(d, { force: true });
  } finally {
    fs.readdirSync = realReaddir;
  }
  assert.ok(!(recordOf(d, 'src/keep/a.js') || {}).deleted, 'no removal is recorded under an unreadable directory');
  assert.ok(symbols(d, 'src/keep/a.js').includes('aOne'), 'the base entry is kept while the directory is unreadable');

  assert.strictEqual(freshen(d, { force: true }), 1, 'once the directory is readable, the absence is confirmed');
  assert.strictEqual(symbols(d, 'src/keep/a.js'), '', 'and the removal is recorded');
  assert.ok(symbols(d, 'src/other/b.js').includes('bOne'), 'an unrelated file is untouched');
});

test('R2 an ignored path is not removed: an ignore change is not evidence of removal', () => {
  const d = project({ 'src/a.js': 'function aOne() {}\n', 'src/gen/g.js': 'function gOne() {}\n' });
  fs.writeFileSync(path.join(d, '.contextignore'), 'gen\n');
  fs.unlinkSync(path.join(d, 'src/gen/g.js'));

  freshen(d, { force: true });
  assert.ok(!(recordOf(d, 'src/gen/g.js') || {}).deleted, 'an ignored path is not recorded as removed');
  assert.ok(symbols(d, 'src/gen/g.js').includes('gOne'), 'the base entry is kept until a full run prunes it');
});

test('R2 a path re-created between planning and the lock is extracted, not removed', () => {
  const d = project({ 'src/a.js': 'function aOne() {}\n', 'src/b.js': 'function bOne() {}\n' });
  const abs = path.join(d, 'src/b.js');
  fs.unlinkSync(abs);

  const realObserve = overlay.observeFile;
  let planned = false;
  overlay.observeFile = function (p) {
    const obs = realObserve(p);
    // The planning step sees the file missing; it is written again before the writer lock looks.
    if (!planned && p === abs && obs.missing) {
      planned = true;
      fs.writeFileSync(abs, 'function bTwo() {}\n');
    }
    return obs;
  };
  try {
    freshen(d, { force: true });
  } finally {
    overlay.observeFile = realObserve;
  }

  assert.ok(planned, 'the planning step saw the file missing');
  assert.ok(symbols(d, 'src/b.js').includes('bTwo'), 'the re-created file is extracted');
  assert.ok(!(recordOf(d, 'src/b.js') || {}).deleted, 'no removal is recorded for it');
});

test('a candidate that cannot be read does not stop the other candidates from being recorded', () => {
  const d = project({ 'src/a.js': 'function aOne() {}\n', 'src/b.js': 'function bOne() {}\n' });
  // Both files change after the base index, so both are candidates on the next refresh.
  fs.writeFileSync(path.join(d, 'src/a.js'), 'function aTwo() {}\n');
  fs.writeFileSync(path.join(d, 'src/b.js'), 'function bTwo() {}\n');
  // a.js stays a candidate (stat succeeds) but its read fails. The failing read is made by replacing
  // fs.openSync for this one path, so the result is the same for root and for other users.
  const realOpen = fs.openSync;
  const blocked = path.join(d, 'src/a.js');
  fs.openSync = function openSync(p, ...rest) {
    if (p === blocked) {
      const e = new Error(`EACCES: permission denied, open '${p}'`);
      e.code = 'EACCES';
      throw e;
    }
    return realOpen.call(fs, p, ...rest);
  };
  let recorded;
  try {
    recorded = freshen(d, { force: true });
  } finally {
    fs.openSync = realOpen;
  }

  assert.strictEqual(recorded, 1, 'the readable file is recorded; the unreadable one is skipped');
  assert.ok(symbols(d, 'src/b.js').includes('bTwo'), 'the readable file is served with its new signature');
  assert.strictEqual(recordOf(d, 'src/a.js'), undefined, 'nothing is recorded for the unreadable file: no removal and no stale entry');
});

test('R2 a missing root outside the project does not stop removals inside it', () => {
  const d = project({ 'src/a.js': 'function aOne() {}\n', 'src/b.js': 'function bOne() {}\n' }, { srcDirs: ['src', '../absent-root'] });
  fs.unlinkSync(path.join(d, 'src/b.js'));
  freshen(d, { force: true });
  assert.strictEqual(overlay.load(d).get('src/b.js').deleted, true);
});

test('R2 an ancestor root that cannot be read still blocks every removal', () => {
  const d = project({ 'src/a.js': 'function aOne() {}\n', 'src/b.js': 'function bOne() {}\n' }, { srcDirs: ['src', '..'] });
  fs.unlinkSync(path.join(d, 'src/b.js'));
  const real = fs.readdirSync;
  fs.readdirSync = function (p, ...rest) {
    if (p === path.dirname(d)) throw Object.assign(new Error('EACCES'), { code: 'EACCES' });
    return real.call(fs, p, ...rest);
  };
  try { freshen(d, { force: true }); } finally { fs.readdirSync = real; }
  assert.strictEqual(overlay.load(d).get('src/b.js'), undefined);
});
