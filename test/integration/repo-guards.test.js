'use strict';

/**
 * #1102 — a test run rewrote the tracked AGENTS.md and nothing noticed, and the
 * zero-dependency rule was checked for `dependencies` alone.
 *
 * Both guards are run here against throwaway projects, each failing case planted.
 *
 * Run: node test/integration/repo-guards.test.js
 */

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '../..');
const ZERO = path.join(ROOT, 'scripts', 'check-zero-deps.mjs');
const CLEAN = path.join(ROOT, 'scripts', 'check-clean-tree.mjs');

let passed = 0;
let failed = 0;
function test(name, fn) {
  try { fn(); console.log(`  PASS  ${name}`); passed++; }
  catch (err) { console.log(`  FAIL  ${name}\n        ${err.message}`); failed++; }
}

const made = [];
function tree(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sigmap-guard-'));
  made.push(dir);
  for (const [rel, body] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), typeof body === 'string' ? body : JSON.stringify(body));
  }
  return dir;
}
const run = (script, ...args) => {
  const r = spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' });
  return { status: r.status, out: r.stdout + r.stderr };
};

// ── zero dependencies ────────────────────────────────────────────────────────
const manifest = (extra = {}) => ({ name: 'p', version: '1.0.0', files: ['lib/'], ...extra });
const zero = (files) => run(ZERO, '--root', tree(files));

test('built-ins, node: specifiers, project files and quoted examples pass', () => {
  const r = zero({
    'package.json': manifest({ devDependencies: { anything: '1' } }),
    'lib/a.js': [
      "const fs = require('fs'); const p = require('fs/promises'); const t = require('node:test');",
      "const b = require('./b'); const http = require(secure ? 'https' : 'http');",
      "const help = \"run: require('left-pad')\"; // require('in-a-comment')",
      "const code = `import x from 'in-a-template'`;",
      "const arr = Array.from('abc'); module.exports = { from: 'not-an-import' };",
    ].join('\n'),
    'lib/b.mjs': "import { join } from 'path';\nexport * from './c.mjs';\n",
    'test/outside.js': "require('only-shipped-files-are-judged');\n",
  });
  assert.strictEqual(r.status, 0, r.out);
});

for (const key of ['dependencies', 'optionalDependencies', 'peerDependencies']) {
  test(`an entry in ${key} fails`, () => {
    const r = zero({ 'package.json': manifest({ [key]: { 'left-pad': '^1' } }), 'lib/a.js': '' });
    assert.strictEqual(r.status, 1, r.out);
    assert.ok(r.out.includes(`${key} declares left-pad`), r.out);
  });
}

for (const [what, source] of [
  ['a require', "const x = require('left-pad');\n"],
  ['an import', "import chalk from 'chalk';\n"],
  ['a multi-line import', "import {\n  a,\n} from 'yaml';\n"],
  ['a side-effect import', "import 'dotenv/config';\n"],
  ['a dynamic import', "const m = await import('zod');\n"],
  ['a re-export', "export { z } from 'zod';\n"],
]) {
  test(`${what} of a third-party package in a shipped module fails`, () => {
    const r = zero({ 'package.json': manifest(), [source.includes('require') ? 'lib/a.js' : 'lib/a.mjs']: source });
    assert.strictEqual(r.status, 1, r.out);
    assert.ok(/needs "[^"]+", which is not a Node built-in/.test(r.out), r.out);
  });
}

test('this project passes its own check', () => {
  const r = run(ZERO);
  assert.strictEqual(r.status, 0, r.out);
});

// ── a clean tree ─────────────────────────────────────────────────────────────
function repo() {
  const dir = tree({ 'tracked.md': 'one\n', '.gitignore': 'ignored/\n' });
  const git = (...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', '-c', 'commit.gpgsign=false', ...a], { cwd: dir });
  git('init', '-q'); git('add', '-A'); git('commit', '-qm', 'init');
  return dir;
}
const clean = (dir, ...a) => run(CLEAN, '--root', dir, ...a);
const put = (dir, rel, text) => { fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true }); fs.writeFileSync(path.join(dir, rel), text); };

test('nothing changed, and ignored files, pass', () => {
  const dir = repo();
  clean(dir, '--save');
  put(dir, 'ignored/scratch', 'x');
  const r = clean(dir);
  assert.strictEqual(r.status, 0, r.out);
});

test('a rewritten tracked file and a new file fail, by name', () => {
  const dir = repo();
  clean(dir, '--save');
  put(dir, 'tracked.md', 'two\n');
  put(dir, 'new/output.txt', 'x');
  const r = clean(dir);
  assert.strictEqual(r.status, 1, r.out);
  assert.ok(r.out.includes('tracked.md') && r.out.includes('new/output.txt'), r.out);
});

test("uncommitted work is not a failure, but writing into it again is", () => {
  const dir = repo();
  put(dir, 'tracked.md', 'my work\n');
  clean(dir, '--save');
  assert.strictEqual(clean(dir).status, 0, 'unchanged work in progress');
  clean(dir, '--save');
  put(dir, 'tracked.md', 'overwritten by a test\n');
  const r = clean(dir);
  assert.strictEqual(r.status, 1, r.out);
  assert.ok(r.out.includes('tracked.md'), r.out);
});

test('with nothing remembered the tree has to be clean', () => {
  const dir = repo();
  assert.strictEqual(clean(dir).status, 0);
  put(dir, 'tracked.md', 'two\n');
  assert.strictEqual(clean(dir).status, 1);
});

// ── wiring ───────────────────────────────────────────────────────────────────
test('CI and test:ci remember the tree first, and check it last', () => {
  const ci = fs.readFileSync(path.join(ROOT, '.github', 'workflows', 'ci.yml'), 'utf8');
  const job = ci.slice(ci.indexOf('\n  test:\n'), ci.indexOf('\n  xrepo:\n'));
  const lines = [...job.matchAll(/^\s+run:\s+([^|>\s].*?)\s*$/gm)].map((m) => m[1]);
  assert.strictEqual(lines[0], 'node scripts/check-clean-tree.mjs --save', lines.join('\n'));
  assert.strictEqual(lines[lines.length - 1], 'node scripts/check-clean-tree.mjs', lines.join('\n'));
  assert.ok(lines.includes('node scripts/check-zero-deps.mjs'), lines.join('\n'));
  const script = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).scripts['test:ci'].split('&&').map((s) => s.trim());
  assert.strictEqual(script[0], 'node scripts/check-clean-tree.mjs --save');
  assert.strictEqual(script[script.length - 1], 'node scripts/check-clean-tree.mjs');
});

for (const dir of made) { try { fs.rmSync(dir, { recursive: true, force: true }); } catch (_) {} }
console.log(`\nrepo-guards: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
