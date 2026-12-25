'use strict';

/**
 * Writer lock across independent processes (Wave 0 decision D4).
 *
 * Each writer is its own node process. A process that touches the lock path logs it to a shared
 * file, in the order the calls happen:
 *   acquired <label>  the exclusive create (flags 'wx') succeeded
 *   unlink   <label>  the process is about to unlink the lock path
 * The invariant is checked over that order:
 *   1. no acquisition while another process holds the lock (overlap);
 *   2. no unlink by a process that does not hold the lock (removing a successor's, or another
 *      live owner's, lock).
 * Barrier files start processes together and hold a critical section open, so the schedules are
 * deterministic rather than timing luck.
 *
 * Policy under test: a lock left by a dead owner is never reclaimed automatically. The write
 * fails as lock-stale and the lock stays for manual recovery (see the lock-stale message).
 */

const { test, after } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawn, spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '../..');
const overlay = require('../../src/cache/overlay');

const dirs = [];
const children = [];

after(() => {
  for (const c of children) { try { c.kill(); } catch (_) { /* already exited */ } }
  for (const d of dirs) {
    try { fs.chmodSync(path.join(d, '.context'), 0o755); } catch (_) { /* absent */ }
    try { fs.rmSync(d, { recursive: true, force: true }); } catch (_) { /* best effort */ }
  }
});

/** A pid that belonged to a process that has exited. */
function deadPid() {
  return spawnSync(process.execPath, ['-e', ''], { encoding: 'utf8' }).pid;
}

function fixture() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'sigmap-lockproc-'));
  dirs.push(d);
  fs.mkdirSync(path.join(d, '.context'), { recursive: true });
  return d;
}

const sleepAsync = (ms) => new Promise((r) => setTimeout(r, ms));

async function until(file, predicate, ms = 15000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (fs.existsSync(file) && predicate(fs.readFileSync(file, 'utf8'))) return true;
    await sleepAsync(5);
  }
  throw new Error(`timed out waiting for ${path.basename(file)}`);
}

/** The writer program. Runs with the real overlay module; only its two lock-path calls are observed. */
const WRITER = `
const fs = require('fs');
const overlay = require(process.env.SIGMAP_ROOT + '/src/cache/overlay.js');
const E = process.env;
const LOCK = overlay.lockPath(E.DIR);
const sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const event = (what) => fs.appendFileSync(E.LOG, what + ' ' + E.LABEL + '\\n');
const waitFor = (file, ms) => { const end = Date.now() + ms; while (!fs.existsSync(file) && Date.now() < end) sleep(3); };
const realOpen = fs.openSync;
const realUnlink = fs.unlinkSync;
fs.openSync = function (p, flags, ...rest) {
  const fd = realOpen.call(fs, p, flags, ...rest);
  if (String(p) === LOCK && flags === 'wx') event('acquired');
  return fd;
};
fs.unlinkSync = function (p) {
  if (String(p) === LOCK) event('unlink');
  return realUnlink.call(fs, p);
};
if (E.START) waitFor(E.START, 15000);
const began = Date.now();
const r = overlay.updateEx(E.DIR, (m) => {
  if (E.HOLD_UNTIL) waitFor(E.HOLD_UNTIL, 60000); // the cap only frees a holder whose test died
  if (E.TAKE_OVER) {
    // A successor's record replaces ours while we are in the critical section (manual recovery).
    fs.writeFileSync(LOCK, JSON.stringify({ token: 'successor', pid: process.pid, host: require('os').hostname(), at: Date.now() }));
  }
  overlay.put(m, E.LABEL + '.ts', { at: Date.now(), sigs: ['function ' + E.LABEL + '()'] });
  return true;
});
process.stdout.write(JSON.stringify({ label: E.LABEL, ok: r.ok, category: r.failure ? r.failure.category : null, ms: Date.now() - began }) + '\\n');
`;

function writer(env) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['-e', WRITER], {
      env: { ...process.env, SIGMAP_ROOT: ROOT, ...env },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    children.push(child);
    let out = '';
    let err = '';
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { err += d; });
    child.on('error', reject);
    child.on('close', (code) => {
      let result = null;
      try { result = JSON.parse(out.trim()); } catch (_) { /* reported below */ }
      resolve({ code, result, err });
    });
  });
}

function events(log) {
  if (!fs.existsSync(log)) return [];
  return fs.readFileSync(log, 'utf8').split('\n').filter(Boolean).map((line) => {
    const [what, who] = line.split(' ');
    return { what, who };
  });
}

/** Replays the event order and returns every violation of the two invariants. */
function check(log) {
  let holder = null;
  const violations = [];
  const acquisitions = [];
  for (const { what, who } of events(log)) {
    if (what === 'acquired') {
      if (holder !== null) violations.push(`overlap: ${who} acquired while ${holder} held the lock`);
      holder = who;
      acquisitions.push(who);
    } else if (what === 'unlink') {
      if (holder !== who) violations.push(`${who} unlinked a lock it does not hold (holder: ${holder})`);
      holder = null;
    }
  }
  return { violations, acquisitions };
}

