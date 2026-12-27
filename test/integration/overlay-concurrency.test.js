'use strict';

/**
 * Overlay writers are serialized (Wave 0 of the 2026-12-19 review).
 *
 * `overlay.update()` used to read the whole store, run the caller's function and write the
 * whole store back, with nothing held between the read and the write. A second process that
 * saved in that window was overwritten: both calls returned true and one entry vanished.
 *
 * These tests drive real child processes through forced interleavings. A gate file decides when
 * the paused writer may continue, and it opens only after the second writer has either finished
 * (unlocked store) or blocked on the lock the paused writer holds (locked store). No fixed sleep
 * is used as proof of ordering.
 *
 * Behaviour under test: `update()` holds an exclusive lock (`.context/overlay.json.lock`) across
 * read, merge and write. A lock whose owner is provably dead is reclaimed. A live owner is waited
 * for and then the update is declined (returns false), never forced.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert');
const { spawn, spawnSync } = require('child_process');

const overlay = require('../../src/cache/overlay');
const MODULE = path.resolve(__dirname, '../../src/cache/overlay.js');

const queue = [];
const children = [];
const dirs = [];
function test(name, fn) { queue.push({ name, fn }); }

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function fixture() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'sigmap-overlay-conc-'));
  dirs.push(d);
  fs.mkdirSync(path.join(d, '.context'));
  return d;
}

const lockFile = (d) => path.join(d, '.context', 'overlay.json.lock');

async function waitFor(pred, what, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (pred()) return;
    await sleep(5);
  }
  throw new Error(`timed out waiting for ${what}`);
}

function withTimeout(p, ms, what) {
  let timer;
  const limit = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`timed out: ${what}`)), ms);
  });
  return Promise.race([p, limit]).finally(() => clearTimeout(timer));
}

// The child runs the shipped module, written into the fixture. Modes:
//   hold  - enter update(), write an entry, mark "in-callback", wait for the gate file
//   plain - mark "started", then update() once
//   many  - 25 separate update() calls, each adding one entry
const WRITER = `
'use strict';
const fs = require('fs');
const path = require('path');
const [modPath, root, mode, name, sigDir] = process.argv.slice(2);
const overlay = require(modPath);
const mark = (file, text = '') => fs.writeFileSync(path.join(sigDir, file), text);
const put = (m, key) => overlay.put(m, key, { at: Date.now(), sigs: ['function ' + key.replace(/\\W/g, '_') + '()'] });
function awaitGate() {
  const until = Date.now() + 15000;
  while (!fs.existsSync(path.join(sigDir, 'release'))) {
    if (Date.now() > until) throw new Error('gate never opened');
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 5);
  }
}
let ok = true;
if (mode === 'hold') {
  ok = overlay.update(root, (m) => { put(m, name); mark('in-callback'); awaitGate(); });
} else if (mode === 'plain') {
  mark('started');
  ok = overlay.update(root, (m) => put(m, name));
} else if (mode === 'many') {
  for (let i = 0; i < 25; i++) {
    if (!overlay.update(root, (m) => put(m, name + '/' + i + '.ts'))) ok = false;
  }
}
mark('result', String(ok));
process.exit(ok ? 0 : 2);
`;

function spawnWriter(script, root, mode, name, sigDir) {
  const child = spawn(process.execPath, [script, MODULE, root, mode, name, sigDir], {
    stdio: ['ignore', 'ignore', 'pipe'],
  });
  let stderr = '';
  child.stderr.on('data', (chunk) => { stderr += chunk; });
  children.push(child);
  const exited = new Promise((resolve) => child.on('exit', (code) => resolve({ code })));
  return { exited, stderr: () => stderr };
}

async function interleave(pausedName, secondName) {
  const d = fixture();
  const sig = path.join(d, 'sig');
  fs.mkdirSync(sig);
  const script = path.join(d, 'writer.js');
  fs.writeFileSync(script, WRITER);

  const paused = spawnWriter(script, d, 'hold', pausedName, sig);
  await waitFor(() => fs.existsSync(path.join(sig, 'in-callback')), 'the paused writer to enter its callback');

  const second = spawnWriter(script, d, 'plain', secondName, sig);
  // Open the gate only when the second writer has finished (unlocked store) or is blocked on the
  // lock the paused writer holds (locked store). Never before either has happened.
  await waitFor(
    () => fs.existsSync(path.join(sig, 'started'))
      && (fs.existsSync(path.join(sig, 'result')) || fs.existsSync(lockFile(d))),
    'the second writer to finish or block on the lock',
  );
  fs.writeFileSync(path.join(sig, 'release'), '');

  const [a, b] = await Promise.all([
    withTimeout(paused.exited, 20000, 'paused writer'),
    withTimeout(second.exited, 20000, 'second writer'),
  ]);
  assert.strictEqual(a.code, 0, `paused writer failed: ${paused.stderr()}`);
  assert.strictEqual(b.code, 0, `second writer failed: ${second.stderr()}`);

  const loaded = overlay.load(d);
  assert.deepStrictEqual([...loaded.keys()].sort(), [pausedName, secondName].sort(),
    'an acknowledged update was lost');
  for (const key of [pausedName, secondName]) {
    assert.deepStrictEqual(loaded.get(key).sigs, ['function ' + key.replace(/\W/g, '_') + '()']);
  }
  assert.ok(!fs.existsSync(lockFile(d)), 'a lock was left behind after both writers exited');
}

test('interleaved writers both survive: the second writes while the first is paused', () =>
  interleave('a.ts', 'b.ts'));

test('interleaved writers both survive with the roles reversed', () =>
  interleave('b.ts', 'a.ts'));

test('four writers, 25 updates each: no update lost, no reader ever sees a torn file', async () => {
  const d = fixture();
  const sig = path.join(d, 'sig');
  fs.mkdirSync(sig);
  const script = path.join(d, 'writer.js');
  fs.writeFileSync(script, WRITER);
  const writers = ['w0', 'w1', 'w2', 'w3'].map((n) => spawnWriter(script, d, 'many', n, sig));

  let stop = false;
  let reads = 0;
  let torn = 0;
  const file = overlay.overlayPath(d);
  const reader = (async () => {
    while (!stop) {
      try { JSON.parse(fs.readFileSync(file, 'utf8')); } catch (err) { if (err.code !== 'ENOENT') torn++; }
      reads++;
      await sleep(0);
    }
  })();

  const results = await Promise.all(writers.map((w) => withTimeout(w.exited, 60000, 'a writer')));
  stop = true;
  await reader;
  results.forEach((r, i) => assert.strictEqual(r.code, 0, `writer ${i} failed: ${writers[i].stderr()}`));
  assert.strictEqual(overlay.load(d).size, 100, 'an acknowledged update was lost');
  assert.strictEqual(torn, 0, `${torn} of ${reads} reads saw a torn file`);
});

test('a callback that throws declines the update and leaves no lock behind', () => {
  const d = fixture();
  assert.strictEqual(overlay.update(d, () => { throw new Error('boom'); }), false);
  assert.ok(!fs.existsSync(lockFile(d)), 'the lock survived a thrown callback');
  assert.strictEqual(overlay.update(d, (m) => overlay.put(m, 'c.ts', { at: Date.now(), sigs: ['function c()'] })), true);
  assert.ok(overlay.load(d).has('c.ts'));
});

test('a lock whose owner process is gone is NOT reclaimed: the write fails as lock-stale and the lock stays', () => {
  // No compare-and-unlink is safe against two reclaimers and a successor (D4): recovery is manual.
  const d = fixture();
  const dead = spawnSync(process.execPath, ['-e', ''], { encoding: 'utf8' }).pid;
  const record = JSON.stringify({ token: 'stale-1', pid: dead, host: os.hostname(), at: Date.now() });
  fs.writeFileSync(lockFile(d), record);
  const r = overlay.updateEx(d, (m) => overlay.put(m, 'd.ts', { at: Date.now(), sigs: ['function d()'] }));
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.failure.category, 'lock-stale');
  assert.match(r.failure.message, /could not write \.context\/overlay\.json \(lock-stale\)/);
  assert.ok(!overlay.load(d).has('d.ts'), 'an update was recorded without the lock');
  assert.strictEqual(fs.readFileSync(lockFile(d), 'utf8'), record, 'a stale lock was removed automatically');
});

test('a lock held by a live process is respected: the update is declined and the store untouched', () => {
  const d = fixture();
  assert.strictEqual(overlay.update(d, (m) => overlay.put(m, 'keep.ts', { at: Date.now(), sigs: ['function keep()'] })), true);
  const before = fs.readFileSync(overlay.overlayPath(d), 'utf8');
  const owner = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'ignore' });
  children.push(owner);
  try {
    const record = JSON.stringify({ token: 'live-1', pid: owner.pid, host: os.hostname(), at: Date.now() });
    fs.writeFileSync(lockFile(d), record);
    assert.strictEqual(overlay.update(d, (m) => overlay.put(m, 'x.ts', { at: Date.now(), sigs: ['function x()'] })), false,
      'an update was forced past a live owner');
    assert.strictEqual(fs.readFileSync(overlay.overlayPath(d), 'utf8'), before, 'the store changed under a live lock');
    assert.strictEqual(fs.readFileSync(lockFile(d), 'utf8'), record, 'a live owner lock was removed');
  } finally {
    owner.kill();
    fs.rmSync(lockFile(d), { force: true });
  }
});

test('an empty lock file is never reclaimed, however old: the write is declined as lock-unreadable', () => {
  const d = fixture();
  fs.writeFileSync(lockFile(d), '');
  const old = new Date(Date.now() - 60000);
  fs.utimesSync(lockFile(d), old, old);
  const r = overlay.updateEx(d, (m) => overlay.put(m, 'e.ts', { at: Date.now(), sigs: ['function e()'] }));
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.failure.category, 'lock-unreadable');
  assert.ok(!overlay.load(d).has('e.ts'));
  assert.strictEqual(fs.readFileSync(lockFile(d), 'utf8'), '', 'an old empty lock was removed automatically');
});

test('a fresh empty lock file is respected: the writer may still be creating it', () => {
  const d = fixture();
  fs.writeFileSync(lockFile(d), '');
  assert.strictEqual(overlay.update(d, (m) => overlay.put(m, 'f.ts', { at: Date.now(), sigs: ['function f()'] })), false);
  assert.strictEqual(fs.readFileSync(lockFile(d), 'utf8'), '', 'a fresh empty lock was removed');
});

(async () => {
  let passed = 0;
  let failed = 0;
  try {
    for (const t of queue) {
      try {
        await t.fn();
        console.log(`  PASS  ${t.name}`);
        passed++;
      } catch (err) {
        console.log(`  FAIL  ${t.name}: ${err && err.message}`);
        failed++;
      }
    }
  } finally {
    for (const c of children) { try { c.kill(); } catch (_) { /* already exited */ } }
    for (const d of dirs) { try { fs.rmSync(d, { recursive: true, force: true }); } catch (_) { /* best effort */ } }
  }
  console.log(`\noverlay-concurrency: ${passed} passed, ${failed} failed`);
  process.exit(failed > 0 ? 1 : 0);
})();
