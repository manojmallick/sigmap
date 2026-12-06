'use strict';

/**
 * Failures SigMap carries on past are visible on request (#1113).
 *
 * - No `catch` in src/config, src/verify or src/retrieval is empty or holds only a comment:
 *   each one handles the failure or hands it to `swallow` (src/util/swallow.js).
 * - Without SIGMAP_DEBUG nothing is printed, so output is unchanged.
 * - With SIGMAP_DEBUG=1 a forced failure names the module and function it happened in.
 *
 * Run: node test/integration/swallow.test.js
 */

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '../..');
const CHECKED = ['src/config', 'src/verify', 'src/retrieval'];

let pass = 0, fail = 0;
function test(name, fn) {
  try { fn(); console.log(`  PASS  ${name}`); pass++; }
  catch (e) { console.log(`  FAIL  ${name}\n        ${e.message}`); fail++; }
}

const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  const p = path.join(dir, e.name);
  return e.isDirectory() ? walk(p) : e.name.endsWith('.js') ? [p] : [];
});

// A catch whose body is nothing, or comments and nothing else.
const SILENT_CATCH = /catch\s*(\(\s*[\w$]*\s*\))?\s*\{(?:\s*(?:\/\*[\s\S]*?\*\/|\/\/[^\n]*))*\s*\}/g;

function silentCatches(src) {
  const out = [];
  for (const m of src.matchAll(SILENT_CATCH)) out.push(src.slice(0, m.index).split('\n').length);
  return out;
}

test('the pattern finds an empty catch, a comment-only catch and an optional-binding one, and nothing else', () => {
  const sample = [
    'try { a(); } catch (_) {}',
    'try { a(); } catch (e) { /* reason */ }',
    'try { a(); } catch { // reason\n}',
    'try { a(); } catch (e) { swallow(e, "x"); }',
    'try { a(); } catch (e) { /* reason */ swallow(e, "x"); }',
  ].join('\n');
  assert.deepStrictEqual(silentCatches(sample), [1, 2, 3]);
});

test('no catch in src/config, src/verify or src/retrieval is empty or comment-only', () => {
  const found = [];
  for (const dir of CHECKED) {
    for (const file of walk(path.join(ROOT, dir))) {
      for (const line of silentCatches(fs.readFileSync(file, 'utf8'))) found.push(`${path.relative(ROOT, file)}:${line}`);
    }
  }
  assert.deepStrictEqual(found, [], `silent catch blocks: ${found.join(', ')}`);
});

test('every swallow call names its module and function, in the file it sits in', () => {
  const wrong = [];
  for (const dir of CHECKED) {
    for (const file of walk(path.join(ROOT, dir))) {
      const mod = path.relative(path.join(ROOT, 'src'), file).replace(/\\/g, '/').replace(/\.js$/, '');
      for (const m of fs.readFileSync(file, 'utf8').matchAll(/swallow\(\s*[\w$]+\s*,\s*'([^']*)'\s*\)/g)) {
        if (!m[1].startsWith(`${mod} `) || m[1].length <= mod.length + 1) wrong.push(`${path.relative(ROOT, file)}: '${m[1]}'`);
      }
    }
  }
  assert.deepStrictEqual(wrong, []);
});

// A forced failure: a corrupt full index, which readFullIndexMeta fails to parse and falls back from (an empty index).
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sigmap-swallow-'));
fs.mkdirSync(path.join(dir, '.context'), { recursive: true });
fs.writeFileSync(path.join(dir, '.context', 'sig-index.json'), '{ this is not json');
const script = `const r = require(${JSON.stringify(path.join(ROOT, 'src/retrieval/sig-index-store.js'))}).readFullIndexMeta(${JSON.stringify(dir)}); process.stdout.write(String(r.index.size));`;
const run = (debug) => {
  const env = { ...process.env };
  delete env.SIGMAP_DEBUG;
  if (debug) env.SIGMAP_DEBUG = '1';
  return spawnSync(process.execPath, ['-e', script], { encoding: 'utf8', env });
};

test('without SIGMAP_DEBUG a forced failure prints nothing and the fallback stands', () => {
  const r = run(false);
  assert.strictEqual(r.status, 0, r.stderr);
  assert.strictEqual(r.stdout, '0', 'the empty index is the fallback');
  assert.strictEqual(r.stderr, '');
});

test('with SIGMAP_DEBUG=1 the same failure names where it happened, on stderr only', () => {
  const r = run(true);
  assert.strictEqual(r.status, 0, r.stderr);
  assert.strictEqual(r.stdout, '0', 'stdout is unchanged: it can carry protocol or JSON');
  assert.match(r.stderr, /^\[sigmap debug\] retrieval\/sig-index-store readFullIndexMeta: .+\n$/);
});

test('the bundled CLI carries the helper', () => {
  const bundle = fs.readFileSync(path.join(ROOT, 'gen-context.js'), 'utf8');
  assert.ok(bundle.includes("process.env.SIGMAP_DEBUG !== '1'"), 'gen-context.js does not bundle src/util/swallow.js');
});

fs.rmSync(dir, { recursive: true, force: true });
console.log(`\n  swallow: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
