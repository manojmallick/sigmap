'use strict';

/**
 * R2 convergence (Decision 4): after a branch-switch-like change set made with the watcher off, repeated
 * fresh-process refreshes converge to what a clean rebuild of the same tree produces.
 *
 * Compared: the eligible-path set and each path's signature set, as the merged view (base index plus overlay)
 * serves them, against a clean generate of an identical copy with no .context.
 *
 * Reported separately: immediate (before any refresh, deleted and renamed paths are still served from the base
 * index) and eventual (after convergence, the merged view equals the clean rebuild).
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
const { buildSigIndex } = require('../../src/retrieval/ranker');

const dirs = [];
after(() => {
  for (const d of dirs) { try { fs.rmSync(d, { recursive: true, force: true }); } catch (_) { /* best effort */ } }
});

function tmp(prefix) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  dirs.push(d);
  return d;
}

function generate(dir) {
  const h = tmp('sigmap-conv-home-');
  const r = spawnSync(process.execPath, [GEN], { cwd: dir, encoding: 'utf8', env: { ...process.env, HOME: h, USERPROFILE: h } });
  assert.strictEqual(r.status, 0, r.stderr);
}

function freshProcessRefresh(dir) {
  const r = spawnSync(process.execPath, ['-e', `console.log(require(${JSON.stringify(FRESHEN)}).freshen(${JSON.stringify(dir)}, { force: true }))`], { encoding: 'utf8' });
  assert.strictEqual(r.status, 0, r.stderr);
  return Number(r.stdout.trim() || 0);
}

/** The merged view as a comparable value: path -> sorted signatures. */
function view(dir) {
  const m = buildSigIndex(dir);
  const out = {};
  for (const k of [...m.keys()].sort()) out[k] = [...(m.get(k) || [])].sort();
  return out;
}

function write(dir, rel, text) {
  fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
  fs.writeFileSync(path.join(dir, rel), text);
}

function baseProject() {
  const d = tmp('sigmap-conv-');
  for (let i = 0; i < 60; i++) write(d, `src/pkg${i % 6}/mod${i}.js`, `export function fn${i}(a) { return a + ${i}; }\n`);
  fs.writeFileSync(path.join(d, 'gen-context.config.json'), JSON.stringify({ srcDirs: ['src'] }));
  return d;
}

/** The same tree as a clean copy, with no .context, generated from scratch. */
function cleanCopyOf(dir) {
  const c = tmp('sigmap-conv-clean-');
  fs.cpSync(path.join(dir, 'src'), path.join(c, 'src'), { recursive: true });
  fs.copyFileSync(path.join(dir, 'gen-context.config.json'), path.join(c, 'gen-context.config.json'));
  generate(c);
  return c;
}

test('R2 convergence: a branch-switch-like change set, refreshed in fresh processes, matches a clean rebuild exactly', () => {
  const d = baseProject();
  generate(d);

  // branch switch, watcher off: 12 deletions, 5 renames, 10 edits (new signatures), 8 additions
  for (let i = 0; i < 12; i++) fs.unlinkSync(path.join(d, `src/pkg${i % 6}/mod${i}.js`));
  for (let i = 12; i < 17; i++) fs.renameSync(path.join(d, `src/pkg${i % 6}/mod${i}.js`), path.join(d, `src/pkg${i % 6}/moved${i}.js`));
  for (let i = 17; i < 27; i++) write(d, `src/pkg${i % 6}/mod${i}.js`, `export function edited${i}(b) { return b * ${i}; }\n`);
  for (let i = 0; i < 8; i++) write(d, `src/added/new${i}.js`, `export function brandNew${i}() { return ${i}; }\n`);

  // immediate: before any refresh, the view still serves paths the branch switch removed
  const before = view(d);
  const staleBefore = Object.keys(before).filter((k) => !fs.existsSync(path.join(d, k)));
  assert.ok(staleBefore.length > 0, 'immediate result: removed paths are still served before a refresh');

  // eventual: fresh-process refreshes until one records nothing (bounded)
  let calls = 0;
  let last = -1;
  const recorded = [];
  while (calls < 10) {
    last = freshProcessRefresh(d);
    recorded.push(last);
    calls++;
    if (last === 0 && calls > 1) break;
  }
  assert.ok(recorded[0] > 0, 'the first refresh records the branch switch (the check is not vacuous)');
  assert.strictEqual(last, 0, `converged within ${calls} refreshes; recorded per refresh: ${recorded.join(',')}`);

  const clean = cleanCopyOf(d);
  const merged = view(d);
  const rebuilt = view(clean);
  assert.deepStrictEqual(Object.keys(merged), Object.keys(rebuilt), 'eligible-path set equals the clean rebuild');
  assert.deepStrictEqual(merged, rebuilt, 'every path carries the same signature set as the clean rebuild');
  for (const k of staleBefore) assert.ok(!(k in merged), `removed or renamed path is no longer served: ${k}`);
});

test('R2 convergence: the same change set converges when refreshed in one long-lived process as well', () => {
  const d = baseProject();
  generate(d);
  for (let i = 0; i < 30; i++) fs.unlinkSync(path.join(d, `src/pkg${i % 6}/mod${i}.js`));
  const { freshen } = require(FRESHEN);
  let guard = 0;
  while (guard++ < 10 && freshen(d, { force: true }) > 0) { /* each call records at most 200 */ }
  const clean = cleanCopyOf(d);
  assert.deepStrictEqual(view(d), view(clean), 'the persistent process converges to the clean rebuild');
});

test('a name the reader rejects as a key is never written, so the store stays usable', () => {
  const overlay = require('../../src/cache/overlay');
  const d = tmp('sigmap-conv-key-');
  assert.strictEqual(overlay.relKey(d, 'a:b.js'), null);
  overlay.update(d, (entries) => {
    assert.strictEqual(overlay.put(entries, 'a:b.js', { at: Date.now(), sigs: ['x'] }), false);
    overlay.put(entries, 'ok.js', { at: Date.now(), sigs: ['y'] });
  });
  assert.strictEqual(overlay.inspect(d).state, 'ok');
  assert.deepStrictEqual([...overlay.load(d).keys()], ['ok.js']);
});
