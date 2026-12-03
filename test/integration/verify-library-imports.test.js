'use strict';

/**
 * #990 — an invented named import from an installed library passed `verify` as clean.
 *
 * `verify` now reports a named import that a library does not export. That is only safe
 * when "the whole library was read" is true, so most of this file pins the other side:
 * every declaration form that can hide a name is either read or makes the library
 * partial, and a library that cannot be decided is listed as not checked.
 *
 * Run: node test/integration/verify-library-imports.test.js
 */

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '../..');
const { buildLibraryIndex } = require(path.join(ROOT, 'src', 'verify', 'lib-index'));
const { verify } = require(path.join(ROOT, 'src', 'verify', 'hallucination-guard'));
const { coverageOf } = require(path.join(ROOT, 'src', 'verify', 'coverage'));

let passed = 0;
let failed = 0;
function test(name, fn) {
  try { fn(); console.log(`  PASS  ${name}`); passed++; }
  catch (err) { console.log(`  FAIL  ${name}\n        ${err.message}`); failed++; }
}

const made = [];
/** A project whose node_modules holds the given packages: { name: { file: text|object } }. */
function project(packages, extra = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sigmap-libimp-'));
  made.push(dir);
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({
    name: 'proj', version: '1.0.0', dependencies: Object.fromEntries([...Object.keys(packages), ...(extra.declared || [])].map((d) => [d, '*'])),
  }));
  for (const [name, files] of Object.entries(packages)) {
    for (const [rel, body] of Object.entries(files)) {
      const abs = path.join(dir, 'node_modules', name, rel);
      fs.mkdirSync(path.dirname(abs), { recursive: true });
      fs.writeFileSync(abs, typeof body === 'string' ? body : JSON.stringify(body));
    }
  }
  return dir;
}
const pkg = (name, files, more = {}) => ({ 'package.json': { name, version: '1.2.3', types: 'index.d.ts', ...more }, ...files });
const fence = (...lines) => ['```ts', ...lines, '```'].join('\n');
const nameIssues = (r) => r.issues.filter((i) => i.type === 'fake-import-name').map((i) => i.value);
const lib = (dir, name) => buildLibraryIndex(dir, { cache: false }).libraries.find((l) => l.name === name);

// Every form below declares a real export that the reader used to miss. A miss in a
// library counted as fully read would turn a real import into a false report.
const FORMS = project({
  forms: pkg('forms', {
    'index.d.ts': [
      "/// <reference path=\"./referenced.d.ts\" />",
      "export { type Inline, plain, type Other as Renamed } from './decls';",
      "export type * from './types';",
      "import helpers = require('./helpers');",
      "export import Aliased = helpers.thing;",
      "export declare const enum Colour { Red }",
      "export declare const first: number, second: string, third: () => void;",
      "export declare function makeThing(a: string): void;",
      "export {",
      "  /** a comment inside the list */",
      "  Commented, // and one after",
      "} from './decls';",
      "declare function implicit(): void;",
      "declare module 'forms' {",
      "  interface Augmented { x: number }",
      "}",
    ].join('\n'),
    'decls.d.ts': 'export interface Inline {}\nexport declare const plain: 1;\nexport interface Other {}\nexport declare class Commented {}\n',
    'types.d.ts': 'export type OnlyAType = string;\n',
    'helpers.d.ts': 'export declare const thing: 1;\n',
    'referenced.d.ts': 'declare module "forms" {\n  export interface FromReference {}\n}\n',
  }),
});
const REAL = ['Inline', 'plain', 'Renamed', 'OnlyAType', 'Aliased', 'Colour', 'first', 'second', 'third', 'makeThing', 'Commented', 'implicit', 'Augmented', 'FromReference'];

test('every real name is accepted, in each declaration form', () => {
  const r = verify(fence(`import { ${REAL.join(', ')} } from 'forms';`), FORMS);
  assert.deepStrictEqual(nameIssues(r), []);
  assert.strictEqual(lib(FORMS, 'forms').partial, undefined, 'the library reads in full');
  assert.strictEqual(r.summary.claims.libraryNames, REAL.length);
});

