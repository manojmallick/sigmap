'use strict';

/**
 * Wave 0 decision D5, W0-T3: a scan that cannot see the whole tree, a source root that goes away
 * and comes back, and a prune that races a writer in another process.
 *
 *   - An unreadable directory is not a removal. The scan skips what it cannot read, and a file under
 *     it fails to stat with EACCES, not ENOENT, so its overlay entry must survive. Nothing is
 *     mass-deleted from a partial view.
 *   - A removed source root is a real removal while it is gone, and a restored root is indexed
 *     again: the file's ctime moved, so the restored file is new to the index.
 *   - A prune that runs in one process while a writer publishes in another removes only the entry
 *     the full run superseded. The writer's newer entry is kept, and no lock is left behind.
 */

const { test, after } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawn, spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '../..');
const GEN = path.join(ROOT, 'gen-context.js');
const overlay = require('../../src/cache/overlay');
const { freshen } = require('../../src/cache/freshen');
const { buildSigIndex } = require('../../src/retrieval/ranker');

const dirs = [];
const restore = [];
const children = [];

after(() => {
  for (const c of children) { try { c.kill(); } catch (_) { /* already exited */ } }
  for (const fn of restore) { try { fn(); } catch (_) { /* best effort */ } }
  for (const d of dirs) { try { fs.rmSync(d, { recursive: true, force: true }); } catch (_) { /* best effort */ } }
});

const isRoot = typeof process.getuid === 'function' && process.getuid() === 0;

function home() {
  const h = fs.mkdtempSync(path.join(os.tmpdir(), 'sigmap-scanhome-'));
  dirs.push(h);
  return h;
}

/** A project with a generated base index. */
function project(files) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'sigmap-scan-'));
  dirs.push(d);
  for (const [rel, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(d, rel)), { recursive: true });
    fs.writeFileSync(path.join(d, rel), text);
  }
  fs.writeFileSync(path.join(d, 'gen-context.config.json'), JSON.stringify({ srcDirs: ['src'] }));
  const h = home();
  const res = spawnSync(process.execPath, [GEN], { cwd: d, encoding: 'utf8', env: { ...process.env, HOME: h, USERPROFILE: h } });
  assert.strictEqual(res.status, 0, res.stderr);
  return d;
}

/** Rewrites a file with new content and a later mtime, so the next scan sees a change. */
function edit(abs, text) {
  fs.writeFileSync(abs, text);
  const later = new Date(Date.now() + 5000);
  fs.utimesSync(abs, later, later);
}

const symbols = (dir, rel) => (buildSigIndex(dir).get(rel) || []).join('\n');

test('W0-T3 an unreadable directory is not a removal: its tracked files keep their entries', { skip: isRoot ? 'root reads every directory' : false }, () => {
  const d = project({ 'src/keep/a.js': 'function aOne() {}\n', 'src/other/b.js': 'function bOne() {}\n' });
  edit(path.join(d, 'src/keep/a.js'), 'function aTwo() {}\n');
  freshen(d, { force: true });
  const tracked = overlay.load(d).get('src/keep/a.js');
  assert.ok(tracked && tracked.src && !tracked.deleted, 'a.js is tracked with a source identity');

  const keep = path.join(d, 'src/keep');
  fs.chmodSync(keep, 0o000);
  restore.push(() => fs.chmodSync(keep, 0o755));
  freshen(d, { force: true });
  const during = overlay.load(d).get('src/keep/a.js');
  assert.ok(during && !during.deleted, 'an unreadable directory must not tombstone its files');
  assert.ok(symbols(d, 'src/keep/a.js').includes('aTwo'), 'the tracked symbol is still served while the directory is unreadable');

  fs.chmodSync(keep, 0o755);
  freshen(d, { force: true });
  assert.ok(symbols(d, 'src/keep/a.js').includes('aTwo'), 'and after the directory is readable again');
  assert.ok(symbols(d, 'src/other/b.js').includes('bOne'), 'an unrelated file is untouched');
});

