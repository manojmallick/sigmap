'use strict';

const fs   = require('fs');
const path = require('path');
const { git } = require('../util/git');

const CONTEXT_FILE = path.join('.github', 'copilot-instructions.md');
const CONTEXT_COLD_FILE = path.join('.github', 'context-cold.md');

function _readContextFiles(cwd) {
  const paths = [path.join(cwd, CONTEXT_FILE), path.join(cwd, CONTEXT_COLD_FILE)];
  const chunks = [];
  for (const p of paths) {
    if (fs.existsSync(p)) chunks.push(fs.readFileSync(p, 'utf8'));
  }
  return chunks.join('\n');
}

/**
 * Stale-index banner for the MCP read tools (#815).
 *
 * `judge` has warned since v8.54.2 (#780) when the context it scores against is
 * older than the sources it describes. The retrieval surfaces answered from the
 * same ground and said nothing, so a stale result was byte-indistinguishable
 * from a fresh one. Both now call `src/judge/context-source.js`, so there is
 * one definition of "stale" rather than one per surface.
 *
 * Best-effort by design: freshness is advisory, and a failure to establish it
 * must never fail the read it annotates.
 *
 * @returns {string} the banner plus a blank line, or '' when fresh/unknowable
 */
function _stalenessBanner(cwd, opts) {
  try {
    const { resolveContextFile, contextStaleness, stalenessWarning, STALE_TAILS } = require('../judge/context-source');
    const contextFile = resolveContextFile(cwd);
    if (!contextFile) return '';
    let config = {};
    try { config = require('../config/loader').loadConfig(cwd); } catch (_) {}
    const warning = stalenessWarning(contextStaleness(contextFile, cwd, config, opts), { tail: STALE_TAILS.mcp });
    return warning ? `> ⚠ ${warning}\n\n` : '';
  } catch (_) { return ''; }
}

// Section header keywords in PROJECT_MAP.md
const MAP_SECTIONS = {
  imports: '### Import graph',
  classes: '### Class hierarchy',
  routes: '### Route table',
  env: '### Environment variables',
  buildci: '### Build & CI',
  manifests: '### Config & manifests',
  migrations: '### Database migrations',
};

/**
 * read_context({ module? }) → string
 *
 * Returns the full context file, or just the sections whose file paths
 * contain the given module substring.
 */
function readContext(args, cwd) {
  const content = _readContextFiles(cwd);
  if (!content) {
    return 'No context file found. Run: node gen-context.js';
  }
  const banner = _stalenessBanner(cwd);

  if (!args || !args.module) return banner + content;

  const mod = args.module.replace(/\\/g, '/').replace(/\/$/, '');
  const lines = content.split('\n');
  const result = [];
  let capturing = false;

  for (const line of lines) {
    if (line.startsWith('### ')) {
      const filePath = line.slice(4).trim().replace(/\\/g, '/');
      // Match if file path starts with mod or contains /mod/ or /mod
      capturing =
        filePath === mod ||
        filePath.startsWith(mod + '/') ||
        filePath.includes('/' + mod + '/') ||
        filePath.includes('/' + mod);
      if (capturing) result.push(line);
      continue;
    }
    if (capturing) result.push(line);
  }

  if (result.length === 0) return `No signatures found for module: ${mod}`;
  return banner + result.join('\n');
}

/**
 * search_signatures({ query }) → string
 *
 * Case-insensitive search through all signature lines.
 * Returns matching lines grouped by file path.
 */
function searchSignatures(args, cwd) {
  if (!args || !args.query) return 'Missing required argument: query';

  const query = args.query.toLowerCase();
  try {
    try { require('../cache/freshen').freshen(cwd); } catch (_) {}
    const { buildSigIndex } = require('../retrieval/ranker');
    // every signature the index keeps: a symbol is found here whenever get_callee_signatures finds it (#982)
    const index = buildSigIndex(cwd, { full: true });
    if (index.size === 0) {
      return 'No context file found. Run: node gen-context.js';
    }

    const result = [];
    for (const [file, sigs] of index.entries()) {
      const hits = sigs.filter((s) => s.toLowerCase().includes(query));
      if (hits.length === 0) continue;
      if (result.length > 0) result.push('');
      result.push(`### ${file}`);
      result.push(...hits);
    }

    if (result.length === 0) return `No signatures found matching: ${args.query}`;
    return _stalenessBanner(cwd, { honorOverlay: true }) + result.join('\n');
  } catch (err) {
    return `_search_signatures failed: ${err.message}_`;
  }
}

/**
 * get_map({ type }) → string
 *
 * Returns a section from PROJECT_MAP.md.
 * type: 'imports' | 'classes' | 'routes'
 */
