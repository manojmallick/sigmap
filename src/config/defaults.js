// @ts-check
'use strict';

/**
 * Default configuration values for SigMap.
 * All keys documented here. Override via gen-context.config.json.
 */
const DEFAULTS = {
  // Primary output file (used when outputs includes 'copilot')
  output: '.github/copilot-instructions.md',

  // Output targets: 'copilot' | 'claude' | 'cursor' | 'windsurf'
  outputs: ['copilot'],

  // How much of the instruction file a host reads (#995). Codex loads at most
  // `project_doc_max_bytes` of an AGENTS.md (32 KiB by default, or what its own
  // config.toml sets); Claude Code asks for a short CLAUDE.md (about 200 lines). The
  // 'codex' and 'claude' outputs are trimmed to fit, lowest-priority files first.
  // `null` is the host's own limit (Codex's config.toml, else 32 KiB; Claude Code's 200
  // lines), so a run can say where its limit came from; a number is yours; 0 turns a cap off.
  codexMaxBytes: null,
  claudeMaxLines: null,

  // Adapter targets (v3.0+): replaces 'outputs'. Same names, adds 'openai' | 'gemini'.
  // Old 'outputs' config key is still accepted and silently maps to 'adapters'.
  adapters: null,

  // Directories to scan (relative to project root)
  srcDirs: [
    'src', 'app', 'lib', 'packages', 'services', 'api',
    // common monorepo / multi-project top-level names
    'server', 'client', 'web', 'frontend', 'backend',
    'desktop', 'mobile', 'shared', 'common', 'core',
    'workers', 'functions', 'lambda', 'cmd',
    // framework convention folders
    'pages', 'components', 'hooks', 'routes', 'controllers',
    'models', 'views', 'resources', 'config', 'db',
    'projects', 'apps', 'libs', 'instance', 'blueprints',
    // JVM project structures (Java, Kotlin, Scala)
    'src/main/java', 'src/main/kotlin', 'src/main/scala',
    'app/src/main/java', 'app/src/main/kotlin',
    'src/test/java', 'src/test/kotlin',
  ],

  // Directory/file names to exclude entirely
  exclude: [
    'node_modules', '.git', 'dist', 'build', 'out',
    '__pycache__', '.next', 'coverage', 'target', 'vendor',
    '.context',
    // CI/test artifacts
    'playwright-tmp', 'playwright-report', 'test-results',
    // build/monorepo caches
    '.turbo',
    // documentation build output
    'storybook-static', '.docusaurus',
  ],

  // Maximum directory depth to recurse
  maxDepth: 6,

  // Maximum signatures a file contributes to the GENERATED CONTEXT FILE (the prompt
  // artifact, which is token-budgeted). The retrieval index has its own limit below.
  maxSigsPerFile: 25,

  // Maximum signatures a file contributes to the RETRIEVAL INDEX (.context/sig-index.json),
  // which is not injected into a prompt. The index never holds fewer than `maxSigsPerFile`.
  // The first `maxSigsPerFile` of a file are what ranking and `ask` read, exactly as before;
  // the rest are kept apart for the tools that look a symbol up (`verify`, `search_signatures`,
  // `get_callee_signatures`). Most extractors stop at 200 a file (and 120 members a class) on
  // their own, so a higher value changes nothing for them.
  maxIndexSigsPerFile: 200,

  // Maximum tokens in final output before budget enforcement kicks in.
  // Used only when autoMaxTokens is false, or as a floor for auto-scaling.
  maxTokens: 6000,

  // Automatically scale the token budget based on repo size.
  // When true, SigMap targets `coverageTarget` fraction of source files and
  // raises the budget up to `modelContextLimit * maxTokensHeadroom`.
  // Set to false (or set maxTokens explicitly) to pin the budget.
  autoMaxTokens: true,

  // Fraction of source files to target for inclusion (0.0–1.0).
  // 0.80 = include at least 80% of source files in the context output.
  coverageTarget: 0.80,

  // Model context window size (tokens). Used to compute the hard cap:
  //   hardCap = modelContextLimit × maxTokensHeadroom
  // Default: GPT-4o / Claude Sonnet (128K). Set higher for Gemini 1M etc.
  modelContextLimit: 128000,

  // Model profile overrides (#688). SigMap ships a dated table of model names,
  // input prices, context windows and cache minimums (src/config/models.js);
  // every value here wins over the shipped one, per model and per field.
  //   asOf          — "YYYY-MM-DD" you verified your figures; printed with them
  //   roster        — the models you actually have; advice names only these,
  //                   and (when modelContextLimit is unset) the budget cap drops
  //                   to the smallest roster window if that is below the default
  //   prices        — { "<model>": USD per 1M input tokens }
  //   windows       — { "<model>": context window in tokens }
  //   cacheMin      — { "<model>": minimum cacheable prefix in tokens }
  //   charsPerToken — { "<model>": chars per token }; absent = chars/4, labelled est.
  //   tiers         — { "<model>": "fast" | "balanced" | "powerful" }
  models: {
    asOf: null,
    roster: [],
    prices: {},
    windows: {},
    cacheMin: {},
    charsPerToken: {},
    tiers: {},
  },

  // Fraction of the model context window reserved for SigMap output.
  // Leaves the remaining fraction for the conversation, system prompt, etc.
  // Default 0.20 = 20% of 128K = 25,600 token hard cap.
  maxTokensHeadroom: 0.20,

  // Scan signatures for secrets and redact matches
  secretScan: true,

  // Auto-detect monorepo packages and write per-package output files
  monorepo: false,

  // Sort recently git-committed files higher in output
  diffPriority: true,

  // Context strategy controls how the output is split and injected.
  // 'index'      -> always-on file is a MAP only (modules, entry points,
  //                 versions, retrieval commands); every signature stays in
  //                 .context/sig-index.json and is pulled per question by
  //                 `sigmap ask`. Largest always-on saving (#1a, v8.50).
  // 'full'       -> single context file (default)
  // 'per-module' -> one context-<module>.md per top-level srcDir + thin overview
  // 'hot-cold'   -> recent files in primary output, older files in context-cold.md
  strategy: 'full',

  // For hot-cold strategy: how many recent git commits count as "hot"
  hotCommits: 10,

  // Debounce delay (ms) between file-system events and the watcher acting on them
  watchDebounce: 300,

  // Watch mode patches only the files that changed straight into the live overlay
  // (queries see them at once) instead of regenerating everything per save.
  // false restores the previous behaviour: one full regeneration per change burst.
  watchIncremental: true,

  // Quiet time (ms) after the last patch before ONE full regeneration refreshes
  // the written context files (CLAUDE.md, copilot-instructions.md, ...). Queries
  // never wait for it. Raise it to trade static-file freshness for CPU.
  watchSettleMs: 5000,

  // Append model routing hints section to the context output
  // Routes files to fast/balanced/powerful model tiers based on complexity
  routing: false,

  // sigmap judge — verdict threshold and the --learn boost/penalize band (J2).
  // The band is measured, not hand-picked: answers built from ≥ ~80% context-
  // grounded vocabulary score above learnBoostAbove, answers under ~30%
  // grounded score below learnPenalizeBelow (guard-tested on a mixture corpus
  // drawn from the repo's own signatures — see judge.test.js). CLI flags
  // override; scores between the two bounds neither boost nor penalize.
  judge: {
    threshold: 0.25,          // verdict pass/fail floor (--threshold overrides)
    learnBoostAbove: 0.75,    // --learn boosts context files above this score
    learnPenalizeBelow: 0.40, // --learn penalizes context files below this score
  },

  // Output format: 'default' (markdown only) | 'cache' (also write Anthropic prompt-cache JSON)
  format: 'default',

  // Where volatile content sits in the generated context (#683).
  //   'stable-prefix' — stable body first, then an invisible marker, then the
  //                     blocks that change per commit (recent changes, routing
  //                     hints, wall-clock stamps), so a prefix cache keeps
  //                     hitting on the signature body across commits.
  //   'legacy'        — the previous order, recent changes ahead of the signatures.
  cacheLayout: 'stable-prefix',

  // TTL on the cached block `--format cache` writes: exactly '5m' or '1h'.
  // A 1h write costs 2x input (5m: 1.25x); reads are ~0.1x either way.
  cacheTtl: '5m',

  // Append run metrics to .context/usage.ndjson after each generate
  tracking: false,

  // Session spend ledger (`sigmap budget` / MCP get_budget). Estimates only —
  // counts tokens SigMap emitted (chars/4), not the host chat's total spend.
  // Number → warn threshold for estimated SigMap-emitted tokens per session.
  sessionBudgetTokens: null,

  // Number of days before generated context counts as stale in budget output.
  contextTtlDays: null,

  // Session capture + warm-start summary (#922, epic #682). Only active once
  // `sigmap hooks install claude` (or `sigmap session log`) has written
  // .context/sessions.ndjson — a repo that never captures a session is unaffected.
  session: {
    // Sessions older than `days` fold into monthly rollups (raw events dropped).
    retention: { days: 90, compact: 'monthly' },
    // What an `ask` query leaves in the session log: 'hashed' (12-hex digest),
    // 'full' (redacted text) or 'off' (nothing).
    logQueries: 'hashed',
    // Write the warm-start summary into CLAUDE.md / AGENTS.md / copilot / gemini
    // instruction files on generate. Off: those files are committed, and the
    // summary carries personal session activity. The SessionStart hook delivers
    // it locally regardless.
    injectSummary: false,
    // Advertise (and accept) the `log_session_usage` MCP tool, so an agent with no
    // hooks can report its own usage. Off: the tool is not in `tools/list`, so a
    // project that does not capture sessions pays none of its definition tokens.
    mcpCapture: false,
  },

  // MCP server configuration
  mcp: {
    autoRegister: true,
    // Which tools the server advertises and answers (#878): "all" (every shipped
    // tool; also what an absent key means), "core" (the retrieval + grounding loop,
    // about a third of the definition tokens), "locate" (query_context and get_lines
    // only, for where-is-it questions) or an array of tool names.
    tools: 'all',
  },

  // Include a compact import dependency map at top of output
  depMap: true,

  // Include a compact `name@version` list of installed direct deps (D8)
  versionPins: true,

  // Terse signature encoding — deterministic compaction of sig lines (D7, opt-in)
  terse: false,

  // Include TODO/FIXME/HACK/XXX comments as compact section
  todos: true,

  // Include compact recent git changes section
  changes: true,

  // Number of commits used for changes section
  changesCommits: 10,

  // Add test coverage markers to extracted function signatures (opt-in)
  testCoverage: false,

  // Directories scanned for tests when testCoverage is enabled
  testDirs: ['tests', 'test', '__tests__', 'spec'],

  // Enable incremental signature cache (v6.7) - only re-extract changed files
  sigCache: false,

  // Content-hash extraction cache (#971): a re-run costs the files that changed. Entries live
  // in `.context/extract-cache.json`, are keyed by the SHA-1 of the file and by a fingerprint
  // of everything else the extraction depends on, and give a warm run byte-identical output.
  // Not used with `exactness.typescript|lsp|scip`, whose answers come from outside the file.
  extractCache: true,

  // Add reverse dependency usage hints on file headings (opt-in)
  impactRadius: false,

  // Query-aware retrieval settings (v2.3)
  retrieval: {
    // Maximum number of files to return for --query
    topK: 10,
    // Multiplier applied to recently-changed files (>1 boosts them up)
    recencyBoost: 1.5,
    // Boost files call-graph-connected to query matches (opt-in, measure-gated)
    callGraphBoost: false,
    // Blend import-graph centrality into ranking as a small prior (opt-in, measure-gated)
    centralityBlend: false,
    // Append route pseudo-signatures to the rankable index (opt-in, measure-gated)
    surfaceEnrichment: false,
    // Repo-mined query expansion: per-repo co-occurrence synonyms cached in
    // .context/mined-expansions.json (B2, opt-in, measure-gated)
    minedExpansions: false,
    // Index each file's rare body words — the words its signatures drop — into the ranking
    // only, cached in .context/body-words.json. On by default since v8.75.0 (#943, #674): it won
    // +17 on the third-party corpus with no corpus net-negative. `false` turns it off.
    bodyWords: true,
  },

  // Host-toolchain exactness tiers (#542 T2, opt-in, silent regex fallback).
  // typescript: parse .ts with the TARGET repo's own node_modules/typescript
  // (the user's install, never bundled). Byte-stability then holds per
  // toolchain version, and the generated header labels the version used.
  exactness: {
    typescript: false,
    // T3 spike (#612): LSP documentSymbol via a server already on the machine
    // (clangd/gopls/rust-analyzer), cached per content hash + server binary,
    // silent regex fallback. lspServers lays { ".ext": ["cmd", ...] } entries
    // over the built-in registry — commands are spawned directly, never a shell.
    // A config file may name only the built-in servers; other commands need
    // SIGMAP_TRUST_PROJECT_COMMANDS=1 in the environment (lsp_symbols.js).
    lsp: false,
    lspServers: {},
    // T4 spike (#618): read a CI-produced index.scip at the repo root as a
    // signature source (import only) — compiler-typed signatures, same
    // per-file never-lose-vs-regex guard as the LSP tier.
    scip: false,
  },

  // Impact layer settings (v2.5)
  impact: {
    // BFS traversal depth limit for --impact (0 = unlimited)
    depth: 3,
    // Include signatures of impacted files in --impact output
    includeSigs: true,
  },
};

module.exports = { DEFAULTS };
