'use strict';

// Disk-backed notify tests. The original tests in mcp/server.test.js and
// overlay-entrypoints.test.js (W0-T6) are kept unchanged as comparative evidence; they
// notify files that are NOT on disk (content-only, unverified entries). These tests
// cover the documented flow: the file is written to disk, then notified.

const { test } = require('node:test');
const fs = require('fs');
const path = require('path');
const os = require('os');
const assert = require('assert');
const { execSync, spawn, spawnSync } = require('child_process');

const GEN_CONTEXT = path.resolve(__dirname, '../../../gen-context.js');

function project() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'notify-disk-'));
  fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'src', 'base.js'), 'function baseOne() { return 1; }\nmodule.exports = { baseOne };\n');
  fs.writeFileSync(path.join(dir, 'gen-context.config.json'), JSON.stringify({ srcDirs: ['src'], outputs: ['copilot'], maxTokens: 6000 }));
  fs.writeFileSync(path.join(dir, '.gitignore'), '.context/\n');
  spawnSync(process.execPath, [GEN_CONTEXT], { cwd: dir, encoding: 'utf8' });
  return dir;
}

function oneShot(cwd, messages) {
  const input = messages.map((m) => JSON.stringify(m)).join('\n') + '\n';
  const stdout = execSync(`node "${GEN_CONTEXT}" --mcp`, { input, cwd, encoding: 'utf8', timeout: 10000 });
  return stdout.split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l));
}

function longLivedReader(cwd) {
  const child = spawn(process.execPath, [GEN_CONTEXT, '--mcp'], { cwd, stdio: ['pipe', 'pipe', 'pipe'] });
  const waiting = new Map();
  let buf = '';
  let nextId = 1;
  child.stdout.on('data', (d) => {
    buf += d;
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i);
      buf = buf.slice(i + 1);
      let msg = null;
      try { msg = JSON.parse(line); } catch (_) { continue; }
      const resolve = waiting.get(msg.id);
      if (resolve) { waiting.delete(msg.id); resolve(msg); }
    }
  });
  // A crashed or silent server fails the test instead of hanging the run.
  const call = (method, params) => new Promise((resolve, reject) => {
    const id = nextId++;
    const timer = setTimeout(() => reject(new Error(`no reply to ${method} within 60s`)), 60000);
    waiting.set(id, (msg) => { clearTimeout(timer); resolve(msg); });
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
  });
  const text = (msg) => ((msg.result && msg.result.content) || []).map((c) => c.text).join('\n');
  return {
    init: () => call('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'notify-disk', version: '0' } }),
    tool: async (name, args) => text(await call('tools/call', { name, arguments: args })),
    close: () => { try { child.kill(); } catch (_) { /* exited */ } },
  };
}

test('disk-backed: notify_file_created (no content) indexes a file written to disk', () => {
  const dir = project();
  try {
    fs.writeFileSync(path.join(dir, 'src', 'rate.js'), 'function rateLimit(key, max){ return max; }\nmodule.exports = { rateLimit };\n');
    const res = oneShot(dir, [
      { jsonrpc: '2.0', method: 'tools/call', id: 1, params: { name: 'sigmap_notify_file_created', arguments: { path: 'src/rate.js' } } },
      { jsonrpc: '2.0', method: 'tools/call', id: 2, params: { name: 'get_callee_signatures', arguments: { symbols: ['rateLimit'] } } },
    ]);
    const created = res.find((r) => r.id === 1).result.content[0].text;
    const callee = res.find((r) => r.id === 2).result.content[0].text;
    assert.ok(/Indexed/.test(created), `created: ${created}`);
    assert.ok(/rateLimit\(key, max\)/.test(callee), `callee should resolve: ${callee}`);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('disk-backed: notify_symbol_added on a file that is on disk is found by search_signatures', () => {
  const dir = project();
  try {
    fs.writeFileSync(path.join(dir, 'src', 'util.js'), 'function quickHash(s) { return s; }\nmodule.exports = { quickHash };\n');
    const res = oneShot(dir, [
      { jsonrpc: '2.0', method: 'tools/call', id: 1, params: { name: 'sigmap_notify_symbol_added', arguments: { signature: 'function quickHash(s)', file: 'src/util.js', line: 1 } } },
      { jsonrpc: '2.0', method: 'tools/call', id: 2, params: { name: 'search_signatures', arguments: { query: 'quickHash' } } },
    ]);
    // The reply is what shows the notify call ran: the search below re-reads util.js from disk and indexes it,
    // so it is a hit with or without the call (the no-hit message also contains the query, hence the heading).
    const added = (res.find((r) => r.id === 1) || { result: { content: [{ text: '(no reply)' }] } }).result.content[0].text;
    assert.match(added, /^Added signature to src\/util\.js \(\d+ total\)\.$/, added);
    assert.ok(res.find((r) => r.id === 2).result.content[0].text.includes('### src/util.js'), 'the file should be a search hit');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('disk-backed: a long-lived MCP reader sees a file another process writes to disk and notifies', async () => {
  const dir = project();
  const reader = longLivedReader(dir);
  try {
    await reader.init();
    const before = await reader.tool('query_context', { query: 'freshBeta' });
    assert.ok(!/src\/beta\.js/.test(before), 'precondition: not indexed yet');
    fs.writeFileSync(path.join(dir, 'src', 'beta.js'), 'function freshBeta() {}\n');
    const wrote = oneShot(dir, [
      { jsonrpc: '2.0', method: 'tools/call', id: 1, params: { name: 'sigmap_notify_file_created', arguments: { path: 'src/beta.js' } } },
    ])[0].result.content[0].text;
    assert.match(wrote, /Indexed/, wrote);
    const after = await reader.tool('query_context', { query: 'freshBeta' });
    assert.match(after, /src\/beta\.js/, 'the long-lived reader did not see the disk-backed update');
  } finally {
    reader.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
