#!/usr/bin/env node
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn, spawnSync } = require('child_process');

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

function parseNodeTestSummary(output) {
  const counts = { tests: 0, pass: 0, fail: 0, skipped: 0 };
  for (const [, key, n] of output.matchAll(/^(?:ℹ|#)\s+(tests|pass|fail|skipped)\s+(\d+)\s*$/gm)) {
    counts[key] += Number(n);
  }
  return counts;
}

function chunkFiles(files, size = 15) {
  const chunks = [];
  for (let i = 0; i < files.length; i += size) chunks.push(files.slice(i, i + size));
  return chunks;
}

function runNodeTestChunk(files) {
  const rels = files.map((f) => path.relative(ROOT, f));
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  return new Promise((resolve) => {
    const child = spawn(process.execPath, ['--test', ...rels], { cwd: ROOT, env });
    let out = '';
    child.stdout.on('data', (chunk) => {
      const text = chunk.toString('utf8');
      out += text;
      process.stdout.write(chunk);
    });
    child.stderr.on('data', (chunk) => {
      process.stderr.write(chunk);
    });
    child.on('error', (err) => {
      console.error(`[integration] spawn error: ${err.message}`);
      resolve({ ok: false, counts: { tests: 0, pass: 0, fail: 1, skipped: 0 } });
    });
    child.on('close', (code) => {
      const counts = parseNodeTestSummary(out);
      resolve({ ok: code === 0 && counts.fail === 0, counts });
    });
  });
}

async function main() {
  const tests = listTests(INTEGRATION_DIR);
  if (tests.length === 0) {
    console.log('[integration] no integration tests found');
    return;
  }

  buildRepoIndex();

  let passed = 0;
  let failed = 0;
  const totalCases = { tests: 0, pass: 0, fail: 0, skipped: 0 };
  const addCases = (c) => {
    totalCases.tests += c.tests;
    totalCases.pass += c.pass;
    totalCases.fail += c.fail;
    totalCases.skipped += c.skipped;
  };

  for (const chunk of chunkFiles(tests)) {
    console.log(`[integration] running node --test (${chunk.length} files)`);
    const r = await runNodeTestChunk(chunk);
    addCases(r.counts);
    if (r.ok) passed += chunk.length;
    else failed += chunk.length;
  }

  console.log('');
  console.log(`[integration] results: ${passed} passed, ${failed} failed`);
  console.log(`[integration] cases: ${totalCases.tests} total (${totalCases.pass} passed, ${totalCases.fail} failed, ${totalCases.skipped} skipped)`);
  if (failed > 0 || totalCases.fail > 0) process.exitCode = 1;
}

if (require.main === module) main();

module.exports = { parseNodeTestSummary, chunkFiles, runNodeTestChunk };
