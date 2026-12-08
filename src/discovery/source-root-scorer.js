'use strict';

const fs   = require('fs');
const path = require('path');
const { git } = require('../util/git');
const { swallow } = require('../util/swallow');

const CODE_EXTS = new Set([
  '.js','.mjs','.cjs','.ts','.tsx','.jsx',
  '.py','.rb','.go','.rs','.java','.kt',
  '.cs','.cpp','.c','.h','.m','.mm','.swift','.dart','.scala','.php','.lua',
  '.ps1','.psm1','.psd1',
  // Elixir and GDScript were detected as languages (`language-detector`) but not
  // counted as code here, so a directory of nothing but `.ex` or `.gd` scored
  // zero and was dropped: phoenix resolved to its JavaScript, godot to nothing (#900).
  '.ex','.exs','.gd',
]);

const AUTO_SKIP = new Set([
  'node_modules','dist','build','.git','.next','.nuxt','vendor',
  'DerivedData','Pods','target','coverage','__pycache__','.venv','venv',
  '.build','Carthage','storybook-static','.gradle','bin','obj','.vs',
]);

const PENALTY_DIRS = new Set([
  'test','tests','spec','__tests__','e2e','docs','doc','docs-vp',
  'examples','example','fixtures','mocks','__mocks__','demo','samples','migrations',
  'benchmarks','scripts',
  // `testdata` is Go's fixture convention and the go tool ignores it outright.
  // Without it here, a flat Go layout selected `testdata` as a source root
  // while the module root — holding every file that answers a question — was
  // never even a candidate (#805).
  'testdata','test-data','__fixtures__','snapshots','__snapshots__',
]);

// Matches a JVM source root anywhere in a path, for any SOURCE SET.
//
// Two separate misses were hiding behind the original anchored `src/main/...`
// form. It never matched `<module>/src/main/kotlin`, the standard Gradle
// multi-module layout, so every module in a 27-module build scored 0. And it
// assumed the source set is always called `main`, which Kotlin Multiplatform
// has not been true of for years — okhttp's core keeps 307 files under
// `okhttp/src/jvmMain/kotlin` and `src/androidMain/kotlin`.
//
// Test source sets (`src/test`, `src/commonTest`, `src/androidHostTest`) are
// excluded here; they are indexed separately and must not become src roots.
const JVM_PATH_PATTERN = /(^|\/)(app\/)?src\/(?!.*[Tt]est)[A-Za-z0-9_]+\/(java|kotlin|scala)$/;

const ROOT_ENTRYPOINTS = {
  go:         ['main.go'],
  python:     ['app.py','main.py','wsgi.py','asgi.py'],
  javascript: ['index.js','server.js','app.js'],
  typescript: ['index.ts','main.ts'],
  rust:       [],
  php:        ['index.php'],
};

function getRecentlyChangedDirs(cwd) {
  try {
    const out = git(['log', '--name-only', '--format=', 'HEAD~10'], { cwd, timeout: 3000 }).toString();
    return new Set(out.split('\n').filter(Boolean).map(f => f.split('/')[0]));
  } catch { return new Set(); }
}

/**
 * Code files in a whole subtree, walking at most `TREE_COUNT_DEPTH` levels, skipping vendor and
 * build directories, dot directories and NESTED REPOSITORIES (a vendored or cloned repo is not
 * this repo's source). `activerecord/` in Rails keeps its code at `lib/active_record/…`, three
 * levels down: the two-level sample this replaced counted a handful of its 1,143 files, scored
 * the directory 0 and never offered it as a root (#997).
 */
const TREE_COUNT_DEPTH = 8;
function countTreeCode(dir, depth = 0) {
  if (depth > TREE_COUNT_DEPTH) return 0;
  let entries;
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch (_) { return 0; }
  if (depth > 0 && entries.some((e) => e.name === '.git')) return 0; // a repository of its own
  let n = 0;
  for (const e of entries) {
    if (e.isFile()) { if (CODE_EXTS.has(path.extname(e.name).toLowerCase())) n++; }
    else if (e.isDirectory() && !AUTO_SKIP.has(e.name) && !e.name.startsWith('.')) n += countTreeCode(path.join(dir, e.name), depth + 1);
  }
  return n;
}

