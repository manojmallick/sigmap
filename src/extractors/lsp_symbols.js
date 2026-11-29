'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { documentSymbols } = require('../lsp/client');
const { anchor } = require('./line-anchor');
const { capWithNotice, capMembersWithNotice } = require('../util/truncate');

// LSP documentSymbol → signature lines (#612, tier T3 of #542). One client,
// every LSP language: symbols come back language-neutral (SymbolKind + name
// + a server-rendered `detail` type string + exact ranges), so the mapping
// below is server-agnostic. Only clangd is measured; the gopls and
// rust-analyzer rows ship designed-but-unmeasured, and any server that is
// absent, crashes, or answers nothing falls back to the regex tier silently.
//
// A session costs a process spawn (~300ms with clangd), so results are
// cached across runs in .context/lsp-cache.json keyed by content hash +
// server command + the server binary's size/mtime — cheap to compute with
// no extra spawn, and invalidated by either a file edit or a server upgrade.

const MEMBER_LIMIT = 120;
const PER_FILE_LIMIT = 200;

// Built-in extension → server command. `exactness.lspServers` in config lays
// entries over this (command arrays, spawned directly — never a shell).
const DEFAULT_SERVERS = {
  '.c': ['clangd'], '.cc': ['clangd'], '.cpp': ['clangd'], '.cxx': ['clangd'],
  '.h': ['clangd'], '.hpp': ['clangd'], '.hh': ['clangd'],
  '.go': ['gopls'],
  '.rs': ['rust-analyzer'],
};

// A config file travels with its repository, so on its own it may choose among the
// servers SigMap already knows and nothing else: the bare name, plus arguments that
// only pick the transport (clangd's `--query-driver`, for one, runs programs). Any
// other command needs the user's say-so from outside the project.
const KNOWN_SERVERS = new Set(Object.values(DEFAULT_SERVERS).map((cmd) => cmd[0]));
const TRANSPORT_ARGS = new Set(['--stdio', '-stdio', 'stdio', 'serve']);
const TRUST_ENV = 'SIGMAP_TRUST_PROJECT_COMMANDS';
const _warnedExts = new Set();

/**
 * The command for an extension: the config's override when it may be run, else the
 * built-in one. An empty override still turns the extension off.
 * @param {string} ext
 * @param {object} [overrides] - `exactness.lspServers`
 * @returns {string[]|undefined}
 */
function serverFor(ext, overrides) {
  const own = overrides && Object.prototype.hasOwnProperty.call(overrides, ext) ? overrides[ext] : null;
  if (!own) return DEFAULT_SERVERS[ext];
  if (!Array.isArray(own) || own.length === 0 || process.env[TRUST_ENV] === '1') return own;
  if (KNOWN_SERVERS.has(own[0]) && own.slice(1).every((arg) => TRANSPORT_ARGS.has(arg))) return own;
  if (!_warnedExts.has(ext)) {
    _warnedExts.add(ext);
    process.stderr.write(`[sigmap] exactness.lspServers[${JSON.stringify(ext)}] ignored: a config file may name only ${[...KNOWN_SERVERS].join(', ')}, by bare name with transport arguments. Set ${TRUST_ENV}=1 to run other commands.\n`);
  }
  return DEFAULT_SERVERS[ext];
}

const LANGUAGE_IDS = {
  '.c': 'c', '.cc': 'cpp', '.cpp': 'cpp', '.cxx': 'cpp',
  '.h': 'cpp', '.hpp': 'cpp', '.hh': 'cpp',
  '.go': 'go', '.rs': 'rust',
};

// LSP SymbolKind — containers get their own top-level line; leaf kinds
// inside a container render as indented members.
const KIND_WORDS = {
  2: 'module', 3: 'namespace', 5: 'class', 10: 'enum', 11: 'interface', 23: 'struct',
};
const CONTAINER_KINDS = new Set(Object.keys(KIND_WORDS).map(Number));
const LEAF_KINDS = new Set([6, 7, 8, 9, 12, 13, 14]); // method, property, field, ctor, function, variable, constant

// Per-run state: failed server commands are not retried (a repo with the
// flag on but no server pays one fast ENOENT, not one per file), and the
// cache file is loaded once and written through on miss.
const _deadServers = new Set();
const _serverStat = new Map(); // project + command name → { program, stat } | null
let _cache = null;
let _cachePath = null;
const _labels = new Set();

const NPM_BIN_DIR = /(^|[\\/])node_modules[\\/]\.bin[\\/]?$/;

/**
 * Where a bare server name is run from: the first executable on an absolute PATH entry
 * outside the project. The name is never handed to the OS as it is, because Windows
 * looks in the current directory before PATH and a relative PATH entry means the
 * current directory too, and that directory is the repository being read. npm's
 * node_modules/.bin entries are skipped for the same reason.
 *
 * @param {string} name - command with no directory part
 * @param {string} [projectDir]
 * @returns {string|null} absolute path
 */
function findOnPath(name, projectDir) {
  const suffixes = process.platform === 'win32' && !/\.(exe|com)$/i.test(name) ? ['.exe', '.com'] : [''];
  // compared as real paths: the project is often reached through a symlink
  const real = (d) => { try { return fs.realpathSync(d); } catch (_) { return path.resolve(d); } };
  const own = new Set([process.cwd(), projectDir || process.cwd()].map(real));
  for (const dir of String(process.env.PATH || '').split(path.delimiter)) {
    if (!path.isAbsolute(dir) || NPM_BIN_DIR.test(dir) || own.has(real(dir))) continue;
    for (const suffix of suffixes) {
      const candidate = path.join(dir, name + suffix);
      try {
        if (!fs.statSync(candidate).isFile()) continue;
        fs.accessSync(candidate, fs.constants.X_OK);
        return candidate;
      } catch (_) {}
    }
  }
  return null;
}

