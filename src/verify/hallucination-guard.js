// @ts-check
'use strict';

/**
 * Hallucination Guard — deterministic core (Reliable MVP, v6.15.0).
 *
 * Given the text of an AI answer, flag claims that do not match the repo:
 *   - fake-file      : a referenced path is not on disk
 *   - fake-test-file : a referenced *test* path is not on disk (sub-type)
 *   - fake-import    : a relative import does not resolve; a bare import is
 *                      absent from package.json deps (builtins allow-listed); a
 *                      Python or Go import of the repo's own package does not
 *                      resolve (src/verify/imports.js, #909)
 *   - fake-import-name: a name imported from a repo module that resolves to one
 *                      file, and never occurs in it (#909); or a named import
 *                      from an installed JS/TS library whose declarations were
 *                      read in full and hold no such name (#990)
 *   - fake-symbol    : a called function/class is absent from the symbol index
 *                      and is neither called nor defined anywhere in the source
 *                      (src/verify/source-confirm.js, #914). The calls read are
 *                      backticked ones
 *   - fake-npm-script: `npm run X` where X is not a package.json script
 *
 * Listed apart, and NOT an issue (#989): a bare call in the answer's code that is
 * found nowhere (`summary.callsNotFound`). Real answers and docs call helpers the
 * reader is meant to write, so this is information, not a verdict.
 *
 * Each issue carries a `confidence` (detection certainty) and, where a near
 * match exists, a heuristic `suggestion` ("Did you mean …?"). No network, no
 * LLM. Reuses SigMap primitives (buildSigIndex) but every external dependency
 * is injectable via `opts` so the core stays unit-testable.
 */

const { swallow } = require('../util/swallow');
const fs = require('fs');
const path = require('path');
const parsers = require('./parsers');
const { closestMatch, buildSymbolCandidates, formatSuggestion } = require('./closest-match');
const { buildLibraryIndex } = require('./lib-index');
const { buildArityIndex, extractCallArgCounts, checkArity } = require('./arity');
const { buildImportContext, classifyImport, missingNames } = require('./imports');
const { confirmSymbols } = require('./source-confirm');
const { extractCodeCalls } = require('./code-calls');
const { NODE_NAMES, PY_NAMES } = require('./stdlib-names');

// A path that looks like a test file (JS/TS spec/test, Python test_/_test, or
// a tests/__tests__ directory). Used to flag fake-test-file separately.
const TEST_PATH_RE = /(?:\.(?:test|spec)\.[mc]?[jt]sx?$)|(?:(?:^|\/)__tests__\/)|(?:(?:^|\/)test_[^/]+\.py$)|(?:_test\.py$)|(?:(?:^|\/)tests?\/)/i;
function isTestPath(p) { return TEST_PATH_RE.test(p); }

const NODE_BUILTINS = new Set([
  'fs', 'path', 'os', 'util', 'events', 'stream', 'http', 'https', 'crypto',
  'child_process', 'url', 'querystring', 'assert', 'zlib', 'readline', 'net',
  'tls', 'dns', 'buffer', 'process', 'vm', 'module', 'console', 'timers',
  'string_decoder', 'perf_hooks', 'worker_threads', 'cluster', 'dgram', 'v8',
  'tty', 'repl', 'async_hooks', 'inspector', 'fs/promises', 'path/posix',
  'http2', 'diagnostics_channel',
]);

// Core modules the list above leaves out. They count for imports only: a bare call such
// as `domain()` or `sys()` is still looked up like any other (#989).
const NODE_IMPORT_ONLY = new Set(['constants', 'domain', 'punycode', 'sys', 'trace_events', 'wasi']);

// Core modules that exist only behind the `node:` scheme: `import test from 'node:test'`.
const NODE_PREFIX_ONLY = new Set(['test', 'sqlite', 'sea']);

const PY_BUILTINS = new Set([
  'os', 'sys', 're', 'json', 'math', 'typing', 'collections', 'itertools',
  'functools', 'datetime', 'pathlib', 'subprocess', 'abc', 'dataclasses',
  'enum', 'io', 'time', 'random', 'logging', 'argparse', 'unittest', 'asyncio',
  'copy', 'hashlib', 'threading', 'string', 'csv', 'glob', 'shutil', 'tempfile',
]);

