'use strict';

/**
 * Honest grep-agent baseline (v8.19 A1/A2, #495).
 * The published lift must come from the measured grep-agent comparison
 * (benchmarks/reports/honest-baseline.json), and the random baseline /
 * unsourced "10% without" claims must stay off every human surface.
 * Run: node test/integration/honest-baseline.test.js
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '../..');

let pass = 0, fail = 0;
function test(name, fn) {
  try { fn(); console.log(`  PASS  ${name}`); pass++; }
  catch (e) { console.log(`  FAIL  ${name}\n        ${e.message}`); fail++; }
}

(async () => {
  const report = JSON.parse(fs.readFileSync(path.join(ROOT, 'benchmarks/reports/honest-baseline.json'), 'utf8'));
  const latest = JSON.parse(fs.readFileSync(path.join(ROOT, 'benchmarks/latest.json'), 'utf8'));
  const version = JSON.parse(fs.readFileSync(path.join(ROOT, 'version.json'), 'utf8'));
  const readme = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8');
  const llms = fs.readFileSync(path.join(ROOT, 'llms.txt'), 'utf8');
  const llmsFull = fs.readFileSync(path.join(ROOT, 'llms-full.txt'), 'utf8');

  test('honest-baseline report has both sides, lift, and per-repo rows', () => {
    const s = report.summary;
    assert.ok(s.tasks >= 100, `tasks=${s.tasks}`);
    assert.ok(s.repos >= 15, `repos=${s.repos}`);
    assert.ok(s.sigmap.hitAt5 > 0 && s.sigmap.hitAt5 <= 1, `sigmap hitAt5=${s.sigmap.hitAt5}`);
    assert.ok(s.grepBaseline.hitAt5 > 0 && s.grepBaseline.hitAt5 < s.sigmap.hitAt5,
      `grep baseline ${s.grepBaseline.hitAt5} must sit below sigmap ${s.sigmap.hitAt5}`);
    assert.ok(s.lift > 1 && s.lift < 5, `lift=${s.lift} must be honest (1–5×), not random-baseline scale`);
    assert.ok(Array.isArray(report.repos) && report.repos.length === s.repos);
  });

  test('latest.json grep metrics derive from the report, not hand-typed', () => {
    const round = (n, d) => Math.round(Number(n) * 10 ** d) / 10 ** d;
    assert.strictEqual(latest.metrics.grep_baseline_hit_at_5, round(report.summary.grepBaseline.hitAt5, 3));
    assert.strictEqual(latest.metrics.grep_lift, round(report.summary.lift, 2));
  });

  test('version.json mirrors the grep metrics (single source of truth)', () => {
    assert.strictEqual(version.metrics.grep_baseline_hit_at_5, latest.metrics.grep_baseline_hit_at_5);
    assert.strictEqual(version.metrics.grep_lift, latest.metrics.grep_lift);
  });

  test('README quotes the grep baseline and labels task success as proxy', () => {
    assert.ok(/grep baseline|grep-agent baseline/.test(readme), 'README missing grep-baseline clause');
    assert.ok(/task-success proxy|proxy — modeled/.test(readme), 'README missing proxy label');
  });

  test('random-baseline lift retired from all human surfaces', () => {
    for (const [name, src] of [['README.md', readme], ['llms.txt', llms], ['llms-full.txt', llmsFull]]) {
      assert.ok(!/6\.4×|6\.4x/.test(src), `${name} still shows the 6.4× random-baseline lift`);
      assert.ok(!/13\.6%/.test(src), `${name} still shows the 13.6% random baseline`);
      assert.ok(!/vs 10% without|baseline 10%|up from 10%/.test(src), `${name} still shows the unsourced 10% claim`);
    }
  });

  test('llms surfaces quote the measured grep lift', () => {
    const liftStr = `${Number(latest.metrics.grep_lift).toFixed(2)}× lift`;
    assert.ok(llms.includes(liftStr) || llmsFull.includes(liftStr), `llms files missing "${liftStr}"`);
  });

  const { grepRank, NOT_COUNTED } = await import(require('url').pathToFileURL(path.join(ROOT, 'scripts/lib/grep-baseline.mjs')).href);
  const os = require('os');
  const fixture = (files) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'grepscan-'));
    for (const [rel, text] of Object.entries(files)) {
      fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
      fs.writeFileSync(path.join(dir, rel), text);
    }
    return dir;
  };

  test('the published grep scan leaves out every file SigMap writes (#1103)', () => {
    const crowd = 'invoice billing refund ledger '.repeat(50);
    const dir = fixture({
      'src/billing.js': 'function invoice() {}\n',
      '.context/sig-index.json': crowd,
      '.context/extract-cache.json': crowd,
      '.github/copilot-instructions.md': crowd,
      'CLAUDE.md': crowd,
      'AGENTS.md': crowd,
    });
    try {
      const { ranked, rarityRanked, filesScanned } = grepRank(dir, [{ id: 't1', query: 'invoice billing refund ledger' }]);
      assert.deepStrictEqual(ranked.get('t1'), ['src/billing.js'], `SigMap's files took places: ${ranked.get('t1')}`);
      assert.deepStrictEqual(rarityRanked.get('t1'), ['src/billing.js'], 'the rarity baseline scans the same files');
      assert.strictEqual(filesScanned, 1, 'SigMap\'s files are not part of the repository size that picks the bucket either');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  test('the honest benchmark publishes that scan: its main call does not count SigMap files (#1103)', () => {
    const src = fs.readFileSync(path.join(ROOT, 'scripts/run-honest-benchmark.mjs'), 'utf8');
    const main = src.match(/const \{ ranked: grepRanked[^\n]*/);
    assert.ok(main, 'the published scan call was not found');
    assert.ok(!/countSigmapFiles|skipFile/.test(main[0]), `the published scan changed its options: ${main[0]}`);
    assert.ok(/files SigMap itself writes/.test(report.methodology.baseline), 'the saved report does not say SigMap\'s files are left out');
  });

  test('the rarity baseline ranks a file holding the rare term, or naming it in its path, above one full of common words', () => {
    const dir = fixture({
      'src/common.js': 'handler request handler request handler request\n'.repeat(20),
      'src/other.js': 'handler request\n',
      'src/more.js': 'handler request\n',
      'src/webhook.js': 'function retryDelivery() { handler() }\n',
    });
    try {
      const { ranked, rarityRanked } = grepRank(dir, [{ id: 't1', query: 'webhook handler request' }]);
      assert.strictEqual(ranked.get('t1')[0], 'src/common.js', 'the single-shot scan counts occurrences');
      assert.strictEqual(rarityRanked.get('t1')[0], 'src/webhook.js', `rarity: ${rarityRanked.get('t1')}`);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  test('the scan from before #1103 still counts SigMap files except the extraction cache (#971)', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'grepscan-'));
    try {
      fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
      fs.mkdirSync(path.join(dir, '.context'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'src', 'billing.js'), 'function invoice() {}\n');
      const crowd = 'invoice billing refund ledger '.repeat(50);
      fs.writeFileSync(path.join(dir, '.context', 'extract-cache.json'), crowd);
      fs.writeFileSync(path.join(dir, '.context', 'sig-index.json'), crowd);
      const tasks = [{ id: 't1', query: 'invoice billing refund ledger' }];
      const { ranked, filesScanned } = grepRank(dir, tasks, { countSigmapFiles: true });
      assert.deepStrictEqual([...NOT_COUNTED], ['.context/extract-cache.json']);
      assert.ok(!ranked.get('t1').includes('.context/extract-cache.json'), `the cache took a top-5 place: ${ranked.get('t1')}`);
      assert.ok(ranked.get('t1').includes('.context/sig-index.json'), 'the index is still counted, as in every earlier release');
      assert.strictEqual(filesScanned, 2, 'the cache is not part of the repository size that picks the bucket either');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  test('benchmark script is zero-dep — no child processes, no shell', () => {
    const src = fs.readFileSync(path.join(ROOT, 'scripts/run-honest-benchmark.mjs'), 'utf8');
    assert.ok(!/child_process|execSync|execFileSync|spawnSync|shell:\s*true/.test(src),
      'honest benchmark must not spawn processes');
  });

  console.log(`\n  honest-baseline: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
