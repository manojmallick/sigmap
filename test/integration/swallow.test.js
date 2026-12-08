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
const CHECKED = ['src'];

let pass = 0, fail = 0;
function test(name, fn) {
  try { fn(); console.log(`  PASS  ${name}`); pass++; }
  catch (e) { console.log(`  FAIL  ${name}\n        ${e.message}`); fail++; }
}

const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  const p = path.join(dir, e.name);
  return e.isDirectory() ? walk(p) : e.name.endsWith('.js') ? [p] : [];
});

function skipString(src, i) {
  const quote = src[i++];
  while (i < src.length) {
    if (src[i] === '\\') { i += 2; continue; }
    if (src[i] === quote) return i + 1;
    i++;
  }
  return i;
}

function skipSpaceAndComments(src, i) {
  while (i < src.length) {
    if (/\s/.test(src[i])) { i++; continue; }
    if (src[i] === '/' && src[i + 1] === '/') {
      const nl = src.indexOf('\n', i + 2);
      i = nl === -1 ? src.length : nl + 1;
      continue;
    }
    if (src[i] === '/' && src[i + 1] === '*') {
      const end = src.indexOf('*/', i + 2);
      i = end === -1 ? src.length : end + 2;
      continue;
    }
    break;
  }
  return i;
}

function silentCatches(src) {
  const out = [];
  let i = 0;
  let line = 1;
  const lineAt = (idx) => { while (i < idx) { if (src[i] === '\n') line++; i++; } return line; };
  let p = 0;
  while (p < src.length) {
    const ch = src[p];
    if (ch === '/' && src[p + 1] === '/') { const nl = src.indexOf('\n', p + 2); p = nl === -1 ? src.length : nl + 1; continue; }
    if (ch === '/' && src[p + 1] === '*') { const end = src.indexOf('*/', p + 2); p = end === -1 ? src.length : end + 2; continue; }
    if (ch === "'" || ch === '"' || ch === '`') { p = skipString(src, p); continue; }
    if (src.startsWith('catch', p) && (p === 0 || !/[\w$]/.test(src[p - 1])) && !/[\w$]/.test(src[p + 5] || '')) {
      const catchLine = lineAt(p);
      let q = skipSpaceAndComments(src, p + 5);
      if (src[q] === '(') {
        let depth = 1;
        q++;
        while (q < src.length && depth > 0) { if (src[q] === '(') depth++; else if (src[q] === ')') depth--; q++; }
        q = skipSpaceAndComments(src, q);
      }
      if (src[q] === '{') {
        const bodyStart = q + 1;
        let depth = 1;
        let b = bodyStart;
        while (b < src.length && depth > 0) {
          const c = src[b];
          if (c === '/' && src[b + 1] === '/') { const nl = src.indexOf('\n', b + 2); b = nl === -1 ? src.length : nl + 1; continue; }
          if (c === '/' && src[b + 1] === '*') { const end = src.indexOf('*/', b + 2); b = end === -1 ? src.length : end + 2; continue; }
          if (c === "'" || c === '"' || c === '`') { b = skipString(src, b); continue; }
          if (c === '{') depth++;
          else if (c === '}') depth--;
          b++;
        }
        const stripped = src.slice(bodyStart, b - 1).replace(/\/\/[^\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '').trim();
        if (stripped === '') out.push(catchLine);
        p = bodyStart;
        continue;
      }
    }
    p++;
  }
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

test('no catch in src/ is empty or comment-only', () => {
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
      if (file.endsWith(path.join('util', 'swallow.js'))) continue;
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

test('sliceSymbol and getLines swallow MODULE_NOT_FOUND for optional scanner, but rethrow scanner runtime errors', () => {
  const Module = require('module');
  const { sliceSymbol } = require(path.join(ROOT, 'src/retrieval/with-source'));
  const { getLines } = require(path.join(ROOT, 'src/mcp/handlers-tools'));
  const scanDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sigmap-scan-dbg-'));
  const origLoad = Module._load;
  const origErr = process.stderr.write.bind(process.stderr);
  const prev = process.env.SIGMAP_DEBUG;
  try {
    fs.writeFileSync(path.join(scanDir, 'a.js'), 'function f() { return 1; }\n');

    Module._load = function (request, parent, isMain) {
      if (request === '../security/scanner') {
        throw Object.assign(new Error('missing scanner'), { code: 'MODULE_NOT_FOUND' });
      }
      return origLoad.apply(this, arguments);
    };
    let errDebug = '';
    process.env.SIGMAP_DEBUG = '1';
    process.stderr.write = (c) => { errDebug += String(c); return true; };

    const sliced = sliceSymbol(scanDir, { file: 'a.js', start: 1, end: 1 });
    assert.deepStrictEqual(sliced.lines, ['function f() { return 1; }']);
    assert.ok(errDebug.includes('[sigmap debug] retrieval/with-source sliceSymbol: missing scanner'), errDebug);

    errDebug = '';
    const got = getLines({ file: 'a.js', start: 1, end: 1 }, scanDir);
    assert.ok(got.includes('function f() { return 1; }'), got);
    assert.ok(errDebug.includes('[sigmap debug] mcp/handlers-tools getLines: missing scanner'), errDebug);

    Module._load = function (request, parent, isMain) {
      if (request === '../security/scanner') {
        return { scan() { throw new TypeError('scanner crash'); } };
      }
      return origLoad.apply(this, arguments);
    };
    assert.throws(() => sliceSymbol(scanDir, { file: 'a.js', start: 1, end: 1 }), /scanner crash/);
    assert.throws(() => getLines({ file: 'a.js', start: 1, end: 1 }, scanDir), /scanner crash/);
  } finally {
    Module._load = origLoad;
    process.stderr.write = origErr;
    if (prev === undefined) delete process.env.SIGMAP_DEBUG;
    else process.env.SIGMAP_DEBUG = prev;
    fs.rmSync(scanDir, { recursive: true, force: true });
  }
});

fs.rmSync(dir, { recursive: true, force: true });
console.log(`\n  swallow: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
