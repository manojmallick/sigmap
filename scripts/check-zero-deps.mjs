#!/usr/bin/env node
/**
 * The zero-dependency rule, enforced (#1102).
 *
 *   node scripts/check-zero-deps.mjs                # this checkout
 *   node scripts/check-zero-deps.mjs --root <dir>   # another one (the test uses it)
 *
 * Fails when a manifest declares a dependency that would be installed with the package,
 * or a shipped module requires or imports something that is neither a Node built-in nor
 * a file of this project. "Shipped" is package.json `files`. A specifier built at run
 * time is not judged; only one written out as a string.
 */

import { readFileSync, readdirSync, statSync } from 'fs';
import { join, relative, resolve } from 'path';
import { createRequire, builtinModules } from 'module';
import { fileURLToPath } from 'url';

const HERE = fileURLToPath(new URL('..', import.meta.url));
const rootIdx = process.argv.indexOf('--root');
const ROOT = rootIdx !== -1 ? resolve(process.argv[rootIdx + 1]) : HERE;
const { maskCode } = createRequire(import.meta.url)(join(HERE, 'src', 'extractors', 'scan.js'));

const INSTALLED_KEYS = ['dependencies', 'optionalDependencies', 'peerDependencies', 'bundledDependencies', 'bundleDependencies'];
const BUILTINS = new Set(builtinModules);

const walk = (path) => {
  let stat;
  try { stat = statSync(path); } catch { return []; }
  if (stat.isFile()) return [path];
  return readdirSync(path).filter((n) => n !== 'node_modules').flatMap((n) => walk(join(path, n)));
};

const manifest = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
const shipped = (manifest.files || []).flatMap((entry) => walk(join(ROOT, entry)));
const problems = [];

for (const file of [join(ROOT, 'package.json'), ...shipped.filter((f) => /[\\/]package\.json$/.test(f))]) {
  const declared = JSON.parse(readFileSync(file, 'utf8'));
  for (const key of INSTALLED_KEYS) {
    const value = declared[key];
    const names = Array.isArray(value) ? value : Object.keys(value || {});
    if (names.length) problems.push(`${relative(ROOT, file)}: ${key} declares ${names.join(', ')}`);
  }
}

const allowed = (spec) => /^(?:\.|\/|node:)/.test(spec) || BUILTINS.has(spec) || BUILTINS.has(spec.split('/')[0]);
// Found in the code with strings and comments blanked, so an example inside a string is
// not a require; the specifier itself is then read from the source at that place.
const SITES = [
  /\brequire\s*\(/g,
  /\bimport\s*\(/g,
  /(?:^|[;\n])\s*(?:import|export)\b[^;()'"`]*?\bfrom\b/g,
  /(?:^|[;\n])[ \t]*import\b/g, // `import 'x'`: only a quote right after it counts
];

let modules = 0;
for (const file of shipped.filter((f) => /\.[cm]?js$/.test(f))) {
  modules++;
  const source = readFileSync(file, 'utf8');
  const code = maskCode(source, { js: true });
  const seen = new Set();
  for (const site of SITES) {
    site.lastIndex = 0;
    let m;
    while ((m = site.exec(code)) !== null) {
      const literal = /^\s*(['"])([^'"\n]+)\1/.exec(source.slice(m.index + m[0].length, m.index + m[0].length + 300));
      if (!literal || allowed(literal[2])) continue;
      const line = source.slice(0, m.index + m[0].length).split('\n').length;
      const key = `${line}:${literal[2]}`;
      if (!seen.has(key)) problems.push(`${relative(ROOT, file)}:${line} needs "${literal[2]}", which is not a Node built-in`);
      seen.add(key);
    }
  }
}

if (problems.length) {
  console.error('[zero-deps] FAIL');
  for (const p of problems) console.error(`  ✗ ${p}`);
  process.exit(1);
}
console.log(`[zero-deps] OK: no installed dependency declared; ${modules} shipped modules need only Node built-ins and project files`);