/**
 * The program to spawn for a command name, with the size and mtime that key the cache.
 * A name with a directory part is the user's own explicit choice and is used as it is.
 * @returns {{ program: string, stat: string }|null} null when there is nothing to run
 */
function _resolveServer(cmd0, projectDir) {
  const key = `${projectDir || ''}\0${cmd0}`;
  if (_serverStat.has(key)) return _serverStat.get(key);
  let out = null;
  const program = /[\\/]/.test(cmd0) ? cmd0 : findOnPath(cmd0, projectDir);
  if (program) {
    try {
      const st = fs.statSync(program);
      if (st.isFile()) out = { program, stat: `${st.size}:${Math.round(st.mtimeMs)}` };
    } catch (_) {}
  }
  _serverStat.set(key, out);
  return out;
}

function _loadCache(cwd) {
  if (_cache && _cachePath === path.join(cwd, '.context', 'lsp-cache.json')) return _cache;
  _cachePath = path.join(cwd, '.context', 'lsp-cache.json');
  try {
    const parsed = JSON.parse(fs.readFileSync(_cachePath, 'utf8'));
    _cache = (parsed && parsed.schema === 1) ? parsed : { schema: 1, servers: {}, entries: {} };
  } catch (_) {
    _cache = { schema: 1, servers: {}, entries: {} };
  }
  return _cache;
}

function _saveCache() {
  if (!_cache || !_cachePath) return;
  try {
    fs.mkdirSync(path.dirname(_cachePath), { recursive: true });
    const tmp = _cachePath + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(_cache));
    fs.renameSync(tmp, _cachePath);
  } catch (_) {}
}

function _compact(s) {
  return String(s || '').replace(/\s+/g, ' ').trim().slice(0, 60);
}

/** Flatten hierarchical symbols into the two-level signature vocabulary. */
function _render(symbols) {
  const sigs = [];
  const walk = (nodes) => {
    for (const s of nodes || []) {
      const startLn = s.range.start.line + 1;
      const endLn = s.range.end.line + 1;
      if (CONTAINER_KINDS.has(s.kind)) {
        sigs.push(`${KIND_WORDS[s.kind]} ${s.name}${anchor(startLn, endLn)}`);
        const members = [];
        const nested = [];
        for (const c of s.children || []) {
          if (CONTAINER_KINDS.has(c.kind)) { nested.push(c); continue; }
          if (!LEAF_KINDS.has(c.kind)) continue;
          const detail = _compact(c.detail);
          members.push({
            text: `${c.name}${detail ? ': ' + detail : ''}`,
            s: c.range.start.line + 1,
            e: c.range.end.line + 1,
          });
        }
        for (const mem of capMembersWithNotice(members, MEMBER_LIMIT)) {
          sigs.push(mem.s ? `  ${mem.text}${anchor(mem.s, mem.e)}` : `  ${mem.text}`);
        }
        walk(nested);
      } else if (LEAF_KINDS.has(s.kind)) {
        const detail = _compact(s.detail);
        sigs.push(`${s.name}${detail ? ': ' + detail : ''}${anchor(startLn, endLn)}`);
      }
    }
  };
  walk(symbols);
  return sigs;
}

/**
 * Extract signatures for a file via its registered language server.
 * Returns null on any failure so the caller falls back to the regex tier.
 * @param {string} filePath - absolute path
 * @param {string} src - file content
 * @param {object} [serverOverrides] - `exactness.lspServers` (ext → cmd array)
 * @param {string} [cwd] - project root; enables the cross-run cache
 * @returns {{ sigs: string[], label: string|null }|null}
 */
function extractViaLsp(filePath, src, serverOverrides, cwd) {
  if (!src || typeof src !== 'string') return null;
  const ext = path.extname(filePath).toLowerCase();
  const cmd = serverFor(ext, serverOverrides);
  if (!Array.isArray(cmd) || cmd.length === 0) return null;
  const cmdKey = cmd.join(' ');
  if (_deadServers.has(cmdKey)) return null;

  const server = _resolveServer(cmd[0], cwd);
  if (!server) {
    _deadServers.add(cmdKey);
    return null;
  }
  const cache = cwd ? _loadCache(cwd) : null;
  const key = `${crypto.createHash('sha1').update(src).digest('hex')}|${cmdKey}|${server.stat}`;
  if (cache && Array.isArray(cache.entries[key])) {
    return { sigs: cache.entries[key], label: cache.servers[cmdKey] || null };
  }

  const languageId = LANGUAGE_IDS[ext] || 'plaintext';
  const out = documentSymbols([server.program, ...cmd.slice(1)], filePath, src, languageId);
  if (!out || out.missing || !out.symbols) {
    if (out && out.missing) _deadServers.add(cmdKey);
    return null;
  }

  const sigs = capWithNotice(_render(out.symbols), PER_FILE_LIMIT, 'signatures');
  if (sigs.length === 0) return null;

  const label = `${out.serverName || path.basename(cmd[0])}@${out.serverVersion || 'unknown'}`;
  if (cache && key) {
    cache.entries[key] = sigs;
    cache.servers[cmdKey] = label;
    _saveCache();
  }
  return { sigs, label };
}

/** Register a label once the caller has ACCEPTED the LSP result — a result
 * rejected by the quality guard must not put its server in the header. */
function acceptLabel(label) {
  if (label) _labels.add(label);
}

/** Toolchain labels for servers whose results were actually used this run. */
function toolchainLabels() {
  return [..._labels].sort();
}

module.exports = { extractViaLsp, serverFor, acceptLabel, toolchainLabels, DEFAULT_SERVERS };
