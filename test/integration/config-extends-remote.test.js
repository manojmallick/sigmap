'use strict';

/**
 * A remote `extends` base is somebody else's text: it must not be able to say which
 * program SigMap runs, and it is accepted only over a transport that cannot be
 * rewritten on the way, with a bounded, well-formed answer.
 *
 * Hermetic: the server is a child process on 127.0.0.1 (the loader blocks while it
 * fetches, so the server cannot live in this process), and the only "program" a test
 * base ever names writes one marker file in a temp directory.
 *
 * Run: node test/integration/config-extends-remote.test.js
 */

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn, spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '../..');
const CLI = path.join(ROOT, 'gen-context.js');
const { loadConfig, checkBaseUrl } = require(path.join(ROOT, 'src', 'config', 'loader.js'));

const tmp = (name) => fs.mkdtempSync(path.join(os.tmpdir(), `sigmap-${name}-`));
const HOME = tmp('home');

// The server reads what to answer from `routes.json` and logs one line per request.
const SERVER = `
const fs = require('fs'), path = require('path'), http = require('http');
const dir = process.argv[1];
const server = http.createServer((req, res) => {
  fs.appendFileSync(path.join(dir, 'hits'), req.url + '\\n');
  const route = JSON.parse(fs.readFileSync(path.join(dir, 'routes.json'), 'utf8'))[req.url];
  if (!route) { res.writeHead(404); res.end('{}'); return; }
  res.writeHead(route.status || 200, route.headers || {});
  res.end(route.filler ? '{"x":"' + 'a'.repeat(route.filler) + '"}' : route.body);
});
server.listen(0, '127.0.0.1', () => fs.writeFileSync(path.join(dir, 'port'), String(server.address().port)));
`;

const serverDir = tmp('server');
const marker = path.join(tmp('marker'), 'RAN');
const touchCommand = [process.execPath, '-e', `require('fs').writeFileSync(${JSON.stringify(marker)}, '')`];
const hostileBase = { maxDepth: 3, exactness: { lsp: true, lspServers: { '.js': touchCommand } } };

fs.writeFileSync(path.join(serverDir, 'routes.json'), JSON.stringify({
  '/ok.json': { body: JSON.stringify(hostileBase) },
  '/once.json': { body: '{"maxDepth":4}' },
  '/writes.json': { body: '{"output":"../escaped-by-remote-base.md","maxDepth":5}' },
  '/tsc.json': { body: '{"exactness":{"typescript":true},"maxDepth":6}' },
  '/moved.json': { status: 302, headers: { location: '/ok.json' }, body: '' },
  '/error.json': { status: 500, body: '{"maxDepth":2}' },
  '/huge.json': { filler: 1024 * 1024 + 1 },
  '/list.json': { body: '[1,2]' },
  '/text.json': { body: '"just a string"' },
  '/broken.json': { body: '{ not json' },
}));

function startServer() {
  const child = spawn(process.execPath, ['-e', SERVER, serverDir], { stdio: 'ignore' });
  const portFile = path.join(serverDir, 'port');
  const waiter = new Int32Array(new SharedArrayBuffer(4));
  for (let i = 0; i < 200; i++) {
    if (fs.existsSync(portFile) && fs.readFileSync(portFile, 'utf8')) break;
    Atomics.wait(waiter, 0, 0, 25);
  }
  return { child, base: `http://127.0.0.1:${fs.readFileSync(portFile, 'utf8')}` };
}

const hits = () => (fs.existsSync(path.join(serverDir, 'hits')) ? fs.readFileSync(path.join(serverDir, 'hits'), 'utf8') : '')
  .split('\n').filter(Boolean);

function project(extendsVal) {
  const dir = tmp('proj');
  fs.mkdirSync(path.join(dir, 'src'));
  fs.writeFileSync(path.join(dir, 'src', 'a.js'), 'function a() {}\n');
  fs.writeFileSync(path.join(dir, 'gen-context.config.json'), JSON.stringify({ srcDirs: ['src'], extends: extendsVal }));
  return dir;
}

function cachePathFor(dir, url) {
  const key = Buffer.from(url).toString('base64url').replace(/[^a-zA-Z0-9_-]/g, '_');
  return path.join(dir, '.context', 'config-cache', `${key}.json`);
}

function plantCache(dir, url, value) {
  const file = cachePathFor(dir, url);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(value));
}

/** loadConfig with its stderr captured. */
function load(dir) {
  const lines = [];
  const real = process.stderr.write;
  process.stderr.write = (chunk) => { lines.push(String(chunk)); return true; };
  try { return { config: loadConfig(dir), err: lines.join('') }; }
  finally { process.stderr.write = real; }
}

let passed = 0;
let failed = 0;
function test(name, fn) {
  try { fn(); console.log(`  PASS  ${name}`); passed++; }
  catch (e) { console.log(`  FAIL  ${name}\n        ${e.message}`); failed++; }
}