// Language globals live in ./globals as grouped data (#777). The inline list
// this replaced stopped at `encodeURIComponent`, so `structuredClone` — a Node
// and browser global since Node 17 — was reported as a hallucination.
const { LANG_GLOBALS } = require('./globals');

const REL_EXTS = ['', '.js', '.ts', '.tsx', '.jsx', '.mjs', '.cjs', '.json', '.py', '.r', '.R', '.vue'];
const REL_INDEX = ['index.js', 'index.ts', 'index.tsx', 'index.jsx', '__init__.py'];

// Obvious documentation-placeholder imports the model writes in illustrative
// snippets — not real dependency claims. e.g. @scope/utils, some-module, ./local-file.
const PLACEHOLDER_IMPORT_RE = new RegExp([
  '^@(?:scope|org|your-org|my-org|company|example)(?:/|$)', // @scope/utils
  '(?:^|/)(?:some|your|my)-(?:module|package|lib|component|file|dep)(?:$|/)', // some-module
  '(?:^|/)(?:local-file|your-file|my-file|module-name|package-name|your-package|example-package)(?:$|/)',
  '(?:^|/)path/to/', // ./path/to/x
].join('|'), 'i');

/**
 * Build the set of known symbol identifiers from the SigMap signature index,
 * plus `{ name, file, line }` candidates (for closest-match suggestions).
 */
function buildSymbolSet(cwd) {
  const set = new Set();
  let fileKeys = [];
  let symbolCandidates = [];
  let sigIndex = null;
  try {
    const { buildSigIndex } = require('../retrieval/ranker');
    // every signature the index keeps: a symbol past what the ranker reads is still a real one (#982)
    const idx = buildSigIndex(cwd, { full: true });
    sigIndex = idx;
    fileKeys = [...idx.keys()];
    for (const sigs of idx.values()) {
      for (const sig of sigs) {
        const cleaned = String(sig).replace(/\s*:\d+(?:-\d+)?\s*$/, '');
        const ids = cleaned.match(/[A-Za-z_$][\w$]*/g) || [];
        for (const id of ids) set.add(id);
      }
    }
    symbolCandidates = buildSymbolCandidates(idx);
  } catch (_) { swallow(_, 'verify/hallucination-guard buildSymbolSet'); }
  return { set, fileKeys, symbolCandidates, sigIndex };
}

/** Load declared dependency names from package.json. */
function loadDeps(cwd) {
  const deps = new Set();
  let hasPkg = false;
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(cwd, 'package.json'), 'utf8'));
    hasPkg = true;
    for (const k of ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies']) {
      if (pkg[k] && typeof pkg[k] === 'object') {
        for (const name of Object.keys(pkg[k])) deps.add(name);
      }
    }
  } catch (_) { swallow(_, 'verify/hallucination-guard loadDeps'); }
  return { deps, hasPkg };
}

/** Load the set of npm script names declared in package.json. */
function loadScripts(cwd) {
  const scripts = new Set();
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(cwd, 'package.json'), 'utf8'));
    if (pkg.scripts && typeof pkg.scripts === 'object') {
      for (const name of Object.keys(pkg.scripts)) scripts.add(name);
    }
  } catch (_) { swallow(_, 'verify/hallucination-guard loadScripts'); }
  return scripts;
}

