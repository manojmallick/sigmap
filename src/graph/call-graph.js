'use strict';

/**
 * Method/caller-level call-graph (D4 v1, languages expanded in GR1).
 *
 * Builds symbol-level edges — which function calls which function — for JS/TS,
 * Python, Java, Go, and Rust. Deterministic, zero-dependency, regex +
 * brace/indent matching. Call sites are resolved with high precision: a call
 * resolves to a definition of that name in the *same file* first, then in a
 * *directly-imported* file (via the existing file-level import graph). Names
 * that resolve to no repo definition produce no edge — over-approximation
 * noise is avoided. Constructs that can't be parsed dependency-free are
 * skipped (less fidelity, never a parser dep).
 *
 * Symbol IDs are `relPath#symbolName` (forward-slashed, relative to cwd).
 *
 * @module src/graph/call-graph
 */
const fs = require('fs');
const path = require('path');
const { build } = require('./builder');
const { resolveGraphDirs, configuredSrcDirs } = require('./src-dirs');
const { swallow } = require('../util/swallow');
const { graphKey } = require('./path-key');

const { _walk, buildTypeMap, callsInRange, countDynamicLoads, receiverCallsInRange } = require('./call-graph-calls');
const { CALL_GRAPH_EXTS, CALL_GRAPH_FAMILIES, DEFAULT_WALK_DEPTH, GO_EXTS, JAVA_EXTS, extractDefs, javaTypeDecl, maskFor, maskJs, maskPy, maskRust, symId, toRel } = require('./call-graph-lang');

// Kept beside its callers: the call graph resolves a call to a definition in the same file first,
// and this file's calls to normalizePath must keep resolving here, not to another module's copy.
function normalizePath(p) { return graphKey(p); }

/**
 * Build the method-level call-graph for a project.
 *
 * @param {string} cwd
 * @param {object} [opts]
 * @param {string[]} [opts.srcDirs=['src','app','lib']]
 * @param {string[]} [opts.exclude]
 * @param {string[]} [opts.files]  explicit absolute file list (skips the walk)
 * @returns {{
 *   forward: Map<string,string[]>,   // callerId → calleeIds
 *   reverse: Map<string,string[]>,   // calleeId → callerIds
 *   defs:    Map<string,{file:string,name:string,line:number}>
 * }}
 */
