'use strict';

/**
 * #1100 — the PHP extractor listed a method only when it started with `public` or
 * `protected`, and listed functions that exist only inside strings and heredocs.
 *
 * Run: node test/integration/php-method-listing.test.js
 */

const assert = require('assert');
const path = require('path');

const { extract } = require(path.resolve(__dirname, '../../src/extractors/php.js'));

let passed = 0;
let failed = 0;
function test(name, fn) {
  try { fn(); console.log(`  PASS  ${name}`); passed++; }
  catch (err) { console.log(`  FAIL  ${name}\n        ${err.message}`); failed++; }
}

const php = (...lines) => ['<?php', ...lines].join('\n') + '\n';
const names = (sigs) => sigs.map((s) => (s.match(/function (\w+)\(/) || [])[1]).filter(Boolean);
const sig = (sigs, start) => sigs.find((s) => s.trim().startsWith(start));

test('modifiers in any order, and no visibility, are listed; private and _names are not', () => {
  const out = extract(php(
    'namespace App;', '', 'final class Repo extends \\Base\\Model', '{',
    '    function implicitPublic($a) { return 1; }',
    '    final public function finalFirst() {}',
    '    public static function statFirst() {}',
    '    static public function statOrder() {}',
    '    static function bareStatic() {}',
    '    abstract protected function abs();',
    '    public function &byReference() {}',
    '    private function hidden() {}',
    '    final private static function alsoHidden() {}',
    '    public function __construct() {}',
    '    public function normal(): string { return "function fakeInString() {}"; }',
    '}', '', "enum Suit: string { case Hearts = 'h'; }",
  ));
  assert.deepStrictEqual(names(out), ['implicitPublic', 'finalFirst', 'statFirst', 'statOrder', 'bareStatic', 'abs', 'byReference', 'normal']);
  for (const s of ['static function statFirst', 'static function statOrder', 'static function bareStatic']) assert.ok(sig(out, s), s);
  assert.ok(sig(out, 'enum Suit'), out.join('\n'));
});

test('nothing inside a multi-line string, heredoc, nowdoc or comment is listed', () => {
  const out = extract(php(
    'class S {',
    '    public function real() {',
    '        $x = <<<TXT', '    public function insideHeredoc() {}', 'class InHeredoc {', 'TXT;',
    "        $y = <<<'NOW'", '    function insideNowdoc() { }', 'NOW;',
    '        return "', '    public function insideString() {}', '";',
    '    }',
    '    /*', '    public function inComment() {}', '    */',
    "    # public function inHashComment() { 'unclosed",
    '    public function after() {}',
    '}',
    "$z = '", 'function insideTopLevelString() {', "';",
    'function realTop() {}',
  ));
  assert.deepStrictEqual(names(out), ['real', 'after', 'realTop']);
  assert.ok(!sig(out, 'class InHeredoc'), out.join('\n'));
});

test('a brace inside a string does not move a class or function end line', () => {
  const out = extract(php(
    'class Braces', '{', '    public function open() {', '        return "}}}";', '    }', "    public function close() { return '{{{'; }", '}',
    '', 'function top() {', '    $a = <<<END', '}', 'END;', '    return $a;', '}',
  ));
  assert.strictEqual(sig(out, 'class Braces'), 'class Braces  :2-8');
  assert.strictEqual(sig(out, 'function top'), 'function top()  :10-15');
});

test('anonymous class methods stay listed; a nested bare function is not a member', () => {
  const out = extract(php(
    'class Caster', '{', '    public static function make() {',
    '        function helper() {}',
    '        return new class implements Casts {',
    '            public function get($model) {}',
    '            protected function set($model) {}',
    '        };', '    }', '}',
  ));
  assert.deepStrictEqual(names(out), ['make', 'get', 'set']);
});

test('inline HTML is not read as code, and the PHP after it still is', () => {
  const out = extract([
    "<p>Don't parse this: function inHtml() {}</p>",
    "<?php function first($a) { return $a; } ?>",
    "<a title='x'>it's HTML { </a>",
    '<?php', 'class Later {', '    public function run() {}', '}',
  ].join('\n'));
  assert.deepStrictEqual(names(out).sort(), ['first', 'run']);
  assert.ok(sig(out, 'class Later'), out.join('\n'));
});

test('attributes are code, and an unmatched quote does not swallow the rest', () => {
  const out = extract(php(
    'class A {', '    #[\\ReturnTypeWillChange]', "    #[Route('/x', methods: ['GET'])]", '    public function attributed() {}', '}',
    "// fine: don't", "$broken = 'never closed", 'function stillSeen() {}',
  ));
  assert.deepStrictEqual(names(out), ['attributed', 'stillSeen']);
});

test('a file opened with the short tag `<?` is code, also when a later `<?=` or `<?php` follows', () => {
  const body = ['class Old {', '    public function a() {}', '}', '?>'];
  for (const later of ['<div><?= $x ?></div>', '<?php echo 1; ?>']) {
    const out = extract(['<?', ...body, later].join('\n'));
    assert.ok(sig(out, 'class Old'), `${later}: ${out.join('\n')}`);
    assert.deepStrictEqual(names(out), ['a'], later);
  }
  // HTML between the tags is still not code
  const mixed = extract(['<?', 'class A { public function one() {} }', '?>', '<p>function inHtml() {}</p>', '<?php', 'class B { public function two() {} }'].join('\n'));
  assert.deepStrictEqual(names(mixed), ['one', 'two']);
});

test('an XML declaration is not an opening tag', () => {
  const out = extract(['<?xml version="1.0" encoding="UTF-8"?>', '<root>function inXml() {}</root>', '<?php', 'class Real { public function go() {} }'].join('\n'));
  assert.deepStrictEqual(names(out), ['go']);
  assert.ok(sig(out, 'class Real'), out.join('\n'));
});

console.log(`\nphp-method-listing: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
