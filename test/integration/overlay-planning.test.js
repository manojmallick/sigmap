'use strict';

/**
 * Wave 0 R3: the refresh plans from one overlay read per attempt, not one read per changed file, and
 * every planned write is checked against the store under the writer lock.
 *
 *   - The number of overlay loads in one freshen() does not grow with the number of edited files.
 *   - An unchanged refresh writes nothing and creates no lock file; a refresh that only verifies a
 *     tombstone takes no lock either.
 *   - A second writer that commits between planning and publication is not overwritten, and nothing
 *     is written from a plan it has invalidated. The settled product view matches a clean extraction
 *     of the bytes on disk for every touched file.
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
const { entryConfig, entryParts } = require('../../src/cache/entry');

const dirs = [];
after(() => {
  for (const d of dirs) { try { fs.rmSync(d, { recursive: true, force: true }); } catch (_) { /* best effort */ } }
});

function settle(ms) {
  // The base index stamp must be strictly older than any edit made after it.
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

function project(files) {
  const d = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), 'sigmap-planning-'));
  dirs.push(d);
  for (const [rel, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(d, rel)), { recursive: true });
    fs.writeFileSync(path.join(d, rel), text);
  }
  fs.writeFileSync(path.join(d, 'gen-context.config.json'), JSON.stringify({ srcDirs: ['src'] }));
  const home = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), 'sigmap-planning-home-'));
  dirs.push(home);
  const res = spawnSync(process.execPath, [GEN], { cwd: d, encoding: 'utf8', env: { ...process.env, HOME: home, USERPROFILE: home } });
  assert.strictEqual(res.status, 0, res.stderr);
  settle(20);
  return d;
}

const fnText = (name, v) => `export function ${name}() {\n  return ${v};\n}\n`;

function writeFile(root, rel, text) {
  fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
  fs.writeFileSync(path.join(root, rel), text);
}

/** Signatures a clean extraction gives the bytes on disk now, or null when the file is absent. */
function cleanSigs(root, rel) {
  const abs = path.join(root, rel);
  if (!fs.existsSync(abs)) return null;
  return entryParts(abs, fs.readFileSync(abs, 'utf8'), root, entryConfig(root)).sigs;
}

/** The product view (base index plus live overlay) for each rel must equal a clean extraction. */
function assertSettled(root, rels) {
  const view = buildSigIndex(root, { full: true });
  for (const rel of rels) {
    const expected = cleanSigs(root, rel);
    const got = view.get(rel);
    if (expected === null) assert.ok(!got || got.length === 0, `${rel} should be absent, got ${JSON.stringify(got)}`);
    else assert.deepStrictEqual([...(got || [])].sort(), [...expected].sort(), `${rel} signatures`);
  }
}

/** Counts overlay.load() calls while `fn` runs. */
function countLoads(fn) {
  const real = overlay.load;
  let n = 0;
  overlay.load = function (...a) { n++; return real.apply(this, a); };
  try { fn(); } finally { overlay.load = real; }
  return n;
}

/**
 * Runs `action` once, during planning: at the first observation of `rel`, before the file is read
 * (or, with `after`, once it has been read). `restore.ran()` says whether the action ran; a race test
 * must assert it, or it can pass without the race.
 */
function injectOnce(root, rel, action, { after = false } = {}) {
  const real = overlay.observeFile;
  let done = false;
  overlay.observeFile = function (abs) {
    if (done || abs !== path.join(root, rel)) return real.call(this, abs);
    done = true;
    overlay.observeFile = real;
    if (!after) { action(); return real.call(this, abs); }
    const seen = real.call(this, abs);
    action();
    return seen;
  };
  const restore = () => { overlay.observeFile = real; };
  restore.ran = () => done;
  return restore;
}

const BASE_FILES = {};
for (let i = 0; i < 30; i++) BASE_FILES[`src/m${i}.js`] = fnText(`base${i}`, i);

test('one overlay load per refresh, whatever the number of edited files', () => {
  for (const edits of [0, 1, 5, 20]) {
    const root = project(BASE_FILES);
    const touched = [];
    for (let i = 0; i < edits; i++) {
      const rel = `src/m${i}.js`;
      writeFile(root, rel, fnText(`edited${i}`, 100 + i));
      touched.push(rel);
    }
    let wrote = -1;
    const loads = countLoads(() => { wrote = freshen(root, { force: true }); });
    assert.strictEqual(loads, 1, `edits=${edits}: expected one planning load, got ${loads}`);
    assert.strictEqual(wrote, edits, `edits=${edits}: every edit recorded`);
    assertSettled(root, touched);
  }
});

test('an unchanged refresh writes nothing and takes no lock', () => {
  const root = project(BASE_FILES);
  const overlayFile = overlay.overlayPath(root);
  const lock = overlay.lockPath(root);
  assert.strictEqual(freshen(root, { force: true }), 0);
  assert.strictEqual(fs.existsSync(overlayFile), false, 'no overlay created by an unchanged refresh');
  assert.strictEqual(fs.existsSync(lock), false);

  writeFile(root, 'src/m0.js', fnText('edited0', 7));
  assert.strictEqual(freshen(root, { force: true }), 1);
  const bytes = fs.readFileSync(overlayFile);
  const mtime = fs.statSync(overlayFile).mtimeMs;
  assert.strictEqual(freshen(root, { force: true }), 0);
  assert.deepStrictEqual(fs.readFileSync(overlayFile), bytes, 'store bytes unchanged');
  assert.strictEqual(fs.statSync(overlayFile).mtimeMs, mtime, 'store not rewritten');
  assert.strictEqual(fs.existsSync(lock), false, 'no lock file left or created');
});

