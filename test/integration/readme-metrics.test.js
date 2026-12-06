'use strict';

/**
 * README + version.json metrics sync (scripts/sync-metrics.mjs).
 * Every public number reads from benchmarks/latest.json via markers (H1).
 * Run: node test/integration/readme-metrics.test.js
 */

const assert = require('assert');
const { test: nodeTest } = require('node:test');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '../..');
const SCRIPT = path.join(ROOT, 'scripts', 'sync-metrics.mjs');


nodeTest("readme-metrics", async (t) => {
  const test = (name, fn) => t.test(name, fn);
  const mod = await import('url').then((u) => import(u.pathToFileURL(SCRIPT).href));
  const { renderTokens, applyTokens, findDrift } = mod;

  const readme = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8');

  await test('committed README + version.json are in sync with latest.json', () => {
    assert.deepStrictEqual(findDrift(ROOT), []);
  });

  await test('CLI --check passes (exit 0) on the committed repo', () => {
    const out = execFileSync(process.execPath, [SCRIPT, '--check'], { cwd: ROOT, encoding: 'utf8' });
    assert.ok(/in sync/.test(out), out);
  });

  await test('README declares every marker key that renderTokens produces', () => {
    for (const key of Object.keys(renderTokens(ROOT))) {
      assert.ok(readme.includes(`<!--SM:${key}-->`), `missing open marker for ${key}`);
      assert.ok(readme.includes(`<!--/SM:${key}-->`), `missing close marker for ${key}`);
    }
  });

  await test('renderTokens derives values from latest.json, not hand-typed', () => {
    const latest = require(path.join(ROOT, 'benchmarks/latest.json'));
    const t = renderTokens(ROOT);
    assert.strictEqual(t.hitWhole, `${Math.round(latest.metrics.hit_at_5 * 100)}%`);
    assert.ok(t.benchmarkBlock.includes(latest.benchmark_id), 'benchmark block carries the id');
    assert.ok(t.whyMetrics.includes(`${(latest.metrics.hit_at_5 * 100).toFixed(1)}%`), 'bullets carry hit@5');
  });

  await test('applyTokens replaces marker content and is idempotent', () => {
    const sample = 'x <!--SM:hitWhole-->OLD<!--/SM:hitWhole--> y';
    const once = applyTokens(sample, { hitWhole: '81%' });
    assert.strictEqual(once, 'x <!--SM:hitWhole-->81%<!--/SM:hitWhole--> y');
    assert.strictEqual(applyTokens(once, { hitWhole: '81%' }), once);
  });

  await test('applyTokens throws when a declared marker is absent', () => {
    assert.throws(() => applyTokens('no markers here', { hitWhole: '81%' }), /marker missing/);
  });

  await test('the stale v7.0 benchmark id never reappears in README', () => {
    // benchmark_id is derived from the package version now, so a hard-coded
    // legacy id would be a real regression. (Specific metric *values* recur
    // legitimately across runs, so they are validated by the drift gate, not
    // by a forbidden-literal list.)
    assert.ok(!readme.includes('sigmap-v7.0-main'), 'stale benchmark id sigmap-v7.0-main present');
  });
});
