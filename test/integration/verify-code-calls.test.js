'use strict';

/**
 * #989 — a call to a function that exists nowhere passed `verify` whenever it sat in a
 * code block. Such calls are now listed, and are not counted as issues.
 *
 * Every "left alone" case also plants one call that really is undefined and asserts the
 * list is exactly that, so a reader that lists nothing cannot pass.
 *
 * Run: node test/integration/verify-code-calls.test.js
 */

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '../..');
const SCRIPT = path.join(ROOT, 'gen-context.js');
const guard = require(path.join(ROOT, 'src', 'verify', 'hallucination-guard'));

let passed = 0;
let failed = 0;
function test(name, fn) {
  try { fn(); console.log(`  PASS  ${name}`); passed++; }
  catch (err) { console.log(`  FAIL  ${name}\n        ${err.message}`); failed++; }
}

const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'sigmap-codecalls-'));
const home = fs.mkdtempSync(path.join(os.tmpdir(), 'sigmap-codecalls-home-'));
const write = (rel, text) => {
  fs.mkdirSync(path.dirname(path.join(repo, rel)), { recursive: true });
  fs.writeFileSync(path.join(repo, rel), text);
  return rel;
};
const env = { ...process.env, HOME: home, USERPROFILE: home };
const sigmap = (...args) => spawnSync(process.execPath, [SCRIPT, ...args], { cwd: repo, encoding: 'utf8', env, timeout: 120000 });

write('package.json', '{"name":"t","version":"1.0.0"}');
write('src/app.js', [
  'function parseUser(input) { return log(input); }',
  'function log(x) { trackEvent(x); return x; }',
  'function summarizeOrders(list) { return list.length; }',
  'module.exports = { parseUser, summarizeOrders };',
].join('\n') + '\n');
write('tools/load.py', 'def load_orders(path):\n    return path\n');
write('gen-context.config.json', '{"srcDirs":["src","tools"]}');
const built = sigmap();
assert.strictEqual(built.status, 0, built.stderr);

const fence = (lang, ...lines) => ['```' + lang, ...lines, '```'].join('\n');
const run = (answer, opts) => guard.verify(answer, repo, opts);
const listed = (res) => (res.summary.callsNotFound || []).map((c) => c.name);

test('an undefined call in a code block is listed, and changes neither the issue count nor clean', () => {
  const res = run(fence('ts', 'const user = parseUser(1);', 'totallyFakeFunction123(1, 2);'));
  assert.deepStrictEqual(listed(res), ['totallyFakeFunction123']);
  assert.strictEqual(res.summary.callsNotFound[0].line, 3);
  assert.deepStrictEqual(res.issues, []);
  assert.strictEqual(res.summary.total, 0);
  assert.strictEqual(res.summary.clean, true);
  assert.strictEqual(res.summary.claims.codeCalls, 2);
});

test('what the repository defines or calls is not listed; a misnamed function is, with the real one suggested', () => {
  const res = run(fence('js', 'parseUser(1);', 'trackEvent(2);', 'summarizeOrder([]);'));
  assert.deepStrictEqual(listed(res), ['summarizeOrder']);
  assert.ok(/summarizeOrders/.test(res.summary.callsNotFound[0].suggestion || ''), res.summary.callsNotFound[0].suggestion);
});

test('names the answer declares, imports, takes, assigns or reads some other way are left alone', () => {
  const res = run(fence('ts',
    "import { fromImport } from './x';",
    'const { destructured } = require(\'./y\');',
    'let assigned = null;',
    'function declared(callback) { callback(); }',
    'class Declared2 { render() { return 1; } save(value: string): void {} }',
    'const options = { onDone: null };',
    'api.fetchThing();',
    'this.#hidden();',
    'interface Store { persist(value: string); }',
    'fromImport(); destructured(); assigned(); declared(); new Declared2(); render(); save("a"); onDone(); fetchThing(); hidden(); persist(1);',
    'missingHelper();'));
  assert.deepStrictEqual(listed(res), ['missingHelper']);
});

test('language and standard-library names, short names and placeholders are left alone', () => {
  const js = run(fence('js', 'setTimeout(x); new Map(); readFileSync(p); fn(); cb(); doSomething(); yourHandler(); getComputedStyle(el); missingHelper();'));
  assert.deepStrictEqual(listed(js), ['missingHelper']);
  const py = run(fence('python', 'print(len(x))', 'b64encode(x)', 'raise ValueError(x)', 'd = defaultdict(list)', 'missing_helper()'));
  assert.deepStrictEqual(listed(py), ['missing_helper']);
});

test('keywords written against their parentheses are not calls', () => {
  const js = run(fence('js', 'while(ready) step.next();', 'const t = typeof(value);', 'missingHelper();'));
  assert.deepStrictEqual(listed(js), ['missingHelper']);
  const py = run(fence('python', 'total = not(ready)', 'assert(total)', 'missing_helper()'));
  assert.deepStrictEqual(listed(py), ['missing_helper']);
});

test('strings, comments, template literals and prose inside JSX are not calls', () => {
  const res = run(fence('tsx',
    '// commentedOut()',
    "const a = 'inString()';",
    'const b = `in ${template()} literal`;',
    'const c = <p>Delete item(s) now, Total (USD)</p>;',
    'missingHelper();'));
  assert.deepStrictEqual(listed(res), ['missingHelper']);
});

