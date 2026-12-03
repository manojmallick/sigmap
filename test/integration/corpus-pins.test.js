'use strict';

/**
 * Every repository in the benchmark corpus is pinned to a commit (#1132).
 *
 * Test discovery, grounding coverage and the source-root gate walk every checkout
 * under benchmarks/repos, so a figure they publish is reproducible only if each of
 * those checkouts is at a recorded commit. The pins live in three places:
 * scripts/run-benchmark.mjs (REPOS), benchmarks/xrepo-repos.json and
 * benchmarks/corpus-repos.json. This test fails when a repository the corpus
 * names is pinned in none of them.
 *
 * Run: node test/integration/corpus-pins.test.js
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '../..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const corpus = JSON.parse(read('benchmarks/corpus-repos.json'));
const xrepo = JSON.parse(read('benchmarks/xrepo-repos.json'));
const { LANGUAGES } = require(path.join(ROOT, 'src/extractors/dispatch'));

let passed = 0;
let failed = 0;
function test(name, fn) {
  try { fn(); console.log(`  PASS  ${name}`); passed++; }
  catch (err) { console.log(`  FAIL  ${name}: ${err.message}`); failed++; }
}

/** name -> commit for the REPOS entries of scripts/run-benchmark.mjs (same parse as xrepo-corpus.test.js). */
function runBenchmarkPins() {
  const pins = new Map();
  for (const block of read('scripts/run-benchmark.mjs').split(/\n {2}\{\n/).slice(1)) {
    const n = /name:\s*'([^']+)'/.exec(block);
    const c = /commit:\s*'([0-9a-f]{40})'/.exec(block);
    if (n && c) pins.set(n[1], c[1]);
  }
  return pins;
}

const bench = runBenchmarkPins();
const pinned = new Map(bench);
for (const r of xrepo.repos) pinned.set(r.name, r.commit);
for (const r of corpus.repos) pinned.set(r.name, r.commit);

test('the run-benchmark.mjs parse finds its pinned repositories', () => {
  assert.ok(bench.size >= 20, `expected the ~21 REPOS entries, parsed ${bench.size}`);
});

test('every corpus-repos.json entry has a name, a GitHub URL, a full commit and an extractor language', () => {
  assert.ok(Array.isArray(corpus.repos) && corpus.repos.length === 15, `expected 15 entries, found ${corpus.repos && corpus.repos.length}`);
  const seen = new Set();
  for (const r of corpus.repos) {
    assert.match(r.name, /^[a-z0-9][a-z0-9._-]*$/, `bad name ${r.name}`);
    assert.ok(!seen.has(r.name), `${r.name} is listed twice`);
    seen.add(r.name);
    assert.match(r.url, /^https:\/\/github\.com\/[^/\s]+\/[^/\s]+\.git$/, `${r.name}: url ${r.url}`);
    assert.match(r.commit, /^[0-9a-f]{40}$/, `${r.name}: commit must be a full 40-character SHA, not ${r.commit}`);
    assert.ok(LANGUAGES.includes(r.language), `${r.name}: ${r.language} is not an extractor key`);
  }
});

test('a corpus-repos.json repository is pinned nowhere else, so two pins cannot disagree', () => {
  for (const r of corpus.repos) {
    assert.ok(!bench.has(r.name), `${r.name} is also pinned in scripts/run-benchmark.mjs`);
    assert.ok(!xrepo.repos.some((x) => x.name === r.name), `${r.name} is also pinned in benchmarks/xrepo-repos.json`);
  }
});

test('every repository in the corpus (grounding-floors.json) is pinned', () => {
  const names = Object.keys(JSON.parse(read('benchmarks/grounding-floors.json')).repos);
  assert.ok(names.length >= 40, `expected the 43-repository corpus, found ${names.length}`);
  const missing = names.filter((n) => !pinned.has(n));
  assert.deepStrictEqual(missing, [], `pinned nowhere: ${missing.join(', ')}`);
});

test('every repository the test-discovery report and the source-root baseline name is pinned', () => {
  const td = JSON.parse(read('benchmarks/reports/test-discovery.json')).perRepo.map((r) => r.repo);
  const srb = JSON.parse(read('benchmarks/source-root-baseline.json'));
  const sr = (srb.repos || srb).map((r) => r.repo);
  const missing = [...new Set([...td, ...sr])].filter((n) => !pinned.has(n));
  assert.deepStrictEqual(missing, [], `pinned nowhere: ${missing.join(', ')}`);
});

test('npm run fetch:corpus fetches this manifest through fetch-xrepo-repos.mjs', () => {
  const s = JSON.parse(read('package.json')).scripts;
  assert.strictEqual(s['fetch:corpus'], 'node scripts/fetch-xrepo-repos.mjs --manifest benchmarks/corpus-repos.json');
});

test('--manifest --check reads the named manifest and reports every entry, without the network', () => {
  const r = spawnSync(process.execPath, ['scripts/fetch-xrepo-repos.mjs', '--check', '--manifest', 'benchmarks/corpus-repos.json'], { cwd: ROOT, encoding: 'utf8' });
  const m = /\[corpus-repos\] (\d+) at pin, (\d+) absent, (\d+) off-pin/.exec(r.stdout);
  assert.ok(m, `no summary line in:\n${r.stdout}${r.stderr}`);
  assert.strictEqual(Number(m[1]) + Number(m[2]) + Number(m[3]), 15, 'every entry is accounted for');
});

test('--manifest without a path is a usage error', () => {
  const r = spawnSync(process.execPath, ['scripts/fetch-xrepo-repos.mjs', '--check', '--manifest'], { cwd: ROOT, encoding: 'utf8' });
  assert.strictEqual(r.status, 2);
  assert.match(r.stderr, /--manifest needs a path/);
});

console.log(`\ncorpus-pins: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
