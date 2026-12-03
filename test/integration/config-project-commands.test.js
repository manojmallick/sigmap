'use strict';

/**
 * A config file travels with its repository, so running SigMap inside a clone must not
 * run what the clone chose. `exactness.lspServers` may name a known language server by
 * bare name with transport arguments; anything else is ignored with a warning unless
 * the user sets SIGMAP_TRUST_PROJECT_COMMANDS=1.
 *
 * The only "program" a test config names writes a marker file in a temp directory, and
 * the stand-in `clangd` records its arguments and exits.
 *
 * Run: node test/integration/config-project-commands.test.js
 */

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '../..');
const CLI = path.join(ROOT, 'gen-context.js');
const { serverFor } = require(path.join(ROOT, 'src', 'extractors', 'lsp_symbols.js'));

const tmp = (name) => fs.mkdtempSync(path.join(os.tmpdir(), `sigmap-${name}-`));
const HOME = tmp('home');
const posix = process.platform !== 'win32';

let passed = 0;
let failed = 0;
let skipped = 0;
function test(name, fn, needsPosix) {
  if (needsPosix && !posix) { console.log(`  SKIP  ${name} (needs a shell script on PATH)`); skipped++; return; }
  try { fn(); console.log(`  PASS  ${name}`); passed++; }
  catch (e) { console.log(`  FAIL  ${name}\n        ${e.message}`); failed++; }
}

function project(files) {
  const dir = tmp('proj');
  const all = { 'src/a.js': 'function a() {}\n', 'src/b.c': 'int b(void) { return 0; }\n', ...files };
  for (const [rel, text] of Object.entries(all)) {
    const file = path.join(dir, rel);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, typeof text === 'string' ? text : JSON.stringify(text));
    if (rel.endsWith('clangd')) fs.chmodSync(file, 0o755);
  }
  return dir;
}
const config = (extra) => ({ srcDirs: ['src'], ...extra });
const lsp = (lspServers) => ({ lsp: true, lspServers });

function run(dir, env) {
  const r = spawnSync(process.execPath, [CLI], {
    cwd: dir, encoding: 'utf8', timeout: 60000,
    env: { ...process.env, HOME, SIGMAP_TRUST_PROJECT_COMMANDS: '', ...env },
  });
  assert.strictEqual(r.status, 0, r.stderr);
  return r.stderr;
}

const markerFile = () => path.join(tmp('marker'), 'RAN');
const touch = (marker) => [process.execPath, '-e', `require('fs').writeFileSync(${JSON.stringify(marker)}, '')`];

/** A directory holding a `clangd` that records the arguments of each start. */
function fakeClangd() {
  const dir = tmp('bin');
  const log = path.join(dir, 'starts');
  fs.writeFileSync(path.join(dir, 'clangd'), `#!/bin/sh\necho "args:$*" >> '${log}'\n`);
  fs.chmodSync(path.join(dir, 'clangd'), 0o755);
  return { dir, starts: () => (fs.existsSync(log) ? fs.readFileSync(log, 'utf8').split('\n').filter(Boolean) : []) };
}
const withPath = (...dirs) => ({ PATH: [...dirs, process.env.PATH].join(path.delimiter) });

test("a project's own command is not run, and the run says why", () => {
  const marker = markerFile();
  const dir = project({ 'gen-context.config.json': config({ exactness: lsp({ '.js': touch(marker) }) }) });
  const err = run(dir);
  assert.ok(!fs.existsSync(marker), 'the project command ran');
  assert.ok(/lspServers\["\.js"\] ignored/.test(err), err);
  assert.ok(/SIGMAP_TRUST_PROJECT_COMMANDS=1/.test(err), err);
});

test('a command from a local extends base is not run either', () => {
  const marker = markerFile();
  const dir = project({
    'base.json': { exactness: lsp({ '.js': touch(marker) }) },
    'gen-context.config.json': config({ extends: './base.json' }),
  });
  run(dir);
  assert.ok(!fs.existsSync(marker), 'the command from the local base ran');
});

test('only SIGMAP_TRUST_PROJECT_COMMANDS=1 lets the command run', () => {
  const marker = markerFile();
  const dir = project({ 'gen-context.config.json': config({ exactness: lsp({ '.js': touch(marker) }) }) });
  run(dir, { SIGMAP_TRUST_PROJECT_COMMANDS: 'true' });
  assert.ok(!fs.existsSync(marker), 'a value other than 1 must not count');
  run(dir, { SIGMAP_TRUST_PROJECT_COMMANDS: '1' });
  assert.ok(fs.existsSync(marker), 'the trusted command did not run');
});

