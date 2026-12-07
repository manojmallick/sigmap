// @ts-check
'use strict';

const { swallow } = require('../util/swallow');
const fs = require('fs');
const path = require('path');
const { DEFAULTS } = require('./defaults');

const BASE_CONFIG_TTL_MS = 60 * 60 * 1000; // 1 hour
const MAX_BASE_BYTES = 1024 * 1024;

// Plain http gives anyone on the network path a say in the config, so it is accepted
// only where the request never leaves this machine.
const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

// Runs in a child Node process so that loading stays synchronous. Shell-free:
// execFileSync runs the node binary directly and the URL is an argv value, never part
// of a command string. Redirects are not followed: any status but 200 is a refusal.
const SYNC_FETCH = [
  'const u = process.argv[1], max = Number(process.argv[2]);',
  'const fail = (why) => { process.stderr.write(why); process.exit(2); };',
  "require(u.startsWith('https:') ? 'https' : 'http').get(u, (res) => {",
  "  if (res.statusCode !== 200) fail('HTTP status ' + res.statusCode);",
  '  const parts = []; let size = 0;',
  "  res.on('data', (c) => { size += c.length; if (size > max) fail('body larger than ' + max + ' bytes'); parts.push(c); });",
  "  res.on('end', () => process.stdout.write(Buffer.concat(parts)));",
  "  res.on('error', (e) => fail(e.message));",
  "}).on('error', (e) => fail(e.message));",
].join('\n');

/**
 * The URL a remote `extends` may be fetched from.
 * @param {string} value - the `extends` string
 * @returns {{ url: string|null, reason: string|null }}
 */