function buildCallGraph(cwd, opts = {}) {
  let files = opts.files ? opts.files.map((f) => path.resolve(f)) : [];
  let srcDirs = opts.srcDirs;
  let exclude = opts.exclude;
  if (!opts.files) {
    // Same resolution as the dependency graph (#560, #934): explicit opts →
    // the project's own config → the source roots detection chose plus the
    // historical defaults. Without the last step this is empty on any repo
    // whose sources are not under src/app/lib — and so is `--callers`.
    if (srcDirs == null) {
      const dirs = resolveGraphDirs(cwd, ['src', 'app', 'lib']);
      srcDirs = dirs.srcDirs;
      if (exclude == null && dirs.exclude) exclude = dirs.exclude;
    }
  }
  const excludeSet = new Set(exclude || ['node_modules', '.git', 'dist', 'build', 'coverage', 'vendor']);
  if (!opts.files) {
    for (const sd of srcDirs) {
      const abs = path.resolve(cwd, sd);
      if (fs.existsSync(abs)) _walk(abs, excludeSet, files, 0, opts.maxDepth);
    }
    // Roots may nest (`.` beside `src`); a file is one node however often the
    // walk reached it.
    files = [...new Set(files)];
  }

  // File-level import graph (for precise call-site resolution). Keys normalized.
  let fileGraph;
  try { fileGraph = build(files, cwd); } catch (_) { fileGraph = { forward: new Map() }; }

  // Per-file definitions + name→file lookups.
  const perFileDefs = new Map();   // absFile → def[]
  const defsByName = new Map();     // absFile → Map<name, symbolId[]>
  const normToAbs = new Map();      // normalized abs → abs
  const defs = new Map();           // symbolId → {file,name,line}

  // JVM convention: a public type lives in a file of the same name. This is the
  // deterministic type→file mapping receiver resolution needs, with no AST.
  const fileByTypeName = new Map();   // 'UserService' → [absFile]
  for (const f of files) {
    const ext = path.extname(f).toLowerCase();
    if (JAVA_EXTS.has(ext)) {
      const base = path.basename(f, path.extname(f));
      if (!fileByTypeName.has(base)) fileByTypeName.set(base, []);
      fileByTypeName.get(base).push(f);
    }
  }

  // interface/superclass name → implementing files, for the Spring hop below.
  const implsByType = new Map();     // 'PaymentService' → [{ file, isBean, isPrimary }]
  for (const f of files) {
    if (!JAVA_EXTS.has(path.extname(f).toLowerCase())) continue;
    let decl;
    try { decl = javaTypeDecl(maskJs(fs.readFileSync(f, 'utf8'))); } catch (_) { continue; }
    if (!decl) continue;
    for (const sup of decl.supers) {
      if (!implsByType.has(sup)) implsByType.set(sup, []);
      implsByType.get(sup).push({ file: f, isBean: decl.isBean, isPrimary: decl.isPrimary });
    }
  }

  /**
   * The single implementing file for a type, or null when it is ambiguous.
   * One implementation resolves outright; several resolve only via @Primary.
   * Anything still ambiguous yields no edge — polymorphism is not guessed.
   */
  const soleImpl = (typeName) => {
    const cands = implsByType.get(typeName) || [];
    if (cands.length === 1) return cands[0].file;
    const primary = cands.filter((c) => c.isPrimary);
    if (primary.length === 1) return primary[0].file;
    return null;
  };

  // #768: a zero here means "no edge was found", not "no caller exists". The
  // two systematic blind spots are counted while scanning so the formatter can
  // say which, instead of asserting a safety property the graph cannot support.
  let dynamicLoads = 0;
  for (const f of files) {
    normToAbs.set(normalizePath(path.resolve(f)), path.resolve(f));
    let src;
    try { src = fs.readFileSync(f, 'utf8'); } catch (_) { continue; }
    dynamicLoads += countDynamicLoads(src);
    const fileDefs = extractDefs(f, src);
    if (!fileDefs) continue;
    perFileDefs.set(f, fileDefs);
    const byName = new Map();
    for (const d of fileDefs) {
      const id = symId(cwd, f, d.name);
      defs.set(id, { file: toRel(cwd, f), name: d.name, line: d.line });
      if (!byName.has(d.name)) byName.set(d.name, []);
      byName.get(d.name).push(id);
    }
    defsByName.set(f, byName);
  }

  const forward = new Map();
  const reverse = new Map();
  // Additive: `forward`/`reverse` keep their existing shape, so every current
  // consumer is unaffected. Confidence is looked up by "from\u0000to".
  const edgeConfidence = new Map();
  const addEdge = (from, to, confidence) => {
    if (from === to) return;
    if (!forward.has(from)) forward.set(from, new Set());
    forward.get(from).add(to);
    if (!reverse.has(to)) reverse.set(to, new Set());
    reverse.get(to).add(from);
    if (confidence) {
      const k = from + '\u0000' + to;
      // A 'high' resolution never loses to a later 'medium' one.
      if (edgeConfidence.get(k) !== 'high') edgeConfidence.set(k, confidence);
    }
  };

  for (const [f, fileDefs] of perFileDefs.entries()) {
    const masked = maskFor(f, fs.readFileSync(f, 'utf8'));
    // resolution scope: this file's defs, then directly-imported files' defs
    const importedAbs = (fileGraph.forward.get(normalizePath(path.resolve(f))) || [])
      .map((nf) => normToAbs.get(nf)).filter(Boolean);
    // Go/Java: same-package symbols are visible with no import statement, and
    // a package is (in practice) a directory — extend the scope to same-dir
    // same-language siblings. Sorted for deterministic resolution order.
    const ext = path.extname(f).toLowerCase();
    if (GO_EXTS.has(ext) || JAVA_EXTS.has(ext)) {
      const siblings = [...perFileDefs.keys()]
        .filter((o) => o !== f && path.dirname(o) === path.dirname(f) && path.extname(o).toLowerCase() === ext)
        .sort();
      importedAbs.push(...siblings);
    }
    // Receiver types come from declarations anywhere in the file: fields are
    // declared outside any method body, locals inside one.
    const typeMap = JAVA_EXTS.has(ext) ? buildTypeMap(masked) : null;
    // Types reachable from this file, by name — imports first, then same-package
    // siblings, so an import always wins over a coincidental sibling name.
    const scopeByTypeName = new Map();
    if (typeMap) {
      for (const imp of importedAbs) {
        const base = path.basename(imp, path.extname(imp));
        if (!scopeByTypeName.has(base)) scopeByTypeName.set(base, imp);
      }
    }

    for (const d of fileDefs) {
      const callerId = symId(cwd, f, d.name);
      if (!forward.has(callerId)) forward.set(callerId, new Set()); // ensure node exists
      const callees = callsInRange(masked, d.bodyStart, d.bodyEnd);
      for (const nm of callees) {
        const local = (defsByName.get(f) || new Map()).get(nm);
        if (local && local.length) { for (const id of local) addEdge(callerId, id, 'high'); continue; }
        for (const imp of importedAbs) {
          const ids = (defsByName.get(imp) || new Map()).get(nm);
          if (ids && ids.length) { for (const id of ids) addEdge(callerId, id, 'high'); break; }
        }
      }

      // `receiver.method(` — resolve the receiver's declared type to a file.
      if (!typeMap) continue;
      for (const { receiver, method } of receiverCallsInRange(masked, d.bodyStart, d.bodyEnd)) {
        // A receiver that is itself a type name is a static call: `Foo.bar()`.
        const typeName = typeMap.get(receiver)
          || (fileByTypeName.has(receiver) ? receiver : null);
        if (!typeName) continue;                 // unknown receiver → no edge, never a guess

        let target = scopeByTypeName.get(typeName);
        let confidence = 'high';                 // typed receiver, resolved in scope
        if (!target) {
          const candidates = fileByTypeName.get(typeName) || [];
          if (candidates.length !== 1) continue; // ambiguous or absent → no edge
          target = candidates[0];
          confidence = 'medium';                 // type known, but not in this file's scope
        }
        const ids = (defsByName.get(target) || new Map()).get(method);
        if (ids && ids.length) for (const id of ids) addEdge(callerId, id, confidence);

        // Spring: the call names the interface, but the code that runs — and
        // that a reviewer changes — lives in the implementation. Both edges are
        // true, so both are recorded; without the second, blast radius on an
        // implementation is empty.
        const implFile = soleImpl(typeName);
        if (implFile && implFile !== target) {
          const implIds = (defsByName.get(implFile) || new Map()).get(method);
          if (implIds && implIds.length) for (const id of implIds) addEdge(callerId, id, confidence);
        }
      }
    }
  }

  const toArr = (mapOfSets) => {
    const out = new Map();
    for (const [k, set] of mapOfSets.entries()) out.set(k, [...set]);
    return out;
  };
  const scopeRoots = opts.files ? ['(explicit file list)'] : srcDirs;
  return {
    forward: toArr(forward), reverse: toArr(reverse), defs, edgeConfidence,
    scope: { roots: scopeRoots, files: files.length, dynamicLoads },
    // The exclusions this walk used, so "what was not searched" (#979) counts
    // the same tree. Beside `scope`, not in it: `scope` is printed in --json.
    exclude: [...excludeSet],
  };
}

