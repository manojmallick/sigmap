'use strict';

/**
 * #1101 — when a file had more signatures than its cap, the first N lines were kept, so
 * the fields of early interfaces pushed every later class and function out of the index.
 *
 * Run: node test/integration/declarations-before-members.test.js
 */

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '../..');
const { capWithNotice } = require(path.join(ROOT, 'src', 'util', 'truncate.js'));
const { capForIndex } = require(path.join(ROOT, 'src', 'cache', 'entry.js'));

let passed = 0;
let failed = 0;
function test(name, fn) {
  try { fn(); console.log(`  PASS  ${name}`); passed++; }
  catch (err) { console.log(`  FAIL  ${name}\n        ${err.message}`); failed++; }
}

const LINES = ['class A', '  a1', '  a2', '  a3', 'class B', '  b1', 'function late()'];

test('declarations are kept first, members fill the rest, and file order is preserved', () => {
  assert.deepStrictEqual(capWithNotice(LINES, 5, 'signatures'), ['class A', '  a1', '  a2', 'class B', 'function late()', '… +2 more signatures']);
});

test('with more declarations than the cap, the first of them are kept and no member', () => {
  assert.deepStrictEqual(capWithNotice(LINES, 2, 'signatures'), ['class A', 'class B', '… +5 more signatures']);
});

test('a list within the cap is returned as it is, and other lists still keep their first items', () => {
  assert.strictEqual(capWithNotice(LINES, 7, 'signatures'), LINES);
  assert.deepStrictEqual(capWithNotice(['a', ' b', 'c'], 2, 'values'), ['a', ' b', '… +1 more values']);
});

test("a class's truncation notice stays with its class", () => {
  const lines = ['class A', '  m1', '  m2', '  … +9 more methods', 'class B'];
  assert.deepStrictEqual(capWithNotice(lines, 3, 'signatures').slice(0, 3), ['class A', '  … +9 more methods', 'class B']);
});

test('the index cap keeps declarations first too, and still counts what it left out', () => {
  const cut = capForIndex([...LINES, '… +4 more signatures'], 4);
  assert.deepStrictEqual(cut.sigs, ['class A', '  a1', 'class B', 'function late()']);
  assert.strictEqual(cut.dropped, 7);
});

test('a large TypeScript file: every later class and function is indexed, within the same cap', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sigmap-declcap-'));
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'sigmap-declcap-home-'));
  try {
    let src = '';
    for (let i = 0; i < 40; i++) src += `export interface I${i} {\n${Array.from({ length: 12 }, (_, j) => `  f${j}: string;`).join('\n')}\n}\n`;
    for (let i = 0; i < 10; i++) src += `export class LateClass${i} {\n  run${i}(a: string): void {}\n}\nexport function lateFn${i}(): void {}\n`;
    fs.mkdirSync(path.join(dir, 'src'));
    fs.writeFileSync(path.join(dir, 'src', 'big.ts'), src);
    fs.writeFileSync(path.join(dir, 'package.json'), '{"name":"x","version":"1.0.0"}');
    const run = spawnSync(process.execPath, [path.join(ROOT, 'gen-context.js')], { cwd: dir, encoding: 'utf8', env: { ...process.env, HOME: home }, timeout: 120000 });
    assert.strictEqual(run.status, 0, run.stderr);
    const index = JSON.parse(fs.readFileSync(path.join(dir, '.context', 'sig-index.json'), 'utf8'));
    const all = (index.files['src/big.ts'] || []).concat((index.more || {})['src/big.ts'] || []);
    const count = (re) => all.filter((s) => re.test(s)).length;
    assert.deepStrictEqual([count(/interface I\d+/), count(/class LateClass/), count(/function lateFn/)], [40, 10, 10]);
    assert.strictEqual(all.length, 200, 'the cap is unchanged');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
    fs.rmSync(home, { recursive: true, force: true });
  }
});

console.log(`\ndeclarations-before-members: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
