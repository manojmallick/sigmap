#!/usr/bin/env node
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '../..');
const INTEGRATION_DIR = path.join(ROOT, 'test', 'integration');

/**
 * Several tests read this repository's own index and context files (`--query`, the ranker
 * guards). Build them before the tests run, through the two adapters whose files are ignored
 * (`copilot` and `claude`; `codex` would rewrite the tracked AGENTS.md), and write nothing
 * under the caller's home. They used to be a side effect of one test (#1102).
 */
function buildRepoIndex() {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'sigmap-it-home-'));
  for (const adapter of ['copilot', 'claude']) {
    const res = spawnSync(process.execPath, [path.join(ROOT, 'gen-context.js'), '--adapter', adapter], {
      cwd: ROOT,
      encoding: 'utf8',
      env: { ...process.env, HOME: home, USERPROFILE: home },
    });
    if (res.status !== 0) {
      console.error(`[integration] could not build the repository index for ${adapter} (exit ${res.status})\n${res.stderr || res.error}`);
      process.exit(1);
    }
  }
  fs.rmSync(home, { recursive: true, force: true });
}

function listTests(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...listTests(full));
    } else if (entry.name.endsWith('.test.js')) {
      results.push(full);
    }
  }
  return results.sort();
}

/**
 * Files moved to node:test, and the cases each ran before it moved (#1114). A converted file
 * that runs fewer cases than it did is a failure: a conversion must not lose tests silently.
 */
function recordedCases() {
  const file = path.join(INTEGRATION_DIR, 'node-test-cases.json');
  const out = new Map();
  if (!fs.existsSync(file)) return out;
  for (const batch of JSON.parse(fs.readFileSync(file, 'utf8')).batches || []) {
    for (const [rel, n] of Object.entries(batch.files || {})) out.set(rel, n);
  }
  return out;
}

/**
 * The case count a node:test file printed, or null for a file on the home-grown runner.
 * node:test's TAP reporter (the default through Node 20 when not on a terminal) prints
 * `# tests N`; its spec reporter (the default since Node 22) prints `ℹ tests N`.
 */
function nodeTestCases(output) {
  const m = String(output).match(/^(?:# |\u2139 )tests (\d+)$/m);
  return m ? Number(m[1]) : null;
}

function runOne(filePath, recorded, tally) {
  const rel = path.relative(ROOT, filePath);
  console.log(`[integration] running ${rel}`);
  const res = spawnSync('node', [filePath], {
    cwd: ROOT,
    encoding: 'utf8',
  });

  if (res.stdout) process.stdout.write(res.stdout);
  if (res.stderr) process.stderr.write(res.stderr);

  if (res.status !== 0) {
    console.error(`[integration] FAIL ${rel} (exit ${res.status})`);
    return false;
  }
  const key = path.relative(INTEGRATION_DIR, filePath).replace(/\\/g, '/');
  const cases = nodeTestCases(res.stdout);
  if (cases !== null) { tally.files++; tally.cases += cases; }
  if (recorded.has(key)) {
    tally.recorded += recorded.get(key);
    if (cases === null || cases < recorded.get(key)) {
      console.error(`[integration] FAIL ${rel}: ran ${cases === null ? 'no node:test' : cases} case(s), ${recorded.get(key)} before it moved to node:test`);
      return false;
    }
  }
  console.log(`[integration] PASS ${rel}`);
  return true;
}

function main() {
  const tests = listTests(INTEGRATION_DIR);
  if (tests.length === 0) {
    console.log('[integration] no integration tests found');
    process.exit(0);
  }

  buildRepoIndex();

  const recorded = recordedCases();
  const tally = { files: 0, cases: 0, recorded: 0 };
  let passed = 0;
  let failed = 0;
  for (const file of tests) {
    if (runOne(file, recorded, tally)) passed++;
    else failed++;
  }

  console.log('');
  console.log(`[integration] results: ${passed} passed, ${failed} failed`);
  if (tally.files) console.log(`[integration] node:test: ${tally.cases} case(s) in ${tally.files} file(s); the converted files ran ${tally.recorded} before they moved`);
  if (failed > 0) process.exit(1);
}

if (require.main === module) main();

module.exports = { nodeTestCases, recordedCases, runOne };
