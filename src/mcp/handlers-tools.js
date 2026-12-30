'use strict';

const fs   = require('fs');
const path = require('path');
const { swallow } = require('../util/swallow');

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
  } catch (err) { /* optional probe: non-fatal, fall back to raw slice */ swallow(err, 'mcp/handlers-tools getLines'); }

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
  } catch (err) { /* optional probe: session optional */ swallow(err, 'mcp/handlers-tools readMemory'); }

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
  try { config = require('../config/loader').loadConfig(cwd) || {}; } catch (err) { /* optional probe: default config */ swallow(err, 'mcp/handlers-tools getBudget'); }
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
    try { require('../cache/freshen').freshen(cwd); } catch (err) { /* optional probe: freshen is best-effort */ swallow(err, 'mcp/handlers-tools getCalleeSignatures'); }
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
  try { config = require('../config/loader').loadConfig(cwd); } catch (err) { /* optional probe: default config */ swallow(err, 'mcp/handlers-tools verifySuggestion'); }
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
    } catch (err) { /* optional probe: default srcDirs */ swallow(err, 'mcp/handlers-tools squeezeOutput'); }
    try {
      const { buildSigIndex } = require('../retrieval/ranker');
      symbolIndex = buildSigIndex(cwd, { full: true });
    } catch (err) { /* optional probe: symbol enrichment optional */ swallow(err, 'mcp/handlers-tools squeezeOutput'); }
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

module.exports = { getBudget, getCalleeSignatures, getLines, queryKnowledgeMap, readMemory, squeezeOutput, verifySuggestion };
