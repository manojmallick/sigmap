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

function runOne(filePath) {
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

  let passed = 0;
  let failed = 0;
  for (const file of tests) {
    if (runOne(file)) passed++;
    else failed++;
  }

  console.log('');
  console.log(`[integration] results: ${passed} passed, ${failed} failed`);
  if (failed > 0) process.exit(1);
}

main();
