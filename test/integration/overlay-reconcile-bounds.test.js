'use strict';

/**
 * R2 bound (Decision 4): the per-refresh reconciliation limit, checked at its boundaries and across
 * process boundaries.
 *
 * RECONCILE_LIMIT (200) is the number of lstat inspections one refresh makes. A removal is recorded
 * only for an inspected path that is gone, so removals recorded <= inspections <= 200 per refresh.
 * Each refresh here runs in a fresh module instance, as a one-shot CLI process does, so the
 * in-memory cursor starts at zero every time. Convergence then relies on recorded removals leaving
 * the unseen list, and this file checks that it does.
 *
 * Reported separately, as the decision asks:
 *   immediate: a path deleted but not yet reconciled is still served by the index (the walk has not seen it)
 *   eventual:  after the refreshes needed, no deleted path is served, and no existing path is removed
 */

const { test, after } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '../..');
const GEN = path.join(ROOT, 'gen-context.js');
const FRESHEN = path.join(ROOT, 'src/cache/freshen.js');
const overlay = require('../../src/cache/overlay');
const { buildSigIndex } = require('../../src/retrieval/ranker');

const dirs = [];
after(() => {
  for (const d of dirs) { try { fs.rmSync(d, { recursive: true, force: true }); } catch (_) { /* best effort */ } }
});

/** One refresh in a fresh module instance: the cursor is empty, exactly as in a new process. */
function freshProcessRefresh(dir) {
  delete require.cache[require.resolve(FRESHEN)];
  const { freshen } = require(FRESHEN);
  return freshen(dir, { force: true });
}

function projectWith(count) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'sigmap-bounds-'));
  dirs.push(d);
  fs.mkdirSync(path.join(d, 'src'), { recursive: true });
  for (let i = 0; i < count; i++) fs.writeFileSync(path.join(d, 'src', `f${String(i).padStart(4, '0')}.js`), `function f${i}() {}\n`);
  fs.writeFileSync(path.join(d, 'gen-context.config.json'), JSON.stringify({ srcDirs: ['src'] }));
  const h = fs.mkdtempSync(path.join(os.tmpdir(), 'sigmap-bounds-home-'));
  dirs.push(h);
  const res = spawnSync(process.execPath, [GEN], { cwd: d, encoding: 'utf8', env: { ...process.env, HOME: h, USERPROFILE: h } });
  assert.strictEqual(res.status, 0, res.stderr);
  return d;
}

const servedKeys = (dir) => new Set(buildSigIndex(dir).keys());

for (const n of [0, 1, 199, 200, 201, 400, 401, 1000]) {
  test(`R2 bound: ${n} deleted file(s) — each fresh-process refresh records min(remaining, 200), then converges`, () => {
    const count = n + 5; // a few files that stay, to check nothing existing is removed
    const d = projectWith(count);
    const gone = [];
    for (let i = 0; i < n; i++) {
      const rel = `src/f${String(i).padStart(4, '0')}.js`;
      fs.unlinkSync(path.join(d, rel));
      gone.push(rel);
    }

    const calls = Math.ceil(n / 200) + 2;
    const counts = [];
    for (let call = 0; call < calls; call++) counts.push(freshProcessRefresh(d));
    const expected = [];
    let left = n;
    for (let call = 0; call < calls; call++) {
      const take = Math.min(200, left);
      expected.push(take);
      left -= take;
    }
    assert.deepStrictEqual(counts, expected, `per-refresh removals for ${n} deletions`);

    const served = servedKeys(d);
    for (const rel of gone) assert.ok(!served.has(rel), `eventual: ${rel} is no longer served`);
    for (let i = n; i < count; i++) {
      const rel = `src/f${String(i).padStart(4, '0')}.js`;
      assert.ok(served.has(rel), `an existing file is never removed: ${rel}`);
    }
    assert.notStrictEqual(overlay.inspect(d).state, 'corrupt', 'the overlay is left in a valid state');
  });
}

