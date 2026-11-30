'use strict';

/**
 * #1117 — the own-repository retrieval gate ranked the live checkout, so editing source
 * text could fail it without any change to ranking code. `--gate` and `--save` now
 * search a frozen snapshot with the current checkout's code and tasks.
 *
 * Hermetic: a throwaway copy of the tooling with a three-file corpus, pinned to its own
 * first commit.
 *
 * Run: node test/integration/retrieval-gate-corpus.test.js
 */

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '../..');

let passed = 0;
let failed = 0;
function test(name, fn) {
  try { fn(); console.log(`  PASS  ${name}`); passed++; }
  catch (err) { console.log(`  FAIL  ${name}\n        ${err.message}`); failed++; }
}

const base = fs.mkdtempSync(path.join(os.tmpdir(), 'sigmap-gate-corpus-'));
const repo = path.join(base, 'repo');
const home = path.join(base, 'home');
fs.mkdirSync(repo);
fs.mkdirSync(home);

const write = (rel, text) => {
  fs.mkdirSync(path.dirname(path.join(repo, rel)), { recursive: true });
  fs.writeFileSync(path.join(repo, rel), text);
};
const git = (...args) => execFileSync('git', ['-c', 'commit.gpgsign=false', '-c', 'user.name=t', '-c', 'user.email=t@example.invalid', ...args], { cwd: repo, encoding: 'utf8' }).trim();

for (const dir of ['scripts', 'src', 'packages']) fs.cpSync(path.join(ROOT, dir), path.join(repo, dir), { recursive: true });
for (const file of ['gen-context.js', 'package.json']) fs.copyFileSync(path.join(ROOT, file), path.join(repo, file));
write('gen-context.config.json', JSON.stringify({ srcDirs: ['lib'] }));
write('lib/ledger.js', 'function computeInvoiceTotals(lines) { return lines; }\nmodule.exports = { computeInvoiceTotals };\n');
write('lib/keeper.js', 'function refreshLoginSession(user) { return user; }\nmodule.exports = { refreshLoginSession };\n');
write('lib/other.js', 'function paintCanvas(shape) { return shape; }\nmodule.exports = { paintCanvas };\n');
const task = (id, query, file) => JSON.stringify({ id, query, expected_files: [file], repo: '.' }) + '\n';
write('benchmarks/tasks/retrieval-hard.jsonl', task('h1', 'compute invoice totals', 'lib/ledger.js') + task('h2', 'refresh login session', 'lib/keeper.js'));
write('benchmarks/tasks/retrieval-mined.jsonl', task('m1', 'compute invoice totals', 'lib/ledger.js'));
write('benchmarks/tasks/retrieval.jsonl', task('e1', 'refresh login session', 'lib/keeper.js'));
write('.gitignore', '.context/\n.github/\n');

git('init', '-q');
git('add', '-A');
git('commit', '-qm', 'pinned');
const pinned = git('rev-parse', 'HEAD');
const pin = (commit) => write('benchmarks/retrieval-corpus.json', JSON.stringify({ release: 'v0.0.1', commit }));
pin(pinned);

const gate = (...flags) => {
  const env = { ...process.env, HOME: home };
  delete env.SIGMAP_RETRIEVAL_DATA;
  const r = spawnSync(process.execPath, [path.join(repo, 'scripts', 'run-retrieval-gate.mjs'), ...flags], { cwd: repo, encoding: 'utf8', env, maxBuffer: 1 << 26 });
  const hits = (r.stdout.match(/(\d+)\/2 tasks pass/) || [])[1];
  return { status: r.status, out: r.stdout + r.stderr, hits: hits === undefined ? null : Number(hits) };
};
const corpusDirs = () => fs.readdirSync(os.tmpdir()).filter((n) => n.startsWith('sigmap-corpus-')).sort();

try {
  const before = corpusDirs();
  test('the gate says it searches the frozen snapshot, and passes on it', () => {
    const r = gate('--gate');
    assert.strictEqual(r.status, 0, r.out);
    assert.strictEqual(r.hits, 2, r.out);
    assert.ok(r.out.includes(`the frozen snapshot of this repository at v0.0.1 (${pinned.slice(0, 7)})`), r.out);
    assert.deepStrictEqual(corpusDirs(), before, 'the snapshot is removed afterwards');
  });

  test('changing source text moves a report, not the gate', () => {
    fs.rmSync(path.join(repo, 'lib', 'ledger.js'));
    const frozen = gate('--gate');
    assert.strictEqual(frozen.status, 0, frozen.out);
    assert.strictEqual(frozen.hits, 2, 'the gate still finds the file the checkout no longer has');
    const live = gate();
    assert.strictEqual(live.hits, 1, live.out);
    assert.ok(/searching: this checkout as it is now/.test(live.out), live.out);
    git('checkout', '-q', '--', 'lib/ledger.js');
  });

  test("the code that ranks is the checkout's, so changing it moves the gate", () => {
    const runner = path.join(repo, 'src', 'eval', 'runner.js');
    const original = fs.readFileSync(runner, 'utf8');
    fs.appendFileSync(runner, '\nmodule.exports.run = () => ({ metrics: { hitAt5: 0, mrr: 0, precisionAt5: 0, tasks: 2 } });\n');
    const r = gate('--gate');
    fs.writeFileSync(runner, original);
    assert.strictEqual(r.status, 1, r.out);
    assert.strictEqual(r.hits, 0, r.out);
  });

  test('a clone without the pinned commit is told how to fetch it', () => {
    const absent = '1234567890123456789012345678901234567890';
    pin(absent);
    const r = gate('--gate');
    pin(pinned);
    assert.strictEqual(r.status, 1, r.out);
    assert.ok(r.out.includes(`git fetch --no-tags --depth=1 origin ${absent}`), r.out);
  });
} finally {
  fs.rmSync(base, { recursive: true, force: true });
}

console.log(`\nretrieval-gate-corpus: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