test('calls are read with callback arguments, in a ternary branch and with nested type arguments', () => {
  const res = run(fence('ts',
    'runMissing(async (item) => { await item; });',
    'const v = ok ? pickMissing(a) : a;',
    'const s = createMissing<Map<string, Array<number>>>();',
    'const m = makeMissing<{',
    '  count: number;',
    '}>();'));
  assert.deepStrictEqual(listed(res), ['runMissing', 'pickMissing', 'createMissing', 'makeMissing']);
});

test('Python: defined, imported and lambda names are left alone, and a wildcard import silences Python only', () => {
  const body = ['from x import imported_one', 'def local_one(handler):', '    handler()', 'key = lambda item: item', 'local_one(imported_one())', 'key(1)', 'load_orders("a")', 'missing_helper()'];
  assert.deepStrictEqual(listed(run(fence('python', ...body))), ['missing_helper']);
  const wild = run(fence('python', 'from tkinter import *', 'missing_widget()') + '\n' + fence('js', 'missingHelper();'));
  assert.deepStrictEqual(listed(wild), ['missingHelper']);
  assert.strictEqual(wild.summary.wildcardImport, true);
});

test('only JavaScript, TypeScript and Python blocks are read, indented ones too; other blocks can still declare a name', () => {
  const answer = [
    fence('', 'untaggedCall()', 'function declaredElsewhere'),
    fence('bash', 'shellThing()'),
    '1. a step',
    '   ' + fence('ts', 'indentedMissing();', 'declaredElsewhere();').split('\n').join('\n   '),
  ].join('\n\n');
  assert.deepStrictEqual(listed(run(answer)), ['indentedMissing']);
});

test('a name already reported from prose is an issue once and is not listed again', () => {
  const res = run('Call `ghostHelper()` first.\n\n' + fence('js', 'ghostHelper();'));
  assert.deepStrictEqual(res.issues.map((i) => `${i.type}:${i.value}`), ['fake-symbol:ghostHelper']);
  assert.deepStrictEqual(listed(res), []);
});

test('the command line lists them, keeps exit 0, and prints no all-clear', () => {
  write('only.md', fence('js', 'parseUser(1);', 'missingHelper();') + '\n');
  const r = sigmap('verify', 'only.md');
  assert.strictEqual(r.status, 0, r.stdout + r.stderr);
  assert.ok(/⚠ only\.md — no issues, but 1 call in code was not found/.test(r.stdout), r.stdout);
  assert.ok(/not counted as issues\):\n\s+L3\s+missingHelper\(\)/.test(r.stdout), r.stdout);
  assert.ok(!/✓/.test(r.stdout), r.stdout);
  assert.ok(/2 calls in code/.test(r.stdout) && /calls in JavaScript|untagged or other-language/.test(r.stdout), r.stdout);

  const json = JSON.parse(sigmap('verify', 'only.md', '--json').stdout);
  assert.deepStrictEqual(json.summary.callsNotFound.map((c) => c.name), ['missingHelper']);
  assert.strictEqual(json.summary.total, 0);
});

test('a run with issues still exits 1 and lists the calls under them', () => {
  write('both.md', 'Edit `src/ghost.js`.\n\n' + fence('js', 'missingHelper();') + '\n');
  const r = sigmap('verify', 'both.md');
  assert.strictEqual(r.status, 1, r.stdout);
  assert.ok(/✗ both\.md — 1 issue found/.test(r.stdout) && /missingHelper\(\)/.test(r.stdout), r.stdout);
});

test('the HTML and Markdown reports show the list and are not green', () => {
  const { renderReportHtml, renderReportMarkdown } = require(path.join(ROOT, 'src', 'format', 'verify-report'));
  const res = run(fence('js', 'missingHelper();'));
  const html = renderReportHtml({ file: 'a.md', ...res });
  assert.ok(/banner-amber/.test(html) && !/class="banner banner-green"/.test(html) && /missingHelper\(\)/.test(html), 'html');
  assert.ok(!/Nothing to report/.test(html), 'no all-clear sentence');
  const md = renderReportMarkdown({ file: 'a.md', ...res });
  assert.ok(/⚠️/.test(md) && !/✅/.test(md) && /missingHelper\(\)/.test(md), md);
});

test('verify_suggestion reads a snippet with no fence as code, and leaves prose alone', () => {
  const { rawLanguage } = require(path.join(ROOT, 'src', 'verify', 'code-calls'));
  assert.strictEqual(rawLanguage('const a = parseUser(1);\nmissingHelper(a);'), 'js');
  assert.strictEqual(rawLanguage('def go(x):\n    return missing_helper(x)'), 'py');
  assert.strictEqual(rawLanguage('You should call missingHelper(a) before saving.\nThen restart the server.'), null);
  assert.strictEqual(rawLanguage(fence('js', 'a();')), null);

  const { verifySuggestion } = require(path.join(ROOT, 'src', 'mcp', 'handlers'));
  const out = verifySuggestion({ code: 'const a = parseUser(1);\nmissingHelper(a);\n' }, repo);
  assert.ok(/⚠ No issues, but 1 call in code was not found\./.test(out) && /L2\s+missingHelper\(\)/.test(out), out);
  assert.ok(!/Grounded —/.test(out), out);
  const fine = verifySuggestion({ code: 'const a = parseUser(1);\n' }, repo);
  assert.ok(/✓ Grounded/.test(fine), fine);
});

fs.rmSync(repo, { recursive: true, force: true });
fs.rmSync(home, { recursive: true, force: true });
console.log(`\nverify-code-calls: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
