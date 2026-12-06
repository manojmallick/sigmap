'use strict';

const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const {
  parseNodeTestSummary,
  chunkFiles,
  runNodeTestChunk,
} = require('./all');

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

test('chunkFiles splits arrays into bounded chunks without dropping elements', () => {
  assert.deepStrictEqual(chunkFiles(['a', 'b', 'c', 'd', 'e'], 2), [['a', 'b'], ['c', 'd'], ['e']]);
  assert.deepStrictEqual(chunkFiles([], 40), []);
});

test('runNodeTestChunk reports ok: false when a test case fails', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sigmap-runner-fail-'));
  const file = path.join(dir, 'fail.test.js');
  fs.writeFileSync(file, "const { test } = require('node:test'); const assert = require('node:assert'); test('boom', () => assert.strictEqual(1, 2));\n");
  try {
    const r = await runNodeTestChunk([file]);
    assert.strictEqual(r.ok, false);
    assert.strictEqual(r.counts.fail, 1);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
