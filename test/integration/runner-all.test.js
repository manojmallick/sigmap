'use strict';

const { test } = require('node:test');
const assert = require('node:assert');
const {
  isNodeTestFile,
  parseNodeTestSummary,
  parseLegacyCounts,
  chunkFiles,
} = require('./all');

test('isNodeTestFile detects require and import of node:test only', () => {
  assert.strictEqual(isNodeTestFile("const { test } = require('node:test');\n"), true);
  assert.strictEqual(isNodeTestFile('import { test } from "node:test";\n'), true);
  assert.strictEqual(isNodeTestFile('function test(name, fn) {}\n'), false);
  assert.strictEqual(isNodeTestFile("// const t = require('node:test');\nconst text = \"import { test } from 'node:test'\";\n"), false);
});

test('parseNodeTestSummary sums TAP (#) and spec (ℹ) summaries across chunks', () => {
  const tap = '# tests 12\n# pass 10\n# fail 1\n# skipped 1\n';
  const spec = 'ℹ tests 5\nℹ pass 4\nℹ fail 0\nℹ skipped 1\n';
  assert.deepStrictEqual(parseNodeTestSummary(tap + spec), {
    tests: 17,
    pass: 14,
    fail: 1,
    skipped: 2,
  });
});

test('parseLegacyCounts tallies PASS/FAIL/SKIP lines and falls back to 1 case on bare files', () => {
  const std = '  PASS  one\n  PASS  two\n  SKIP  three: missing tool\n  FAIL  four\n';
  assert.deepStrictEqual(parseLegacyCounts(std, 1), {
    tests: 4,
    pass: 2,
    fail: 1,
    skipped: 1,
  });
  assert.deepStrictEqual(parseLegacyCounts('bare ok\n', 0), {
    tests: 1,
    pass: 1,
    fail: 0,
    skipped: 0,
  });
});

test('chunkFiles splits arrays into bounded chunks without dropping elements', () => {
  assert.deepStrictEqual(chunkFiles(['a', 'b', 'c', 'd', 'e'], 2), [['a', 'b'], ['c', 'd'], ['e']]);
  assert.deepStrictEqual(chunkFiles([], 40), []);
});