test('an invented name from a fully read library is reported, with the near name', () => {
  const r = verify(fence("import { makeThings, plain } from 'forms';"), FORMS);
  assert.deepStrictEqual(nameIssues(r), ['makeThings']);
  const issue = r.issues.find((i) => i.value === 'makeThings');
  assert.ok(/Not exported by forms@1\.2\.3: makeThings/.test(issue.message), issue.message);
  assert.ok(/makeThing\b/.test(issue.suggestion || ''), String(issue.suggestion));
  assert.strictEqual(r.summary.total, 1);
});

test('type imports, require destructuring and renaming are checked on the exported name', () => {
  const r = verify(fence(
    "import type { OnlyAType, Ghost1 } from 'forms';",
    "const { plain: local, Ghost2 } = require('forms');",
    "import fallback, { type Inline, Ghost3 as here } from 'forms';",
  ), FORMS);
  assert.deepStrictEqual(nameIssues(r).sort(), ['Ghost1', 'Ghost2', 'Ghost3']);
});

// ── what cannot be decided is said, never passed or flagged ───────────────────

const UNDECIDED = project({
  assigned: pkg('assigned', { 'index.d.ts': 'declare namespace A { function run(): void }\nexport = A;\n' }),
  odd: pkg('odd', { 'index.d.ts': 'export declare const known: 1;\nexport unfamiliar syntax here;\n' }),
  tssource: pkg('tssource', { 'src.ts': 'export const known = 1;\n' }, { types: 'src.ts' }),
  gone: pkg('gone', { 'index.d.ts': "export declare const known: 1;\nexport * from './missing';\n" }),
  lost: pkg('lost', { 'index.d.ts': '/// <reference path="./nowhere.d.ts" />\nexport declare const known: 1;\n' }),
  bare: { 'package.json': { name: 'bare', version: '1.0.0' } },
  whole: pkg('whole', { 'index.d.ts': 'export declare const known: 1;\n', 'sub.d.ts': 'export declare const deep: 1;\n' }),
}, { declared: ['absent'] });

test('a partial, untyped, uninstalled or subpath import is not checked, and the report names it', () => {
  const answer = fence(
    "import { nope1 } from 'assigned';", "import { nope2 } from 'odd';", "import { nope3 } from 'tssource';",
    "import { nope4 } from 'gone';", "import { nope5 } from 'lost';", "import { nope6 } from 'bare';",
    "import { nope7 } from 'absent';", "import { deep } from 'whole/sub';",
  );
  const r = verify(answer, UNDECIDED);
  assert.deepStrictEqual(nameIssues(r), []);
  assert.deepStrictEqual(r.summary.uncheckedImports, ['absent', 'assigned', 'bare', 'gone', 'lost', 'odd', 'tssource', 'whole/sub']);
  assert.strictEqual(r.summary.claims.libraryNames, undefined);
  const notChecked = coverageOf(r.summary, { state: 'ok' }).notChecked.join(' · ');
  assert.ok(/named imports from absent, assigned, bare, gone, lost and 3 more/.test(notChecked), notChecked);
});

// `export const { a, b }: T` binds names the reader does not list: the library cannot be called read in full.
const BINDING = project({
  pattern: pkg('pattern', { 'index.d.ts': 'export declare function z(): void;\nexport const { alpha, beta }: { alpha: 1; beta: 2 };\n' }),
  tuple: pkg('tuple', { 'index.d.ts': 'export declare function y(): void;\nexport declare let [first, second]: [1, 2];\n' }),
  plain: pkg('plain', { 'index.d.ts': 'export declare function x(): void;\nexport declare const one: 1, two: 2;\n' }),
});

test('a library that exports a destructuring pattern is partial, and its imports are not checked', () => {
  const r = verify(fence("import { alpha, z, nope } from 'pattern';", "import { second, y } from 'tuple';"), BINDING);
  assert.deepStrictEqual(nameIssues(r), [], 'a correct import must not be reported');
  assert.deepStrictEqual(r.summary.uncheckedImports, ['pattern', 'tuple']);
  assert.strictEqual(lib(BINDING, 'pattern').partial, true);
  assert.strictEqual(lib(BINDING, 'tuple').partial, true);
});