/**
 * Collapse the symbol-level call-graph to FILE-level bidirectional edges for
 * the ranker's neighbor boost (opt-in via `retrieval.callGraphBoost`). A file
 * whose functions call into — or are called by — another file gets an edge in
 * both directions. Keys are `path.resolve`-form absolute paths (matching the
 * ranker's lookups); entries and neighbor lists are sorted for determinism.
 *
 * @param {string} cwd
 * @param {object} [opts] { graph } to inject a prebuilt call graph (tests)
 * @returns {{ forward: Map<string,string[]> }}
 */
function buildCallFileGraph(cwd, opts = {}) {
  const graph = opts.graph || buildCallGraph(cwd, opts);
  const edges = new Map(); // absFile → Set<absFile>
  const add = (a, b) => {
    if (a === b) return;
    if (!edges.has(a)) edges.set(a, new Set());
    edges.get(a).add(b);
  };
  for (const [callerId, calleeIds] of graph.forward.entries()) {
    const callerDef = graph.defs.get(callerId);
    if (!callerDef) continue;
    for (const calleeId of calleeIds) {
      const calleeDef = graph.defs.get(calleeId);
      if (!calleeDef || calleeDef.file === callerDef.file) continue;
      // Keyed through graphKey so the file-level call graph shares ONE key space
      // with the import graph. Previously this kept case while builder.js
      // lowercased, so a lookup correct for one silently missed on the other.
      const a = graphKey(path.resolve(cwd, callerDef.file));
      const b = graphKey(path.resolve(cwd, calleeDef.file));
      add(a, b);
      add(b, a);
    }
  }
  const forward = new Map();
  for (const k of [...edges.keys()].sort()) forward.set(k, [...edges.get(k)].sort());
  return { forward };
}