test('dead owner, two competing reclaimers: neither removes the lock, neither enters the critical section', async () => {
  const d = fixture();
  const log = path.join(d, 'events.log');
  const start = path.join(d, 'go');
  const record = JSON.stringify({ token: 'dead-1', pid: deadPid(), host: os.hostname(), at: Date.now() });
  fs.writeFileSync(overlay.lockPath(d), record);
  const runs = [
    writer({ DIR: d, LABEL: 'R1', LOG: log, START: start }),
    writer({ DIR: d, LABEL: 'R2', LOG: log, START: start }),
  ];
  fs.writeFileSync(start, 'go');
  const [a, b] = await Promise.all(runs);
  assert.deepStrictEqual([a.result.category, b.result.category], ['lock-stale', 'lock-stale']);
  assert.strictEqual(a.result.ok, false);
  const { violations, acquisitions } = check(log);
  assert.deepStrictEqual(violations, []);
  assert.deepStrictEqual(acquisitions, [], 'a writer entered the critical section past a dead owner');
  assert.strictEqual(fs.readFileSync(overlay.lockPath(d), 'utf8'), record, 'the dead owner lock was removed automatically');
  assert.strictEqual(overlay.load(d).size, 0);
});

test('successor acquiring after a live holder: the waiter enters only once the holder has released', async () => {
  const d = fixture();
  const log = path.join(d, 'events.log');
  const release = path.join(d, 'release-H');
  const holder = writer({ DIR: d, LABEL: 'H', LOG: log, HOLD_UNTIL: release });
  await until(log, (t) => t.includes('acquired H'));
  const waiter = writer({ DIR: d, LABEL: 'W', LOG: log });
  await sleepAsync(300);
  fs.writeFileSync(release, 'go');
  const [h, w] = await Promise.all([holder, waiter]);
  assert.strictEqual(h.result.ok, true);
  assert.strictEqual(w.result.ok, true);
  const { violations, acquisitions } = check(log);
  assert.deepStrictEqual(violations, []);
  assert.deepStrictEqual(acquisitions, ['H', 'W']);
  assert.deepStrictEqual([...overlay.load(d).keys()].sort(), ['H.ts', 'W.ts']);
  assert.strictEqual(fs.existsSync(overlay.lockPath(d)), false, 'a lock was left behind');
});

test('a writer past the wait limit is declined as lock-held; the holder completes; no overlap', async () => {
  const d = fixture();
  const log = path.join(d, 'events.log');
  const release = path.join(d, 'release-H');
  // The holder keeps the lock until the waiter has answered, however late the waiter starts.
  const holder = writer({ DIR: d, LABEL: 'H', LOG: log, HOLD_UNTIL: release });
  await until(log, (t) => t.includes('acquired H'));
  const waiter = await writer({ DIR: d, LABEL: 'W', LOG: log });
  fs.writeFileSync(release, 'go');
  const h = await holder;
  assert.strictEqual(waiter.result.ok, false);
  assert.strictEqual(waiter.result.category, 'lock-held');
  // Timed inside the waiter, so its start-up does not count: the 2 s limit, with room for a slow machine.
  assert.ok(waiter.result.ms < 20000, `the waiter took ${waiter.result.ms} ms to give up`);
  assert.strictEqual(h.result.ok, true);
  const { violations, acquisitions } = check(log);
  assert.deepStrictEqual(violations, []);
  assert.deepStrictEqual(acquisitions, ['H']);
  assert.deepStrictEqual([...overlay.load(d).keys()], ['H.ts'], 'the declined writer must not be recorded');
  assert.strictEqual(fs.existsSync(overlay.lockPath(d)), false);
});

test('a holder whose lock was taken over mid-section does not remove the successor lock', async () => {
  const d = fixture();
  const log = path.join(d, 'events.log');
  const h = await writer({ DIR: d, LABEL: 'H', LOG: log, TAKE_OVER: '1' });
  assert.strictEqual(h.result.ok, false);
  assert.strictEqual(h.result.category, 'lock-lost', 'a lock replaced under the holder must be reported, not called success');
  const { violations } = check(log);
  assert.deepStrictEqual(violations, []);
  assert.strictEqual(events(log).filter((e) => e.what === 'unlink').length, 0, 'the holder unlinked a lock it no longer owned');
  assert.strictEqual(JSON.parse(fs.readFileSync(overlay.lockPath(d), 'utf8')).token, 'successor', 'the successor lock was removed');
});

test('an empty lock file is never reclaimed, even across processes: both writers are declined', async () => {
  const d = fixture();
  const log = path.join(d, 'events.log');
  fs.writeFileSync(overlay.lockPath(d), '');
  const old = new Date(Date.now() - 60000);
  fs.utimesSync(overlay.lockPath(d), old, old);
  const [a, b] = await Promise.all([writer({ DIR: d, LABEL: 'A', LOG: log }), writer({ DIR: d, LABEL: 'B', LOG: log })]);
  assert.strictEqual(a.result.ok, false);
  assert.strictEqual(b.result.ok, false);
  assert.strictEqual(check(log).acquisitions.length, 0);
  assert.strictEqual(fs.readFileSync(overlay.lockPath(d), 'utf8'), '');
});
