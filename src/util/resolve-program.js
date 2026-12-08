'use strict';

/**
 * Which program a bare name starts.
 *
 * Node hands a name with no directory part (`git`) to the operating system, and on
 * Windows libuv looks in the CURRENT DIRECTORY before PATH. SigMap runs inside the
 * repository it reads, so a `git.exe` committed to a clone would be started by every
 * `git` call, with no configuration at all. A relative PATH entry means the current
 * directory too. `NoDefaultCurrentDirectoryInExePath` is not read by libuv, so the only
 * reliable defence is not to hand the OS a bare name: turn it into the path of the first
 * executable on an absolute PATH entry, and run that.
 *
 * Elsewhere the OS never looks in the current directory for a bare name, so
 * `resolveProgram` returns the name as it is and nothing changes.
 *
 * Zero dependencies, deterministic.
 */

const fs = require('fs');
const path = require('path');
const { swallow } = require('./swallow');

// npm's node_modules/.bin entries are inside a project, and a project is what is being read.
const NPM_BIN_DIR = /(^|[\\/])node_modules[\\/]\.bin[\\/]?$/;

/**
 * The first executable called `name` on an absolute PATH entry that is not the project or
 * the current directory. The name is never handed to the OS as it is.
 *
 * @param {string} name - command with no directory part
 * @param {string} [projectDir]
 * @param {{ platform?: string, env?: object, shims?: boolean }} [opts]
 *   `shims` also accepts `.cmd` and `.bat` (npm-installed command-line tools on Windows)
 * @returns {string|null} absolute path
 */
function findOnPath(name, projectDir, opts = {}) {
  const platform = opts.platform || process.platform;
  const env = opts.env || process.env;
  const hasExt = /\.(exe|com)$/i.test(name) || (opts.shims && /\.(cmd|bat)$/i.test(name));
  const suffixes = platform === 'win32' && !hasExt ? (opts.shims ? ['.exe', '.com', '.cmd', '.bat'] : ['.exe', '.com']) : [''];
  // compared as real paths: the project is often reached through a symlink
  const real = (d) => { try { return fs.realpathSync(d); } catch (_) { return path.resolve(d); } };
  const own = new Set([process.cwd(), projectDir || process.cwd()].map(real));
  for (const dir of String(env.PATH || env.Path || '').split(path.delimiter)) {
    if (!path.isAbsolute(dir) || NPM_BIN_DIR.test(dir) || own.has(real(dir))) continue;
    for (const suffix of suffixes) {
      const candidate = path.join(dir, name + suffix);
      try {
        if (!fs.statSync(candidate).isFile()) continue;
        fs.accessSync(candidate, fs.constants.X_OK);
        return candidate;
      } catch (err) { swallow(err, 'util/resolve-program.js:resolveProgram:stat'); }
    }
  }
  return null;
}

/**
 * What to pass to `spawn`/`execFile` for a bare program name. On Windows an absolute path
 * (or null when there is no such program on PATH); elsewhere the name itself. A name with a
 * directory part is the caller's own choice and is returned as it is.
 *
 * @returns {string|null} null means "not installed": treat it as the OS's ENOENT
 */
function resolveProgram(name, projectDir, opts = {}) {
  if (/[\\/]/.test(name)) return name;
  if ((opts.platform || process.platform) !== 'win32') return name;
  return findOnPath(name, projectDir, opts);
}

/** The error `spawn` gives for a program that is not there, for a caller that never got to spawn. */
function notFoundError(name) {
  const err = new Error(`spawn ${name} ENOENT`);
  err.code = 'ENOENT';
  return err;
}

/** A `spawnSync` result for a program that is not there. */
function notFoundResult(name) {
  return { pid: 0, output: null, stdout: '', stderr: '', status: null, signal: null, error: notFoundError(name) };
}

module.exports = { findOnPath, resolveProgram, notFoundError, notFoundResult };
