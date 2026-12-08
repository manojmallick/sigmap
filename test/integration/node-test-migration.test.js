'use strict';

/**
 * The move to node:test (#1114): what the runner counts, and what the record holds.
 * Run: node test/integration/node-test-migration.test.js
 */

const { test } = require('node:test');
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { nodeTestCases, recordedCases, runOne } = require('./all.js');

const DIR = __dirname;
const record = JSON.parse(fs.readFileSync(path.join(DIR, 'node-test-cases.json'), 'utf8'));

test('the runner reads the case count from both node:test reporters, and none from the home-grown one', () => {
  assert.strictEqual(nodeTestCases('ok 1 - a\n1..8\n# tests 8\n# pass 8\n'), 8, 'TAP (Node 18 and 20 off a terminal)');
  assert.strictEqual(nodeTestCases('✔ a (1ms)\nℹ tests 13\nℹ pass 13\n'), 13, 'spec (Node 22)');
  assert.strictEqual(nodeTestCases('  PASS  a\n\n8 passed, 0 failed\n'), null);
});

test('every recorded file exists and runs on node:test', () => {
  for (const rel of recordedCases().keys()) {
    const src = fs.readFileSync(path.join(DIR, rel), 'utf8');
    assert.match(src, /require\('node:test'\)/, `${rel} is recorded as converted`);
    // a statement that exits hides node:test's result; the text inside an assertion about source does not
    assert.ok(!/^\s*(?:if\s*\(.*\)\s*)?process\.exit\(/m.test(src), `${rel} still exits on its own, which hides node:test's result`);
  }
});

test('each batch records the cases it ran before, file by file', () => {
  for (const b of record.batches) {
    const sum = Object.values(b.files).reduce((a, n) => a + n, 0);
    assert.strictEqual(sum, b.casesBefore, `batch ${b.batch}`);
    // keys are relative to test/integration; a batch's files live under its directory
    // (a partial batch is a top-level directory converted file by file, so any top-level file may appear)
    const under = path.posix.relative('test/integration', b.directory) || '.';
    for (const key of Object.keys(b.files)) {
      const inBatch = under === '.' ? !key.includes('/') : key.startsWith(under + '/');
      assert.ok(inBatch, `${key} is not in ${b.directory}`);
    }
  }
});

test('a converted directory is converted whole, unless its batch is marked partial', () => {
  const recorded = recordedCases();
  for (const b of record.batches) {
    if (b.partial) continue;
    const dir = path.join(DIR, '..', '..', b.directory);
    for (const f of fs.readdirSync(dir).filter((n) => n.endsWith('.test.js'))) {
      const rel = path.relative(DIR, path.join(dir, f)).replace(/\\/g, '/');
      assert.ok(recorded.has(rel), `${rel} is in a converted directory but not recorded`);
    }
  }
});

test('a converted file that runs fewer cases than recorded fails the run, and one that matches passes', () => {
  const file = path.join(DIR, 'mcp', 'get-lines.test.js');
  const quiet = (fn) => {
    const out = process.stdout.write, err = process.stderr.write, log = console.log, error = console.error;
    process.stdout.write = process.stderr.write = () => true;
    console.log = console.error = () => {};
    try { return fn(); } finally { process.stdout.write = out; process.stderr.write = err; console.log = log; console.error = error; }
  };
  const tally = () => ({ files: 0, cases: 0, recorded: 0 });
  const n = recordedCases().get('mcp/get-lines.test.js');
  assert.strictEqual(quiet(() => runOne(file, new Map([['mcp/get-lines.test.js', n]]), tally())), true);
  assert.strictEqual(quiet(() => runOne(file, new Map([['mcp/get-lines.test.js', n + 1]]), tally())), false);
});
