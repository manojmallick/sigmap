'use strict';

/**
 * Honest grep-agent baseline (v8.19 A1/A2, #495).
 * The published lift must come from the measured grep-agent comparison
 * (benchmarks/reports/honest-baseline.json), and the random baseline /
 * unsourced "10% without" claims must stay off every human surface.
 * Run: node test/integration/honest-baseline.test.js
 */

const assert = require('assert');
const { test: nodeTest } = require('node:test');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '../..');


nodeTest("honest-baseline", async (t) => {
  const test = (name, fn) => t.test(name, fn);
  const report = JSON.parse(fs.readFileSync(path.join(ROOT, 'benchmarks/reports/honest-baseline.json'), 'utf8'));
  const latest = JSON.parse(fs.readFileSync(path.join(ROOT, 'benchmarks/latest.json'), 'utf8'));
  const version = JSON.parse(fs.readFileSync(path.join(ROOT, 'version.json'), 'utf8'));
  const readme = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8');
  const llms = fs.readFileSync(path.join(ROOT, 'llms.txt'), 'utf8');
  const llmsFull = fs.readFileSync(path.join(ROOT, 'llms-full.txt'), 'utf8');

  await test('honest-baseline report has both sides, lift, and per-repo rows', () => {
    const s = report.summary;
    assert.ok(s.tasks >= 100, `tasks=${s.tasks}`);
    assert.ok(s.repos >= 15, `repos=${s.repos}`);
    assert.ok(s.sigmap.hitAt5 > 0 && s.sigmap.hitAt5 <= 1, `sigmap hitAt5=${s.sigmap.hitAt5}`);
    assert.ok(s.grepBaseline.hitAt5 > 0 && s.grepBaseline.hitAt5 < s.sigmap.hitAt5,
      `grep baseline ${s.grepBaseline.hitAt5} must sit below sigmap ${s.sigmap.hitAt5}`);
    assert.ok(s.lift > 1 && s.lift < 5, `lift=${s.lift} must be honest (1–5×), not random-baseline scale`);
    assert.ok(Array.isArray(report.repos) && report.repos.length === s.repos);
  });

  await test('latest.json grep metrics derive from the report, not hand-typed', () => {
    const round = (n, d) => Math.round(Number(n) * 10 ** d) / 10 ** d;
    assert.strictEqual(latest.metrics.grep_baseline_hit_at_5, round(report.summary.grepBaseline.hitAt5, 3));
    assert.strictEqual(latest.metrics.grep_lift, round(report.summary.lift, 2));
  });

  await test('version.json mirrors the grep metrics (single source of truth)', () => {
    assert.strictEqual(version.metrics.grep_baseline_hit_at_5, latest.metrics.grep_baseline_hit_at_5);
    assert.strictEqual(version.metrics.grep_lift, latest.metrics.grep_lift);
  });

  await test('README quotes the grep baseline and labels task success as proxy', () => {
    assert.ok(/grep baseline|grep-agent baseline/.test(readme), 'README missing grep-baseline clause');
    assert.ok(/task-success proxy|proxy — modeled/.test(readme), 'README missing proxy label');
  });

  await test('random-baseline lift retired from all human surfaces', () => {
    for (const [name, src] of [['README.md', readme], ['llms.txt', llms], ['llms-full.txt', llmsFull]]) {
      assert.ok(!/6\.4×|6\.4x/.test(src), `${name} still shows the 6.4× random-baseline lift`);
      assert.ok(!/13\.6%/.test(src), `${name} still shows the 13.6% random baseline`);
      assert.ok(!/vs 10% without|baseline 10%|up from 10%/.test(src), `${name} still shows the unsourced 10% claim`);
    }
  });

  await test('llms surfaces quote the measured grep lift', () => {
    const liftStr = `${Number(latest.metrics.grep_lift).toFixed(2)}× lift`;
    assert.ok(llms.includes(liftStr) || llmsFull.includes(liftStr), `llms files missing "${liftStr}"`);
  });

  const { grepRank, NOT_COUNTED } = await import(require('url').pathToFileURL(path.join(ROOT, 'scripts/lib/grep-baseline.mjs')).href);
  await test('the published grep scan does not count the extraction cache, and counts every other SigMap file as before (#971)', () => {
    const os = require('os');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'grepscan-'));
    try {
      fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
      fs.mkdirSync(path.join(dir, '.context'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'src', 'billing.js'), 'function invoice() {}\n');
      const crowd = 'invoice billing refund ledger '.repeat(50);
      fs.writeFileSync(path.join(dir, '.context', 'extract-cache.json'), crowd);
      fs.writeFileSync(path.join(dir, '.context', 'sig-index.json'), crowd);
      const tasks = [{ id: 't1', query: 'invoice billing refund ledger' }];
      const { ranked, filesScanned } = grepRank(dir, tasks);
      assert.deepStrictEqual([...NOT_COUNTED], ['.context/extract-cache.json']);
      assert.ok(!ranked.get('t1').includes('.context/extract-cache.json'), `the cache took a top-5 place: ${ranked.get('t1')}`);
      assert.ok(ranked.get('t1').includes('.context/sig-index.json'), 'the index is still counted, as in every earlier release');
      assert.strictEqual(filesScanned, 2, 'the cache is not part of the repository size that picks the bucket either');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  await test('benchmark script is zero-dep — no child processes, no shell', () => {
    const src = fs.readFileSync(path.join(ROOT, 'scripts/run-honest-benchmark.mjs'), 'utf8');
    assert.ok(!/child_process|execSync|execFileSync|spawnSync|shell:\s*true/.test(src),
      'honest benchmark must not spawn processes');
  });
});