test('R2 immediate correctness: while removals are pending, a deleted file is still served; the first refresh shrinks that set by at most 200', () => {
  const d = projectWith(405);
  for (let i = 0; i < 400; i++) fs.unlinkSync(path.join(d, `src/f${String(i).padStart(4, '0')}.js`));
  const before = [...servedKeys(d)].filter((k) => /src\/f0+\d+\.js$/.test(k) && !fs.existsSync(path.join(d, k))).length;
  assert.strictEqual(before, 400, 'before any refresh, all 400 deleted files are still served (immediate result)');
  freshProcessRefresh(d);
  const after1 = [...servedKeys(d)].filter((k) => !fs.existsSync(path.join(d, k))).length;
  assert.strictEqual(after1, 200, 'after one refresh, 200 deleted files remain served');
});

test('R2 deleted paths are never recorded as current evidence: a tombstone carries no signatures', () => {
  const d = projectWith(3);
  fs.unlinkSync(path.join(d, 'src/f0000.js'));
  freshProcessRefresh(d);
  const entry = overlay.load(d).get('src/f0000.js');
  assert.ok(entry && entry.deleted === true, 'the removal is a tombstone');
  assert.ok(!entry.sigs || entry.sigs.length === 0, 'a tombstone carries no signatures');
});

test('R2 a refresh that finds nothing to remove is a no-op for the store (no write on an unchanged read)', () => {
  const d = projectWith(3);
  const file = overlay.overlayPath(d);
  freshProcessRefresh(d);
  const bytesBefore = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
  freshProcessRefresh(d);
  const bytesAfter = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
  assert.strictEqual(bytesAfter, bytesBefore, 'the overlay file is unchanged by a refresh that has nothing to record');
});

test('R2 no starvation across processes: existing unseen paths that sort first do not keep deleted paths from being reconciled', () => {
  // 250 files indexed at depth 4 (src/a/b/c), 5 at the top (src/z*). Then maxDepth drops to 2, so the walk
  // no longer reaches the deep files, which still exist. The deleted top-level files sort after them.
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'sigmap-starve-'));
  dirs.push(d);
  fs.mkdirSync(path.join(d, 'src/a/b/c'), { recursive: true });
  for (let i = 0; i < 250; i++) fs.writeFileSync(path.join(d, `src/a/b/c/x${String(i).padStart(3, '0')}.js`), `function x${i}() {}\n`);
  for (let i = 0; i < 5; i++) fs.writeFileSync(path.join(d, `src/z${i}.js`), `function z${i}() {}\n`);
  fs.writeFileSync(path.join(d, 'gen-context.config.json'), JSON.stringify({ srcDirs: ['src'] }));
  const h = fs.mkdtempSync(path.join(os.tmpdir(), 'sigmap-starve-home-'));
  dirs.push(h);
  assert.strictEqual(spawnSync(process.execPath, [GEN], { cwd: d, encoding: 'utf8', env: { ...process.env, HOME: h, USERPROFILE: h } }).status, 0);
  for (let i = 0; i < 5; i++) fs.unlinkSync(path.join(d, `src/z${i}.js`));
  fs.writeFileSync(path.join(d, 'gen-context.config.json'), JSON.stringify({ srcDirs: ['src'], maxDepth: 2 }));

  const counts = [0, 1, 2].map(() => freshProcessRefresh(d));
  assert.deepStrictEqual(counts, [0, 5, 0], 'the window reaches the deleted files on the second process');
  const served = servedKeys(d);
  for (let i = 0; i < 5; i++) assert.ok(!served.has(`src/z${i}.js`), `deleted src/z${i}.js is reconciled`);
  for (let i = 0; i < 250; i++) assert.ok(served.has(`src/a/b/c/x${String(i).padStart(3, '0')}.js`), 'an existing file is never removed');
  const state = JSON.parse(fs.readFileSync(path.join(d, '.context', 'reconcile.json'), 'utf8'));
  assert.ok(state.pending > 0, 'incomplete reconciliation is observable: the window file records the pending count');
});
