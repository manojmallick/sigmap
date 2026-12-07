'use strict';

/**
 * A failure SigMap deliberately carries on past: a fallback, a missing optional
 * file, an unreadable directory skipped (#1113).
 *
 * Silent by default, so output does not change. With `SIGMAP_DEBUG=1` it names
 * where it happened and why on stderr. stderr is used because stdout carries
 * the MCP protocol and machine-readable output.
 *
 *   try { ... } catch (err) { swallow(err, 'retrieval/ranker buildSigIndex'); }
 *
 * A failure the user must hear about is reported where it happens, not routed
 * through this.
 *
 * @param {unknown} err the caught value
 * @param {string} where module and function, e.g. `config/loader loadRemoteBase`
 */
function swallow(err, where) {
  if (process.env.SIGMAP_DEBUG !== '1') return;
  const why = err && typeof err === 'object' && 'message' in err ? String(err.message) : String(err);
  process.stderr.write(`[sigmap debug] ${where}: ${why}\n`);
}

module.exports = { swallow };