// The result for a symbol the call graph does not know. `untracked` is added
// only when the symbol is declared in a language the graph cannot read, so a
// genuinely unknown symbol's result is the shape it always was (#979).
function _unresolved(symbol, cwd, scope, exclude) {
  const result = { symbol, resolved: [], direct: [], transitive: [], total: 0, unresolved: true, scope };
  const untracked = _untrackedDeclaration(symbol, cwd);
  if (untracked) { result.untracked = untracked; return result; }
  // Not in the signature index either — which proves little: the index keeps
  // 200 signatures per file at most (25 before #982), so a method of a very large
  // class is absent from it, and so is one in a file outside the detected roots.
  // Say what the search could not read, in the roots it searched.
  if (scope && Array.isArray(scope.roots) && scope.roots.length) {
    try {
      const { censusUntracked } = require('./language-support');
      const census = censusUntracked(cwd, {
        srcDirs: scope.roots, exts: CALL_GRAPH_EXTS, exclude,
      });
      if (census.untracked > 0) {
        result.unsearched = { files: census.untracked, languages: census.languages.map((l) => ({ language: l.label, files: l.files })) };
      }
    } catch (err) { swallow(err, 'graph/call-graph buildCallFileGraph census'); }
  }
  return result;
}

// Resolve a user-supplied symbol (bare name or full `file#name` id) to ids.
function _resolveSymbol(symbol, defs) {
  if (defs.has(symbol)) return [symbol];
  const ids = [];
  for (const id of defs.keys()) if (id.slice(id.indexOf('#') + 1) === symbol) ids.push(id);
  return ids;
}

// BFS over a graph map from seed ids up to maxDepth (0 = unlimited).
function _bfs(seedIds, graph, maxDepth) {
  const direct = new Set();
  const transitive = new Set();
  const visited = new Set(seedIds);
  let frontier = [];
  for (const s of seedIds) for (const nb of (graph.get(s) || [])) if (!visited.has(nb)) { direct.add(nb); visited.add(nb); frontier.push(nb); }
  let depth = 1;
  while (frontier.length && (maxDepth === 0 || depth < maxDepth)) {
    const next = [];
    for (const node of frontier) for (const nb of (graph.get(node) || [])) if (!visited.has(nb)) { transitive.add(nb); visited.add(nb); next.push(nb); }
    frontier = next; depth++;
  }
  return { direct: [...direct], transitive: [...transitive] };
}

