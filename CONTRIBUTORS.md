# Contributors

SigMap is built by a great community of contributors. Thank you to everyone who has helped!

## Core Contributors

- [manojmallick](https://github.com/manojmallick) — Core architecture, graph builder, impact analysis, release management
- [Claude Code](https://claude.ai/code) — AI-assisted development, code generation, testing
- [ContextForge](https://github.com/contextforge) — Integration, adapters, multi-framework support

## Feature Contributors

- [David Schoch](https://github.com/schochastics) — GDScript extractor, language support
- [Sean Campbell](https://github.com/) — Framework detection, configuration
- [Denis Solonenko](https://github.com/dsolonenko) — GDScript extractor (#146)
- [Matt Van Horn](https://github.com/mvanhorn) — Testing, reliability improvements
- [kumamaki](https://github.com/kumamaki) — Bug fixes, improvements
- [Tung Lam](https://github.com/tunglambk) — Secret redaction (#668); docs-nav coverage guard (#700); config-reference drift gate (#708); todos marker masking (#877)
- [rudi193-cmd](https://github.com/rudi193-cmd) — Hot-cold cold signatures in the bundled MCP server (#201); Python AST extractor wired into the shipped pipeline (#693)
- [AJambla](https://github.com/AJambla) — Unknown `gain --model` fallback disclosure + `gain --models` listing (#665)
- [Sujal Mallick](https://github.com/sujalmallick) — PowerShell Tier 2 extractor (#840); Objective-C Tier 2 extractor (#841)

## Supporters

- **SigMap Bot** — Release automation, version management
- Community members — Bug reports, feedback, discussions

## Contribution Attribution

When you contribute to SigMap, your GitHub account will appear in the [contributors graph](https://github.com/manojmallick/sigmap/graphs/contributors) if:
- Your commit author email is linked to your GitHub account profile
- You make commits using that email address

To ensure proper attribution:
1. Link your email to your GitHub account: https://github.com/settings/emails
2. Configure git locally: `git config user.email your-github-email@example.com`

## How to Contribute

We welcome contributions! See [Contributing](./docs/CONTRIBUTING.md) for guidelines.

### Recent Contributors (v8.89.0)
- **@manojmallick** — feat(verify): a named import that a fully read JavaScript or TypeScript library does not export is reported (#1116, refs #990); calls in code blocks that are found nowhere are listed and not counted (#1124, refs #989).
- **@manojmallick** — fix(verify): Node core modules named without `node:` and bare names of real unindexed files are no longer reported as fake (#1118, refs #989).
- **@manojmallick** — fix(index): PHP methods listed in any modifier order with code inside strings ignored (#1120); declarations kept ahead of members when a file is over its cap (#1122).
- **@manojmallick** — fix(verify,php): four defects found reviewing the release: a PHP `<?` short tag, a library exporting a destructuring pattern counted as partial, a bare file name past the search limit reported as not checked, and a sentence in the MCP guide (#1126).
- **@manojmallick** — security: the 8.88.2 fixes (GHSA-vw8m-grgv-2mjc, GHSA-rphq-q45f-6wj3) merged into develop (#1129).
- **@manojmallick** — fix(daemon): `daemon stop` keeps the PID file and exits 1 when it is not permitted to stop the watcher (#1098).
- **@manojmallick** — docs: published claims the code or data contradicted corrected (#1091); the strategies page measured on 28 repositories (#1097); a setup-by-use-case table on the home page (#1096).
- **@manojmallick** — ci/test: a frozen snapshot for the retrieval gate (#1119); a clean-checkout and zero-dependency guard (#1121); SigMap itself on the `index` strategy (#1088); a CodeQL fix in a test (#1066).
- **Dependabot** — GitHub Actions version bumps (#1057, #1059-#1062, #1092-#1095, #1123).

### Recent Contributors (v8.88.0)
- **@manojmallick** — feat(init): a new `sigmap --init` project starts on `strategy: "index"` and `mcp.tools: "locate"` on both paths (the example config and the lone-bundle fallback), on the evidence of three pre-registered runs in Claude Code; `DEFAULTS` and every existing config are unchanged, pinned by an upgrade-invariance test against v8.87.0 and by tests on the wording in `--help`, the README and five guides (#1084, refs #1071).
- **@manojmallick** — feat(callgraph): `--callers`, `--callees` and `get_method_impact` say when the symbol is in a language whose receiver calls the call graph does not resolve (TypeScript, Python, Go, Java in part), where they used to print "no caller found" (#1076, refs #1074).
- **@manojmallick** — test(agent-study): the confirmatory runs of the setup (Haiku 5.5 on 20 repositories, Sonnet 5.5 on the same 20, Haiku 5.5 on 16 repositories of 3,026 to 7,756 files) saved and pinned, with the tools that ran them (`rebuild-heldout-root`, `confirm-bar`, a repeat for a still-pending MCP server), the invented-name screen as a rule of the change-task builder, a hand-labelled acceptance gate for a new extractor, and guard rails for the new-install default: footprint, cold start, upgrade invariance (#1077 to #1083).
- **@manojmallick** — feat(advise): `sigmap advise`, offline facts for choosing how an agent gets SigMap (what each setup adds to a turn, how often SigMap's first five files hold the file a recent change touched against a single-shot grep, whether the prefetch hook would fire), with no call and no forecast because the agent study's Stage I found no offline number that predicts the saving; `--emit-root <dir>` writes the paired harness's inputs for your own project (#1067, #1068).
- **@manojmallick** — docs(agent-study): the Choosing a setup guide (which setup saves what, by goal) and Stage I of the protocol, with the plan committed before any feature was computed (#1067).
- **@manojmallick** — test: `advise` (18) and `advise-emit` (13) added, the mining rule, the grep scan, the cut at five, the headroom sign, the interval, the quoted study numbers and the writer's guards checked by 63 mutants applied to temporary copies (#1067, #1068).
### Recent Contributors (v8.86.0)
- **@manojmallick** — feat(hooks,mcp): `sigmap hooks install claude --prefetch`, a `UserPromptSubmit` hook that ranks each substantive prompt and hands the agent the top five files (long prompts are focused first, a prompt the ranker cannot read gets nothing, `SIGMAP_PREFETCH=0` turns it off), and the two-tool `mcp.tools: "locate"` profile (#1063).
- **@manojmallick** — feat(retrieval): a source file with no signature is indexed by its path (a `bare` list in `.context/sig-index.json`, ranked by `ask` and the MCP `query_context`, byte-identical context file); fix(php): `final` and `readonly` classes, enums and namespaced parents are read; fix(generate): a top-level directory called `constructor` no longer breaks generation; fix(index): a Python virtual environment below the source root is never walked (#1063).
- **@manojmallick** — feat(benchmark): the agent study, SigMap against no SigMap in a real agent loop (22,540 recorded runs, protocol, results page, `--agent api`, `--sigmap-variant`, `--change`, a placebo arm and held-out repositories); fix: a missing `rg` is an error and no longer "No matches found", and CI installs ripgrep (#1063).
- **@manojmallick** — chore(ci): a prepared release is tagged only when a runtime file changed, the prerelease workflow publishes with Trusted Publishing and the release pushes can use a GitHub App token (#1051); a daily guard that the look-alike npm names stay owned (#1053, #1054); `SECURITY.md` scope, release verification and fix policy (#1052).
- **dependabot[bot]** — chore(ci): `actions/upload-pages-artifact` 5.0.0, `actions/checkout` 7.0.1 and `actions/setup-java` 6.1.0, pinned to their commits (#1055, #1056, #1058).
- **@manojmallick** — test: `prefetch-hook`, `bare-files`, `vendored-dirs`, `prototype-key-dirs`, `agent-ab-change`, `runtime-change` and `npm-name-guard` added; `agent-ab`, `tool-profile`, `release-automation`, `release-hygiene` and `workflow-pins` extended.
### Recent Contributors (v8.85.1)
- **@manojmallick** — chore(ci): every one of the 53 workflow `uses:` references is pinned to a commit SHA with its release in a comment, every workflow's default token is read-only with write scopes on the job that needs them (23 jobs: 10 unchanged, 13 narrowed, none widened), `.github/dependabot.yml` moves the pins by pull request, and `scripts/check-workflow-pins.mjs` fails CI on a floating tag or a workflow-level write scope (#1042; #1000).
- **@manojmallick** — chore(package): `CHANGELOG.md` leaves the npm tarball (227 → 226 files, 4699 → 3960 KB unpacked), `npm run test:ci` is CI's `test` job step for step, `CONTRIBUTING.md` loses its hand-typed counts and `SECURITY.md` names the 8.x line (#999); the prerelease workflow's release job lists `update-versions` in `needs`.
- **@manojmallick** — test: `workflow-pins` and `release-hygiene` added, each rule shown to fail on a planted breach.
### Recent Contributors (v8.85.0)
- **@manojmallick** — fix(index): a declared bin or main that is generated (a bundle header, `@generated`, a build-output directory, a source-map trailer) is left out of the index and `explain` says why (#876); feat(adapters): the codex AGENTS.md fits `project_doc_max_bytes` and the claude CLAUDE.md about 200 lines, with `codexMaxBytes` / `claudeMaxLines` and a `doctor` row, and the MCP default is documented (#995).
- **@manojmallick** — fix(extractors): the TypeScript and JavaScript extractors read `$` names, generic and wrapped consts, anonymous defaults and CommonJS methods and say what an unread file held, with TypeScript joining the extraction-recall harness (#996); fix(discovery): detection counts a directory's code through its whole tree and takes roots until they hold 95% of it, so a first run on Rails covers 95.6% of its code where it covered 41.8%, and every surface says how much of the repository the roots cover (#997).
- **@manojmallick** — fix(extractors): no lookbehind over a blank run, after CI found that excalidraw's 790 KB wasm file stalled the Node 22 job for 45 minutes (#996); the third-party baseline re-recorded 115 → 118 of 208 through the gate's own writer.
- **@manojmallick** — test: `host-readable-defaults`, `ts-declaration-shapes`, `generated-entrypoint` and `source-root-coverage` added, `extraction-recall` extended (272 passed on the PR).
### Recent Contributors (v8.84.0)
- **@manojmallick** — feat(verify): `verify` says what it checked and what it did not — a claims line and a *not checked* line in the terminal, `--json`, the HTML report and the `verify_suggestion` tool; an answer with nothing checkable is "nothing to check", never a green tick; exit `2` for a usage error and `3` for a run whose index is missing or stale; `node:` built-ins and bare file names are no longer reported (#989, #1007, PR #1035).
- **@manojmallick** — feat(verify): the installed-library index follows `export *` barrels, `typesVersions`, the `exports` map's `types` condition and `@types/<dep>`, marks what it could not enumerate `partial`, and caches against every file it read — 18 of a pinned sample of 46 packages read as empty before and none do now, 14 are `partial` (#990, PR #1035); `scripts/measure-lib-index.mjs` and `benchmarks/lib-index-sample.json`.
- **@manojmallick** — fix(cli): every one-shot print goes through a synchronous `writeAll`, so `verify --json | jq` receives 1,083,545 bytes where it received 65,536, and `verify <directory>` exits 2 with the usage line instead of a stack trace (#998, PR #1035).
- **@manojmallick** — fix(budget): the token budget prices and classifies a section by the path it renders, so `gin` gives 83 sections at four checkout depths where it gave 72, 65, 61 and 55, and the first run is a fixed point; `scripts/check-path-independence.mjs` (#993, PR #1035).
- **@manojmallick** — docs: five published statements that ran ahead of their measurement are corrected and pinned by `published-claims.test.js` — per-repo tuning, "0 hidden files", the Zenodo record, "105 real coding tasks", "5.9× lift" (#992, PR #1035); fix(bench): the retrieval gate's `hard` floor moves 70.0% to 68.0%, a disclosed loosening (#1034).
- **@manojmallick** — test: `verify-skipped-symbol-check`, `verify-output-contract`, `verify-coverage-contract`, `lib-index-barrels`, `map-path-independence` and `published-claims`, each failing on the code before its change; the path-independence suite holds file timestamps fixed after CI showed a coarse-clock filesystem moving the drop order.
### Recent Contributors (v8.83.0)
- **@manojmallick** — feat(ruby, cpp): Ruby and C/C++ move to the anchored tier: every class, module, `def`, namespace, class, enum, function, method and template carries a `:start-end` anchor, measured against Ripper (Ruby 2.6: 9,701 of 9,701 anchors equal to the parser's lines; Ruby 3.2: 12,471 of 12,471) and clangd 21 (classes 49.5% to 95.6%, methods 16.6% to 96.6%, 4,192 of 4,192 emitted definitions anchored), with three Ruby misreads fixed and a held-out check on four unseen C/C++ repositories that found and fixed three more patterns (#975, PR #1031).
- **@manojmallick** — feat(graph): the import graph reads C/C++/Objective-C, PHP, C#, Dart, Vue/Svelte/Astro, Lua and GDScript and answers at module level for Swift, with the accuracy protocol committed before the scorer ran: C/C++ 99.7% precision and recall, PHP 100/100, Swift module level 100/99.3, components 100/79.1 (one prediction missed and published) (#980, PR #1030).
- **@manojmallick** — feat(benchmark): the call graph is scored against SCIP-derived edges on 10 of 11 registered repositories, with a pre-registered 70% threshold that tripped in TypeScript, Python, Go and Java (#976, PR #1029); `run-signal-verdicts.mjs --only` re-scores one corpus; the third-party baseline is re-recorded 116 to 115 of 208 with a control (#975).
- **@manojmallick** — test: `cpp-extractor.test.js` (19 cases, 50 mutants), `callgraph-accuracy.test.js` (45), `import-accuracy.test.js`, resolver and harness mutation sweeps (49 and 32 mutants), and three suites that still asserted the Tier 3 output updated.
### Recent Contributors (v8.82.0)
- **@manojmallick** — feat(benchmark): the gates print an exact two-sided sign test (McNemar's exact test) on the tasks whose hit status changed, beside every won/lost count: `benchmark:xrepo` prints "against the baseline", and `--signals` on the xrepo and retrieval gates and the signal arms of `benchmark:honest` print it under each arm that changed a task (#984, PR #1024). Report-only; fewer than six changed tasks can never be decisive, and the output says so.
- **@manojmallick** — feat(benchmark): the third-party corpus grows from 128 questions over 25 repositories to 208 over 35 (#984, PR #1025): Svelte, Fastify, FastAPI, dplyr, Akka, rust-analyzer, Abseil, Gson, GORM and Zod, eight questions each, labelled blind from `git archive` exports and double-annotated (79 of 80 file sets exact, none disjoint). xrepo 81/128 (63.3%) to 116/208 (55.8%, 49.0–62.4%); the 25 earlier repositories reproduce exactly.
- **@manojmallick** — feat(bench): a head-to-head harness against codebase-memory-mcp and code-review-graph, exploratory and never a dependency, pinned by release and SHA-256 and run with a scratch `HOME` (#972, PR #1023).
- **@manojmallick** — docs(benchmark): the signal-arm report is re-recorded on the 208-task corpus and the guide says where body words stand against its own rule (#984, PR #1026); fix(test): the live-overlay watcher test waits for the regeneration count (#1021); docs: the compare page re-reads the codebase-memory-mcp column (#1022).
- **@manojmallick** — test: `paired-test.test.js` (16, a 19-mutant sweep of the test and its wiring caught in full, the arithmetic checked against integer binomials), `head-to-head.test.js` (21, 28 mutants).
### Recent Contributors (v8.81.0)
- **@octo-patch** (external) — feat(minimax): the live ablation defaults to MiniMax-M3.1-Flash and lists Flash before M3 in the pricing choices, keeping explicit legacy/custom models and project overrides, with offline request coverage (PR #1015).
- **@manojmallick** — feat(cache): an extraction cache keyed by content hash and a fingerprint of everything else the answer depends on, git answers kept per commit range, one directory listing per run, and a run summary that names the index and the context file separately (#971, PR #1016). On Django a re-run costs 15–17% of the first run's CPU time with `python3` and 27–30% without; `npm run validate:warm-cache` proves cache on equals cache off on 50 of 50 local and 25 of 25 CI clones. An independent review found five defects (a failing `python3` cached as the AST tier's answer, credentials in the cache file, the toolchain header on a warm run, a false "fits the context file" for three strategies, a stale hot-file ordering after deepening a clone); each is fixed with a test.
- **@manojmallick** — feat(index): the retrieval index gets its own signature limit, 200, with the context file's 25 unchanged: `files` is byte-identical to v8.80.1's and `more` holds the rest for `verify`, `search_signatures`, `explain_file`, `get_callee_signatures` (#982, PR #1014). Recall against `ast` / Ripper: Python with `python3` class / function / method 64.0 / 87.9 / 57.5 % to 98.8 / 100 / 98.6 %, Ruby methods 88.0 % to 98.3 %. The Python AST tier's silent stop at 30 signatures now stops at 200 with a notice.
- **@manojmallick** — feat(recall): `npm run validate:extraction-recall` compares the index with CPython's `ast` and Ruby's Ripper on the pinned Flask, Django, Rails and Sidekiq clones, with floors per reference version enforced in CI (#983, PR #1013).
- **@manojmallick** — fix(benchmark): `validate:grounding-coverage` counts the whole index (#982, PR #1017; 74.4% to 100.0% over 43 repositories, floors re-recorded) and the published honest grep scan does not count the extraction cache, so its lift stays comparable between releases (#971, PR #1018).
- **@manojmallick** — test: `warm-cache.test.js` (39, mutation-checked with 47 mutants), `index-limit.test.js` (38), `extraction-recall.test.js` (30, mutation-checked with 36 mutants).

### Recent Contributors (v8.80.1)
- **@manojmallick** — fix(graph): a blast-radius query on a language the dependency graphs cannot read answers "not tracked", not "No importers found" (#979, PR #1009). `--impact`, `get_impact`, `--callers`, `get_method_impact`, `plan`, `get_diff_context`, the PR evidence report, `ask --with-source` and `verify-plan`; `doctor` counts the files affected. Laravel's `Str.php` (164 importers) is the regression case; 53 files in 17 clones show no change for readable languages.
- **@manojmallick** — fix(ruby): the extractor finds classes and modules at any indentation and lists each method under its owner (#981, PR #1010). Against Ripper on 757 Rails and Sidekiq files: class 13.8% to 100.0%, module 44.0% to 100.0%, method 82.7% to 98.7%, methods under their owner 3.5% to 100.0%; `scripts/extraction-recall/ruby.mjs` is the committed comparison.
- **@manojmallick** — fix(docs): the npm description fits the 255 characters npm keeps, the README `verify` sample is real output, and `mcpName` is added for the MCP Registry (#977, PR #1008); every claim about another tool is dated and linked to a pinned commit (#973, PR #1005).
- **@manojmallick** — test: `graph-unsupported-languages.test.js` (34), `ruby-nesting.test.js` (30, mutation-checked with 30 mutants), two cases in `surface-docs.test.js`, `comparison-claims.test.js`.

### Recent Contributors (v8.80.0)
- **@mikemikimike** (external) — fix(mcp): `mcp install` and `--setup` write the config files Claude Code, Codex CLI and OpenCode actually read (#994, PR #1002). Claude Code's project server goes to `.mcp.json`, Codex CLI's to `$CODEX_HOME/config.toml` and OpenCode's documented `mcp` local-server schema to `opencode.json`; older SigMap entries are migrated and unrelated settings kept, each host is checked with its own `mcp list`, `query_context` is marked for Claude Code's upfront loading, and a weekly `mcp-host-compat.yml` workflow runs the real host CLIs against the generated configs. Also: bundle checks normalise line endings, so a Windows `core.autocrlf` checkout no longer reports a stale bundle.
- **@manojmallick** — fix(python): the Python AST tier starts one `python3` per thousand files instead of one per file (#970, PR #1003). `python_ast.py --batch` and `python.prefetch()`; Django's default path 182.2 s to 5.35 s with byte-identical output (4,473 files, 0 differ); the generated header names the interpreter (`toolchain=python@3.9`); `run-xrepo-gate.mjs --python-ast` reports the default-path row beside the gated one. One acceptance criterion (`spawnSync` below 10% of wall) is not met and is recorded as such.
- **@manojmallick** — feat(benchmark): the third-party corpus grows to PHP, C#, Swift, Kotlin and Vue (#984, PR #1001). Composer, Newtonsoft.Json, Vapor, Exposed and VitePress are pinned and 25 questions are added (x104–x128), each labelled from a clean export of the pinned commit before SigMap ran on it and answered independently by a second annotator (25 of 25 exact). `xrepo` 69 of 103 to 81 of 128 (63.3%, 54.7–71.1%), the 20 earlier repositories unchanged.
- **@manojmallick** — test: `python-batch-ast.test.js` (15 cases, a fake `python3` that counts its invocations; all fail on v8.79.0's code) and a case in `xrepo-gate.test.js` that the default-path report never reaches the baseline.

### Recent Contributors (v8.79.0)
- **@manojmallick** — feat(benchmark): the third-party corpus grows to Ruby and C/C++, and its labelling method is written down (#984, PR #986). Rails, Sidekiq, libuv and spdlog are pinned and 20 questions are added (x084–x103), each labelled from a clean export of the pinned commit before SigMap ran on it and annotated by a second annotator shown only the questions (18 of 20 file sets exact, none disjoint). `xrepo` reads 69 of 103 (67.0%, 95% interval 57.4–75.3%) where it read 59 of 83; the 16 original repositories reproduce task for task, and four of the five Rails answers are not in the zero-config index. `benchmarks/XREPO_LABELLING.md` is the protocol and `benchmarks/xrepo-annotations.json` keeps both annotators' answers.
- **@manojmallick** — test: four cases in `xrepo-corpus.test.js` that re-derive every new task's `audit` value and the stated agreement from the recorded answers, mutation-checked with six mutants; the arms-report assertion in `retrieval-diagnosis-guide.test.js` is held to the tasks that report measured.

### Recent Contributors (v8.78.0)
- **@manojmallick** — feat(agent-surface): a lean MCP tool profile and an `ask` that leads with the answer (#878, #879, #966, PR #967). `mcp.tools` is `"all"` (the default, and what an absent key means), `"core"` (seven tools, 908 tokens of definitions against 2,517 for all 22) or a list of names, and it gates `tools/call` as well as `tools/list`; a value it cannot read falls back and `doctor` warns, which also shows the profile and its cost. `sigmap ask` prints the ranked files and one summary line, with a second only when something is actionable and `--verbose` for the old box. `--init` starts a new config on `core`, and the wiki and `server/discover` name only the tools a project advertises. The reworded descriptions (all 22 tools, and 15 of the 33 parameters) keep every name, parameter name, type, enum and `required` list, which a hash in a test pins.
- **@manojmallick** — test: 64 new cases in `tool-profile.test.js` (36) and `ask-files-first.test.js` (28), with the old box's assertions moved behind `--verbose`; the new wiring was mutation-checked on scratch copies in three passes and every mutant was caught but one equivalent mutant, whose dead de-duplication was deleted.
- **@manojmallick** — chore(benchmark): the `mined` retrieval baseline re-recorded after index growth — one task, `m053`, rank 5 to 6 — attributed by running the previous release's code over the change's files, which gives the same per-task ranks as the change's own code (PR #967).

### Recent Contributors (v8.77.2)
- **@manojmallick** — docs: the `--report` samples in the getting-started, CI and enterprise guides and the CLI reference are real v8.77.1 output again, and the enterprise guide's advice for sharing the usage log works with a self-ignoring `.context/` (PR #963). Each sample was captured to a file and embedded verbatim (JSON pretty-printed, `cacheFit.models` trimmed to one entry); the `.context/.gitignore` edit was tested in a clean repository.

### Recent Contributors (v8.77.1)
- **@manojmallick** — fix(benchmark): the agent-level A/B harness no longer resets a symlinked clone in place or lets its arms share one directory, and its report says what was spent (#959, PR #960). A symlinked clone is resolved before it is copied, so the shared clone is never reset or written and the two arms are two directories; an arm whose `.git` is a link is refused. The 4-run minimum counts completed runs, every run's cost is counted (one sum per provenance class), a cache category some messages omitted is unknown rather than a partial sum, and a value flag given no value is an error.
- **@manojmallick** — test(benchmark): eight new and two extended cases in `agent-ab.test.js` (46 in all) — each fails on the v8.77.0 scripts — with 21 one-line mutants of the fix points all caught (PR #960).

### Recent Contributors (v8.77.0)
- **@manojmallick** — feat(benchmark): `npm run benchmark:agent-ab`, the agent-level A/B harness — the same labelled question with and without SigMap against a real coding agent, measuring tool calls, tokens per billing category, cost, wall time and hit@5 (#812, #955, PR #956). Opt-in and keyed (`--bare` takes `ANTHROPIC_API_KEY` or an `apiKeyHelper`, never a login), each run's own init event checked against its arm, at least four runs per arm, provenance on every figure, and no report written from a contaminated arm.
- **@manojmallick** — test(benchmark): 38 cases in `agent-ab.test.js` — the method, the Claude Code adapter, arm preparation on a throwaway git repo and the CLI against a fake agent — with 28 mutants of the harness all caught (PR #956).

### Recent Contributors (v8.76.0)
- **@manojmallick** — feat(mcp): the `log_session_usage` tool, so an agent SigMap has no hook integration for can report its own usage as `agent-reported` (#685, #951, PR #952). Opt-in with `session.mcpCapture`, so the default surface stays 22 tools; reports are cumulative, a measured transcript outranks a self-report, and an unusable `usage` is recorded `unavailable` with the reason, never as zeros.
- **@manojmallick** — feat(session): `sigmap --report --sessions` and the dashboard's sessions and capture-coverage panels (#687, #951, PR #952). Totals per provenance class and never across them, a per-branch rollup, an input-priced cost floor that cites the pricing table's date, and a coverage block read from one declaration table.
- **@manojmallick** — test(session): 33 cases in `session-mcp-capture.test.js` and `session-report.test.js`, with seventeen mutants of the wiring all caught (PR #952).

### Recent Contributors (v8.75.1)
- **@manojmallick** — fix(context): `.context/` keeps itself out of git (#947, PR #948). Published pages said `sigmap --init` gitignores it; nothing did, so `git add .` committed the signature index, the run telemetry, the words cache and the session records. The directory now carries its own `.gitignore` holding `*`, written at the points commands pass through (CLI start and exit, the end of a generation, the MCP server after each tool call that returns, the session hook); it never creates `.context/`, never overwrites an existing file there and never edits the repository's own `.gitignore`.
- **@manojmallick** — feat(doctor): the `Local state in git` row — files under `.context/` that git tracks warn with `git rm -r --cached .context`, since an ignore rule never untracks (#947, PR #948).
- **@manojmallick** — test(context): 15 cases in `context-dir-self-ignore.test.js`, each wiring point mutation-checked (ten mutants, all caught); `audit-high` H1 allows the one new file, and `review-pr`'s generated-output repro stages `.context/` by force because `git add -A` no longer does (#947, PR #948).

### Recent Contributors (v8.75.0)
- **@manojmallick** — feat(retrieval): body words are on by default, in a field of their own that adds no length (#674, #943; the weight and length work is PR #944, the flip is this release's). `retrieval.bodyWords` takes the third-party corpus from 42 to 59 of 83 and the honest corpus from 89.6% to 92.8%; the length treatment was chosen from a held-out sweep of eleven weight × length cells (`npm run benchmark:body-weight-sweep`), and the guide records that the cell the pre-registered rule named was not the one shipped.
- **@manojmallick** — fix(retrieval): body words are filtered for credentials, confined to the repository and read by every command that ranks (PR #944 and this release). Lines holding a scanner pattern, a credential-named assignment, a URL password, a bearer value, a PEM block or a 20-character run of letters and digits are blanked, an index key outside the repository is never read, `plan`, `evidence` and `validate --query` rank with the same words as `ask`, and the cache schema is 3.
- **@manojmallick** — test(benchmarks): the runner, the honest benchmark and the signal arms read `retrieval.bodyWords`, so the gates measure the ranker as shipped (PR #944).

### Recent Contributors (v8.74.0)
- **@manojmallick** — feat(retrieval): the hop-1 neighbour boost measured on data it is not chosen on (#935, #939, PR #940). An opt-in `graphDamping` on `rank()` and `npm run benchmark:graph-damping-sweep`, which ranks every task under the shipped graph, the complete graph and ten rules and chooses a rule on one half of xrepo and `mined` before scoring it on the other half and on `hard` / `easy` / `jvm`. No rule earns the change — the best xrepo reading is +3 against the +5 the default rule asks for, and every rule that helps `hard` by two or more tasks costs `jvm` a task or two — so ranking is exactly what 8.73.0 shipped and #935 stays open for a larger corpus.
- **@manojmallick** — fix(index): a SwiftPM `Tests/` directory outside `srcDirs` under one key on every filesystem, and the seven xrepo-only clones kept out of the two suites whose published figure or gate depends on the exact set of clones (#893 §5, §7, PR #940). `testRootDirs()` matches the directory name case-insensitively and keeps the on-disk spelling (macOS had indexed `tests/…`, Linux nothing at all); the `xrepoOnly` manifest flag and `scripts/lib/benchmark-repos.mjs` put test-discovery back at 98.0% over 28 repositories and the grounding gate at 43. #883 and #892, finished by #894, close with this release.

### Recent Contributors (v8.73.0)
- **@manojmallick** — feat(graph): the import graph, the call graph and the live overlay follow the detected source roots (#934, PR #936). `--impact`, `plan`'s blast radius and the MCP `get_impact` / `get_method_impact` walked a hard-coded `src app lib` list, so 29 of the 50 benchmark clones had an empty graph (26 with no `srcDirs` pin); 21 of those have files in it now, 15 with resolved import edges, and none loses a node or an edge. One resolver (`src/graph/src-dirs.js`), table-driven Go/JVM/Elixir import resolution (akka 4.6 s → 25 ms, identical edges on 15 repositories), and a knowledge-map schema bump so `get_impact` does not trust a pre-fix cache.
- **@manojmallick** — test(graph): the ranker's graph held back on measured evidence (#934, #935, PR #936). With the full graph xrepo is 42 → 42 hits and django 3 → 1, because the hop-1 boost's only bound grows with the graph; `buildRankingGraph` keeps ranking inputs exactly as they were, 26 guard cases pin the detection, the resolution and the ranking contract, and #935 carries the sweep and the held-out protocol for the calibration.

### Recent Contributors (v8.72.1)
- **@manojmallick** — docs(adr): six architecture decision records on sigmap.io (#705, #930, PR #931). BM25 over embeddings, hand-written extractors and no tree-sitter, no LLM in the deterministic core, the blast-radius formula, the centrality prior (gated, then deprecated) and local append-only NDJSON for shared state — each with its costs, the file or measurement behind each claim, and the condition that would reopen it. A guard checks that every repository path an ADR cites still exists.
- **@manojmallick** — chore(docs): the legacy `docs/` site is retired and the site's favicon and logo are served (#699, #930, PR #931). Eleven pages, a sitemap, a `robots.txt` and a verification file that no workflow has deployed since April are removed; `/start.html` redirects; the five tests that pinned the dead pages read the deployed site; and `favicon.png` and `logo.svg`, which sat in a directory VitePress never serves, are in `docs-vp/public/`.

### Recent Contributors (v8.72.0)
- **@manojmallick** — feat(watch): a live overlay that replaces the indexed entry, and a watcher that patches only what changed (#926, #675, PR #927). `sigmap --watch` re-indexes just the files a save touched into `.context/overlay.json`, so `ask` and the MCP search tools see the change in about the 300 ms debounce; one full run follows after a quiet window. The same overlay repairs `freshen()` and the MCP `notify_*` hooks, which could only add: a renamed symbol, a removed one and a deleted file stayed visible. `status`, `doctor` and the `ask` staleness warning understand it, and say `unknown` rather than `0` for a latency nobody measured.
- **@manojmallick** — test(watch): a suite shown to bite, and the defects two independent reviews and Linux CI found in the first cut (#926, PR #927). 55 cases, 58 one-line mutants that each turn one red; a watcher that goes blind when its root is replaced on Linux (reproduced in a container, fixed by checking each root's identity), a secret written back over a redacted entry, a regeneration loop through the files SigMap writes, and a 447-line block of the CLI core that a scripted edit had duplicated — with a test for duplicate top-level functions.

### Recent Contributors (v8.71.0)
- **@manojmallick** — feat(session): an event-sourced session store, Claude Code capture and a warm-start summary (#922, #684, #686, PR #923). `sigmap hooks install claude` records what each Claude Code session was billed, read from the session's own transcript and counted once per `message.id` (a message repeats up to ~2,700 lines apart with identical usage, measured on 36 real transcripts), into an append-only `.context/sessions.ndjson` that several agents can write at once; every figure carries its provenance, an unreadable usage is `unavailable` rather than zero, and an unreported cache category is `n/a` rather than 0. `sigmap session summary` is the next session's 400-token warm start: deterministic, redacted, absolute dates only. `budget` gains a separate `measured` block and nothing it already printed changes.
- **@manojmallick** — test(session): a hook that cannot hurt the agent it runs in, and a test suite shown to bite (#922, PR #923). The hook is handled before `loadConfig`, exits 0 on every path, refuses a FIFO named `*.jsonl`, and records a session's end even when its usage cannot be written. 85 new tests, including real concurrent writer processes; a 65-mutant sweep of the new code is fully killed, and the first sweep's three survivors each pointed at a test that passed for the wrong reason. An independent review of the first cut found twelve defects — compaction losing events appended mid-rewrite among them — each reproduced before it was fixed.

### Recent Contributors (v8.70.1)
- **@manojmallick** — fix(cli): `review-pr`, the git hook, the summary boxes and the docs say what is true (#918, #669, #784, #816, PR #919). `sigmap create` failed a diff with nothing wrong in it because `review-pr` counted the files SigMap itself generates: the same real change passed with 6 files and failed with 10 and a false scope-drift once `.context/*` and the copilot file were staged. Two hook bugs were reproduced on the way — on a global install every `--setup` re-run appended another hook line (the line contains `sigmap`, not `gen-context.js`, and the idempotency check looked for the latter), and the rewrite deleted any line containing `gen-context.js`, a team's own included. `--generate` is documented as the hook's flag, `--setup` names the file it wrote, `doctor` gains a Git hook check, `--adapter claude` stops printing the copilot path, `--monorepo` stops counting a file twice and printing a negative reduction, squeeze enrichment finds the enclosing function for 99.8% of this repository's anchored functions (55.4% before), and the MCP tool count, the daemon exit codes and `usage.json` are stated correctly. The new behaviour was broken 30 ways in a scratch copy; 28 were caught at once and the two survivors fixed.
- **@manojmallick** — docs(gain): a guide to measuring AI credits with and without SigMap (#816, PR #919). `sigmap gain` is an estimate — a counterfactual priced from a dated table — and the guide is the procedure for getting the number only GitHub's billing can give, built from GitHub's current documentation (usage is logged per UTC day, so the two arms get separate days); `gain --json` now carries the same disclosure its siblings do.

### Recent Contributors (v8.70.0)
- **@manojmallick** — feat(verify): confirm symbol claims against the source, not the index (#914, #910, PR #915). `fake-symbol` and `verify-plan`'s `unknown-symbol` asked only whether a name was in the symbol index — a summary of 25 signatures a file, the files under the detected roots and the constructs an extractor lists — and reported a real symbol outside it as fabricated. Measured over 35 repositories' docs, 32% of the flagged names sat in files the index does not hold, 7% in an indexed file the extractor never listed and 3% past the cap #910 named. `src/verify/source-confirm.js` now looks a name up in the source before reporting it — a call or definition form in comment- and string-masked code, under a deterministic budget — so the same sweep drops 319 false `fake-symbol`s with no new finding, and none of 20,171 mutated names is confirmed.
- **@manojmallick** — test(benchmark): a grounding fixture the 25-signature cap and the index roots cannot hide (#914, PR #915). A Ruby class of 32 methods (the last seven past the cut), a function outside the only indexed root, and two fabricated names that occur only in a comment and in a string: on `develop` `verify`'s symbol precision on it was 69.6% and the judge's verdicts 13 of 14; with the change, 100% and 14 of 14.

### Recent Contributors (v8.69.0)
- **@manojmallick** — feat(verify,judge): ground Python and Go imports, check the names an import takes, read Windows paths (#909, #672, PR #911). `verify` and `judge` disagreed with each other, and with the truth, about imports, and the grounding corpus had recorded each disagreement as a known limitation. `verify` now decides a Python or Go import of the repo's own package from the repo itself (`src/verify/imports.js`, three answers — resolved, unresolved, unknown — and only unresolved is a finding), flags a name taken from a repo module that never defines it (`fake-import-name`), and reads multi-line imports, Go import blocks and Windows separators; `judge` lets that structural verdict outrank weak text and clears any import `verify` resolved. On the grounding corpus judge verdict accuracy goes 10/12 → 12/12 and verify import recall 66.7% → 100%.
- **@manojmallick** — fix(verify,judge): four false positives and a false pass the new corpus fixtures and a sweep over 12 third-party repositories' docs exposed (#909, PR #911). Every Python relative import was flagged as unresolvable (`from .config import load_config`, 3 in fastapi's own docs), a JS default import was read as a Python `import D`, `` `func (r *T) F()` `` and `` `catch(e)` `` yielded the symbols `func` and `catch`, and `judge` grounded a claim `verify` had proved fake on a prose word, a substring or a basename. Declarations in backticks are deliberately not read as symbol claims: the index keeps 25 signatures per file, so a real method past the cut would be flagged (#910).

### Recent Contributors (v8.68.0)
- **@manojmallick** — feat(retrieval): `retrieval.bodyWords`, and the instruments that found it (#905, #674, #703, PR #906). The retrieval gates said how many tasks missed and never why, so `--why` now places every miss on `hard`, `mined`, `easy` and `jvm` in one class and `--signals` judges each opt-in ranking signal against the shipped ranker task by task. The largest class of miss shares no token with the question, and 11 of `xrepo`'s 12 such answers hold a rare word of it in their own source, which a signature map drops; `retrieval.bodyWords` (opt-in, off by default) indexes those words, taking `xrepo` from 42 to 57 of 83 (MRR 0.354 → 0.483) and the 125-task honest corpus from 112 to 116, with no corpus net-negative and none of the 90 cells of a sweep over its two constants. The same measurements deprecate `retrieval.centralityBlend` and `retrieval.surfaceEnrichment` for removal in v9.0, and re-record the stale `jvm` baseline (21.3% stored, 34.4% measured); 81 new guards, mutation-checked. No published figure moves.
- **@manojmallick** — fix(benchmark): the gates write their `--json` document whole before they exit (#905, PR #906). The xrepo gate printed it with `console.log` and then called `process.exit()`, which through a pipe cuts the write off at 65,536 bytes, so a larger document reached its reader as truncated JSON; both gates share a synchronous writer now, and a test pushes 400,000 bytes through a pipe from a process that exits at once.

### Recent Contributors (v8.67.0)
- **@manojmallick** — feat(index): close the zero-config gaps the third-party gate found (#900, #893, #674, PR #901). Attributing each of `xrepo`'s 43 misses showed that the cheapest to fix were answers that never reached the index, so this fixes those: Dart pub workspaces (and `melos.yaml` ones), Elixir mix projects and GDScript trees get source roots without a pinned `srcDirs` (Riverpod, Phoenix and the Godot demos read 0 of 15 without the pin and 8 of 15 now); C# `partial` types, Swift `: @unchecked Sendable` conformances and TypeScript/JavaScript `export default` stop extracting as nothing (over 9,512 files in the 50 benchmark clones, 346 files gain signatures from zero, 64 grow and none loses one); and `history.ts`, `security.py` and `changes.rb` are no longer read as documentation and demoted by 80%. `xrepo --why` places each remaining miss in one class. Zero-config `xrepo` reads 42/83 (50.6%, 95% interval 40.1–61.1%), up from 40/83, with no pinned `srcDirs`; 75 new guards, mutation-checked.
- **@manojmallick** — fix(extractor): a function named `async` is not an async function (#902). The export loops added in PR #901 tested `/\basync\b/` over the whole match, so Svelte's `export function async(…)` was listed as `export async function async(…)`; the pre-release extraction diff found it, and it was fixed before release with the modifiers captured as groups in both extractors and eight guards, four of which fail on the unfixed source.

### Recent Contributors (v8.66.0)
- **[@tunglambk](https://github.com/tunglambk)** (Tung Lam) — fix(extractors): the todos extractor listed string literals and ordinary words as TODOs — `lines.push('## todos')` in this repository's own generator was reported with the text `s');`, as were `# todos are cached here`, `// Todoist client` and `#hackathon`. Markers are now matched on masked source (`scan.js` gains `maskStrings`), uppercase and word-bounded, and `/*` is a third opener so `/* HACK */` is found instead of dropped; nine guards, six of which fail on the previous extractor (#877, PR #895)
- **@manojmallick** — feat(benchmark): a labelled third-party retrieval corpus and gate, and a fix for the corpus beside it (#810, #883, #701, #892, PR #894). Every retrieval gate scored a corpus this project wrote or can influence, so a ranking regression on a repository nobody here controls could ship green. `xrepo` is 83 questions across 16 third-party repositories pinned to exact commits, each labelled with its answer files and a written reason before any ranker run, scored the way a first-time user's run indexes a repository, with an overall floor, per-repo no-regress and a CI job; a second, independent annotator matched 79 of 83 file sets exactly. It reads 40/83 (48.2%, 95% interval 37.8–58.8%) and found defects the self-scored corpora cannot see (#893), among them a path classifier that demotes real source named `history.ts` by 80%. The mined corpus had labelled the bundled `gen-context.js` as the only answer to five of its 23 tasks; the miner now drops generated outputs before it judges focus, and the corpus is re-mined to 60 tasks. A coverage guard fails when an extractor language has no corpus task, flat Go, Kotlin multi-module and SwiftPM layouts have retrieval fixtures, and no ranking, extractor or detection behaviour changes.

### Recent Contributors (v8.65.3)
- **@manojmallick** — fix(retrieval): the stemmer did not give a word and its inflections one stem (#875, PR #889). `classify` stayed `classify` while `classified` became `classifi`, so a question phrased naturally never met the code that answered it; six of ten common pairs failed. The silent `e`, `-ied`, `-ify`, doubled consonants and an `-er` under `-ed` now fold, `-er` and the derivational suffixes need a root of five characters (`order` is no longer `ord`), and a stem never ends in a lone `s` the plural rule would eat. Measured against a same-tree control over 299 tasks: hit@5 209 → 212, hit@3 190 → 197, MRR@30 0.5576 → 0.5636, no corpus loses a task, and `validate:retrieval --no-regress` passes. Rank-1 hits on the per-repo tasks fall 63 → 60, which moves the modeled task-success proxy from 61.0% to 59.0%. One corpus task is relabelled from hard to easy because a better stemmer finds a leak the old one could not.

### Recent Contributors (v8.65.2)
- **@manojmallick** — fix(extractors): about 4% of JavaScript function anchors were wrong (#874, PR #886). `maskCode` blanked comments and strings but not regular-expression literals, so the braces and quotes inside one unbalanced every block scan after it; a template literal nested inside another's `${ }` did the same. An opt-in `js` mode in `scan.js` — division versus regex by the token before the slash, escapes and classes, one token step shared with `${ }` expressions — fixes both, and the call graph's duplicate masker now uses it. An independent V8-based audit went from 75 of 979 anchors wrong to 0 of 984, other languages are byte-identical, and retrieval is unchanged.

### Recent Contributors (v8.65.1)
- **@manojmallick** — fix(adapters): a context file that quoted `## Auto-generated signatures` lost every line after the quote (#873, PR #882). The writers located their block with the first occurrence of the marker anywhere in the file and discarded the rest, silently and unrecoverably when the file is untracked; this repository's own `CLAUDE.md` was truncated that way. One helper now decides what the managed section is — a stamped heading outside any code fence, the last one winning — and is used by all four adapters, the CLI core writer the issue did not list, the allowlist and skills injectors and two readers. Files already damaged repair in place and stay stable, and the same substring-test failure that replaced a whole human file mentioning "Code signatures" is fixed too.

### Recent Contributors (v8.65.0)
- **@manojmallick** — feat(benchmark): one measured population for the grounding harness, and a labelled good/bad fixture corpus that measures grounding accuracy (#704, #673, #871, PR #872). `benchmark:grounding` compared symbols from a hard-coded source list against an index built from the generator's own roots, so clap printed 0/0 and Kotlin and Go looked broken when the harness was; it now measures the generator's scope, fails on an empty universe and gates each repo on its own floor. A six-language fixture corpus scores `verify` and `judge` for precision and recall per claim kind, offline and deterministically, and records the detectors' current gaps in its floors.

### Recent Contributors (v8.64.0)
- **@manojmallick** — feat(context): cache-stable context layout, a two-block cache payload and a per-model fit-check (#683, PR #868). A provider prompt cache matches on an exact prefix, but the generated context put a per-commit block and a relative age ahead of the whole signature body, so the body could never be a cache hit. Every written file is now a stable body, an invisible marker, then the volatile tail; `--format cache` writes the two as separate blocks with a validated `cacheTtl`; and `--report` reports whether the stable prefix reaches each model's minimum cacheable length, saying "borderline" instead of guessing inside ±15%.

### Recent Contributors (v8.63.0)
- **@manojmallick** — feat(models): one dated, config-overridable model profile behind pricing and routing advice (#688, #778, #865, PR #866). `--suggest-tool` and `gain --model` used two unrelated, undated tables, so a name one printed was rejected by the other. Both now derive from `src/config/models.js`, every output that prints a model or a price prints the profile date, a `models` config namespace overrides any figure per model and per field, and `sigmap doctor` warns once the profile is more than 90 days old.

### Recent Contributors (v8.62.2)
- **@manojmallick** — fix(plan,analyze): `--analyze` reported 5 of this repo's 182 files as tested and `plan` left the file a task names off its change list (#769, #774, #862, PR #863). One coverage index now serves both commands — a file is covered when a test targets its stem or loads it — and every "Likely to change" entry carries its score and the task words it matched. #769 proposed reusing `findRelatedTests` alone; it matches stems, and none of that issue's four examples shares a stem with its test.

### Recent Contributors (v8.62.1)
- **@manojmallick** — fix(scale): a tree past ~125,000 files no longer overflows the stack (#855, PR #860). Five places spread a per-file array as call arguments — the CLI file list, the dependency-graph walk, the ranker, centrality and the `--analyze` table — and each is now a loop. Reproduced and verified on a real 130,000-file tree; the ranker and `--analyze` sites were found only by running other commands there after the reported frame was fixed.
- **@sidhunt** — reported #855 with the repro and the exact stack frame, which is what made the crash a one-step reproduction.

### Recent Contributors (v8.62.0)
- **@sujalmallick** — feat(extractors): Objective-C Tier 2 extractor (#841, PR #852, landed via PR #857). `@interface` / `@implementation` / `@protocol`, categories, `@property` with attributes, instance and class methods with multi-part selectors and balanced block argument types, top-level C functions, `typedef NS_ENUM` / `NS_OPTIONS` — all with `:start-end` anchors. `.m` with no Objective-C markers falls back to the generic extractor (MATLAB), and `.h` stays mapped to `cpp`, which sniffs the markers and delegates.
- **@sujalmallick** — feat(extractors): PowerShell Tier 2 extractor (#840, PR #850). `function` / `filter` / `workflow` with clean parameter names, `[CmdletBinding()]` and `[OutputType]`, `.SYNOPSIS` doc hints, PS5 classes and enums, `Export-ModuleMember`, `.psd1` manifest metadata, and Pester test-file classification. Shipped in the v8.61.3 package; first recorded in this release.
- **@manojmallick** — fix(extractors): the Objective-C extractor was run over 839 real `.m` / `.mm` files before release, and about 11% of its output was not a declaration — 805 fake methods (`- b` from `a - b`) and 335 fake C functions (`return CGRectMake(...)`), plus forward `@protocol` declarations read as containers and method bodies past 4KB losing their end anchor. Members and C functions are now matched only at brace depth 0, with depth that follows `#if` / `#else` branches. Same corpus after: 0 fake signatures, 606 real methods newly found, 97 re-anchored, none lost (PR #857).
- **@manojmallick** — chore(integration): merged the Objective-C branch on top of PowerShell — 12 list conflicts, every one resolved as a union — and moved 15 published-count surfaces to 38 languages / 52 extractors through the drift guards (PR #857).

### Recent Contributors (v8.61.3)
- **@manojmallick** — fix(metrics): the release that shipped the day before is the evidence. v8.61.2 published `test_discovery: { f1: 0.98, hit_at_1: 0.974 }` stamped `sigmap-v8.61-main` and dated 2026-10-02, measured on 2026-10-01 by a run nobody made during that release — `benchmark:test-discovery` was never invoked — and the 98.0% F1 went onto the roadmap Stats line as current. `check:metrics` passed **four times** across that release without objecting, because it verifies `latest.json` against the *saved* reports and never that a saved report belongs to the release being stamped. #707's original instance was worse: a v8.49 snapshot carrying a number measured at **v8.8.0**, 41 minor versions earlier. Three structural causes, all live until now — no single target regenerated the five sources (`benchmark:matrix` makes four; `benchmark:honest` and `benchmark:test-discovery` are separate `--save` scripts no flow invoked, so running four of five looked identical to running all five), four of five reports carried no version at all so a version guard could not even be written, and `latest.json` misdeclared its own sources: the `source` string listed four reports while the generator read five, so the one field whose job was provenance had the wrong provenance. `scripts/lib/report-stamp.mjs` is now the single provenance shape and `sources` is derived from what the run actually read. The guard is scoped to the **minor** line, not the patch: `benchmark_id` is `sigmap-v8.61-main`, so a report measured at 8.61.0 legitimately belongs to the v8.61 snapshot and a patch must not be forced to re-run every suite — a different minor line is the defect. Within-line differences are not failures, so they are made **visible** instead, each source publishing the version and date it was measured on. `classifySources` splits the two modes because they are not the same: `drifted` names the wrong release and hard-fails (this is #707), while `unstamped` predates stamping so provenance is genuinely unknown and is published as `version: null` with a warning — hard-failing that second case broke `check:metrics` against the committed reports and so CI and `prepublishOnly`, and the only escapes were a flag day requiring every suite to re-run first or hand-writing versions into legacy reports, fabricating the exact fact being recorded. The second half (#811) reworded "95.8% token reduction" in the generator rather than in prose, because a prose-only fix is reverted by the next `sync-metrics`: it measures the map against every source file in the repository, which is a map-size measurement, not a per-call cost saving. Two bugs were found by testing the change itself — `stamp()` set `generated` only when absent so a rewritten report kept its old date, and computing the snapshot once (to stop a duplicated warning) dropped the `try/catch` that made a missing `latest.json` report "stale" instead of crashing with `ENOENT`. No published metric moved; `benchmark_date` advancing to 2026-10-03 moved 12 snapshot-date labels across six `docs-vp` pages that no guard checks (#854, #707, #811, PR #856)

### Recent Contributors (v8.61.2)
- **@manojmallick** — fix(cli): one defect class at four surfaces — a canonical fact kept in a hand-maintained second copy, with nothing failing when the copies diverged. The sharpest instance was a release gate: `--ci` computed `index.size / fileList.length`, which is not a ratio, because the persisted index deliberately holds more than the current config scopes (declared entrypoints, test roots, CI definitions, files a `srcDirs` change dropped) — so it reported **241% coverage** in this repo and a gate set to `--min-coverage 200` would have passed. `validate` had the identical formula and reported 218%; #770 fixed it **there**, and the comment it left behind explaining why the old form "stopped meaning anything" sat three screens above a surface still using it. `validate` also kept its own `Math.round((covered / total) * 100) : 0`, agreeing with the shared primitive on every populated repo and reading 0% where the other three read 100% on an empty one. `coveragePct` and `indexedCoverage` are now the only definitions, the second an intersection that cannot exceed 100% by construction. The same class at the CLI surface: `--help` was a 113-line template literal maintained beside the `KNOWN_COMMANDS` set the guard dispatches on, under a comment already asserting it "renders from the same vocabulary" — writing it out as a table found four live drifts (a description one column off, visible in `llms.txt`; a literal `%%` from a `printf` escape a template literal never needed; an adapter list a release behind `packages/adapters/`; and `--ci` itself dispatchable and documented but absent from `--help`). v8.61.1 had judged this half "a rewrite of a literal that is currently correct" — it was not. The guards are structural rather than numeric, because a numeric check passes whenever today's two copies happen to agree (#848, #817, #818, PR #849)
- **@manojmallick** — fix(retrieval): adding one module and no ranker code failed `validate:retrieval`, and the gate was right that something moved and wrong about what. `GRAPH_BOOST_AMOUNTS.hop1` (0.40) is added once per importing seed, so a shared utility with 23 scoring importers collected 23 × 0.40 = **9.2** and ranked 3rd for a query it shares no token with — `bm25 0`, every match signal `0` — displacing the correct answer, whose own score had not changed at all. What normally hid that is `_computeHubs`, suppressing any file with `>= ceil(fileCount * 0.2)` importers: the utility has **exactly 36**, so it was suppressed at 180 graph nodes and not at 181, leaving a 9.2-point phantom gated on a `Math.ceil` step any single added file can cross. The fix had to keep a designed behaviour — lifting a zero-score **direct neighbour** of a match is how a file that implements what a matching file calls gets found, pinned by `ranker-order-invariance.test.js` (#596) — so two blunter variants were measured and rejected and are recorded in the test to stop them being re-attempted: refusing non-matches outright fails two tests there plus the A12 uppercase-path case, and capping everyone at one bonus flattens accumulation for files that legitimately match, costing a real rank-5 answer its place. The rule that holds: one free bonus, accumulation gated on a real match. measured with the condition toggled on the release tree, it recovers `mined` hit@5 56.5% → 60.9% (MRR 0.380 → 0.389) and lifts `jvm` MRR 0.192 → 0.195, with `easy` unchanged and `hard` MRR −0.002 — returning every gated corpus to its v8.61.1 value rather than beating it (#851, PR #849)

### Recent Contributors (v8.61.1)
- **@manojmallick** — fix(ask): `cli.md` had described `ask --json` since before v8.54.2 as "a machine-readable object with `intent`, `coverage`, `cost`, `riskLevel`, and `rankedFiles`", and two of those five keys were fiction. `rankedFiles` was **never implemented** — no surface emits that name, the closest being `--query --json`, which calls its array `results` — and there is no `cost` key either, the figure shipping as `costBefore`/`costAfter`/`savingsPct` because a saving needs both sides of the comparison to mean anything. A consumer written against the documented contract got `undefined` twice, and it left `ask` as the one command whose ranked selection could not be read back from its own JSON: `selectedFiles` is a count, `contextPath` is a file to re-parse, so getting the files and their scores meant a second query against the index just ranked. `rankedFiles` now ships as `[{ rank, file, score, tokens }]` in rank order, minus `sigs` (already in the context file the same run wrote), with scores rounded exactly as `cutoffScore` is so the last row's score **is** the cutoff rather than a near-miss differing in the fourth decimal. The wider gap was that nothing pinned output keys at all: #661 guarded commands in `--help` and #817 asks for flags, but a documented-but-absent key could survive releases — and v8.61.0 had just added fourteen keys to this exact surface. The new guard reads the documented list **out of `cli.md`** rather than restating it, since a hand-kept copy would be a third place to drift, and covers `ask`, `--callers` and `judge`; a negative case proves it fails rather than passing quietly, and six of its eleven tests fail against the pre-fix binary. The other two contracts were checked and found exact (#845, #662, PR #846)

### Recent Contributors (v8.61.0)
- **@manojmallick** — feat(ask): three defects on **one surface** — `ask`, the command the product is used through — fixed together. `ask` emitted signatures only, so an agent that then needed a body opened the **whole file**: the exact cost the map exists to avoid, handed back one level down. `--with-source` slices the top symbols' lines from the `:start-end` anchors every extractor already emits and attaches the blast radius, breadth first (three per file, files in rank order) so one long member list cannot eat the budget; bodies are secret-scanned with the same redactor `get_lines` uses, an export list never takes a slot because it is already in the signature section verbatim, and a body that does not fit is skipped **whole** with the omission disclosed — half a function is not a cheaper answer. It is strictly opt-in and the default context is prefix-identical, asserted by a test. Separately, `judge` has warned since v8.54.2 when the context is older than the sources it describes while `ask` and the MCP read tools answered from the same ground in **silence**, so a stale answer was byte-indistinguishable from a fresh one; all three now share one definition of "stale" via `STALE_TAILS`, with only the consequence clause varying by surface and `judge`'s own line byte-identical to what #780 shipped. Finally, on a fresh `gin` clone `ask` printed `Coverage : 100%` and `Risk : NONE` over a selection holding a test, a README and a CI workflow — neither reading a lie alone (the coverage figure is fed every file the scan found, so it reports how much of `srcDirs` is **readable**; the risk figure counts changed files, zero on a clean checkout) but together, under the answer, they read as "this is trustworthy". Each figure now names what it counted, `Risk` reads `not assessed` when the probe could not run, a new `Selection` line names what neither figure ever asked, and `--json` carries every basis while keeping every pre-existing key (#835, #814, #815, #806, PR #836)

### Recent Contributors (v8.60.0)
- **@manojmallick** — fix(scope): two commands reported a narrower scope than they claimed, and neither said so. `--diff <ref>` ran `git diff <ref>..HEAD` — ref-vs-HEAD, which **excludes the working tree** — while the flag is documented as "changes since `<ref>`", so a developer with local edits got a diff that omitted exactly the files they were editing; on a fixture with one committed and one uncommitted change it reported one file. The same wrong range existed **twice**, in the CLI and in the `get_diff_context` MCP tool, so the two surfaces could disagree about what "since `<ref>`" means — `src/util/git.js` `changedFiles()` now owns all three ranges and both call it, and the tool description no longer advertises `base..HEAD`. Separately `--callers` printed `zero method blast radius` for symbols that are demonstrably called: the graph walks `srcDirs` only, so the CLI entry point — the largest caller of every `src/` module — contributes no edges, and `requireSourceOrBundled('./src/…')` is a dynamic load the resolver cannot follow. It could not distinguish "no caller exists" from "no edge was found", which is precisely the claim a developer leans on before changing a signature. Every result now names the scope searched and counts what it could not follow, in the human output and in `--json`. Bare `--diff` and `--diff --staged` are byte-identical, asserted by a regression test that passes on both sides (#831, #667, #768, PR #832)

### Recent Contributors (v8.59.0)
- **@manojmallick** — fix(dashboard): two defects in the same command. `--dashboard` wrote into `benchmarks/reports/`, a directory SigMap does not own — in a consumer repo it either does not exist, so SigMap created it, or it means something else entirely, and either way the file landed outside the `.context/` line `--init` gitignores; it now writes `.context/dashboard.html`, with `--out <path>` for an explicit destination. Separately the coverage panel graded against a hardcoded 21-entry `LANGUAGE_KEYS` while the project ships 36 languages, so a repo written in Elixir, Lua, R or Terraform read as uncovered. The denominator was only half of it: `detectLanguage` in the same file was a **second** extension map covering the same 21, so the numerator could never reach a widened denominator — raising `supported` 21 → 36 alone would have moved this repo from 2/21 to 2/36, making the published figure worse rather than better. Both sides now come from `src/extractors/dispatch.js`, whose new exported `LANGUAGES` reproduces `deriveLanguages()` byte-identically — the list `version.json` publishes and `check-doc-counts` gates. A third copy fell out with it: the chart's 21 positional label abbreviations, replaced by the languages actually present. Five of the 11 tests are structural, tying the denominator to both `dispatch.LANGUAGES` and `version.json.languages` (#828, #782, #663, PR #829)

### Recent Contributors (v8.58.0)
- **@manojmallick** — fix(index): `validate`, `doctor` and `status` each held a private definition of what the signature index contains and when it was last built, so on a **healthy** index all three contradicted each other — 266 stale entries, 447 files indexed and up to date, and never indexed at all. `generate` writes the index over an **augmented** population: the `srcDirs` walk widened by the declared package entrypoints, every test root and every CI definition, all three deliberate because they are how `sigmap ask` reaches code that lives outside `srcDirs` by construction. `validate` measured it against the **un-widened** list, so every widened entry read as stale — the 266 decomposed exactly into 256 under `test/` and 10 under `.github/`, none of them stale, and the advised re-run could not change the number. Two real bugs hid behind that false alarm and both are fixed: the sig-cache was written back whole and never pruned, so a genuinely **deleted** file did survive the full run `validate` prescribed, and `status` read only the usage log — which exists only under `--track` — so with tracking off, the default, it reported `never` about the index `doctor` was calling up to date. `src/analysis/index-state.js` now owns both definitions, exporting the collector roots `generate` itself imports so the collector and the classifier cannot drift. Index size does not move: this is a population widening, not a prune. Four of the 14 new tests are structural, pinning the single definition rather than a number (#825, #770, #664, PR #826)

### Recent Contributors (v8.57.0)
- **@manojmallick** — fix(create): two defects in the same four-stage `create` pipeline, which together meant the grounded-creation loop could neither fail honestly nor succeed at the thing it exists for. `create` exited **0** having run none of its four guard stages, because `ok` was `failed === 0` — vacuously true over an empty set — so a CI step that shelled out to it read success from a run that verified nothing; it now exits `2`, the "nothing to do" code matching `judge`'s inconclusive verdict rather than overloading `1`, which still means a stage ran and failed, and prints the input each stage needed so the exit is actionable. Separately, stage 2 flagged every symbol the plan intended to **create** as unknown, so `create "add a helper to format dates"` → plan names `formatDate` → stage 2 errored on code that by construction does not exist yet, leaving the pipeline's primary use case unreachable pre-implementation. A plan has two kinds of name in it, and checking them identically is the bug: a `Creates:` section marks introductions, verified in **reverse** — they must not exist — which unblocks the happy path and adds a redefinition guard that did not previously exist. Three ways in, one semantic: the plan's own section, `--creates` for plans carrying none, and inside `create` the scaffold stage's proposed filenames handed to stage 2 automatically, so stage 2 stops rejecting the file stage 1 just designed. With neither section nor flag, every name is a reference and standalone `verify-plan` is as strict as before — asserted by a test running the same plan both ways (#767, #666, PR #823)

### Recent Contributors (v8.56.0)
- **@manojmallick** — fix(discovery): two defects of the same class — SigMap's model of the project's shape was wrong, and nothing said so. The repo root was never a candidate source root, because candidate enumeration only ever walked directories; on a flat layout (the normal shape of a Go module) `.` could not be selected however much source sat there, so a fresh `gin` clone indexed `testdata` and left `gin.go`, `routergroup.go`, `context.go` and `tree.go` invisible. Two structural signals now qualify the root — a `go.mod` with root-level `.go` files, which is the toolchain's own model of a module, and a generic 20%-of-tree share — selecting exactly the four Go modules across 43 cached benchmark repos and changing nothing else. The miss is also disclosed now: a coverage figure computed over `srcDirs` cannot see a file the detector never selected, so `validate` and `doctor` report implementation files outside `srcDirs`, graded on share rather than raw count so a correct configuration does not warn. Separately, three monorepo detectors disagreed about the same repo — the marker-based pair said *no* while `--monorepo` processed two packages — and one detector now answers it and names whether the evidence is a declared workspace or the layout (#805, #781, PR #821)

### Recent Contributors (v8.55.0)
- **@manojmallick** — fix(ranker): three retrieval defects shared one cause — the ranker kept its own, strictly weaker copy of the file-category predicates the token-budget drop order already had right. It matched only `foo.test.js` and a `test/` segment, so `routes_test.go`, `test_foo.py`, `foo_test.rs` and `FooTest.java` were never penalised, a root `README.md` matched no docs directory, and CI files had no category — putting two test files and a README above `routergroup.go` on the gin routing question. `src/util/file-class.js` is now the single source of truth for both subsystems. Zero-score rows are no longer numbered as results, path matches are scaled by the token's IDF so a repo-name token stops lifting files on path alone, and `symbolMatch` now outweighs `pathMatch` so defining a thing beats mentioning it. New `ask --explain` / `--query --explain` renders per-token corpus coverage, every contributing signal per file with the reason a file was demoted, and the near misses below the cutoff — which is how the fourth bug was found: the stemmer over-stripped `users` to `us`, tripped its own minimum-length guard and reverted to the raw input, so `users` and `user` never unified and `ask "where do users log in"` matched nothing (#807, #808, #813, PR #819)

### Recent Contributors (v8.54.2)
- **@manojmallick** — fix(input): three commands took input from the user and silently discarded it. `ask --top <n>` was documented in `--help` and parsed by two other commands while `ask` hardcoded 5, so `--top 2` and `--top 20` differed only by a timestamp. A pinned `maxTokens` was replaced by auto-scaling with the explanation printed only under `--report` — and that notice was wrong the other way too, announcing SigMap's own 6000 default as "your config" when nothing was pinned, because `loadConfig` tracked no provenance. And `sigmap note` wrote to a store nothing in the retrieval path ever read, so a note naming a file could not influence a query about that file. Notes now boost what they name and render into the emitted context, relevance-gated and inert when absent (#801, #775, #783, #776, PR #802)

### Recent Contributors (v8.54.1)
- **@manojmallick** — fix(guard): the two guard commands were wrong in opposite directions. `redact` let five of seven credential shapes through — the cause was one character, `sk_live_` (underscore) covered while `sk-` (hyphen, OpenAI/Anthropic) was not — and `verify` reported `structuredClone()` as fabricated at high confidence, then suggested `structuralFixture()` from a test file as the replacement. Globals became grouped data, the suggestion pool lost its test/fixture/declarative sources and gained a similarity floor, and `explain` stopped reporting a missing file as `EXCLUDED — no extractable signatures` at exit 0. `explain` also gained the test file whose absence let that ship (#798, #771, #777, #772, #785, PR #799)

### Recent Contributors (v8.54.0)
- **@manojmallick** — feat(judge): `judge` was the last grounding surface whose verdict rested on raw English word-overlap. It now shares the ranker's tokenizer, so `buildEvidencePack` and `build evidence pack` no longer score 0.750 vs 0.333, and ordinary prose can neither inflate nor dilute a grounded answer — the reported case goes 0.212/fail to 0.643/pass with every claim still grounded. Hedging phrases became warnings instead of a verdict, "nothing to judge" got its own `inconclusive` verdict and exit code instead of being filed as a genuine failure, and `judge` learned to read stdin, default its own `--context`, warn on stale context, and print the per-claim table it previously hid in `--json` (#795, #779, #765, #766, #780, PR #796)

### Recent Contributors (v8.53.0)
- **@manojmallick** — feat(usage): four commands published a token-reduction figure and no two were comparable, because `tracking` defaults to false so the store `--health`, `history` and the dashboard read is never written, while `recordUsage` writes a different one unconditionally. One read path now normalises both, and every figure names its population — 524 generate runs is not 2,047 operations is not a session window (#773, PR #793)

### Recent Contributors (v8.52.2)
- **@manojmallick** — fix(ci): v8.52.1 published to npm but shipped no binaries — the binary smoke test asserted `bench --submit` exits 0 in a directory with no benchmark history, which #764 deliberately changed to exit 1. It was the fourth place depending on that contract and the only one PR CI cannot see, because `release-binaries.yml` triggers on tag push rather than on pull requests (PR #791)

### Recent Contributors (v8.52.1)
- **@manojmallick** — fix(claims): the only two commands whose output exists to be republished both printed numbers measured nowhere — `share` appended a literal "6× better results" against a published 2.12× and emitted hardcoded 97/88 as the user's own figures on an unbenchmarked repo, and `bench --submit` rendered a missing hit@5 as "0%" in a block meant for a public Discussion. Every number is now traceable or explicitly absent (#763, #764, PR #789)

### Recent Contributors (v8.52.0)
- **@manojmallick** — feat(coverage): four commands printed a coverage percentage for one repo and no two agreed, because each measured a different population through the same primitive and none said which. Three named populations — in-context, indexed, readable — now carry every figure with its numerator and denominator. `doctor` was a real defect rather than a labelling gap: it fed the retrieval index to `coverageScore` and printed "of source files in context", claiming 100% while the run that built that context reported 54% (#762, PR #787)

### Recent Contributors (v8.51.10)
- **@manojmallick** — fix(compare): the command whose job is "SigMap vs a baseline" scored against random selection and reported a 4.9x lift while the project publishes 2.12x over a grep agent — and printed a token baseline derived from an assumed 4,000 tokens per file, never measured. Both now come from the published sources, and a test pins the pair to `latest.json` so command and project cannot drift apart (#760, PR #761)
- **@manojmallick** — chore: closed the v8.48 CLI audit backlog (#656, #657, #658, #660, #661) by re-verifying each individually rather than bulk-closing, with the evidence recorded on every issue

### Recent Contributors (v8.51.9)
- **@manojmallick** — fix(compare): `sigmap compare` failed for every user and made them wait ~90s first — the `--compare` payload was emitted after the terminal table, so the consumer's strict `JSON.parse` of the whole stdout died on the leading box rule. Both halves were correct; only their order was wrong. Found by smoke-testing the entire CLI surface, 93 of 97 commands green, this the only genuine defect (#757, PR #758)

### Recent Contributors (v8.51.8)
- **@manojmallick** — fix(context): two of four strategies never told the agent SigMap exists — per-module hand-built its overview without the commands block, and hot-cold dropped it whenever nothing had changed recently, which is the worst moment to lose it. The always-on file is the only one an IDE injects, so agents in those repos never learned the CLI was there. The block is also directive now rather than a passive table, and names `lines`, `--impact`/`--callers`, `verify` and `explain` (#754, PR #755)
- **@manojmallick** — fix(budget): `maxTokens` was not honoured as a total — the fixed preamble was never budgeted, so a hardcoded reserve describing a "~150-token" block that had grown to 224 pushed a 500-token run to 554. The reserve is now measured from the block itself, with a guard that compares it against the preamble actually emitted; both breaches were invisible locally and caught only by CI (PR #755)

### Recent Contributors (v8.51.7)
- **@manojmallick** — fix(deps): manifests were discovered at the repo root only, so a multi-module Maven build — the normal shape for Java — reported every declared dependency as invisible; plus three pom.xml parsing defects, where `<parent>` shadowed the project's own identity in every Spring Boot POM, `<dependencyManagement>` constraints were counted as real dependencies and leaked into `sigmap sbom`, and Maven scope collapsed so a `provided` compile-time dependency looked shipped (#747, PR #748)
- **@manojmallick** — fix(deps): only npm projects described the packages they use — the installed-versions section can only resolve `node_modules` and `site-packages`, so a new `## dependencies (declared — <ecosystems>)` section carries manifest-declared pins for every ecosystem; the import map also dropped all bare specifiers (showing internal wiring but never the libraries), had no JVM mapping at all, and never dispatched `extractLuaDeps`, dead since it was written (PR #749)
- **@manojmallick** — fix(extractors): nested types were under-reported or misattributed in Java, Swift and C# — three different root causes, with Swift attributing a nested type's methods to the enclosing type while never reporting the type itself. akka gained 42% more signatures, and the committed C# expectation had recorded an interface with no members while the fixture declares two: the fifth committed expectation found this cycle asserting a bug was correct (#741, PR #750)
- **@manojmallick** — ci: prepared releases are now tagged automatically on merge to `main`, after v8.51.5 and v8.51.6 both sat untagged with npm behind what `main` claimed; and CI no longer skips stacked pull requests, which previously matched no workflow and so could never satisfy their required checks (#751, PR #752)

### Recent Contributors (v8.51.6)
- **@manojmallick** — fix(extractors): nine extractors truncated, corrupted or dropped declarations at the first `)`; Swift rendered a structurally malformed signature, C++ dropped declarations outright (becoming `fake-symbol` false positives in `verify`), and Kotlin invented a parameter that did not exist. All now resolve parameters with the shared balanced scanner, and the adversarial defect ledger is empty for all twelve corpus languages (#695, #696, PRs #739, #740, #742)
- **@manojmallick** — fix(kotlin,scala): a body-less `data class`/`case class` swallowed the next type's body, reporting it with the wrong members while the real type vanished — hiding more than half the types on akka, okhttp and kotlinx-coroutines, and live on both committed fixtures (#738, PRs #739, #740)
- **@manojmallick** — fix(budget): the token budget spent itself strictly best-first across a repo, so one module could take all of it — on akka `akka-stream` kept all 128 surviving slots while `akka-actor` and `akka-cluster` got zero, rendering two of three configured source dirs invisible. A bounded per-module floor means a module can be thinned but never erased, which returned hit@5 to 78.6% while keeping the extractor work (#743, PR #745)

### Recent Contributors (v8.51.5)
- **[@AJambla](https://github.com/AJambla)** — fix(gain): `gain --model <typo>` mapped any unknown key to `claude-sonnet` and printed the dollar figures with no notice, so a typo read as a valid quote; the substitution is now disclosed on stderr and `gain --models` lists the known keys and rates, with exit code and dashboard output unchanged (#665, PR #734)
- **@manojmallick** — test(extractors): adversarial fixture corpus + defect ledger — `--diagnose-extractors` reported 36/36 green while ten languages corrupt, truncate or drop declarations, and the committed Ruby expectation had ratified a duplicated signature; the ledger now fails in both directions, so a fix forces the entry out (#702, #735, PR #736)
- **@manojmallick** — docs: every published language/extractor/MCP-tool count is classified and gated against `version.json`, closing a page that said 31 in its SEO meta and 36 in its body; the README's universal line-anchor claim is scoped to the tiers that actually anchor (#697, #698, PR #733)

### Recent Contributors (v8.51.4)
- **@manojmallick** — fix(benchmarks): the quality benchmark counted signatures with a keyword-prefix allowlist, so every language whose signature starts with the identifier read as zero — ggplot2 reported 1 grounded symbol against 964 real ones and published "0% grounding" for R. Counting is now structural (fenced blocks), the impossible 114% is clamped and flagged as a failed estimate rather than printed, and a zero-with-content row fails the suite instead of reaching the public page (#694, PR #731)

### Recent Contributors (v8.51.3)
- **@manojmallick** — fix(benchmarks): the suites that only *read* the shared benchmark corpus were rewriting it — one quality-suite run changed 42 of 86 tracked artifacts, so the published hit@5 depended on which suite ran last. #522 had restored the config but not the generated context, and #480 restored the markdown adapters but not `.context/sig-index.json`, the index the ranker actually reads. One shared snapshot/restore primitive now owns the whole artifact set, and the determinism gate — which existed and worked but nothing ran — is wired into CI (#706, PR #729)

### Recent Contributors (v8.51.2)
- **[@tunglambk](https://github.com/tunglambk)** (Tung Lam) — docs(nav): `methodology.md` shipped and built but nothing linked to it, so the page explaining how the benchmarks are produced was reachable only by typing the URL; linked from the sidebar and the five benchmark pages, plus a coverage guard that derives pages-on-disk and sidebar-links independently so the next orphaned page fails CI (#700, PR #724)
- **[@tunglambk](https://github.com/tunglambk)** (Tung Lam) — docs(config): the config reference documented three keys that exist nowhere in the source and omitted keys `loadConfig` actually reads; every key now derives from `DEFAULTS` and a drift gate fails in both directions (#708, PR #725)
- **[@rudi193-cmd](https://github.com/rudi193-cmd)** — fix(python): `python_ast.py` was tested and documented as Tier 1 but nothing in the shipped pipeline ever passed it a file path, so every Python file in production silently used the regex tier; paths are now threaded through `extractFile` and the script resolves from both dev and packaged layouts (#693, PR #726)

### Recent Contributors (v8.51.1)
- **@manojmallick** — fix(extractors): mixin-composed classes (`extends Mixin(LitElement)`) and indented classes were dropped entirely — 111 of 326 classes on ing-bank/lion — because the class regex matched the heritage clause inline and was anchored to column 0; both extractors now walk to the body brace. Also closed a TS/JS asymmetry that silently shed every `get`/`set` accessor from TypeScript classes
- **@manojmallick** — test(discovery): source-root coverage gate, so detection returning almost nothing fails loudly instead of passing every existing check

### Recent Contributors (v8.51.0)
- **@manojmallick** — fix(discovery): multi-module JVM builds indexed almost nothing (okhttp 4 files of 596, akka 29 of 2,651) because module source lives four levels deep and the candidate scan looked two; module source sets are now enumerated structurally, and Kotlin Multiplatform sets (`jvmMain`, `commonMain`, `androidMain`) are discovered rather than assumed to be `main` (PR #721)

### Recent Contributors (v8.50.1)
- **@manojmallick** — fix(extractors): the v8.50.0 CI/pipeline extractor was wired into `langFor` but not into file discovery, so `.github/workflows/` — a root dotdir never in `srcDirs` — was never walked and the feature did nothing in real use; `collectPipelineEntries` now indexes CI definitions the same way test files are indexed (PR #717 follow-up)

### Recent Contributors (v8.50.0)
- **@manojmallick** — feat(extractors): semantic CI/pipeline extractor — a GitHub Actions workflow reduced to `keys: [name, on, jobs]` plus bare job ids with no triggers, steps, secrets or line anchors; now parsed structurally across nine CI formats with real `:start-end` anchors, routed by path ahead of the extension map (#3, PR #717)
- **@manojmallick** — feat(deps): dependency inventory across nine ecosystems — `pom.xml (maven) | present` replaced with real coordinates, Maven `${property}` placeholders resolved, and a locked lockfile version preferred over a declared range (#2a, PR #717)
- **@manojmallick** — feat(strategy): opt-in `strategy: "index"` — the always-on context file becomes a ~377-token map and every signature moves to `.context/sig-index.json`, cutting this repo's always-on cost from ~13,892 tokens and unsuppressing `sigmap ask` (#1a, PR #717)
- **@manojmallick** — feat(deps): deterministic CycloneDX 1.5 SBOM export and `sigmap deps`, deliberately stopping short of a CVE feed so byte-reproducibility holds and osv-scanner/Dependabot own the scanning (#2c', PR #717)

### Recent Contributors (v8.49.2)
- **@manojmallick** — fix(cli): an unrecognized subcommand fell through the dispatch chain onto the default generate path and silently rewrote `AGENTS.md`/`CLAUDE.md`/copilot/gemini context files with exit 0; a `KNOWN_COMMANDS` guard now rejects it before any dispatch, with a levenshtein-2 suggestion (#655, PR #710)
- **@manojmallick** — fix(cli): `--report --json` documented "exits 1 if over budget" but the dispatch tail's `process.exit(0)` clobbered `process.exitCode`, so every CI job trusting that contract was silently green; the gate now covers text and JSON alike via `exitWithCode()` (#656, PR #710)
- **@manojmallick** — fix(learn): weight decay multiplied toward 0 instead of the documented neutral 1.0, so penalties deepened forever and boosts crossed into penalty territory; decay now converges on `BASELINE` from both directions and prunes near-neutral entries (#657, PR #710)
- **@manojmallick** — fix(graph): lowercased graph keys made `--impact` and `plan` render paths that climbed out of cwd on every macOS checkout; graphs now carry `realPaths` and every display surface renders through one `displayPath()` helper (#658, PR #710)
- **@manojmallick** — fix(cli): `compare` spawned the install-anchored 21-repo benchmark unconditionally and crashed outside the source checkout after ~30–60s; it now probes for the corpus and falls back to local benchmark history, with `--run` to demand the live comparison (#659, PR #711)
- **@manojmallick** — fix(cli): `validate` reported 218% coverage by dividing two different populations; coverage is now an intersection bounded at 100%, with `notIndexed` and `staleEntries` surfaced separately (#660, PR #711)
- **@manojmallick** — fix(docs): twelve dispatched commands were missing from `--help` and four `cli.md` claims had drifted; added all twelve plus a drift gate that derives the vocabulary from the dispatch chain itself, which immediately caught `explain`/`run`/`sync` missing from `cli.md` (#661, PR #711)

### Recent Contributors (v8.49.1)
- **[@tunglambk](https://github.com/tunglambk)** (Tung Lam) — fix(security): `sigmap redact` now masks unquoted `.env`/YAML secret values (`password=…`, `api_key: …`), not just quoted ones — first external contribution (#668, PR #671)
- **@manojmallick** — fix(security): regression fix for v8.49.0 — the widened Generic Secret pattern is `textOnly` and skipped by the signature scanner, so type annotations (`password: PasswordHasher`) are no longer redacted out of generated context; `sigmap redact` keeps the full fix above (#680, PR #681)

### Recent Contributors (v8.49.0)
- **@manojmallick** — feat(judge): J4 confidence + explainability — per-claim grounding routes (`context`/`repo`/ungrounded) with EP-style coverage, and a deterministic auditable `confidence: { level, basis }` on every verdict; human output gains Confidence + Claims lines, JSON additions fully additive (#653, PR #654)

### Recent Contributors (v8.48.0)
- **@manojmallick** — feat(retrieval): B2 repo-mined query expansion — per-repo co-occurrence synonyms with precision filters and an mtime-keyed cache, opt-in via `retrieval.minedExpansions`; measure gate extended to all 23 corpora (299 tasks), verdict recorded: cross-repo positive, hard split negative, default off (#649, PR #650 + #651)

### Recent Contributors (v8.47.0)
- **@manojmallick** — feat(java): G4 increment 3 — Java extractor migrated to the balanced-scanner core (string-safe comments, masked brace counting, annotation-arg params, nested generic bounds) with the modern-Java surface: generic type names, records, sealed types, implicit-public interface methods; fixture parity byte-exact, retrieval gate PASS (#646, PR #647)

### Recent Contributors (v8.46.0)
- **@manojmallick** — feat(go): G4 increment 2 — Go extractor migrated to the balanced-scanner core (nested func params, generics, generic receivers, string-safe comments; fixture parity byte-exact) and Go joins arity-checked verification (`.go` in EXACT_PARAM_EXTS, type-variadic parsing, go blocks in the guard filter); retrieval gate PASS (#643, PR #644)

### Recent Contributors (v8.45.0)
- **@manojmallick** — feat(judge): the judge-convergence tranche — J1 structural claim grounding via the verify engine (`checks` summary field, repo + installed-lib symbols ground at the judge surface, cwd-less behavior byte-identical) and J2 configurable learning thresholds with mixture-corpus-derived, drift-guarded defaults (#638, PR #639; #640, PR #641)

### Recent Contributors (v8.44.0)
- **@manojmallick** — feat(evidence): knowledge map increment 4 — evidence packs re-based as views over the store: `relatedTestsView` over tests edges, byte-identical `buildEvidencePack` (contextHash parity pinned), `buildPrEvidence` blast + related tests from the cached store without per-call index/graph rebuilds; plus the case-sensitive-fs fix keeping graph-only file nodes in context-less stores (#635, PR #636)

### Recent Contributors (v8.43.0)
- **@manojmallick** — feat(map): knowledge map increment 3 — get_impact and get_architecture_overview re-based as views over the cached store with BFS parity pinned, tests/routes enriched from typed edges, honest route counts, tokens on file nodes, SCHEMA_VERSION 3 (#632, PR #633)

### Recent Contributors (v8.42.0)
- **@manojmallick** — feat(map): knowledge map increment 2 — env-var/migration/script nodes with per-file reads-env edges from structured producer collectors, the `{ env }` query on query_knowledge_map, SCHEMA_VERSION 2, and the NUL-delimiter escape fix that makes the store source git-diffable text (#629, PR #630)

### Recent Contributors (v8.41.0)
- **@manojmallick** — feat(map): unified knowledge map, increment 1 of #543 — typed nodes/edges over the existing signature, graph, library, and route sources with canonical NUL-delimited serialization and an mtime-keyed cache, plus the `query_knowledge_map` MCP tool (22nd) answering upgrade-impact / neighbors / summary (#626, PR #627)

### Recent Contributors (v8.40.0)
- **@manojmallick** — feat(extractors): Elixir Tier 3 with resolving alias/import graph edges (#538, PR #623) and Astro SFC via TS-extractor delegation (#539, PR #624), completing the #541 ranked build list at 35 languages; fix: the drifted CLI resolution map deleted — Lua and GDScript had been silently falling to the generic fallback in the generate pipeline

### Recent Contributors (v8.39.0)
- **@manojmallick** — feat(extractors): web-component surface — Lit tags + reactive fields, Angular selectors + inputs/outputs, vanilla customElements.define, with byte-identity for non-component code verified across 1,291 real files (#537, PR #621)

### Recent Contributors (v8.38.0)
- **@manojmallick** — feat(scip): read-only SCIP import behind exactness.scip — zero-dep protobuf reader, compiler-typed signatures from CI-produced index.scip, per-file never-lose-vs-regex guard; +590% effective signatures on zod, completing the #542 host-toolchain ladder (#618, PR #619)

### Recent Contributors (v8.37.1)
- **@manojmallick** — perf(extractors): linear buildReturnHints — full generate 15s → 0.97s, CI suite wall-time halved, and 13 silently mis-bound @returns hints corrected along the way (#615, PR #616)

### Recent Contributors (v8.37.0)
- **@manojmallick** — feat(lsp): zero-dep synchronous LSP client — documentSymbol via clangd/gopls/rust-analyzer behind exactness.lsp, per-file quality guard so the tier never loses surface to regex, content+binary-keyed cache, acceptance-gated toolchain labels; libuv +37% / spdlog +15% effective signatures with clangd (#612, PR #613)

### Recent Contributors (v8.36.0)
- **@manojmallick** — feat(extractors): T2 exactness — .ts parsed with the target repo's own typescript behind exactness.typescript, silent byte-identical regex fallback, toolchain-labeled header; +54% signatures on zod with zero parse failures, typescript@7's API-less shape rejected by design (#609, PR #610)

### Recent Contributors (v8.35.0)
- **@manojmallick** — fix(retrieval): graph-boost seeds snapshotted so rank() no longer depends on index insertion order or git history depth; hard 72.2% → 75.6% as cascade noise stopped crediting near-hub files (#596, PR #604); fix(budget): the drop order now recognises JVM test conventions and protects entry points — spring-petclinic had kept all 17 test files while dropping the application entry point and every owner template (#592, PR #605); feat(extractors): member/per-file/body-scan ceilings raised to Java parity, un-hiding 43–71% of member surface on Swift/PHP/Kotlin/Scala/C# repos with hard bit-stable at 75.6% (#576, PR #606); fix(mcp): honest protocol-version negotiation plus session-less server/discover — both @hasmcp/mcp-spec-test verdicts now conformant on what could be checked (#544, #545, PR #607)

### Recent Contributors (v8.34.0)
- **@zerone0x** — feat(extractors): Lua extractor (Tier 3) — functions, module-table methods, `require` hints and LDoc doc comments, shipped with its own fixture and expected output (#540, PR #550)
- **@manojmallick** — feat(graph): call-graph definitions for Kotlin and Scala, where the graph had been silently empty and blast radius read zero (#586, PR #602); fix(context): prune `context-*.md` splits left by a previous strategy, which were being merged into the retrieval index and steering every query (#555, PR #601)

### Recent Contributors (v8.33.0)
- **@manojmallick** — feat(context): the artifact now states what the token budget omitted, with the counts, the reason, and a pointer to `sigmap ask` — the drop warning had only ever gone to stderr (#587, PR #599); test(extractors): a fixture for every language plus a guard that fails when one is missing, which immediately found a ninth the issue had not listed (`typescript_react`) and a stale expected file causing a silent `--diagnose-extractors` SKIP (#588, PR #595); fix(routes): NestJS paths compose the `@Controller` prefix, attributed per controller (#585, PR #598); refactor(extractors): one source of truth for extractor resolution — two of three copies had drifted, and the third was missing `.gd` so gdscript was never diagnosed (#591, PR #597)

### Recent Contributors (v8.32.1)
- **@manojmallick** — fix(extractors): made the v8.32.0 disclosure claim true — removed the unreachable `vue.js` (`.vue` dispatches to `vue_sfc`), added disclosure to `.tsx`/`.properties`/`.toml`/`.md`, and cleared the eight inner caps that defeated `r.js`'s own marker (#582, #583, #584, PR #589); fix(config): JVM package layouts were mostly invisible at `maxDepth: 6` — 6 of 47 Java files on spring-petclinic — so the walk now deepens to 12 for JVM layouts only, matching the graph walk from #561 (#590, PR #593); docs: retracted the overstated v8.32.0 claim in the changelog, roadmap and GitHub release

### Recent Contributors (v8.32.0)
- **@manojmallick** — feat(bench): a gated JVM retrieval corpus, 61 leak-checked tasks mined from spring-petclinic and akka, scoring against other repos so it sits outside the feedback loop that moves the `hard` split (#575, PR #577); fix(bench): the gate reused a gitignored index, so staleness could read as a regression — every index it scores is now regenerated, JVM repos included (PR #579); fix(bench): the `hard` corpus held to its 70% floor rather than the previous run, after CI proved a one-file no-op change failed the gate (PR #579); fix(extractors): 20 extractors now disclose what their member and per-file ceilings dropped instead of truncating silently, ceilings unchanged (#576, PR #578); test(docs): a markdown guard so an unbalanced fence or stray Vue interpolation cannot break the Pages build after a tag is already pushed (#573, PR #574)

### Recent Contributors (v8.31.0)
- **@manojmallick** — fix(graph): dependency graph was empty on Maven/Gradle repos — `srcDirs` hard-coded and never read from config, plus an 8-directory walk cap (#560, PR #561); fix(graph): Java call graph discarded every `receiver.method(` call, 58% of call sites in a Spring module — receiver types now resolved from declarations, interface declarations indexed so calls have a target (#562, PR #563); feat(graph): Spring interface calls linked to their implementation, ambiguity left unresolved rather than guessed (#564, PR #565); test(graph): a JVM call-graph gate verified to fail on a simulated revert (#566, PR #567); feat(cli): `sigmap lines` — the CLI twin of `get_lines` for MCP-less environments (PR #568); chore(bench): retrieval baseline re-recorded after establishing the movement was index regeneration under a token budget, not a ranking change (PR #569)

### Recent Contributors (v8.30.0)
- **@manojmallick** — feat(skills): `sigmap-task`, an invokable prompt skill driving the full grounding loop from the CLI for MCP-less environments — installs as `/sigmap-task` for Copilot (#553, PR #554); fix(extractors): lifted three hard-coded Java caps hiding 85% of the API surface, with disclosure markers matching the JS/TS path (#551, PR #552); fix(retrieval): generated data holders demoted so they stop outranking logic, entities still retrievable by symbol (#558, PR #552); fix(mcp): `mcp install vscode` now writes VS Code's `servers` key instead of a config it silently ignores, migrating older configs (#556, PR #557)

### Recent Contributors (v8.29.0)
- **@manojmallick** — feat(retrieval): retrieval index decoupled from the prompt token budget — complete `.context/sig-index.json` written before `applyTokenBudget`; module-doc prose and test files indexed but never prompted; one shared graph key convention (`path-key.js`) after builder/call-graph diverged on case; discarded scoring signal wired in and dead intent profiles removed; penalties no longer fire on the category the query asked for; multi-label intent detection; eval runner pointed at production `rank`/`buildSigIndex`; leak-free + git-mined corpora with a CI gate (#546, PR #547)

### Recent Contributors (v8.28.1)
- **@ruurdboeke** — reported and precisely diagnosed the Python absolute-import resolution gap (silent zero-importer results in `get_impact` on `src/` layouts) with a minimal repro and root-cause walkthrough (#532)
- **@manojmallick** — fix(graph): ancestor-walk resolution for Python absolute imports (#532, PR #533); fix(retrieval): per-module context splits merged into the sig index — `ask`/`query_context` work under `strategy: per-module` (#534, PR #535)

### Recent Contributors (v8.28.0)
- **@manojmallick** — feat(verify): arity-checked verification (D1) — `arity-mismatch` detector over exact JS/TS/Python params; conservative gates (ambiguity, variadics, dotted calls); verify_suggestion + verify-ai-output inherit (#529, PR #530)

### Recent Contributors (v8.27.0)
- **@manojmallick** — feat(extractors): shared balanced scanner (`scan.js`) — JS/TS param capture depth-matched, string-aware comment strip, TS depth/quote-aware type stripping; byte-identical-or-better gated; nested-paren gap fixed for JS/TS (#526, PR #527)

### Recent Contributors (v8.26.2)
- **@manojmallick** — fix(benchmarks): cross-suite determinism — shared `config-overrides.json`, mirrored apply/restore in the quality suite, self-repo labeling, `validate:benchmark-determinism` gate (#522, PR #524)

### Recent Contributors (v8.26.1)
- **@manojmallick** — docs(trust): `KNOWN_LIMITATIONS.md` — three-tier extractor honesty table, truncation caps, verify implication; README tier label; drift-locked guard test (#520, PR #521)

### Recent Contributors (v8.26.0)
- **@manojmallick** — feat(skills): `sigmap skills list|install` — usage-maximizer + config-optimizer playbooks emitted in 5 clients' native skill/rules formats (Claude/Cursor/Windsurf/Copilot/AGENTS.md above-marker block); presence-gated, idempotent (#517, PR #518)

### Recent Contributors (v8.25.0)
- **@manojmallick** — feat(config): `sigmap tune` — deterministic config optimizer over the existing discovery stack (srcDirs pin · monorepo · adapters · exclude · autoMaxTokens), read-only by default, `--apply` merges preserving user keys, idempotent (#514, PR #515)

### Recent Contributors (v8.24.0)
- **@manojmallick** — feat(security): `sigmap redact` — standalone substring-level secret masking over files/stdin (10-pattern bank, pipe-clean stdout, `--json`); every-pattern test sweep (#511, PR #512)

### Recent Contributors (v8.23.0)
- **@manojmallick** — feat(tracking,mcp): `sigmap budget` session spend ledger (estimated SigMap-emitted tokens, optional budget, context-age TTL) + `get_budget` MCP tool (21st); `SIGMAP_SESSION` identity; opt-in `sessionBudgetTokens`/`contextTtlDays` (#508, PR #509)

### Recent Contributors (v8.22.0)
- **@manojmallick** — feat(eval,benchmarks): hard-split corpus + deterministic leakage gate (`src/eval/corpus.js`, `scripts/validate-task-corpus.mjs`) + repo-size buckets in `benchmark:honest`; 15 leak-free hard tasks; measured the hard-split ceiling (33.3% vs grep 53.3%) (#505, PR #506)
- **@octo-patch** — feat(eval): MiniMax LLM-ablation provider — `MINIMAX_API_KEY`, OpenAI-compatible endpoint, default MiniMax-M3, pricing entry + tests (PR #504)

### Recent Contributors (v8.21.0)
- **@manojmallick** — feat(extractors): Go/Rust/Java doc-comment hints (godoc/rustdoc/Javadoc first sentence as `  # <hint>` after the anchor; directives skipped, attributes tolerated, members covered) (#501, PR #502)
- **@manojmallick** — feat(retrieval): import-graph centrality rank blend — zero-dep power iteration, opt-in `retrieval.centralityBlend`, A/B measure gate `benchmark:centrality-blend` (77.8% both arms → ships off) (#501, PR #502)

### Recent Contributors (v8.20.0)
- **@manojmallick** — feat(extractors): JS/TS doc-comment hints (`  # <hint>` after the anchor, Python-parity); measured −0.9pt on the lexical corpus, shipped default-on per the anchors precedent; vocab-mismatch fixture proves the semantic bridge (#498, PR #499)
- **@manojmallick** — feat(cli): `sigmap memory` — inspect/prune the cross-session `.context/` stores, `--json`, explicit `--clear`; no new storage (#498, PR #499)

### Recent Contributors (v8.19.0)
- **@manojmallick** — feat(benchmark): honest grep-agent baseline (`benchmark:honest`) — measured 2.02× lift vs single-shot grep; 6.4×-vs-random retired from all human surfaces; task success labeled a retrieval-tier proxy; claim-hygiene guard test (#495, PR #496)
- **@manojmallick** — docs: Learning Resources page (#493, PR #494)

### Recent Contributors (v8.18.0)
- **@manojmallick** — feat(extractors): line anchors for Kotlin/Swift/PHP/Scala/Dart — 9 brace languages now anchored (#486, PR #487)
- **@manojmallick** — feat(retrieval): route surface-enrichment, opt-in `retrieval.surfaceEnrichment`, measured +0 on the A/B so default stays off; new `benchmark:surface-enrichment` gate (#488, PR #489)
- **@manojmallick** — docs: "Your agent's live loop" framing in the MCP guide + README (#490, PR #491)

### Recent Contributors (v8.17.0)
- **@manojmallick** — feat(extractors): line anchors for Java, Go, Rust, and C# — newline-preserving comment strips + brace-matched `:start-end` ranges; Evidence Pack anchorCoverage 0→1.0 on those languages (#483, PR #484)

### Recent Contributors (v8.16.1)
- **@manojmallick** — fix(bench): hermetic grounding benchmark — snapshot/restore of repo context artifacts stops cross-suite pollution (A/B 32.2% → true 87.8%); 3 regression tests (#480, PR #481)

### Recent Contributors (v8.16.0)
- **@manojmallick** — feat(evidence): Evidence Pack schema v2 — published JSON Schema, multi-factor risk labels, measured test-discovery provenance (F1 0.98, guard-tested), generator identity (#477, PR #478)

### Recent Contributors (v8.15.0)
- **@manojmallick** — feat(retrieval): call-graph ranking boost — opt-in `retrieval.callGraphBoost`, measured +0 on the 90-task A/B so the default stays off; new `benchmark:callgraph-boost` gate script (#474, PR #475)

### Recent Contributors (v8.14.0)
- **@manojmallick** — feat(graph): call-graph support for Java, Go, and Rust (GR1) — per-language def extractors, lifetime-safe Rust masker, Go/Java same-package resolution scope; all call-graph consumers inherit the languages (#471, PR #472)

### Recent Contributors (v8.13.0)
- **@manojmallick** — feat(graph): method-level blast-radius scoring (GR2) — deterministic per-file score/tier from the call graph, wired into `review-pr` findings, the PR Evidence report, and the new `get_method_impact` MCP tool (19→20 tools) (#468, PR #469)

### Recent Contributors (v8.12.0)
- **@manojmallick** — feat(wiki): `sigmap wiki` — deterministic architecture narrative from signatures + dependency graph (no LLM, byte-stable, `--json`/`--out`), closing D9, the last unstarted in-boundary master-plan item (#465, PR #466)

### Recent Contributors (v8.11.0)
- **@manojmallick** — feat(format): terse signature encoder — opt-in `--terse` deterministic compaction of the signature block, measured −16.1% on this repo via the new `benchmark:terse` measure-first gate; line anchors preserved byte-exactly, ranker parse-back regression-tested (#462, PR #463)
- **@manojmallick** — docs(readme): reliable Star History link (PR #461); 'Verified on MseeP' badge (PR #460)

### Recent Contributors (v8.10.0)
- **@manojmallick** — feat(cli): honesty fixes across the CLI surface — claim-level grounding in `judge`, NL retrieval-confidence in `validate --query`, real `plan` impact (+ depth-cap bug fix), content-based secret scan in `review-pr`, unified `gain` pricing, auditable `--health` composite, tsconfig-alias import-graph resolution, single-word `conventions` fix, diff-driven `suggest-profile`, and visible extractor truncation (#457, PR #458)
- **@mseep-ai** — docs: add the MseeP.ai security assessment badge to the README (PR #456)

### Recent Contributors (v8.9.1)
- **@manojmallick** — ci(pages): retry the GitHub Pages deploy once on GitHub's transient "try again later", so releases stop going red on a backend timing flake (CI only; package unchanged) (#451)

### Recent Contributors (v8.9.0)
- **@manojmallick** — feat(daemon): detached watch daemon — `sigmap daemon start|stop|status` runs `--watch` as a managed background process (PID + log under `.context/`), zero-dependency and shell-free (D1) (#447, PR #448)

### Recent Contributors (v8.8.1)
- **@manojmallick** — fix: close the `gen-context` determinism residual — replaced the `Date.now()` recency boost with a deterministic monotonic counter, so output is byte-stable across all 43 benchmark repos and retrieval hit@5 reproduces at 87.8%; adds a byte-equality regression guard (#440, PR #444)
- **@manojmallick** — fix(meta): count the relocated Python test in its new `test/` location; docs/CI: serve OG banner + Search Console file, run Python tests in CI; chore: repo hygiene (drop orphaned GIFs, relocate stray test)

### Recent Contributors (v8.8.0)
- **@manojmallick** — feat(mcp): expose the squeeze engine — `squeeze_output` MCP tool (18 → 19 tools) for mid-session output compression + `sigmap squeeze --response <file|->` CLI flag (D6) (#437, PR #438)
- **@manojmallick** — fix: harden `gen-context` output determinism — filePath tie-break in the token-budget drop-order, sorted source walk, and tie-broken source-root detection so the generated context is byte-stable (#440, PR #441)

### Recent Contributors (v8.7.1)
- **@manojmallick** — docs(benchmark): multi-model cost savings — quality benchmark now reports GPT-4o + Claude Sonnet + Claude Haiku input-cost savings; corrected stale Claude pricing (Haiku $0.80→$1.00, Opus $15→$5) to verified 2026-07 rates (#433, PR #434)

### Recent Contributors (v8.7.0)
- **@manojmallick** — feat(graph): method/caller-level call-graph (D4 v1) — symbol-level edges (`buildCallGraph`) + method blast radius (`methodImpact`) for JS/TS + Python, with `--callers`/`--callees` CLI (#429, PR #430)

### Recent Contributors (v8.6.0)
- **@manojmallick** — feat(grounding): Phase 1 "bank the A" — public reproducible benchmark harness (`public-benchmarks/`), installed dependency version pins in the context header (D8), and `sigmap verify` promoted to the documented grounding flagship (#425, PR #426)

### Recent Contributors (v8.5.0)
- **@manojmallick** — feat(retrieval): deterministic query expansion — curated synonym/abbreviation bridge for the BM25 ranker (auth↔authentication, db↔database, …) at a discount weight; a vocabulary-mismatch recall aid, benchmark-neutral (no hit@5 regression) (#421, PR #422)

### Recent Contributors (v8.4.0)
- **@manojmallick** — feat(review): PR Evidence Report (v9.0 G3) — branded, deterministic Markdown review artifact (signatures + blast radius + related tests + risk labels + review-pr findings); `sigmap review-pr --markdown`, CI-gateable, no LLM (#417, PR #418)

### Recent Contributors (v8.3.0)
- **@manojmallick** — feat(verify): Python site-packages grounding — extend the local-library moat (G5/D5) to venv libraries; verify AI-suggested Python code against installed packages' `__init__.py`/`.pyi` exports + versions (D8), no Python runtime (#413, PR #414)

### Recent Contributors (v8.2.0)
- **@manojmallick** — feat(mcp): `verify_suggestion` tool (18th) — expose the local-library grounding moat to agents; verify an AI code suggestion against repo + installed-library symbols before writing, with pinned versions (D8) (#409, PR #410)

### Recent Contributors (v8.1.0)
- **@manojmallick** — feat(verify): local-library signature index (v9.0 G5/D5) — verify AI suggestions against the libraries actually installed in `node_modules` (direct-dep `.d.ts` exports + D8 version pinning), the private-API grounding moat; genuine library calls stop false-flagging as fake-symbol (#405, PR #406)

### Recent Contributors (v8.0.0)
- **@manojmallick** — feat(v8.5): repo-context coverage — env-schema / build-CI / config-manifest / DB-migration map analyzers (C1); measured cross-language test discovery + reproducible benchmark, F1 98.0% / hit@1 97.4% (C2); richer precedence-ordered risk labels — migration/payment/auth/public-api (C3) (#401, PR #402)
- **@manojmallick** — docs: correct the answer-correctness multiplier badge in the comparison chart (×5.2 → ×6.8) (PR #399)

### Recent Contributors (v7.30.0)
- **@manojmallick** — feat(positioning): reposition every public surface to "the deterministic, verifiable grounding layer for AI code work" + agent recipes (v8.0 E2/E4); documents the shipped `evidence`/`doctor` commands; adds a repositioning gate (#389, PR #390)

### Recent Contributors (v7.29.0)
- **@manojmallick** — feat(mcp): one-command per-client MCP install — `sigmap mcp install <client>` + `sigmap mcp list` (v8.0 E4); creates the config when absent, idempotent, handles mcpServers / Zed / Codex shapes; `--global` scope (#385, PR #386)

### Recent Contributors (v7.28.0)
- **@manojmallick** — feat(doctor): add `sigmap doctor` (v8.0 E3) — one-shot setup diagnostic (config · context · index · freshness · coverage · MCP wiring) with actionable fixes; `--json`; CI-usable exit codes (#381, PR #382)
- **@manojmallick** — ci(sync): self-heal `develop` when the release PR merge auto-deletes it (#380)

### Recent Contributors (v7.27.0)
- **@manojmallick** — feat(mcp): add `get_diff_context` & `get_architecture_overview` MCP tools (v8.0 D3) — changed-file signatures + blast radius, and a one-call architecture map; MCP surface 15→17 (#376, PR #377)

### Recent Contributors (v7.26.0)
- **@manojmallick** — feat(evidence): Evidence Pack JSON v1 — deterministic, machine-consumable signature+evidence map (`sigmap evidence`) with JSON + Markdown handoff modes, byte-stable output, and a sha256 grounding hash (#372, PR #373)

### Recent Contributors (v7.24.2)
- **@manojmallick** — docs: surface the StarMapper stargazer map (517 stars · 37 countries) — README badge + Support link, docs community link, README-structure test (#360, PR #361)

### Recent Contributors (v7.24.1)
- **@manojmallick** — docs: publish the first measured §9 grounding result (`version.json` `ablation`) — 5×100 repo-fact tasks on Gemini: grounding cut flagged codebase-fact errors from 99.8 [99–100] to 0.2 [0–1] per 100 (factual-recall grounding)

### Recent Contributors (v7.24.0)
- **@manojmallick** — feat: redesign the §9 ablation corpus as checkable repo-fact questions (which file defines `<name>`, what params) — a wrong path is a checkable hallucination and example code is forbidden, so the metric isolates grounding instead of guard precision; ids `call-`→`fact-` (#356, PR #357)

### Recent Contributors (v7.23.0)
- **@manojmallick** — feat: robust §9 ablation — `--runs N` averaging (mean ± range) via pure `aggregateRuns`, 100-task real-symbol corpus (was 40); makes one invocation yield a statistically stable grounding number (#353, PR #354)

### Recent Contributors (v7.22.2)
- **@manojmallick** — fix: clear the last two `verify-ai-output` false-positive classes — camelCase placeholders (`myExample.js`) and documentation-placeholder imports (`@scope/utils`, `some-module`, `./local-file`); ordinary words and genuine fakes still flag; exposes the true §9 grounding delta (#350, PR #351)

### Recent Contributors (v7.22.1)
- **@manojmallick** — fix: harden `verify-ai-output` file-path extractor — skip runtime/library product names (`Node.js`, `Next.js`, …) and illustrative placeholders (`example.js`, `minimal-example.js`); genuine repo paths still flag; removes the dominant Hallucination Guard false-positive class (#347, PR #348)

### Recent Contributors (v7.22.0)
- **@manojmallick** — feat: realistic §9 ablation — real-symbol corpus (`gen-ablation-corpus.mjs`), exact-signature grounding, `--verbose` flagged items; `scoreAnswerDetail` (#344, PR #345); fix: default Gemini model → gemini-2.5-flash (#343)

### Recent Contributors (v7.21.0)
- **@manojmallick** — feat: Gemini (AI Studio) provider for the §9 LLM A/B ablation runner — auto-detected from GEMINI_API_KEY; `--provider`/`--model` flags (#340, PR #341)

### Recent Contributors (v7.20.0)
- **@manojmallick** — feat: `sigmap --init` writes a Creation workflow block into CLAUDE.md (`renderCreationWorkflowBlock` / `injectCreationWorkflow`); final IMPL item — grounded-codegen plan complete (#337, PR #338)

### Recent Contributors (v7.19.0)
- **@manojmallick** — feat: scaffold persistence — write an accepted proposal to `.context/scaffold/latest.md`; `renderScaffoldMarkdown` / `scaffoldPath`; Gap 2 §6.2 (#334, PR #335)

### Recent Contributors (v7.18.0)
- **@manojmallick** — feat: `sigmap conventions --update` — incremental rescan (refresh snapshot only when source changed); `changedSince` / `planUpdate`; completes the §4 flag set (#331, PR #332)

### Recent Contributors (v7.17.0)
- **@manojmallick** — feat: `sigmap conventions --fix` — exhaustive rename/move checklist (every offending file, full from→to paths); `buildFixList`; Layer 3 (#328, PR #329)

### Recent Contributors (v7.16.0)
- **@manojmallick** — feat: LLM A/B hallucination ablation harness (IMPL §9) — injected-completer harness (`buildGrounding` / `scoreAnswer` / `runAblation`) + live runner; offline-testable, network confined to scripts/ (#325, PR #326)

### Recent Contributors (v7.15.0)
- **@manojmallick** — feat: `sigmap conventions --ci` — CI gate on overall convention consistency (`--min`, `--no-regress`); `ciGate`; Layer 3 (#322, PR #323)

### Recent Contributors (v7.14.0)
- **@manojmallick** — feat: `sigmap conventions --report` — consistency audit + overall score + trend vs last run; `scoreReport` / `snapshot`; Layer 3 (#319, PR #320)

### Recent Contributors (v7.13.0)
- **@manojmallick** — feat: `sigmap create` — orchestrate the 4-stage grounded-creation pipeline (scaffold → verify-plan → verify-ai-output → review-pr) with n/4 numbering; `orchestrate`; Gap 2 capstone (#316, PR #317)

### Recent Contributors (v7.12.0)
- **@manojmallick** — feat: `sigmap review-pr` — diff audit (scope drift, god-node edits, missing tests, security-sensitive files); `reviewPr`; last guard stage of the create pipeline (Gap 2) (#313, PR #314)

### Recent Contributors (v7.11.0)
- **@manojmallick** — feat: `sigmap verify-plan` — check a plan against the live index (files/symbols exist, blast radius, scope) before execution; `verifyPlan`; Gap 2 grounded codegen (#310, PR #311)

### Recent Contributors (v7.10.0)
- **@manojmallick** — feat: `sigmap scaffold` — convention-matched proposal with a confidence floor (soft threshold 0.70, non-overridable hard floor 0.50); `proposeScaffold`; Layer 4 grounded codegen (#307, PR #308)

### Recent Contributors (v7.9.0)
- **@manojmallick** — feat: `sigmap conventions --inject` — write the auto-detected conventions block into CLAUDE.md (idempotent, marker-scoped); `renderConventionsBlock` / `injectConventions`; Layer 3 grounded codegen (#304, PR #305)

### Recent Contributors (v7.8.0)
- **@manojmallick** — feat: `sigmap conventions --conflicts` — per-convention breakdown (counts, bars, example files) + rename suggestions; `analyzeConflicts` / `toNamingStyle`; example-file tracking in `scoreConvention`; Layer 3 grounded codegen (#301, PR #302)

### Recent Contributors (v7.7.0)
- **@manojmallick** — feat: `sigmap conventions` — extract & report a repo's coding conventions (file naming, export style, test framework) for TS/JS/Python; reusable `scoreConvention` consistency scorer; Layer 3 grounded codegen (#298, PR #299)

### Recent Contributors (v7.0.1)
- **@manojmallick** — fix: shell-free subprocess calls (zero `execSync` in the published surface), `main` → core API, removed unused device fingerprint, star nudge counts plain `sigmap` runs (#250, PRs #251 #252)

### Recent Contributors (v6.14.0)
- **@manojmallick** — feat: `verify-ai-output` Hallucination Guard prototype — deterministic fake-file / fake-import / fake-symbol detectors, markdown + `--json`, offline (#227, PR #228)

### Recent Contributors (v6.13.0)
- **@manojmallick** — feat: line anchors for JavaScript + member-level anchors (TS & JS); index-mode token cut 4.6% → 32–42% on real repos; overhead-aware token budget (#223, PR #224)

### Recent Contributors (v6.12.0)
- **@manojmallick** — feat: Surgical Context Phase 2 — `get_lines` MCP tool, `ask --mode index`, `ask --since`, budget-aware body collapse, Token Reduction dashboard panel (#219, PR #220)
- **@manojmallick** — ci: add `workflow_dispatch` to the develop→main sync workflow (PR #218)

### Recent Contributors (v6.11.1)
- **@rudi193-cmd** — fix: include hot-cold cold signatures in the bundled MCP server (#201, PR #216)

### Recent Contributors (v6.11.0)
- Line anchors (`:start-end`) on TypeScript & Python signatures — Surgical Context Phase 1
- MCP registration with intelligent fallback to `.claude/settings.json`

### v6.10.11
- MCP cache improvements for hot/cold context indexing
- Binary build reliability with r-manifest module bundling
- npm publish workflow with automation token support
- Test assertion fixes and integration test reliability
- Documentation updates for 31 supported languages (R + GDScript)
- Cross-platform compatibility (macOS, Linux, Windows)

---

**Thank you to all contributors!** Your work makes SigMap better for everyone. 🙏
