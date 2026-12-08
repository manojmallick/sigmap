'use strict';

/**
 * sigmap doctor (v8.0 E3).
 *
 * One-shot diagnostic for a SigMap setup: each check reports ok/warn/fail with
 * an actionable fix, so a cold user can reach a useful answer in minutes. Pure,
 * resilient (no check ever throws), zero new runtime deps. Composes the config
 * loader, coverage scorer, signature index, and the known adapter-output /
 * MCP-config paths.
 */

const fs = require('fs');
const path = require('path');
const os = require('os');
const { swallow } = require('../util/swallow');

// Generated context files a `read_context`/`ask` flow can consume.
const ADAPTER_OUTPUTS = [
  ['.github', 'copilot-instructions.md'],
  ['CLAUDE.md'],
  ['AGENTS.md'],
  ['.cursorrules'],
  ['.windsurfrules'],
  ['.github', 'openai-context.md'],
  ['.github', 'gemini-context.md'],
  ['llm-full.txt'],
  ['llm.txt'],
];

const EXCLUDE_DIRS = new Set([
  'node_modules', '.git', 'dist', 'build', 'out', '__pycache__',
  '.next', 'coverage', 'target', 'vendor', '.context',
]);

const ICON = { ok: '✓', warn: '⚠', fail: '✗' };

// Share of implementation outside srcDirs that turns the report into a warning.
// Below it, a couple of root entrypoints outside srcDirs is an ordinary layout.
const OUTSIDE_WARN_SHARE = 0.10;

// Share of code files in languages the import graph cannot read that turns its
// report into a warning (#979). Below it, a few files is an ordinary layout.
const UNTRACKED_WARN_SHARE = 0.10;

function _short(p, cwd) {
  const rel = path.relative(cwd, p);
  return rel && !rel.startsWith('..') ? rel : p.replace(os.homedir(), '~');
}

function _contextFiles(cwd) {
  const out = [];
  for (const parts of ADAPTER_OUTPUTS) {
    const p = path.join(cwd, ...parts);
    try { if (fs.existsSync(p)) out.push(p); } catch (err) { swallow(err, 'doctor/diagnose findContextFiles'); }
  }
  return out;
}

function _mcpTargets(cwd, home = os.homedir(), codexHome = path.join(home, '.codex')) {
  return [
    path.join(cwd, '.mcp.json'),
    path.join(cwd, '.cursor', 'mcp.json'),
    path.join(cwd, '.windsurf', 'mcp.json'),
    path.join(cwd, '.vscode', 'mcp.json'),
    path.join(cwd, 'opencode.json'),
    path.join(home, '.codeium', 'windsurf', 'mcp_config.json'),
    path.join(home, '.config', 'opencode', 'opencode.json'),
    path.join(home, '.gemini', 'settings.json'),
    path.join(codexHome, 'config.toml'),
    path.join(home, '.config', 'zed', 'settings.json'),
  ];
}

/**
 * Count code files under srcDirs modified after the context was generated.
 * Delegates to the shared primitive so `status` counts the same population
 * against the same timestamp (#825).
 */
function _countChangedSince(cwd, srcDirs, config, ctxMtime, covered) {
  const { changedSince } = require('../analysis/index-state');
  return changedSince(cwd, Object.assign({}, config, { srcDirs }), ctxMtime, covered);
}

/**
 * Run all diagnostic checks.
 * @param {string} cwd
 * @returns {{ checks: Array<{id,label,status,detail,fix}>, ok: boolean, errors: number, warnings: number }}
 */
