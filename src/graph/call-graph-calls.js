'use strict';

const fs = require('fs');
const path = require('path');
const { CALL_GRAPH_EXTS, DECL_RE, DEFAULT_WALK_DEPTH, JVM_KEYWORDS, NON_CALL } = require('./call-graph-lang');

// Collect `name(` call tokens within [start,end) of masked source.
function callsInRange(masked, start, end) {
  const slice = masked.slice(start, end);
  const names = new Set();
  const re = /([A-Za-z_$][\w$]*)\s*\(/g;
  let m;
  while ((m = re.exec(slice)) !== null) {
    // skip a `.name(` method access — resolved separately via receiverCallsInRange
    const before = slice[m.index - 1];
    if (before === '.') continue;
    if (!NON_CALL.has(m[1])) names.add(m[1]);
  }
  return names;
}

// Collect `receiver.method(` pairs within [start,end). A chained or computed
// receiver (`a.b().c(`, `arr[0].c(`) is skipped: only a plain identifier can be
// looked up in the declaration map, and guessing is worse than no edge.
function receiverCallsInRange(masked, start, end) {
  const slice = masked.slice(start, end);
  const out = [];
  const re = /([A-Za-z_$][\w$]*)\s*\.\s*([A-Za-z_$][\w$]*)\s*\(/g;
  let m;
  while ((m = re.exec(slice)) !== null) {
    const before = slice[m.index - 1];
    if (before === '.' || before === ')' || before === ']') continue;
    if (NON_CALL.has(m[2])) continue;
    out.push({ receiver: m[1], method: m[2] });
  }
  return out;
}

function buildTypeMap(masked) {
  const map = new Map();
  let m;
  DECL_RE.lastIndex = 0;
  while ((m = DECL_RE.exec(masked)) !== null) {
    const [, type, name] = m;
    if (JVM_KEYWORDS.has(type) || JVM_KEYWORDS.has(name)) continue;
    if (!map.has(name)) map.set(name, type);   // first declaration wins — deterministic
  }
  return map;
}

function _walk(dir, excludeSet, out, depth, maxDepth) {
  if (depth > (maxDepth === undefined ? DEFAULT_WALK_DEPTH : maxDepth)) return;
  let entries;
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch (_) { return; }
  if (require('../util/vendored-dir').isEnvironmentRoot(entries)) return;
  for (const e of entries) {
    if (excludeSet.has(e.name) || e.name.startsWith('.') || require('../util/vendored-dir').isVendoredName(e.name)) continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) _walk(full, excludeSet, out, depth + 1, maxDepth);
    else if (e.isFile()) {
      if (CALL_GRAPH_EXTS.has(path.extname(e.name).toLowerCase())) out.push(full);
    }
  }
}

/**
 * Module loads the import graph cannot follow, per file.
 *
 * Two forms, both common in this codebase: a `require()` whose argument is not
 * a static string literal, and the bundle-safe wrappers (`requireSourceOrBundled`,
 * `__require`) that take a literal but are invisible to a resolver looking for
 * `require`/`import`. Each one is a caller edge that may exist and was not seen.
 */
function countDynamicLoads(src) {
  if (!src) return 0;
  let n = 0;
  const dynamicRequire = /\brequire\s*\(\s*(?!['"`])/g;
  const wrappers = /\b(?:requireSourceOrBundled|__require)\s*\(/g;
  while (dynamicRequire.exec(src)) n++;
  while (wrappers.exec(src)) n++;
  return n;
}

module.exports = { _walk, buildTypeMap, callsInRange, countDynamicLoads, receiverCallsInRange };
