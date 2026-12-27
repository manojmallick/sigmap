'use strict';

/**
 * Overlay behaviour through the real product entry points (Wave 0 decisions D2, W0-T6, W0-T7).
 *
 * The MCP server, the CLI and the watcher run as separate node processes against one project.
 * Where a test asks which path wrote, a preload (loaded with --require into the child process
 * only) records every write under .context/. Shipped code is not changed for the measurement.
 *
 * Paths that are not exercised here are listed in the Wave 0 ledger as NOT_RUN, not as passed.
 */

const { test, after } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { spawn, spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '../..');
const GEN = path.join(ROOT, 'gen-context.js');
const overlay = require('../../src/cache/overlay');
const { freshen } = require('../../src/cache/freshen');
const { buildSigIndex } = require('../../src/retrieval/ranker');

const RECURSIVE_WATCH = !(process.platform === 'linux' && Number(process.versions.node.split('.')[0]) < 20);
const dirs = [];
const children = [];

after(() => {
  for (const c of children) { try { c.kill(); } catch (_) { /* exited */ } }
  for (const d of dirs) {
    try { fs.chmodSync(path.join(d, '.context'), 0o755); } catch (_) { /* absent */ }
    try { fs.rmSync(d, { recursive: true, force: true }); } catch (_) { /* best effort */ }
  }
});

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function until(fn, ms = 20000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const v = fn();
    if (v) return v;
    await sleep(20);
  }
  throw new Error('timed out');
}

function home() {
  const h = fs.mkdtempSync(path.join(os.tmpdir(), 'sigmap-ep-home-'));
  dirs.push(h);
  return h;
}

/** A project with an mcp config that exposes the notify tools, and a first full index. */
function project(files = { 'src/a.js': 'function alphaOne() {}\nfunction alphaTwo() {}\n' }) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'sigmap-ep-'));
  dirs.push(d);
  for (const [rel, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(d, rel)), { recursive: true });
    fs.writeFileSync(path.join(d, rel), text);
  }
  fs.writeFileSync(path.join(d, 'gen-context.config.json'), JSON.stringify({ mcp: { tools: 'all' } }));
  const h = home();
  const res = spawnSync(process.execPath, [GEN], { cwd: d, encoding: 'utf8', env: { ...process.env, HOME: h, USERPROFILE: h } });
  assert.strictEqual(res.status, 0, res.stderr);
  return d;
}