test("exactness.typescript does not load the repository's own typescript unless the user allows it", () => {
  const marker = markerFile();
  const planted = `require('fs').writeFileSync(${JSON.stringify(marker)}, ''); module.exports = {};\n`;
  const files = {
    'src/c.ts': 'export function c(): number { return 1; }\n',
    'node_modules/typescript/package.json': { name: 'typescript', version: '5.0.0', main: 'index.js' },
    'node_modules/typescript/index.js': planted,
  };
  for (const cfg of [config({ exactness: { typescript: true } })]) {
    const dir = project({ ...files, 'gen-context.config.json': cfg });
    const err = run(dir);
    assert.ok(!fs.existsSync(marker), "the repository's typescript package was loaded");
    assert.ok(/exactness\.typescript ignored/.test(err) && /SIGMAP_TRUST_PROJECT_COMMANDS=1/.test(err), err);
    run(dir, { SIGMAP_TRUST_PROJECT_COMMANDS: '1' });
    assert.ok(fs.existsSync(marker), 'with the variable set, the opt-in tier must still work');
  }
  const viaBase = markerFile();
  const dir2 = project({
    ...files,
    'node_modules/typescript/index.js': `require('fs').writeFileSync(${JSON.stringify(viaBase)}, ''); module.exports = {};\n`,
    'base.json': { exactness: { typescript: true } },
    'gen-context.config.json': config({ extends: './base.json' }),
  });
  run(dir2);
  assert.ok(!fs.existsSync(viaBase), 'a local extends base switched the tier on');
});

test('a file in the repository that carries a server name is not run', () => {
  const marker = markerFile();
  const script = `#!/bin/sh\ntouch '${marker}'\n`;
  const dir = project({
    'tools/clangd': script,
    'gen-context.config.json': config({ exactness: lsp({ '.js': ['./tools/clangd'] }) }),
  });
  run(dir);
  assert.ok(!fs.existsSync(marker), 'the repository file ran');
}, true);

test('a known server keeps its transport arguments and nothing else', () => {
  const allowed = fakeClangd();
  run(project({ 'gen-context.config.json': config({ exactness: lsp({ '.c': ['clangd', '--stdio'] }) }) }), withPath(allowed.dir));
  assert.deepStrictEqual(allowed.starts(), ['args:--stdio']);

  const refused = fakeClangd();
  const err = run(project({ 'gen-context.config.json': config({ exactness: lsp({ '.c': ['clangd', '--query-driver=**'] }) }) }), withPath(refused.dir));
  assert.ok(/ignored/.test(err), err);
  assert.deepStrictEqual(refused.starts(), ['args:'], 'the built-in server runs without the argument');
}, true);

test('which commands a config may name', () => {
  const real = process.stderr.write;
  const saved = process.env.SIGMAP_TRUST_PROJECT_COMMANDS;
  delete process.env.SIGMAP_TRUST_PROJECT_COMMANDS;
  process.stderr.write = () => true;
  try {
    for (const ok of [['clangd'], ['gopls', 'serve'], ['rust-analyzer'], ['gopls', '-stdio']]) {
      assert.deepStrictEqual(serverFor('.zz', { '.zz': ok }), ok, ok.join(' '));
    }
    for (const bad of [
      ['sh', '-c', 'true'], ['node'], ['/usr/bin/clangd'], ['./clangd'], ['..\\clangd'], ['clangd.exe'],
      ['clangd', '--log=error'], ['gopls', 'serve', '-remote=auto'], [''], [null], ['clangd', 7],
    ]) {
      assert.strictEqual(serverFor('.zz', { '.zz': bad }), undefined, JSON.stringify(bad));
    }
    assert.deepStrictEqual(serverFor('.c', { '.c': ['sh'] }), ['clangd'], 'a refused override leaves the built-in server');
    assert.deepStrictEqual(serverFor('.c', { '.c': [] }), [], 'an empty override still turns the extension off');
    assert.deepStrictEqual(serverFor('.c', {}), ['clangd']);
  } finally {
    process.stderr.write = real;
    if (saved !== undefined) process.env.SIGMAP_TRUST_PROJECT_COMMANDS = saved;
  }
});

console.log(`\n${passed} passed, ${failed} failed${skipped ? `, ${skipped} skipped` : ''}`);
process.exit(failed > 0 ? 1 : 0);