function diagnose(cwd, opts = {}) {
  const checks = [];
  const add = (id, label, status, detail, fix) => checks.push({ id, label, status, detail: detail || '', fix: fix || null });

  // 1. Git repository
  try {
    const { tryGit } = require('../util/git');
    const inside = tryGit(['rev-parse', '--is-inside-work-tree'], { cwd });
    if (inside === 'true') add('git', 'Git repository', 'ok', 'recency boost + impact analysis enabled');
    else add('git', 'Git repository', 'warn', 'not a git repository', 'git init — enables recency boost and impact analysis');
  } catch (_) {
    add('git', 'Git repository', 'warn', 'git not available', 'install git for recency boost + impact analysis');
  }

  // 2. Config & source roots
  let config = {};
  try {
    const cfgPath = path.join(cwd, 'gen-context.config.json');
    let configBroken = false;
    if (fs.existsSync(cfgPath)) {
      try { JSON.parse(fs.readFileSync(cfgPath, 'utf8')); }
      catch (e) {
        configBroken = true;
        add('config', 'Config & source roots', 'fail', `gen-context.config.json is invalid JSON: ${e.message}`, 'fix the JSON syntax, or delete the file to fall back to defaults');
      }
    }
    const { loadConfig } = require('../config/loader');
    config = loadConfig(cwd) || {};
    if (!configBroken) {
      // Distinguish explicitly-configured srcDirs (validate each) from the
      // default candidate list (just report which ones actually exist).
      let explicitSrcDirs = null;
      if (fs.existsSync(cfgPath)) {
        try { const raw = JSON.parse(fs.readFileSync(cfgPath, 'utf8')); if (Array.isArray(raw.srcDirs)) explicitSrcDirs = raw.srcDirs; } catch (err) { swallow(err, 'doctor/diagnose roots readConfig'); }
      }
      const exists = (d) => { try { return fs.existsSync(path.isAbsolute(d) ? d : path.join(cwd, d)); } catch (_) { return false; } };
      const srcDirs = Array.isArray(config.srcDirs) ? config.srcDirs : [];
      const present = srcDirs.filter(exists);

      if (explicitSrcDirs) {
        const missing = explicitSrcDirs.filter((d) => !exists(d));
        if (missing.length) add('config', 'Config & source roots', 'warn', `configured srcDirs not found: ${missing.join(', ')}`, 'fix "srcDirs" in gen-context.config.json');
        else add('config', 'Config & source roots', 'ok', `srcDirs: ${explicitSrcDirs.join(', ')}`);
      } else if (present.length === 0) {
        add('config', 'Config & source roots', 'warn', 'no source directories found (looked for src/, app/, lib/, …)', 'create a src/ dir, set "srcDirs" in gen-context.config.json, or run: sigmap roots --fix');
      } else {
        add('config', 'Config & source roots', 'ok', `source roots: ${present.slice(0, 8).join(', ')}${present.length > 8 ? `, +${present.length - 8} more` : ''}`);
      }

      // #805: srcDirs can be confidently wrong. A coverage figure computed over
      // srcDirs cannot see a file the detector never selected, so a flat Go
      // layout reported a healthy-looking percentage while the codebase was
      // invisible. This check measures the population itself.
      try {
        const { outsideSrcDirs } = require('../analysis/coverage-score');
        const outside = outsideSrcDirs(cwd, config);
        const pct = Math.round(outside.share * 100);
        if (outside.total === 0) {
          add('srcdirs-coverage', 'Source files in scope', 'ok', 'every implementation file is under srcDirs');
        } else if (outside.share < OUTSIDE_WARN_SHARE) {
          // A few root-level entrypoints outside srcDirs is a normal layout,
          // so the count is reported without crying wolf.
          const exts = outside.byExt.slice(0, 3).map((e) => `${e.count}${e.ext}`).join(' ');
          add('srcdirs-coverage', 'Source files in scope', 'ok',
            `${outside.inScope} in scope · ${outside.total} outside (${pct}%) — ${exts} in ${outside.dirs.slice(0, 3).join(', ')}`);
        } else {
          const exts = outside.byExt.slice(0, 4).map((e) => `${e.count}${e.ext}`).join(' ');
          add('srcdirs-coverage', 'Source files in scope',
            'warn',
            `${outside.total} of ${outside.inScope + outside.total} implementation file(s) are OUTSIDE srcDirs (${pct}%) — ${exts} in ${outside.dirs.slice(0, 5).join(', ')}`,
            'run: sigmap roots --fix   or widen "srcDirs" in gen-context.config.json');
        }
      } catch (err) { swallow(err, 'doctor/diagnose roots resolveSourceRoots'); }
    }
  } catch (e) {
    if (!checks.some((c) => c.id === 'config')) add('config', 'Config & source roots', 'warn', `could not load config: ${e.message}`);
  }

  // 2b. The repository figure `generate` and `validate` print: the same words, the same count, and a
  // warning when the roots cover less than 80% of it (#997). The row above only said which roots were
  // picked, and was green for a layout that left 97% of the repository out.
  try {
    if (config && Array.isArray(config.srcDirs) && config.srcDirs.length) {
      const cov = require('../analysis/coverage-score');
      const rc = cov.repositoryCoverage(cwd, config);
      const row = checks.find((c) => c.id === 'config');
      if (row && rc.all > 0) {
        row.detail += ` \u2014 ${cov.formatRepositoryCoverage(rc)}`;
        if (rc.pct < 80 && row.status === 'ok') {
          row.status = 'warn';
          row.fix = 'run: sigmap roots --explain   or widen "srcDirs" in gen-context.config.json';
        }
      }
    }
  } catch (err) { swallow(err, 'doctor/diagnose contextFiles'); }

  // 3. Generated context file
  const ctxFiles = _contextFiles(cwd);
  if (ctxFiles.length === 0) {
    add('context', 'Generated context', 'fail', 'no context file found', 'run: npx sigmap   (generates the signature map)');
  } else {
    add('context', 'Generated context', 'ok', `${ctxFiles.length} file(s): ${ctxFiles.map((f) => _short(f, cwd)).join(', ')}`);
  }

  // 4. Signature index
  //
  // #825: this printed one bare total ("447 file(s) indexed") over a population
  // `generate` deliberately widens past srcDirs, so it read as coverage of the
  // source tree and never surfaced a genuinely stale entry. The classifier owns
  // the split; the three classes are reported as what they are.
  let indexSize = 0;
  let indexClass = null;
  try {
    const { buildSigIndex } = require('../retrieval/ranker');
    const sigIndex = buildSigIndex(cwd);
    indexSize = sigIndex.size;
    const { classifyIndexEntries } = require('../analysis/index-state');
    indexClass = classifyIndexEntries(cwd, sigIndex.keys(), config);
  } catch (err) { swallow(err, 'doctor/diagnose indexClass'); }
  if (indexSize === 0) {
    add('index', 'Signature index', ctxFiles.length === 0 ? 'fail' : 'warn', 'no signatures indexed', 'run: npx sigmap   then: sigmap ask "<query>"');
  } else if (!indexClass) {
    add('index', 'Signature index', 'ok', `${indexSize} file(s) indexed`);
  } else {
    const { formatAugmented, staleRemedies } = require('../analysis/index-state');
    const parts = [`${indexClass.inScope.length} in-scope file(s) indexed`];
    if (indexClass.augmented.length) parts.push(`${indexClass.augmented.length} beyond srcDirs (${formatAugmented(indexClass)})`);
    if (indexClass.stale) parts.push(`${indexClass.stale} stale`);
    const remedies = staleRemedies(indexClass);
    add('index', 'Signature index', indexClass.stale ? 'warn' : 'ok', parts.join(' · '), remedies.length ? remedies[0] : null);
  }

  // 5. Index freshness
  //
  // #825: the timestamp comes from the shared primitive, so `status` cannot
  // report "never" against the same index this calls up to date. An index
  // holding stale entries is not up to date either, whatever the mtimes say.
  try {
    if (ctxFiles.length) {
      const { indexFreshness } = require('../analysis/index-state');
      const fresh = indexFreshness(cwd);
      const sinceMs = fresh.ts ? Date.parse(fresh.ts) : NaN;
      const refMs = Number.isFinite(sinceMs)
        ? sinceMs
        : Math.max(...ctxFiles.map((f) => { try { return fs.statSync(f).mtimeMs; } catch (_) { return 0; } }));
      const srcDirs = (config && Array.isArray(config.srcDirs) && config.srcDirs.length) ? config.srcDirs : ['src', 'app', 'lib'];
      // A file the live overlay already describes is reflected in queries, so it
      // is not a change the index is missing (#926); the static files it leaves
      // behind are reported by the "Live index" check below.
      let covered = null;
      try { covered = require('../analysis/index-state').liveIndexState(cwd).overlay; } catch (err) { swallow(err, 'doctor/diagnose freshness liveIndexState'); }
      const changed = _countChangedSince(cwd, srcDirs, config, refMs, covered);
      const from = fresh.source ? ` (from ${fresh.source})` : '';
      if (changed > 0) add('freshness', 'Index freshness', 'warn', `${changed} source file(s) changed since last generate${from}`, 'run: sigmap   (or: sigmap --watch to auto-refresh)');
      else if (indexClass && indexClass.stale) add('freshness', 'Index freshness', 'warn', `sources unchanged${from}, but the index holds ${indexClass.stale} stale entry/entries`, 'run: sigmap   (prunes deleted files), then: sigmap validate');
      else add('freshness', 'Index freshness', 'ok', `index is up to date with sources${from}`);
    }
  } catch (err) { swallow(err, 'doctor/diagnose freshness'); }

  // 5b. Live index (#926)
  //
  // Only when there is something to say: an overlay holding changes the written
  // context files do not yet reflect, or a watcher that has recorded how long a
  // save takes to reach queries. A repo that has never used either gets no row.
  try {
    if (ctxFiles.length) {
      const { liveIndexState } = require('../analysis/index-state');
      const live = liveIndexState(cwd);
      if (live.overlayDepth > 0 || live.watcher) {
        const parts = [];
        if (live.overlayDepth > 0) parts.push(`${live.overlayDepth} file(s) served from the overlay, not yet in the written context files`);
        if (live.watcher) parts.push(live.watcher.running ? `watcher running (pid ${live.watcher.pid})` : 'last watcher is not running');
        if (live.measured) parts.push(`last save → index ${live.lastLatencyMs} ms (${live.lastLatencyPath})`);
        else if (live.watcher) parts.push('save → index latency not measured yet');
        const watching = live.watcher && live.watcher.running;
        if (live.overlayDepth > 0 && !watching) {
          add('live', 'Live index', 'warn', parts.join(' · '), 'run: sigmap   (regenerates the written files), or: sigmap daemon start');
        } else {
          add('live', 'Live index', 'ok', parts.join(' · '));
        }
      }
    }
  } catch (err) { swallow(err, 'doctor/diagnose liveIndex'); }

  // 6. Coverage
  try {
    if (indexSize > 0) {
      // #762: this fed `coverageScore` the RETRIEVAL INDEX and then printed
      // "of source files in context" — so doctor claimed 100% in-context while
      // the run that built that context reported 54%. The index deliberately
      // holds more than the budget admitted. Measure what is actually in the
      // context file, and name the population either way.
      const { coverageScore, formatCoverage, inContextFiles } = require('../analysis/coverage-score');
      const cov = coverageScore(cwd, inContextFiles(cwd), config);
      const line = formatCoverage(cov, 'in-context');
      if (cov.score < 70) add('coverage', 'Coverage', 'warn', line, 'increase maxTokens or expand srcDirs in gen-context.config.json');
      else add('coverage', 'Coverage', 'ok', line);
    }
  } catch (err) { swallow(err, 'doctor/diagnose coverage'); }

  // 6b. Instruction files against what the host reads (#995)
  //
  // Codex loads at most `project_doc_max_bytes` of an AGENTS.md and Claude Code asks for
  // a short CLAUDE.md. Truncation is silent, so a file over its limit is a warning here,
  // whoever wrote the lines that put it there.
  try {
    const hl = require('../util/host-limits');
    const home = opts.home || os.homedir();
    const env = opts.env || process.env;
    const rows = [];
    const over = [];
    for (const [file, target] of [['AGENTS.md', 'codex'], ['CLAUDE.md', 'claude']]) {
      let text;
      try { text = fs.readFileSync(path.join(cwd, file), 'utf8'); } catch (_) { continue; }
      const limit = hl.hostLimit(target, config, env, home);
      if (!limit) {
        const unit = target === 'claude' ? 'lines' : 'bytes';
        rows.push(`${file} ${hl.formatSize(unit, hl.measure(unit, text))} (cap off)`);
        continue;
      }
      const size = hl.measure(limit.unit, text);
      rows.push(`${file} ${hl.formatSize(limit.unit, size)} of ${hl.formatSize(limit.unit, limit.max)}`);
      if (size > limit.max) {
        over.push(target === 'codex'
          ? `${file} is over Codex's limit: it reads the first ${hl.formatSize('bytes', limit.max)} and cuts the rest`
          : `${file} is over ${limit.max} lines: Claude Code asks for a short file`);
      }
    }
    if (rows.length) {
      if (over.length) {
        add('instructions', 'Instruction files', 'warn', `${rows.join(' · ')} — ${over.join('; ')}`,
          'run: sigmap   (the "codex" and "claude" outputs are written to fit); the lines you wrote above SigMap\'s block are yours to trim, and codexMaxBytes / claudeMaxLines set the limit');
      } else {
        add('instructions', 'Instruction files', 'ok', rows.join(' · '));
      }
    }
  } catch (err) { swallow(err, 'doctor/diagnose hostLimits'); }

  // 7. Model profile (#688)
  //
  // Every model name, price and window SigMap prints comes from one dated
  // table. Nothing refreshes it — there is no live fetch — so its age is the
  // only freshness signal there is, and a roster entry with no figures is
  // advice that cannot be costed.
  try {
    const { resolveProfile, profileAge, asOfLabel, STALE_AFTER_DAYS } = require('../config/models');
    const profile = resolveProfile(config);
    const age = profileAge(profile, opts.nowMs);
    const roster = profile.rosterDeclared ? `roster: ${profile.roster.join(', ')}` : 'no roster declared — advice names the shipped defaults';
    if (age.stale) {
      add('models', 'Model profile', 'warn',
        `${asOfLabel(profile)} is ${age.days} days old (limit ${STALE_AFTER_DAYS}) — model names, prices and windows may have changed`,
        'check your vendors\' pricing pages, then set "models.asOf" and any changed figures in gen-context.config.json — or upgrade sigmap');
    } else if (profile.rosterUnknown.length) {
      add('models', 'Model profile', 'warn',
        `roster names model(s) with no price on record: ${profile.rosterUnknown.join(', ')}`,
        'add them under "models.prices" (and "models.windows", "models.tiers") in gen-context.config.json');
    } else {
      add('models', 'Model profile', 'ok', `${asOfLabel(profile)} · ${roster}`);
    }
  } catch (err) { swallow(err, 'doctor/diagnose models'); }

  // 8. MCP wiring
  try {
    let wired = null;
    const home = opts.home || os.homedir();
    const env = opts.env || process.env;
    const codexHome = path.resolve(cwd, opts.codexHome || env.CODEX_HOME || path.join(home, '.codex'));
    for (const t of _mcpTargets(cwd, home, codexHome)) {
      try {
        if (!fs.existsSync(t)) continue;
        if (/sigmap/.test(fs.readFileSync(t, 'utf8'))) { wired = t; break; }
      } catch (err) { swallow(err, 'doctor/diagnose mcpWiring readTarget'); }
    }
    if (wired) add('mcp', 'MCP wiring', 'ok', `registered in ${_short(wired, cwd)}`);
    else add('mcp', 'MCP wiring', 'warn', 'MCP server not registered in any editor config', 'run: sigmap --setup   (auto-wires Claude, Cursor, Windsurf, VS Code, …)');
  } catch (err) { swallow(err, 'doctor/diagnose mcpWiring'); }

  // 8b. MCP tool profile (#878). Every definition is paid for in tokens at the
  // start of every MCP session, so the active profile and its cost are shown — and,
  // on "all", what "core" would cost instead. The resolver is the one the server
  // uses, so this row cannot disagree with what `tools/list` returns.
  try {
    const profile = require('../mcp/profile');
    const resolved = profile.resolveProfile(config);
    // `session.mcpCapture` adds a tool the profile does not own; the figure is what the client receives.
    let captureOn = false;
    try { captureOn = require('../session/store').sessionConfig(config).mcpCapture === true; } catch (err) { swallow(err, 'doctor/diagnose mcpTools sessionConfig'); }
    const shown = profile.label(resolved, captureOn);
    if (resolved.notes.length > 0) {
      add('mcp-tools', 'MCP tool profile', 'warn', `${resolved.notes.join('; ')} · ${shown}`,
        'set "mcp.tools" in gen-context.config.json to "all", "core", "locate" or a list of tool names (inside an "mcp" object)');
    } else if (resolved.profile === 'all') {
      add('mcp-tools', 'MCP tool profile', 'ok',
        `${shown} · "mcp.tools": "core" would advertise ${profile.CORE.length} tools, ~${resolved.coreTokens.toLocaleString('en-US')} tokens; "locate" ${profile.LOCATE.length} tools, ~${resolved.locateTokens.toLocaleString('en-US')} tokens (where-is-it questions only)`);
    } else {
      add('mcp-tools', 'MCP tool profile', 'ok', shown);
    }
  } catch (err) { swallow(err, 'doctor/diagnose mcpTools'); }

  // 9. Git hook (#784)
  //
  // `--setup` installs a post-commit hook that regenerates context on every
  // commit, and nothing afterwards said whether it was still there: a hook from
  // months ago could point at a deleted install, run twice per commit, have lost
  // its executable bit, or sit in a directory git no longer reads.
  try {
    const { inspectPostCommitHook } = require('../util/post-commit-hook');
    const { tryGit } = require('../util/git');
    const hook = inspectPostCommitHook(cwd);
    const rel = _short(hook.path, cwd);
    const setup = 'run: sigmap --setup   (installs it, or rewrites it to the current install)';
    if (!hook.gitHooks) {
      if (tryGit(['rev-parse', '--is-inside-work-tree'], { cwd }) === 'true') {
        add('hook', 'Git hook', 'ok', 'no .git/hooks directory here (worktree or submodule) — the hook lives in the main checkout');
      }
    } else {
      const hooksPath = tryGit(['config', '--get', 'core.hooksPath'], { cwd });
      if (!hook.exists || hook.copies === 0) {
        add('hook', 'Git hook', 'warn',
          hook.exists ? `${rel} exists but does not run SigMap` : 'no post-commit hook — context is regenerated only when you run sigmap',
          setup);
      } else if (hook.copies > 1) {
        add('hook', 'Git hook', 'warn', `${rel} runs SigMap ${hook.copies} times per commit`, setup + ' — collapses the copies to one');
      } else if (!hook.scriptExists) {
        add('hook', 'Git hook', 'warn', `${rel} runs ${_short(hook.script, cwd)}, which no longer exists`, setup);
      } else if (hook.executable === false) {
        add('hook', 'Git hook', 'warn', `${rel} is not executable — git skips it`, 'run: chmod +x ' + rel);
      } else if (hooksPath && path.resolve(cwd, hooksPath) !== path.dirname(hook.path)) {
        add('hook', 'Git hook', 'warn', `core.hooksPath is ${hooksPath}, so git does not run ${rel}`, `add the SigMap line from ${rel} to ${hooksPath}/post-commit`);
      } else {
        add('hook', 'Git hook', 'ok', `${rel} regenerates context after each commit (runs ${_short(hook.script, cwd)})`);
      }
    }
  } catch (err) { swallow(err, 'doctor/diagnose gitHook'); }

  // 10. Session capture (#922). Optional: a repo that never captured a session gets no
  // check at all, so this adds nothing for anyone who has not opted in.
  try {
    const sessions = require('../session/store').inspect(cwd);
    const { inspectClaudeHooks } = require('../session/hooks-install');
    const hooks = inspectClaudeHooks(cwd);
    if (sessions.exists || hooks.files.length > 0) {
      const store = path.relative(cwd, sessions.path) || sessions.path;
      if (!sessions.exists) {
        add('sessions', 'Session store', 'ok', 'no sessions recorded yet (hooks are wired; the store appears after the first session)');
      } else if (sessions.corrupt > 0 || sessions.unsupported > 0) {
        add('sessions', 'Session store', 'warn',
          `${store}: ${sessions.corrupt} unreadable and ${sessions.unsupported} newer-schema line(s) skipped (${sessions.sessions} session(s) readable)`,
          'the readable sessions are unaffected; compaction drops the damaged lines the next time it rewrites the file');
      } else if (sessions.bytes > 5 * 1024 * 1024) {
        add('sessions', 'Session store', 'warn', `${store} is ${(sessions.bytes / 1048576).toFixed(1)} MB`, 'run: sigmap session compact   (or lower session.retention.days)');
      } else if (sessions.staleLock) {
        add('sessions', 'Session store', 'warn', 'a compaction lock is older than 30s', 'delete .context/sessions.lock if no sigmap process is running');
      } else {
        add('sessions', 'Session store', 'ok', `${sessions.sessions} session(s), ${sessions.events} event(s), ${sessions.open} open${sessions.rollups ? `, ${sessions.rollups} monthly rollup(s)` : ''}`);
      }
      if (hooks.missingScript.length) {
        add('session-hooks', 'Session hooks', 'warn', `a hook runs ${_short(hooks.missingScript[0], cwd)}, which no longer exists`, 'run: sigmap hooks install claude   (rewrites them to the current install)');
      } else if (hooks.files.some((f) => f.error)) {
        add('session-hooks', 'Session hooks', 'warn', hooks.files.find((f) => f.error).error, 'fix the JSON, then run: sigmap hooks install claude');
      } else if (hooks.wired) {
        add('session-hooks', 'Session hooks', 'ok', `Claude Code: ${hooks.events.join(', ')}`);
      } else if (hooks.files.length > 0) {
        add('session-hooks', 'Session hooks', 'warn', `only ${hooks.events.join(', ') || 'none'} wired — a session needs SessionStart and SessionEnd`, 'run: sigmap hooks install claude');
      } else {
        add('session-hooks', 'Session hooks', 'ok', 'not installed — sessions are only recorded by `sigmap session log` (optional: sigmap hooks install claude)');
      }
    }
  } catch (err) { swallow(err, 'doctor/diagnose sessionCapture'); }

  // 11. Local state stays out of git (#947). `.context/` holds derived indexes, run telemetry
  // and session records. SigMap now writes `.context/.gitignore` itself, but a repo that
  // committed the directory under an earlier version keeps tracking it — ignore rules never
  // untrack — so the check looks at what git does, not at what SigMap wrote. Silent when there
  // is no `.context/` or no git: nothing to commit, nothing to say.
  try {
    const { tryGit } = require('../util/git');
    if (fs.statSync(path.join(cwd, '.context')).isDirectory()
        && tryGit(['rev-parse', '--is-inside-work-tree'], { cwd }) === 'true') {
      const tracked = tryGit(['ls-files', '-z', '--', '.context'], { cwd }).split('\0').filter(Boolean);
      if (tracked.length > 0) {
        add('context-git', 'Local state in git', 'warn',
          `${tracked.length} file(s) under .context/ are tracked by git (indexes, telemetry, session records)`,
          'run: git rm -r --cached .context   (the files stay on disk and are ignored from then on)');
      } else if (tryGit(['check-ignore', '--', '.context/sig-index.json'], { cwd })) {
        add('context-git', 'Local state in git', 'ok', '.context/ is ignored by git');
      } else {
        add('context-git', 'Local state in git', 'warn', '.context/ is not ignored — `git add .` would commit it',
          'run: sigmap   (writes .context/.gitignore), or add ".context/" to your .gitignore');
      }
    }
  } catch (err) { swallow(err, 'doctor/diagnose localState'); }

  // 12. Import-graph reach (#979). The graph reads eight language families; a
  // file in any other language has no edges, so --impact / get_impact answer
  // "not tracked" for it. Say so here, before a query reaches it. A few stray
  // files are an ordinary layout; past a tenth of the code, it is a warning.
  try {
    const { censusUntracked, graphLanguageList } = require('../graph/language-support');
    // No roots or exclusions passed: the census resolves them exactly as the
    // graph walk does, so it counts the tree the graph would have read.
    const census = censusUntracked(cwd);
    if (census.untracked === 0) {
      if (census.tracked > 0) add('graph', 'Import graph', 'ok', `${census.tracked} file(s) in languages it reads (${graphLanguageList()})`);
    } else {
      const list = census.languages.slice(0, 6).map((l) => `${l.label} ${l.files}`).join(', ')
        + (census.languages.length > 6 ? `, +${census.languages.length - 6} more` : '');
      const share = census.untracked / (census.untracked + census.tracked);
      add('graph', 'Import graph', share < UNTRACKED_WARN_SHARE ? 'ok' : 'warn',
        `${census.tracked} file(s) readable; ${census.untracked} in languages it does not read (${list}) — --impact and get_impact report these as "not tracked", not as having no dependents`,
        share < UNTRACKED_WARN_SHARE ? null : `the import graph reads ${graphLanguageList()} only; signatures, ranking and ask still cover every language`);
    }
  } catch (err) { swallow(err, 'doctor/diagnose importGraphReach'); }

  const errors = checks.filter((c) => c.status === 'fail').length;
  const warnings = checks.filter((c) => c.status === 'warn').length;
  return { checks, ok: errors === 0, errors, warnings };
}

/** Human-readable checklist. */
function formatDoctor(result) {
  const lines = ['sigmap doctor', ''];
  for (const c of result.checks) {
    lines.push(`${ICON[c.status] || '?'} ${c.label}${c.detail ? ' — ' + c.detail : ''}`);
    if (c.status !== 'ok' && c.fix) lines.push(`    ↳ ${c.fix}`);
  }
  lines.push('');
  lines.push(
    result.errors === 0 && result.warnings === 0
      ? '✓ All checks passed.'
      : `${result.errors} error(s), ${result.warnings} warning(s).`
  );
  return lines.join('\n');
}

/** Machine-readable result. */
function formatDoctorJSON(result) {
  return JSON.stringify(result, null, 2);
}

module.exports = { diagnose, formatDoctor, formatDoctorJSON };