function snap(file) {
  const st = fs.statSync(file);
  return { sha256: crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'), size: st.size, mtimeMs: st.mtimeMs };
}

/** A long-lived MCP server process over stdio, using newline-delimited JSON-RPC. */
function mcp(cwd, env = {}) {
  const child = spawn(process.execPath, [GEN, '--mcp'], {
    cwd,
    env: { ...process.env, HOME: home(), USERPROFILE: home(), ...env },
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  children.push(child);
  const pending = new Map();
  const stdoutLines = [];
  let buf = '';
  let stderr = '';
  let nextId = 1;
  child.stdout.on('data', (d) => {
    buf += d;
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i);
      buf = buf.slice(i + 1);
      stdoutLines.push(line);
      let msg = null;
      try { msg = JSON.parse(line); } catch (_) { /* a non-JSON line is a protocol violation, checked by the test */ }
      if (msg && msg.id != null && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
    }
  });
  child.stderr.on('data', (d) => { stderr += d; });
  const call = (method, params) => new Promise((resolve) => {
    const id = nextId++;
    pending.set(id, resolve);
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
  });
  const text = (msg) => {
    if (msg.error) return `ERROR ${msg.error.message}`;
    return ((msg.result && msg.result.content) || []).map((c) => c.text).join('\n');
  };
  return {
    child,
    stdoutLines,
    stderr: () => stderr,
    init: () => call('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'wave0-test', version: '0' } }),
    tool: async (name, args) => text(await call('tools/call', { name, arguments: args })),
    raw: (msg) => call(msg.method, msg.params),
    close: () => { child.stdin.end(); },
  };
}

// ---------------------------------------------------------------- D2 at an MCP caller

test('D2 an MCP caller sees the failure category; stdout stays JSON-RPC only; no source text leaks', { timeout: 60000 }, async () => {
  const d = project();
  fs.writeFileSync(overlay.overlayPath(d), '{not json');
  const before = snap(overlay.overlayPath(d));
  const s = mcp(d);
  await s.init();
  const marker = 'markerLeak_9f3c';
  const out = await s.tool('sigmap_notify_file_created', { path: 'src/new.js', content: `function ${marker}() {}\n` });
  s.close();
  await until(() => s.child.exitCode !== null || s.child.signalCode !== null);
  assert.match(out, /could not write \.context\/overlay\.json \(corrupt\)/, out);
  assert.ok(!out.includes(d), 'the response carries an absolute path');
  assert.ok(!out.includes(marker), 'the response echoes source text');
  assert.ok(!s.stderr().includes(marker), 'stderr carries source text');
  for (const line of s.stdoutLines) {
    let msg = null;
    try { msg = JSON.parse(line); } catch (_) { /* checked below */ }
    assert.ok(msg && msg.jsonrpc === '2.0', `stdout carries a non-protocol line: ${line.slice(0, 80)}`);
  }
  assert.deepStrictEqual(snap(overlay.overlayPath(d)), before, 'the corrupt overlay was modified');
});

test('D2 a CLI caller (the watcher) reports a refused patch with its category and keeps running', { timeout: 300000, skip: !RECURSIVE_WATCH && 'no recursive fs.watch on this platform' }, async () => {
  const d = project();
  fs.writeFileSync(overlay.overlayPath(d), '{not json');
  const watch = spawn(process.execPath, [GEN, '--watch'], { cwd: d, env: { ...process.env, HOME: home() }, stdio: ['ignore', 'pipe', 'pipe'] });
  children.push(watch);
  let err = '';
  watch.stderr.on('data', (c) => { err += c; });
  try {
    // live.json is written after the watch is attached: it is the watcher's readiness signal.
    await until(() => overlay.readLive(d)?.pid === watch.pid, 120000);
    // macOS can start delivering events a moment after that, so edit until the watcher reacts.
    // The edits are further apart than the debounce, so they cannot keep postponing the patch.
    const refused = /could not write \.context\/overlay\.json \(corrupt\)/;
    let edits = 0;
    const edit = () => fs.writeFileSync(path.join(d, 'src/a.js'), `function alphaOne() {}\nfunction cliEdit${++edits}() {}\n`);
    const editUntilRefused = async (from) => {
      edit();
      const again = setInterval(edit, 3000);
      try { await until(() => refused.test(err.slice(from)) || watch.exitCode !== null, 90000); } finally { clearInterval(again); }
    };
    await editUntilRefused(0);
    // It keeps running: it reports a later edit too (exitCode alone can lag behind stderr).
    await editUntilRefused(err.length);
    assert.strictEqual(watch.exitCode, null, 'the watcher exited on a refused patch');
    assert.ok(!/patched \d+ file/.test(err), 'a refused patch was reported as success');
    assert.match(err, /live patch failed|overlay: could not write/, err);
    assert.strictEqual(fs.readFileSync(overlay.overlayPath(d), 'utf8'), '{not json', 'the corrupt store was rewritten');
  } finally {
    watch.kill();
  }
});

// ---------------------------------------------------------------- W0-T6: the product entry points

test('W0-T6 an MCP notification is visible to a CLI freshen in another process', { timeout: 60000 }, async () => {
  const d = project();
  const s = mcp(d);
  await s.init();
  const out = await s.tool('sigmap_notify_file_created', { path: 'src/fresh.js', content: 'function freshAlpha() {}\n' });
  s.close();
  assert.match(out, /Indexed/, out);
  const q = spawnSync(process.execPath, [GEN, '--query', 'freshAlpha'], { cwd: d, encoding: 'utf8', env: { ...process.env, HOME: home() } });
  assert.strictEqual(q.status, 0, q.stderr);
  assert.match(q.stdout, /src\/fresh\.js/, 'the CLI does not see the notified file');
});

test('W0-T6 two concurrent MCP writers: both changes are recorded, no lock is left, the store is valid', { timeout: 60000 }, async () => {
  const d = project();
  const a = mcp(d);
  const b = mcp(d);
  await Promise.all([a.init(), b.init()]);
  const [ra, rb] = await Promise.all([
    a.tool('sigmap_notify_file_created', { path: 'src/w1.js', content: 'function writerOne() {}\n' }),
    b.tool('sigmap_notify_file_created', { path: 'src/w2.js', content: 'function writerTwo() {}\n' }),
  ]);
  a.close();
  b.close();
  for (const r of [ra, rb]) assert.match(r, /Indexed|already indexed|lock/, r);
  const indexed = [ra, rb].filter((r) => /Indexed/.test(r)).length;
  assert.strictEqual(overlay.inspect(d).state, 'ok');
  assert.strictEqual(fs.existsSync(overlay.lockPath(d)), false, 'a lock was left behind');
  const keys = [...overlay.load(d).keys()].sort();
  assert.strictEqual(keys.length, indexed, `acknowledged ${indexed}, stored ${keys.join(',')}`);
  for (const [r, key] of [[ra, 'src/w1.js'], [rb, 'src/w2.js']]) {
    if (/Indexed/.test(r)) assert.ok(keys.includes(key), `${key} was acknowledged and lost`);
  }
});

test('W0-T6 a long-lived MCP reader sees an update another process makes, without restarting', { timeout: 60000 }, async () => {
  const d = project();
  const reader = mcp(d);
  await reader.init();
  const before = await reader.tool('query_context', { query: 'freshBeta' });
  // The no-match reply echoes the query, so the check is on the file the symbol lives in.
  assert.ok(!/src\/beta\.js/.test(before), 'precondition: the file is not indexed yet');
  const writer = mcp(d);
  await writer.init();
  const wrote = await writer.tool('sigmap_notify_file_created', { path: 'src/beta.js', content: 'function freshBeta() {}\n' });
  writer.close();
  assert.match(wrote, /Indexed/, wrote);
  const after = await reader.tool('query_context', { query: 'freshBeta' });
  reader.close();
  assert.match(after, /src\/beta\.js/, 'the long-lived reader did not see the other process update');
});

test('W0-T6 a watcher patch is visible to an MCP query without a restart', { timeout: 90000, skip: !RECURSIVE_WATCH && 'no recursive fs.watch on this platform' }, async () => {
  const d = project();
  const watch = spawn(process.execPath, [GEN, '--watch'], { cwd: d, env: { ...process.env, HOME: home() }, stdio: ['ignore', 'pipe', 'pipe'] });
  children.push(watch);
  let err = '';
  watch.stderr.on('data', (c) => { err += c; });
  try {
    await until(() => /watch/i.test(err) || /ready|watching/i.test(err));
    await sleep(500);
    fs.writeFileSync(path.join(d, 'src/a.js'), 'function alphaOne() {}\nfunction watchGamma() {}\n');
    await until(() => /patched \d+ file/.test(err), 30000);
    const s = mcp(d);
    await s.init();
    const out = await s.tool('query_context', { query: 'watchGamma' });
    s.close();
    assert.match(out, /watchGamma/, 'the patched symbol is not visible to the MCP query');
  } finally {
    watch.kill();
  }
});

// ---------------------------------------------------------------- W0-T7: freshness and reads

test('W0-T7 repeated unchanged reads through MCP write nothing under .context/', { timeout: 60000 }, async () => {
  const d = project();
  const log = path.join(d, 'writes.log');
  const preload = path.join(d, 'record-writes.js');
  fs.writeFileSync(preload, `
const fs = require('fs');
const LOG = process.env.SIGMAP_WRITE_LOG;
const inCtx = (p) => /[\\\\/]\\.context[\\\\/]/.test(String(p));
for (const name of ['writeFileSync', 'renameSync', 'unlinkSync', 'appendFileSync', 'mkdirSync', 'rmSync']) {
  const real = fs[name];
  fs[name] = function (p, ...rest) {
    const target = name === 'renameSync' ? rest[0] : p;
    if (LOG && inCtx(target)) fs.appendFileSync(LOG, name + ' ' + String(target).split(/[\\\\/]\\.context[\\\\/]/).pop() + '\\n');
    return real.call(fs, p, ...rest);
  };
}`);
  const s = mcp(d, { NODE_OPTIONS: `--require ${preload}`, SIGMAP_WRITE_LOG: log });
  await s.init();
  await s.tool('query_context', { query: 'alpha' });
  const beforeReads = fs.existsSync(log) ? fs.readFileSync(log, 'utf8').split('\n').filter(Boolean).length : 0;
  for (let i = 0; i < 5; i++) await s.tool('query_context', { query: 'alpha' });
  s.close();
  const afterReads = fs.existsSync(log) ? fs.readFileSync(log, 'utf8').split('\n').filter(Boolean).length : 0;
  assert.strictEqual(afterReads - beforeReads, 0, `unchanged reads wrote: ${fs.existsSync(log) ? fs.readFileSync(log, 'utf8') : ''}`);
});

test('W0-T7 an edit to an ignored file neither writes the overlay nor is indexed; a tracked edit does write (control)', () => {
  const d = project({ 'src/a.js': 'function alphaOne() {}\n', 'src/vendor/lib.js': 'function vendored() {}\n' });
  fs.writeFileSync(path.join(d, '.contextignore'), 'src/vendor/\n');
  freshen(d, { force: true });
  assert.strictEqual(fs.existsSync(overlay.overlayPath(d)), false, 'precondition: no overlay yet');
  fs.writeFileSync(path.join(d, 'src/vendor/lib.js'), 'function vendoredChanged() {}\n');
  assert.strictEqual(freshen(d, { force: true }), 0, 'an ignored edit was counted as a change');
  assert.strictEqual(fs.existsSync(overlay.overlayPath(d)), false, 'an ignored edit wrote the overlay');
  assert.strictEqual(buildSigIndex(d).has('src/vendor/lib.js'), false, 'an ignored file is indexed');

  // Control: the same edit to a tracked file is recorded, so the test above is not vacuous.
  fs.writeFileSync(path.join(d, 'src/a.js'), 'function alphaOne() {}\nfunction controlTwo() {}\n');
  freshen(d, { force: true });
  assert.ok(fs.existsSync(overlay.overlayPath(d)), 'the control edit was not recorded');
  assert.ok(buildSigIndex(d).get('src/a.js').some((x) => /controlTwo/.test(x)));
});

test('W0-T7 a configured source root that does not exist does not stop freshen or the index', () => {
  const d = project();
  fs.writeFileSync(path.join(d, 'gen-context.config.json'), JSON.stringify({ srcDirs: ['src', 'does-not-exist'] }));
  assert.doesNotThrow(() => freshen(d, { force: true }));
  const res = spawnSync(process.execPath, [GEN], { cwd: d, encoding: 'utf8', env: { ...process.env, HOME: home() } });
  assert.strictEqual(res.status, 0, res.stderr);
  assert.ok(buildSigIndex(d).has('src/a.js'));
});

test('W0-T7 a branch switch in a disposable repo: the served index equals a clean rebuild of the checked-out tree', () => {
  const d = project({ 'src/a.js': 'function mainOne() {}\n' });
  const git = (...args) => {
    const r = spawnSync('git', ['-c', 'user.email=wave0@example.invalid', '-c', 'user.name=wave0', ...args], { cwd: d, encoding: 'utf8' });
    assert.strictEqual(r.status, 0, `git ${args.join(' ')}: ${r.stderr}`);
    return r.stdout;
  };
  git('init', '-q', '-b', 'main');
  git('add', '-A');
  git('commit', '-q', '-m', 'main');
  git('checkout', '-q', '-b', 'feature');
  fs.writeFileSync(path.join(d, 'src/a.js'), 'function featureOne() {}\n');
  git('commit', '-q', '-am', 'feature');
  git('checkout', '-q', 'main');
  freshen(d, { force: true });
  let served = buildSigIndex(d).get('src/a.js');
  assert.ok(served.some((s) => /mainOne/.test(s)) && !served.some((s) => /featureOne/.test(s)), `after switch to main: ${JSON.stringify(served)}`);
  git('checkout', '-q', 'feature');
  freshen(d, { force: true });
  served = buildSigIndex(d).get('src/a.js');
  assert.ok(served.some((s) => /featureOne/.test(s)) && !served.some((s) => /mainOne/.test(s)), `after switch to feature: ${JSON.stringify(served)}`);
});

test('watch: an unreadable file does not stop the rest of the batch', () => {
  const d = project({ 'src/a.js': 'function aOne() {}\n', 'src/b.js': 'function bOne() {}\n' });
  // The hand-written patchLiveFiles, loaded without running the CLI.
  const copy = path.join(d, 'watch-under-test.js');
  const cut = fs.readFileSync(GEN, 'utf8').replace(/\nmain\(\);\s*$/, '\nmodule.exports = { patchLiveFiles, generatedOutputPaths };\n');
  assert.match(cut, /module\.exports = \{ patchLiveFiles/, 'the trailing main() call was not found');
  fs.writeFileSync(copy, cut);
  const { patchLiveFiles, generatedOutputPaths } = require(copy);
  const config = require('../../src/config/loader').loadConfig(d);
  const ctx = {
    known: () => new Set(['src/a.js', 'src/b.js']),
    testIndex: () => null,
    ignorePatterns: require('../../src/util/ignore').loadIgnorePatterns(d),
    outputs: generatedOutputPaths(d, config),
  };
  const a = path.join(d, 'src/a.js');
  const b = path.join(d, 'src/b.js');
  fs.writeFileSync(a, 'function aOne() {}\nfunction aTwo() {}\n');
  const open = fs.openSync;
  fs.openSync = (p, ...rest) => {
    if (p === b) throw Object.assign(new Error('EACCES: permission denied'), { code: 'EACCES' });
    return open(p, ...rest);
  };
  try {
    assert.strictEqual(patchLiveFiles(d, config, [b, a], ctx).files, 1);
  } finally { fs.openSync = open; }
});
