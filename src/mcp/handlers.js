'use strict';
const fs   = require('fs');
const path = require('path');

const { createCheckpoint, getArchitectureOverview, getDiffContext, logSessionUsage, notifyFileCreated, notifyFileDeleted, notifySymbolAdded } = require('./handlers-session');
const { CONTEXT_COLD_FILE, CONTEXT_FILE } = require('./handlers-shared');
const { getBudget, getCalleeSignatures, getLines, queryKnowledgeMap, readMemory, squeezeOutput, verifySuggestion } = require('./handlers-tools');
const { swallow } = require('../util/swallow');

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
    try { config = require('../config/loader').loadConfig(cwd); } catch (err) { /* optional probe: default config */ swallow(err, 'mcp/handlers _stalenessBanner'); }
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
    try { require('../cache/freshen').freshen(cwd); } catch (err) { /* optional probe: freshen is best-effort */ swallow(err, 'mcp/handlers searchSignatures'); }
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
  try { profile = resolveProfile(require('../config/loader').loadConfig(cwd)); } catch (err) { /* optional probe: default model profile */ swallow(err, 'mcp/handlers getRouting'); }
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
    if (fd !== undefined) { try { fs.closeSync(fd); } catch (err) { /* safe cleanup: already closed */ swallow(err, 'mcp/handlers _generatedNote'); } }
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
      try { pathOnly = require('../retrieval/sig-index-store').readFullIndexMeta(cwd).bare.includes(targetRel); } catch (err) { /* optional probe: no index */ swallow(err, 'mcp/handlers explainFile'); }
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
      } catch (err) { /* optional probe: unreadable candidate caller */ swallow(err, 'mcp/handlers explainFile'); }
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
    try { graph = buildRankingGraph(cwd); } catch (err) { /* optional probe: graph optional */ swallow(err, 'mcp/handlers queryContext'); }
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
    } catch (err) { /* optional probe: optional ranking enrichments */ swallow(err, 'mcp/handlers queryContext'); }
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

module.exports = { readContext, searchSignatures, getMap, createCheckpoint, getRouting, explainFile, listModules, queryContext, getMethodImpact, getImpact, getLines, readMemory, getCalleeSignatures, notifyFileCreated, notifySymbolAdded, notifyFileDeleted, getDiffContext, getArchitectureOverview, verifySuggestion, squeezeOutput, getBudget, queryKnowledgeMap, logSessionUsage };
