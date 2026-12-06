'use strict';

/**
 * The written context fits the budget it was given.
 *
 * The budget prices each file's entry, but what gets written also carries sections it does
 * not price (the dependency map, the commands block) and a line anchor on every signature.
 * A budget that fits every entry could still write a file over its own ceiling: 8,192
 * tokens at 8,000 on SigMap's own repository, and a 4,540-token file at a 4,000 limit on the
 * project below. `--report` exits 1 for such a file, and the file is written anyway.
 *
 * Run: node test/integration/budget-fit.test.js
 */

const { test } = require('node:test');
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '../..');
const GEN = path.join(ROOT, 'gen-context.js');

// A small project with cross-file imports and declared dependencies, so the dependency
// map and the declared-dependency section are both present.
function project() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sigmap-budget-fit-'));
  const MODS = 8;
  const FILES = 10;
  for (let i = 0; i < MODS; i++) {
    for (let j = 0; j < FILES; j++) {
      const d = path.join(dir, 'src', `mod${i}`);
      fs.mkdirSync(d, { recursive: true });
      const imports = [0, 1, 2]
        .map((k) => `const f${k} = require("../mod${(i + k + 1) % MODS}/file${(j + k) % FILES}");`)
        .join('\n');
      const fns = [0, 1, 2, 3, 4]
        .map((k) => `function handle${i}_${j}_${k}(input, opts) { return f0.handle${(i + 1) % MODS}_${(j + 1) % FILES}_${k}(input, opts) || input; }`)
        .join('\n');
      fs.writeFileSync(path.join(d, `file${j}.js`), `"use strict";\n${imports}\n${fns}\nmodule.exports = { handle${i}_${j}_0 };\n`);
    }
  }
  const deps = {};
  for (let k = 0; k < 40; k++) deps[`pkg-${k}`] = `^1.${k}.0`;
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: 'budget-fit-fixture', version: '1.0.0', dependencies: deps }, null, 2));
  return dir;
}

function run(dir, args, maxTokens) {
  // autoMaxTokens off: the budget named here is the one in force, not the auto-sized one
  fs.writeFileSync(path.join(dir, 'gen-context.config.json'), JSON.stringify({ maxTokens, strategy: 'full', autoMaxTokens: false }));
  return spawnSync(process.execPath, [GEN, ...args], {
    cwd: dir,
    encoding: 'utf8',
    timeout: 120000,
    env: { ...process.env, HOME: dir, USERPROFILE: dir },
  });
}

const BUDGETS = [4000, 6000];

test('the report on a project fits the budget it was given', () => {
  const dir = project();
  try {
    for (const budget of BUDGETS) {
      const r = run(dir, ['--report', '--json'], budget);
      const j = JSON.parse(r.stdout);
      assert.strictEqual(j.budgetLimit, budget, `the budget in force is ${budget}`);
      assert.ok(j.finalTokens <= budget, `at ${budget}: the rendered output is ${j.finalTokens} tokens, over its ceiling`);
      assert.strictEqual(j.overBudget, false, `at ${budget}: overBudget is set`);
      assert.strictEqual(r.status, 0, `at ${budget}: --report exits ${r.status}`);
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('the written file names the budget it was held to, when it omits files', () => {
  const dir = project();
  try {
    const budget = 4000;
    const r = run(dir, [], budget);
    assert.strictEqual(r.status, 0, r.stderr);
    const written = fs.readFileSync(path.join(dir, '.github', 'copilot-instructions.md'), 'utf8');
    const said = written.match(/omitted[^\n]*? to stay under the (\d+)-token budget/);
    assert.ok(said, 'the file does not say it omitted files');
    assert.strictEqual(Number(said[1]), budget, `the file says ${said[1]} tokens, not the ${budget} it was given`);
    const tokens = Math.ceil(written.length / 4);
    assert.ok(tokens <= budget + 200, `the file is ~${tokens} tokens against ${budget}`);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('the fit is a budget, not a fixed trim: a project that fits its budget keeps every file the budget admits', () => {
  const dir = project();
  try {
    const big = run(dir, ['--report', '--json'], 200000);
    const j = JSON.parse(big.stdout);
    assert.strictEqual(j.droppedCount, 0, 'a budget no project reaches drops nothing');
    assert.ok(j.finalTokens <= 200000);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