/** Default file-existence check: resolve a referenced path against cwd. */
function defaultFileExists(cwd, ref) {
  const clean = ref.replace(/^\.\//, '');
  for (const c of [path.resolve(cwd, clean), path.resolve(cwd, ref)]) {
    try {
      if (fs.existsSync(c)) return true;
    } catch (_) { swallow(_, 'verify/hallucination-guard defaultFileExists'); }
  }
  return false;
}

const TREE_SKIP = new Set(['node_modules', '.git']);
const TREE_MAX_ENTRIES = 100000;
const TREE_MAX_DEPTH = 16;

/**
 * The name of every file in the checkout. The index holds source files only, so a bare
 * `config.yml` or `schema.sql` has to be looked for in the tree itself (#989).
 * `complete` is false when a limit stopped the walk: absence then proves nothing.
 */
function treeFileNames(cwd, limits = {}) {
  const maxEntries = limits.maxEntries || TREE_MAX_ENTRIES;
  const maxDepth = limits.maxDepth || TREE_MAX_DEPTH;
  const names = new Set();
  let entries = 0;
  let complete = true;
  const walk = (dir, depth) => {
    let list;
    try { list = fs.readdirSync(dir, { withFileTypes: true }); } catch (_) { return; }
    for (const e of list) {
      if (++entries > maxEntries) { complete = false; return; }
      if (!e.isDirectory()) names.add(e.name);
      else if (!TREE_SKIP.has(e.name)) {
        if (depth < maxDepth) walk(path.join(dir, e.name), depth + 1);
        else complete = false;
      }
    }
  };
  walk(cwd, 0);
  return { names, complete };
}

/** Default relative-import resolver: fs candidates + basename match in index. */
function defaultRelativeResolvable(cwd, mod, fileBasenames) {
  const base = path.resolve(cwd, mod);
  for (const e of REL_EXTS) {
    try {
      if (fs.existsSync(base + e)) return true;
    } catch (_) { swallow(_, 'verify/hallucination-guard defaultRelativeResolvable'); }
  }
  for (const idx of REL_INDEX) {
    try {
      if (fs.existsSync(path.join(base, idx))) return true;
    } catch (_) { swallow(_, 'verify/hallucination-guard defaultRelativeResolvable'); }
  }
  // Fall back to basename match against the indexed file set (the answer's
  // import is relative to a file we cannot know, so a name match is enough
  // to avoid false positives).
  const wantBase = path.basename(mod).replace(/\.[^.]+$/, '').toLowerCase();
  return fileBasenames.has(wantBase);
}

/**
 * Verify an AI answer against the repository.
 *
 * Each issue has the shape:
 *   { type, value, line, location, message, confidence, suggestion }
 * where `confidence` is the *detection* certainty ('high' for path/dep/script
 * checks, 'medium' for symbol checks) and `suggestion` is a heuristic
 * closest-match hint (or null).
 *
 * @param {string} answerText
 * @param {string} cwd
 * @param {object} [opts]
 * @param {Set<string>} [opts.symbolSet]      override known symbols
 * @param {Set<string>} [opts.fileBasenames]  override lowercase file basenames
 * @param {Array}       [opts.symbolCandidates] override { name, file, line } list
 * @param {Array<string>} [opts.fileCandidates]  override repo file paths (suggestions)
 * @param {Record<string, any>|null} [opts.arityIndex] override arity index
 * @param {Set<string>} [opts.deps]           override package deps
 * @param {Array<Record<string, any>>} [opts.libraries] override installed libraries
 * @param {Set<string>} [opts.libSymbols]     override installed-library symbol set
 * @param {boolean}     [opts.libIndex]       false skips installed-library indexing
 * @param {string}      [opts.version]        sigmap version tag for library cache
 * @param {Map}         [opts.libraryNames]   override fully-read library name sets (lib-index `known`)
 * @param {Set<string>} [opts.scripts]        override package.json script names
 * @param {boolean}     [opts.hasPkg]         whether a package.json exists
 * @param {(ref: string) => boolean} [opts.fileExists]          override file check
 * @param {(mod: string) => boolean} [opts.relativeResolvable]  override rel-import check
 * @param {object}      [opts.importContext]  override the Python/Go/JS-name resolution context (src/verify/imports.js)
 * @param {(names: string[]) => { has: (name: string) => boolean }} [opts.confirmSymbols]
 *        override the source confirmation of a symbol the index lacks (#914)
 * @param {boolean}     [opts.sourceConfirm]  false skips it; by default it runs only when verify built the symbol set itself
 * @param {'js'|'py'|null} [opts.rawCode]     the text is unfenced code of this language (#989)
 * @returns {{ issues: object[], summary: object }}
 */
function verify(answerText, cwd, opts = {}) {
  const ownSymbols = !opts.symbolSet;
  let symbolSet = opts.symbolSet;
  let fileBasenames = opts.fileBasenames;
  let symbolCandidates = opts.symbolCandidates || [];
  let fileCandidates = opts.fileCandidates || [];
  let arityIndex = opts.arityIndex || null;
  if (!symbolSet) {
    const built = buildSymbolSet(cwd);
    symbolSet = built.set;
    fileBasenames = new Set(built.fileKeys.map(
      (k) => path.basename(k).replace(/\.[^.]+$/, '').toLowerCase()
    ));
    symbolCandidates = built.symbolCandidates;
    fileCandidates = built.fileKeys;
    if (!arityIndex && built.sigIndex) {
      try { arityIndex = buildArityIndex(built.sigIndex); } catch (_) { swallow(_, 'verify/hallucination-guard verify'); }
    }
  }
  if (!fileBasenames) fileBasenames = new Set();
  // Whether the REPO had symbols, before installed libraries are unioned in: library
  // names alone make the symbol check run, against a set that holds none of the repo's own.
  const repoSymbolCount = symbolSet.size;

  // Installed-library grounding (G5/D5, the moat): union the exported symbols of
  // the libraries actually installed in node_modules, so genuine library calls
  // stop false-flagging as fake-symbol and the summary can pin the versions the
  // answer was verified against. Auto-runs only when the caller did not override
  // the symbol set (keeps hermetic callers unchanged); disable with libIndex:false.
  let libraries = opts.libraries || [];
  let libraryNames = opts.libraryNames || new Map(); // name → { exported, declared }, fully read libraries only
  {
    let libSyms = opts.libSymbols;
    if (!libSyms && opts.libIndex !== false && !opts.symbolSet) {
      try {
        const li = buildLibraryIndex(cwd, { version: opts.version });
        libSyms = li.symbols;
        if (!opts.libraries) libraries = li.libraries;
        if (!opts.libraryNames) libraryNames = li.known || new Map();
      } catch (_) { libSyms = null; }
    }
    if (libSyms && libSyms.size) {
      const merged = new Set(symbolSet);
      for (const s of libSyms) merged.add(s);
      symbolSet = merged;
    }
  }

  let deps = opts.deps;
  let hasPkg = opts.hasPkg;
  if (!deps) {
    const loaded = loadDeps(cwd);
    deps = loaded.deps;
    if (hasPkg === undefined) hasPkg = loaded.hasPkg;
  }
  const scripts = opts.scripts || (hasPkg ? loadScripts(cwd) : new Set());

  const fileExists = opts.fileExists || ((ref) => defaultFileExists(cwd, ref));
  const relativeResolvable = opts.relativeResolvable
    || ((mod) => defaultRelativeResolvable(cwd, mod, fileBasenames));

  // Pre-derive basename candidates for file suggestions (compare on basename so
  // a wrong directory still surfaces the right file).
  const fileBasenameCandidates = fileCandidates.map((f) => ({ name: path.basename(f), file: f }));

  const issues = [];
  const dedupe = new Set();
  const add = (issue) => {
    const key = `${issue.type}::${issue.value}`;
    if (dedupe.has(key)) return;
    dedupe.add(key);
    if (!('suggestion' in issue)) issue.suggestion = null;
    issue.location = `L${issue.line}`;
    issues.push(issue);
  };

  // How many claims of each class this run actually decided (#989). "Nothing was
  // flagged" only means something next to "N were checked": an answer with no
  // checkable claim is not a clean answer, it is an empty check.
  const claims = { files: 0, imports: 0, symbols: 0, scripts: 0 };
  let libraryNameClaims = 0;
  const importedLibraries = new Set(); // installed libraries the answer imports from
  const uncheckedImports = new Set(); // modules whose named imports could not be decided

  // 1. fake-file / fake-test-file
  //
  // A bare file name (`util.js`, no directory) names no path to look up. The answer
  // is relative to a place we cannot know, so it stands when the repo has a file
  // of that name anywhere — `src/util.js` answers "edit util.js" (#989).
  const indexedNames = new Set(fileCandidates.map((f) => path.basename(f)));
  const fileRefs = parsers.extractFilePaths(answerText);
  claims.files = fileRefs.length;
  let tree = null; // walked once, and only for a bare name nothing else accounts for
  // Bare names the search of the checkout could not decide: it stopped at a limit, so a name
  // it did not meet is not known to be absent. They are not claims this run decided (#989).
  const undecidedFiles = new Set();
  let undecidedFileClaims = 0;
  for (const { path: p, line } of fileRefs) {
    if (fileExists(p)) continue;
    if (!p.includes('/') && indexedNames.has(p)) continue;
    if (!p.includes('/') && !opts.fileExists) {
      tree = tree || treeFileNames(cwd);
      if (tree.names.has(p)) continue;
      if (!tree.complete) { undecidedFiles.add(p); undecidedFileClaims++; continue; }
    }
    const isTest = isTestPath(p);
    const match = closestMatch(path.basename(p), fileBasenameCandidates, { minLen: 4 });
    add({
      type: isTest ? 'fake-test-file' : 'fake-file',
      value: p,
      line,
      message: `${isTest ? 'Test file' : 'File'} not found on disk: ${p}`,
      confidence: 'high',
      suggestion: match ? formatSuggestion(match, false) : null,
    });
  }
  claims.files -= undecidedFileClaims;

  // 2. fake-import · fake-import-name
  //
  // `verifiedImports` records every import claim this pass positively resolved,
  // so `judge` can clear it: "not flagged" is not "checked" for a Python import
  // the repo cannot decide, and judge must tell the two apart (#909).
  const importCtx = opts.importContext || buildImportContext(cwd, fileCandidates);
  const verifiedImports = new Set();
  const checkNames = (imp) => {
    const miss = missingNames(imp, importCtx);
    if (!miss) return;
    const sameFile = symbolCandidates.filter((c) => c.file === miss.file);
    for (const name of miss.missing) {
      const match = sameFile.length ? closestMatch(name, sameFile, { minLen: 3, maxRatio: 0.34 }) : null;
      add({
        type: 'fake-import-name',
        value: name,
        line: imp.line,
        message: `Not exported by ${imp.module} (${miss.file}): ${name}`,
        confidence: 'medium',
        suggestion: match ? formatSuggestion(match, false) : null,
      });
    }
  };
  // A named import from an installed library (#990). Decided only for the package root
  // of a library whose declarations were read in full; a subpath, a partial or untyped
  // library, or one that is not installed is reported as not checked, never as clean.
  const libraryByName = new Map(libraries.map((l) => [l.name, l]));
  const checkLibraryNames = (imp, pkgName) => {
    if (libraryByName.has(pkgName)) importedLibraries.add(pkgName);
    if (!imp.names || !imp.names.length) return;
    const lib = libraryByName.get(imp.module);
    const known = libraryNames.get(imp.module);
    if (!lib || !known) { uncheckedImports.add(imp.module); return; }
    for (const name of imp.names) {
      libraryNameClaims++;
      if (known.declared.has(name)) continue;
      const match = closestMatch(name, known.exported, { minLen: 3, maxRatio: 0.34 });
      add({
        type: 'fake-import-name',
        value: name,
        line: imp.line,
        message: `Not exported by ${imp.module}${lib.version ? `@${lib.version}` : ''}: ${name}`,
        confidence: 'medium',
        suggestion: match ? formatSuggestion({ name: match.name }, false) : null,
      });
    }
  };
  for (const imp of parsers.extractImports(answerText)) {
    if (PLACEHOLDER_IMPORT_RE.test(imp.module)) continue;

    // Python and Go: decided from the repo alone. Only `unresolved` is a
    // finding — a standard-library import is real, a third-party one is not
    // ours to judge offline, and a layout we cannot read stays unknown.
    if (imp.kind === 'py' || imp.kind === 'go') {
      const r = classifyImport(imp, importCtx);
      if (r.status === 'unresolved') {
        claims.imports++;
        add({ type: 'fake-import', value: imp.module, line: imp.line, message: `Import does not resolve: ${imp.module}`, confidence: 'high' });
        continue;
      }
      if (r.status === 'resolved') {
        claims.imports++;
        verifiedImports.add(imp.module);
        checkNames(imp);
        continue;
      }
      // Unknown. A Python relative import in a repo with no Python to read
      // falls through to the file-based resolver below; the rest is left alone.
      if (!(imp.kind === 'py' && imp.relative)) continue;
    }
    if (imp.relative) {
      claims.imports++;
      if (!relativeResolvable(imp.module)) {
        add({ type: 'fake-import', value: imp.module, line: imp.line, message: `Import does not resolve: ${imp.module}`, confidence: 'high' });
        continue;
      }
      verifiedImports.add(imp.module);
      checkNames(imp);
      continue;
    }
    // Bare module — only verifiable for JS when a package.json exists.
    const top = imp.module.split('/')[0];
    if (imp.kind === 'js') {
      // `node:` is the scheme for Node's own modules — a claim about the runtime,
      // not a package to find in package.json. It was reported as "Package not in
      // dependencies" (#989). A `node:` name this list does not know is left alone
      // rather than guessed at: Node adds core modules.
      if (imp.module.startsWith('node:')) {
        const core = imp.module.slice(5).split('/')[0];
        if (NODE_BUILTINS.has(core) || NODE_IMPORT_ONLY.has(core) || NODE_PREFIX_ONLY.has(core)) {
          claims.imports++;
          verifiedImports.add(imp.module);
        }
        continue;
      }
      if (!hasPkg) continue;
      claims.imports++;
      if (NODE_BUILTINS.has(imp.module) || NODE_BUILTINS.has(top) || NODE_IMPORT_ONLY.has(top)) { verifiedImports.add(imp.module); continue; }
      const pkgName = top.startsWith('@') ? imp.module.split('/').slice(0, 2).join('/') : top;
      if (deps.has(pkgName) || deps.has(imp.module)) {
        verifiedImports.add(imp.module);
        checkLibraryNames(imp, pkgName);
        continue;
      }
      const match = closestMatch(top, [...deps], { minLen: 3 });
      add({
        type: 'fake-import',
        value: imp.module,
        line: imp.line,
        message: `Package not in dependencies: ${imp.module}`,
        confidence: 'high',
        suggestion: match ? formatSuggestion({ name: match.name }, false) : null,
      });
    }
  }

  // 3. fake-symbol
  //
  // The symbol set is a summary — a file keeps `maxIndexSigsPerFile` signatures, only
  // the files under the detected roots are in it, an extractor lists only the
  // constructs it knows — so a name it lacks is not yet fake (#914, #910). The
  // names that would be flagged are looked up in the source, in one pass, and a
  // name that is called or defined there is dropped. Skipped when the caller
  // supplied its own symbol set: that set is then the whole truth.
  //
  // Bare calls in the answer's code are looked up the same way (#989), read under
  // a stricter rule (src/verify/code-calls.js), and what is not found is listed in
  // `callsNotFound` rather than counted as an issue.
  const sourceConfirmed = new Set();
  const confirmSource = opts.confirmSymbols
    || (ownSymbols && opts.sourceConfirm !== false
      ? (names) => confirmSymbols(cwd, names, { priority: fileCandidates }).confirmed
      : null);
  let codeCallClaims = 0;
  let wildcardImport = false;
  const callsNotFound = [];
  if (symbolSet.size > 0) {
    const pending = [];
    const known = (name) => symbolSet.has(name)
      || LANG_GLOBALS.has(name) || NODE_BUILTINS.has(name) || PY_BUILTINS.has(name);
    const calls = parsers.extractSymbols(answerText);
    claims.symbols = calls.length;
    for (const { name, line } of calls) {
      if (!known(name)) pending.push({ name, line });
    }
    const inCode = extractCodeCalls(answerText, { rawCode: opts.rawCode });
    codeCallClaims = inCode.calls.length;
    wildcardImport = inCode.wildcard;
    for (const { name, line, family } of inCode.calls) {
      // a snippet may leave a standard-library import out: that is not an invention
      if (!known(name) && !(family === 'py' ? PY_NAMES : NODE_NAMES).has(name)) pending.push({ name, line, inCode: true });
    }
    const confirmed = pending.length && confirmSource ? confirmSource([...new Set(pending.map((p) => p.name))]) : null;
    for (const { name, line, inCode: fromCode } of pending) {
      if (confirmed && confirmed.has(name)) { sourceConfirmed.add(name); continue; }
      // Similarity floor (#777): the default 0.5 ratio let `low`-confidence
      // matches through, so `debounce()` was answered with `drone()` — a
      // suggestion that would corrupt the answer if applied. 0.34 keeps the
      // high/medium band (`buildEvidencPack` → `buildEvidencePack`, `scanx` →
      // `scan`) and drops the rest, since no suggestion beats a wrong one.
      const match = closestMatch(name, symbolCandidates, { minLen: 4, maxRatio: 0.34 });
      const suggestion = match ? formatSuggestion(match, true) : null;
      if (fromCode) {
        // a name already reported from prose is not listed a second time
        if (!dedupe.has(`fake-symbol::${name}`)) callsNotFound.push({ name, line, suggestion });
        continue;
      }
      add({
        type: 'fake-symbol',
        value: name,
        line,
        message: `Symbol not found in repo index: ${name}()`,
        confidence: 'medium',
        suggestion,
      });
    }
  }

  // 3b. arity-mismatch (D1, #529) — a call to a KNOWN repo function whose
  // argument count falls outside the signature's [min, max]. Conservative by
  // construction: only uniquely-resolved, top-level functions from
  // exact-param languages (JS/TS via the balanced scanner, Python via AST);
  // variadic signatures only flag too-few; dotted calls never flag.
  if (arityIndex && arityIndex.size > 0) {
    for (const block of parsers.extractCodeBlocks(answerText)) {
      if (block.lang && !/^(js|jsx|ts|tsx|javascript|typescript|python|py|go|golang)$/i.test(block.lang)) continue;
      for (const call of extractCallArgCounts(block.content)) {
        if (!symbolSet.has(call.name)) continue; // unknown symbols stay fake-symbol territory
        const entry = checkArity(call.name, call.args, arityIndex);
        if (!entry) continue;
        const range = entry.variadic ? `at least ${entry.min}`
          : (entry.min === entry.max ? String(entry.max) : `${entry.min}–${entry.max}`);
        add({
          type: 'arity-mismatch',
          value: `${call.name}(${call.args} args)`,
          line: block.line + call.line - 1,
          message: `${call.name}() called with ${call.args} argument(s) — repo signature takes ${range}`,
          confidence: 'medium',
          suggestion: `${entry.sig}  (${entry.file})`,
        });
      }
    }
  }

  // 4. fake-npm-script
  if (hasPkg && scripts.size > 0) {
    const invoked = parsers.extractNpmScripts(answerText);
    claims.scripts = invoked.length;
    for (const { name, line } of invoked) {
      if (scripts.has(name)) continue;
      const match = closestMatch(name, [...scripts], { minLen: 2 });
      add({
        type: 'fake-npm-script',
        value: name,
        line,
        message: `npm script not in package.json: ${name}`,
        confidence: 'high',
        suggestion: match ? formatSuggestion({ name: match.name }, false) : null,
      });
    }
  }

  issues.sort((a, b) => a.line - b.line);

  const byType = {
    'fake-file': 0, 'fake-test-file': 0, 'fake-import': 0,
    'fake-import-name': 0, 'fake-symbol': 0, 'fake-npm-script': 0,
  };
  for (const i of issues) byType[i.type] = (byType[i.type] || 0) + 1;

  const summary = {
    total: issues.length,
    byType,
    clean: issues.length === 0,
    symbolsIndexed: symbolSet.size,
    // The repo's own symbols, before installed libraries are unioned in (#989): library
    // names alone make the symbol check run, against a set that holds none of the repo's.
    repoSymbolsIndexed: repoSymbolCount,
    // Names the index lacked that the source calls or defines (#914) — not findings.
    symbolsConfirmed: sourceConfirmed.size,
    withSuggestion: issues.filter((i) => i.suggestion).length,
    librariesIndexed: libraries.length,
    libraries: libraries.map((l) => ({ name: l.name, version: l.version, symbols: l.symbols, typed: l.typed, ...(l.partial ? { partial: true } : {}) })),
    // Claims each class decided (#989): the number a clean verdict is a verdict ON.
    claims: {
      ...claims,
      ...(libraryNameClaims ? { libraryNames: libraryNameClaims } : {}),
      ...(codeCallClaims ? { codeCalls: codeCallClaims } : {}),
      total: claims.files + claims.imports + claims.symbols + claims.scripts + libraryNameClaims + codeCallClaims,
    },
    ...(wildcardImport ? { wildcardImport: true } : {}),
    // Calls in code found nowhere (#989): listed, never part of `total` or `clean`.
    ...(callsNotFound.length ? { callsNotFound: callsNotFound.sort((a, b) => a.line - b.line) } : {}),
    ...(importedLibraries.size ? { importedLibraries: [...importedLibraries].sort() } : {}),
    ...(uncheckedImports.size ? { uncheckedImports: [...uncheckedImports].sort() } : {}),
    // Bare file names the search of the checkout could not decide: neither found nor reported.
    ...(undecidedFiles.size ? { uncheckedFiles: [...undecidedFiles].sort() } : {}),
    // Which claim classes actually ran (J1, #640): lets callers distinguish
    // "checked and clean" from "check skipped" — a symbol NOT flagged means
    // nothing when no symbol index exists.
    checks: {
      symbols: symbolSet.size > 0,
      files: true,
      relativeImports: true,
      bareImports: !!hasPkg,
      scripts: !!hasPkg && scripts.size > 0,
    },
    // Import claims this run positively resolved (#909) — what `judge` may clear.
    verifiedImports: [...verifiedImports],
  };

  return { issues, summary };
}

module.exports = { verify, buildSymbolSet, loadDeps, loadScripts, isTestPath, treeFileNames };