// Whether a signature declares `name`: the identifier that ends its head (the
// text before the parameter list, a base-class clause or a body). `public
// static function slug($t)` and `class Str extends Base` both declare; a
// signature that merely mentions the name as a parameter or a type does not.
function _declaresName(sig, name) {
  const head = String(sig).replace(/\s*:\d+(?:-\d+)?\s*$/, '')
    .split(/[({:<]|\s+(?:extends|implements|inherits|with|where)\b/)[0];
  const ids = head.match(/[A-Za-z_$][\w$]*/g);
  return !!ids && ids[ids.length - 1] === name;
}

/**
 * Where an unresolved symbol is declared in a language the call graph cannot
 * read (#979). The signature index covers every language the extractors read;
 * the call graph walks only `CALL_GRAPH_FAMILIES`, so a PHP method is "not
 * found" there for a reason the caller deserves to hear. Null when the symbol
 * is not in the index either (or there is no index): then it really is unknown.
 *
 * @returns {{ language: string, files: string[] }|null}
 */
function _untrackedDeclaration(symbol, cwd) {
  try {
    const { callGraphSupport } = require('./language-support');
    const hash = symbol.indexOf('#');
    if (hash !== -1) {
      // `file#name` is only a file when one exists: `Service#save` and
      // `com.acme.Service#save` are class-qualified names, not paths.
      const file = symbol.slice(0, hash);
      if (!file || !fs.existsSync(path.resolve(cwd, file))) return null;
      const s = callGraphSupport(file);
      return s.tracked ? null : { language: s.label, files: [file] };
    }
    const index = require('../retrieval/ranker').buildSigIndex(cwd, { full: true }); // a declaration past what the ranker reads still counts (#982)
    const files = [];
    const labels = new Set();
    for (const [file, sigs] of index) {
      const s = callGraphSupport(file);
      if (s.tracked || !sigs.some((sig) => _declaresName(sig, symbol))) continue;
      files.push(String(file).replace(/\\/g, '/'));
      labels.add(s.label);
    }
    if (!files.length) return null;
    return { language: [...labels].sort().join(', '), files: files.sort().slice(0, 3) };
  } catch (_) {
    return null;
  }
}

/**
 * Method-level blast radius: everything that (transitively) calls `symbol`.
 *
 * @param {string} symbol  bare name or `file#name`
 * @param {string} cwd
 * @param {object} [opts]  { depth=0, ...buildCallGraph opts }
 * @returns {{ symbol:string, resolved:string[], direct:string[], transitive:string[], total:number, unresolved:boolean }}
 */
function methodImpact(symbol, cwd, opts = {}) {
  const graph = opts.graph || buildCallGraph(cwd, opts);
  const ids = _resolveSymbol(symbol, graph.defs);
  const scope = graph.scope || null;
  if (ids.length === 0) return _unresolved(symbol, cwd, scope, graph.exclude);
  const { direct, transitive } = _bfs(ids, graph.reverse, opts.depth || 0);
  return { symbol, resolved: ids, direct, transitive, total: direct.length + transitive.length, unresolved: false, scope };
}

/**
 * What `symbol` (transitively) calls.
 * @returns {{ symbol:string, resolved:string[], direct:string[], transitive:string[], total:number, unresolved:boolean }}
 */
function methodCallees(symbol, cwd, opts = {}) {
  const graph = opts.graph || buildCallGraph(cwd, opts);
  const ids = _resolveSymbol(symbol, graph.defs);
  const scope = graph.scope || null;
  if (ids.length === 0) return _unresolved(symbol, cwd, scope, graph.exclude);
  const { direct, transitive } = _bfs(ids, graph.forward, opts.depth || 0);
  return { symbol, resolved: ids, direct, transitive, total: direct.length + transitive.length, unresolved: false, scope };
}

// ── Formatters ───────────────────────────────────────────────────────────────
/**
 * What the search actually covered, as a human clause (#768).
 *
 * `--callers` printed `zero method blast radius` — an affirmative safety claim
 * — for symbols that are demonstrably called, because the graph walks srcDirs
 * only and cannot follow dynamic module loads. It could not distinguish "no
 * caller exists" from "no edge was found here", and that is precisely the
 * claim a developer leans on before changing a signature. `--impact` already
 * labels itself a lower bound; this brings the stronger claim into line.
 */
function _scopeClause(scope) {
  if (!scope) return 'lower bound — out-of-scope and dynamically-loaded callers are not resolved';
  const roots = (scope.roots || []).join(', ') || 'the configured source roots';
  const parts = [`searched ${roots}`];
  if (scope.files) parts.push(`${scope.files} file(s)`);
  let clause = `lower bound — ${parts.join(', ')}`;
  if (scope.dynamicLoads > 0) {
    clause += `; ${scope.dynamicLoads} dynamic module load(s) could not be followed`;
  }
  return clause;
}

function formatCallGraph(result, kind) {
  const verb = kind === 'callees' ? 'calls' : 'callers of';
  const lines = [`## ${kind === 'callees' ? 'Callees' : 'Callers'}: \`${result.symbol}\``, ''];
  if (result.unresolved) {
    lines.push('_symbol not found in the call-graph._');
    if (result.untracked) {
      const { callNote } = require('./language-support');
      lines.push('', `_${callNote(result.untracked.language, result.untracked.files)}_`);
    } else if (result.unsearched) {
      const { unsearchedNote } = require('./language-support');
      lines.push('', `_${unsearchedNote(result.unsearched)}_`);
    }
    return lines.join('\n');
  }
  const qualifier = _scopeClause(result.scope);
  // Calls through a receiver (`x.m()`) draw no edge outside Java, so an empty or short
  // list for a symbol in TypeScript, Python or Go is not a safe answer (#1074).
  const { receiverCalls, receiverNote } = require('./language-support');
  const rc = receiverCalls(result.resolved);
  const rcLine = rc.length ? [`_${receiverNote(rc, kind)}_`] : [];
  if (result.total === 0) {
    lines.push(kind === 'callees'
      ? `_no repo-defined callee found (${qualifier})._`
      : `_no caller found (${qualifier})._`, ...(rcLine.length ? ['', ...rcLine] : []));
    return lines.join('\n');
  }
  lines.push(`**Total ${verb}:** ${result.total} _(${qualifier})_`, '');
  if (result.direct.length) { lines.push(`### Direct`); for (const id of result.direct) lines.push(`- \`${id}\``); lines.push(''); }
  if (result.transitive.length) { lines.push(`### Transitive`); for (const id of result.transitive) lines.push(`- \`${id}\``); lines.push(''); }
  if (rcLine.length) lines.push(...rcLine, '');
  return lines.join('\n');
}

function formatCallGraphJSON(result, kind) {
  const out = {
    symbol: result.symbol,
    kind: kind === 'callees' ? 'callees' : 'callers',
    resolved: result.resolved,
    direct: result.direct,
    transitive: result.transitive,
    total: result.total,
    unresolved: result.unresolved,
    // The same qualification the human output carries, so a machine consumer
    // cannot read an unqualified zero either (#768).
    lowerBound: true,
    scope: result.scope || null,
  };
  // Present only for a symbol declared in a language the call graph cannot
  // read, so every other result keeps its shape (#979).
  if (result.untracked) {
    out.graph = require('./language-support').UNSUPPORTED;
    out.language = result.untracked.language;
    out.declaredIn = result.untracked.files;
  }
  // A symbol the call graph does not know, in roots that hold files it cannot read.
  if (result.unsearched) out.unsearched = result.unsearched;
  // Present only for a symbol in a language whose receiver calls (`x.m()`) the graph
  // does not fully resolve, so every other result keeps its shape (#1074).
  const rc = require('./language-support').receiverCalls(result.resolved);
  if (rc.length) out.receiverCalls = rc.map(({ language, resolved }) => ({ language, resolved }));
  return out;
}

/**
 * `buildCallFileGraph` as the RANKER's opt-in call-neighbour boost has always
 * seen it: the project's pinned srcDirs, else `src app lib`. The detected roots
 * are for the blast-radius surfaces; what ranking is handed waits on #935 (see
 * `buildRankingGraph` in builder.js for the measurement).
 */
function buildRankingCallFileGraph(cwd, opts = {}) {
  if (opts.srcDirs != null || opts.files) return buildCallFileGraph(cwd, opts);
  return buildCallFileGraph(cwd, Object.assign({}, opts, { srcDirs: configuredSrcDirs(cwd) || ['src', 'app', 'lib'] }));
}

module.exports = {
  buildCallGraph, buildTypeMap, receiverCallsInRange, javaTypeDecl, DEFAULT_WALK_DEPTH, buildCallFileGraph, buildRankingCallFileGraph, methodImpact, methodCallees,
  formatCallGraph, formatCallGraphJSON,
  extractDefs, maskJs, maskPy, maskRust,
  CALL_GRAPH_FAMILIES, CALL_GRAPH_EXTS,
};