function getMap(args, cwd) {
  if (!args || !args.type) return 'Missing required argument: type';

  const header = MAP_SECTIONS[args.type];
  if (!header) {
    return `Unknown map type: "${args.type}". Use: ${Object.keys(MAP_SECTIONS).join(', ')}`;
  }

  const mapPath = path.join(cwd, 'PROJECT_MAP.md');
  if (!fs.existsSync(mapPath)) {
    return 'PROJECT_MAP.md not found. Run: node gen-project-map.js';
  }

  const content = fs.readFileSync(mapPath, 'utf8');
  const idx = content.indexOf(header);
  if (idx === -1) {
    return `Section "${header}" not found in PROJECT_MAP.md`;
  }

  // Extract from this header to the next ### header
  const after = content.slice(idx);
  const nextMatch = after.slice(header.length).search(/\n###\s/);
  return nextMatch === -1 ? after : after.slice(0, header.length + nextMatch);
}

/**
 * create_checkpoint({ note? }) → string
 *
 * Returns a markdown checkpoint summarising current project state:
 * - Timestamp and optional user note
 * - Active git branch + last 5 commit messages
 * - Token count of current context file
 * - List of modules present in the context
 * - Route count (if PROJECT_MAP.md exists)
 */
function createCheckpoint(args, cwd) {
  const note = (args && args.note) ? args.note.trim() : '';
  const now = new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
  const lines = [
    '# SigMap Checkpoint',
    `**Created:** ${now}`,
  ];

  if (note) lines.push(`**Note:** ${note}`);
  lines.push('');

  // ── Git info ────────────────────────────────────────────────────────────
  lines.push('## Git state');
  try {
    const branch = git(['rev-parse', '--abbrev-ref', 'HEAD'], { cwd }).trim();
    lines.push(`**Branch:** ${branch}`);
  } catch (_) {
    lines.push('**Branch:** (not a git repo)');
  }

  try {
    const log = git(['log', '--oneline', '-5', '--no-decorate'], { cwd }).trim();
    if (log) {
      lines.push('');
      lines.push('**Recent commits:**');
      for (const l of log.split('\n')) lines.push(`- ${l}`);
    }
  } catch (_) {} // ignore — not every project uses git
  lines.push('');

  // ── Context stats ────────────────────────────────────────────────────────
  lines.push('## Context snapshot');
  const contextPath = path.join(cwd, CONTEXT_FILE);
  if (fs.existsSync(contextPath)) {
    const content = fs.readFileSync(contextPath, 'utf8');
    const tokens = Math.ceil(content.length / 4);

    // Count modules (### headers are file paths)
    const modules = content.split('\n').filter((l) => l.startsWith('### ')).map((l) => l.slice(4).trim());
    lines.push(`**Token count:** ~${tokens}`);
    lines.push(`**Modules in context:** ${modules.length}`);

    if (modules.length > 0) {
      lines.push('');
      lines.push('**Modules:**');
      for (const m of modules.slice(0, 20)) lines.push(`- ${m}`);
      if (modules.length > 20) lines.push(`- … and ${modules.length - 20} more`);
    }
  } else {
    lines.push('_No context file found. Run: node gen-context.js_');
  }
  lines.push('');

  // ── Route summary ────────────────────────────────────────────────────────
  const mapPath = path.join(cwd, 'PROJECT_MAP.md');
  if (fs.existsSync(mapPath)) {
    const mapContent = fs.readFileSync(mapPath, 'utf8');
    const routeLines = mapContent.split('\n').filter((l) => l.startsWith('| ') && !l.startsWith('| Method') && !l.startsWith('|---'));
    if (routeLines.length > 0) {
      lines.push('## Routes');
      lines.push(`**Total routes detected:** ${routeLines.length}`);
      lines.push('');
      for (const r of routeLines.slice(0, 10)) lines.push(r);
      if (routeLines.length > 10) lines.push(`| … | +${routeLines.length - 10} more | |`);
      lines.push('');
    }
  }

  lines.push('---');
  lines.push('_Generated by SigMap `create_checkpoint`_');

  return lines.join('\n');
}

/**
 * get_routing({}) → string
 *
 * Reads the current context file, classifies all indexed files by complexity,
 * and returns a formatted markdown routing guide showing which files belong
 * to the fast/balanced/powerful model tier.
 */
function getRouting(args, cwd) {
  const contextPath = path.join(cwd, CONTEXT_FILE);
  // Model names come from the dated profile, never a literal here (#778).
  const { resolveProfile, asOfLabel } = require('../config/models');
  const { tierInfo } = require('../routing/hints');
  let profile = resolveProfile();
  try { profile = resolveProfile(require('../config/loader').loadConfig(cwd)); } catch (_) {}
  if (!fs.existsSync(contextPath)) {
    return (
      '_No context file found. Run `node gen-context.js --routing` first._\n\n' +
      'This generates routing hints that map each file to a model tier:\n' +
      `- **fast** (${tierInfo('fast', profile).examples}) — config, markup, trivial utilities\n` +
      `- **balanced** (${tierInfo('balanced', profile).examples}) — standard application code\n` +
      `- **powerful** (${tierInfo('powerful', profile).examples}) — complex, security-critical, or large modules\n\n` +
      `Model names: ${asOfLabel(profile)}.`
    );
  }

  // Parse file list from context (### headings are file paths)
  const content = fs.readFileSync(contextPath, 'utf8');
  const fileRels = content.split('\n')
    .filter((l) => l.startsWith('### '))
    .map((l) => l.slice(4).trim());

  // Build synthetic fileEntries for the classifier
  // We don't have live sig arrays here, so rebuild from the context blocks
  const entries = [];
  const blocks = content.split(/^### /m).slice(1); // slice past the header
  for (const block of blocks) {
    const firstLine = block.split('\n')[0].trim();
    const codeBlock = block.match(/```\n([\s\S]*?)```/);
    const sigs = codeBlock ? codeBlock[1].trim().split('\n').filter(Boolean) : [];
    entries.push({ filePath: path.join(cwd, firstLine), sigs });
  }

  try {
    const { classifyAll } = require('../../src/routing/classifier');
    const { formatRoutingSection } = require('../../src/routing/hints');
    const groups = classifyAll(entries, cwd);
    return formatRoutingSection(groups, profile);
  } catch (err) {
    return `_Routing classification failed: ${err.message}_`;
  }
}

/**
 * Why a file with no indexed signatures is not indexed, when the answer is that it is
 * generated (#876): re-running the generator would not change it, so the generic
 * "Run: node gen-context.js" is advice that cannot help.
 * @returns {string|null}
 */
function _generatedNote(abs, rel) {
  let fd;
  try {
    const size = fs.statSync(abs).size;
    fd = fs.openSync(abs, 'r');
    const head = Buffer.alloc(Math.min(4096, size));
    fs.readSync(fd, head, 0, head.length, 0);
    const tail = Buffer.alloc(Math.min(512, size));
    fs.readSync(fd, tail, 0, tail.length, size - tail.length);
    const why = require('../util/file-class').generatedReason(rel, head.toString('utf8'), tail.toString('utf8'));
    return why ? `_Not indexed: this file looks generated (${why}). Index the sources it is built from; re-running the generator will not add it._` : null;
  } catch (_) {
    return null;
  } finally {
    if (fd !== undefined) { try { fs.closeSync(fd); } catch (_) { /* already closed */ } }
  }
}

/**
 * explain_file({ path }) → string
 *
 * Returns a file's signatures, its direct imports, and files that import it.
 * path: relative path from project root (e.g. 'src/services/auth.ts')
 */
function explainFile(args, cwd) {
  if (!args || !args.path) return 'Missing required argument: path';

  const targetRel = args.path.replace(/\\/g, '/').replace(/^\//, '');
  const targetAbs = path.resolve(cwd, targetRel);
  const contextPath = path.join(cwd, CONTEXT_FILE);

  const lines = ['# explain_file: ' + targetRel, ''];

  // ── Signatures (hot + cold + cache via buildSigIndex) ───────────────────
  lines.push('## Signatures');
  let indexedFiles = [];

  try {
    const { buildSigIndex } = require('../retrieval/ranker');
    const index = buildSigIndex(cwd, { full: true }); // one file: all of what the index keeps of it (#982)
    let sigs = index.get(targetRel);
    if (!sigs) {
      for (const [file, fileSigs] of index.entries()) {
        if (file === targetRel || file.endsWith('/' + targetRel) || targetRel.endsWith('/' + file)) {
          sigs = fileSigs;
          break;
        }
      }
    }
    if (sigs && sigs.length > 0) {
      lines.push(...sigs);
    } else {
      let pathOnly = false;
      try { pathOnly = require('../retrieval/sig-index-store').readFullIndexMeta(cwd).bare.includes(targetRel); } catch (_) { /* no index */ }
      lines.push(pathOnly
        ? '_No signatures to list: the extractor reads nothing from this file, so it is ranked by its path only (query_context can return it)._'
        : (_generatedNote(targetAbs, targetRel) || '_No signatures indexed for this file. Run: node gen-context.js_'));
    }
    indexedFiles = [...index.keys()].map((rel) => path.resolve(cwd, rel));
  } catch (_) {
    lines.push('_No context file found. Run: node gen-context.js_');
  }

  if (!fs.existsSync(targetAbs)) {
    lines.push('');
    lines.push('> File not found on disk: ' + targetRel);
    return lines.join('\n');
  }

  lines.push('');

  // ── Direct imports ────────────────────────────────────────────────────────
  lines.push('## Imports (direct dependencies)');
  try {
    const { extractImports } = require('../map/import-graph');
    const fileContent = fs.readFileSync(targetAbs, 'utf8');
    const fileSet = new Set(indexedFiles);
    fileSet.add(targetAbs);
    const imports = extractImports(targetAbs, fileContent, fileSet);
    if (imports.length > 0) {
      for (const imp of imports) lines.push('- ' + path.relative(cwd, imp).replace(/\\/g, '/'));
    } else {
      lines.push('_No resolvable relative imports found._');
    }
  } catch (err) {
    lines.push('_Could not analyze imports: ' + err.message + '_');
  }

  lines.push('');

  // ── Callers (reverse-import lookup) ──────────────────────────────────────
  lines.push('## Callers (files that import this file)');
  try {
    const { extractImports } = require('../map/import-graph');
    const fileSet = new Set(indexedFiles);
    fileSet.add(targetAbs);
    const callers = [];
    for (const f of indexedFiles) {
      if (f === targetAbs || !fs.existsSync(f)) continue;
      try {
        const fc = fs.readFileSync(f, 'utf8');
        const imps = extractImports(f, fc, fileSet);
        if (imps.includes(targetAbs)) callers.push(path.relative(cwd, f).replace(/\\/g, '/'));
      } catch (_) {}
    }
    if (callers.length > 0) {
      for (const c of callers) lines.push('- ' + c);
    } else {
      lines.push('_No indexed files import this file._');
    }
  } catch (err) {
    lines.push('_Could not analyze callers: ' + err.message + '_');
  }

  return lines.join('\n');
}

/**
 * list_modules({}) → string
 *
 * Lists all srcDir modules present in the context file, sorted by token count
 * descending. Helps agents decide which module to query with read_context.
 */
function listModules(args, cwd) {
  try {
    const { buildSigIndex } = require('../retrieval/ranker');
    const index = buildSigIndex(cwd);
    if (index.size === 0) {
      return 'No context file found. Run: node gen-context.js';
    }

    const groups = Object.create(null); // no prototype: a directory may be called `constructor`
    for (const [rel, sigs] of index.entries()) {
      const parts = rel.replace(/\\/g, '/').split('/');
      const mod = parts.length > 1 ? parts[0] : '.';
      if (!groups[mod]) groups[mod] = { fileCount: 0, tokenCount: 0 };
      groups[mod].fileCount++;
      groups[mod].tokenCount += Math.ceil(sigs.join('\n').length / 4);
    }

  const sorted = Object.entries(groups)
    .map(([mod, data]) => ({ module: mod, fileCount: data.fileCount, tokenCount: data.tokenCount }))
    .sort((a, b) => b.tokenCount - a.tokenCount);

  if (sorted.length === 0) return 'No modules found in context file.';

  const total = sorted.reduce((s, m) => s + m.tokenCount, 0);

  return [
    '# Modules',
    '',
    '| Module | Files | Tokens |',
    '|--------|-------|--------|',
    ...sorted.map((m) => `| ${m.module} | ${m.fileCount} | ~${m.tokenCount} |`),
    '',
    `**Total context tokens: ~${total}**`,
    '',
    '_Use `read_context({ module: "name" })` to get signatures for a specific module._',
  ].join('\n');
  } catch (err) {
    return `_list_modules failed: ${err.message}_`;
  }
}

/**
 * query_context({ query, topK? }) → string
 *
 * Ranks context-file entries by relevance to the query and returns the
 * top-K most relevant files with their signatures and scores.
 */
function queryContext(args, cwd) {
  if (!args || !args.query) return 'Missing required argument: query';

  try {
    const { rank, buildSigIndex, formatRankTable } = require('../retrieval/ranker');
    const { buildRankingGraph } = require('../graph/builder');
    const index = buildSigIndex(cwd, { bare: true }); // a file with no signatures can still be ranked on its path
    if (index.size === 0) return 'No signatures indexed. Run: node gen-context.js';

    const topK = Math.min(Math.max(1, parseInt(args.topK, 10) || 10), 25);
    // Build dependency graph for neighbor boost — non-fatal if it fails
    let graph = null;
    try { graph = buildRankingGraph(cwd); } catch (_) {}
    // Opt-in call-graph neighbor boost + surface enrichment + centrality blend — non-fatal
    let callGraph = null;
    let centrality = null;
    let expansions = null;
    let bodyWords = null;
    try {
      const { loadConfig } = require('../config/loader');
      const retrieval = loadConfig(cwd).retrieval;
      if (retrieval && retrieval.callGraphBoost) {
        callGraph = require('../graph/call-graph').buildRankingCallFileGraph(cwd);
      }
      if (retrieval && retrieval.surfaceEnrichment) {
        require('../retrieval/enrich-from-maps').enrichWithSurfaces(index, cwd);
      }
      if (retrieval && retrieval.centralityBlend && graph) {
        centrality = require('../graph/centrality').computeCentrality(graph);
      }
      if (retrieval && retrieval.minedExpansions) {
        expansions = require('../retrieval/mined-expansions').loadOrMine(cwd).expansions;
      }
      if (retrieval && retrieval.bodyWords) {
        bodyWords = require('../retrieval/body-words').loadOrBuild(cwd, index);
      }
    } catch (_) {}
    const results = rank(args.query, index, { topK, cwd, graph, callGraph, centrality, expansions, bodyWords });
    return _stalenessBanner(cwd, { honorOverlay: true }) + formatRankTable(results, args.query);
  } catch (err) {
    return `_query_context failed: ${err.message}_`;
  }
}

/**
 * get_method_impact({ symbol, direction?, depth? }) → string
 *
 * Method-level blast radius (GR2): every function that transitively calls
 * `symbol` (direction 'callers', default), or everything it calls ('callees').
 */
function getMethodImpact(args, cwd) {
  if (!args || !args.symbol) return 'Missing required argument: symbol';

  try {
    const { methodImpact, methodCallees, formatCallGraph } = require('../graph/call-graph');
    const kind = args.direction === 'callees' ? 'callees' : 'callers';
    const depth = Math.max(0, parseInt(args.depth, 10) || 0);
    const result = kind === 'callees'
      ? methodCallees(args.symbol, cwd, { depth })
      : methodImpact(args.symbol, cwd, { depth });
    return formatCallGraph(result, kind);
  } catch (err) {
    return `_get_method_impact failed: ${err.message}_`;
  }
}

/**
 * get_impact({ file, depth? }) → string
 *
 * Returns a formatted markdown impact report for the given file:
 * direct importers, transitive importers, affected tests, affected routes.
 */
function getImpact(args, cwd) {
  if (!args || !args.file) return 'Missing required argument: file';

  try {
    // View over the knowledge map (#632): cached store instead of a per-call
    // graph rebuild; same BFS semantics and rendering as the old path.
    const km = require('../map/knowledge-map');
    const { formatImpact } = require('../graph/impact');
    const depth = Math.max(0, parseInt(args.depth, 10) || 3);
    const rel = path.isAbsolute(args.file) ? path.relative(cwd, args.file) : String(args.file);
    const map = km.loadOrBuild(cwd);
    return formatImpact(km.impactView(map, rel, depth, cwd));
  } catch (err) {
    return `_get_impact failed: ${err.message}_`;
  }
}

/**
 * get_lines({ file, start, end }) → string
 *
 * Surgical Context demand-driven fetch: returns an exact, clamped line range from a
 * source file. The path is resolved inside the project root (no traversal escape) and
 * the returned lines are secret-scanned via the same redactor used for signatures.
 */
function getLines(args, cwd) {
  if (!args || !args.file) return 'Missing required argument: file';

  const rel = String(args.file).replace(/\\/g, '/').replace(/^\//, '');
  const abs = path.resolve(cwd, rel);

  // Sandbox: refuse paths that resolve outside the project root.
  const root = path.resolve(cwd);
  if (abs !== root && !abs.startsWith(root + path.sep)) {
    return `Refused: ${rel} resolves outside the project root`;
  }
  if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) {
    return `File not found: ${rel}`;
  }

  const start = parseInt(args.start, 10);
  const end = parseInt(args.end, 10);
  if (!Number.isFinite(start) || !Number.isFinite(end)) {
    return 'Arguments "start" and "end" must be numbers (1-based line numbers).';
  }

  let lines;
  try {
    lines = fs.readFileSync(abs, 'utf8').split('\n');
  } catch (err) {
    return `Could not read ${rel}: ${err.message}`;
  }

  const total = lines.length;
  const from = Math.max(1, Math.min(start, end));
  const to = Math.min(total, Math.max(start, end));
  if (from > total) return `${rel} has only ${total} lines; requested ${start}-${end}`;

  const slice = lines.slice(from - 1, to);

  // Redaction scan: reuse the signature secret scanner line-by-line.
  let safeLines = slice;
  try {
    const { scan } = require('../security/scanner');
    safeLines = scan(slice, rel).safe;
  } catch (_) {} // non-fatal: fall back to raw slice

  return [
    `# ${rel}:${from}-${to}`,
    '```',
    ...safeLines,
    '```',
  ].join('\n');
}

/**
 * read_memory({ limit? }) → string
 *
 * Recall the cross-session decision log (notes) plus the last ranking-session
 * focus, formatted for an agent to consume at the start of a task.
 */
function readMemory(args, cwd) {
  let limit = parseInt(args && args.limit, 10);
  if (!Number.isFinite(limit) || limit <= 0) limit = 10;
  limit = Math.min(limit, 50);

  const out = ['# SigMap memory'];

  let notes = [];
  try {
    const { readNotes, formatNotes } = require('../session/notes');
    notes = readNotes(cwd, limit);
    out.push('');
    out.push(`## Recent notes (${notes.length})`);
    // Most recent first for quick scanning.
    out.push(formatNotes(notes.slice().reverse()));
  } catch (_) {
    out.push('');
    out.push('_No notes available._');
  }

  // Last ranking-session focus (if any) — extends src/session/memory.js.
  try {
    const { loadSession } = require('../session/memory');
    const s = loadSession(cwd);
    if (s && (s.lastQuery || (s.topFiles && s.topFiles.length))) {
      out.push('');
      out.push('## Last session');
      if (s.lastQuery) out.push(`**Last query:** ${s.lastQuery}`);
      if (s.topFiles && s.topFiles.length) {
        out.push(`**Focus files:** ${s.topFiles.map((f) => f.file).slice(0, 5).join(', ')}`);
      }
    }
  } catch (_) { /* session optional */ }

  return out.join('\n');
}

/**
 * get_budget({ session?, budgetTokens? }) → string
 *
 * Session spend ledger (F1): estimated tokens SigMap emitted this session,
 * optional budget remaining, and context freshness. Estimates only (chars/4);
 * does NOT see the host chat's total spend.
 */
function getBudget(args, cwd) {
  const { budgetStatus } = require('../tracking/budget');
  let config = {};
  try { config = require('../config/loader').loadConfig(cwd) || {}; } catch (_) {}
  const opts = { config };
  if (args && args.session) opts.session = String(args.session);
  if (args && args.budgetTokens != null) opts.budgetTokens = Number(args.budgetTokens);
  const s = budgetStatus(cwd, opts);

  const out = ['# SigMap session spend (estimates — chars/4; SigMap-emitted tokens only)'];
  out.push('');
  out.push(`Session   : ${s.session}`);
  out.push(`Ops       : ${s.ops}`);
  out.push(`Spent     : ~${s.spentTokens.toLocaleString()} tokens (baseline ~${s.baselineTokens.toLocaleString()}, saved ~${s.savedTokens.toLocaleString()})`);
  if (s.budgetTokens != null) {
    out.push(`Budget    : ${s.budgetTokens.toLocaleString()} → remaining ~${s.remainingTokens.toLocaleString()} (${s.pctUsed}% used)${s.overBudget ? '  ⚠ OVER BUDGET' : ''}`);
    if (s.overBudget || (s.pctUsed != null && s.pctUsed >= 80)) {
      out.push('Advice    : prefer terse output, squeeze large inputs, summarize-then-drop context.');
    }
  } else {
    out.push('Budget    : none set (config sessionBudgetTokens or budgetTokens arg)');
  }
  out.push(s.context.exists
    ? `Context   : ${s.context.ageDays} day(s) old${s.context.stale ? ` — STALE (> ${s.context.ttlDays}d TTL); re-run sigmap` : ''}`
    : 'Context   : no generated context found — run sigmap first');
  if (s.measured) {
    const { formatUsage, NOTE } = require('../session/render');
    out.push(`Measured  : ${formatUsage(s.measured.usage)}  [${s.measured.provenance}] — ${NOTE}${s.measured.coverage === 'main' ? '; main conversation only' : ''}`);
  }
  return out.join('\n');
}

/**
 * log_session_usage({ id?, model?, usage? }) → string
 *
 * Record the calling agent's own usage as an `agent-reported` session (#951).
 * Never throws for bad input: a malformed `usage` is stored as `unavailable` and
 * the reason is returned, so the agent can correct it. What it prints is what
 * the store now holds for the id, which is not always this call's report — a
 * measured transcript of the same session outranks a self-report.
 *
 * @param {object} args
 * @param {string} cwd
 * @param {{ client?: string, token: string }} [conn] the MCP connection (client name, per-connection token)
 */
function logSessionUsage(args, cwd, conn) {
  const { recordFromMcp } = require('../session/capture');
  const store = require('../session/store');
  const { formatUsage } = require('../session/render');
  let config = {};
  try { config = require('../config/loader').loadConfig(cwd) || {}; } catch (_) {}
  const r = recordFromMcp(cwd, args, conn, { config });
  const rec = store.readSessions(cwd).sessions.find((s) => s.id === r.id);
  const out = [`logged ${r.id} [${rec ? rec.provenance : 'unavailable'}] ${formatUsage(rec ? rec.usage : null)}`];
  if (r.reason) out.push(`usage recorded as unavailable: ${r.reason}`);
  return out.join('\n');
}

/**
 * get_callee_signatures — return the exact defining signature(s) of named
 * symbols from the index, so an agent never guesses a callee's parameter types.
 * Unknown names get a closest-match suggestion.
 * @param {{symbols:string[]}} args
 * @param {string} cwd
 */
function getCalleeSignatures(args, cwd) {
  const symbols = args && Array.isArray(args.symbols)
    ? args.symbols.map((s) => String(s).trim()).filter(Boolean)
    : null;
  if (!symbols || symbols.length === 0) {
    return 'Missing required argument: symbols (non-empty string[])';
  }

  try {
    try { require('../cache/freshen').freshen(cwd); } catch (_) {}
    const { buildSigIndex } = require('../retrieval/ranker');
    const { buildSymbolCandidates, closestMatch, formatSuggestion } = require('../verify/closest-match');
    const index = buildSigIndex(cwd, { full: true }); // a definition past what the ranker reads still counts (#982)
    if (index.size === 0) return 'No context file found. Run: node gen-context.js';

    // Extract the defining symbol name from a signature line (same rules as
    // buildSymbolCandidates) so we match definitions, not param occurrences.
    const defName = (sig) => {
      const cleaned = String(sig).replace(/\s*:\d+(?:-\d+)?\s*$/, '');
      const m = cleaned.match(/\b(?:async\s+function|function|class|def|interface|type|enum|const|let|var)\s+([A-Za-z_$][\w$]*)/)
        || cleaned.match(/([A-Za-z_$][\w$]*)\s*\(/);
      return m ? m[1] : null;
    };

    const candidates = buildSymbolCandidates(index);
    const blocks = [];
    for (const symbol of symbols) {
      const matches = [];
      for (const [file, sigs] of index.entries()) {
        for (const sig of sigs) {
          if (defName(sig) === symbol) matches.push(`${sig}    (${file})`);
        }
      }
      if (matches.length === 0) {
        const cm = closestMatch(symbol, candidates);
        const hint = cm ? ' — ' + formatSuggestion(cm) : '';
        blocks.push(`### ${symbol}\n_not found in index${hint}_`);
      } else {
        blocks.push(`### ${symbol}\n${matches.join('\n')}`);
      }
    }
    return blocks.join('\n\n');
  } catch (err) {
    return `_get_callee_signatures failed: ${err.message}_`;
  }
}

// ── Layer 1: live-index write hooks ────────────────────────────────────────
// Keep the live overlay (cache/overlay.js) current while an agent creates,
// modifies or deletes files, so the change is visible in the same session.
// buildSigIndex applies the overlay over the base index, and an overlay entry
// REPLACES the file's base entry — so a rename, a removed symbol or a deletion
// shows up too, not only an addition (#926).

/** notify_file_created — extract a file's signatures and index it live. */
function notifyFileCreated(args, cwd) {
  const rel = args && args.path;
  if (!rel) return 'Missing required argument: path';
  try {
    const overlay = require('../cache/overlay');
    const { entryParts } = require('../cache/entry');
    const { loadIgnorePatterns, matchesIgnore } = require('../util/ignore');
    const abs = path.resolve(cwd, rel);
    const key = overlay.relKey(cwd, abs);
    if (!key) return `${rel} is outside the project.`;
    // The filter a full run applies: an ignored file is not resurrected by a hook.
    if (matchesIgnore(key, loadIgnorePatterns(cwd))) return `${rel} is excluded by .contextignore — not indexed.`;
    const at = Date.now();
    let content = args.content;
    if (typeof content !== 'string') {
      try { content = fs.readFileSync(abs, 'utf8'); } catch (_) { content = ''; }
    }
    // The same stages a full run applies — a secret in the file is redacted here
    // too, and the module-doc line is kept — so this entry cannot replace a
    // redacted base entry with a leaky one.
    const { sigs, more } = entryParts(abs, content, cwd);
    // An empty result is NOT a removal: this tier cannot tell a file with no
    // signatures from one it cannot read or does not know, and a wrong removal is
    // worse than a stale entry the next full run replaces. Use notify_file_deleted
    // for a file that is gone.
    if (sigs.length === 0) return `No signatures found in ${rel}; the index is unchanged.`;
    if (!overlay.update(cwd, (entries) => overlay.put(entries, key, more.length > 0 ? { at, sigs, more } : { at, sigs }))) {
      return `_notify_file_created failed: could not write the live overlay_`;
    }
    return `Indexed ${rel}: ${sigs.length} signature(s) now live.`;
  } catch (err) {
    return `_notify_file_created failed: ${err.message}_`;
  }
}

/** notify_symbol_added — add one signature to a file's live entry. */
function notifySymbolAdded(args, cwd) {
  if (!args || !args.signature || !args.file) {
    return 'Missing required arguments: signature, file';
  }
  try {
    const overlay = require('../cache/overlay');
    const { entryConfig, redactSecrets } = require('../cache/entry');
    const { loadIgnorePatterns, matchesIgnore } = require('../util/ignore');
    const abs = path.resolve(cwd, args.file);
    const key = overlay.relKey(cwd, abs);
    if (!key) return `${args.file} is outside the project.`;
    if (matchesIgnore(key, loadIgnorePatterns(cwd))) return `${args.file} is excluded by .contextignore — not indexed.`;
    const line = Number.isFinite(Number(args.line)) ? `  :${args.line}` : '';
    // A signature an agent hands over is scanned like any other.
    const sig = redactSecrets([String(args.signature) + line], abs, entryConfig(cwd)).sigs[0];
    let count = 1;
    const wrote = overlay.update(cwd, (entries) => {
      const cur = entries.get(key);
      // Adding one symbol must never REPLACE the file's other symbols, so an
      // entry that did not come from a whole-file extraction is additive.
      const entry = cur && !cur.deleted ? cur : { at: Date.now(), sigs: [], additive: true };
      if (!entry.sigs.includes(sig)) entry.sigs.push(sig);
      // An additive entry's stamp only says when the symbol arrived. A whole-file
      // entry keeps the time its file was READ: refreshing it here would claim
      // coverage of edits that were never read (freshen would then skip them).
      if (entry.additive) entry.at = Date.now();
      entries.set(key, entry);
      count = entry.sigs.length;
    });
    if (!wrote) return `_notify_symbol_added failed: could not write the live overlay_`;
    try {
      const total = require('../retrieval/ranker').buildSigIndex(cwd).get(key);
      if (total) count = total.length;
    } catch (_) { /* the live-added count stands */ }
    return `Added signature to ${args.file} (${count} total).`;
  } catch (err) {
    return `_notify_symbol_added failed: ${err.message}_`;
  }
}

/** notify_file_deleted — drop a file from the live index. */
function notifyFileDeleted(args, cwd) {
  const rel = args && args.path;
  if (!rel) return 'Missing required argument: path';
  try {
    const overlay = require('../cache/overlay');
    const key = overlay.relKey(cwd, path.resolve(cwd, rel));
    if (!key) return `${rel} is outside the project.`;
    let had = false;
    try { had = require('../retrieval/ranker').buildSigIndex(cwd).has(key); } catch (_) {}
    // A tombstone, not a dropped entry: the file may live in the base index,
    // which only a full run rewrites.
    if (!overlay.update(cwd, (entries) => overlay.put(entries, key, { at: Date.now(), deleted: true }))) {
      return `_notify_file_deleted failed: could not write the live overlay_`;
    }
    return had ? `Removed ${rel} from the live index.` : `${rel} was not in the live index.`;
  } catch (err) {
    return `_notify_file_deleted failed: ${err.message}_`;
  }
}

/**
 * List the files changed in the working tree, staged area, or vs a base ref.
 * Shell-free (routes through src/util/git.js). Returns relative paths.
 */
function _changedFiles(cwd, args) {
  // #667: shared with the `--diff` CLI path so both surfaces agree on what
  // "since <ref>" means. The ref form is ref-vs-working-tree, not ref..HEAD.
  const { changedFiles } = require('../util/git');
  return changedFiles(cwd, { base: args.base, staged: args.staged });
}

/**
 * get_diff_context({ base?, staged?, depth? }) → string
 *
 * For each changed file: its extracted signatures + blast radius (direct
 * importers, transitive count, affected tests/routes) + a risk label.
 * Hands an agent everything a review or a safe edit needs in one call.
 */
function getDiffContext(args, cwd) {
  try {
    const a = args || {};
    const files = _changedFiles(cwd, a);
    if (files.length === 0) {
      return '_No changed files detected._ (Outside a git repo, or the working tree / selected range is clean.)';
    }

    const { extractFile, langFor } = require('../extractors/dispatch');
    const { analyzeImpact } = require('../graph/impact');
    let riskLabelFor;
    try { ({ riskLabelFor } = require('../evidence/pack')); } catch (_) { riskLabelFor = () => 'source'; }

    const depth = Math.max(0, parseInt(a.depth, 10) || 2);
    const srcFiles = files.filter((f) => langFor(f));
    let impactByFile = new Map();
    try {
      const impacts = analyzeImpact(srcFiles, cwd, { depth });
      impactByFile = new Map(impacts.map((r) => [r.file, r.impact]));
    } catch (_) { /* graph optional */ }

    const scope = a.base ? `vs ${a.base}` : (a.staged ? 'staged' : 'working tree');
    const out = [
      `# Diff context (${scope})`,
      '',
      `**${files.length} changed file${files.length === 1 ? '' : 's'}** · ${srcFiles.length} with extractable signatures`,
      '',
    ];

    for (const rel of files) {
      out.push(`## \`${rel}\``);
      if (!langFor(rel)) { out.push('_non-source file (no signatures)_', ''); continue; }

      out.push(`_risk: ${riskLabelFor(rel)}_`);
      const impact = impactByFile.get(rel);
      if (impact && impact.graph) {
        // The import graph cannot read this file's language: say so, not "0 impacted" (#979).
        out.push(`**Blast radius:** not tracked — ${require('../graph/language-support').shortNote(impact.language)}`);
      } else if (impact) {
        out.push(
          `**Blast radius:** ${impact.totalImpact} file(s) impacted — ` +
          `${impact.direct.length} direct importer(s), ${impact.transitive.length} transitive` +
          (impact.tests.length ? `, ${impact.tests.length} test(s)` : '') +
          (impact.routes.length ? `, ${impact.routes.length} route(s)` : '')
        );
        if (impact.direct.length) {
          out.push(`Direct importers: ${impact.direct.slice(0, 8).map((f) => '`' + f + '`').join(', ')}` + (impact.direct.length > 8 ? ' …' : ''));
        }
        if (impact.tests.length) {
          out.push(`Tests to run: ${impact.tests.slice(0, 8).map((f) => '`' + f + '`').join(', ')}`);
        }
      } else {
        out.push('**Blast radius:** (not in dependency graph — new or leaf file)');
      }
      out.push('');

      let src = '';
      try { src = fs.readFileSync(path.resolve(cwd, rel), 'utf8'); } catch (_) {}
      const sigs = src ? extractFile(rel, src) : [];
      if (sigs.length) {
        out.push('```');
        for (const s of sigs.slice(0, 40)) out.push(s);
        if (sigs.length > 40) out.push(`… +${sigs.length - 40} more`);
        out.push('```');
      } else {
        out.push('_(no signatures extracted — file may be deleted or empty)_');
      }
      out.push('');
    }

    return out.join('\n');
  } catch (err) {
    return `_get_diff_context failed: ${err.message}_`;
  }
}

/**
 * get_architecture_overview({}) → string
 *
 * A high-level map of the codebase: module breakdown (files/tokens), the most
 * depended-on "hub" files, dependency-cycle count, and route totals. Extends
 * get_map — one call to orient in an unfamiliar repo.
 */
function getArchitectureOverview(args, cwd) {
  try {
    // View over the knowledge map (#632): every section — modules, hubs,
    // cycles, routes — derives from the cached store; route totals count real
    // route nodes instead of PROJECT_MAP.md table lines.
    const km = require('../map/knowledge-map');
    const map = km.loadOrBuild(cwd);
    const view = km.architectureView(map);
    const out = ['# Architecture overview', ''];

    if (view.totalFiles === 0) {
      out.push('_No context file found. Run: node gen-context.js_', '');
    } else {
      out.push(`**${view.totalFiles} indexed files · ${view.modules.length} modules · ~${view.totalTokens} tokens**`, '');
      out.push('## Modules', '| Module | Files | Tokens |', '|--------|-------|--------|');
      for (const m of view.modules.slice(0, 20)) out.push(`| ${m.mod} | ${m.files} | ~${m.tokens} |`);
      out.push('');
    }

    if (view.hubs.length) {
      out.push('## Hub files (most depended-on)', '| File | Importers |', '|------|-----------|');
      for (const h of view.hubs) out.push(`| \`${h.file}\` | ${h.in} |`);
      out.push('');
      out.push(`**Dependency cycles:** ${view.cycles}` + (view.cycles ? ' _(see import graph)_' : ' — none detected'), '');
    }

    if (view.routes > 0) {
      out.push('## Project map', `Routes detected: ${view.routes} _(use get_map for imports/classes/routes detail)_`, '');
    } else {
      out.push('_Run `node gen-project-map.js` for routes / class-hierarchy detail (get_map)._');
    }

    return out.join('\n');
  } catch (err) {
    return `_get_architecture_overview failed: ${err.message}_`;
  }
}

/**
 * verify_suggestion({ code }) → string
 *
 * Ground an AI code suggestion before it is written: run the Hallucination
 * Guard against the repo AND the installed-library symbol index (the moat), and
 * render a verdict + issues + the installed libraries verified against (pinned
 * versions, D8). Deterministic, offline.
 */
function verifySuggestion(args, cwd) {
  const code = args && typeof args.code === 'string' ? args.code : '';
  if (!code.trim()) {
    return 'Usage: verify_suggestion({ code: "<AI-suggested code or answer>" }) — provide the snippet to verify against the repo + installed libraries.';
  }

  let result;
  try {
    const { verify } = require('../verify/hallucination-guard');
    const { rawLanguage } = require('../verify/code-calls');
    // a snippet with no fence is read as code, as a fenced one is (#989)
    result = verify(code, cwd, { rawCode: rawLanguage(code) });
  } catch (err) {
    return `_verify_suggestion failed: ${err.message}_`;
  }

  const { issues, summary } = result;
  const cov = require('../verify/coverage');
  let config = {};
  try { config = require('../config/loader').loadConfig(cwd); } catch (_) {}
  const index = cov.indexState(cwd, summary, config);
  const coverage = cov.coverageOf(summary, index);
  summary.coverage = coverage;

  // A verdict is a statement about the claims that were checked, against an index
  // that is there and current (#989): never "Grounded" for an empty or skipped check.
  const out = [];
  if (!summary.clean) {
    out.push(`✗ ${summary.total} issue(s) found:`);
    for (const i of issues) {
      out.push(`  L${i.line}  [${i.type}]  ${i.message}`);
      if (i.suggestion) out.push(`         ↳ ${i.suggestion}`);
    }
  } else if (index.state !== 'ok') {
    out.push(`⚠ No issues in the claims checked, but ${index.state === 'missing' ? (index.symbolsRan === false ? 'the symbol check did not run' : 'there is no repo index') : 'the index is out of date'}.`);
  } else if (summary.callsNotFound) {
    out.push(`⚠ No issues, but ${cov.notFoundCount(summary)}.`);
  } else if (coverage.vacuous) {
    out.push('⚠ Nothing to check — the snippet names no file path, import, call or npm script.');
  } else {
    out.push('✓ Grounded — no fake files, imports, symbols, or scripts found in the claims checked.');
  }
  if (index.warning) out.push(`  ${index.warning}`);
  const notFound = cov.notFoundLines(summary);
  if (notFound.length) out.push('', ...notFound);

  out.push('');
  for (const l of cov.detailLines(coverage)) out.push(l);

  // D8: the installed libraries the suggestion was read against, with how much of
  // each was readable — a library at 0 names grounds nothing (#990).
  const libs = summary.libraries || [];
  out.push(`Symbols indexed: ${summary.symbolsIndexed} (repo + installed libraries)`);
  if (libs.length) {
    out.push(`${libs.length} installed librar${libs.length === 1 ? 'y' : 'ies'} read:`);
    for (const l of cov.libraryLines(libs)) out.push(`  ${l}`);
  }
  return out.join('\n');
}

/**
 * squeeze_output({ content }) → string
 *
 * Compress noisy tool/command/agent output (stack trace, CI/build log, or JSON
 * payload) through the deterministic squeeze engine. Enriches the top stack
 * frame with its signature when the symbol index is available. Passes the input
 * through unchanged when no squeezable structure is detected.
 */
function squeezeOutput(args, cwd) {
  const content = args && typeof args.content === 'string' ? args.content : '';
  if (!content.trim()) {
    return 'Usage: squeeze_output({ content: "<raw tool/log/JSON output>" }) — provide the output to compress.';
  }

  let sq;
  try {
    const { squeeze } = require('../squeeze/index');
    let srcDirs;
    let symbolIndex = null;
    try {
      const { loadConfig } = require('../config/loader');
      srcDirs = loadConfig(cwd).srcDirs;
    } catch (_) {}
    try {
      const { buildSigIndex } = require('../retrieval/ranker');
      symbolIndex = buildSigIndex(cwd, { full: true });
    } catch (_) {}
    sq = squeeze(content, { srcDirs, symbolIndex });
  } catch (err) {
    return `_squeeze_output failed: ${err.message}_`;
  }

  if (!sq.category || !sq.applies) {
    return `No squeezable structure detected — content unchanged (${sq.rawTokens} tokens).\n\n${content}`;
  }

  const pct = Math.round(sq.reduction * 100);
  const header =
    `Squeezed ${sq.category} — ${sq.rawTokens} → ${sq.squeezedTokens} tokens ` +
    `(${pct}% smaller)${sq.enriched ? ' · signature-enriched' : ''}\n\n`;
  return header + sq.squeezed;
}

// query_knowledge_map({ library | file }) → string (#626, increment 1 of #543)
function queryKnowledgeMap(args, cwd) {
  const km = require('../map/knowledge-map');
  const map = km.loadOrBuild(cwd);
  if (args && args.library) {
    const impact = km.upgradeImpact(map, String(args.library));
    if (!impact) return `No library node for "${args.library}" — not a declared dependency, or no file imports it.`;
    const lines = [`Upgrade impact for ${impact.library}:`];
    lines.push(`  importing files (${impact.importers.length}):`);
    for (const f of impact.importers) lines.push(`    ${f.replace(/^file:/, '')}`);
    lines.push(`  callers/importers of those (${impact.callers.length}):`);
    for (const f of impact.callers) lines.push(`    ${f.replace(/^file:/, '')}`);
    lines.push(`  covering tests (${impact.tests.length}):`);
    for (const f of impact.tests) lines.push(`    ${f.replace(/^file:/, '')}`);
    return lines.join('\n');
  }
  if (args && args.file) {
    const n = km.fileNeighbors(map, String(args.file));
    if (!n) return `No file node for "${args.file}" in the knowledge map.`;
    const lines = [`Knowledge-map neighbors of ${args.file}:`];
    for (const [k, v] of Object.entries(n)) {
      if (v.length === 0) continue;
      lines.push(`  ${k} (${v.length}): ${v.map((x) => x.replace(/^(file|symbol|lib|route|env):/, '')).slice(0, 20).join(', ')}${v.length > 20 ? ` … +${v.length - 20} more` : ''}`);
    }
    if (lines.length === 1) lines.push('  (no edges)');
    return lines.join('\n');
  }
  if (args && args.env) {
    const r = km.envReaders(map, String(args.env));
    if (!r) return `No env-var node for "${args.env}" — nothing reads it and no committed .env example declares it.`;
    const lines = [`Env var ${r.env}:`];
    lines.push(`  declared in a committed .env example: ${r.inExample ? 'yes' : 'no'}`);
    lines.push(`  reader files (${r.readers.length}):`);
    for (const f of r.readers) lines.push(`    ${f.replace(/^file:/, '')}`);
    return lines.join('\n');
  }
  return `Knowledge map: schema v${map.schema} · ${map.nodes.length} nodes · ${map.edges.length} edges. Pass { library } for upgrade impact, { file } for neighbors, or { env } for readers of an environment variable.`;
}

module.exports = { readContext, searchSignatures, getMap, createCheckpoint, getRouting, explainFile, listModules, queryContext, getMethodImpact, getImpact, getLines, readMemory, getCalleeSignatures, notifyFileCreated, notifySymbolAdded, notifyFileDeleted, getDiffContext, getArchitectureOverview, verifySuggestion, squeezeOutput, getBudget, queryKnowledgeMap, logSessionUsage };
