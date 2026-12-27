'use strict';

/**
 * Differential test: the overlay key rule (`_validKey`, rewritten to scan characters instead of
 * allocating `split('/')` per key) must accept exactly the keys the original rule accepted.
 *
 * The reference below is the original implementation, kept verbatim. The production rule is
 * reached through the public path: every candidate key is written into one overlay file, and
 * `load()` returns the keys the store accepts. (A malformed key does not stop the other entries
 * from loading, so one file covers every case.)
 *
 * Intended behaviour, both before and after the rewrite: a key is a '/'-separated path, rejected
 * when it is empty, absolute, drive-prefixed, or has an empty or '..' segment. Backslashes and
 * control characters are not separators and are accepted inside a segment. Those are kept on
 * purpose and pinned below, so a later change to them is a visible decision.
 *
 * The random inputs come from a fixed seed, so a failure reproduces exactly.
 */

const { test } = require('node:test');
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const overlay = require('../../src/cache/overlay.js');

// ── reference: the original rule, verbatim (rev before the character scan) ──

function legacyValidKey(rel) {
  if (typeof rel !== 'string' || rel.length === 0 || rel.startsWith('/') || /^[A-Za-z]:/.test(rel)) return false;
  return !rel.split('/').some((seg) => seg === '..' || seg === '');
}

// ── input generation ────────────────────────────────────────────────────────

const SEED = 0x5EED;

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const TARGETED = [
  // ordinary repository-relative paths
  'src/a.js', 'src/deep/nested/file.ts', 'README.md', 'a', 'a/b/c/d/e/f',
  // Unicode and spaces
  'src/café/naïve.ts', 'docs/日本語/ファイル.md', 'emoji/😀/x.js', 'with space/file name.ts', ' leading/space', 'trailing /space ',
  // unusual filenames
  '-rf', '~tilde', '.hidden/x', 'a/.hidden', '...', '....', 'a/...', '.', 'a/.', './a', 'a/./b',
  // Windows separators (not separators for this rule, in either version)
  'src\\a.ts', 'C:\\x', '..\\escape', 'a\\..\\b',
  // empty, malformed
  '', '/', '//', 'a//b', 'a/', '/a', '//a', 'a///b',
  // parent-directory traversal
  '..', '../a', 'a/..', 'a/../b', 'a/b/../../c', '../../etc/passwd', 'a/..b', 'a../b',
  // absolute and drive-prefixed
  '/abs/path', '/', 'C:/x', 'c:/x', 'C:', 'z:', 'C:x', '1:/x', 'a:/b',
  // control characters (accepted inside a segment in both versions)
  'a\u0000b', 'a\nb', 'a/b\tc', '\u0001', 'a/\u001f/b', 'a\u007fb',
  // very long keys
  'x'.repeat(10000), 'a/'.repeat(3000) + 'x', 'a/'.repeat(3000),
];

function exhaustive(alphabet, maxLen) {
  const out = [''];
  let frontier = [''];
  for (let len = 1; len <= maxLen; len++) {
    const next = [];
    for (const s of frontier) for (const ch of alphabet) next.push(s + ch);
    out.push(...next);
    frontier = next;
  }
  return out;
}

function randomKeys(count, seed) {
  const rnd = mulberry32(seed);
  const alphabet = ['.', '.', '/', '/', 'a', 'b', 'Z', ' ', '\\', ':', 'é', '\u0001', '-'];
  const out = [];
  for (let i = 0; i < count; i++) {
    const len = Math.floor(rnd() * 41);
    let s = '';
    for (let j = 0; j < len; j++) s += alphabet[Math.floor(rnd() * alphabet.length)];
    out.push(s);
  }
  return out;
}

// ── harness ─────────────────────────────────────────────────────────────────

/** The keys the production rule accepts, read through overlay.load() from one overlay file. */
function acceptedBy(keys) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sigmap-validkey-'));
  try {
    fs.mkdirSync(path.join(dir, '.context'), { recursive: true });
    const entries = {};
    for (const k of keys) entries[k] = { at: 1, sigs: [] };
    fs.writeFileSync(path.join(dir, '.context', 'overlay.json'), JSON.stringify({ schema: overlay.SCHEMA, entries }));
    return new Set(overlay.load(dir).keys());
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

function compare(label, keys) {
  const unique = [...new Set(keys)];
  const accepted = acceptedBy(unique);
  const mismatches = [];
  for (const k of unique) {
    const want = legacyValidKey(k);
    const got = accepted.has(k);
    if (want !== got) mismatches.push({ key: k, legacy: want, current: got });
  }
  assert.deepStrictEqual(mismatches.slice(0, 5), [], `${label}: ${mismatches.length} disagreement(s)`);
  return unique.length;
}

// ── tests ───────────────────────────────────────────────────────────────────

test('the reference itself matches the documented intent on the pinned cases', () => {
  for (const ok of ['src/a.js', 'src/café/naïve.ts', '...', 'a/.hidden', 'src\\a.ts', 'a\u0000b', '.', 'x'.repeat(10000)]) {
    assert.strictEqual(legacyValidKey(ok), true, JSON.stringify(ok));
  }
  for (const bad of ['', '/', '/abs', '//x', 'a//b', 'a/', '..', '../a', 'a/../b', 'C:/x', 'c:', 'C:x']) {
    assert.strictEqual(legacyValidKey(bad), false, JSON.stringify(bad));
  }
});

test('ordinary, Unicode, spaces, unusual names, Windows separators, control characters and long keys agree with the original rule', () => {
  const n = compare('targeted', TARGETED);
  assert.ok(n >= TARGETED.length - 1);
});

test('every string over {".", "/", "a"} up to length 7 agrees with the original rule', () => {
  compare('exhaustive ./a', exhaustive(['.', '/', 'a'], 7));
});

test('every string over a nine-character alphabet of separators, dots, letters, colon, backslash, space and control up to length 4 agrees', () => {
  compare('exhaustive mixed', exhaustive(['.', '/', 'a', '\\', ':', ' ', 'é', '\u0001', 'C'], 4));
});

test('5,000 seeded random strings (seed 0x5EED, reproducible) agree with the original rule', () => {
  const n = compare(`random seed 0x${SEED.toString(16)}`, randomKeys(5000, SEED));
  assert.ok(n > 4000, `expected most random keys to be distinct, got ${n}`);
});

test('inside a longer path, only a ".." or empty segment is rejected, by both rules', () => {
  // A regression guard for the scan's segment-length check (lengths 1, 2 and 3 next to separators).
  const rejected = ['a/../b', 'a/..', '..//a'];
  const accepted = ['a/./b', 'a/..x/b', 'a/x../b', 'a/.../b'];
  const got = acceptedBy([...rejected, ...accepted]);
  for (const k of rejected) assert.deepStrictEqual([legacyValidKey(k), got.has(k)], [false, false], k);
  for (const k of accepted) assert.deepStrictEqual([legacyValidKey(k), got.has(k)], [true, true], k);
});
