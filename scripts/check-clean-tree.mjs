#!/usr/bin/env node
/**
 * A test run must not change the checkout (#1102).
 *
 *   node scripts/check-clean-tree.mjs --save   # before the tests: remember the tree
 *   node scripts/check-clean-tree.mjs          # after them: fail if anything changed
 *
 * Compared with what `--save` remembered, so a developer's uncommitted work is not a
 * failure, and a test that rewrites an already-edited file still is. With nothing saved
 * the tree has to be clean. Ignored files do not count. `--root <dir>` checks another
 * repository (the test uses it).
 */

import { execFileSync } from 'child_process';
import { createHash } from 'crypto';
import { readFileSync, writeFileSync, existsSync, rmSync, statSync } from 'fs';
import { join, resolve } from 'path';
import { fileURLToPath } from 'url';

const args = process.argv.slice(2);
const rootIdx = args.indexOf('--root');
const ROOT = rootIdx !== -1 ? resolve(args[rootIdx + 1]) : fileURLToPath(new URL('..', import.meta.url));
const git = (...a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 26 });
// kept inside .git, so the record itself can never show up as a change
const STATE = resolve(ROOT, git('rev-parse', '--git-path', 'sigmap-clean-tree.json').trim());

/** path → what is there, for every file `git status` mentions. */
function snapshot() {
  const entries = git('status', '--porcelain', '-z', '--untracked-files=all', '--no-renames').split('\0').filter(Boolean);
  const out = {};
  for (const entry of entries) {
    const status = entry.slice(0, 2);
    const path = entry.slice(3);
    const full = join(ROOT, path);
    let content = 'absent';
    try { if (statSync(full).isFile()) content = createHash('sha1').update(readFileSync(full)).digest('hex'); } catch { /* deleted */ }
    out[path] = `${status} ${content}`;
  }
  return out;
}

if (args.includes('--save')) {
  writeFileSync(STATE, JSON.stringify(snapshot()));
  console.log('[clean-tree] remembered the tree as it is');
  process.exit(0);
}

const before = existsSync(STATE) ? JSON.parse(readFileSync(STATE, 'utf8')) : {};
const after = snapshot();
const changed = [...new Set([...Object.keys(before), ...Object.keys(after)])].filter((p) => before[p] !== after[p]).sort();
rmSync(STATE, { force: true });
if (changed.length) {
  console.error('[clean-tree] FAIL: the checkout changed while the checks ran');
  for (const p of changed) console.error(`  ✗ ${p}  (${(after[p] || 'back to unchanged').split(' ')[0].trim() || 'changed'})`);
  console.error('  A test or script wrote into the repository. Point it at a temporary directory.');
  process.exit(1);
}
console.log('[clean-tree] OK: nothing in the checkout changed');