test('a refresh that only verifies a tombstone takes no lock', () => {
  const root = project(BASE_FILES);
  writeFile(root, 'src/m1.js', fnText('edited1', 9));
  freshen(root, { force: true });
  fs.unlinkSync(path.join(root, 'src/m1.js'));
  assert.strictEqual(freshen(root, { force: true }), 1, 'removal recorded once');
  const overlayFile = overlay.overlayPath(root);
  const bytes = fs.readFileSync(overlayFile);
  const lock = overlay.lockPath(root);
  const created = [];
  const realOpen = fs.openSync;
  fs.openSync = function (p, flags, ...rest) { if (String(p) === lock) created.push(String(flags)); return realOpen.call(this, p, flags, ...rest); };
  try {
    assert.strictEqual(freshen(root, { force: true }), 0);
  } finally {
    fs.openSync = realOpen;
  }
  assert.deepStrictEqual(created, [], 'no lock acquisition on an unchanged tombstone');
  assert.deepStrictEqual(fs.readFileSync(overlayFile), bytes);
  assertSettled(root, ['src/m1.js']);
});

test('a second writer that replaces the same path between planning and publication is not overwritten', () => {
  const root = project(BASE_FILES);
  writeFile(root, 'src/m2.js', fnText('edited2', 5));
  freshen(root, { force: true });
  writeFile(root, 'src/m2.js', fnText('edited2b', 6));
  const restore = injectOnce(root, 'src/m2.js', () => {
    // The competing writer records the current bytes under the same key, unverified.
    overlay.update(root, (m) => overlay.put(m, 'src/m2.js', { at: Date.now(), sigs: cleanSigs(root, 'src/m2.js') }));
  });
  let loads;
  try {
    loads = countLoads(() => freshen(root, { force: true }));
  } finally {
    restore();
  }
  assert.ok(restore.ran(), 'the competing write ran');
  assertSettled(root, ['src/m2.js']);
  assert.strictEqual(loads, 2, 'planning, then one re-plan after the conflict');
  assert.strictEqual(fs.existsSync(overlay.lockPath(root)), false);
});

test('a second writer that records an older version of the same path is superseded by the current bytes', () => {
  const root = project(BASE_FILES);
  writeFile(root, 'src/m3.js', fnText('v2', 2));
  freshen(root, { force: true });
  writeFile(root, 'src/m3.js', fnText('v3', 3));
  const restore = injectOnce(root, 'src/m3.js', () => {
    overlay.update(root, (m) => overlay.put(m, 'src/m3.js', { at: Date.now(), sigs: ['export function v2()'] }));
  });
  try {
    freshen(root, { force: true });
  } finally {
    restore();
  }
  assert.ok(restore.ran(), 'the competing write ran');
  assertSettled(root, ['src/m3.js']);
});

test('a second writer that disjoint paths commits between planning and publication keeps both', () => {
  const root = project(BASE_FILES);
  writeFile(root, 'src/other.js', fnText('other', 1));
  writeFile(root, 'src/m4.js', fnText('edited4', 4));
  const restore = injectOnce(root, 'src/m4.js', () => {
    // A commit while this refresh is planning, for a file the refresh itself does not record: only
    // the second writer can put src/m7.js in the store.
    overlay.update(root, (m) => overlay.put(m, 'src/m7.js', { at: Date.now(), sigs: ['export function secondWriter()'] }));
  });
  try {
    freshen(root, { force: true });
  } finally {
    restore();
  }
  assert.ok(restore.ran(), 'the competing write ran');
  assertSettled(root, ['src/m4.js', 'src/other.js']);
  const kept = overlay.load(root).get('src/m7.js');
  assert.deepStrictEqual(kept && kept.sigs, ['export function secondWriter()'], 'the other writer entry is kept');
});

test('a file deleted between planning and publication is removed from the view', () => {
  const root = project(BASE_FILES);
  writeFile(root, 'src/m5.js', fnText('edited5', 5));
  freshen(root, { force: true });
  writeFile(root, 'src/m5.js', fnText('edited5b', 55));
  // after: the plan holds the bytes that were read, and the file is gone before they are published.
  const restore = injectOnce(root, 'src/m5.js', () => fs.unlinkSync(path.join(root, 'src/m5.js')), { after: true });
  let loads;
  try {
    loads = countLoads(() => freshen(root, { force: true }));
  } finally {
    restore();
  }
  assert.ok(restore.ran(), 'the delete ran');
  assertSettled(root, ['src/m5.js']);
  assert.strictEqual(loads, 2, 'the stale plan was rejected and re-planned');
});

test('a file added after the index and deleted before refresh stays absent when another writer recorded it', () => {
  const root = project(BASE_FILES);
  // Added after the base index, so the walk sees it as new; deleted before its observation.
  writeFile(root, 'src/ghost.js', fnText('ghost', 1));
  writeFile(root, 'src/m6.js', fnText('edited6', 6));
  const restore = injectOnce(root, 'src/ghost.js', () => {
    fs.unlinkSync(path.join(root, 'src/ghost.js'));
    overlay.update(root, (m) => overlay.put(m, 'src/ghost.js', { at: Date.now(), sigs: ['export function ghost()'] }));
  });
  let loads;
  try {
    loads = countLoads(() => freshen(root, { force: true }));
  } finally {
    restore();
  }
  assert.ok(restore.ran(), 'the delete and competing write ran');
  assertSettled(root, ['src/ghost.js', 'src/m6.js']);
  assert.strictEqual(loads, 2, 'planned without the competing entry, re-planned with it');
});
