'use strict';

/**
 * A program is started from PATH, never from the directory being read.
 *
 * On Windows, libuv looks in the CURRENT DIRECTORY before PATH when it is given a name with
 * no directory part, and SigMap runs inside the repository it reads: a `git.exe` committed
 * to a clone would be started by every `git` call. `resolveProgram` turns the bare name into
 * the first executable on an absolute PATH entry that is not the project, and the scan at
 * the end keeps any shipped file from starting a program by a literal bare name again.
 *
 * The Windows rules are exercised here with an injected `platform`, on any machine.
 *
 * Run: node test/integration/program-resolution.test.js
 */

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const { findOnPath, resolveProgram, notFoundError, notFoundResult } = require(path.join(ROOT, 'src', 'util', 'resolve-program.js'));

let passed = 0;
let failed = 0;
function test(name, fn) {
  try { fn(); console.log(`  PASS  ${name}`); passed++; }
  catch (e) { console.log(`  FAIL  ${name}\n        ${e.message}`); failed++; }
}

const made = [];
const tmp = (name) => { const d = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), `sigmap-prog-${name}-`))); made.push(d); return d; };
function plant(dir, file) {
  fs.mkdirSync(dir, { recursive: true });
  const f = path.join(dir, file);
  fs.writeFileSync(f, 'x');
  fs.chmodSync(f, 0o755);
  return f;
}
const pathOf = (...dirs) => ({ PATH: dirs.join(path.delimiter) });
const WIN = { platform: 'win32' };

const proj = tmp('proj');
const bin = tmp('bin');
const later = tmp('later');
const bad = plant(proj, 'git.exe');                                     // what a clone could carry
const badNpm = plant(path.join(proj, 'node_modules', '.bin'), 'git.exe');
const good = plant(bin, 'git.exe');

test('a bare name resolves to the first executable on an absolute PATH entry', () => {
  plant(later, 'git.exe');
  assert.strictEqual(findOnPath('git', proj, { ...WIN, env: pathOf(bin, later) }), good);
  assert.strictEqual(resolveProgram('git', proj, { ...WIN, env: pathOf(bin, later) }), good);
});

test('the project, the current directory, a relative entry and node_modules/.bin are never used', () => {
  const env = pathOf(proj, path.join(proj, 'node_modules', '.bin'), 'relative-bin', '.', '', bin);
  assert.strictEqual(findOnPath('git', proj, { ...WIN, env }), good);
  const here = process.cwd();
  process.chdir(proj);
  try {
    assert.strictEqual(findOnPath('git', undefined, { ...WIN, env: pathOf(proj, bin) }), good, 'the current directory is the project too');
  } finally { process.chdir(here); }
  assert.ok(fs.existsSync(bad) && fs.existsSync(badNpm), 'the planted files are there to be skipped');
});

test('with only a planted copy the program is "not installed", never the planted copy', () => {
  const env = pathOf(proj, path.join(proj, 'node_modules', '.bin'), 'relative-bin');
  assert.strictEqual(findOnPath('git', proj, { ...WIN, env }), null);
  assert.strictEqual(resolveProgram('git', proj, { ...WIN, env }), null);
});

test('off Windows the name is returned as it is, so nothing changes there', () => {
  for (const platform of ['linux', 'darwin']) {
    assert.strictEqual(resolveProgram('git', proj, { platform, env: pathOf(proj) }), 'git');
  }
});

test('a name with a directory part is the caller\'s own choice and is left alone', () => {
  assert.strictEqual(resolveProgram(path.join(bin, 'git.exe'), proj, { ...WIN, env: pathOf(bin) }), path.join(bin, 'git.exe'));
  assert.strictEqual(resolveProgram('./git', proj, { ...WIN, env: pathOf(bin) }), './git');
});

test('Windows tries .exe and .com, and .cmd and .bat only for an npm-installed command-line tool', () => {
  const shimDir = tmp('shim');
  const cmd = plant(shimDir, 'claude.cmd');
  assert.strictEqual(findOnPath('claude', proj, { ...WIN, env: pathOf(shimDir) }), null, 'a shim is not directly startable');
  assert.strictEqual(findOnPath('claude', proj, { ...WIN, env: pathOf(shimDir), shims: true }), cmd);
  const exeDir = tmp('exe');
  const exe = plant(exeDir, 'claude.exe');
  assert.strictEqual(findOnPath('claude', proj, { ...WIN, env: pathOf(shimDir, exeDir), shims: true }), cmd, 'PATH order decides, not the extension');
  assert.strictEqual(findOnPath('claude', proj, { ...WIN, env: pathOf(exeDir) }), exe);
});

test('a program that is not there gives the error spawn gives, for callers that never spawned', () => {
  assert.strictEqual(notFoundError('git').code, 'ENOENT');
  const r = notFoundResult('git');
  assert.strictEqual(r.status, null);
  assert.strictEqual(r.error.code, 'ENOENT');
  assert.strictEqual(r.stdout, '');
});

// ── the scan: no shipped file starts a program by a literal bare name ────────────────────────

const START_BY_LITERAL = /\b(?:spawnSync|execFileSync|execFile|spawn)\(\s*['"`][A-Za-z]/;

function shippedFiles() {
  // gen-context.js too: its hand-written CLI core starts programs of its own
  const out = [path.join(ROOT, 'gen-context.js'), path.join(ROOT, 'gen-project-map.js')];
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) { if (e.name !== 'node_modules') walk(p); } else if (e.name.endsWith('.js')) out.push(p);
    }
  };
  walk(path.join(ROOT, 'src'));
  walk(path.join(ROOT, 'packages'));
  return out.filter((f) => fs.existsSync(f));
}

test('the scan sees a literal bare name and ignores process.execPath and an absolute program', () => {
  assert.ok(START_BY_LITERAL.test("spawnSync('git', ['status'])"));
  assert.ok(START_BY_LITERAL.test('execFileSync("python3", args)'));
  assert.ok(START_BY_LITERAL.test('spawn(`npx`, args)'));
  assert.ok(!START_BY_LITERAL.test('spawnSync(process.execPath, args)'));
  assert.ok(!START_BY_LITERAL.test('execFileSync(program, args)'));
});

test('no shipped file starts a program by a literal bare name', () => {
  const found = [];
  for (const file of shippedFiles()) {
    fs.readFileSync(file, 'utf8').split('\n').forEach((line, i) => {
      if (/^\s*(\*|\/\/)/.test(line)) return; // a comment
      if (START_BY_LITERAL.test(line)) found.push(`${path.relative(ROOT, file)}:${i + 1}: ${line.trim().slice(0, 90)}`);
    });
  }
  assert.deepStrictEqual(found, [], `resolve these with resolveProgram():\n  ${found.join('\n  ')}`);
});

for (const dir of made) { try { fs.rmSync(dir, { recursive: true, force: true }); } catch (_) {} }
console.log(`\nprogram-resolution: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