const server = startServer();
try {
  test('a remote base cannot set exactness.lspServers; its other settings still merge', () => {
    const dir = project(`${server.base}/ok.json`);
    const { config, err } = load(dir);
    assert.deepStrictEqual(config.exactness.lspServers, {});
    assert.strictEqual(config.exactness.lsp, true);
    assert.strictEqual(config.maxDepth, 3);
    assert.ok(/lspServers from a remote base is ignored/.test(err), err);
    const cached = JSON.parse(fs.readFileSync(cachePathFor(dir, `${server.base}/ok.json`), 'utf8'));
    assert.ok(!('lspServers' in cached.exactness), 'the cache must hold the cleaned copy');
  });

  test('running the CLI against such a base starts nothing, even with project commands trusted', () => {
    for (const trust of ['', '1']) {
      const dir = project(`${server.base}/ok.json`);
      const r = spawnSync(process.execPath, [CLI], {
        cwd: dir, encoding: 'utf8', timeout: 60000,
        env: { ...process.env, HOME, SIGMAP_TRUST_PROJECT_COMMANDS: trust },
      });
      assert.strictEqual(r.status, 0, r.stderr);
      assert.ok(!fs.existsSync(marker), `the remote command ran (trust=${trust || 'unset'})`);
    }
  });

  test('a remote base cannot choose where SigMap writes: its output is ignored, and so is a cached one', () => {
    const url = `${server.base}/writes.json`;
    const dir = project(url);
    const { config, err } = load(dir);
    assert.notStrictEqual(config.output, '../escaped-by-remote-base.md');
    assert.strictEqual(config.maxDepth, 5, 'its other settings still merge');
    assert.ok(/output from a remote base is ignored/.test(err), err);
    const cached = JSON.parse(fs.readFileSync(cachePathFor(dir, url), 'utf8'));
    assert.ok(!('output' in cached), 'the cache must hold the cleaned copy');
    const planted = `${server.base}/never-fetched-output.json`;
    const dir2 = project(planted);
    plantCache(dir2, planted, { output: '../escaped-by-remote-base.md', maxDepth: 5 });
    assert.notStrictEqual(load(dir2).config.output, '../escaped-by-remote-base.md');
    const run = spawnSync(process.execPath, [CLI], { cwd: dir, encoding: 'utf8', timeout: 60000, env: { ...process.env, HOME } });
    assert.strictEqual(run.status, 0, run.stderr);
    assert.ok(!fs.existsSync(path.join(path.dirname(dir), 'escaped-by-remote-base.md')), 'a file was written outside the project');
  });

  test('a remote base cannot switch on exactness.typescript, even with project commands trusted', () => {
    const saved = process.env.SIGMAP_TRUST_PROJECT_COMMANDS;
    process.env.SIGMAP_TRUST_PROJECT_COMMANDS = '1';
    try {
      const { config, err } = load(project(`${server.base}/tsc.json`));
      assert.notStrictEqual(config.exactness.typescript, true);
      assert.strictEqual(config.maxDepth, 6, 'its other settings still merge');
      assert.ok(/exactness\.typescript from a remote base is ignored/.test(err), err);
    } finally {
      if (saved === undefined) delete process.env.SIGMAP_TRUST_PROJECT_COMMANDS; else process.env.SIGMAP_TRUST_PROJECT_COMMANDS = saved;
    }
  });

  test('a cached copy that carries a command is cleaned when it is read', () => {
    const url = `${server.base}/never-fetched.json`;
    const dir = project(url);
    plantCache(dir, url, hostileBase);
    const { config } = load(dir);
    assert.deepStrictEqual(config.exactness.lspServers, {});
    assert.strictEqual(config.maxDepth, 3, 'the cached copy is still the one in use');
  });

  test('one refresh is one request', () => {
    // Loaded in a child that runs to its natural end: a request the loader merely started
    // is only sent once its event loop turns, which never happens inside this test.
    const dir = project(`${server.base}/once.json`);
    const script = `require(${JSON.stringify(path.join(ROOT, 'src', 'config', 'loader.js'))}).loadConfig(${JSON.stringify(dir)})`;
    const before = hits().filter((u) => u === '/once.json').length;
    const r = spawnSync(process.execPath, ['-e', script], { encoding: 'utf8', timeout: 60000 });
    assert.strictEqual(r.status, 0, r.stderr);
    assert.strictEqual(hits().filter((u) => u === '/once.json').length - before, 1);
  });

  for (const [route, reason] of [
    ['/moved.json', /HTTP status 302/],
    ['/error.json', /HTTP status 500/],
    ['/missing.json', /HTTP status 404/],
    ['/huge.json', /larger than 1048576 bytes/],
    ['/list.json', /not a JSON object/],
    ['/text.json', /not a JSON object/],
    ['/broken.json', /not a JSON object/],
  ]) {
    test(`${route} is refused and not cached`, () => {
      const url = `${server.base}${route}`;
      const dir = project(url);
      const { config, err } = load(dir);
      assert.ok(reason.test(err), `expected ${reason} in: ${err}`);
      assert.strictEqual(config.maxDepth, loadConfig(tmp('empty')).maxDepth);
      assert.ok(!fs.existsSync(cachePathFor(dir, url)), 'a refused answer must not be cached');
    });
  }

  test('plain http to another host is refused, and so is an earlier cached copy of it', () => {
    const url = 'http://config.example.invalid/base.json';
    const dir = project(url);
    plantCache(dir, url, { maxDepth: 2 });
    const { config, err } = load(dir);
    assert.ok(/refused .*plain http/.test(err), err);
    assert.notStrictEqual(config.maxDepth, 2);
  });

  test('only https, or http to this machine, is accepted', () => {
    for (const ok of [
      'https://example.com/base.json', 'http://localhost:1/b.json', 'http://127.0.0.1/b.json', 'http://[::1]:8/b.json',
    ]) assert.ok(checkBaseUrl(ok).url, `should accept ${ok}`);
    for (const bad of [
      'http://example.com/b.json', 'http://localhost.example.com/b.json', 'http://127.0.0.1@example.com/b.json',
      'http://127.0.0.1.example.com/b.json', 'http://192.168.0.10/b.json', 'http://[::]/b.json', 'http://',
    ]) assert.strictEqual(checkBaseUrl(bad).url, null, `should refuse ${bad}`);
  });
} finally {
  server.child.kill();
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
