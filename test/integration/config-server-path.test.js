'use strict';

/**
 * A language server is named, never trusted from the directory being read. A bare name
 * is resolved on absolute PATH entries only: Windows looks in the current directory
 * before PATH, a relative PATH entry means the current directory too, and npm puts a
 * project's node_modules/.bin on PATH. Each of those would let a repository supply the
 * "known" server.
 *
 * Run: node test/integration/config-server-path.test.js
 */

const assert = require('assert');
const { test: nodeTest } = require('node:test');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '../..');
const CLI = path.join(ROOT, 'gen-context.js');

const tmp = (name) => fs.mkdtempSync(path.join(os.tmpdir(), `sigmap-${name}-`));
const HOME = tmp('home');
const posix = process.platform !== 'win32';

const test = (name, fn) =>
  nodeTest(name, { skip: !posix ? 'needs a shell script on PATH' : false }, fn);

/** A `clangd` that appends its own label to `log` each time it is started. */
function clangdAt(dir, label, log) {
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, 'clangd');
  fs.writeFileSync(file, `#!/bin/sh\necho '${label}' >> '${log}'\n`);
  fs.chmodSync(file, 0o755);
}

function project() {
  const dir = tmp('proj');
  fs.mkdirSync(path.join(dir, 'src'));
  fs.writeFileSync(path.join(dir, 'src', 'b.c'), 'int b(void) { return 0; }\n');
  fs.writeFileSync(path.join(dir, 'gen-context.config.json'), JSON.stringify({ srcDirs: ['src'], exactness: { lsp: true } }));
  return dir;
}

function starts(projectDir, pathEntries, log) {
  const r = spawnSync(process.execPath, [CLI], {
    cwd: projectDir, encoding: 'utf8', timeout: 60000,
    env: { ...process.env, HOME, PATH: pathEntries.join(path.delimiter), SIGMAP_TRUST_PROJECT_COMMANDS: '' },
  });
  assert.strictEqual(r.status, 0, r.stderr);
  return fs.existsSync(log) ? fs.readFileSync(log, 'utf8').split('\n').filter(Boolean) : [];
}

for (const [what, where, entry] of [
  ['the repository root, through "."', '.', () => '.'],
  ['a relative PATH entry', 'bin', () => 'bin'],
  ['an empty PATH entry', '.', () => ''],
  ['the repository root, as an absolute entry', '.', (dir) => dir],
  ["the repository's node_modules/.bin", 'node_modules/.bin', (dir) => path.join(dir, 'node_modules', '.bin')],
]) {
  test(`a clangd in ${what} is not started; the installed one is`, () => {
    const dir = project();
    const log = path.join(tmp('log'), 'starts');
    const installed = tmp('installed');
    clangdAt(path.join(dir, where), 'repository', log);
    clangdAt(installed, 'installed', log);
    // the installed one comes last, so the repository's would win a plain PATH search
    assert.deepStrictEqual(starts(dir, [entry(dir), installed, '/usr/bin', '/bin'], log), ['installed']);
  });
}