test('a plain list of declarators is still read in full, and an invented name from it is reported', () => {
  assert.strictEqual(lib(BINDING, 'plain').partial, undefined);
  assert.deepStrictEqual(nameIssues(verify(fence("import { one, two, x, three } from 'plain';"), BINDING)), ['three']);
});

test('each of those libraries is marked partial or untyped, and a whole one is not', () => {
  for (const name of ['assigned', 'odd', 'tssource', 'gone', 'lost']) assert.strictEqual(lib(UNDECIDED, name).partial, true, name);
  assert.strictEqual(lib(UNDECIDED, 'whole').partial, undefined);
  assert.strictEqual(lib(UNDECIDED, 'bare').typed, false);
});

test('an answer with no library names is reported as before', () => {
  const r = verify(fence("import whole from 'whole';", "import * as all from 'whole';", "import fs from 'fs';"), UNDECIDED);
  assert.deepStrictEqual(r.summary.claims, { files: 0, imports: 3, symbols: 0, scripts: 0, total: 3 });
  assert.strictEqual(r.summary.uncheckedImports, undefined);
});

// ── the entry file ────────────────────────────────────────────────────────────

test('a custom exports condition does not pick the entry (stripe\'s `extensibility`)', () => {
  const dir = project({
    cond: {
      'package.json': { name: 'cond', version: '1.0.0', exports: { extensibility: { import: './extra.js' }, browser: './web.js', default: { import: { types: './main.d.ts', default: './main.js' } } } },
      'extra.d.ts': 'export declare const onlyExtensibility: 1;\n',
      'web.d.ts': 'export declare const onlyBrowser: 1;\n',
      'main.d.ts': 'export declare function createClient(): void;\n',
    },
  });
  assert.deepStrictEqual([...buildLibraryIndex(dir, { cache: false }).symbols], ['createClient']);
  assert.deepStrictEqual(nameIssues(verify(fence("import { createClient } from 'cond';"), dir)), []);
});

test('a cache entry from the earlier reader is read again, not trusted', () => {
  const dir = project({ cached: pkg('cached', { 'index.d.ts': 'export declare const known: 1;\ndeclare function hidden(): void;\n' }) });
  buildLibraryIndex(dir, { version: 'v' });
  const file = path.join(dir, '.sigmap-cache.json');
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  for (const entry of Object.values(data.entries)) { delete entry.declared; entry.sigs = ['stale']; }
  fs.writeFileSync(file, JSON.stringify(data));
  const idx = buildLibraryIndex(dir, { version: 'v' });
  assert.ok(idx.known.get('cached').declared.has('hidden'));
  assert.ok(!idx.symbols.has('stale'));
});

// ── the command line ──────────────────────────────────────────────────────────

test('the CLI names each imported library with the names read, and fails on the invented one', () => {
  const dir = project({
    whole: pkg('whole', { 'index.d.ts': 'export declare const known: 1;\n' }),
    bare: { 'package.json': { name: 'bare', version: '1.0.0' } },
    unused: pkg('unused', { 'index.d.ts': 'export declare const other: 1;\n' }),
  });
  execFileSync('git', ['init', '-q'], { cwd: dir });
  fs.writeFileSync(path.join(dir, 'answer.md'), fence("import { known, invented } from 'whole';", "import { x } from 'bare';"));
  const run = spawnSync(process.execPath, [path.join(ROOT, 'gen-context.js'), 'verify', 'answer.md'], { cwd: dir, encoding: 'utf8' });
  assert.strictEqual(run.status, 1, run.stdout + run.stderr);
  assert.ok(/Not exported by whole@1\.2\.3: invented/.test(run.stdout), run.stdout);
  assert.ok(/whole@1\.2\.3: 1 name indexed/.test(run.stdout), run.stdout);
  assert.ok(/bare@1\.0\.0: no readable types/.test(run.stdout), run.stdout);
  assert.ok(!/unused@/.test(run.stdout), 'a library the answer does not import is not listed');
  assert.ok(/not checked: .*named imports from bare/.test(run.stdout), run.stdout);
});

for (const dir of made) { try { fs.rmSync(dir, { recursive: true, force: true }); } catch (_) {} }
console.log(`\nverify-library-imports: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