/**
 * The code a candidate holds, as the score reads it: the whole subtree, except in a directory the
 * scorer treats as noise by name — `docs/`, `examples/`, `tests/`, `documentation-website/` — which is
 * counted as before, two levels deep. The flat -3.0 penalty was tuned against that count; a full-depth
 * count lifts such a directory above zero and makes it a root, which the tree-wide count was never
 * meant to do (flask took `examples`, libuv `docs`, exposed `documentation-website`, and the index
 * grew files nobody asks about).
 *
 * A CONTAINER is counted that way too: a candidate that holds other candidates (`packages/` over
 * `packages/a`, `src/` over `src/test/java`, `okhttp/` over its source sets). Its full-depth count
 * outscores its members and the parent-wins dedupe then replaces them with it, so a JS monorepo
 * resolved to `packages` and a module to its own directory, tests and docs included. So is a dot
 * directory (`.github`, `.yarn`, `.configs`): tooling, which rust-analyzer's `.github` was made a root
 * for once its scripts were counted to the bottom.
 */
const DOCS_LIKE = /^(docs?|documentation)([-_.].*)?$/i;
function sourceFileCountFor(dirName, fullPath, frameworkSrcDirs, container) {
  const lower = dirName.toLowerCase();
  const noise = (PENALTY_DIRS.has(lower) || DOCS_LIKE.test(lower)) && !(frameworkSrcDirs && frameworkSrcDirs.has(dirName));
  const dotted = dirName.split('/').some((seg) => seg.startsWith('.'));
  return noise || container || dotted ? _countSourceFiles(fullPath, 2) : countTreeCode(fullPath);
}

function scoreCandidate(dirName, fullPath, context, precounted) {
  const { frameworks, languages, recentDirs, frameworkSrcDirs, entrypoints, frameworkPenalties } = context;

  // Auto-skip noise
  if (AUTO_SKIP.has(dirName)) return -99;
  if (!fs.existsSync(fullPath)) return -99;

  let score = 0;

  // JVM paths (Java, Kotlin, Scala) get highest priority: +5.0
  if (JVM_PATH_PATTERN.test(dirName)) score += 5.0;

  // Framework match: +3.0 if this dir is in the framework's srcDirs
  if (frameworkSrcDirs.has(dirName)) score += 3.0;

  // Count source files (the resolver passes the count it already took)
  const sourceFileCount = typeof precounted === 'number' ? precounted : sourceFileCountFor(dirName, fullPath, frameworkSrcDirs);
  const density = Math.min(1.0, sourceFileCount / 10);

  // Language density: +2.5
  score += density * 2.5;

  // Symbol density: +2.0 if ≥3 source files
  if (sourceFileCount >= 3) score += 2.0;

  // Entrypoint: +1.5 if a known entrypoint lives in this dir
  if ((entrypoints || []).some(ep => ep.startsWith(dirName + '/'))) score += 1.5;

  // Manifest proximity: +1.0 if a manifest file is in this dir
  if (fs.existsSync(path.join(fullPath, 'package.json')) ||
      fs.existsSync(path.join(fullPath, 'go.mod')) ||
      fs.existsSync(path.join(fullPath, 'Cargo.toml')) ||
      fs.existsSync(path.join(fullPath, 'pom.xml'))) {
    score += 1.0;
  }

  // Git activity bonus: +2.0 if recently committed files exist here
  if (recentDirs.has(dirName)) score += 2.0;

  // Noise penalty: -3.0 (unless directory is in framework's srcDirs)
  if (PENALTY_DIRS.has(dirName.toLowerCase()) && !frameworkSrcDirs.has(dirName)) score -= 3.0;

  // Framework penalty dirs
  if ((frameworkPenalties || []).includes(dirName)) score -= 3.0;

  return Math.round(score * 100) / 100;
}

function _countSourceFiles(dir, depth) {
  if (depth <= 0) return 0;
  let count = 0;
  try {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (e.isFile() && CODE_EXTS.has(path.extname(e.name).toLowerCase())) count++;
      else if (e.isDirectory() && depth > 1) count += _countSourceFiles(path.join(dir, e.name), depth - 1);
    }
  } catch (err) { swallow(err, 'discovery/source-root-scorer.js:sourceFileCountFor'); }
  return count;
}

module.exports = { scoreCandidate, countTreeCode, sourceFileCountFor, getRecentlyChangedDirs, ROOT_ENTRYPOINTS, JVM_PATH_PATTERN, CODE_EXTS, AUTO_SKIP, PENALTY_DIRS };