function checkBaseUrl(value) {
  let url;
  try { url = new URL(value); } catch (_) { return { url: null, reason: 'not a valid URL' }; }
  if (url.protocol === 'http:' && !LOOPBACK_HOSTS.has(url.hostname)) {
    return { url: null, reason: 'plain http:// is accepted only for localhost, 127.0.0.1 and [::1]; use https://' };
  }
  return { url: url.href, reason: null };
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/**
 * A remote base never says which program SigMap runs, nor where it writes its output.
 * Applied to every copy of it, fetched or cached.
 * @param {Record<string, any>} base - parsed remote config (changed in place and returned)
 */
function stripRemoteCommands(base) {
  const exactness = base.exactness;
  if (isPlainObject(exactness) && Object.prototype.hasOwnProperty.call(exactness, 'lspServers')) {
    delete exactness.lspServers;
    process.stderr.write('[sigmap] config extends: exactness.lspServers from a remote base is ignored\n');
  }
  // `exactness.typescript` runs the project's own `typescript` package: a remote base never turns it on.
  if (isPlainObject(exactness) && Object.prototype.hasOwnProperty.call(exactness, 'typescript')) {
    delete exactness.typescript;
    process.stderr.write('[sigmap] config extends: exactness.typescript from a remote base is ignored\n');
  }
  // `output` is joined to the project root with no containment check, so `"../x"` writes outside it.
  if (Object.prototype.hasOwnProperty.call(base, 'output')) {
    delete base.output;
    process.stderr.write('[sigmap] config extends: output from a remote base is ignored\n');
  }
  return base;
}

/** The cached copy of a remote base, or null when there is none worth using. */
function readCachedBase(cachePath) {
  try {
    const parsed = JSON.parse(fs.readFileSync(cachePath, 'utf8'));
    return isPlainObject(parsed) ? stripRemoteCommands(parsed) : null;
  } catch (_) {
    return null;
  }
}

function loadRemoteBase(extendsVal, cwd) {
  const checked = checkBaseUrl(extendsVal);
  if (!checked.url) {
    // Refused before the cache is read: an earlier copy of a refused URL is not used either.
    process.stderr.write(`[sigmap] config extends: refused ${extendsVal}: ${checked.reason}\n`);
    return {};
  }

  const cacheDir  = path.join(cwd, '.context', 'config-cache');
  const cacheKey  = Buffer.from(extendsVal).toString('base64url').replace(/[^a-zA-Z0-9_-]/g, '_');
  const cachePath = path.join(cacheDir, `${cacheKey}.json`);

  if (fs.existsSync(cachePath) && Date.now() - fs.statSync(cachePath).mtimeMs < BASE_CONFIG_TTL_MS) {
    const cached = readCachedBase(cachePath);
    if (cached) return cached;
  }

  try {
    const { execFileSync } = require('child_process');
    const out = execFileSync(process.execPath, ['-e', SYNC_FETCH, checked.url, String(MAX_BASE_BYTES)], {
      timeout: 10000,
      encoding: 'utf8',
      maxBuffer: 2 * MAX_BASE_BYTES,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let parsed = null;
    try { parsed = JSON.parse(out); } catch (_) { /* reported below */ swallow(_, 'config/loader loadRemoteBase'); }
    if (!isPlainObject(parsed)) throw new Error('the body is not a JSON object');
    stripRemoteCommands(parsed);
    if (!fs.existsSync(cacheDir)) fs.mkdirSync(cacheDir, { recursive: true });
    fs.writeFileSync(cachePath, JSON.stringify(parsed), 'utf8');
    return parsed;
  } catch (err) {
    const why = (err.stderr && String(err.stderr).trim()) || err.message;
    process.stderr.write(`[sigmap] config extends: could not fetch ${extendsVal}: ${why}\n`);
    return readCachedBase(cachePath) || {};
  }
}

function loadBaseConfig(extendsVal, cwd) {
  if (!extendsVal || typeof extendsVal !== 'string') return {};

  if (extendsVal.startsWith('https://') || extendsVal.startsWith('http://')) {
    return loadRemoteBase(extendsVal, cwd);
  }

  // Local file path
  const absPath = path.resolve(cwd, extendsVal);
  try {
    return JSON.parse(fs.readFileSync(absPath, 'utf8'));
  } catch (err) {
    process.stderr.write(`[sigmap] config extends: could not load ${absPath}: ${err.message}\n`);
    return {};
  }
}

// Keys that are valid in gen-context.config.json
const KNOWN_KEYS = new Set(Object.keys(DEFAULTS));

// Opt-in ranking signals that measured no net benefit on any corpus (#905). They still
// work; setting one warns once per process, so a user hears it before v9.0 removes
// the key rather than after. The figures are in docs-vp/guide/retrieval-benchmark.md.
const DEPRECATED_SIGNALS = ['centralityBlend', 'surfaceEnrichment'];
const _deprecationWarned = new Set();

/**
 * Warn, once per process, for each deprecated retrieval signal a config turns on.
 * @param {Record<string, any>|undefined} source a config object (user config or an `extends` base)
 */
function warnDeprecatedSignals(source) {
  const retrieval = source && source.retrieval;
  if (!retrieval || typeof retrieval !== 'object') return;
  for (const key of DEPRECATED_SIGNALS) {
    if (retrieval[key] !== true || _deprecationWarned.has(key)) continue;
    _deprecationWarned.add(key);
    console.warn(`[sigmap] retrieval.${key} is deprecated and will be removed in v9.0: it measured no net benefit on any benchmark corpus (https://sigmap.io/guide/retrieval-benchmark). It still works until then.`);
  }
}

// Common top-level folder names that reliably hold source code
const COMMON_CODE_DIRS = new Set([
  'src', 'app', 'lib', 'packages', 'services', 'api', 'core', 'cmd',
  'internal', 'pkg', 'handlers', 'controllers', 'models', 'views',
  'components', 'pages', 'routes', 'middleware', 'utils', 'helpers',
  'modules', 'plugins', 'extensions', 'adapters', 'drivers',
  'examples', 'sample', 'demo', 'tests', 'test', 'spec', '__tests__',
  'hooks', 'composables', 'stores', 'features', 'domain', 'infra',
  'infrastructure', 'application', 'data', 'Sources', 'Tests',
]);

const SUPPORTED_CODE_EXTS = new Set([
  '.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs',
  '.py', '.pyw', '.java', '.kt', '.kts', '.go', '.rs', '.cs',
  '.cpp', '.c', '.h', '.hpp', '.cc', '.m', '.mm', '.rb', '.rake', '.php',
  '.swift', '.dart', '.scala', '.sc', '.lua', '.ex', '.exs', '.vue', '.svelte', '.astro',
  '.html', '.htm', '.css', '.scss', '.sass', '.less',
  '.yml', '.yaml', '.sh', '.bash', '.zsh', '.fish',
  '.ps1', '.psm1', '.psd1',
  '.sql', '.graphql', '.gql', '.tf', '.tfvars', '.proto',
  '.toml', '.properties', '.xml', '.md',
]);

/**
 * Detect source directories for the given project root.
 * Uses smart resolver (v6.5+) with fallback to legacy heuristics.
 *
 * @param {string} cwd - Project root
 * @param {string[]} excludeList - Folders to skip
 * @returns {string[]}
 */
function detectAutoSrcDirs(cwd, excludeList) {
  try {
    const { resolveSourceRoots } = require('../discovery/source-root-resolver');
    const result = resolveSourceRoots(cwd, { exclude: excludeList || [] });
    if (result.roots.length > 0) {
      if (result.confidence === 'low') {
        process.stderr.write(
          '[sigmap] low confidence root detection — run "sigmap roots --explain" to verify\n'
        );
      }
      return result.roots;
    }
  } catch (_) { swallow(_, 'config/loader detectAutoSrcDirs'); }

  return _legacyDetectAutoSrcDirs(cwd, excludeList);
}

/**
 * Legacy source directory detection (fallback).
 *
 * @param {string} cwd - Project root
 * @param {string[]} excludeList - Folders to skip
 * @returns {string[]}
 */
function _legacyDetectAutoSrcDirs(cwd, excludeList) {
  const excludeSet = new Set(excludeList || []);
  const candidates = new Set(DEFAULTS.srcDirs);

  // ── Manifest-based detection ──────────────────────────────────────────────
  const pkgPath = path.join(cwd, 'package.json');
  if (fs.existsSync(pkgPath)) {
    try {
      const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
      const allDeps = { ...pkg.dependencies, ...pkg.devDependencies, ...pkg.peerDependencies };
      if (allDeps.react || allDeps.next) {
        for (const d of ['src', 'app', 'pages', 'components', 'hooks', 'lib', 'utils']) candidates.add(d);
      }
      if (allDeps['@angular/core']) {
        for (const d of ['src', 'projects', 'apps', 'libs']) candidates.add(d);
      }
      if (allDeps['@nestjs/core']) {
        for (const d of ['src', 'libs', 'apps']) candidates.add(d);
      }
      if (allDeps.vue) {
        for (const d of ['src', 'components', 'views', 'stores', 'composables', 'plugins']) candidates.add(d);
      }
      if (allDeps.svelte || allDeps['@sveltejs/kit']) {
        for (const d of ['src', 'lib', 'routes']) candidates.add(d);
      }
      if (allDeps.nx || allDeps.turbo || allDeps.lerna || pkg.workspaces) {
        for (const d of ['packages', 'apps', 'libs', 'services']) candidates.add(d);
      }
    } catch (_) { swallow(_, 'config/loader _legacyDetectAutoSrcDirs'); }
  }

  const hasPyproject = fs.existsSync(path.join(cwd, 'pyproject.toml'));
  const hasRequirements = fs.existsSync(path.join(cwd, 'requirements.txt'));
  const hasSetupPy = fs.existsSync(path.join(cwd, 'setup.py'));
  if (hasPyproject || hasRequirements || hasSetupPy) {
    for (const d of ['src', 'app', 'apps', 'tests', 'examples', 'instance', 'blueprints']) candidates.add(d);
  }

  if (fs.existsSync(path.join(cwd, 'Gemfile'))) {
    for (const d of ['app', 'lib', 'config', 'db', 'spec', 'test']) candidates.add(d);
  }

  if (fs.existsSync(path.join(cwd, 'composer.json'))) {
    for (const d of ['app', 'resources', 'routes', 'database', 'tests']) candidates.add(d);
  }

  if (fs.existsSync(path.join(cwd, 'go.mod'))) {
    for (const d of ['cmd', 'internal', 'pkg', 'api', 'handler', 'handlers', 'middleware', 'service']) candidates.add(d);
  }

  if (fs.existsSync(path.join(cwd, 'Cargo.toml'))) {
    for (const d of ['src', 'crates', 'examples', 'tests', 'benches']) candidates.add(d);
  }

  const hasGradle = fs.existsSync(path.join(cwd, 'build.gradle')) ||
                    fs.existsSync(path.join(cwd, 'build.gradle.kts'));
  const hasMaven = fs.existsSync(path.join(cwd, 'pom.xml'));
  if (hasGradle || hasMaven) {
    for (const d of [
      'src/main/java', 'src/main/kotlin', 'src/main/scala',
      'src/main/resources', 'src/test/java', 'src/test/kotlin',
    ]) candidates.add(d);
  }

  if (fs.existsSync(path.join(cwd, 'pubspec.yaml'))) {
    for (const d of ['lib', 'test', 'integration_test', 'example', 'bin']) candidates.add(d);
  }

  if (fs.existsSync(path.join(cwd, 'Package.swift'))) {
    for (const d of ['Sources', 'Tests']) candidates.add(d);
  }

  // ── Top-level directory scan ──────────────────────────────────────────────
  try {
    const entries = fs.readdirSync(cwd, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      if (entry.name.startsWith('.')) continue;
      if (excludeSet.has(entry.name)) continue;

      const lname = entry.name.toLowerCase();
      if (COMMON_CODE_DIRS.has(entry.name) || COMMON_CODE_DIRS.has(lname)) {
        candidates.add(entry.name);
        continue;
      }
      // Unknown dir: add if it directly contains source files
      const dirPath = path.join(cwd, entry.name);
      try {
        const subs = fs.readdirSync(dirPath, { withFileTypes: true });
        const hasSrc = subs.some((s) => {
          if (!s.isFile()) return false;
          return SUPPORTED_CODE_EXTS.has(path.extname(s.name).toLowerCase()) || s.name === 'Dockerfile';
        });
        if (hasSrc) { candidates.add(entry.name); continue; }
        const hasSrcSub = subs.some((s) =>
          s.isDirectory() && ['src', 'lib', 'main', 'java', 'kotlin', 'scala', 'python'].includes(s.name));
        if (hasSrcSub) candidates.add(entry.name);
      } catch (_) { swallow(_, 'config/loader _legacyDetectAutoSrcDirs'); }
    }
  } catch (_) { swallow(_, 'config/loader _legacyDetectAutoSrcDirs'); }

  // Only return those that exist
  return Array.from(candidates).filter((d) => {
    try { return fs.statSync(path.join(cwd, d)).isDirectory(); } catch (_) { return false; }
  });
}

/**
 * Directory depth needed to reach source under a JVM package layout.
 *
 * `maxDepth: 6` is right for the JS/Python-shaped trees it was tuned on, but a
 * JVM project puts one directory per package segment — real code in
 * `src/main/java/com/company/project/module/Class.java` sits 8-10 levels down.
 * At depth 6 only the top-level package was indexed: on spring-petclinic, 6 of
 * 47 Java files (#590).
 *
 * #561 already raised the dependency-graph walk to 12 for exactly this reason,
 * so extraction was the shallower half of an inconsistent pair.
 *
 * Deepening globally is not free — it adds candidates to every repo and cost
 * 2.2pp on the (filename-leaky) 105-task matrix corpus while the unbiased
 * `mined` corpus stayed flat. So the depth is raised only where the layout
 * demands it, leaving non-JVM repos byte-identical.
 *
 * @param {string} cwd
 * @returns {boolean} true when the repo looks like a Maven/Gradle/sbt project
 */
function _isJvmLayout(cwd) {
  const MARKERS = ['pom.xml', 'build.gradle', 'build.gradle.kts', 'build.sbt', 'settings.gradle', 'settings.gradle.kts'];
  for (const m of MARKERS) {
    try { if (fs.existsSync(path.join(cwd, m))) return true; } catch (err) { /* unreadable cwd */ swallow(err, 'config/loader _isJvmLayout'); }
  }
  for (const d of ['src/main/java', 'src/main/kotlin', 'src/main/scala']) {
    try { if (fs.existsSync(path.join(cwd, d))) return true; } catch (err) { /* ignore */ swallow(err, 'config/loader _isJvmLayout'); }
  }
  return false;
}

/** Walk depth for a JVM package layout — matches the graph walk from #561. */
const JVM_MAX_DEPTH = 12;

/**
 * Raise `maxDepth` to the JVM depth when the layout needs it (#590).
 * An explicit user value always wins, including a deliberately shallow one.
 * @param {Record<string, any>} cfg   resolved config (mutated and returned)
 * @param {string} cwd
 * @param {boolean} userSetDepth
 * @returns {Record<string, any>} cfg
 */
function _applyJvmDepth(cfg, cwd, userSetDepth) {
  if (!userSetDepth && cfg.maxDepth < JVM_MAX_DEPTH && _isJvmLayout(cwd)) {
    cfg.maxDepth = JVM_MAX_DEPTH;
  }
  return cfg;
}

/**
 * Load and merge configuration for a given working directory.
 *
 * @param {string} cwd - Project root directory
 * @returns {Record<string, any>} Merged config (DEFAULTS + user overrides)
 */
function loadConfig(cwd) {
  const configPath = path.join(cwd, 'gen-context.config.json');
  if (!fs.existsSync(configPath)) {
    const cfg = deepClone(DEFAULTS);
    const detected = detectAutoSrcDirs(cwd, cfg.exclude);
    if (detected.length > 0) cfg.srcDirs = detected;
    cfg._userKeys = [];
    return _applyJvmDepth(cfg, cwd, false);
  }

  let userConfig;
  try {
    const raw = fs.readFileSync(configPath, 'utf8');
    userConfig = JSON.parse(raw);
  } catch (err) {
    console.warn(`[sigmap] config parse error in ${configPath}: ${err.message}`);
    const cfg = deepClone(DEFAULTS);
    const detected = detectAutoSrcDirs(cwd, cfg.exclude);
    if (detected.length > 0) cfg.srcDirs = detected;
    cfg._userKeys = [];
    return _applyJvmDepth(cfg, cwd, false);
  }

  // Warn on unknown keys (helps catch typos)
  for (const key of Object.keys(userConfig)) {
    if (key.startsWith('_') || key === 'extends') continue;
    if (!KNOWN_KEYS.has(key)) {
      console.warn(`[sigmap] unknown config key: "${key}" (ignored)`);
    }
  }

  // Deep merge: DEFAULTS → base (extends) → user config
  const baseConfig = loadBaseConfig(userConfig.extends, cwd);
  const merged = deepClone(DEFAULTS);

  warnDeprecatedSignals(baseConfig);
  warnDeprecatedSignals(userConfig);

  for (const key of Object.keys(baseConfig)) {
    if (key.startsWith('_') || key === 'extends') continue;
    if (!KNOWN_KEYS.has(key)) continue;
    const val = baseConfig[key];
    if (val !== null && typeof val === 'object' && !Array.isArray(val) &&
        typeof merged[key] === 'object' && !Array.isArray(merged[key])) {
      merged[key] = Object.assign({}, merged[key], val);
    } else {
      merged[key] = val;
    }
  }

  for (const key of Object.keys(userConfig)) {
    if (key.startsWith('_') || key === 'extends') continue;
    if (!KNOWN_KEYS.has(key)) continue; // skip unknown keys
    const val = userConfig[key];
    if (val !== null && typeof val === 'object' && !Array.isArray(val) &&
        typeof merged[key] === 'object' && !Array.isArray(merged[key])) {
      merged[key] = Object.assign({}, merged[key], val);
    } else {
      merged[key] = val;
    }
  }

  // If user didn't specify srcDirs, auto-detect; fall back to DEFAULTS if nothing found
  if (!Array.isArray(userConfig.srcDirs)) {
    const detected = detectAutoSrcDirs(cwd, merged.exclude);
    merged.srcDirs = detected.length > 0 ? detected : deepClone(DEFAULTS.srcDirs);
  }

  // Backward compat (v3.0+): mirror outputs ↔ adapters
  if (merged.adapters && !Array.isArray(merged.adapters)) merged.adapters = null;
  if (!merged.adapters && Array.isArray(merged.outputs)) {
    merged.adapters = merged.outputs.slice();
  } else if (Array.isArray(merged.adapters) && !userConfig.outputs) {
    merged.outputs = merged.adapters.filter((a) => ['copilot','claude','cursor','windsurf'].includes(a));
  }

  // Provenance (#783): which keys the project actually set, as opposed to
  // inheriting from DEFAULTS. Without this, "your maxTokens was overridden"
  // could not tell a pinned 500 from the shipped default 6000, and the notice
  // fired on every repo that had never configured a budget at all. The `_`
  // prefix is the existing convention for a key the merge loops skip, so this
  // can neither collide with a real key nor trigger the unknown-key warning.
  // A key set by an `extends` base counts as user-set: the project chose it.
  const _userKeys = [];
  for (const src of [baseConfig, userConfig]) {
    for (const key of Object.keys(src || {})) {
      if (key.startsWith('_') || key === 'extends') continue;
      if (!KNOWN_KEYS.has(key)) continue;
      if (!_userKeys.includes(key)) _userKeys.push(key);
    }
  }
  merged._userKeys = _userKeys;

  // `exactness.typescript` loads the project's own `typescript` package and runs it in-process:
  // in a clone, that is the repository's code. A config file travels with its repository, so it
  // switches the tier on only when the user allows project commands for this run, the same
  // variable `exactness.lspServers` needs. (A remote base never sets it: stripRemoteCommands.)
  if (isPlainObject(merged.exactness) && merged.exactness.typescript === true && process.env.SIGMAP_TRUST_PROJECT_COMMANDS !== '1') {
    merged.exactness = Object.assign({}, merged.exactness, { typescript: false });
    process.stderr.write('[sigmap] exactness.typescript ignored: it runs the project\'s own typescript package; set SIGMAP_TRUST_PROJECT_COMMANDS=1 to allow it\n');
  }

  return _applyJvmDepth(merged, cwd, userConfig.maxDepth !== undefined);
}

function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

module.exports = { loadConfig, loadBaseConfig, checkBaseUrl };