test('W0-T3 a source root that goes away and comes back is indexed again, nothing stays hidden', () => {
  const d = project({ 'src/room/a.js': 'function aOne() {}\n', 'src/hall/c.js': 'function cOne() {}\n' });
  edit(path.join(d, 'src/room/a.js'), 'function aTwo() {}\n');
  freshen(d, { force: true });
  assert.ok(symbols(d, 'src/room/a.js').includes('aTwo'));

  fs.renameSync(path.join(d, 'src/room'), path.join(d, 'src/room.away'));
  freshen(d, { force: true });
  assert.strictEqual(symbols(d, 'src/room/a.js'), '', 'while the root is gone, its file is not served');
  assert.ok(symbols(d, 'src/hall/c.js').includes('cOne'), 'a neighbour is unaffected');

  fs.renameSync(path.join(d, 'src/room.away'), path.join(d, 'src/room'));
  freshen(d, { force: true });
  assert.ok(symbols(d, 'src/room/a.js').includes('aTwo'), 'the restored root is indexed again with the content it has now');
});

/** A process that prunes once the START file appears. Prints the number of entries it removed. */
const PRUNER = `
const fs = require('fs');
const overlay = require(process.env.SIGMAP_ROOT + '/src/cache/overlay.js');
const E = process.env;
const sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const end = Date.now() + 15000;
while (!fs.existsSync(E.START) && Date.now() < end) sleep(2);
const removed = overlay.prune(E.DIR, Number(E.BASE_MS));
process.stdout.write(JSON.stringify({ removed }) + '\\n');
`;

/** A writer process that publishes one fresh observation once the START file appears. */
const WRITER = `
const fs = require('fs');
const overlay = require(process.env.SIGMAP_ROOT + '/src/cache/overlay.js');
const E = process.env;
const sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const end = Date.now() + 15000;
while (!fs.existsSync(E.START) && Date.now() < end) sleep(2);
const r = overlay.updateEx(E.DIR, (m) => {
  overlay.put(m, E.LABEL + '.ts', { at: Date.now(), sigs: ['function ' + E.LABEL + '()'] });
  return true;
});
process.stdout.write(JSON.stringify({ ok: r.ok, category: r.failure ? r.failure.category : null }) + '\\n');
`;

function run(program, env) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['-e', program], {
      env: { ...process.env, SIGMAP_ROOT: ROOT, ...env },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    children.push(child);
    let out = '';
    child.stdout.on('data', (c) => { out += c; });
    child.on('error', reject);
    child.on('close', (code) => {
      let result = null;
      try { result = JSON.parse(out.trim()); } catch (_) { /* asserted below */ }
      resolve({ code, result });
    });
  });
}

test('W0-T3 a prune in one process and a writer in another: the newer entry survives, the superseded one goes, no lock left', async () => {
  const rounds = 12;
  for (let r = 0; r < rounds; r++) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sigmap-prune-'));
    dirs.push(dir);
    fs.mkdirSync(path.join(dir, '.context'), { recursive: true });
    const base = Date.now();
    overlay.updateEx(dir, (m) => {
      overlay.put(m, 'old.ts', { at: base - 60000, sigs: ['function oldOne()'] });
      overlay.put(m, 'new.ts', { at: base + 1, sigs: ['function newOne()'] });
      return true;
    });
    const start = path.join(dir, 'START');
    const env = { DIR: dir, START: start, BASE_MS: String(base) };
    const pruner = run(PRUNER, env);
    const writer = run(WRITER, { ...env, LABEL: 'w' });
    await new Promise((res) => setTimeout(res, 150));
    fs.writeFileSync(start, '');
    const [p, w] = await Promise.all([pruner, writer]);

    assert.strictEqual(p.code, 0, `round ${r}: pruner exited ${p.code}`);
    assert.strictEqual(w.code, 0, `round ${r}: writer exited ${w.code}`);
    assert.strictEqual(p.result && p.result.removed, 1, `round ${r}: prune removed the superseded entry only`);
    assert.ok(w.result && w.result.ok === true, `round ${r}: the writer's publish was acknowledged (${JSON.stringify(w.result)})`);

    const left = [...overlay.load(dir).keys()].sort();
    assert.deepStrictEqual(left, ['new.ts', 'w.ts'], `round ${r}: store after both`);
    assert.ok(!fs.existsSync(overlay.lockPath(dir)), `round ${r}: no lock left behind`);
  }
});
