# Changelog

All notable changes to SigMap are documented here.

Format: [Semantic Versioning](https://semver.org/)

---

## [Unreleased]

### Added
- `sigmap review-pr --worktree` audits staged and unstaged tracked changes plus non-ignored untracked files against `HEAD`, so local edits can be reviewed before staging.
- Curated retrieval expansions connect natural-language math terms such as `multiplication` to code symbols such as `multiply`.
- Query JSON includes a query-matched `previewSignature`, using the same curated expansions as file ranking.

---

## [8.89.0] — 2026-12-03

Minor. **`verify` catches two more kinds of invention and stops flagging two kinds of correct answer** ([#1116](https://github.com/manojmallick/sigmap/pull/1116), [#1118](https://github.com/manojmallick/sigmap/pull/1118), [#1124](https://github.com/manojmallick/sigmap/pull/1124)), **PHP methods and the later classes of large files reach the index** ([#1120](https://github.com/manojmallick/sigmap/pull/1120), [#1122](https://github.com/manojmallick/sigmap/pull/1122)), and published claims that the code or data contradicted are corrected ([#1091](https://github.com/manojmallick/sigmap/pull/1091), [#1097](https://github.com/manojmallick/sigmap/pull/1097)). Ranking code is unchanged. **If a CI gate runs `sigmap verify`, it can now exit 1 where it exited 0:** a named import that a fully read library does not export is an issue. It also contains the 8.88.2 security fixes ([GHSA-vw8m-grgv-2mjc](https://github.com/manojmallick/sigmap/security/advisories/GHSA-vw8m-grgv-2mjc), [GHSA-rphq-q45f-6wj3](https://github.com/manojmallick/sigmap/security/advisories/GHSA-rphq-q45f-6wj3)), described in their own entry below.

### Added
- **`verify` reports a named import that an installed library does not export** ([#1116](https://github.com/manojmallick/sigmap/pull/1116), refs #990). `import { treeifyErrors } from 'zod'` is now an issue, with the nearest real name, where the run was clean. It applies to named imports and `require` destructuring from a JavaScript or TypeScript library whose types were **read in full**; partial, untyped, subpath, uninstalled and Python imports are listed as not checked. A library that exports a destructuring pattern (`export declare const { a, b }: T`) binds names the reader does not list, so it counts as partial. Deciding "read in full" had to be fixed first: against the TypeScript compiler, 13 of 32 sample packages counted as fully read lacked 604 exported names between them. They now lack none, and neither do two further sets of 50 packages. A name the library declares anywhere counts as present, so an invented name that matches an internal declaration is not reported. A first (cold) build of the library index for 59 dependencies goes from about 50 ms to about 170 ms.
- **Calls in code blocks that are found nowhere are listed** ([#1124](https://github.com/manojmallick/sigmap/pull/1124), refs #989). A call to a function that exists nowhere passed whenever it sat in a code block. Bare calls in blocks tagged JavaScript, TypeScript or Python (and a snippet with no fence given to `verify_suggestion`) are now looked up like backticked calls and listed. **They are not issues:** the count, `clean` and the exit code are as before, but a run that lists any prints no all-clear; `--json` has them in `summary.callsNotFound`. Counting them would fail real documentation: on 402 third-party documentation pages 168 of 474 calls are listed, on 58 pages. Not read: member calls, calls inside template literals, `fn?.()`, untagged or other-language blocks, one- and two-letter names, and Python names once an answer uses `from x import *`.

### Fixed
- **`verify` no longer reports two kinds of correct answer** ([#1118](https://github.com/manojmallick/sigmap/pull/1118), refs #989): Node core modules imported without `node:` (`punycode`, `constants`, `domain`, `sys`, `trace_events`, `wasi`) were `Package not in dependencies`, and the bare name of a real file the index does not hold (`config.yml` for `deploy/config.yml`) was not found. The search for that file reads up to 100,000 entries and 16 directories deep; in a checkout past either, a bare name it did not meet is not reported and not counted, and the footer lists it as not checked.
- **PHP methods are listed whatever the order of their modifiers, and code inside strings is not** ([#1120](https://github.com/manojmallick/sigmap/pull/1120), closes #1100). Only methods starting `public` or `protected` were listed, and multi-line strings and heredocs were read as code. Against `php-parser` on the pinned Laravel and Composer clones (3,466 files): public and protected method names listed go from 98.29% to 99.90%, listed methods the file does not declare from 18 to 0, classes from 3 to 0. Two methods of Laravel's `HasAttributes` now fall past the 120-per-class cap.
- **A large file no longer loses its later classes and functions** ([#1122](https://github.com/manojmallick/sigmap/pull/1122), closes #1101). A file over its signature cap kept the first lines, so the fields of early interfaces could fill it. Declarations are now kept first and member lines fill the room left. On four pinned TypeScript clones, class recall in the index goes from 49.3% to 100%, functions from 87.1% to 99.7%, interfaces from 75.0% to 94.8%. The cost is member lines: a file over its cap now gives up more of them. Against the language reference parsers, 6 of 3,002 Python methods on the regex tier (which gains 5 classes and 1 function) and 7 of 1,302 C++ methods are no longer listed; every recorded recall floor passes, and a file with more than 200 declarations keeps 200 declarations and no members.
- **`daemon stop` no longer says "stopped" when it could not stop the process** ([#1098](https://github.com/manojmallick/sigmap/pull/1098), closes #1099): when signalling is not permitted the PID file is kept, the message says what to do, and it exits 1; `--json` reports `not-permitted`.
- **Published claims that the code or data contradicted are corrected** ([#1091](https://github.com/manojmallick/sigmap/pull/1091), closes #1089; [#1097](https://github.com/manojmallick/sigmap/pull/1097)). The one to act on: **`SECURITY.md` told users to exclude sensitive files with `.sigmapignore`, which does not do that.** A file listed only there stays in the map and the index. Use `.contextignore` (or `.repomixignore`), and note that neither is an access control: `sigmap lines` and the MCP `get_lines` tool still read the file. Also corrected: what `sigmap --init` writes, where Claude Code's MCP file is (`.mcp.json`), third-party retrieval figures, what `verify` and `get_method_impact` claim, the npm package description, and the strategies page, whose figures are now measured on 28 repositories by a committed script (`full` is 0.8k to 27k tokens depending on the file a host reads, not "~4,000").
- The 8.88.0 entry below quotes "about 278" and "953" tokens for the `locate` and `core` tool definitions without a basis. Those are characters/4 estimates; the API's own counter read 426 and 1,505.

### Changed
- **A "Which setup for which job" table on the documentation home page** ([#1096](https://github.com/manojmallick/sigmap/pull/1096), closes #1090), limited to what a measurement supports.
- **Repository and CI, no effect on installs:** the retrieval gate searches a frozen snapshot of v8.88.0, so editing source text cannot fail it ([#1119](https://github.com/manojmallick/sigmap/pull/1119), closes #1117); a test run must leave the checkout clean and no runtime dependency may appear ([#1121](https://github.com/manojmallick/sigmap/pull/1121), closes #1102); `AGENTS.md` goes from 56,903 to 2,633 bytes; SigMap's own repository runs on `strategy: "index"` ([#1088](https://github.com/manojmallick/sigmap/pull/1088)); Dependabot bumped the GitHub Actions versions, including the artifact and Node setup actions the release workflows use ([#1057](https://github.com/manojmallick/sigmap/pull/1057), [#1059](https://github.com/manojmallick/sigmap/pull/1059) to [#1062](https://github.com/manojmallick/sigmap/pull/1062), [#1092](https://github.com/manojmallick/sigmap/pull/1092) to [#1095](https://github.com/manojmallick/sigmap/pull/1095), [#1123](https://github.com/manojmallick/sigmap/pull/1123)).
- **Published metrics:** one moves. The honest lift reads **2.32×** (it read 2.37×): SigMap's side is unchanged at 116 of 125 (**92.8%**), and the single-shot grep scan finds one answer more, 49 to 50 of 125 (39.2% to **40.0%**), in the task set scored against this repository's own working tree. The v8.88.0 tag reproduces 39.2% in the same layout and `develop` before any release text reads 40.0%, so merged code moved it. Hit@5 (**80.4%**), the task-success proxy (**61.9%**), prompt reduction (**44.4%**), token reduction (**95.2%**), test-discovery F1 (**98.0%**) and the third-party gate (**118 of 208**, no task changed hit status) hold; grounding coverage is 38,316 of 38,321 references (43 repositories). Two of the 21 benchmark maps change without moving a headline figure, and the v8.88.0 tag reproduces its saved reports leaf for leaf today: `laravel` lists more PHP methods, so its written map leaves out 22 more files (1,339 to 1,361; `sigmap ask` still reaches them), and `abseil-cpp`'s map is 13 tokens larger. Re-measured on the release day with #1126 and the 8.88.2 fixes merged: on one set of clones every saved report and every gate's output equals the prep commit's, so neither moves a figure. The npm package goes from 234 to 237 files, 4105 to 4256 KB unpacked.

---

## [8.88.2] — 2026-12-03

Patch. **Security: a configuration file can no longer choose which program SigMap runs** ([GHSA-vw8m-grgv-2mjc](https://github.com/manojmallick/sigmap/security/advisories/GHSA-vw8m-grgv-2mjc), affected 8.36.0 to 8.88.0), **and on Windows a repository can no longer supply the `git` or `python3` it runs** ([GHSA-rphq-q45f-6wj3](https://github.com/manojmallick/sigmap/security/advisories/GHSA-rphq-q45f-6wj3), affected through 8.88.0).

### Security
- **A remote `extends` base can no longer set `exactness.lspServers` or `output`**, in the fetched or the cached copy. `http://` is accepted only for `localhost`, `127.0.0.1` and `[::1]`. One request per refresh. A non-200 answer, a redirect, a body over 1 MiB and a body that is not a JSON object are refused and not cached.
- **A configuration file may name only `clangd`, `gopls` or `rust-analyzer`**, by bare name, with `--stdio`, `-stdio`, `stdio` or `serve`. Anything else in `exactness.lspServers` is ignored with a warning unless `SIGMAP_TRUST_PROJECT_COMMANDS=1` is set. **Behaviour change:** a config that points at another server (`zls`, a versioned `clangd-18`) or passes other arguments now needs that variable.
- **`exactness.typescript` from a configuration file needs `SIGMAP_TRUST_PROJECT_COMMANDS=1`, and a remote base cannot set it.** The tier loads the project's own `typescript` package and runs it inside SigMap, so a cloned repository holding that setting and a `node_modules/typescript` of its choosing ran its code. **Behaviour change:** without the variable the setting is ignored with one warning and the regex tier is used.
- **A bare server name is resolved on absolute `PATH` entries outside the project**, so a repository cannot supply the server a config names.
- **On Windows, SigMap no longer starts a program by its bare name.** Windows looks in the current directory before `PATH`, and SigMap runs inside the repository it reads, so a `git.exe` or `python3.exe` committed to a clone was started by SigMap's own `git` and `python3` calls with no configuration at all; the same held for the `claude`, `codex` and `opencode` programs that `sigmap mcp install` runs to check an installation, and for the clipboard program. Each is now started from the first matching executable on an absolute `PATH` entry outside the project, or reported as not installed. Nothing changes on macOS and Linux.
- The limitations that remain are listed in the advisory.

---

## [8.88.0] — 2026-11-21

Minor. **A new `sigmap --init` project starts on `strategy: "index"` and `mcp.tools: "locate"`, because that setup held up in three pre-registered runs in Claude Code** ([#1084](https://github.com/manojmallick/sigmap/pull/1084)). Existing installs do not change: a project that has a config keeps it byte for byte, and a project with no config keeps strategy `full` and all 22 tools. Also in this release: the call graph says when it cannot resolve a receiver call ([#1076](https://github.com/manojmallick/sigmap/pull/1076)), and the tools, data and tests behind the evidence ([#1077](https://github.com/manojmallick/sigmap/pull/1077) to [#1083](https://github.com/manojmallick/sigmap/pull/1083)). Nothing in extraction, ranking or the index changed.

### Changed
- **A new install starts on `index` plus `locate` (it started on `full` plus `core`).** `sigmap --init` writes `"strategy": "index"` and `"mcp": { "tools": "locate" }` on both of its paths (the example config and the lone-bundle fallback the standalone binary uses): a short always-on map, and two MCP tools, `query_context` and `get_lines` (about 278 tokens of definitions, `sigmap doctor` shows it), where it wrote seven. In a fresh project the four instruction files `--init` leads to are 1.9 to 2.7 KB each. `DEFAULTS` are unchanged and `--init` never rewrites an existing config, so nothing an existing project resolves to moves; a test compares four kinds of existing project with the v8.87.0 tag. The runs, each against no SigMap in Claude Code (`--bare`, an API key, one question per run, the repository as the unit, the bar fixed before the run, no repository clearly costing more): **Haiku 5.5 on 20 repositories** (31 to 2,388 files) cost −16.6% [−23.2, −9.7], file found 205 against 208 of 222, SigMap used in 96% of runs; **Sonnet 5.5 on the same 20** −8.8% [−15.5, −2.0], 211 against 207, 93% (total tokens rose 9% while the cost fell, so the saving is in the price mix); **Haiku 5.5 on 16 repositories of 3,026 to 7,756 files** −18.5% [−22.5, −14.3], 167 against 175 of 192, 96%. The last one passes the file-found limit (5 points) by 0.8 (−4.2), and an interval computed afterwards, [−7.8, −1.0], does not rule out a larger loss. Not measured, and said in the docs: a logged-in session or a subscription allowance, Opus, repositories above 7,756 files, Python or JavaScript above about 2,400 files, answer quality beyond which file was named, editing work, and the `ask` command and prefetch hook that go with the setup. `locate` drops the impact, callee and verification tools: `"tools": "core"` gets them back, and `"strategy": "full"` with `"tools": "all"` restores the old start. Cold start was measured on CPU time with `node` rather than wall-clock with `npx` (which this laptop could not resolve to 10%): the new setup used 10% to 16% less CPU than v8.87.0 on gin and fastapi. v8.86.0 said `locate` is "never the default"; for a new project it now is, for no other. README, [Choosing a setup](https://sigmap.io/guide/choosing-a-setup#what-a-new-install-starts-on), the CLI, config, MCP and troubleshooting pages and `--help` say so, pinned by tests ([#1084](https://github.com/manojmallick/sigmap/pull/1084), refs #1071)
- `--callers`, `--callees` and `get_method_impact` say when a symbol is in a language whose receiver calls (`x.m()`, `this.m()`, `self.m()`) the call graph does not resolve: TypeScript, Python and Go (0.0%, 0.1% and 0.0% of reference edges against SCIP, #976), and Java only in part. Before, `--callers save` printed "no caller found" for a method with two callers. `--json` gains `receiverCalls`, present only for those languages; every other result keeps its text and keys. The receiver-type spike the registered threshold called for was not started; the decision and what would reopen it are in the call-graph accuracy protocol (refs #1074)
- **Published metrics: none moves.** Hit@5 (**80.4%**), the task-success proxy (**61.9%**), prompt reduction (**44.4%**), token reduction (**95.2%**), test-discovery F1 (**98.0%**), the third-party gate (**118 of 208**, no task changed hit status) and grounding coverage (38,117 of 38,122 references, 43 repositories) hold, and every saved benchmark report reproduces v8.87.0 leaf for leaf apart from timestamps, version stamps and log tails, the honest comparison included: grep 49 of 125 (39.2%) against SigMap 116 of 125 (92.8%), 2.37×, with 133 of the 625 top-5 places taken by SigMap's own generated files, all as published. Nothing in this release touches extraction, ranking or the index (the shipped changes are the `--init` defaults, the call graph's receiver-call note and the `--help` line), so no control run against the tag was made. The npm package stays at 234 files and goes from 4095 to 4105 KB unpacked.

### Added
- **Guard rails for what a new install is proposed** ([#1081](https://github.com/manojmallick/sigmap/pull/1081)): `test/integration/new-install-default-guard.test.js` (the setup `--init` writes equals the one the study measured, on both paths; four kinds of existing project resolve to what they did at v8.87.0, `test/fixtures/upgrade-invariance`), `scripts/check-instruction-footprint.mjs` (the instruction files stay within 32 KiB for Codex and 200 lines for Claude, on gin, flask, django and this repository) and `scripts/bench-cold-start.mjs` (a bootstrap-interval verdict, within, slower or inconclusive, against a 10% bar, on wall-clock or CPU time). Nothing in them changes a default by itself.
- **The study's confirmatory runs, saved and pinned** ([#1078](https://github.com/manojmallick/sigmap/pull/1078), [#1080](https://github.com/manojmallick/sigmap/pull/1080), [#1082](https://github.com/manojmallick/sigmap/pull/1082), [#1083](https://github.com/manojmallick/sigmap/pull/1083)): `benchmarks/agent-study/data/confirm-locate-claude-code.ndjson` (1,776 runs), `…-sonnet-5-5.ndjson` (444) and `…-large.ndjson` (384), each the unedited output of `to-runs.mjs`, with tests that re-derive the bar's verdict from them; `rebuild-heldout-root.mjs` rebuilds a held-out data root at its pinned commits (`--pins`, `--questions` for another set); `confirm-bar.mjs` applies the pre-registered bar; the harness repeats a SigMap run whose MCP server was still `pending` (up to 3 times) instead of discarding the batch; and a large-repository set (`heldout3-*`: 16 repositories of 3,026 to 7,756 files, 192 questions, chosen by a fixed rule before any agent saw them; `select-heldout-repos.mjs --stars --size-kb` and `build-heldout-set.mjs --min-files --max-files`, whose defaults are the old behaviour).
- **A hand-labelled acceptance gate for a new language extractor** ([#1079](https://github.com/manojmallick/sigmap/pull/1079), refs #1075): `test/labels/<language>.json` and `scripts/check-extractor-labels.mjs`: at least 95% of the names a person lists must be found and every comment-or-string probe must pass, so a contributor's regular expressions are checked against labels written from reading the fixture and not from the extractor's own output. Go and Python are labelled; CONTRIBUTING says how to add a language.
- **The invented-name screen is a rule of the change-task builder** ([#1077](https://github.com/manojmallick/sigmap/pull/1077), refs #1072): a change task whose hidden tests need a name the real fix invents (which no bug report can contain) is left out, with the reason, before any test runs. It was a script run by hand after the builder (`scripts/lib/change-task-screen.mjs`, called by `scripts/build-change-tasks.mjs`; `benchmarks/agent-study/screen-change-tasks.mjs` uses the same code). Five of the study's nine change tasks needed such a name, which is why the stage did not work as a test of patch quality.

---

## [8.87.0] — 2026-11-15

Minor. **`sigmap advise`: what SigMap can tell you offline about how to give an agent SigMap in your project, a guide to which setup saves what, and `--emit-root` so the paired harness can be run on your own project** ([#1067](https://github.com/manojmallick/sigmap/pull/1067), [#1068](https://github.com/manojmallick/sigmap/pull/1068)). Nothing in extraction, ranking or the index changed; `advise` reads the project and its git history and writes nothing (`--emit-root` writes only under the directory it is given). The agent study's Stage I, run before any of it was built, found that no offline number predicts which repository saves, so `advise` reports facts and makes no call.

### Added
- **`sigmap advise`: offline facts for choosing how an agent gets SigMap, and a guide that says which setup saves what.** Read-only, no model call, nothing written, no index generated (without one it says to run `sigmap` first). It prints what each setup adds to a turn in your project (the `locate`, `core` and `all` tool definitions and the hook's per-prompt block, chars/4), then mines questions from your git history by the rule that built the agent study's held-out set (the title of a first-parent commit that touched one to three source files, the title naming none of them; `--since`, `--max`) and reports how often SigMap's first five files hold the changed file against the honest benchmark's single-shot grep (a Wilson 95% interval on each, and the headroom between them), and whether the prefetch hook would fire on those titles as prompts. **It makes no call and prints no forecast, and `--json` carries `call: null` and `forecast: null`**: the study's Stage I tested, with its bar written before any feature was computed, whether any of these numbers predicts a repository's saving, and it did not (Spearman ρ between headroom and the change in real cost of `prefetch` over twenty repositories −0.13 [−0.57, +0.36], bar ≤ −0.50 with the interval below zero; nothing else tracked it either). `advise` then quotes what the study measured by goal. The mining rule and the grep scan are ports of `scripts/build-heldout-set.mjs` and `scripts/lib/grep-baseline.mjs`, which are not in the package; a test pins that the scan ranks identically to the benchmark's. 18 tests (`advise.test.js`); 37 mutants of the rule, the scan, the cut at five, the headroom sign, the interval and the quoted study numbers were each applied to a temporary copy and each fails a test.
- **`sigmap advise --emit-root <dir>`: the paired harness's inputs for your own project, private or not.** The guide's "measure it paired" route built its questions with `scripts/build-heldout-set.mjs`, which clones public GitHub repositories only. `--emit-root` writes the manifest (the project pinned to `HEAD`), one task per mined question (with the commit that made the change) and a link to the project under the directory you name, then prints the dry-run and run commands with the path shell-quoted. It writes nothing in the project, refuses a directory inside it, one it did not write and one whose link slot holds a real directory, and refuses a project whose `.git` is a file (a linked worktree: the harness resets a copy of the project, and git would write into the repository the file points at); uncommitted changes are reported (every arm is reset to the pinned commit). The real harness's dry run accepts the output on both agents, and the study's `retrieval-rank.mjs` prepares real arms from it and leaves the project untouched. 13 tests (`advise-emit.test.js`) and 26 mutants of the writer, the printed commands and the CLI.
- **[Choosing a setup](https://sigmap.io/guide/choosing-a-setup)**: which way to give an agent SigMap, by goal. On the twenty held-out repositories (Messages-API agent, Haiku 5.5) the prefetch route was the only setup that cut time (19 of 20 repositories, −18% [−21, −14]) and tokens (−26% [−39, −14], none used more) and saved cost on 7 and cost more on 5; `strategy: "index"` with the `locate` profile was the only one that cost more on none (−7% [−13, −2]) but saves no time and raises total tokens; `index` alone raised tokens on 17 of 20. What not to use, where it saves more and less, and three ways to find out for your project, from `advise` to the paired harness (with the commands, checked with `--dry-run`). The installed hook is about a third of the benchmark's `prefetch` (time −11%, tokens −23%, cost −4% in Claude Code on eight repositories).
- **Stage I of the agent study**, in the [protocol](docs-vp/guide/agent-study-protocol.md): plan and bar committed before any feature was computed (`1c508cc`), the test script before it was run (`ab240eb`), the result after (`553eb93`; `benchmarks/agent-study/setup-signal-eval.mjs`, output in `data/setup-signal-eval.txt`). The primary test does not pass. The by-goal table (saves / no clear change / costs more per setup and measure, and the pooled change) was added after the test and is marked as descriptive; its cost rows reproduce `summarize.mjs --by-repo`.

### Changed
- **Published metrics: none moves.** Hit@5 (**80.4%**), the task-success proxy (**61.9%**), prompt reduction (**44.4%**), token reduction (**95.2%**), test-discovery F1 (**98.0%**), the third-party gate (**118 of 208**, no task changed hit status) and grounding coverage (38,117 of 38,122 references, 43 repositories) hold, and every benchmark report reproduces v8.86.0 leaf for leaf apart from its version stamp, except the honest comparison. Its headline is the same (grep 49 of 125, SigMap 116 of 125, 2.37×); the count of top-5 places taken by SigMap's own generated files reads 133 of 625 where 134 was published, and an untouched merged `develop` reads 133 where the `v8.86.0` tag reads 135, so the movement belongs to the merged code and documents, which the scan reads. `hard` reads 62 of 90 (68.9%) against a floor of 68.0%, 0 tasks of headroom. The npm package goes from 230 to 234 files (4026 to 4095 KB unpacked).

---

## [8.86.0] — 2026-11-14

Minor. **The agent study, and the two opt-in things it pointed at: a `UserPromptSubmit` hook that ranks each prompt before the agent starts (`sigmap hooks install claude --prefetch`) and a two-tool MCP profile (`mcp.tools: "locate"`)** ([#1063](https://github.com/manojmallick/sigmap/pull/1063)). SigMap against no SigMap in a real agent loop, 22,540 recorded runs on Claude Haiku 5.5, Haiku 4.5 and Sonnet 5.5, with the plan and the bar fixed before the runs. The result is modest and conditional, and the [results page](docs-vp/guide/agent-study.md) says so: across twenty repositories SigMap was not tuned on, no setup met the bar written down for "saves reliably" (Haiku 5.5, real cost against no SigMap: `index` −1% [−8, +5], `prefetch` −7% [−19, +4], `locate` −7% [−13, −2]); on this repository's own source, which the models have not read, `index` cut the cost of a task by 28% to 44% on every model. The same work changes what the index holds. A source file the extractor reads nothing from is now findable by its path, the PHP extractor reads `final` and `readonly` classes and enums, a top-level directory called `constructor` no longer breaks generation, and a Python virtual environment below the source root is no longer indexed. The release also carries the release-automation work of [#1051](https://github.com/manojmallick/sigmap/pull/1051) to [#1054](https://github.com/manojmallick/sigmap/pull/1054) (a prepared release is tagged only when a runtime file changed; a daily guard on the look-alike npm names; a security policy that says what is in scope) and the first three Dependabot pull requests.

### Added
- **A source file with no signature is now indexed by its path.** The retrieval index lists what a file declares and exports; a file the extractor reads nothing from (`export default new Plugin()`, a script with no exports, a Rust binary with no `pub` item, a module of constants) had no entry, so `sigmap ask` could not return it even for a question that named it. `generate` now records such a file under a `bare` list in `.context/sig-index.json` (a programming-language file of at least 5 non-blank lines that is not a test, mock, generated, minified or declaration file; `src/retrieval/bare-files.js`), and the callers that rank (`ask`, `--query`, `validate`, the MCP `query_context` and the retrieval runner) ask `buildSigIndex(cwd, { bare: true })` for it as an entry with no signatures, ranked on its path. The context file is byte-identical (checked on 20 repositories), every other reader of the index (`doctor`, the call graph, the wiki, `verify`, the planner) sees the index it saw, and body words are unchanged; `explain` says "ranked by its path only" (`pathOnly` in `--json`). Over the 222 held-out questions, with the PHP fix: the expected file is in the top five for 166 against 159 (confirm split 120 against 114, MRR 0.552 to 0.563), for none fewer in any repository; 207 of 4,591 indexed files are path-only entries. Three questions lose the first place, two gain it. The registered size bound (an index grows under 5%) failed for one seven-file repository (+6.7%, 212 bytes); the largest absolute growth is 3.5 KB. [Protocol, Stage H](docs-vp/guide/agent-study-protocol.md).
- **A more doubtful header, tested and not shipped.** `benchmarks/agent-study/hooks/prototype-hook.cjs` has a `doubt` style (variant `hook-doubt`) that puts a header saying the ranking looks weak above a flat list (last shown score above 57% of the first), fitted offline on 200 held-out questions; it flags 67 of them, 34% with a wrong ranking against 22% overall. In 1,340 first-ask runs (Claude Code, Haiku 5.5, the 67 questions in 17 repositories, five repetitions) the agent verified much more (tool calls +25% [+16, +35] against the standard header) and the accuracy loss on the 23 wrong rankings halved, but it cost +11% [+7, +15] against the standard header and the file-found gain was +2.4 points [−0.3, +6.0]: the shipped hook is unchanged. New tooling: `summarize.mjs --found-did` (file-found difference of differences, interval resampling questions) and `run-hook-study.sh` `IDS_FILE=` (run only listed questions).
- **The agent study** — [protocol](docs-vp/guide/agent-study-protocol.md) and results, data and tools in `benchmarks/agent-study/` (`data/runs.ndjson`, `summarize.mjs`, `run-token-saving.sh`, `run-change.sh`). SigMap against no SigMap in a real agent loop, `index` (the documented setup) and `prefetch`, on 45 questions about eight famous frameworks and 30 about this repository's own source, on Claude Haiku 5.5, Haiku 4.5 and Sonnet 5.5, reported the way [stet.sh's study of six token-saving modes](https://www.stet.sh/blog/gpt-56-token-saving-modes) reports: per repetition, whole workload and typical task, with a bootstrap interval. Headline: on code a model has not memorised, `index` cut real cost by 28% to 44% on every model; on famous frameworks the saving depends on the agent (none in Claude Code with Haiku 5.5, 17% to 33% in the small API agent) and tokens often rise even when cost falls, because the baseline writes every grep result into the prompt cache. Closed-book, Haiku 5.5 names the right file for 40 of 45 famous-framework questions and 0 of 30 about this repository.
- **`mcp.tools: "locate"` and `sigmap hooks install claude --prefetch`** — the two things the agent study pointed at. `"locate"` is a named MCP profile of `query_context` and `get_lines` only (426 tokens of definitions a turn against 1,505 for `core`, measured on the API's token counter): −4% [−7, −2] against `core` for Haiku 5.5 over 887 paired runs and −10% [−16, −4] for Sonnet 5.5 over 110, with the file found as often. It drops the tools an edit or a check needs, so it is for where-is-it questions and is never the default; `doctor` shows what it would cost. `--prefetch` adds a `UserPromptSubmit` hook that runs `sigmap ask` on each substantive prompt and returns the top five files with signatures and anchors as additional context: it skips slash commands, shell escapes, notes and prompts under four words, never repeats a block already injected in the session, caps the block at 8 KiB (the host's limit is 10,000 characters) and the work at 8 s, prints nothing on any failure, and `SIGMAP_PREFETCH=0` turns it off; `hooks remove claude --prefetch` removes only it. The benchmark's `prefetch` (the same ranking put in the prompt by the harness) took, over twenty repositories on the Messages-API agent (Haiku 5.5), tokens −27%, tool calls −44%, time −18% and cost −8% [−11, −4] and cost more on five of them. The installed hook is a smaller thing: on a clean comparison in Claude Code (eight repositories, first asks) it took cost −4% [−7, −1], tool calls −41% and time −11%, against −12% for the same ranking in the prompt (see the `prefetch-hook` entry below). It is opt-in. 22 new tests (`prefetch-hook.test.js`, `tool-profile.test.js`).
- **Two controls for the agent study: a placebo arm and five repositories SigMap was not tuned on** (`--sigmap-variant placebo`, `scripts/build-heldout-set.mjs`; 2,660 runs). Against a size-matched block of generic search guidance, `index` is still 27% to 46% cheaper on SigMap's own code (Haiku 5.5 and Sonnet 5.5, both question sets), so the saving is not the prompt text. On five unseen repositories (Python, TypeScript, Go, Rust, Java; 55 questions from their merged changes) the saving is much smaller: `index` −7% [−12, 0] (Haiku 5.5) and −8% [−18, +2] (Sonnet 5.5), carried by one repository, +24% on another; `prefetch` −18% [−25, −10] with tokens −42%, tool calls −52% and time −24% (Haiku 5.5). The standing cost of `index` is 2,266 tokens a turn (761 section + 1,505 for the seven tools), not the 1.6k first written.
- **Second round of the agent study: twenty unseen repositories and a two-tool profile** (`--sigmap-variant locate`, `scripts/select-heldout-repos.mjs`, `summarize.mjs --by-repo`; 4,668 runs). On twenty repositories in eight languages (Haiku 5.5, 222 questions from their merged changes) no setup met the bar set beforehand for "saves reliably": real cost, resampling repositories, `index` −1% [−8, +5], `prefetch` −7% [−19, +4], `locate` −7% [−13, −2]; `index` raised total tokens by 51%. `locate` (the `index` setup with only `query_context` and `get_lines`, a setting that already exists) is −4% [−7, −2] against `index` for Haiku 5.5 and −10% [−16, −4] for Sonnet 5.5. The saving tracks how much the unaided agent spends per question, not repository size or language. The write-up says plainly that this is a modest, conditional saving.
- **`--sigmap-variant prefetch-hook`: the agent A/B with the real `UserPromptSubmit` hook.** The SigMap arm's copy gets a `.claude/settings.json` registering the product's own hook command and nothing else (no `## SigMap` section, no MCP server, no CLI allowance); it needs `--agent claude --session-auth`. Every run proves the hook fired once in the SigMap arm (success, exit 0, more than zero bytes of context) and never in the baseline, and a probe runs the registered command before the first call. The design and decision rule are in the [protocol](docs-vp/guide/agent-study-protocol.md#third-round-the-real-hook-in-a-live-claude-code-session), written before the run. **Result (Haiku 5.5, eight of the twenty repositories, a live Claude Code session), and what the first comparison got wrong:** the hook fired in every SigMap-arm run and in none of the baseline. A first comparison (hook −1%, the same ranking in the prompt −15%) was confounded twice: Claude Code serves a repeated question's identical opening prompt from the prompt cache, which flatters arms that add question-specific text (rows are now tagged `ask: first | repeat`, `summarize.mjs --ask first`), and the hook ranks the whole submitted prompt, benchmark boilerplate included, so it had a worse ranking (expected file in the top five for 47 of 87 questions against 61 for the bare question). `--prompt-style question` fixes both (the bare question plus a one-token reference; the instructions move to the system prompt). **Clean result (348 first-ask pairs):** the hook took cost −4% [−7, −1], tool calls −41%, time −11%, tokens −23%, file found 321/348 against 326/348; the same ranking in the prompt −12% [−15, −9], tool calls −54%, found 315/348 against 328/348; the hook cost +6% [+4, +9] more than the prompt text, pair for pair. Three prototype deliveries (`hook-plain`, `hook-firm`, `hook-brief`, `benchmarks/agent-study/hooks/prototype-hook.cjs`) did not improve on the shipped hook (−2% [−7, +3], −3% [−8, +2] in the confirmation `hook-firm` required, −3% [−8, +3], each against its own baseline). The eight repositories were picked after the earlier results and are not a sample. `trace-analysis.mjs` describes what the agent does first, and `summarize.mjs --versus a:b --adjusted` compares each series against its own baseline.
- **`--agent api`** — the agent A/B through the Messages API directly (`scripts/lib/agent-ab-api.mjs`), for a key that plain `/v1/messages` calls accept but Claude Code requests are refused for ("credit balance is too low"). A small loop with read-only Read, Grep, Glob and Bash (Grep and Glob run ripgrep, so `rg` must be on `PATH`: without it the run refuses to start, and the tools answer with an error rather than "No matches found"), the SigMap MCP server for the MCP variants, prompt caching, a per-run budget and turn cap (a capped run is a scored miss, never a dropped pair). Cost is computed from reported usage and a price table that reproduces 2,700 Claude Code runs' own reported costs exactly for the Haiku models.
- **`--sigmap-variant index | prefetch | lean | skill*`, `--session-auth`, `--task-ids`** for `npm run benchmark:agent-ab`. `index` is the documented setup (`strategy: "index"` plus the `core` MCP profile); `prefetch` puts `sigmap ask`'s ranking after the question; `lean` and the skill variants are probes. The report answers "did it save?" per repetition in two ways (`scripts/lib/agent-ab-stats.mjs`).
- **Arm hygiene check.** The harness removes every file `gen-context` wrote into the SigMap arm's checkout and refuses a plan whose two arms differ in anything the agent can search except the config and skill files under test. Found because the first API runs left the generated signature map searchable in the SigMap arm.
- **`--change`: the article's task type.** `scripts/build-change-tasks.mjs` turns merged bug fixes from this repository's history after the models' cutoff into tasks (issue text with the fix's locations redacted, the fix's tests hidden, valid only if the tests fail before and pass after the real fix, twice); the agent edits a checkout with Edit, Write and RunTest and its patch is graded by the hidden tests on a pristine copy. 144 runs on nine tasks (Haiku 5.5, Sonnet 5.5; $5.39) passed 3/27 against 3/27, 3/27 against 3/27 and 1/18 against 2/18: only the one well-specified task was solved, because five of the nine tasks' hidden tests need names the real fix invented (`screen-change-tasks.mjs` lists them). It says nothing about patch quality yet. 6 tests.
- **A prepared release is tagged only when a runtime file changed** ([#1051](https://github.com/manojmallick/sigmap/pull/1051); refs [#999](https://github.com/manojmallick/sigmap/issues/999), [#1000](https://github.com/manojmallick/sigmap/issues/1000), [#1050](https://github.com/manojmallick/sigmap/issues/1050)). `scripts/check-runtime-change.mjs` (`npm run check:runtime-change`) compares the runtime files (`gen-context.js`, `gen-project-map.js`, `src/`, `packages/`) and the `package.json` fields that change what runs (`main`, `bin`, `exports`, `engines`, the dependency tables) between two refs, ignoring the version string, and writes `runtime_changed` for Actions. On this repository's tags it reproduces the nine releases with no runtime change that [#999](https://github.com/manojmallick/sigmap/issues/999) counts, and finds 11 of 71 since 2026-09-15. `tag-on-merge` now tags a prepared release only when it says a runtime file changed; a dispatch with `force=true` tags it anyway, and a failing check tags as before so the guard cannot stall a release. A test fails when `package.json` `files` gains an entry the checker has not classified. This release changes the runtime, so it is tagged.
- **A daily guard that the look-alike npm names stay owned** ([#1053](https://github.com/manojmallick/sigmap/pull/1053), [#1054](https://github.com/manojmallick/sigmap/pull/1054); [#1000](https://github.com/manojmallick/sigmap/issues/1000) item 7). `scripts/check-npm-names.mjs` and `.github/workflows/npm-name-guard.yml`: anonymous registry reads, and the job fails when a reserved name is unclaimed, held by someone else or has no `latest`, when the real package's maintainer changes, when a new look-alike appears in the registry's search, or when the registry cannot be reached; the token is read-only and the one job that files a tracking issue holds `issues: write`. The `@sigmap` scope is not available (npm answered "The organization name 'sigmap' is not available" on 2026-10-29), so `@sigmap/cli` cannot be claimed and the reserved list stays at the five published names; a package called `@sigmap/cli` published by anyone but the maintainer fails the guard as `NEW-LOOKALIKE`. `npm-name-guard.test.js` runs the real script against a local fake registry and plants each breach; the script and the workflow were mutated 22 ways on temporary copies and every mutant failed a test.

### Changed
- **The prerelease workflow publishes to npm with Trusted Publishing, and the release pushes use a GitHub App token** ([#1051](https://github.com/manojmallick/sigmap/pull/1051)). `prerelease-publish.yml` takes `id-token: write` on the one publishing job and passes `--provenance`, so no workflow reads `NPM_TOKEN` any more; `tag-on-merge` and `sync-develop-main` mint a GitHub App installation token when `RELEASE_APP_CLIENT_ID` is set and fall back to `SYNC_PAT` while that secret exists, and the credential step refuses to tag only when no credential can start the publish workflow. `release-automation.test.js` runs that step under each combination of credentials instead of matching its text, and `workflow-pins.test.js` now expects `id-token: write` on three jobs and pins that no workflow reads `NPM_TOKEN`. `CONTRIBUTING.md` writes the tag rule down.
- **`SECURITY.md` says what is in scope, how to check that a release is the one the pipeline built, and how fixes ship** ([#1052](https://github.com/manojmallick/sigmap/pull/1052); refs [#1000](https://github.com/manojmallick/sigmap/issues/1000)). In scope: the npm package and the workflows that publish it; the docs site, benchmarks, tests and scripts are not part of the package and are triaged by what they can reach. To verify a release: `npm audit signatures` and `dist.attestations`, run against sigmap@8.85.1 (one verified registry signature, one verified attestation). Fixes ship as a new release of the latest 8.x line.
- **Three pinned actions moved by Dependabot** ([#1055](https://github.com/manojmallick/sigmap/pull/1055), [#1056](https://github.com/manojmallick/sigmap/pull/1056), [#1058](https://github.com/manojmallick/sigmap/pull/1058)): `actions/upload-pages-artifact` 3.0.1 → 5.0.0, `actions/checkout` 4.4.0 → 7.0.1 and `actions/setup-java` 4.9.1 → 6.1.0, each a commit SHA with its release in a comment, as `scripts/check-workflow-pins.mjs` requires. The first pull requests the file added in 8.85.1 produced.
- **CI's `test` job installs ripgrep** ([#1063](https://github.com/manojmallick/sigmap/pull/1063)). The agent A/B harness's API agent searches with it and its tests run those tools; the runner image does not have it. It is a multi-line `run:` step, which `release-hygiene.test.js` treats as provisioning, so `npm run test:ci` still equals the single-line steps. `CONTRIBUTING.md` says a contributor installs `rg` with their package manager and that the tests that need it skip without it locally and fail when `CI` is set.

### Fixed
- **The PHP extractor reads `final` and `readonly` classes, enums, and namespaced parents and interfaces.** Its class pattern took `abstract class` and a bare-word `extends` only, so `final class X extends \Foo\Bar`, every `readonly` class and every `enum` yielded no signature, and a file made of them was not in the retrieval index at all (on `martin-georgiev/postgresql-for-doctrine`, 398 of 1,049 source files; on `intaro/pinboard`, 39 of 128). It now reads a modifier (`abstract`, `final`, `readonly`, in any order), `\` in a parent or interface name, several interfaces across lines and `enum` with or without a backing type; output for the forms it already read is unchanged. On the 222 held-out questions of the agent study it moves no expected file into the top five (it is a correctness fix, not a ranking one). Not changed: `final` or `abstract` before a method's visibility, which it still skips.
- **The prefetch hook stays silent for a prompt the ranker cannot read.** `sigmap ask`'s tokenizer reads only A-Z, a-z and 0-9, so for a prompt written mostly in Chinese, Russian or Greek only a few identifiers reach the ranking, and over 222 held-out questions the list was wrong for 18 of the 22 queries under 90% ASCII letters; the agent that trusted it found the file less often than one with no hook (483 runs of 540 against 497 on twelve repositories, net −14 pairs, p = 0.02). The hook now injects nothing when less than 90% of the letters of the query it would rank are ASCII (a few accents, as in German or French, do not trip it); `SIGMAP_PREFETCH_GUARD=0` turns it off. Run on the same twelve repositories (1,080 runs, first asks) the guarded hook took real cost −8% [−10, −5] against its baseline and found the file in 485 runs of 540 against 492 (net −7 pairs, p = 0.28), with no measurable cost to the saving (0% [−3, +2] against the unguarded hook). It fires on 22 of the 222 questions, all in two Chinese-language repositories; no signal tried (flatness, top score, margin, readable share; AUC at most 0.66) predicts an English prompt whose ranking is wrong. Offline analysis: `benchmarks/agent-study/guard-eval.mjs`; the agent-study harness now expects a silent hook run exactly where the product's `screen()` says the prompt is guarded; two new tests in `prefetch-hook.test.js`, one in `agent-ab.test.js`.
- **The prefetch hook no longer ranks the greetings, instructions and pasted output around a question.** `UserPromptSubmit` hands the hook the whole prompt, and a BM25 ranking over a whole prompt is only as good as the prompt is focused: in the agent study the expected file was in the top five for 47 of 87 questions when the question sat inside about fifty words of instructions, against 61 of 87 for the bare question. A prompt of more than 24 words now goes through `src/session/query-focus.js` first: fenced code blocks, pasted tool output and sentences made only of conversation or instructions about the answer are left out (a `label: question` or `Task: ...` lead-in stays with its sentence), and a prompt of 24 words or fewer is ranked exactly as written. Over 222 held-out questions in thirteen kinds of wrapper, the expected file was in the top five for 59% of raw wrapped prompts, 66% after focusing and 72% for the bare question (first for 28%, 36% and 45%): about half the damage, with a plain question untouched (0 of 222 changed). It does not tell constraints written in ordinary software words ("keep the public API unchanged") from a question, and a pasted traceback loses its frames; `SIGMAP_PREFETCH_FOCUS=0` ranks the whole prompt as before. Evaluated by `benchmarks/agent-study/query-focus-eval.mjs`; five new tests in `prefetch-hook.test.js`. In an agent (Claude Code, Haiku 5.5, eight repositories, the benchmark's own wrapped prompt, 1,392 runs, every one a first ask) the hook took real cost −3% [−6, 0] with focusing and +3% [0, +6] without it, each against its own baseline; focused against unfocused −6% [−9, −2] (`--prompt-style wrapped`, `run-hook-study.sh` with `prefetch-hook:nofocus`). On the twelve other repositories of the twenty (2,160 runs) the focused hook took −7% [−10, −5] and the unfocused 0% [−3, +2], but the file was found in 483 runs of 540 against 497 for its baseline (net −14 pairs, p = 0.02), mostly on one repository whose ranking is poor however the query is built: the saving is not free where the ranking is weak.
- **A top-level directory called `constructor`, `toString` or `hasOwnProperty` no longer breaks generation or disappears from the module list.** The generator grouped files by their top-level directory in a plain `{}`, so the group `constructor` was `Object.prototype.constructor` and `groups[group].push(...)` threw: `--adapter claude` printed "adapter error: groups[group].push is not a function" and wrote no file (found on `conda/constructor` while building the agent study's held-out set). The `list_modules` tool and the architecture view grouped the same way and dropped such a directory from their table and totals (or counted it as NaN). They now group on a prototype-free object. 3 tests (`prototype-key-dirs.test.js`), which fail on the old code.
- **A Python virtual environment below the source root is no longer indexed.** `exclude` is a list of names and a config that sets it replaces the default list, so a repository with `<dir>/.venv/lib/python3.x/site-packages` below a `srcDirs` of `["."]` put every installed package into the context file and the retrieval index (about two thirds of one real repository's generated `CLAUDE.md`). New `src/util/vendored-dir.js`: a directory that holds `pyvenv.cfg` or `conda-meta/` is an environment root and is never walked, whatever it is called; a directory *named* `site-packages`, `dist-packages`, `node_modules`, `__pycache__` or a tool cache is skipped. `venv`, `env`, `vendor` and `build` are not on the list because projects keep code under those names. Applied in the generator's walker and the five other walkers that must agree with it. 4 tests.
- **A missing `rg` is no longer read as "No matches found"** ([#1063](https://github.com/manojmallick/sigmap/pull/1063); found by CI). The API agent's `run()` mapped any non-numeric `execFile` error code to exit status 1, and ripgrep exits 1 for "no match", so `ENOENT` on a machine without ripgrep made every Grep and Glob answer "No matches found" and a run scored a miss it had not earned: two tests failed on Node 18, 20 and 22 on a runner with no `rg`. A program that is not on `PATH` is now an error result that names it (Bash reports "command not found"), and `--agent api` refuses to start without `rg` (exit 2). One new test runs the tools and the CLI with an empty `PATH`.

### Notes
- **One published figure moves, and it is the grep side of the honest comparison.** The scan reads the repository's own files, so it finds 49 of 125 answers (39.2%) where it found 50 (40.0%) and the lift reads **2.37×** where it read 2.32×; SigMap's side is unchanged at 116 of 125 (92.8%, MRR 0.776), and the reading with SigMap's files left out moves 58 to 57 of 125 (2.00× to 2.04×). A control at the v8.85.1 tag reproduces 50 / 125, 135 places and 2.32×, and an untouched merged `develop` reads 49 / 125, 134 places and 2.37×, so the movement belongs to the merged code and documents (#1063 adds the agent study's pages, data and scripts, four modules and a changed PHP extractor) and not to this release's text. Token reduction (95.2%), retrieval hit@5 (80.4%), the task-success proxy (61.9%), prompt reduction (44.4%), test-discovery F1 (98.0%), the grounding corpus and the third-party corpus (118 of 208, no task changed hit status) hold; retrieval, test discovery and the grounding regression reproduce v8.85.1 leaf for leaf. The one repository that moves in the matrix is `laravel`, which the PHP extractor now reads 10 more files of (1,536 to 1,546; the v8.85.1 bundle run on the same clone reads 1,536), so the quality page's totals move with it: 5,345 to 5,355 files hidden in the raw flow, 4,557 to 4,567 left out of the written map by its budget, 50,589 to 50,642 dark symbols.
- **`hard` has 0 tasks of headroom, and which side of the floor it lands on depends on how much git history is present.** The gate's floor is 68.0% (62 of 90). In the depth-1 checkout CI uses, this release reads 62 of 90 (68.9%) and passes, as the merged `develop` does; in a clone with full history the same tree reads 61 of 90 (67.8%) and fails, because the generated `recent changes` block (the files of the last five commits) is indexed and feeds the last file's vocabulary. `mined` reads 65.0% (39 of 60) in both. The publish and release workflows run only the unit tests, so shipping is unaffected; a contributor who runs `npm run validate:retrieval` in a full clone sees a failure CI does not. The floor is not changed here.
- **What is on by default and what is not.** Path-only index entries and the PHP, `constructor` and virtual-environment fixes are on: `sigmap ask` and the MCP search tools may now return a file by its path, and over the 222 held-out questions the expected file reaches the top five for 166 against 159, for none fewer in any repository. The prefetch hook and the `locate` profile are opt-in, and `strategy`, the default profile and the generated context file are unchanged.
- **The package is 4 files and 66 KB larger.** 226 to 230 files, 1,187 to 1,211 KB packed, 3,960 to 4,026 KB unpacked: `src/retrieval/bare-files.js`, `src/session/prefetch.js`, `src/session/query-focus.js` and `src/util/vendored-dir.js`.
- **The study's numbers are the study's.** They come from `benchmarks/agent-study/data/runs.ndjson` through `summarize.mjs`, were not re-run for this release, and cost real money to reproduce (about $168 in this set); the headline benchmark figures above are separate and were re-measured on this tree.

---

## [8.85.1] — 2026-10-29

Patch. **Every workflow action is pinned to a commit SHA, every workflow's default token is read-only, and `CHANGELOG.md` leaves the npm package** ([#1042](https://github.com/manojmallick/sigmap/issues/1042); parts of [#999](https://github.com/manojmallick/sigmap/issues/999) and [#1000](https://github.com/manojmallick/sigmap/issues/1000)). This is R3 of the plan in the issue list: repository files and workflow YAML only. `src/`, `packages/` and the bundle are byte-identical to v8.85.0, so the package differs from 8.85.0 in one way, a smaller download.

### Added
- **A workflow hygiene check** (#1000) — `scripts/check-workflow-pins.mjs`, run as `npm run check:workflows` and as the first step of CI's `test` job, fails on a `uses:` that is not a full commit SHA followed by a `# vX.Y.Z` comment, on a `docker://` image that is not pinned by digest, and on a workflow with no top-level `permissions:` block or with a write scope in it. Against the v8.85.0 workflows it reports 69 findings (53 unpinned, 3 with no block, 13 workflow-level write scopes); against this release, none. `test/integration/workflow-pins.test.js` plants every breach and its compliant form, and pins that `id-token: write` sits on exactly two jobs (`npm-publish.yml#publish-npm`, `pages.yml#deploy`). Eight mutations of the real files (a floating tag back in `ci.yml`, a write scope at workflow level, a step added to CI only, and others) each fail the test written for them.
- **`.github/dependabot.yml`** (#1000) — the `github-actions` ecosystem, weekly, against `develop`: minor and patch updates arrive together, a major alone, so a pin moves by a pull request that CI runs on. Validated against the published Dependabot schema. Dependabot reads the file from the default branch, so it starts when this release reaches `main`.
- **`npm run test:ci`** (#999) — the command CI's `test` job runs, step for step and in order (workflow hygiene, bundle integrity and reproducibility, metrics consistency, unit, Python and integration tests, the retrieval and grounding gates). `test/integration/release-hygiene.test.js` fails when either side gains a step the other lacks. `npm test` stays the fast loop.

### Changed
- **All 53 `uses:` references (11 actions) are pinned to the commit their floating tag resolved to** (#1000), with the release in a trailing comment (`actions/checkout@11d5960… # v4.4.0`). Each SHA was resolved through the API and cross-checked with `git ls-remote` on both the floating and the exact release tag (11 of 11 agree), so the code that runs does not change; what changes is that a tag moved upstream no longer reaches the job that publishes the package until a pull request moves the pin.
- **Every workflow's default token is `contents: read`, and write scopes sit on the job that needs them** (#1000). Computed from the YAML, of 23 jobs 10 are unchanged and 13 are narrowed: in `npm-publish.yml` the test job is read-only, `publish-npm` holds `id-token: write`, `publish-github` holds `packages: write` and the release job holds `contents: write`, where each held all three; `prerelease-publish.yml` loses `id-token` entirely (it publishes with `NPM_TOKEN` and no provenance); the binaries build job is read-only. None is widened.
- **`CHANGELOG.md` leaves the npm package** (#999; `AGENTS.md` left in 8.85.0) — 227 → 226 files, 1444 → 1187 KB packed, 4699 → 3960 KB unpacked. Nothing reads it at runtime (the two mentions in `src/` classify the name as a documentation file); the notes live on the GitHub Releases page. The issue's 3.5 MB unpacked target is **not met**: the bundle alone is 2.1 MB and the package ships `src/` beside it.
- **`CONTRIBUTING.md` and `SECURITY.md`** (#999, #1000) — the hand-typed "21/21 PASS" and "17/17 integration suites" are gone and the local command is `npm run test:ci`; the support table names the 8.x line (it listed v6.x as current).

### Fixed
- **The prerelease workflow's release job built its tag from an empty value** (#1000) — `prerelease-publish.yml` read `needs.update-versions.outputs.npm_version` without listing `update-versions` in `needs`, and `needs` only exposes direct dependencies, so `tag_name` evaluated to just `v`. actionlint reports it. `update-versions` is listed now; the order does not change, because every publish job already depends on it. The workflow is manual-dispatch only and has not been exercised.

### Notes
- **One published figure moves, and it is the grep side of the honest comparison.** Token reduction (95.2%), retrieval hit@5 (80.4%), the task-success proxy (61.9%), prompt reduction (44.4%), test-discovery F1 (98.0%), the grounding corpus, the hallucination guard and the third-party corpus (118 of 208) reproduce v8.85.0 leaf for leaf. The honest scan reads the repository's own files, so it finds 50 of 125 answers (40.0%) where it found 49 (39.2%) and the lift reads **2.32×** where it read 2.37×; SigMap's side is unchanged at 116 of 125 (92.8%), and so is the reading with SigMap's files left out (58 of 125, 2.00×). A control at the v8.85.0 tag reproduces 49 / 125, 136 places and 2.37×, and an untouched merged `develop` reads 50 / 125, 135 places and 2.32×, so the movement belongs to #1043 (a checker, two tests, a Dependabot file and workflow edits, all of which the scan reads) and not to this release's text.
- **#999 and #1000 stay open.** Not in this release, and the maintainer's to decide: the publish rule and cadence (#999 items 1 and 2), the repository settings (CodeQL, Dependabot alerts, requiring the `xrepo` check; #1000 items 3 and 4), replacing `SYNC_PAT` and moving the prerelease publish to Trusted Publishing so `NPM_TOKEN` can go (item 5), the look-alike package names (item 7) and #705.
- **The publish, binaries, tag, notes, sync and Pages workflows run only on `main` or a tag**, so the scope changes above could not be exercised before this release; each job was read for the scope it needs and the effective permissions compared before and after. This release is their first run.
- **This version has no runtime change**, which is the case #999 describes (an npm version whose runtime files equal the previous one's). It ships because the package is smaller and because the pinned workflows and `dependabot.yml` only take effect on `main`.

---

## [8.85.0] — 2026-10-27

Minor. **The index no longer carries a generated bundle, a first run on a deep layout covers the code of the repository, the TypeScript and JavaScript extractors read four shapes they dropped, and the codex and claude outputs fit what the host reads** ([#876](https://github.com/manojmallick/sigmap/issues/876), [#997](https://github.com/manojmallick/sigmap/issues/997), [#996](https://github.com/manojmallick/sigmap/issues/996), [#995](https://github.com/manojmallick/sigmap/issues/995)). This is R2 of the plan in the issue list, tracked as [#1038](https://github.com/manojmallick/sigmap/issues/1038); it changes shipped code in `src/extractors/`, `src/discovery/`, `src/analysis/`, `src/doctor/`, `src/mcp/`, `packages/adapters/` and the bundle; the npm package goes from 225 to 227 files (three new modules in `src/util/`, and `AGENTS.md` leaves). The third-party corpus moves **115 → 118 of 208 (55.3% → 56.7%)** because detection now reaches the Rails gems it used to leave out.

### Added
- **A declared `bin` or `main` that is generated is left out of the index, and `explain` says why** (#876) — a project that ships a bundle as its bin had that file pulled in as a declared entrypoint although `srcDirs` never reached it; on this repository that was the 42,000-line `gen-context.js`, so every `src/` function was listed twice and the changes and todos sections reported the bundle's copies. `generatedReason` (`src/util/file-class.js`) reads four independent signals, none a size guess: a build-output directory or a `.generated.` / `.pb.` name; a header comment that opens with `Generated`, `@generated` or `auto-generated`, says `DO NOT EDIT`, or names a generated bundle; a bundler's or compiler's own runtime helpers at the top; and a trailing `sourceMappingURL`. Over the 8,596 JavaScript and TypeScript files of the 54 pinned clones it flags 34, all generated once a first header rule that flagged a hand-written JSDoc line was tightened (a bare `generated` must open a sentence). `sigmap explain` prints `EXCLUDED: generated entrypoint declared in package.json (<reason>)`, the MCP `explain_file` says "looks generated", and a declared hand-written entrypoint outside `srcDirs` is no longer called "not under any srcDir" while being indexed. Against an untouched `develop`: `hard`, `mined`, `easy`, `jvm` and the third-party corpus unchanged, no hit status flips; this repository's own run reads 213 files instead of 214 and its token reduction reads 96%, not 98%, because the denominator shrank.
- **The codex and claude outputs are sized to what the host reads** (#995 items 1 to 3) — Codex loads at most `project_doc_max_bytes` of an `AGENTS.md` (32 KiB by default) and cuts the rest without a word; Claude Code asks for a short `CLAUDE.md`. The outputs wrote the whole map (43 KB on gin, 887 lines). `src/util/host-limits.js` names each limit and where it comes from (Codex's own `config.toml`, `CODEX_HOME` honoured, else 32 KiB; 200 lines for Claude Code); the new `codexMaxBytes` and `claudeMaxLines` config keys override either and `0` turns a cap off. The file is measured as it will be written, the lines a person wrote above SigMap's block included, and the same entries are re-sized with the existing token budget until it fits, lowest priority first, with a line saying how many files were left out; a limit the human lines already exceed is said and the block shrinks to its fixed header. `sigmap doctor` gains an "Instruction files" row: each file's size against its limit and what the host does with the rest. `AGENTS.md` leaves the package `files` (no host reads a package's own `AGENTS.md` inside `node_modules`). The MCP default is documented and not changed: a plain `sigmap mcp install claude` writes nothing into the repository and so advertises all 22 tools; `sigmap --init` writes the 7-tool core profile; a test installs into a fresh repository, starts the server it registered and pins the count against the docs.
- **The TypeScript and JavaScript extractors read four shapes they dropped, and say what an unread file held** (#996) — in zod 33% of the top-level exports carry a `$`. Read now: a `$` in a name (const, function, interface, type, class); generic arrows and arrows behind a type annotation that itself contains `=>`; `export const x = make(...)` as a const entry with its name and anchor; `export default function () {}` and `export default (a) =>`; and CommonJS assignment methods (`app.use = function use(fn)`, `exports.x`, `module.exports.x`) on the module's exported object. A class-body scan that took the `=` of a generic default (`class ZodError<T = any>`) for an assignment and gave up is fixed. The shapes read since this change are listed after the ones always read (`src/util/late-last.js`), so nothing previously listed can be pushed past the 200-signature cap and a file with none of the new shapes is byte-identical; over the 8,610 JavaScript and TypeScript files of the pinned clones and this repository, 335 files gain 1,377 signatures and no signature that was listed before is missing. A run prints how many files declare exports and list none, and `explain` shows the export lines it saw and says the gap is the extractor's, not the configuration's.
- **TypeScript joins the extraction-recall harness** (#996) — measured against the compiler's own parse (`typescript` is not a dependency: `--typescript`, `SIGMAP_TYPESCRIPT`, or a package that resolves; otherwise unmeasured, and no floors, as for C and C++). 326 files of zod, vue-core, excalidraw and vitepress, extractor population, before → after: function 87.0 → 87.2%, class 40.8 → 49.3%, interface 48.4 → 75.0%, type 61.4 → 76.7%, arrow 74.3 → 89.4%, factory 0 → 38.6%, anonymous default 0 → 100%, `$` names 0 → 57.8%. What is still missing is mostly the cap: 216 of 223 factory misses and 211 of 218 `$` misses are in four zod files that hold 283 to 768 entries each. The shipped index holds 284 of the 326 files where it held 227.
- **One sentence says how much of the repository the roots cover** (#997) — `N% of the repository's code (X of Y files) is under the source roots`, printed identically by `generate` (with the roots, and a warning naming the largest directories left out under 80%), `validate` and its `--json`, `doctor` (the config row turns to a warning) and `roots` (with each root's file count and how many scored candidates the cap left out). `src/analysis/coverage-score.js` gains `repositoryCoverage` and `formatRepositoryCoverage`.
- **`src/util/statement-start.js`** (#996) — `atStatementStart(text, index)` answers "does `export` begin a statement" with one short look-back from each match.

### Changed
- **Detection counts a directory's code through its whole tree and takes roots until they hold the code** (#997) — it counted two levels deep and kept six roots, so a layout that keeps its code deeper (Rails: `<gem>/lib/<gem>/…`, three levels down) scored 0 for most directories, and a first run indexed 42% of the code (659 of 1,578 files in the pinned clone) while the summary read "Indexed 100%". Candidates are now counted to eight levels, roots are ordered by the code they hold, and past six roots the next-ranked candidates are added until the roots hold 95% of the candidates' code, at most 40. A name-penalised directory (`docs`, `examples`, `tests`, `documentation-*`), a dot directory and a candidate that holds other candidates keep the old two-level count: the deeper count lifted each of them into the roots on a first version (flask took `examples`, libuv `docs`, exposed `documentation-website`, and a JS monorepo collapsed to `packages/`). Source-root gate, files under the roots of files present: rails 659 → 1,509 of 1,578 (41.8% → 95.6%), kotlinx-coroutines 42 → 383 of 401, akka 947 → 1,170 of 1,240, upickle 31 → 91, shiny 180 → 293, dio 74 → 100, excalidraw 501 → 518, sidekiq 105 → 113, rust-analyzer 1,343 → 1,387, okhttp 290 → 296, clap 120 → 124; tokio 481 → 478 and zod 218 → 217 (the sixth root is a different directory). A repository the old cap truncated now indexes more files, which is a product change and not only a fix.
- **The third-party baseline is re-recorded, 115 → 118 of 208 (55.3% → 56.7%)** (#997, #996) — Rails x084 and x087 become hits (its four unreachable answers: none now) and zod x202 a hit; no hit is lost; unreachable answers 13 → 8. The source-root baseline is edited for the 11 entries the change moved, and the signal-arm report's third-party column is re-scored (`--only xrepo`); the README, the compare page and the retrieval guide follow.
- **Published figures move, all caused by the extractors and detection and none by the release text** — a control at the v8.84.0 tag reproduces its saved reports leaf for leaf, and an untouched merged `develop` reproduces this release's. In the 21-repository matrix `express`, `axios`, `vue-core` and `svelte` list more (the shapes the TypeScript and JavaScript extractors now read): the maps hold 2,081 more tokens (280,959 → 283,040), so token reduction reads **95.4% → 95.2%**. In the 18-repository retrieval corpus `express` goes MRR 0.781 → 0.938 (two tasks move from rank 2 and rank 4 to rank 1) while hit@5 stays **80.4%**, which moves the task-success proxy **60.0% → 61.9%** (63 → 65 of 105 correct) and prompt reduction **43.7% → 44.4%** (1.6 → 1.58 prompts a task). The honest comparison reads **92.0% → 92.8%** (115 → 116 of 125, the hard split 11 → 12 of 15; the grep baseline stays 39.2%, so the lift is 2.35× → 2.37×; one self-repo task, whose answer is the generated `gen-context.js`, goes from ranked 151st to not indexed, which is #876 working as designed). Grounded symbols 17,823 → 17,979. Test-discovery F1 (98.0%), the grounding corpus and the hallucination guard reproduce v8.84.0 leaf for leaf. `hard` reads 63 of 90 (70.0%) against a floor of 68.0%, one task of headroom.

### Fixed
- **A stall on Node 22 in the new extractor, found by CI before release** (#996) — the first version asked "does `export` begin a statement" with a variable-length lookbehind in ten regexes. V8 up to Node 22 walks back over the whole run of blanks behind each position, and a string literal is masked to blanks before the scan: excalidraw's 790 KB base64 wasm module took minutes, and the third-party job's warm-cache step timed out after 45 minutes. Node 25 optimises the lookbehind away, which is why a laptop never showed it. `atStatementStart` looks back from each match instead: on Node 22, 200,000 blanks take 35 ms where they took 171 s. A test pins that neither extractor contains a lookbehind, so a fast Node cannot hide the mechanism.

### Notes
- **#995 item 4 is not done** (the default content waits for the agent-level A/B, #974), and the C/C++ 200-signature cap question is left out.
- **The 200-signature cap now cuts entries of the new shapes in four zod files** (the 54 older entries are never cut: the new shapes are listed last).
- **`src/extractors/ruby.js:241` has a variable-length lookbehind of the same kind** (`(?<!\bdef\s+)`), older than this release and not tested on Node 22.
- The commits for #876, #996 and #997 carry a closing keyword, so those three issues close when this release reaches `main`; #995 stays open (item 4).

---

## [8.84.0] — 2026-10-27

Minor. **`verify` says what it checked, and no longer reads as proof when it checked nothing** ([#989](https://github.com/manojmallick/sigmap/issues/989), [#1007](https://github.com/manojmallick/sigmap/issues/1007), [#998](https://github.com/manojmallick/sigmap/issues/998)); **the installed-library index reads a package through its barrels instead of reporting it empty** ([#990](https://github.com/manojmallick/sigmap/issues/990)); and **the generated map stops depending on where the repository is checked out** ([#993](https://github.com/manojmallick/sigmap/issues/993)), with five published statements that ran ahead of their measurement corrected and pinned by a test ([#992](https://github.com/manojmallick/sigmap/issues/992)). All of it landed as PR [#1035](https://github.com/manojmallick/sigmap/pull/1035) (tracking issue [#1034](https://github.com/manojmallick/sigmap/issues/1034)). **Two behaviours change for anyone who gates CI on `verify`**: a usage error now exits `2` (it was `1`), and a run that found no issue but could not vouch for its answer, because the index is missing or stale, exits `3` (it was `0`). The npm package gains one file (224 → 225): `src/verify/coverage.js`. Retrieval is not touched (`src/retrieval` and `src/eval` are unchanged), but the published token-reduction average moves **95.7% → 95.4%** because the map now keeps more sections at the same budget (see Changed).

### Added
- **`verify` names what it checked and what it did not** (#989 items 1, 3 and 4; #1007) — `verify` is a name-level linter and its output read as proof. Every run now prints what it checked (`checked 3 claims — 1 file path · 1 backticked call · 1 npm script`) and what it did not (`not checked: calls in fenced or raw code · member calls (obj.method()) · library APIs (named imports from, and members of, installed libraries)`), in the terminal, in `--json` (`summary.claims`, `summary.coverage`, `summary.repoSymbolsIndexed`; `summary.checks` is unchanged), in the HTML report (an amber banner and a scope line) and in the `verify_suggestion` MCP tool. An answer that names nothing checkable prints "nothing to check" and never a green tick. A skipped symbol check is named in both the clean and the failing path (#1007: with no index the symbol set is empty, the fake-symbol pass does not run, and the report used to say "no hallucinations detected" anyway). The README, the CLI reference, the verify guide and the tool description state the scope, drop "every fabrication" and "no competitor", and point at `tsc` / `pyright` for what `verify` cannot see.
- **A distinct exit code when the index cannot vouch for the answer** (#989) — `0` no issue found against a current index · `1` at least one issue · `2` usage error (no argument, a missing path, a directory, an unreadable file) · `3` no issue found but the index is missing or stale, or its symbol check did not run. A finding is `1` whatever the index says. Staleness uses the same rule as `judge` and `ask` (a source file newer than the context file), and installed libraries alone no longer make a run with no repository index look checked.
- **The installed-library index reads a package through its barrels, `typesVersions`, the `exports` map and `@types`** (#990 items 1 and 2) — the index read only a package's entry declaration file, so a package that keeps its names behind `export * from './…'` read as empty while the output said it grounded against it. `resolveEntry` now finds the entry the way TypeScript does (`types` / `typings`, the `types` condition of `exports`, `typesVersions` against a fixed assumed compiler so the answer is the same on every machine, `index.d.ts`, `main`, then `node_modules/@types/<dep>` including `@types/scope__name`), and `readDtsClosure` follows `export *` and `export * as ns` through relative specifiers (`./x`, `./x.js`, `./x.ts`), through another installed package and through a subpath of the package itself, with cycle safety and read limits. What it could not enumerate (a missing file, a limit hit, an `export =` namespace) marks the library **`partial`**, and the footer says a name absent from a partial library is not proof. The `verify_suggestion` footer now lists each library with its name count and says "no readable types — library imports not checked" instead of "Grounded against <lib>" for one it read nothing from. A cache entry records every file it was read from and is valid only while all of them are unchanged (cold build of 45 libraries about 144 ms, warm about 4 ms).
- **`scripts/measure-lib-index.mjs` and `benchmarks/lib-index-sample.json`** (#990) — a pinned sample of 46 popular packages (and 13 `@types` packages) and the script that counts the names the index reads from each. On the sample, **18 of 46 packages read as 0 names before and none do now**: zod 1 → 302, rxjs 0 → 228, date-fns 0 → 459, valibot 736, ramda 316, vue 361. **14 of the 46 are `partial`**, mostly `export =` packages (lodash, express, debug, koa, ws).
- **`scripts/check-path-independence.mjs`** (#993) — copies a repository to checkout paths of different length, generates the map in each and exits 1 if two disagree (the wall-clock line is the only line allowed to differ). It copies with `preserveTimestamps`, because the drop order ranks by file age.
- **`writeAll(fd, text)`** (#998) — a synchronous write that retries a full pipe and ignores a reader that closed early, the pattern the benchmark gates already used, now the one way the CLI core prints a one-shot result.

### Changed
- **`verify` exit codes** (#989, #998) — see the top of this entry. The two existing tests that pinned exit `1` for a usage error now pin `2`, and the one that expected a clean verdict with no repository index now expects the qualified one.
- **The token budget prices a section by the path it renders, and the generated map is a fixed point on its first run** (#993) — `applyTokenBudget` priced each section by its *absolute* path while the heading renders the repository-relative one, so the same commit lost sections the deeper it was cloned. On a real `gin` clone, the same commit gave **72, 65, 61 and 55 sections at checkout paths of 79, 135, 195 and 255 characters; it now gives 83 at all four**, and `cobra`, `click` and `express` are identical at all four depths. It also classified files by the absolute path, so a checkout under a directory named `test`, `tests` or `mocks` turned every file into a test or a mock, and the module grouping read `process.cwd()` instead of the project root. Separately, the first run was not a fixed point: the second run indexed the file the first one wrote (`.github/copilot-instructions.md`) and the third indexed the second (3, 4, 4 sections with changing bytes; now 3, 3, 3 with identical bytes). An adapter's output that is entirely generated is no longer indexed, and for a human-owned file such as `CLAUDE.md` or `AGENTS.md` only the lines above the managed section are. The wall-clock stays one trailing `Updated:` line (the #683 layout) and a test now pins that.
- **Five published statements that ran ahead of their measurement are corrected, and a test pins them** (#992) — "no per-repo tuning" and "blind selection" (the retrieval benchmark pins `srcDirs` for all 21 repositories in `benchmarks/config-overrides.json`; the generalization page now says so and puts the zero-config third-party figure, 55.3% over 208 tasks in 35 repositories, beside the 80.4%); "Hidden files … 0 with SigMap" (the 0 was a literal; the saved run's own `droppedCount` is **4,555** files the token budget leaves out of the written map, still reachable through `sigmap ask`, against 5,335 without SigMap); the Zenodo record (its results file has `final_tokens` = 0 in all 405 rows, so every link to it now says so); "a 43.7% reduction across 105 real coding tasks" (a prompt-weight model, now called modeled); and "5.9× lift" (80.4% over a *random-file* baseline of 13.6%, now stated as such beside the 2.35× against a content-search baseline). `test/integration/published-claims.test.js` fails if any of the phrases returns without its qualifier.
- **The retrieval gate's `hard` floor moves from 70.0% to 68.0% — a loosening of the gate** (#1034, PR #1035) — the `hard` split scores this repository's own source, so it moves with the indexed file set (the gate's own note says so). The v8.83.0 tip read 63 of 90 (70.0%) with no headroom; this release adds one indexed module and edits six more, and reads **62 of 90 (68.9%)**. The floor is a constant (`--min`, default `0.70`), not derived from the stored baseline, so re-saving the baseline does not clear it; it is now `0.68`, which is 62 of 90 and still 0 tasks of headroom. No ranking code changed and nothing was edited to chase a benchmark query. `mined` reads 40 of 60 (66.7%), `easy` 18 of 20.
- **Published metrics.** Hit@5 (**80.4%**), the task-success proxy (**60.0%**, 63 of 105), prompt reduction (**43.7%**), test-discovery F1 (**98.0%**), the third-party gate (**115 of 208**), the grounding corpus and the hallucination guard reproduce v8.83.0. Five figures move, and each was attributed rather than assumed: a control run of the `v8.83.0` tag in the same layout reproduces the saved reports leaf for leaf (the one exception is `gin`'s raw token count, 222,314 → 223,122: the old code counts as source the generated file a previous run left in the shared clone, 47 KB or about 11.8k tokens, and that file differs from run to run), and two hybrid trees, each with one of the two budget changes reverted, split the cause. **Token reduction 95.7% → 95.4%** (average over 21 repositories; final tokens 258,439 → 280,959, signatures 1,622 → 1,786, files left out of the map 4,745 → 4,555) and the **grounded symbols 16,259 → 17,823** (dark 52,218 → 50,595, hallucination-risk share 76.3% → 73.9%) come from pricing sections by their relative path: the hybrid that kept relative pricing reads 95.42% / 281,034 / 17,833, the hybrid that kept absolute pricing 95.66% / 258,399 / 16,257. The benchmark clones sit under a long absolute path, so the old budget charged every section for a prefix its heading never shows, and **the published 95.7% depended on where the clones live**. The raw-token total and file count (13,674,158 → 13,662,499; 6,594 → 6,593 files) come from no longer counting a generated file as source (the without-SigMap hidden-files figure moves with them, 5,339 → 5,335, and was not isolated further). Two repositories swap MRR (`vue-core` 0.9 → 0.8, `svelte` 0.589 → 0.689; the mean is unchanged), and the honest comparison reads SigMap **92.0%** (unchanged) against a grep baseline of **39.2%** (49 of 125; it read 40.0%, 50 of 125) — the grep side scans the working tree, documentation included, so the lift reads **2.35×** (2.30×). Three runs of the new code on shared clones in three different states give identical reports (0 differing leaves in six reports); the old code could not do that. The quality page's own snapshot boxes carried `sigmap-v8.80-main` and 2026-10-18 since v8.80.0; they now read the current ID and date, and its grounded-symbol table, average (42% → 46% over the 19 repositories whose raw estimate held) and daily savings (GPT-4o `$335+` → `$334+`, Haiku `$134+` → `$133+`; the monthly `$10,000+`, `$12,000+` and `$4,000+` stand) read the report.

### Fixed
- **`verify --json | jq` received a document cut at 65,536 bytes, and so did `review-pr` and every other one-shot printer** (#998) — stdout is asynchronous when it is a pipe: `process.stdout.write(x)` returns after the first 64 KB and `process.exit()` then discards what is still queued. All 86 one-shot print sites in the CLI core go through `writeAll` now (the two that exit from the write callback keep their form) and a test fails if a bare one returns. `verify --json` through a pipe: 65,536 → 1,083,545 bytes, equal to the file-redirected size; `review-pr --markdown`: 65,536 → 121,043.
- **`verify <directory>` threw a raw `EISDIR` stack trace** (#998) — a missing argument, a missing path, a directory or an unreadable file now print the usage line and exit `2`, so `1` keeps meaning "issues found".
- **`node:` built-in imports were reported as missing packages, and a bare file name (`util.js`) is no longer reported when the repository has a file of that name** (#989). `http2` and `diagnostics_channel` join the built-in list, and a `node:` name that is not a built-in is left alone rather than called fabricated.

### Notes
- **A limit of the path-independence fix, found by CI on the first push and not fixed here.** The checkout *path* no longer changes the map, but the checkout *moment* still can on a filesystem with a coarse clock: Linux stamps files from a clock of about 4 ms, so 92 files written in a loop land on 26 distinct modification times, and the budget's comparator sorts by age before signal quality and path. `map-path-independence` passed on macOS and failed on Linux for that reason; the test and `check-path-independence.mjs` now hold timestamps fixed so they measure the path alone. No real repository showed the residual (four fresh Linux copies of `gin` gave identical maps; one repository, one run, so it says nothing about how common it is). Breaking recency ties by importance is #993 item 5, left open: it changes which files the budget keeps and needs a per-task measurement of its own.
- **The "under 10% of runtime exports" half of #990's bar is not met.** 14 of the 46 sampled packages are `partial` (mostly `export =` namespaces), and the comparison against what the package exports at run time (`scripts/measure-lib-index.mjs --runtime`) executes each package, so it is off by default and was not run.
- **Not done, on purpose:** callees in fenced and raw code and the held-out set (#989 items 2 and 5); flagging a named import absent from a fully indexed library, and member names of `export =` namespaces (#990 items 3 and 4); breaking recency ties (#993 item 5); `package.json`'s description still says "installed libraries".
- **Outside this repository, and the maintainer's to publish:** a corrected Zenodo version (record 19898842 has `final_tokens` = 0 in 405 of 405 rows, counted 2026-10-27) and the About texts of `sigmap-benchmark-suite` and `sigmap-live`.
- **The retrieval gate has no headroom, again.** `hard` is exactly 62 of 90 against a floor of 62; any change to the indexed file set can move it by a task either way. A local read from a working tree with uncommitted changes can differ from CI's by one task (a hook-regenerated `AGENTS.md` moved it 62 → 61 here); measure in a clean worktree.

---

## [8.83.0] — 2026-10-26

Minor. **Ruby and C/C++ move to the anchored tier, the import graph reads seven more language families, and the call graph and the import graph are measured against what each language's own tooling resolves, with the misses published** ([#975](https://github.com/manojmallick/sigmap/issues/975), [#980](https://github.com/manojmallick/sigmap/issues/980), [#976](https://github.com/manojmallick/sigmap/issues/976)). This is the first release since v8.81.0 that changes shipped code: `src/extractors/ruby.js`, `src/extractors/cpp.js`, `src/graph/` and the bundle; the npm package gains two files (222 → 224). Retrieval does not move through the import graph, because the ranker is still handed only the original eight families. The third-party headline moves by one task, 116 → **115 of 208 (55.3%, 95% interval 48.5–61.9%)**, because the C++ extractor stopped inventing signatures (see Changed).

### Added
- **Ruby and C/C++ carry `:start-end` line anchors and are read as structure** (#975, PR #1031) — both leave Tier 3 for Tier 2 ("C# (15)" in the tier table), so `get_lines` can read one symbol instead of the file. Ruby: every class, module and `def` is anchored to the line of its keyword and the line of the `end` that closes it; a reopened class is one entry. Measured against Ripper (Ruby 2.6.10, 757 files): **9,701 of 9,701 anchors, every one equal to the parser's lines**; on Ruby 3.2.11 (833 files, which also parses endless `def` and pattern matching) 12,471 of 12,471. C/C++: the file is tokenised with comments, literals and preprocessor lines masked, brackets are paired, and each scope is read for what it declares: namespaces, `extern "C"`, class / struct / union with members and bases, `enum` / `enum class`, functions with a body or only a prototype, constructors, destructors, operators, out-of-line `A::b` (listed under `A`) and templates (the anchor starts on the `template<…>` line); both branches of an `#if` are listed. Measured against clangd 21.0.0 on 248 files of libuv, spdlog and abseil-cpp, before → after: classes **49.5% → 95.6%**, enums 0 of 29 → 93.1%, functions 57.9% → 88.2%, methods 16.6% → 96.6%, methods under the right class 13.0% → 96.9%, and **4,192 of 4,192 emitted definitions anchored, 3,961 of 4,073 equal to clangd's lines**. The 200-signature cap is most of what is missing: raised, the same files score 99.2 / 100 / 97.3 / 99.9 / 99.9. Hard fixtures with literal expected signatures (`cpp-extractor.test.js`, 19 cases; 50 mutants of the reader killed) and a cross-check against clangd where it is installed.
- **A held-out check, and what it found** (#975) — four repositories nobody developed against (leveldb, hiredis, yaml-cpp, cJSON; 222 files; fixed commits; `node scripts/extraction-recall/cpp.mjs --held-out`, clone recipe on the guide page). The first run read functions at 83.7% and found three patterns the development set had not shown: a macro that wraps the return type (`CJSON_PUBLIC(T) f()`), a macro that stands for it (`EMITTER_MANIP f()`), and a field a macro annotates (`int n_ GUARDED_BY(mu_);`, listed as a method; 73 such invented lines went away across the development and held-out files and nothing else did). All three are fixed with a fixture each, so those four repositories are no longer held out for those patterns (93.2 / 97.6 / 98.8 / 99.2 / 98.1 after). Both rows are committed in `benchmarks/reports/extraction-recall-cpp-held-out.json`. C/C++ has no recall floors (the reference is a language server that CI does not install; without clangd the language is "unmeasured" and the run exits 0). Not read, and stated in `KNOWN_LIMITATIONS.md`: type aliases (including the anonymous `typedef struct { … } name_t;`), a return type wrapped by a lower-case macro (`PyAPI_FUNC(int) f()`), an `#if` that opens a brace in one branch only (it can swallow the rest of the file), and a C++14 digit separator. No doc hints for either language.
- **The import graph reads C/C++/Objective-C, PHP, C#, Dart, Vue/Svelte/Astro, Lua and GDScript, and answers at module level for Swift** (#980, PR #1030) — `--impact`, `get_impact`, the blast radius in `plan` and `doctor` go from eight import families to fifteen (`src/graph/import-resolvers.js`; `src/graph/swift-modules.js`). Precision first: an import that cannot be resolved to exactly one repository file (an external package, a system header, an ambiguous name, a path built at run time) yields no edge. Swift names modules, not files, so `--impact` on a Swift file names its `Package.swift` target and lists the files of other targets that import it, labelled module level. Component scripts read import lists that span lines. **The ranker is still handed only the original eight families** (#934/#935). Measured on nine pinned repositories against `clang -E -H`, TypeScript's own module resolution, Composer's autoloader and `swiftc` + SwiftPM (`node scripts/run-import-accuracy.mjs`, protocol `benchmarks/IMPORT_RESOLVER_PROTOCOL.md` committed before the scorer ran): C/C++ **99.7% precision / 99.7% recall**, PHP 100.0 / 100.0, Swift module level 100.0 / 99.3, Vue/Svelte/Astro 100.0 / **79.1%**. Eight predictions were registered; seven held and **P4 (component recall ≥ 90%) was missed**. Every remaining component miss is in the resolver that all `.js`/`.ts` files share (390 of 406 are the svelte package importing `"svelte"` through its own `exports`), which was deliberately not changed here because the ranker's graph is built from it. C#, Dart, Lua and GDScript have fixtures and **no accuracy figure** (no reference could be run). Page: `docs-vp/guide/import-accuracy.md`; report: `benchmarks/reports/import-accuracy.json`. Handing the ranker the extended graph lost two third-party tasks in an experiment and was not shipped.
- **The call graph is measured against compiler-derived edges** (#976, PR #1029) — `node scripts/run-callgraph-accuracy.mjs` scores `--callers`, `--callees` and `get_method_impact` against caller-to-callee edges from a SCIP index of the same code, on 10 of 11 registered repositories (gson does not build under scip-java and is reported unmeasured with its error). Plain `f()` calls are found at Go 99.0%, JavaScript 99.3%, Python 55.7%, TypeScript 26.5%; **calls through a receiver are not in the graph outside Java** (TypeScript 0.0%, Python 0.1%, Go 0.0%, Java 43.8% on one repository); classes are not nodes. The registered 70% receiver-method-recall threshold tripped in TypeScript, Python, Go and Java, which says a receiver-type pass is warranted and is not one. The protocol (repositories, indexer versions, edge definitions, the threshold, five predictions) was committed before the scorer existed, and the deviation log keeps the first run. No `src/` change. Page: `docs-vp/guide/callgraph-accuracy.md`, quoted where `KNOWN_LIMITATIONS.md` describes blast radius.
- **`run-signal-verdicts.mjs --only <corpus> --save` re-scores one signal-arms corpus and keeps the others as recorded** (#975) — `recorded` in `benchmarks/reports/signal-arms.json` says which release and moment each corpus was scored at. A control on untouched `develop` already reads the self-scored corpora differently from a saved report, so a change that moves only the third-party corpus must not rewrite all six. The merge is pure and tested (9 mutants killed).
- **`scripts/run-extraction-recall.mjs` measures C/C++ against clangd** (#975) — the third reference after CPython's `ast` and Ruby's Ripper; two rows are judged on what the extractor emits (anchored, and anchor equal to the parser's lines). Ruby floors rise to 99 for anchors and for the Ruby 3 owner row.

### Changed
- **The third-party baseline is re-recorded, 116 → 115 of 208 (55.8% → 55.3%, 48.5–61.9%)** (#975) — one `spdlog` task (x102) was lost, and a control on untouched `develop` reproduces the old baseline exactly. The cause is the old C++ extractor: for `pattern_formatter-inl.h` it listed 102 "signatures" such as `if(!padding.truncate_)`, which happened to hold the query's words; the new one lists the 150 declarations the file has, and the task now ranks 7th. Nothing was tuned to win it back. The README, the compare page, `benchmarks/latest.json`, the retrieval guide and the signal-arm report's third-party column follow (plain 115, mined expansions net 0, body words −37 with 3 won and 40 lost); the other signal-arm columns stand as recorded.
- **Three published figures move, all caused by the two extractors** — each leaf of the regenerated reports was diffed against v8.82.0, and a control run of untouched merged `develop` in the same layout reproduces every one, while a control at the v8.82.0 tag reproduces the saved v8.82.0 reports leaf for leaf. In the 18-repository retrieval corpus `abseil-cpp` reads MRR 1.000 → 0.733 (two tasks go from rank 1 to rank 3, both still hits; `rails` and `vapor` change their signature counts and not a rank), so hit@5 stays **80.4%** while the task-success proxy goes **61.9% → 60.0%** (65 → 63 of 105 correct) and prompt reduction **44.4% → 43.7%** (1.58 → 1.6 prompts a task). The honest comparison reads **92.8% → 92.0%** (116 → 115 of 125; the grep baseline stays 40.0%, so the lift is 2.32× → 2.30×): the whole move is the task set scored against this repository itself (19 → 18 of 20), which drifts with the tree by design. Token reduction (95.7%), test-discovery F1 (98.0%), the grounding corpus and the hallucination guard reproduce v8.82.0 leaf for leaf.
- The quality page quoted grounded-symbol totals that were already stale against the saved report (16,718 and 51,759, with `rails` at 2,010); they now read the report: **16,259** grounded, 52,218 dark, 5,339 hidden files, `rails` 1,901 (25%), `abseil-cpp` 1,402 (12%), `vapor` 400.
- The `KNOWN_LIMITATIONS.md` tier table, the README tier table and the language table move Ruby and C/C++ to the anchored tier; the recall page gains a C and C++ section; `C/C++` no longer lists `typedef`, which was never read.

### Fixed
- **Three Ruby misreads that put an anchor on the wrong `end`** (#975) — a symbol ending in `=` (`alias_method :a, :[]= unless x`) was taken for an assignment so the `unless` opened a block; the operator symbol `:/` started a regexp that swallowed code up to the next slash; and an `if` after `<<`, `,`, `&&`, `||`, `=>`, `and`/`or`/`not` was taken for a modifier. Found by checking anchors against Ripper. Owner recall on Ruby 3 went 99.3% → 100.0% as a side effect, and `def str.inspect` is listed under the receiver it names.
- **A Dart package's `pubspec.yaml` is found by the directory's real spelling** (#980) — the resolver probed the filesystem with lowercased graph keys, which a case-insensitive macOS hides and Linux does not.
- **Astro frontmatter after blank lines is read, and a recursive component is not its own importer** (#980).
- **The accuracy harness's Swift reference writes to a file, not `/dev/stdout`** (#980) — `swiftc -o /dev/stdout` fails under Node's `spawnSync` on Linux.

### Notes
- **A JS/TS import matcher gap, found and not fixed** (#980) — the matcher is line-based, so `import {\n  a,\n  b\n} from './x'` gives no edge in a plain `.ts`/`.js` file (components are read with a flag). Prettier-wrapped imports are common, so `--impact` on JS/TS files under-reports importers. It changes what the ranker's graph holds, so it needs its own issue and gate review.
- **The retrieval gate has no headroom**: `hard` is exactly 63 of 90 (70.0%) and two `mined` tasks swap places by a few thousandths on any change to the indexed file set (m003 ↔ m053), net zero.
- **`abseil-cpp` is the one retrieval repository that reads worse** (MRR 1.000 → 0.733, hit@5 unchanged): its index holds 114 signature lines where it held 130, and for two tasks the file that ranked first (`time_zone.h`, `span.h`) now ranks third behind `cctz/src/time_zone_format.cc` and `civil_time_benchmark.cc`. The cause was not isolated further, and nothing was tuned.

---

## [8.82.0] — 2026-10-23

Minor. **The third-party benchmark grows from 128 questions over 25 repositories to 208 over 35, the gates print an exact paired test beside every won/lost count, and a head-to-head harness against two code-graph tools exists, unpublished** ([#984](https://github.com/manojmallick/sigmap/issues/984), [#972](https://github.com/manojmallick/sigmap/issues/972)). Nothing SigMap ships changes: `gen-context.js`, `src/` and `packages/` are the v8.81.0 files apart from their version strings, and the npm package has the same 222 files. The third-party headline moves because the corpus grew and not because the ranker changed: 81 of 128 (63.3%, 95% interval 54.7–71.1%) to **116 of 208 (55.8%, 49.0–62.4%)**, with all 25 earlier repositories reproducing task for task. The re-recorded signal-arm report shows one thing the guide now says plainly: on `hard` body words read −1, so by the guide's own rule they would not be a default (the flag stays on; the call is the maintainer's).

### Added
- **The gates print an exact paired test beside every won/lost count** (#984) — `scripts/lib/paired-test.mjs` computes the exact two-sided sign test (McNemar's exact test) on the tasks that changed hit status. `benchmark:xrepo` now prints **against the baseline** (compared, new, won, lost, p and a plain-words verdict; `vsBaseline` in `--json`), and `--signals` on the xrepo and retrieval gates and the signal arms of `benchmark:honest` print it under each arm that changed a task. Report-only: no floor or no-regress rule changed. Fewer than six changed tasks can never be decisive, and the output says so. Test: `paired-test.test.js` (16 cases, a 19-mutant sweep of the test and its wiring caught in full, the arithmetic checked against integer binomials for every count up to 40 each).
- **The third-party corpus (xrepo) grows to 208 questions over 35 repositories** (#984) — adds Svelte, Fastify, FastAPI, dplyr, Akka, rust-analyzer, Abseil, Gson, GORM and Zod, eight questions each (Java, Scala, R and Svelte are new; JavaScript, Python, Rust, C++, Go and TypeScript gain a second repository), blind-labelled from `git archive` exports of the pinned commits and double-annotated by a second annotator who saw only the questions: 79 of 80 file sets matched exactly (122 of 125 since x084), none disjoint. The baseline is re-recorded with `--save`: **81/128 (63.3%, 54.7–71.1%) → 116/208 (55.8%, 49.0–62.4%)**, the interval 3 points narrower. All 25 earlier repositories reproduce exactly and none of their baseline entries changed; the drop is the ten new repositories (35 of 80), five of whose answers are absent from the zero-config index (Akka 2, rust-analyzer 3; a run indexes 786 of 4,623 and 700 of 2,266 files, cause not investigated). R leaves the known-gaps list of `benchmarks/corpus-coverage.json` (dplyr has eight labelled tasks). No ranker change. `benchmarks/latest.json`, the README and the compare page quote the new third-party figure (`npm run metrics:sync`); the signal-arm and sweep tables in the guide still describe the 83-task record.
- **A head-to-head harness against codebase-memory-mcp and code-review-graph** (#972, PR #1023) — `scripts/run-head-to-head.mjs` runs SigMap and the two tools on the xrepo tasks with one file-level scorer (hit@5, MRR@10, Wilson 95%), resolving every ambiguity in the other tool's favour and reporting a task it has no nodes for apart from a miss. It is exploratory only: it refuses to run without `--exploratory` and `--out`, and refuses an `--out` under `benchmarks/`, so nothing is published until the run on the enlarged corpus. It is never a dependency: nothing is installed by `npm install`, nothing ships in the npm package, and a test fails if a rival enters `package.json` or `benchmarks/` enters the package `files`. `benchmarks/rivals.json` pins each tool to an exact release and the SHA-256 of its artifact; the harness refuses to run one whose hash differs from the pin and from the release's own `checksums.txt`, and runs it with a scratch `HOME` and a minimal environment on a throwaway copy of each pinned clone. Method: `benchmarks/HEAD_TO_HEAD.md`. Test: `head-to-head.test.js` (21 cases; a sweep of 28 mutants of the harness is caught in full).

### Changed
- **The signal-arm report is re-recorded on the 208-task corpus** (#984) — `npm run benchmark:signals` at v8.81.0; the guide's signal table, bullets and body-words figures follow it, and a test holds them to it. The verdicts stand (centrality blend and surface enrichment deprecated, mined expansions and the call-graph boost opt-in, no import graph a configuration), and body words are worth **−38 tasks when switched off on the third-party corpus** (116 → 78 of 208, MRR 0.380 → 0.244; was −17 of 83). One thing it found, written into the guide instead of smoothed over: on `hard` the words now read **−1** (they win 3 tasks and lose 4: h006, h031, h045, h064), so by the rule as written (no other corpus net-negative) they would not be a default. `hard` is 90 tasks scored against this repository and moves with every commit, the v8.74.0 tree read the same, the flag stays on and nothing in the code changed; the call is the maintainer's. The three sweeps stay dated experiments on the first 83 tasks and were not re-run.
- Compare page: the codebase-memory-mcp column is re-read against its current README (2026-10-22); its "about 120× fewer tokens" headline is now described there as an earlier comparison.

### Fixed
- **An intermittent CI failure in the live-overlay watcher test** (#1021) — the Node 22 job of the v8.81.0 release PR failed once: the test read the regeneration count before the watcher had finished a regeneration. It now waits for the count, and a mutant that delays the telemetry write by 3 s is caught where the old test passed it by luck. Test-only; no shipped code changes.

### Notes
- **A first run with `python3` on PATH costs about 60% more CPU than v8.80.1's, measured after v8.81.0 shipped** (#982) — Django 1.68 s to 2.7 s (median of five, same machine, same minute); the cache-off arm of v8.81.0 is as slow (2.87 s), so it is the Python AST tier extracting up to 200 signatures a file where it stopped at 30, and the index file written 56% larger, not the cache. Without `python3` the first run is about 11% cheaper (1.74 s to 1.55 s). A re-run is unaffected (0.45–0.5 s). Not fixed.

---

## [8.81.0] — 2026-10-21

Minor. **The retrieval index keeps up to 200 signatures a file instead of 25, so `verify` and `search_signatures` find the symbols ranking never needed; a second run costs a sixth of the first; and extraction recall is measured against CPython's `ast` and Ruby's Ripper, with floors in CI** ([#982](https://github.com/manojmallick/sigmap/issues/982), [#971](https://github.com/manojmallick/sigmap/issues/971), [#983](https://github.com/manojmallick/sigmap/issues/983)). Retrieval does not move by construction: what the ranker reads of each file is byte-identical to v8.80.1's.

### Added
- **An extraction cache, `.context/extract-cache.json`** (#971, PR #1016) — on by default, `extractCache: false` turns it off. Per file it keeps what a run derives from the content (the signatures, imports, line and token counts, the module-doc line, TODO lines), keyed by the file's SHA-1 and by a fingerprint of everything else the answer depends on: SigMap's version, the extractor sources, the generator itself, the extraction ceiling, `depMap`, `secretScan`, and the Python interpreter and what selects it (`PYENV_VERSION`, `VIRTUAL_ENV`, `CONDA_PREFIX`, `.python-version`). A file whose size and modification time are unchanged, and older than the entry by git's "racily clean" margin of two seconds, is not read at all. The git answers behind `## recent changes` and the hot-file ordering are kept per commit range (the ordering also by the shallow boundary). Credentials are redacted before anything is kept. Not used with `exactness.typescript|lsp|scip`, whose answers come from outside the file. On Django, a re-run with nothing changed costs **15–17% of the first run's CPU time with `python3` on PATH** (0.48 s against 2.90 s, 0.77 s against 5.16 s on two CI runners) and 27–30% without it (0.50 s against 1.68 s, 0.77 s against 2.83 s); one changed file adds 0.01–0.07 s.
- **`maxIndexSigsPerFile`, default 200, and `more` in the index file** (#982, PR #1014) — `maxSigsPerFile` (25) is a token budget for the generated context file, yet the retrieval index inherited it, so on Django the index held 57–76% of the public symbols and `verify` flagged real ones. The index file now holds two lists per file: `files` (the first `maxSigsPerFile`, **byte-identical to v8.80.1's** on flask, sidekiq, django with and without `python3` and rails, test and pipeline entries included, so ranking, `ask`, `read_context` and `list_modules` cannot change) and `more` (the rest, up to the index limit), read only by the tools that look a symbol up: `verify`, `verify-plan`, `search_signatures`, `explain_file`, `get_callee_signatures`, the call graph's "not tracked" check and stack-trace squeezing (`buildSigIndex(cwd, { full: true })`). The watcher's patch, `freshen` and `notify_file_created` write `more` too.
- **`npm run validate:extraction-recall`** (#983, PR #1013) — `scripts/run-extraction-recall.mjs` asks CPython's `ast` and Ruby's Ripper what each file of the pinned Flask, Django, Rails and Sidekiq clones defines, and counts how many of those names SigMap lists, per kind, for the extractor's output and for the index as shipped. Floors live in `benchmarks/extraction-recall-floors.json`, one entry per reference version prefix (a run is compared only with the floors recorded for its own version); `--require-reference`, which CI passes, fails unless every language with floors was measured on a covered version. The 36 other languages are listed as unmeasured. Dev-only: nothing ships in the npm package. Guide: `docs-vp/guide/extraction-recall.md`.
- **`npm run benchmark:perf` and `npm run validate:warm-cache`** (#971, PR #1016) — `scripts/run-perf-benchmark.mjs` measures a re-run as CPU time (user plus system) of the generator process tree, the median of several runs on a fresh copy, with the machine and the load average beside every figure and the rivals' README claims labelled as claims, not runs. `--equivalence` runs, on every clone under `benchmarks/repos`, the same sequence with the cache on and off (first run, second run, after one changed file) and fails unless the context file and the retrieval index are identical; it is the last step of `validate:benchmark-determinism` and a step of the `xrepo` CI job, which also uploads the cost report (report-only). **50 of 50 local clones and 25 of 25 in CI.**
- **Tests** — `warm-cache.test.js` (39 cases; a sweep of 47 one-line mutants of the cache, the git memo, the directory memo, the Python identity and the run summary is caught in full), `index-limit.test.js` (38; all fail on the old code), `extraction-recall.test.js` (30; a sweep of 36 mutants of the harness, the floors logic and the CI step is caught in full).

### Fixed
- **The Python AST tier stopped at 30 signatures a file without saying so** (#982, PR #1014) — and listed a class's constants ahead of its methods. It stops at the regex tier's 200 and ends with the same `… +N more signatures` notice. Found by the #983 harness.
- **The index missed most of a large file's symbols** (#982) — Python with `python3` on PATH, recall against `ast` of the index as shipped, class / function / method: 64.0 / 87.9 / 57.5 % to **98.8 / 100.0 / 98.6 %**; without `python3`: 65.0 / 77.3 / 57.1 % to 99.3 / 98.5 / **90.6 %** (the regex extractor's own limit: it lists none of `ModelAdmin`'s members in `contrib/admin/options.py`); Ruby over the 298 files its index holds, class / module / method / method under its owner: 92.1 / 98.7 / 88.0 / 88.0 % to **100 / 100 / 98.3 / 100 %**. What is left with `python3` is the extractors' own 200: two of the 266 files hold more than 200 symbols.
- **The run summary graded a complete index "D"** (#971) — on Django `Coverage : D (5%)  — 139 of 3014 source files included`, though the retrieval index holds every file with symbols. It now reads `Indexed : 2,069 of 2,069 files with symbols (100%)` and `In context : 139 of 3,014 source files (5%) fit the context file`, neither graded by the other. The strategies that have no single budgeted file (`index`, `per-module`, `hot-cold`) say so instead of claiming one (the old line was inflated for them too), and `Symbols found` counts every file, not the part that fit the budget (1,488 on Django). Pinned by `monorepo.test.js` and `warm-cache.test.js`.
- **The grounding-coverage benchmark counted a design the tool no longer has** (#982, PR #1017) — `npm run validate:grounding-coverage` read the first `maxSigsPerFile` signatures of each file while `get_callee_signatures` looks a symbol up in `files` and `more`, and the universe is whatever the extractors list (up to 200 a file). Once the Python AST tier listed past 30, a file past 25 symbols read as ungrounded and click (74.9% against a floor of 89.0%), httpx (79.4% < 90.0%) and rich (73.3% < 88.0%) failed the gate on merged develop. The gate runs in no CI job, so the release prep found it. It now counts `buildSigIndex(repo, { full: true })`: 43 repositories pass, the aggregate reads 100.0% (35,358 of 35,362) against 74.4% (26,299 of 35,362), and the floors are re-recorded with the gate's own `--save-floors` (5 points below measured, capped at 0.95). A 40-function fixture reads 25 of 40 on the old code.
- **Test files were extracted one `python3` process at a time** (#971) — 176 processes on Django with `python3` on PATH, because only the main loop prefetched; the files that are not cached are extracted in one batch.
- **`KNOWN_LIMITATIONS.md` described truncation wrongly** (#982) — it promised a `… +N more` notice at 25 signatures and "8 members per class"; it now states the three limits, and a test pins every number to the code.

### Changed
- **The index file is 13–57% larger** (#982) — Django 1.01 to 1.57 MB (1.04 to 1.64 MB with `python3`), Rails 0.49 to 0.68 MB, Flask +21%, Sidekiq +13%. `ask` is unchanged within noise (Django best of five, 598 to 602 ms). The generated context file is unchanged: its sha256 is equal on flask, django (both Python tiers), sidekiq and rails. `ask` still prints at most 20 signatures a file; `explain_file` and `search_signatures` can print up to 200 for a very large file.
- **Fixed costs a warm run still paid** (#971) — one directory listing per run instead of up to three (9,116 listings of 3,532 directories on Django), one framework-detector walk instead of one per name (160–340 ms), module resolution memoised (13,000 filesystem probes a run), and a depth-1 clone no longer probes nine ancestors with nine `git` processes for a section it then leaves empty.
- **The published grep scan does not count the extraction cache** (#971, PR #1018) — the honest benchmark's scan counts SigMap's own files on purpose, so its figure stays comparable between releases (the autopsy records what that costs grep). The cache is a new file of that kind in every indexed clone, and counting it moved the grep baseline from 39.2% to 34.4% and the headline lift from 2.37× to 2.70× with SigMap's 92.8% unchanged: SigMap's files took 187 of the 625 top-5 places instead of 129. `.context/extract-cache.json` is left out of the ranking and the file count; everything else is counted as before. A control tree of merged develop reads **40.0% (50 of 125), lift 2.32×**, 132 places; the scan with SigMap's files left out reads 46.4% (2.00×) either way.
- **Default MiniMax live ablation runs to MiniMax-M3.1-Flash** (PR #1015) — thanks @octo-patch. Flash is listed before M3 in the pricing choices, explicit legacy/custom models and project overrides are preserved, and offline request coverage is added.

### Notes
- **Upgrading.** Nothing to configure. The first run after upgrading is a cold one and writes `.context/extract-cache.json` (inside the self-ignoring `.context/`). A repository that lowered only `maxSigsPerFile` to keep the index small now gets a 200-signature index; set `maxIndexSigsPerFile` too (it never goes below `maxSigsPerFile`). The summary's `Coverage` line is replaced by `Indexed` and `In context`.
- **Criteria not met.** #982 asked for at least 95% on functions, classes and methods: met on the default path and for Ruby, not for Python methods without `python3` (90.6%, the regex extractor). #971 asked for a warm run at no more than 25% of cold: met with `python3` (15–17%), not without it (27–30%): the first run is cheap there, so the fixed floor of about 0.5 s (Node start-up and compiling the 2.2 MB bundle, one listing of the tree, config detection, four `git` processes) is a larger share. Both issues stay open for the maintainer's decision.
- **Known limits of the cache**, documented in `docs-vp/guide/config.md#extractcache`: a file whose content changes while its size and modification time do not (a tool that restores timestamps) is not noticed until one of them moves; a file that becomes unreadable is still served until it changes; the git memo does not see git's own configuration, a nested `.gitattributes`, `.git/info/attributes` or `git replace`. Deleting `.context/extract-cache.json` is always the way out.
- **Found, not fixed.** On `gin` (source roots `["."]`) a run indexes the context file the previous run wrote (118 to 119 files), with the cache off too; test and CI-workflow entries in the retrieval index are never secret-scanned (pre-existing); the Rails index holds 298 of 757 files (#997).
- **Published metrics.** Token reduction (95.7%), retrieval hit@5 (80.4%), task success (61.9%), prompt reduction (44.4%), test-discovery F1 (98.0%), the grounding corpus and the third-party gate reproduce v8.80.1's reports leaf for leaf apart from version and date stamps, step timings and captured output tails (the six reports the matrix rewrites differ in two leaves: the output tail and the worktree path in it). Two readings of this repository's own corpus move, both with the merged code (an untouched merged `develop` in the same layout reads the same): the honest comparison's single-shot grep baseline, 39.2% (49 of 125) to **40.0% (50 of 125)**, lift 2.37× to **2.32×**, with SigMap's 92.8% unchanged and its MRR 0.758 to 0.767; and `hard`, 71.1% (64 of 90) on a clean tree of v8.80.1 to **70.0% (63 of 90)**: `h062` goes from rank 4 to 7 because the release added `src/util/dir-listing.js` and rewrote the header of `src/cache/entry.js`, which now hold words of its question. The ranker is unchanged and the gate's floor, 70.0%, now has no task of headroom. The like-for-like grep scan (SigMap's own files left out) reads 46.4%, 2.00× (45.6%, 2.04× before).

---

## [8.80.1] — 2026-10-19

Patch. **A blast-radius query on a language the graph cannot read says "not tracked" instead of "No importers found", the Ruby extractor finds the classes and modules nested inside other modules and lists each method under its owner, the npm description is no longer cut off mid-word, and every claim about another tool is dated and sourced.**

### Fixed
- **"No importers found" for languages the dependency graphs cannot read** (#979, PR #1009) — `--impact`, `get_impact` and `plan` answered with the words for "nothing depends on this" for every file in a language the import graph does not read (PHP, C#, C/C++, Objective-C, Swift, Dart, Lua, GDScript, Vue, Svelte, Astro): Laravel's `Str.php`, imported by 164 files, printed it. An empty result for such a file is now `graph: unsupported-language — PHP imports are not tracked (the import graph reads …). This is not evidence that nothing depends on this file.`, and `--json` adds `"graph":"unsupported-language"` and `"language"`. `--callers`, `--callees` and `get_method_impact` name the file when a symbol is declared in a language the call graph cannot read, and say how many files they could not search when it is unknown; `plan`, `get_diff_context`, the PR evidence report, `ask --with-source` and `verify-plan` no longer print a zero blast radius (`verify-plan` no longer says "blast radius … in bounds") for such files. A file with importers, and every readable language, is unchanged: across 53 files in 17 pinned clones the only differences were the two added keys. The readable families are declared once (`GRAPH_FAMILIES`, `CALL_GRAPH_FAMILIES`), and the walks use the same lists.
- **Ruby: classes and modules at any indentation, every `def` under its owner** (#981, PR #1010) — the extractor read only column-0 `class` / `module` lines and listed every method with no owner, so in the usual layout (classes inside a module) most classes were dropped. Against Ruby's own parser (Ripper 2.6) on 757 Rails and Sidekiq files: class **13.8% → 100.0%**, module **44.0% → 100.0%**, method **82.7% → 98.7%**, and methods listed under the class that defines them **3.5% → 100.0%** (7,291 of 7,292). Across all 3,398 Ripper-parsable Ruby files the number of `def` lines equals Ripper's in 3,375 files, up from 3,206: the old extractor also listed `def` lines inside heredocs. The source is masked (comments, strings, heredocs, regexps, `%`-literals, `=begin`, `__END__`) and `end` is matched against the keywords that open a block; a class is listed by the name the source gives it, as the Python and Java extractors do. Ruby stays Tier 3 (no `:start-end` anchors). Retrieval is unchanged (xrepo hit counts identical; two Sidekiq misses moved rank); `validate:grounding-coverage` passes but Rails reads 73.8% (was 75.3%) and Sidekiq 81.1% (was 83.6%) because the universe now includes the nested classes and modules.
- **The npm description was cut mid-word on every release** (#977, PR #1008) — npm keeps 255 characters of `description`; ours was 363 and ended "… so they stop h". It is now 249 characters, a complete sentence, and leads with verified grounding. The README's `sigmap verify` sample was hand-written and did not match the real messages; it is now real output, "Try it now" gains `npx sigmap verify answer.md`, and "no agentic-grep loop, and no competitor" is "an agentic-grep loop cannot".
- **Claims about other tools** (#973, PR #1005) — the comparison page said RepoMix has no MCP support (it has `repomix --mcp`) and gave it an unsourced token-reduction figure. Every column about another tool is now labelled "characterized", linked to the tool's README at a pinned commit and dated (2026-10-18); codebase-memory-mcp, code-review-graph and Headroom have sections. SigMap's tool count reads 22 by default and 7 with `mcp.tools: core`. The README shows the third-party corpus (63.3% hit@5, 81 of 128 questions over 25 repositories, 95% interval 54.7–71.1%) beside the honest-corpus headline; the figure is generated from `xrepo-baseline.json`.

### Added
- **`doctor` reports the files the import graph cannot read** (#979) — an "Import graph" line counting them by language, a warning from a tenth of the code, quiet about a few stray files; `KNOWN_LIMITATIONS.md` lists the languages each graph reads.
- **`scripts/extraction-recall/ruby.mjs`** (#981) — dev-only: the Ripper comparison above, committed as the first case of the extraction-recall benchmark. It reproduces the issue's table exactly against the old extractor, prints "unmeasured" and exits 0 without Ruby or the clones, and `--min-class` / `--min-module` / `--min-method` / `--min-owner` exit 1 below a floor. Never shipped.
- **`mcpName`** in `package.json` (#977) — the official MCP Registry verifies ownership through the published package, so a listing needs a release that carries it. Inert for npm and for SigMap.
- **Tests**: `graph-unsupported-languages.test.js` (34; 15 of the first 21 fail on the old code), `ruby-nesting.test.js` (30; 17 fail on the old extractor, and a sweep of 30 one-line mutants is killed in full), two cases in `surface-docs.test.js` (the npm description fits 255 characters; every message `verify` prints appears in the README), and `comparison-claims.test.js`.

### Known
- `sigmap verify` reports "✓ no hallucinations detected" for a fabricated function when the repository has never been indexed, because the symbol check is skipped (#1007; `--json` already says `checks.symbols: false`). Run `sigmap` first.

---

## [8.80.0] — 2026-10-18

Minor. **The Python AST tier starts one process per thousand files instead of one per file, `sigmap mcp install` writes the config files Claude Code, Codex CLI and OpenCode actually read, and the third-party corpus reaches PHP, C#, Swift, Kotlin and Vue** ([#970](https://github.com/manojmallick/sigmap/issues/970), PR [#1003](https://github.com/manojmallick/sigmap/pull/1003); [#994](https://github.com/manojmallick/sigmap/issues/994), PR [#1002](https://github.com/manojmallick/sigmap/pull/1002), from @mikemikimike; [#984](https://github.com/manojmallick/sigmap/issues/984), second slice, PR [#1001](https://github.com/manojmallick/sigmap/pull/1001)). #970 and #984 stay open: one of #970's acceptance criteria is not met as written (see Notes), and #984's target is at least 200 questions over at least 30 repositories, of which this is 128 over 25.

### Added
- **`python_ast.py --batch` and `python.prefetch()`** (#970, PR #1003) — the default Python extractor used to start `python3 python_ast.py <file>` for every `.py` file: 2,933 process starts on Django, 182.2 s against 3.7 s for the regex tier. `--batch` reads one JSON-encoded path per stdin line and answers a version line and then one `{path, sigs}` line per file, flushed per file so a crash keeps every earlier answer; a file that cannot be read or parsed answers `[]`, as the single-file call does. `prefetch()` hands a run's files over in chunks of 1,000 (200 a process cost Django 3.9 s of interpreter start-up against 2.9 s at 1,000) and keeps the answers, each with the size and mtime taken before python read the file, so a file edited afterwards takes the per-file call as it always did. `generate`, `--diff`, the `sigmap sync` llms.txt walk and `freshen` call it, and it is incremental: a file already answered and unchanged is not sent again, so `sync`, which walks the files twice, starts one process in total. A caller that does not prefetch is unchanged, never wrong, only slower.
- **`toolchain=python@3.9` in the generated header** (#970, PR #1003) — when the Python AST tier served any file, the meta line names the interpreter, major and minor, as it does for the opt-in TypeScript tier. The tier stays on by default, because it is the more accurate one, and is labelled instead of being made opt-in. A run in which it served no file carries no label.
- **`run-xrepo-gate.mjs --python-ast`** (#970, PR #1003) — scores the Python repositories a second time with the host's `python3` and prints that row beside the gated one. It is never gated and never saved: the gate still generates with `python3` shadowed, so its committed numbers do not depend on which Python is installed. On this corpus Django reads 4 of 5 and Flask 5 of 5 on both tiers, under Python 3.9.6 and under 3.14.6 (MRR 0.383 to 0.367 for Django, 0.690 to 0.700 for Flask).
- **`scripts/check-python-batch-equivalence.mjs`** (#970, PR #1003) — dev-only: compares the batch answer with the old per-file call for every file of one or more trees. It never ships and nothing loads it at run time.
- **`python-batch-ast.test.js`, 15 cases** (#970, PR #1003) — a fake `python3` that logs each invocation, so the number of processes is counted and no real Python is needed: one process per chunk and none to read the answers back; one process for 30 files through the CLI, for `sigmap sync` and for `freshen`; a failed, a part-way and a hung batch; `python3` absent; a file edited after the pre-pass; the label; and, against the real interpreter, batch against single-file for every kind of file. All 15 fail on v8.79.0's code, and removing the `freshen` line fails its case. `xrepo-gate.test.js` gains a case that `--python-ast` leaves the gated rows and the saved baseline untouched.
- **Five pinned repositories and 25 questions, x104–x128** (#984, PR #1001) — Composer (PHP), Newtonsoft.Json (C#), Vapor (Swift), Exposed (Kotlin) and VitePress, the first repository whose answers include Vue single-file components. Each was labelled from a clean `git archive` of its pin by one annotator and answered independently by a second shown only the questions, and SigMap was first run on them after the labels were final. **All 25 file sets matched exactly; since x084, 43 of 45 matched exactly, all 45 share a file and none are disjoint.** Both annotators are language models, so the agreement bounds labelling noise and says nothing about blind spots they share. Vapor is pinned at the commit `run-benchmark.mjs` already uses, so one clone serves both gates; five questions first written against a newer commit were discarded and redone at that pin, and none of them is in the corpus.
- **`mcp-host-compat.yml`** (#994, PR #1002, @mikemikimike) — a weekly and manually dispatched workflow that installs the current Claude Code, Codex CLI and OpenCode CLIs and runs `host-readers.test.js` with `SIGMAP_REQUIRE_HOST_CLIS=1`, so each host's own reader checks the config SigMap generated for it. The PR reports the three CLIs reading their generated configs in isolated temporary homes (Claude Code 2.1.146, Codex CLI 0.157.1, OpenCode 1.19.3), and adds installer cases for native config formats, migration with unrelated settings kept, a custom `CODEX_HOME`, host verification failures, invalid JSON and repeat installs.

### Fixed
- **MCP host configuration** (#994, PR #1002) — thanks @mikemikimike. Claude Code, Codex CLI and OpenCode now receive the config formats their CLIs read: Claude Code's project server goes to `.mcp.json`, Codex CLI's to `$CODEX_HOME/config.toml` and OpenCode's documented `mcp` local-server schema to `opencode.json` or `~/.config/opencode/opencode.json`. They had been written to `.claude/settings.json`, `config.yaml` and a schema OpenCode does not read, so the host CLIs reported that SigMap was not configured. Installs use `npx -y sigmap --mcp` for these hosts instead of a machine-specific path, migrate only older SigMap entries and keep unrelated settings and servers, verify the result with each host's `mcp list` when that CLI is installed and fail when it does not report SigMap, and print a manual check when it is absent. `query_context` is marked for Claude Code's upfront loading, and `--setup`, `doctor` and the documentation follow.
- **Bundle checks across line endings** (PR #1002, @mikemikimike) — `build-bundle.mjs` and `bundle-repro.test.js` normalise line endings, so a Windows `core.autocrlf` checkout no longer reports a false stale bundle.
- **A Python repository's first run** (#970, PR #1003) — Django's default path went from **182.2 s to 5.35 s** (median of three, user plus system CPU 151.5 s to 5.22 s) on a scratch copy of the pinned tree, 1.70 times the `python3`-absent run of the same tree and 1.43 times the old one, with `python3` genuinely absent from PATH for that comparison and a load average of 4 to 5. A failed or hung batch leaves the files it did not answer to the regex tier, prints one line to stderr (`python3 AST pass failed for N of M Python file(s) (exit 3); they use the regex tier`) and never falls back to one process per file; no `python3` on PATH is silent, as before.

### Changed
- **The xrepo baseline is re-recorded, with `run-xrepo-gate.mjs --save`** (#984, PR #1001) — 69 of 103 (67.0%, 95% interval 57.4–75.3%) to **81 of 128 (63.3%, 54.7–71.1%)**. The 20 earlier repositories reproduce their baseline task for task, so the fall is the new repositories: Composer 1 of 5, Newtonsoft.Json 2, Vapor 5, Exposed 2, VitePress 2. Unreachable tasks go from 6 to 8, and one task is 0.8 points where it was 1.0. The `--python-ast` rows are not part of it. The guide's results table, interval, headroom and both `--why` tables follow the baseline, and a test pins each of them to it.
- **The four new clones nothing else expects are flagged `xrepoOnly`** (PR #1001) — Composer, Newtonsoft.Json, Exposed and VitePress, so `benchmark:test-discovery` and `validate:grounding-coverage` keep skipping them on a machine that has run `fetch:xrepo`. Unflagging two of them fails `xrepo-corpus.test.js`. Vapor is not flagged: it is one of the canonical clones.
- **`KNOWN_LIMITATIONS.md` says what the Python tier is deterministic over** (#970, PR #1003) — per Python version. The interpreter decides which files parse (Django: 2,001 files on Python 3.9, 2,010 on 3.14), so a host with another Python, or none, extracts the same tree differently; the header label names which one served it. The benchmark guide's note that Flask moved from 5 of 5 to 4 of 5 with the host's Python is replaced by the two-tier reading above, because it does not reproduce on the current corpus.

### Notes
- **Upgrading.** Python: nothing to configure. On a repository with Python files and a usable `python3` the generated meta line gains ` toolchain=python@3.x`, so a committed context file regenerates with that one line changed, and a host with no usable `python3` is unchanged. A host where `python3` exists but exits non-zero (a stub, for instance) now prints the one-line notice on each run where it used to fall back silently. MCP: run `sigmap --setup` or `sigmap mcp install <host>` again to move an older Claude Code or Codex entry to the file its CLI reads. Neither change adds a file to the package.
- **The #970 criterion that is not met.** The issue asks for `spawnSync` below 10% of wall time in a CPU profile of the default path. It is **64.9%** (3.47 s of 5.34 s). A synchronous batch cannot satisfy that: what remains inside `spawnSync` is CPython parsing the files, not process starts — `builtins.compile` is 80% of the Python side's time (2.33 s of 2.9 s over Django's 2,933 files), and the extractor's own code is negligible. Before this release `spawnSync` held about 80% of the 182 s run. The criterion is for the maintainer to restate (an absolute figure) or to meet with Python-side worker processes, which this release does not add. The persisted content-hash cache in the issue's proposal belongs to [#971](https://github.com/manojmallick/sigmap/issues/971), which lists #970 as its blocker.
- **Byte-identical output.** Batch against the old per-file call over flask (83 files), django (2,933), fastapi (1,121), httpx (60), click (63) and rich (213): 4,473 files, 0 differ, and 0 differ over the first 4,137 under Python 3.14.6. Django's full retrieval index is identical in all 2,086 entries. The label's six tokens can move which one file a budget-packed context file collapses to anchors (on Django, one file), and the retrieval index does not move.
- **What the new repositories found.** Newtonsoft.Json's `DefaultSerializationBinder.cs` (x110) yields no signatures from the C# extractor — a zero-config run of the pin reports "no extractable signatures", and the class header's base list is interleaved with `#pragma warning` lines — and VitePress's `src/node/build/generateSitemap.ts` (x127) is not indexed, because a zero-config run indexes nothing under `src/node/build/`, which looks like the `build/` directory skip behind Astro's x071. Composer reads 1 of 5, with four ranking misses at ranks 26 to 94. The tasks stay in the corpus as measured product gaps; the causes are not confirmed.
- **Published metrics.** Every figure reproduces v8.79.0's reports leaf for leaf apart from version and date stamps, step timings and captured output tails, with the exceptions named here: the six reports the matrix rewrites (against the 43 canonical clones), test-discovery and the grounding reports have zero differing leaves, and `latest.json` differs only by its labels. Token reduction 95.7%, hit@5 80.4%, task success 61.9%, test-discovery F1 98.0% (28 repositories), the grounding corpus (43 repositories, 75.3%), the honest comparison 92.8% (116 of 125) against grep's 40.0% (50 of 125) = 2.32×, `hard` 71.1% (64 of 90, one task of headroom), `mined` 66.7% (40 of 60) and `jvm` 41.0% (25 of 61) are unchanged, and the xrepo corpus is the figure above. One published self-scored reading moves, and untouched merged `develop` reads the same, so it belongs to the merged code and not to this release's text. **`easy`, the reference corpus the guide calls leaky, reads 90.0% (18 of 20) where it read 95.0%**: `t006` ("token budget enforcement dropping files", answer `gen-context.js`) goes from rank 4 to rank 9 when #1003 lands, and `t011` ("python dataclass BaseModel field extraction", answer `python.js`) from rank 1 to 3 as that file gains signatures. With the generated recent-changes block off, `easy` reads 90.0% before and after #1003 (`t006` is a miss at rank 38 to 39 either way), so the 95.0% leaned on that block; `hard` and `mined` flip no task at any of the three merged changes. The honest scan reads documentation, so it also depends on text: **SigMap's own generated files take 125 of the 625 top-5 places** in grep's results on this release's tree, as at v8.79.0, where untouched merged `develop` reads 126, so the release's own text moves that count back. Five unpublished MRR leaves of the honest report move in the third decimal against v8.79.0 — SigMap's overall 0.765 to 0.758, the easy split 0.786 to 0.778 and the large bucket 0.773 to 0.758, which the control reads identically and so belong to the merged code, and the grep side's overall 0.193 to 0.194 and large bucket 0.137 to 0.138, where the control reads 0.139 for the large bucket and also moves the small one (0.299 to 0.295). No hit count moves in any split or bucket.
- **Third-party CI time.** The `xrepo` job fetches the five new repositories (about 190 MB shallow) and scores 128 tasks in 1 minute 3 seconds to 1 minute 14 seconds on Linux. Locally the gate takes 40 seconds for all 25 repositories.
- **Not done.** The paired exact-test verdict in the gate's output, the 200-question and 30-repository targets, and re-recording the signal-arm report and the sweep tables on the final corpus (they still describe 83 tasks, and the guide says so) are later steps of #984. A Python-side worker pool, if the maintainer wants the 10% criterion met as written, is open; so is the persisted cache (#971).

---

## [8.79.0] — 2026-10-17

Minor. **The third-party corpus grows to Ruby and C/C++, and the method that labels it is written down** ([#984](https://github.com/manojmallick/sigmap/issues/984), first slice, PR [#986](https://github.com/manojmallick/sigmap/pull/986)). Nothing SigMap ships changes: this release adds a measurement and its documentation, and the package is v8.78.0's with new version strings. #984 stays open — its target is at least 200 questions over at least 30 repositories, and this is 103 over 20.

### Added
- **`benchmarks/XREPO_LABELLING.md`** (#984, PR #986) — the protocol the first 83 questions were made with, written as steps so the corpus can grow without the method drifting: pin the repository; export the pin with `git archive`, so no index or generated file can leak into a label; a first annotator who reads the code; a second who sees only the questions; the reconcile rule (the label is what both named, `agreed` when the second annotator named exactly that set, `partial` when it named more, a disjoint pair replaced and never adjudicated); and the order of work, with the gate run last.
- **Four pinned repositories and 20 questions, x084–x103** (#984, PR #986) — Rails and Sidekiq (Ruby), libuv (C) and spdlog (C++): the corpus's first Ruby and C/C++ repositories, which the Tier-2 work in [#975](https://github.com/manojmallick/sigmap/issues/975) needs a baseline on. They were labelled from clean `git archive` exports of the pinned commits, and SigMap was first run on them after the labels were final. A second annotator, in a fresh context and shown only the questions, matched **18 of 20 file sets exactly; all 20 shared at least one file and none were disjoint**. In the two that differed (x084 and x088) the first annotator had listed one extra Rails file, and the label was cut back to the shared set. Both annotators were language models of one family, so the agreement bounds labelling noise and not blind spots they share.
- **`benchmarks/xrepo-annotations.json`** (#984, PR #986) — both annotators' raw answers for the 20, so the agreement and every task's `audit` value can be recomputed instead of taken from a sentence.
- **Four test cases in `xrepo-corpus.test.js`** (#984, PR #986) — Ruby and C/C++ are each measured by at least two repositories, C itself among them; the recorded answers re-derive every new task's `audit` value (a label wider or narrower than what both annotators named, or a disjoint pair kept, fails); they re-derive the stated agreement; and the protocol exists and the guide points at it. Six mutants — an audit flipped, a label widened to a file only the first annotator named, an inflated agreement, a disjoint pair kept, a C/C++ repository dropped, an annotated task removed — were each caught by the test meant to catch them.

### Changed
- **The xrepo baseline is re-recorded, with `run-xrepo-gate.mjs --save`** (#984, PR #986) — 59 of 83 (71.1%, 95% interval 60.6–79.7%) to **69 of 103 (67.0%, 57.4–75.3%)**. The 16 original repositories reproduce their baseline task for task, so the fall is the new repositories: Rails 1 of 5, Sidekiq 3, libuv 3, spdlog 3. Unreachable tasks go from 1 to 6, and one task is now 1.0 point where it was 1.2. The guide's results table, interval and both `--why` tables follow the baseline, and a test pins each of them to it.
- **`retrieval-diagnosis-guide.test.js` holds the arms report to the baseline on the tasks that report measured** (PR #986) — "plain on xrepo is the baseline" compared a report recorded on 83 tasks with a baseline of 103. It now counts the baseline's hits among the ids the report measured, and still fails if they disagree. The signal-arm and sweep tables in the guide describe the 83-task experiment and say so.

### Notes
- **Upgrading.** Nothing: no file the package ships changed, and `npm pack` lists the same 219 files.
- **What the new repositories found.** Four of the five Rails answers are not in the zero-config index. A run indexes 1,253 of the repository's 3,392 Ruby files, from five of its twelve gems (`activesupport`, `railties`, `activestorage`, `actioncable`, `actionmailer`) and its `guides/` folder, and none from `activerecord`, `actionpack`, `actionview` or `activejob`, where the four answers are. libuv's `include/uv/errno.h` is also unindexed. The tasks stay in the corpus as measured product gaps; the cause is not investigated and the guide records only what was observed.
- **Third-party CI time.** The `xrepo` job fetched the four new repositories (about 72 MB shallow) and scored 103 tasks in 1 minute 4 seconds on Linux. Locally the gate's CPU time was flat (36.8 s user before, 36.3 s after).
- **Published metrics.** Every figure reproduces v8.78.0's reports leaf for leaf apart from version stamps, step timings and captured output tails, with one exception named at the end of this note: the six reports the matrix rewrites (against the 43 canonical clones) and test-discovery have zero differing leaves, and `latest.json` differs only by its version labels. Token reduction 95.7%, hit@5 80.4%, task success 61.9%, test-discovery F1 98.0% (28 repositories), the honest comparison 92.8% (116 of 125) against grep's 40.0% (50 of 125) = 2.32× with SigMap's own files holding 125 of the 625 top-5 places (126 at v8.78.0), `hard` 71.1% (64 of 90, one task of headroom), `mined` 66.7% (40 of 60), `easy` 95.0% and the JVM split 25 of 61. The one figure that moves is the third-party corpus, 59 of 83 to 69 of 103, and it moves because the corpus grew. `validate:retrieval`, `validate:xrepo`, `validate:grounding-coverage` (43 repositories), `validate:source-roots` (37), `validate:benchmark-determinism` (43 repositories, hit@5 92.8% over 125 tasks), `validate:grounding`, `validate:squeeze` and `validate:callgraph-jvm` pass, and the release adds no ranking, extraction or detection code. The exception is the honest scan, which reads documentation: on this release's tree it differs from v8.78.0's in three leaves and in no hit count — SigMap's own generated files take 125 of the 625 top-5 places in grep's results where they took 126, and two grep-side MRR leaves move in the third decimal (the easy split 0.187 to 0.188, the small bucket 0.295 to 0.299). The untouched merged `develop`, measured in the same layout, reads the old values, so the movement belongs to this release's own text and is not isolated further; the scan read the same on the final tree twice. The 126 to 125 count is the one a page quotes (the retrieval-benchmark page), and it now reads 125; the MRR leaves are quoted nowhere.
- **Not done.** The paired exact-test verdict in the gate's output, the 200-question and 30-repository targets, and re-recording the signal-arm report and the sweep tables on the final corpus (they still describe 83 tasks, and the guide says so) are later steps of #984. The cause of the Rails gap, and of the `errno.h` one, is open.

---

## [8.78.0] — 2026-10-17

Minor. **A lean MCP tool profile, and an `ask` that leads with the answer** ([#966](https://github.com/manojmallick/sigmap/issues/966), closing [#878](https://github.com/manojmallick/sigmap/issues/878) and [#879](https://github.com/manojmallick/sigmap/issues/879), PR [#967](https://github.com/manojmallick/sigmap/pull/967)). Two of SigMap's own agent-facing surfaces charged tokens before they paid. The 22 MCP tool definitions cost 3,131 tokens (chars/4) at the start of every MCP session, whether or not a tool was ever called; and `sigmap ask` printed a 12-line box of about 150 tokens that was its *entire* stdout and listed no file — the ranked files existed only in `.context/query-context.md`, one `cat` away, so the first thing an agent read was intent, coverage, cost and a risk level (#879 reported `Risk: HIGH (19 file(s) changed vs HEAD)` on an ordinary dirty working tree). `mcp.tools` now chooses which tools the server advertises, and `ask` prints the ranked files first. **The default `ask` output changed:** anything that parsed the old box needs `--verbose`. No ranking, extraction or detection behaviour changed.

### Added
- **`mcp.tools`: `"all"`, `"core"` or a list of tool names** (#878, PR #967) — which tools `tools/list` advertises and `tools/call` answers. **No key means `"all"`**: the same 22 tools, with the same names, order, parameter names, types, enums and `required` lists as v8.77.2 — pinned by a hash in a test that covers everything except the description text, which is shorter (see Changed) — and `version.json` `mcp_tools` stays 22. `"core"` is seven tools — `query_context`, `read_context`, `get_callee_signatures`, `get_lines`, `get_impact`, `get_method_impact` and `verify_suggestion`, the five tools of the MCP guide's "live loop" plus `read_context` and `get_impact` — at 908 tokens of definitions against 2,517 for all 22. A list advertises exactly the names it holds, in shipped order.
- **The profile gates `tools/call`** (#878, PR #967) — an unlisted tool that still answered would make the setting a suggestion, not a switch, which is the rule `log_session_usage` already follows. A shipped tool the profile does not advertise is refused with JSON-RPC `-32601` and a message addressed to the project owner (it names `mcp.tools`, says to set it to `"all"` and restart the server, and does not tell the agent to edit anything); a name that is not a tool still reads `Unknown tool`. `session.mcpCapture` stays its own switch: `log_session_usage` is in no profile and is listed when that is on, whatever `mcp.tools` says. The one-line `instructions` of `server/discover` and the wiki's "Navigating" line name only tools the project advertises, and read exactly as before on `"all"`.
- **A value SigMap cannot read never breaks the server** (#878, PR #967) — a string that is not `all` or `core`, an empty list, a value of the wrong type, or an `mcp` that is not an object: the server falls back to `"all"`. Names in a list that are not tools are dropped and the rest served, and a key beside `tools` that SigMap does not read (`mcp.tool`, say) is ignored, which leaves `"all"` when the typo was in `tools` itself. `sigmap doctor` warns in every case and says what it did. The profile is read once and held while the server runs — when it first handles a `tools/list`, a `tools/call` or a `server/discover`; `initialize` does not read it. One resolver, `src/mcp/profile.js`, serves the server, `doctor` and the wiki, so the three cannot disagree about the count or the cost.
- **An `MCP tool profile` row in `sigmap doctor`** (#878, PR #967) — the active profile, its tool count and what its definitions cost (counting `log_session_usage` when `session.mcpCapture` is on, because that is what the client receives) and, on `"all"`, what `"core"` would cost instead.
- **`sigmap ask --verbose`** (#879, PR #967) — the ranked files, then the full box exactly as v8.77.2 printed it.
- **`sigmap --init` starts a new install on the lean profile** (#878, PR #967) — the config it writes sets `"mcp": { "tools": "core" }`, from `gen-context.config.json.example` or, when the script stands alone (the bundle copied somewhere, the standalone binary), from the same choice in its fallback. A config that exists is never rewritten, and a project with no config keeps every tool.
- **64 new tests** (PR #967) — `tool-profile.test.js` (36: the resolver, the server over stdio in every profile, `doctor`, `--init` including a lone copy of the script, the wiki, a hash of the whole tool contract, and a guard that the pages listing the core tools list the ones the code ships) and `ask-files-first.test.js` (28: the rows equal `--json`'s `rankedFiles`, the summary line's count, cutoff, tokens and hash equal its figures, at most two lines that are not files, `risk:` for a dirty tree with and without a selected change, a staged change, a package run from a subdirectory, `--cwd`, a non-ASCII file name and an untracked file, `--since`, `--with-source`, `--verbose` and the formatter on its own). `version.json` `tests`, a count of test files, reads 254 (252 at v8.77.2). The wiring was mutation-checked on scratch copies in three passes (41, then 4, then 22 one-line mutants, the last two after an independent review's fixes) and every mutant was caught but one — an equivalent mutant, which exposed a de-duplication that could not matter and has been deleted.

### Changed
- **`sigmap ask` leads with the ranked files** (#879, PR #967) — the default stdout is one row per file (rank, path, score, and what its signatures cost in the index), then one summary line — `5 of 529 files · cutoff 7.123 · 744 tokens · sha256:7e1624d83f1c → .context/query-context.md`: how many files were selected out of how many are indexed, where the cut fell, the size of the context, the hash that makes a result reproducible and where it was written — and a second line **only when there is something to act on**: a matching note, the `--with-source` status, an empty selection (with the reason: nothing matched, or `--since` left nothing), or `risk:` when a tracked file *in the selection* differs from `HEAD`, graded on the scale the box uses. That is narrower than the box's `Risk`, which counts the whole working tree, and it is computed with `git diff --name-only -z --relative HEAD`: git quotes a non-ASCII path (`"src/caf\303\251.js"`) unless told not to, and prints repo-root paths where `--cwd <dir>` is taken as given. The stderr warnings (a stale index, no source file in the selection, coverage under 70%), the context file `ask` writes, its hash and every `--json` key are unchanged. On three real queries against this repository the default is 80–110 tokens where the box was 147–157.
- **All 22 MCP tool descriptions are shorter, and so are 15 of the 33 parameter descriptions (in 12 tools)** (#878, PR #967) — the definitions go from 3,131 tokens to 2,517 (−20%; the tool descriptions alone from 6,022 characters to 4,029), by cutting marketing and repetition and keeping what a model chooses by: what each tool returns and when to reach for it. Every name, parameter name, type, enum and `required` list is unchanged (the hash in the test, which covers all of that and none of the description text, is the same one computed from v8.77.2's file), so a client validating arguments against a schema sees no difference; a client that shows or caches the description text sees different text. `tools/list` on `"all"` is therefore the same 22 tools with the same argument schemas, not the same bytes.
- **`scripts/verify-binary.mjs`** (PR #967) — test 6 asserted `Intent` or `Context` in the `ask` output, which only the box printed, and `release-binaries.yml` runs it; it now checks the summary line and, separately, that `--verbose` prints the full header. The new assertions were run against the bundled CLI on the same fixture; the platform binary was not built for this release.
- **The `mined` retrieval baseline is re-recorded, for that block alone** (PR #967) — 41 of 60 (68.3%) to 40 of 60 (66.7%); see Published metrics for the attribution.
- **Docs.** `mcp.md` gains a "Tool profiles" section; `config.md` the `mcp.tools` row; `cli.md` the new `ask` output, `--verbose`, the `doctor` and `--mcp` entries and `--init`'s behaviour; `ask.md` its real output, including the full `--verbose` form. The pages that told a reader which tools the server exposes now say what a `core` config does: the getting-started guide (its `--init` entry, its MCP section and its server test), `MCP_SETUP.md`, the troubleshooting guide (Issues 6 and 15), and a note each in `memory.md`, `repomix.md`, the VS Code extension readme and the README; `agents.md` no longer says `ask` prints signatures. The `ask` samples are output the CLI printed on this repository while the change was built — their scores, token counts and hash move with every commit that changes the index.

### Fixed
- **`create_checkpoint` was documented with a required `summary`** (this release) — `mcp.md` described `summary (required string)` and an example passing it, where the tool takes an optional `note`. The row now says `note` (optional). The tool and its schema are unchanged.

### Notes
- **Upgrading.** Nothing is needed to keep the MCP surface: with no `mcp.tools` key a server advertises the same 22 tools with the same argument schemas (their descriptions, and 15 parameter descriptions, are shorter). To cut the definition cost set `"mcp": { "tools": "core" }` and restart the MCP server; `sigmap doctor` shows what each profile costs. `sigmap ask` now prints the ranked files and one summary line: a script that read `Context :`, `Coverage :`, `Risk :` or `Cost :` from its stdout needs `--verbose` (the box is what v8.77.2 printed, behind the file list) or `--json`, which is unchanged. The context file `ask` writes, its hash, and the `cat .context/query-context.md` step that the `sigmap-task` skill and the `index` strategy's stub tell an agent to run are all unchanged. A config written by `sigmap --init` now starts on `"core"`; one that exists is never rewritten.
- **Where this departs from #878 and #879** (PR #967 lists the choices): **`core` has seven tools, not the six #878 named** — `get_callee_signatures` is step two of the MCP guide's own live loop, and a profile that refused it would break the loop the page teaches (the "most sessions use four to six" line had no usage data behind it: the gain log records only `ask` and `generate`); **"new installs" means a config written by `--init`**, the only command that writes an `mcp` block (`--output`, `tune --apply` and `roots --fix` can also create a config, but only with the keys they set), so a project with no config, or a config made another way, keeps all 22; **#879's premise was half wrong** — it described a header printed before the ranked files, but the box was the entire stdout, so the work was to put the files on stdout rather than to move lines; **`risk:` is narrower than the box's `Risk`** on purpose, and like the box it sees tracked files only, so a brand-new file that has not been added is in neither; **the signatures are still not on stdout** — printing them would remove the `cat` step, but the `sigmap-task` skill and the `index` stub already written into repositories tell an agent to run it, so they would read the answer twice until regenerated; and **a refused tool is a `-32601`**, like the `Unknown tool` beside it, not an `isError` result.
- **Published metrics.** Every figure below reproduces v8.77.2's reports leaf for leaf apart from their version and date stamps, step timings and captured output tails, with the two exceptions named at the end of this note (the 43 canonical clones for the matrix, where the six reports it rewrites have zero differing leaves; the 50 as real directories for the honest benchmark and the gates): token reduction 95.7%, hit@5 80.4%, prompt reduction 44.4%, task success 61.9%, test-discovery F1 98.0% (28 repositories), the grounding corpus (43 repositories), the third-party corpus 59 of 83 (71.1%), `hard` 71.1% (64 of 90 — the headroom to the 70% floor is still one task) and the JVM split 25 of 61, and the honest comparison 92.8% (116 of 125) against grep's 40.0% (50 of 125), lift 2.32×, with SigMap's own files holding 126 of the 625 top-5 places the scan returned; and the source-root (37 repositories), grounding, squeeze and JVM call-graph gates pass, as does the determinism gate, which counted 45 repositories this time where earlier releases' runs counted 43 — it counts the clones that carry a generated `.github/copilot-instructions.md`, and two of the seven third-party-only clones (`excalidraw`, `django`) did. **Two things differ.** `mined` reads 40 of 60 (66.7%) where it read 41 of 60 (68.3%). The ranker is not the cause — v8.77.2's code run over the files of the change that moved it ranks every task as the change's own code does — the indexed material is: the change adds two source modules and two test files to the repository the corpus is mined from, and one task, `m053` ("update model names to current (April 2026)" → `src/routing/hints.js`), goes from rank 5 to rank 6; no other task crosses the top-5 line, and the stored baseline was re-recorded for that block alone. And six leaves of the honest report differ in the third decimal, all MRR and none quoted by a page: SigMap's own overall 0.769 → 0.765, its easy split 0.79 → 0.786 and its large bucket 0.781 → 0.773, and the three grep-side counterparts, a thousandth each (0.194 → 0.193, 0.188 → 0.187, 0.138 → 0.137). They read the same on `develop` as merged, before any release edit, and no hit count moved. The scan reads the generated block of whichever commit is measured, so the figures were re-measured on a clean checkout of the final commit until two passes agreed.
- **Not done.** Things this release's testing and review found and left, each a code change outside a docs release or a copy rewrite: the `get_map` tool's schema lists three of the seven section types its handler serves (`env`, `buildci`, `manifests` and `migrations` are reachable only by a client that ignores the schema; the guide documents all seven); `changedFiles` in `src/util/git.js` — behind `ask --since` and the `get_diff_context` tool — runs `git diff --name-only` without `-z`, so a changed file with a non-ASCII name is quoted by git and never matches; the walkthrough page's six steps are hand-written and predate several output redesigns, though it says every command shown produces real output; and `ask`'s coverage-under-70% stderr warning has no test. The stored retrieval baseline's `hard` (72.2%) and `easy` MRR (0.829) are stale against what the gate measures (71.1% and 0.804): no release step re-records them — `benchmark:all` does not run the gate's `--save`, and the commit that re-recorded `mined` said the release run would — and `hard` is reported rather than enforced. Found while reviewing the docs for this release and left, because each is a file outside a docs release's write set or a call for its owner: `gen-context.config.json.example` still opens with "defaults shown" while its `mcp.tools` is `"core"` and the default is `"all"` (its own comment on that key says so, and `--init` copies the file); the hand-written text in `scripts/llms-manual.mjs`, which becomes part of `llms.txt` and `llms-full.txt`, says `ask` "sends ~2K tokens of the relevant signatures" (they are written to `.context/query-context.md`, not printed) and names `read_memory` without saying the `core` profile omits it; the session-discipline, model-routing and context-strategies readmes, `when-to-use.md` and the SEO guide name tools outside `core` without a note; and the editor integrations that live in other repositories were not checked for a parser of the old `ask` box. And what v8.77.x listed as not done and this release does not touch: the live agent run, closing #876, the `knowledge-map` and `mined-expansions` caches that count each other's file, the any-depth `build/` skip (x071, #893 §3), #893 §4, the words cache at generation, #689 with the two ingester spikes (#690, #691), the `--health` samples (the same staleness in a different command, whose output depends on run state), the 6,000-token default with no mention that auto-scaling overrides it in several `"maxTokens": 6000` config examples, the generic "Reduction benchmarks" table in the getting-started guide, the VS Code extension page's own "97.9% · 31 languages" and the context-strategies page's 94.9% scenario, `--report` printing `reduction : -1611.8%` on a one-file project (17 input tokens, 291 output), which reads as a defect, and a code comment in `scripts/lib/agent-ab-claude.mjs` that says the transcript parser's reader renders a `≥` where it prints a note.

---

## [8.77.2] — 2026-10-16

Patch. **The `--report` samples in four pages are real output again, and the advice for sharing the usage log works** (PR [#963](https://github.com/manojmallick/sigmap/pull/963)). The getting-started guide presented v6.5.0 output as "real output on the SigMap repo itself" (36 files, "94.3% fewer tokens"); the CLI reference carried a v5.9.0 sample (76 files, a 4,000-token auto-scaled budget); the CI and enterprise guides carried v6.5.0 sample JSON. None of them showed the per-model cache-fit check, and the JSON samples lacked `inputTokens`, `autoBudget`, `cacheFit` and `coverage`. Swapping the version string alone would have made the getting-started claim false, so each sample is now the real v8.77.1 output of that command on that repository, captured to a file and embedded verbatim (the JSON is pretty-printed, and `cacheFit.models` shows one of its four entries). **Docs only:** no source, config, CLI or ranking behaviour changed, and `src/`, `packages/` and `gen-context.js` differ from v8.77.1 by their version string alone.

### Fixed
- **Advice that no longer worked** (PR #963) — the enterprise guide told readers to "make sure `.context/` is NOT ignored" to share the usage log. Since v8.75.1 `.context/` ignores itself (`.context/.gitignore` holds `*`), so that did nothing. It now says to edit `.context/.gitignore`, which SigMap never overwrites, so that it also holds `!.gitignore` and `!usage.ndjson`, then `git add .context`. That was tested in a clean throwaway repository: the log becomes stageable, the derived index stays ignored, and a later run keeps the edit. The same page's exit-code row now names `budgetLimit`, the limit `--report` actually compares against.
- **A field table that described the old budget** (PR #963) — the getting-started guide said `overBudget` was "`true` if output > `maxTokens` (default 6000) — means some files were dropped". The report compares `finalTokens` with `budgetLimit` (auto-scaled by default; fixed at `maxTokens` only when `autoMaxTokens` is `false`), and a run can drop files without being over budget — the sample beside it drops 130 of 206 and is not. The table now defines `overBudget` that way and gains `inputTokens` (the same number as `rawTokens`, under the name the human report uses), `budgetLimit` / `autoBudget`, `coverage` and `cacheFit`.

### Changed
- **The getting-started guide** (PR #963) — the report and JSON samples, and the sentence beside them: the real output of SigMap's own repository, whose config fixes the budget at 16,000 tokens (`autoMaxTokens: false`), reads 206 files processed, 130 dropped, coverage grade D (36%) and confidence LOW, so "The AI still sees every public function and class" could not stand next to it. It now says 98.4% fewer tokens, and that the report says what it left out. Three `sigmap --version` outputs were brought current.
- **The CI and enterprise guides** (PR #963) — the JSON schema sample (real `--report --json` output), and the NDJSON usage-log records and `--report --history` output, which come from two real tracked runs. The enterprise guide also says what happens when a repository's own root `.gitignore` excludes `.context/` (the three lines cannot work then). The CI guide's troubleshooting row for an oversized context now says to set `autoMaxTokens: false` before lowering `maxTokens`, which auto-scaling otherwise overrides.
- **`docs-vp/guide/cli.md`** (PR #963) — the `--report` sample and its one-line description (it also prints the cache-fit check), and the `--version` output.

### Notes
- **Upgrading.** Nothing to do. The code the package ships is v8.77.1's with a new version string; the rest of what differs in the tarball is its `CHANGELOG.md`, the two `llms` files and the benchmark date in `README.md`.
- **Published metrics.** Every figure reproduces v8.77.1's reports leaf for leaf apart from their version and date stamps, step timings and captured output tails — the nine reports these runs rewrite (the matrix's six, the two honest reports and test-discovery) and `latest.json`, with no differing result leaf; the other ten tracked reports are opt-in sweeps and were not re-run (the 43 canonical clones for the matrix; the 50 as real directories for the honest benchmark and the gates): token reduction 95.7%, hit@5 80.4%, prompt reduction 44.4%, task success 61.9%, test-discovery F1 98.0% (28 repositories), the grounding corpus (43 repositories), the third-party corpus 59 of 83 (71.1%), `hard` 71.1% (64 of 90 — the headroom to the 70% floor is still one task), `mined` 41 of 60 and the JVM split 25 of 61, and the honest comparison 92.8% (116 of 125) against grep's 40.0% (50 of 125), lift 2.32×, with SigMap's own files holding 126 of the 625 top-5 places the scan returned; and the determinism (43 repositories), source-root (37 repositories), grounding, squeeze and JVM call-graph gates pass. That is the expected result for a release that changes no code, but the honest scan reads documentation, so it was measured rather than assumed: two passes on a clean checkout of the final commit read no difference from the committed reports. The benchmark date moves to 2026-10-16 because the matrix was re-run that day.
- **Not done.** The `--health` samples (the same staleness in a different command, whose output depends on run state); the 6,000-token default, with no mention that auto-scaling overrides it, still quoted in several `"maxTokens": 6000` config examples; the generic "Reduction benchmarks" table in the getting-started guide; the VS Code extension page's own "97.9% · 31 languages" and the context-strategies page's 94.9% scenario. One thing seen while testing and left alone: on a one-file project `--report` prints `reduction : -1611.8%` (17 input tokens, 291 output), which is probably fixed overhead over a tiny input but reads as a defect. And what v8.77.1 listed as not done and this release does not touch: the live agent run and #876. One more thing noticed after v8.77.1 shipped: a code comment in `scripts/lib/agent-ab-claude.mjs` says the transcript parser's reader renders a `≥`, and it prints a note instead.

---

## [8.77.1] — 2026-10-13

Patch. **The agent-level A/B harness no longer resets a symlinked clone in place or lets its two arms share one directory, and its report says what was spent** ([#959](https://github.com/manojmallick/sigmap/issues/959), PR [#960](https://github.com/manojmallick/sigmap/pull/960)). v8.77.0's own claims review found five defects in the harness, and the release shipped them as documented gaps because a code change was outside a docs release. They are one component and they are fixed together. Only the opt-in benchmark script changed: no ranking, extractor, config or `sigmap` command behaviour moved, and `src/`, `packages/` and `gen-context.js` differ from v8.77.0 by their version string alone. **No figure is published by this release** — a live run still needs an `ANTHROPIC_API_KEY` and a budget.

### Fixed
- **A symlinked clone was reset in place, and the two arms shared one directory** (#959, PR #960) — `prepareArm` copied `benchmarks/repos/<name>` with `verbatimSymlinks`, so a clone that is itself a symlink (the borrowed-clone worktree layout) was copied as a link and the arm *was* the shared clone. `git reset --hard` and `git clean -ffdx` ran in it and deleted its untracked files and local edits, which the v8.77.0 note said; both arms also resolved to one real path, which it did not: the SigMap arm's generated `CLAUDE.md` section and `.context/` were visible to the no-SigMap arm, a contamination the init-event integrity check cannot see. Both were reproduced on a throwaway repository before the fix. The clone is now resolved with `realpath` before it is copied, so an arm is always a real directory of its own and the shared clone is never reset, cleaned or written; an arm whose `.git` is a symlink or a gitfile is refused before git can write through it.
- **The 4-run minimum counted requested runs, not completed ones** (#959, PR #960) — a cell that completed one run of four was reported publishable, with `n=` in the per-task table and the failed-runs count in the Outcome table the only trace. A cell with fewer than four *completed* runs now makes the report `NOT PUBLISHABLE`, and the reason names up to five of the cells that completed some runs but too few (a cell that completed none keeps its own count). **With the default `--runs 4` a single failed run therefore makes a report not publishable**; request more than four to leave room for one. `--save` still refuses only before the run, on fewer than four requested; a plan that comes out short writes its report and says `NOT PUBLISHABLE` in the headline.
- **A failed run's spend was in no series** (#959, PR #960) — the series summarise completed runs only, because a failed run's partial usage is not a sample of what a run costs, and a failed run's cost appeared on the per-run progress line and in `--raw-out` and in no total, so every figure the report printed understated what the plan spent. The report now carries `spend` on every cell and rollup over *every* run — a sum of the agent's own `total_cost_usd`, a sum of the table's uncached-input floor, and a count of runs with neither, never added to each other — with the failed runs' share beside it, and a **Spend** section in the Markdown (left out when no run reported a cost). Adding spend moves no median or paired delta.
- **A cache category some messages omitted was summed over the rest** (#959, PR #960) — when usage is rebuilt from per-message figures, which is the fallback when the `result` event carries none, a category was `null` only if *every* message omitted it; if some did, the sum of the others was stored as if it were complete. In a lower-is-better comparison that floor favours the arm whose messages omit more. The category is now `null` and the gap is counted: `cacheGaps` on the record and in `--raw-out`, `cacheGapRuns` on the cell and rollup, and a note in the per-task section. For a run rebuilt from messages with a partial gap that can change the cache medians, their `n=` and their paired deltas. The Claude Code transcript parser keeps the partial sum and counts the same gap, and its reader prints a note that the figure sums the messages that reported it; the harness's medians carry no such note, and a partial sum would pass for a total.
- **A value flag given no value took its default** (#959, PR #960) — `--runs --save` ran with the default run count and `--model --save` ran on the default model where one had been asked for, and an empty string was taken as the value (`--model ""` passed an empty model). Any of the ten flags that take a value, given none — the next token is another flag, it is the last argument, or it is an empty string — exits 2 naming the flag.

### Added
- **Eight new tests and two extended** (PR #960) — `agent-ab.test.js` is now 46 cases. Each of the ten fails on v8.77.0's scripts (a control tree built from the tag's `scripts/` plus the new test file fails 10 of 46), the symlink case runs the exact scenario that was reproduced (an untracked file and a local edit in a borrowed clone, both arms, `HEAD` unmoved), and the flag test always passes `--out-dir`, so a regression of it cannot write into the repository's `benchmarks/reports/`. Twenty-one one-line mutants of the fix points were checked on scratch copies and all 21 are caught; the first pass left one, the `cacheWrite` side, because the fixture omitted only the read category — it has its own case now.

### Changed
- **`docs-vp/guide/benchmark.md`** section 7 says what the minimum counts, where a failed run's cost goes and that a cache category some messages omitted is unknown for that run, and replaces the line telling a reader to run against real directories with the behaviour that makes that unnecessary. **`--raw-out`** records gain `usageSource` and `cacheGaps`; the report JSON keeps `schema: 1` and gains fields only.

### Notes
- **Upgrading.** Nothing to do. The harness is under `scripts/`, which the tarball does not carry, so the code the package ships is v8.77.0's with a new version string. No report has been published and nothing but the harness's own test reads one, so the added fields have no consumer to break.
- **Where this departs from #959** (PR #960 lists the choices): **one criterion changed** — the issue's check that an arm resolves inside the temp root is replaced by the `.git` guard, because once the clone is resolved the copy of a real directory is always a real directory, so that check could not fire and could not be tested, while a linked `.git` does arrive through the copy. Two consequences of what the issue asked for are worth stating: **the default plan is stricter** — the minimum and the default are both four, so one failed run in any cell makes the report not publishable, which is the method's own statement applied to completed runs and not a new rule, and a plan that wants slack asks for more; and **a partly-reported cache category is `null`, not a partial sum**, where the transcript parser keeps the sum and its reader says so.
- **Published metrics.** Every figure reproduces v8.77.0's reports leaf for leaf apart from their version and date stamps, step timings and captured output tails (the 43 canonical clones for the matrix, where the six reports it rewrites have zero differing leaves; the 50 as real directories for the honest benchmark and the gates): token reduction 95.7%, hit@5 80.4%, prompt reduction 44.4%, task success 61.9%, test-discovery F1 98.0% (28 repositories), the grounding corpus (43 repositories), the third-party corpus 59 of 83 (71.1%), `hard` 71.1% (64 of 90 — the headroom to the 70% floor is still one task), `mined` 41 of 60 and the JVM split 25 of 61, and the honest comparison 92.8% (116 of 125) against grep's 40.0% (50 of 125), lift 2.32×; and the determinism (43 repositories), source-root (37 repositories), grounding, squeeze and JVM call-graph gates pass. That is the expected result: the release changes no ranking, extraction or detection code and the scripts are not indexed; the one indexed file it touches, the extended test file, has byte-identical signatures, line anchors included. Two leaves differ, both on the grep side: SigMap's own output files hold 126 of the 625 top-5 places the scan returned (127 before; the retrieval guide quotes it and is updated), and one grep-MRR leaf no page quotes, the large bucket's, reads 0.138 (0.139 before). No hit count moved. The scan reads the generated block of whichever commit is measured, so the figures were re-measured on a clean checkout of the final commit until two passes agreed.
- **Not done.** The live run (`npm run benchmark:agent-ab -- --dry-run` first, `--repos gin,flask` for a first pass) and the decision whether to publish its numbers; closing #876, whose own comment disproved its premise; and what v8.76.0 and v8.77.0 listed as not done and this release does not touch — the `knowledge-map` and `mined-expansions` caches that count each other's file, the any-depth `build/` skip (x071, #893 §3), #893 §4, the words cache at generation, #689 and the two ingester spikes (#690, #691).

---

## [8.77.0] — 2026-10-13

Minor. **An agent-level A/B harness: the same question, with and without SigMap, against a real coding agent — measured** ([#955](https://github.com/manojmallick/sigmap/issues/955), closing [#812](https://github.com/manojmallick/sigmap/issues/812), PR [#956](https://github.com/manojmallick/sigmap/pull/956)). Every published efficiency figure was modeled — `task_success_proxy_pct` is derived from retrieval tiers, `prompts_per_task` is modeled, savings are `baseline − emitted` at chars/4 — and the one measured agent-side number, `benchmark:llm-ablation`, is a single tool-less completion. Nothing had watched an agent *with tools* do the same work with and without SigMap, so no claim about tool calls, tokens or cost had been observed end to end. `npm run benchmark:agent-ab` does: it runs Claude Code on the labelled third-party questions of the xrepo corpus, each arm in a clean copy of the pinned commit (one copy per repo and arm, reused for its tasks and runs), and records tool calls, tokens per billing category, cost, wall time and whether the answer named the right file. **No figure is published by this release.** A result needs an `ANTHROPIC_API_KEY` and a budget, and the harness was exercised offline end to end against a fake agent, not against a live one.

### Added
- **`npm run benchmark:agent-ab`** (#812, #955, PR #956) — `scripts/run-agent-ab.mjs`, opt-in and never in the default suite or CI. `--dry-run` prints the plan, the run count and the spend if every run reaches its cap (`runs × --max-budget-usd`; the cap is Claude Code's own, forwarded and not enforced here) and starts nothing — it reads only the pinned clones, with a read-only `git rev-parse` each; without `ANTHROPIC_API_KEY` it explains and exits 0. Flags: `--repos`, `--tasks-per-repo` (default 1), `--runs` (default 4, the minimum a result needs), `--model` (default `claude-sonnet-5-5`), `--max-budget-usd` (default 1 per run), `--timeout-ms`, `--claude`, `--save`, `--allow-unpublishable`, `--json`, `--raw-out`, `--out-dir`, `--max-consecutive-failures`. A flag it does not know is an error, not a silent default.
- **The method, in three files under `scripts/lib/`** (#812, PR #956) — `agent-ab.mjs` is pure: the question set (the first K tasks by id per repo — a rule, not a hand-pick), the prompt, hit@5 scoring on the paths an answer names, the statistics, the arm-integrity check, the run schedule, the paired rollups and the report. `agent-ab-arms.mjs` builds each arm as a hard-reset, cleaned copy of the pinned clone (`benchmarks/repos/<name>` must be a real directory — see the known gaps below), so nothing another suite or a hand-run `sigmap` left in the shared clone can reach the no-SigMap arm; the SigMap arm alone gets `gen-context --adapter claude`'s section, a `sigmap` shim that runs this checkout, and its MCP server, which is probed with `initialize` and `tools/list` before the first paid run. `agent-ab-claude.mjs` drives Claude Code with `--bare` (no CLAUDE.md auto-discovery, hooks or memory, so the operator's own instructions cannot reach the no-SigMap arm), `--strict-mcp-config` and the prompt on stdin, spawned without a shell; its `stream-json` output is parsed as untrusted — no `result` event is a failed run.
- **An arm is verified from the run's own `init` event** (#812, PR #956) — the no-SigMap arm must hold no sigmap server or tool, the SigMap arm must hold the server connected, neither may hold an edit, web, sub-agent or notebook tool or an MCP tool that is not SigMap's, and the two must hold the same built-ins; a run that contradicts its arm aborts the whole plan before any report is written. The shell restriction itself is requested of the agent (`--tools`, `--allowedTools`, `--permission-mode dontAsk`) and not verified by the harness, because the `init` event lists tool names, not Bash patterns.
- **The #682 contract on every figure** (#812, PR #956) — usage and tool calls are `agent-reported`, cost is the agent's own `total_cost_usd` or, only when it is absent, the dated table's uncached-input floor shown with `≥`, wall time is `measured`. Cost classes are separate series and never blended, an unreported metric is `n/a`, not `0`, a failed run (a timeout, an agent error) counts against the pass rate and is left out of every series, and token sums are billing categories, not "context size".
- **Statistics** (#812, PR #956) — the median over the completed runs of at least four requested per arm per task, arms interleaved and counterbalanced; min and max in the Markdown, and the standard deviation as well in the JSON; repo rows paired per task (with fewer / the same / more). Fewer than four requested runs makes the report say `NOT PUBLISHABLE` and `--save` refuse without `--allow-unpublishable`; three failed runs in a row stop the plan.
- **38 tests** (PR #956) — `agent-ab.test.js`: the method, the adapter, arm preparation on a throwaway git repo (the shared clone's working tree byte-identical afterwards) and the CLI end to end against a fake `claude`. Twenty-eight mutants of the harness were checked, one defect on a scratch copy each, and all 28 are caught; the one that survived the first pass — a preflight probe that passed a server listing no tools — was a real gap and has its own test.

### Changed
- **`docs-vp/guide/benchmark.md`** gains section 7, the agent-level A/B: what it measures, the method, the cost guard, and that no figure is published yet. `version.json` `tests` reads 252, for the new test file.

### Notes
- **Upgrading.** Nothing to do. The harness is under `scripts/`, which the tarball does not carry; `src/`, `packages/` and `gen-context.js` change by their version string only, so the code the package ships is v8.76.0's; its `package.json` gains one `benchmark:agent-ab` script entry, which points at a file the tarball does not carry, as the other `benchmark:*` entries do.
- **Where this departs from #812** (all seven are in PR #956): **Bash is enabled in both arms**, restricted to `grep`, `ls`, `cat`, `head`, `tail` and `wc` — SigMap's own generated section tells an agent to run `sigmap ask` in the terminal, so an arm with no shell would have been handed instructions it cannot follow, and an agent without SigMap searches with grep (the shell can still read an absolute path outside the copy); **third-party corpus only** — the self repo holds its own answer key and its own generated context, and the corpus has none of it (the exclusion is the corpus, not a filter); **one adapter** — Claude Code, which `--bare` authenticates with `ANTHROPIC_API_KEY` or an `apiKeyHelper` and never with a login (the harness gates on the key), so a subscription login cannot drive it; **the harness lives in `scripts/lib`, not `src/eval`**, so the tarball and the supply-chain surface are unchanged; **the `stream-json` shape is the documented one, not yet observed live** — a missing `result` event is a failed run and a missing `init` event stops the plan, and anything else the parser cannot read becomes `n/a`; **cost falls back to the table's uncached-input floor**; and it is **POSIX only**, the `sigmap` shim being a `sh` script.
- **Published metrics.** Every figure reproduces v8.76.0's reports leaf for leaf apart from their version and date stamps, step timings and captured output tails (the 43 canonical clones for the matrix, where the six reports it rewrites have zero differing leaves; the 50 as real directories for the honest benchmark and the gates): token reduction 95.7%, hit@5 80.4%, prompt reduction 44.4%, task success 61.9%, test-discovery F1 98.0% (28 repositories), the grounding corpus (43 repositories), the third-party corpus 59 of 83 (71.1%), `hard` 71.1% (64 of 90 — the headroom to the 70% floor is still one task), `mined` 41 of 60 and the JVM split 25 of 61, and the honest comparison 92.8% (116 of 125) against grep's 40.0% (50 of 125), lift 2.32×; and the determinism (43 repositories), source-root (37 repositories), grounding, squeeze and JVM call-graph gates pass. That is the expected result: the release changes no ranking, extraction or detection code, and the one file the index gains is the new test file (the scripts are not indexed). Three leaves differ, all on the grep side: SigMap's own output files hold 127 of the 625 top-5 places the scan returned (126 before; the retrieval guide quotes it and is updated), and two grep-MRR leaves, which no page quotes, read 0.188 for the easy split and 0.295 for the small bucket (0.189 and 0.299 before). No hit count moved: grep's 50 of 125 and SigMap's 116 of 125 hold, and so does every other leaf of the autopsy. The scan reads the generated block of whichever commit is measured, and v8.76.0 itself read these same values on its first pass before settling on the others, so they were re-measured on a clean checkout of the final commit until the passes agreed.
- **Known gaps in the harness**, found by this release's own claims review. Each is a code change, so none is in this release's commit: **a symlinked clone is reset and cleaned in place** — an arm is a copy of `benchmarks/repos/<name>`, and a symlink is copied as a link, so in the borrowed-clone worktree layout `git reset --hard` and `git clean -ffdx` run in the shared clone and delete its untracked files and local edits (reproduced on a throwaway repo; the tests cover real directories only), so run it against real directories until that is fixed; **`NOT PUBLISHABLE` counts requested runs, not completed ones** — a cell where one of four runs completed is not flagged, and `n=` in the per-task table marks the shortfall; **a failed run's spend is not in the cost series** — its partial usage reaches `--raw-out` only, so the cost figures understate what was spent; **a cache category some messages omitted is summed over the ones that reported it** when usage is rebuilt from per-message figures (the Claude Code transcript parser counts that gap, this one does not); and **a known flag given no value takes its default** (`--runs --save`).
- **Not done.** The live run — `npm run benchmark:agent-ab -- --dry-run` first, `--repos gin,flask` for a first pass — and the decision whether to publish its numbers; closing #876, whose own comment disproved its premise; #689 and the two spikes, still P3.

---

## [8.76.0] — 2026-10-12

Minor. **An agent can report its own usage, and the session store has one honest view** ([#951](https://github.com/manojmallick/sigmap/issues/951), closing [#685](https://github.com/manojmallick/sigmap/issues/685) and [#687](https://github.com/manojmallick/sigmap/issues/687), PR [#952](https://github.com/manojmallick/sigmap/pull/952); the next step of the P2 epic [#682](https://github.com/manojmallick/sigmap/issues/682)). Automatic session capture was Claude Code only — hooks that read its transcript. An agent SigMap has no hook integration for could be recorded only by someone piping its totals into `session log --from-json`, and the only way to look at the result was a flat `session list`. An agent can now report its own usage through one MCP tool, and `sigmap --report --sessions` shows the most recent sessions (20 by default) per session, per provenance class and per branch, beside a statement of what each agent can report at all. No ranking, extractor or benchmark behaviour changed.

### Added
- **`log_session_usage` MCP tool** (#685, PR #952) — `{ id?, model?, usage?: { in, out, cacheRead?, cacheWrite? } }`, written as the `start` / `usage` / `end` events `session log --from-json` writes, with `source: "agent-reported"`. **Opt-in**: it is listed in `tools/list`, and answers `tools/call`, only with `session.mcpCapture: true`. With it off the server offers the 22 tools it always did — nobody pays its definition tokens ([#878](https://github.com/manojmallick/sigmap/issues/878)) and no count that a page or a test pins moves — and with it on, 23. Reports are cumulative: an agent sends its running totals, the latest report for an id replaces the earlier one, a measured transcript of the same id outranks a self-report, and an `unavailable` report never replaces a usable one. A missing or malformed `usage` is recorded `unavailable` and the reason is returned to the agent — never thrown, never zeros; an omitted cache category is `n/a`, not 0. With no `id`, one is generated per MCP connection (`<id prefix>-mcp-<12 hex>`, such as `cur-mcp-1f3a9c2e44b0`, from a random token, so two connections never share one), and the agent is named from `initialize`'s `clientInfo.name`.
- **`sigmap --report --sessions [--json] [--agent <name>] [--limit <n>]`** (#687, PR #952) — per session: when, agent, duration, branch, model, its provenance label, billed tokens per request category and a cost; then totals with **one line per provenance class and no line that adds classes together**, a per-branch rollup per class, and a coverage block. A sum is a floor (`≥`) when any contributor left a category unreported. It reads the store and generates nothing, and has no over-budget exit code (plain `--report` exits 1 when over budget).
- **A sessions panel and a capture-coverage panel in `--dashboard`** (#687, PR #952) — the same data in `.context/dashboard.html`. Every string from the store is HTML-escaped (the file is opened in a browser, and a repository can ship its own store); an empty store says "No sessions recorded yet" instead of rendering zeros.
- **`src/session/capabilities.js`** (#687, PR #952) — what each agent can report, declared once: Claude Code measured (hooks) or agent-reported; Cursor, Windsurf, OpenCode, Codex CLI and Gemini CLI agent-reported; GitHub Copilot a context-size estimate only, with no usage surface; CI unavailable. `report.js`, the dashboard and the MCP handlers read it and restate no capability of their own (guard-tested), and an agent in the store with no declaration is listed as undeclared rather than guessed at.
- **`src/session/report.js`** (#687, PR #952) — the report as plain data. `sumClass` is the one place usage is merged, and it throws on a row of another provenance class, so no code path blends classes; a guard test pins that the file calls `mergeUsage` in exactly one place.
- **`session.mcpCapture`** (config, default `false`) — the switch above; the `session` block now has four keys.
- **33 tests** — `session-mcp-capture.test.js` (13, driving the real `gen-context.js --mcp` over stdio) and `session-report.test.js` (20). Seventeen mutants of the wiring were checked, one string replacement each on a copy with the bundle rebuilt, and all were caught: the class guard removed, a duration shown for a non-transcript session, the tool always listed, the tool callable while off, invalid usage coerced to zeros, absent usage coerced to zeros, an unknown model priced at $0, the table date dropped from a row cost or from a class cost, the dashboard escaping removed, one bucket for every branch, a constant connection token, `mcpCapture` read as truthy, savings not windowed, an `unavailable` report outranking a usable one, coverage prose hardcoded in the report, and output tokens priced as input.

### Changed
- **`--help` lists `--report --sessions`** (128 usage rows, was 127), and `cli.md`, `config.md` and `mcp.md` gain the report, the new key and the opt-in tool.

### Notes
- **Upgrading.** Nothing to do. `session.mcpCapture` is off, `tools/list` is unchanged, and the store keeps its schema (`schema: 1`, the same five event kinds).
- **Where this departs from #685 and #687** (all six are in PR #952): the cost is an **input-priced floor** — the shipped pricing profile carries a verified standard *input* price per model and nothing else, and its contract is that an unverified figure is `null`, so only the input category is priced, every dollar figure says `≥` and cites the table's date, and a model not in the table is `n/a`, never `$0`; SigMap's savings are printed **once per report as `modeled`**, not per session, because the gain log keys a run by a day bucket or `SIGMAP_SESSION` and never by an agent's session id, so a time-window join would credit every overlapping session with the same savings; a **duration** is shown only for a measured session, because an agent-reported record starts at its first report (it printed `0s` until the first smoke run showed it); `tokens?` and `note?` are replaced by the existing `usage` shape; the tool is listed on opt-in rather than always; and `--report --sessions` has no over-budget exit code.
- **Published metrics.** Every figure but two reproduces v8.75.1's reports leaf for leaf apart from their version and date stamps, step timings and captured output tails (the 43 canonical clones for the matrix, where the six reports it rewrites have zero differing leaves; the 50 as real directories for the honest benchmark and the gates): token reduction 95.7%, hit@5 80.4%, prompt reduction 44.4%, task success 61.9%, test-discovery F1 98.0% (28 repositories), the grounding corpus (43 repositories), the third-party corpus 59 of 83 (71.1%), `mined` 41 of 60 and the JVM split 25 of 61, SigMap's side of the honest comparison 92.8% (116 of 125); and the determinism (43 repositories), source-root (37 repositories), grounding and squeeze gates pass. **Two moved, and both are self-scored.** `hard` reads 71.1% (64 of 90) where v8.75.1 read 72.2% (65 of 90): one task, h006 ("how much money does one query cost for a given model", answer `src/tracking/pricing.js`), went from rank 5 to 7 behind the new `src/session/report.js` and `render.js`, which are about cost per model. The ranker is byte-identical — this release's ranker over the v8.75.1 tree's index ranks all 170 tasks of the three self-scored corpora exactly as v8.75.1's own does (0 differ, and the reverse), while the two trees' own indexes differ on 22 — and the release's `src/` changes alone reproduce the move where its three new or changed test files do not. With the generated recent-changes block on, 25 of the 170 self-scored ranks move (median 1, maximum 6; the 61 JVM tasks, which score third-party clones, do not move) and 22 with it off — the 22 above — and `hard` reads 64 of 90 either way. `hard` is reported, not enforced: the gate's floor is 70% (63 of 90), so the headroom is now **one task**, and the next module about cost or sessions can take it. And **the grep side of the honest comparison reads 40.0% (50 of 125), lift 2.32×, where v8.75.1 published 40.8% (51 of 125), 2.27×** — eleven leaves in two reports (`honest-baseline.json`, `honest-autopsy.json`), all on the grep side. Unlike v8.75.1's, this one is the tree's: the v8.75.1 tag in a clean worktree, run the same way, reproduces 40.8%. One of the 20 tasks that score against this repository, t018 (`src/tracking/logger.js`), had the answer 5th in grep's scan and now has SigMap's own generated `.github/copilot-instructions.md` in that place, which pushes it to 9th; SigMap's output files hold 126 of the 625 top-5 places the scan returned (125 before). The figure has read 40.8%, 40.0%, 39.2%, 40.8% and now 40.0% in v8.73.0 through this release, a task or two each time. Restating the scan so it does not count SigMap's own files (45.6%, 2.04×, unchanged) is still a call for a release, not a side effect of a diagnosis (#905).
- **Found, not fixed.** The `knowledge-map` and `mined-expansions` caches each count the other's file in the mtime scan that keys them. Re-measured at 5909faf: with both in use, six rebuilds in six calls; with the knowledge map alone the second call is cached (2 ms against 274 ms). A realistic MCP sequence — `query_context`, `get_impact`, `get_architecture_overview` — does not thrash, so the reach needs `minedExpansions` on.
- **Not done:** the words cache built during generation (the post-commit hook runs in the foreground, so it is a decision about commit latency), the any-depth `build/` skip (x071, #893 §3), #893 §4 (the per-file host `python3` spawn), verified output and cache prices in the pricing profile (they would turn the cost floor into an estimate), #689 (advisory model hints, SI-6) and the Codex and Gemini ingesters (#690, #691), #876 (obsolete — recommend closing), #935, #812 and #705.

---

## [8.75.1] — 2026-10-12

Patch. **`.context/` now keeps itself out of git** ([#947](https://github.com/manojmallick/sigmap/issues/947), PR [#948](https://github.com/manojmallick/sigmap/pull/948)). Published pages said `sigmap --init` gitignores the directory. `--init` writes a config, a `.contextignore` and a creation-workflow block in `CLAUDE.md`, and nothing in SigMap ever wrote a `.gitignore`, so `git add .` committed the signature index, the run telemetry, the words cache that became default-on in v8.75.0, the last question asked (`session.json`) and, where session capture is on, the session store (a hash of each question unless `session.logQueries` is `full`). No ranking, extractor or benchmark behaviour changed; the only edits to a retrieval module make a cache-key scan skip the new file.

### Fixed
- **`.context/` was never gitignored** (#947, PR #948) — reproduced in a fresh `git init` repository: a plain run, `ask`, and `--init` followed by a run each left `?? .context/` in `git status`, and no `.gitignore` existed (`--init` alone creates no `.context/`). `.context/` now carries its own `.gitignore` holding `*` — the `.pytest_cache` / `.ruff_cache` pattern — written the first time a command uses the directory. It never creates `.context/`, never overwrites an existing `.context/.gitignore` and never edits the repository's own `.gitignore`. It is written at the points commands pass through rather than at the dozens of places that write into the directory: CLI start and exit, the end of every generation (`--watch` and the daemon end on a signal, which runs no exit listener), the MCP server after each tool call that returns, and the session hook, which returns before the CLI registers anything. After a plain run, `ask` and `--init`, `git status` lists nothing under `.context/` and `git add .` stages none of it.
- **Pages that described a behaviour that did not exist** (#947, PR #948) — `cli.md` (the `--dashboard` note) and `retrieval-benchmark.md` (the body-words cache) said `--init` adds `.context/` to `.gitignore`; a comment above the `--dashboard` handler said the same. They now say what happens, and the `--init` section carries the detail. The v8.59.0 entries that repeat the claim (#782) are history and are left as written.

### Added
- **`sigmap doctor` row `Local state in git`** (#947, PR #948) — files under `.context/` that git tracks warn with `git rm -r --cached .context` (an ignore rule never untracks, so a repository that committed the directory under an earlier version keeps tracking it); `.context/` ignored and untracked is ok; not ignored warns. The row is absent when there is no `.context/` or no git repository.
- **`src/util/context-dir.js`** (`ensureSelfIgnore`, `isSelfIgnore`) and **`test/integration/context-dir-self-ignore.test.js`** — 15 cases. Each wiring point was mutation-checked: ten mutants (drop the exit listener, the startup call, the end-of-generation call, the session-hook call, the MCP per-call, either cache skip, the doctor branch; make it overwrite; make it create the directory), all caught. The first run missed the startup call, which an exit listener makes invisible unless a process is killed before it can exit; an idle MCP server that is SIGKILLed now pins it.

### Changed
- **The two scans that key a cache on the newest mtime in `.context/`** (`knowledge-map`, `mined-expansions`) skip the new file, so creating it invalidates nothing.
- **A command run in a repository whose `.context/` predates this release adds one file there**, once — `.context/.gitignore` — including commands that otherwise write nothing, such as `compare`. Two tests asserted the old behaviour and were adjusted, not loosened: `audit-high` H1 allows exactly that file, and `review-pr`'s "SigMap-generated output" repro stages `.context/` by force, because `git add -A` no longer does.

### Notes
- **Upgrading.** Nothing to do for a repository that never committed `.context/`. One that did keeps tracking it; `sigmap doctor` says how many files and prints the command (`git rm -r --cached .context`; the files stay on disk).
- **Published metrics.** Every figure but one reproduces v8.75.0's reports leaf for leaf apart from their version and date stamps, step timings and captured output tails (the 43 canonical clones for the matrix; the 50 as real directories for the honest benchmark and the gates): token reduction 95.7%, hit@5 80.4%, prompt reduction 44.4%, task success 61.9%, test-discovery F1 98.0% (28 repositories), the grounding corpus (43 repositories), the third-party corpus 59 of 83 (71.1%), `hard` 65 of 90 at +0.0pp on both gated corpora, SigMap's side of the honest comparison 92.8% (116 of 125); and the determinism, source-root (37 repositories), grounding and squeeze gates pass. **The grep side of the honest comparison reads 40.8% (51 of 125), lift 2.27×, where v8.75.0 published 39.2% (49 of 125), 2.37×** — eleven leaves in two reports (`honest-baseline.json`, `honest-autopsy.json`), all on the grep side. It is not this release's: the v8.75.0 tag, run the same way on the same clones in a clean worktree, reads 51 of 125 too. Two of the 20 tasks that score against this repository (t018, `src/tracking/logger.js`, and t020, `src/mcp/handlers.js`) have the answer in grep's top five where the published run did not, and SigMap's own generated files take 125 of the 625 top-5 places where they took 128. The one file this release adds to each clone's `.context/` was measured with and without: the same 40.8% either way. Cause not isolated beyond the environment — the same wobble v8.73.0, v8.74.0 and v8.75.0 each recorded; the scan is unchanged and the figure is published as measured (the alternative is the call #905 left open: restating the baseline).
- **Found, not fixed.** The `knowledge-map` and `mined-expansions` caches each count the other's file in the mtime scan that keys them, so with both in use every call rebuilds — three rounds of `loadOrBuild` then `loadOrMine` printed six rebuilds in six calls. `minedExpansions` is opt-in, so the reach is small, and it is unrelated to this release.
- **Not done:** the words cache built during generation (v8.75.0's follow-up: the first query after a regeneration pays about 0.6–0.85 ms per indexed file), the any-depth `build/` skip (x071, #893 §3), #893 §4 (the per-file host `python3` spawn), #876 (obsolete — recommend closing), #935 (needs a larger labelled third-party corpus), #812 and #705.

---

## [8.75.0] — 2026-10-11

Minor. **`retrieval.bodyWords` is on by default** ([#674](https://github.com/manojmallick/sigmap/issues/674), [#943](https://github.com/manojmallick/sigmap/issues/943); the weight and length work and the secret fix are PR [#944](https://github.com/manojmallick/sigmap/pull/944), the flip is this release's). Each file's rare body words — the words its signatures drop — take part in ranking in a field of their own, so a question asked in the words the code uses to do something can reach the file that does it. On the third-party corpus the shipped ranker reads **59 of 83 (71.1%)** where it read 42 (50.6%), winning 18 tasks and losing one, with MRR 0.354 → 0.496; the honest corpus reads **92.8% (116 of 125)** where it read 89.6% — the 90% [#674](https://github.com/manojmallick/sigmap/issues/674) asked for. Opt-in since v8.68.0, it was held there by one task of `hard`: on the v8.74.0 tree it read −1 there against a rule that asks for no net-negative corpus. A held-out sweep of eleven weight × length cells found that **not counting the words into a document's length** is the reproducible part, and that is what ships. It also hardens body words, which had no secret handling and then an incomplete one.

### Changed
- **`retrieval.bodyWords` defaults to `true`** (#674, #943) — `ask`, `--query` and the MCP `query_context` tool read `.context/body-words.json`, built on the first query after `sigmap` regenerates the index (about 1–2 s on a 2–3k-file repository, measured: Django's 2,086 indexed files 1.7 s, Laravel's 2,618 1.5 s, the line filter included) and never added to the generated context, the signature index or anything rendered into a prompt. `{ "retrieval": { "bodyWords": false } }` turns it off.
- **Body words sit in a field of their own at weight 0.6 and add no length** (PR #944) — through v8.74.0 they joined the prose field and were counted into BM25's length normaliser, which lengthens exactly the files with the most source to say. Not counting them beats counting them by +2 or +3 on the third-party corpus at every weight tried (0.2 to 0.8), by one on `easy` at every weight, never worse on `jvm` or `mined`, and never helps `hard`. `bodyField: 'prose'` selects the old placement.
- **The benchmarks measure what ships** (PR #944) — `src/eval/runner.js` builds a repository's body words in memory when its `gen-context.config.json` or the default turns them on, so `sigmap --benchmark`, the gates and the honest benchmark score the ranker as shipped and leave a pinned checkout untouched; the honest benchmark passes its repository. The signal arms are flag-aware: `plain` is what ships, and the `body words` row is the ablation (the flag turned off).
- **Baselines re-recorded** — `benchmarks/xrepo-baseline.json` (42 → 59 of 83, per-repo counts up in 12 repositories and down in none), `benchmarks/retrieval-baseline.json` (`mined` 37 → 41 of 60, `jvm` 21 → 25 of 61, `easy` 18 → 19 of 20, `hard` unchanged at 65 of 90; the `hard` entry it held, 75.6%, had not reproduced since v8.55.0 and now reads what the gate measures, 72.2%), `benchmarks/reports/signal-arms.json` and the honest reports.

### Added
- **`npm run benchmark:body-weight-sweep`** (#943, PR #944) — `scripts/run-body-weight-sweep.mjs` and `scripts/lib/body-weight.mjs`. Every task of the six corpora is ranked with no body words, with them as they shipped through v8.74.0 and with eleven weight × length cells fixed before the run; a variant is judged by the default rule applied to the whole table and to each half of xrepo and `mined`. The report is `benchmarks/reports/body-weight-sweep.json`; the guide's table is pinned to it row for row.
- **`bodyField`, `bodyWeight` and `bodyLength` options on `bm25rank`**, **`bodyWordsOn(cwd)`** in `src/eval/runner.js` and **`buildFor(cwd, index)`** in `src/retrieval/body-words.js` — the last builds a repository's words with nothing written.
- **`docs-vp/guide/retrieval-benchmark.md`** — "Weighting the body words (#943)", and the diagnosis section re-measured on the shipped ranker.

### Fixed
- **Body words could carry a credential into `.context/body-words.json`** (PR #944 and this release) — signatures pass the secret scanner and body words did not, so a repository holding `AKIAIOSFODNN7EXAMPLE` wrote `akiaiosfodnn7example` into a file that is neither the source nor redacted. PR #944 blanked the lines the scanner's patterns flag; a review before the default flipped found what that left (unquoted `api_key: …`, JSON-style `"password": …`, `mongodb+srv://` userinfo, tokens that tokenizing splits below any length rule, PEM block bodies), and the filter now also blanks, whole, any line that assigns a credential-named key, carries a URL password, holds a bearer or token-family value, sits in a PEM block, is over 2,000 characters or holds a 20-character run of letters and digits, with the free-text patterns `sigmap redact` uses applied too. The cache schema is 3. It is a filter, not a guarantee, and `.context/` is local.
- **An index key outside the repository was read** (this release) — a committed `.github/copilot-instructions.md` can name `../x`, an absolute path or a link out, and the words were built from whatever it named, `/dev/zero` included. A key that is absolute, climbs out, links out or is not a regular file is never read.
- **`plan`, `evidence` and `validate --query` ignored `retrieval.bodyWords`** (this release) — with the default on, `ask` found a file and `plan` printed "(no files found)"; the four commands now take their words from one place, `forRepo()` in `src/retrieval/body-words.js`, and the benchmark runner resolves the flag through the config loader, `extends` included, as `ask` does.
- **A cache that cannot be written was rebuilt on every query** (this release) — a read-only checkout or a sandboxed MCP server paid the whole build per request; the words are now kept for the life of the process per index stamp, and a cache that can be written is written beside and renamed.

### Notes
- **Published metrics.** The matrix reproduces v8.74.0 leaf for leaf — token reduction 95.7%, hit@5 80.4%, prompt reduction 44.4%, task success 61.9% — because the retrieval benchmark ranks with bare `bm25rank`, which has no body words, penalties or graph; test-discovery F1 reads 98.0% (28 repositories), the grounding corpus holds 43 repositories above their floors, and the cross-suite determinism, source-root, grounding and squeeze gates pass. What moves is everything scored through the shipped ranker: xrepo 71.1%, `mined` 68.3%, `jvm` 41.0%, `easy` 95.0%, `hard` level at 72.2%, and the honest corpus 92.8% against a grep baseline of 39.2% (49 of 125), lift 2.37×. The grep side moves down by one task (50 → 49) with the release's own text; the scan is unchanged, and the count of top-5 places SigMap's own generated files take has moved at each of the last several releases (127, 126, 127, 126, 127, 128 of 625).
- **The signal arms, re-measured on the shipped ranker** (net tasks against plain, won / lost): body words switched off −30 (4 / 34) — xrepo −17 (1 / 18), `mined`, `jvm` and the honest corpus −4 each, `easy` −1, `hard` +0 (3 / 3); mined expansions −4 (3 / 7), no longer a win on xrepo where it was +3 with the words off; the call-graph boost −8 (3 / 11), negative on four of the six corpora; centrality and surface enrichment change no hit.
- **The pre-registered pick was not shipped.** The sweep's rule — the mildest cell that meets the default rule — names `w0.3-ignore`. By the time the report was recorded the placement it would replace met the rule too (`hard` h087 moves with edits unrelated to its answer; adding one pin test to the PR moved a cell), and `w0.3-ignore` does not beat it where the corpus does not move with this repository: level on xrepo and `jvm`, one task behind on the honest corpus, one ahead on `easy`. The length treatment alone, at the weight the words already carried, is what the data supports; the guide says it was chosen after the table was seen.
- **Cost not measured at scale.** The first query after a regeneration builds the words at about 0.6–0.85 ms per indexed file; at 50,000 files that is of the order of 30–45 seconds, once, and nothing larger than 2,618 files has been timed. Building it during generation instead is the obvious follow-up.
- **Not done:** the any-depth `build/` skip (x071, Astro's `core/build/`), #893 §4 (the per-file host `python3` spawn), #876 (obsolete: its own correction comment — the duplication was never real, and excluding the bundle regresses `easy` t006 — recommend closing), #935 (needs a larger labelled third-party corpus), #812 and #705. #943 closes with this release; #674 closes with it too — its last acceptance box, the honest corpus at 90%, is met as shipped.

---

## [8.74.0] — 2026-10-11

Minor. No retrieval or ranking number moves, and one published figure does: the grep side of the honest comparison reads 40.0% (50 of 125), lift 2.24×, where 8.73.0 published 40.8% (51 of 125), 2.20× — the scan reads the release's own text and no scan code changed (see Notes). The hop-1 import-graph boost was measured with a rule chosen on one half of the data and scored on the other, and **no damping rule earned the change**, so `rank()` behaves as 8.73.0 did. Two defects the third-party gate surfaced are fixed: a SwiftPM `Tests/` directory outside `srcDirs` was indexed under a different key on macOS and not at all on Linux, and the seven checkouts only the xrepo gate uses skewed the two suites whose published figures depend on the exact set of clones. PR #940 (#939; closes #883, closes #892; refs #935, #893, #674).

### Added
- **`graphDamping` on `rank()`** (#935, PR #940) — an opt-in bound on how much hop-1 boost one file may accumulate from the import graph: at most `maxBonuses` bonuses, at most `maxShare` times its own score in total beyond the first bonus, or each successive bonus scaled by `decay`. The first bonus is never damped, so a rule can reorder files that matched on their own and can never hide a neighbour. Absent, ranking is identical to 8.73.0 by construction (0 of 83 xrepo per-task rank differences, and a test pins that an absent, empty or unknown option is inert), and no config key, CLI flag or MCP tool switches a rule on: the option exists so the sweep below can turn it.
- **`npm run benchmark:graph-damping-sweep`** (#935, PR #940) — `scripts/run-graph-damping-sweep.mjs` and `scripts/lib/graph-damping.mjs`. Every task is ranked under the shipped graph, the complete graph and ten rules fixed before this run, after an exploratory one; a rule is chosen on one half of xrepo (by repository) and of `mined` (by task) and scored on the other half and on `hard` / `easy` / `jvm`, which tuning never touches, with the folds swapped. The honest corpus is scored without an import graph and cannot move. Recorded to `benchmarks/reports/graph-damping-sweep.json`.
- **`testRootDirs(cwd)`** (#893 §5, PR #940) in `src/analysis/index-state.js` — the test-root directories of a repo, matched case-insensitively and spelled as they are on disk. `collectTestEntries` and `buildTestCoverageIndex` call it, and the classifier (`augmentedReason`) lowercases a path's first segment against the same `TEST_ROOTS`, so the collector and the classifier still cannot drift.
- **`xrepoOnly`** (#893 §7, PR #940) — a flag in `benchmarks/xrepo-repos.json` on the seven checkouts no other suite expects (tokio, excalidraw, django, phoenix, astro, plenary, godot-demo-projects), and `scripts/lib/benchmark-repos.mjs`, the one place that skips them. A symlinked checkout counts as a directory there (see Changed).
- **Guards** (PR #940) — `test/integration/graph-damping.test.js` (15 cases: the option is inert when absent, the first bonus is never damped, each rule bounds accumulation and nothing else, the selection breaks ties toward the milder rule and a flat table chooses nothing, the guide's results table is the saved report's, row for row, and its fold table names the rule each fold chose), three cases in `index-population.test.js` and four in `xrepo-corpus.test.js`.
- **`docs-vp/guide/retrieval-benchmark.md`** (PR #940) — a section "Calibrating the neighbour boost (#935)" with the table, the folds and the call.

### Fixed
- **A SwiftPM `Tests/` directory outside `srcDirs` was indexed under the lowercased key `tests/…` on macOS and not at all on Linux** (#893 §5, PR #940) — `TEST_ROOTS` is lowercase and was joined onto the repository root, which a case-insensitive filesystem resolves and a case-sensitive one does not, so the same checkout had a different index per platform. Inside `srcDirs` — zero-config detection selects `Tests` for Alamofire — macOS held the files twice, under both spellings, and Linux once. Control on a fixture with `Tests/NetworkingTests/PacerTests.swift`: 8.73.0's `gen-context.js` writes `tests/NetworkingTests/PacerTests.swift` on macOS; 8.74.0 writes `Tests/NetworkingTests/PacerTests.swift`, and the classifier now reads a capitalised first segment as a test root instead of calling the entry stale.
- **`benchmark:test-discovery` and `validate:grounding-coverage` measured the xrepo-only clones whenever `fetch:xrepo` had been run** (#893 §7, PR #940) — they enumerate `benchmarks/repos` whole, and are the two whose published figure or gate depends on the exact set of clones. With all 50 clones present they now skip the seven: test-discovery reads 98.0% F1 over 28 repositories and the grounding gate passes on 43. Measured here on the v8.73.0 tag with all 50 clones present, test-discovery read 95.3% F1 over 33 repositories (3,118 implementations scored) where the canonical figure is 98.0% over 28 (2,377); #893 §7 recorded the grounding gate failing once per clone with `no recorded floor`. The "set the seven clones aside" warning is gone from the benchmark guide.

### Changed
- **A capitalised `Tests/` root outside `srcDirs` is now indexed on Linux, under its own spelling** (PR #940) — 8.73.0 skipped it there and, on macOS, held it under the lowercased `tests/…` key until the next full run; where detection already selects `Tests` as a source root it was indexed once on Linux and twice on macOS, and is now indexed once on both. The xrepo gate reads 42/83 on macOS with 0 of 83 per-task rank differences against the baseline, and the Linux CI gate passed on PR #940.
- **`benchmark:test-discovery` and `validate:grounding-coverage` include symlinked checkouts** (PR #940) — 8.73.0 listed `benchmarks/repos` with `Dirent.isDirectory()`, which is false for a symlink, so a worktree that borrows its clones by link measured nothing; the shared helper follows links. `validate:source-roots` and `validate:benchmark-determinism` still enumerate the directory themselves and were left alone on purpose: the source-root gate's rows and its "PASS — N repos" line grow with the clones present (its baseline holds 33 repositories, none of the seven), and the determinism gate only counts.

### Notes
- **#935, measured.** Net hits against the shipped ranker, with the complete graph handed to `rank()`: no rule — xrepo 42/83, `hard` 65/90, `mined` 37/60, `easy` 18/20, `jvm` 21/61. The complete graph with no rule is +0 on xrepo (won 3, lost 3); `cap16` is +1 / +1 / 0 / 0 / 0; `cap8` is +2 / +3 / 0 / 0 / −1 and reproduces the lead in #935 row for row; `decay0.9`, the best xrepo reading, is +3 / +3 / 0 / 0 / −2. The guide's default rule asks for at least +5 on xrepo and no corpus net-negative, and no row meets it. The two folds choose different rules (`cap12`: held out xrepo +1, `hard` +1, `jvm` −1; `cap4`: xrepo +0, `hard` +3, `jvm` −2). One xrepo task is 1.2 points and the best rule's whole lead is three tasks, so a larger labelled corpus is the lever, not another rule. #935 stays open.
- **A hop-2 seeding knob was tried and removed.** Letting a boosted file seed hop 2 once instead of once per bonus changed nothing: a hop-2 neighbour is by construction a file no matched file imports, so the multiplicity is always one.
- **Only MCP `query_context`, `sigmap --benchmark` / `--eval`, the benchmark harnesses and a library caller of `rank()` hand the ranker an import graph.** `ask`, `--query` and the honest benchmark do not, so nothing in the damping section can move them.
- **`benchmarks/reports/graph-damping-sweep.json` carries version 8.73.0** — it was recorded on the 8.73.0 tree before the bump (PR #940), as `body-words-sweep.json` carries 8.67.0; the measurement is the same code.
- **Published metrics** — every figure holds except the grep side of the honest comparison. A fresh run on the shipping tree (the 43 canonical clones for the matrix; the 50 as real directories for the honest benchmark and the gates, with the seven xrepo-only clones left in place for the first time) reproduces token reduction 95.7%, retrieval hit@5 80.4%, prompt reduction 44.4%, task success 61.9%, test-discovery F1 98.0% over 28 repositories, the grounding corpus (43 repositories at or above their floors), the third-party corpus (50.6%, 42 of 83, 0 per-task rank differences against v8.73.0) and SigMap's 89.6% on the honest corpus. The grep baseline reads **40.0% (50 of 125), lift 2.24×** where v8.73.0 published 40.8% (51 of 125), 2.20×: `src/tracking/logger.js` (t018) is displaced from the scan's fifth place by one generated file again, and the v8.72.1 tag reads the same 50 / 125 by this recipe. No scan code changed, and `rank()` is unchanged with `graphDamping` absent; the scan reads the release's own text. `hard` / `mined` / `easy` / `jvm` read 72.2 / 61.7 / 90.0 / 34.4% with 0 of 231 task class changes against v8.73.0 (13 ranks move within their class, the repository's own index gaining files).
- **Not done:** the any-depth `build/` skip (x071, Astro's `core/build/`; about 17 walkers apply `exclude.has(e.name)` and it needs one shared skip primitive first), #893 §4 (the per-file host `python3` spawn), #876 (a region-aware rule for the bundled entrypoint), flipping `retrieval.bodyWords` to default (#674), #812 and #705. #883 and #892 close with this release: every acceptance box was met by #894, which said `refs`.

---

## [8.73.0] — 2026-10-10

Minor. The commands that report a blast radius now look where SigMap indexes. `sigmap --impact`, the blast radius in `sigmap plan`, the MCP `get_impact` and `get_method_impact` tools, the live overlay's `freshen()` and the call graph walked a hard-coded `src app lib …` list instead of the source roots detection chose, so on a repository whose code is in `django/`, `packages/*`, `internal/` or the repository root the import graph and the call graph saw nothing at all. Of the 50 pinned benchmark clones, 29 had an empty import graph — 26 of them with no `srcDirs` pin, and 12 in languages the graph does not read; 21 of the 26 now have files in it, 15 of those with resolved import edges, nine more unpinned repositories grow, and none loses a node or an edge (#934). Repositories with no import edge at all: 30 → 15. What the ranker is handed is unchanged on purpose, and measured — see Notes.

### Added
- **`src/graph/src-dirs.js`** (#934, PR #936) — one answer to "which directories does a graph walk start from": the project's pinned `srcDirs`, else the roots detection chose **plus** the conventional names (`src app lib R inst` for the import graph, `src app lib` for the call graph) — a union, so a directory the walk reached before is still reached (the zero-config walk now also skips the names the index skips — see Changed; no benchmark clone lost a node to it). A pin keeps the caller's own exclude list, so a pinned repository's graph is what it was; detected roots use the index's exclude list (`node_modules` and `.git` always), because a detected root can be `.`, a flat Go module (cobra, gin, gorm, echo). Detection is remembered for 10 s per directory — the MCP server asks on every read — and the config file is never cached. It reads `gen-context.config.json` only: an `extends` base is not followed.
- **`buildRankingGraph` and `buildRankingCallFileGraph`** (#934, #935, PR #936) — the graph the ranker is handed, kept exactly as the two builders resolved their directories before this release. The eval runner, the MCP `query_context` tool, the opt-in centrality and call-graph boosts and the seven benchmark scripts that score them call these, so no ranking input moved (Notes; the one exception is under Changed).
- **A guard** (PR #936) — `test/integration/graph-follows-detected-roots.test.js`, 26 cases: the resolver, the import graph on a Django-shaped package and a flat Go module, the call graph, MCP `get_method_impact` and `get_impact`, CLI `--impact` and `plan`, `freshen`, the cached knowledge map, the three table-driven resolvers and the ranking contract. Its detection cases fail against v8.72.1 (the file cannot load there); the three resolution cases assert that the table-driven resolvers return what the old scan returned; the JVM cost case builds a 2,500-file repository in 208 s on v8.72.1's resolver and under a second here.

### Fixed
- **`--impact`, `plan` and MCP `get_impact` reported an empty blast radius with no warning, and `get_method_impact` answered "symbol not found in the call-graph", on a repository with no `srcDirs` pin whose code is not under `src`, `app` or `lib`** (#934, PR #936) — Django 0 → 2,971 files in the graph (8,800 import edges), Astro 0 → 1,890, Rails 0 → 1,234, Tokio 0 → 770, Excalidraw 0 → 655, okhttp 0 → 367, gson 0 → 262, retrofit, rich, gin, gorm, echo, cobra, httpx and kotlinx-coroutines: 15 repositories gain resolved import edges where they had none. Six more gain files and no edges — Zod (399 files; its TypeScript imports `./x.js` for `x.ts`, which the resolver does not map, as before) and five small repositories in languages the graph does not read (alamofire, dio, fmt, libuv, upickle). Nine repositories that had a partial graph grow (axios 64 → 202, express 7 → 141, clap 22 → 140, phoenix 75 → 224, shiny 244 → 437). The same graph builders feed `review-pr`, `verify-plan`, `ask --with-source`'s blast radius, `--diff` risk scoring and `sigmap wiki`, which follow the detected roots now too. The CLI `--callers` and `--callees` were not affected — the CLI core passes `config.srcDirs` — but their MCP twin was.
- **`freshen()` did not heal an edit under a detected root outside `src app lib packages services api`** (#934, PR #936) — that was its fallback, so on Django an edited `django/urls/resolvers.py` kept answering from the pre-edit index until the next full run.
- **Go, JVM and Elixir import resolution scanned every file for every import** (#934, PR #936) — O(imports × files), with one `path.normalize` per file per import (two in the JVM loop). v8.72.1 paid for it on its pinned and conventional layouts — a pinned akka, 398 files, took 4.6 s to graph — and with the roots detected an unpinned akka (960 files) took 29.6 s, 24 s of it in `graphKey`, i.e. path normalisation. Resolution is now table-driven: the 398-file list builds in 25 ms and the 960-file one in 236 ms (measured on a loaded machine), with byte-identical edges on 15 real repositories.

### Changed
- **The knowledge map is schema 4** (#934, PR #936) — a map written by v8.72.1 holds the graph that was empty on these repositories, and its cache key (the newest `.context` mtime) does not move on upgrade, so `get_impact` and the other map readers would have kept answering from it. It is rebuilt once on first use.
- **The zero-config graph walk skips what the index skips** (#934, PR #936) — `out`, `target`, `vendor`, `coverage`, `__pycache__`, `.next` and the other names in the default `exclude`, in addition to `node_modules`, `.git`, `dist` and `build`, so a file under such a directory is no longer in the graph of a repository without a pin (none of the 50 clones had one). A repository with a pinned `srcDirs` is unaffected.
- **The honest comparison's grep baseline reads 40.8% (51 of 125), lift 2.20×** — v8.72.1 published 39.2% (49 of 125), 2.29×. SigMap's 89.6% is unchanged and so is the scan; the self-repo task set is scored against the live repository, and on a clean checkout of this release the scan keeps two more answers in its top 5 (`src/tracking/logger.js` for t018, `src/mcp/handlers.js` for t020) that SigMap's own generated files had been displacing from the fifth place — 126 of the 625 top-5 places, down from 127. The v8.72.1 tag, measured by the same recipe the same day, reads 40.0% (50 of 125, 2.24×): 39.2% did not reproduce from its own tag, so one task of the movement is the environment and one is the tree. With SigMap's own files left out the scan gives 45.6% (57 of 125, 1.96×), as before. Every surface that states the baseline carries the new figure — the README markers, `version.json`, `latest.json`, the llms files, the benchmark pages and both charts — and earlier entries keep what they published.
- **A file reached through two nested pinned directories is counted once in the call graph** (PR #936) — `srcDirs: ["src/main/java", "src/main/java/com"]` walked the inner tree twice, which also hid a Spring interface's sole implementation behind a duplicate candidate. It is the one way a pinned repository's call graph can differ from v8.72.1's, and it reaches the opt-in call-graph boost.
- **`docs-vp/guide/retrieval-benchmark.md`** (PR #936) — a new section, "The import graph and the ranker (#934, #935)", and the two paragraphs that called the graph gap open now say what changed and what was deliberately held back.

### Notes
- **What the ranker is handed did not change, and that is measured.** With the full graph passed to `rank()`, xrepo reads 42 → 42 hits (won phoenix x062, vue-core x041, flask x032; lost django x029, x030 and flask x033; MRR 0.3543 → 0.3520) with **django 3 → 1**, a per-repo regression an average hides. The hop-1 neighbour boost adds 0.40 for each importing seed to a file that itself matched the query, and its only bound is a hub cutoff of 20% of the graph's nodes — 595 importers on Django's 2,971 files — so `django/core/exceptions.py`, with 180, collects +72 on a base score of 12. The most hop-1 bonuses any one file collected in a query read 6 / 34 / 42 (p50 / p90 / max over the 231 self-corpus queries, whose graphs are at most 398 files) and 1 / 21 / 191 (over the 83 xrepo queries). Calibrating it moves published numbers and is #935; against v8.72.1 xrepo has 0 per-task rank differences and `hard` / `mined` / `easy` / `jvm` read 72.2 / 61.7 / 90.0 / 34.4 % with 0 of 231 task class changes.
- **Published metrics** — every figure holds except the grep side of the honest comparison. A fresh run on the shipping tree (the 43 canonical clones for the matrix, the 50 as real directories for the honest benchmark and the retrieval, xrepo and source-root gates, and the 43 canonical ones as real directories for the test-discovery, grounding-coverage and determinism gates) reproduces v8.72.1's reports leaf for leaf apart from their version and date stamps, the matrix report's step durations, a scratch path inside its captured output and the honest report: token reduction 95.7%, hit@5 80.4%, task success 61.9% (1.58 prompts), test-discovery F1 98.0% (28 repositories, 2,377 implementations), the third-party corpus 50.6% (42 of 83), `hard` 72.2% (65 of 90, headroom 2) and SigMap's 89.6% on the honest corpus. The grep baseline reads 40.8% (51 of 125, lift 2.20×) where v8.72.1 published 39.2% (49, 2.29×) — see Changed. The retrieval gate, xrepo, source-roots, callgraph-jvm, grounding-coverage, determinism, grounding and squeeze gates pass, each naming its corpus.
- **Not done:** the any-depth `build/` skip (x071, Astro's `core/build/` is still excluded from its graph), `.js` specifiers that name a `.ts` file (Zod: 399 files in the graph, no resolved edge), #893 §4 / §5 / §7 and #876. #892 and #883 were finished by #894 and are still open.

---

## [8.72.1] — 2026-10-09

Patch. No shipped code changed: `src/`, `packages/` and the bundled `gen-context.js` are identical to 8.72.0 apart from the version string. This release publishes documentation — the project's architecture decisions, a favicon and a nav logo the site never served, and the removal of a legacy site that no workflow has deployed since April (#930, closing #699; PR #931). The GitHub Pages deploy runs when `main` moves (or is dispatched by hand), so a release is how these reach sigmap.io.

### Added
- **Architecture decisions on sigmap.io** (#705, #930, PR #931) — [`/adr/`](https://sigmap.io/adr/): an index, a template and six records — BM25 over embeddings; hand-written extractors and no tree-sitter; no LLM call on the path that produces SigMap's output, and no network beyond two opt-in paths; the blast-radius score `min(100, 4 × direct + 1 × transitive)`; the centrality prior shipped behind a flag and then deprecated; local append-only NDJSON for shared state, which is why multi-agent shared context (#677) stays deferred. Each has Context, Decision, Why, Consequences, Evidence and Revisit-when sections and lists what the decision costs. ADR 0002 records the exception to "no second engine" (Python's native AST, on by default when `python3` is present), and ADR 0004 records that nothing in the repository explains how the 4:1 weights were chosen. SigMap's private scorecard arithmetic is deliberately not published. #705 stays open: `SUCCESSION.md` and the organisation move need the maintainer to name a credential holder.
- **Two guards** (PR #931) — `adr-records` (35 cases: every part of a record present, a status and date, links resolve, the index and sidebar list every record, and every repository path an ADR cites still exists, so a rename fails the test instead of leaving a published page pointing at nothing) and `legacy-docs-retired` (19 cases: no HTML, sitemap, `robots.txt`, verification or Jekyll file under `docs/`; every legacy URL keeps a redirect stub whose target exists; one `robots.txt`, one verification file, no committed sitemap; every image `config.mts` names is served; every `docs/` path the README links exists; a stale count only in dated history). Mutation-tested: 9 and 10 one-line regressions, every one turning a case red.

### Fixed
- **`sigmap.io/favicon.png` and `/logo.svg` returned 404** (#930, PR #931) — `docs-vp/.vitepress/config.mts` names both, and they sat in `docs-vp/.vitepress/public/`, which VitePress does not serve. They are in `docs-vp/public/` now, so the favicon and the nav logo appear on the next deploy. The unserved directory also held a second `robots.txt` that lacked the two `llms` Allow lines; it is removed, so there is one.
- **`/start.html` had no redirect** (#930, PR #931) — it redirects to the quick start, like the nine other pages the legacy site served.
- **Five tests asserted things about a site that does not deploy** (#699, #930, PR #931) — they read `docs/*.html`; two required a stale count (`29 languages` and `>29<`; the count is 38), one a hand-injected search overlay, and one the `softwareVersion` that every release had to edit by hand and that broke the suite on v8.55.0 and v8.56.0. They read the deployed site now: the 30-second-start commands, the `title:`, local search, and `Release: v<version>` equal to `version.json`. `/update-docs` already syncs that banner, so the per-release hand edit is gone.

### Changed
- **The legacy `docs/` site is removed** (#699, #930, PR #931) — 11 pages, `sitemap.xml`, `robots.txt`, the Search Console file, `_config.yml` and `.nojekyll`. None has been served since the move to VitePress on 2026-04-10 (`pages.yml` builds `docs-vp/`) and the nine old URLs already redirected through stubs in `docs-vp/public/`, so no URL changes for readers. `docs/readmes/`, `RELEASING.md`, `JETBRAINS_SETUP.md` and the three images the README, `scripts/gen-logo.cjs` and `version-json.test.js` use stay.
- **`scripts/check-doc-counts.mjs` exports `HISTORICAL_FILES`** (PR #931) — the new guard reuses the one list of dated-history pages instead of copying it.

### Notes
- **Published metrics** — every figure holds. A fresh run on the shipping tree (the 43 canonical clones for the matrix, the 50 as real directories for the honest benchmark, and the 43 canonical ones as real directories for the test-discovery and grounding-coverage gates) reproduces v8.72.0's reports leaf for leaf apart from their version and date stamps: token reduction 95.7%, hit@5 80.4%, task success 61.9% (1.58 prompts), test-discovery F1 98.0%, the third-party corpus 50.6% (42 of 83) and the honest comparison 89.6% against 39.2% (2.29×). The leaves that move are a scratch path inside the matrix report's captured output, the honest autopsy's count of SigMap's own files in grep's top 5 (126 → 127 of 625) and three grep-baseline MRR leaves at the third decimal (0.192 → 0.193, 0.186 → 0.188, 0.135 → 0.137); the grep scan walks the working tree, and this tree differs from 8.72.0's only in documentation. No hit changes, and the cause is not isolated.

---

## [8.72.0] — 2026-10-09

Minor. `sigmap --watch` stops regenerating everything on every save (#926, closing #675 — the last unaddressed scorecard row, Live 3 → 4). It re-indexes only the files that changed into a live overlay (`.context/overlay.json`) that `ask`, `--query` and the MCP search tools apply over the index, so a save is visible in about the 300 ms debounce; one full run then refreshes the written context files after a quiet window. The overlay *replaces* the indexed entry, and that is the part that matters: the old arrangement could only ever **add** — after a rename, a removed symbol or a deleted file, the stale entry still won — and wiring the watcher to it would have made watch faster at serving wrong results.

### Added
- **A live overlay, `.context/overlay.json`** (#926, #675, PR #927) — entries are `{at, sigs}` (replace the file's signatures), `{at, deleted}` (a tombstone) or `{at, sigs, additive}` (add to whatever the file has). The ranker applies it over `.context/sig-index.json` at read time, and an entry applies only while its `at` is not older than the instant that index's run began (`startedAt`, now recorded in the index head and read without parsing the index); a later full run supersedes and prunes it. It is written atomically, a newer entry is never overwritten by an older one, and a missing, corrupt or foreign-schema file is ignored rather than trusted, and so is any single entry stamped more than five minutes ahead of the clock. It is a separate file from `.sigmap-cache.json` on purpose: that cache is stamped with SigMap's own version when `generate` writes it and with the project's `package.json` version when the hooks write it, so two writers busted each other's entries.
- **A per-file watcher** (#926, PR #927) — debounce, patch only the changed files through the same stages a full run applies (extraction, secret redaction, coverage annotation, module-doc line), then one full regeneration after `watchSettleMs` (default 5000) of quiet. A directory created, moved or removed, a watched root removed, moved or **replaced**, a `srcDirs` entry outside the project root, a burst of more than 200 files, an event the platform cannot attribute to a file, and a patch that could not be written each fall back to one full run. `watchIncremental: false` restores one run per change. Two new config keys, `watchIncremental` and `watchSettleMs`.
- **The live state is observable** (#926, PR #927) — `sigmap status` prints a `Live index:` line when there is an overlay or a recorded watcher, and `status --json` gains a `live` block; `sigmap doctor` gains a `Live index` row that warns when the overlay holds changes with no watcher to regenerate the written files. A latency nobody measured prints `unknown` / `null`, never `0`, and a watcher counts as running only with a live pid **and** a heartbeat within 90 s (it beats every 20 s into `.context/live.json`), so a crashed watcher whose pid was reused is not mistaken for a live one.
- **`scripts/measure-live-latency.mjs`** (opt-in; not in the suite or CI) — times a real `--watch` from outside it: the probe is written to disk, the clock stops when it is visible in what `ask` reads. Both modes (per-file patch, and `watchIncremental: false`) over a chosen set of repos; the copies are scratch, the corpus clones are never touched.
- **One definition of the per-file stages** (PR #927) — `src/cache/entry.js` (cap at `maxSigsPerFile`, secret redaction, module-doc line, terse) is shared by the full run, the watcher, `freshen` and the notify hooks, and `src/util/ignore.js` is the one `.contextignore` / `.repomixignore` filter. A test compares a patched entry with the regenerated one.
- **Guards** (PR #927) — `test/integration/live-overlay.test.js`: 55 cases on Node ≥ 20 (Node 18 on Linux has no recursive `fs.watch`, so its 22 watcher cases skip). Every behaviour above is pinned by a one-line mutant that turns it red; the sweep is 58 mutants.

### Fixed
- **`freshen()` and the MCP `notify_*` hooks could only add** (#926, PR #927) — the reader merged their cache with the index under "the entry with more signatures wins", so a renamed symbol (same count), a removed one (fewer) and a deleted file all stayed visible until the next full run, and `notify_file_deleted` could not remove a file the base index held. Reproduced on v8.71.0. They now write the overlay, whose entries replace.
- **The old watcher retriggered on its own output** (PR #927) — with `srcDirs` at the repository root, one edit caused eight regenerations in ten seconds, because the regeneration wrote files inside the watched tree. SigMap's own outputs, `.context/`, the sig-cache and the cache-format JSON are ignored, in both modes.
- **A watcher on Linux went blind when its root was replaced** (PR #927) — a recursive watch is bound to the root's inode there: move the root away and an event with an empty filename arrives, but replace it (`rm -rf src && mkdir src`, a `git checkout` that recreates it) and **nothing** arrives, and the watcher keeps watching the deleted directory for good. Found by CI on Node 20 and 22, reproduced in a container (4 failures in 6 runs under one CPU), and fixed by checking each watched root's identity every 2 s and re-attaching.
- **`freshen()` found a moved file only by accident** (PR #927) — `mv`, `git mv` and `cp -p` keep a file's mtime, so the file was invisible; it now uses the later of mtime and ctime.
- **`freshen()` and the notify tools resurrected files `.contextignore` excludes** (PR #927) — they now apply the filter a full run applies.
- **A secret reached the index two ways** (PR #927) — `freshen()` and `notify_file_created` stored the raw extraction, so an overlay entry replaced a redacted base entry with one carrying the secret; and a key pasted into a file's header comment reached `sig-index.json` and `ask` output through the module-doc line in the full run too. Both go through the scanner now. The second changes the indexed entry of any file whose header the scanner flags.
- **`notify_file_created` reported success for a file it had not indexed** (PR #927) — a file type only the generic tier knows (`.zig`, templates) extracted to nothing, was not indexed, and the reply still said `Indexed … 0 signature(s) now live`. The generic tier is applied now; an empty extraction records nothing and says so (`No signatures found … the index is unchanged`) rather than removing anything, because this tier cannot tell a file with no signatures from one it cannot read; `notify_file_deleted`, the watcher and the next full run remove files.
- **`notify_symbol_added` could vouch for edits it never read** (PR #927) — refreshing a whole-file entry's stamp made `freshen()` skip the file's real edits. Additive entries now carry no coverage claim, and a whole-file entry keeps the time its file was read.
- **Smaller** (PR #927) — an unreadable `.contextignore` and a failed regeneration no longer kill a running watcher; `fs.watch` error events are handled; the notify tools say so when the overlay cannot be written (they reported success whatever happened).

### Changed
- **`ask` no longer warns that it is "ranked against stale ground" for a file the overlay already describes** (PR #927) — it ranks through the index and sees the overlay. `judge` and the MCP `read_context` score or serve the *written* file, so for them the same edit still counts as stale until the next full run (the opt-in is `contextStaleness(..., { honorOverlay: true })`).
- **`freshen()`'s candidate rule** (PR #927) — it no longer walks and extracts every uncached file on its first call (the old `|| !cache.has(f)` clause); a file is a candidate when its change time is after the index began and the overlay has not already described it.
- **`sigmap status` prints the `Live index:` line only when there is something to report** (PR #927) — a repo that has never used the overlay sees no new line; the JSON always carries the `live` block.
- **Docs** — the `--watch` section of the CLI reference now says how it works, what falls back to a full run and what it costs, with a dated latency table; `watchIncremental` and `watchSettleMs` in the config reference; the MCP guide says which tools see an edit at once and that `read_context` keeps the old content until the watcher has been quiet for `watchSettleMs` (the timer restarts on every save) and that regeneration has finished.

### Notes
- **Where this departs from the issue text** — #675 proposed wiring the watcher to the existing sig-cache overlay; that cache is read as "more signatures wins" and is stamped by two writers' different versions, so the live entries have their own store. "No full regeneration on a single-file change" means queries do not wait for one: a full run still follows the quiet window, because the written context files (`CLAUDE.md`, `copilot-instructions.md`, …) are a function of the whole tree. The Live-4 definition is *a save is reflected in query results within a few seconds without a full regeneration, and the staleness that remains is observable*; the latency table is a dated docs table with its machine and method, not a column in the headline matrix.
- **Found by two independent reviews and by CI, reproduced, then fixed before release** — eleven findings from the first review of the cut (directory events, a no-op event cancelling the quiet-window run, additive entries covering a file, a moved file unseen, a raw secret overwriting a redacted entry, an outside-root `srcDir`, …) and twenty-six from the second, which attacked the fixes from three angles (the watcher; writers and readers; observability and compatibility): among them a 447-line block of the CLI core that **my own scripted edit had duplicated** (function declarations hoist, so the last copy silently won; there is now a test for duplicate top-level functions in the core), a removed watched root, a legacy-mode loop through the cache files, a header-comment secret, `judge` and `read_context` reporting a fresh file that was stale, and a reused pid reading as a live watcher. Linux CI then found the replaced-root blindness above. One test failed once on Linux Node 22 and did not reproduce in 25 container runs; its two timing gaps were widened and its failure message now prints the timing facts. Guards the new store needed from the start, found the same way: an entry stamped more than five minutes ahead is not trusted, a base taken from a fractional mtime compares at whole-millisecond granularity, and a future-dated file is not re-read on every call.
- **Measured save → visible-to-queries latency** (`scripts/measure-live-latency.mjs`, a real `--watch`, five saves per cell, load ≈ 12 on a shared 10-core machine — read the shape, not the digits): the per-file patch took 315–346 ms on every repo measured (click 346, gin 331, express 318, vue-core 320, tokio 315), the debounce plus tens of milliseconds, against 566, 736, 454, 1,027 and 1,840 ms for a full regeneration. On a small repo the debounce dominates and there is little to gain; the patch path defers work rather than removing it (the written files still need one full run, now once per quiet window instead of once per save).
- **Published metrics** — every figure holds — a fresh `benchmark:all` on the shipping tree (the 43 canonical clones for the matrix, the 50 as real directories for the honest benchmark, and the 43 canonical ones as real directories for test-discovery) reproduces v8.71.0's reports leaf for leaf apart from their version stamp, timestamps, captured output tails, step durations and four MRR leaves of the honest report (below): token reduction 95.7%, hit@5 on the retrieval corpus 80.4%, the task-success proxy 61.9%, prompts per task 1.58 (44.4% fewer), test-discovery F1 98.0%, the grounding corpus (seven fixtures, every precision and recall 1), and the honest comparison 89.6% (112 of 125) against 39.2% (49 of 125) — **2.29×**. `latest.json`, `version.json`, the README and the pages that quote them change only their id (`sigmap-v8.72-main`), date and version labels. The four honest-report leaves that moved — SigMap's overall MRR 0.737 → 0.736, its easy split 0.762 → 0.761 and its large bucket 0.756 → 0.754, and the small bucket's grep baseline 0.295 → 0.299 — are quoted on no page, and hit@5 (89.6%), the lift and the autopsy's published grep hits (49 of 125) are identical. Their cause was not isolated: the honest corpus includes the self-repo task set, which is scored against the live index and drifts with development by design, and the grep baseline scans SigMap's own generated files inside every tree it scans, so a pinned clone's grep rank can shift when those files change (the small bucket is gin and spring-petclinic, both pinned clones). A comparison against the untouched pre-feature tree would attribute them and was not run. The autopsy's count of top-5 places taken by SigMap's own generated files moves 127 → 126 of 625 with the same scan, and the retrieval benchmark page, which quotes it, says 126.
- **The self-scored `hard` split** — reads 72.2% (65 of 90) on the merged `develop` tip — unchanged from v8.71.0 — with two tasks of headroom above its 70% floor; `mined` is 61.7%, `easy` 90.0%, and `jvm` holds its no-regress check. The same instrument read 64 of 90 (one task of headroom) on the feature branch's working tree before the merge, whose `HEAD` was one commit behind the uncommitted change: `hard` scores SigMap against its own index, which includes a volatile recent-changes block, so it moves by a task with the state of the tree it is run in. Against the untouched pre-feature tree, 37 of the 199 tasks that have a rank moved on that working tree — a median of two ranks, at most nineteen (h020 rose from 33 to 14) — and exactly three crossed the top-five line: h016 (5 → 6) and h023 (4 → 6) slipped, h087 (6 → 5) gained, a net of −1. That is index composition, with the ranking code in `src/retrieval` unchanged, and a clean checkout of the merged tip reads 65 again. Reported, not chased.
- **Not done** — Windows is untested (Linux Node 18, 20 and 22 were run in containers and CI; macOS Node 25 locally); `overlay.json` has no cross-process lock (writes are atomic and a newer entry is never overwritten by an older one, but two processes writing in the same instant can drop one entry, and the loss is repaired by the next change to that file or the quiet-window run); `freshen()` still walks its default source directories, not the auto-detected roots; patch-versus-regenerated parity under `testCoverage` is unproven (the fixture produced no annotation in either path); the legacy `docs/` site (#699) still describes the old watcher.
- **Validation** — `validate:retrieval` (hard 72.2% — 65 of 90 — above its 70% floor with two tasks of headroom, mined 61.7% and jvm no-regress), `validate:xrepo` (42 of 83), `validate:source-roots` (37 repositories), `validate:grounding-coverage` (43 repositories at or above their floors), `validate:benchmark-determinism` (cross-suite runs identical at 89.6% over 125 tasks), `validate:grounding` (14 of 14 verdicts, every detector group at or above its floor) and `validate:squeeze` all pass, each run in the layout it needs — real directories for the ones that skip or fail on symlinks, and the seven repositories `fetch:xrepo` adds set aside for test-discovery and grounding-coverage (#893). CI ran the whole suite on Linux with Node 18, 20 and 22 on the feature PR.

---

## [8.71.0] — 2026-10-08

Minor. Sessions become a record you can read, and the next session can start warm (#922, closing #684 and #686; part of the Session Intelligence epic #682). Until now SigMap had session *fragments* — `budget` keyed by UTC day, `gain.ndjson` logging savings, `note` capturing moments — and nothing that bound "one agent, one sitting, these queries, this spend" into a record. `sigmap hooks install claude` now records what each Claude Code session was billed, read from the session's own transcript and counted once per message; `sigmap session summary` turns the last session into a deterministic 400-token warm start for the next. Nothing is captured until you install the hooks or run `session log`, everything stays in `.context/sessions.ndjson` on your machine, and no existing output or JSON key changed.

### Added
- **`.context/sessions.ndjson` — an append-only, event-sourced session store** (#684, #922, PR #923) — `start` / `usage` / `end` / `query` / `rollup` events, `schema: 1`, one `O_APPEND` write per line, folded by agent-prefixed id (`cc-`, `ci-`, `aider-`…). Several agents and a CI job can write at once without a lock. A `usage` event carries cumulative totals up to a transcript byte offset and the fold keeps the highest offset, so a Stop + SessionEnd double-fire, or two parsers racing, give one answer; the fold does not depend on line order (the latest timestamp decides); unreadable and newer-schema lines are skipped and counted, never fatal.
- **Claude Code capture** (#684, PR #923) — `sigmap hooks install|status|remove claude` and an internal `sigmap session hook <event>`. The transcript format is undocumented, so it is read as untrusted input: usage is counted once per `message.id` (measured on 36 real transcripts, a message repeats with identical usage — 15,715 repeats, 0 differences — and up to ~2,700 lines apart), sidechain (subagent) lines are skipped and counted, damaged lines are counted and never fatal, `<synthetic>` placeholders do not turn a one-model session into "mixed", and a deadline stops on a line boundary and flags the record `partial`. A full parse of a 15.8 MB transcript takes ~120 ms, which is why totals are recomputed from the start rather than resumed from an offset.
- **`sigmap session list|show|log|summary|compact`** (#684, PR #923) — `log --transcript <file> --id <session_id>`, `log --from-json <file|->` for any agent that can report its own usage, and `log --ci` for a pipeline run; `show` accepts an unambiguous id prefix; every row carries its provenance (`measured`, `agent-reported`, `estimated`, `unavailable`) and totals are only ever summed within one class.
- **A warm-start summary** (#686, PR #923) — `sigmap session summary`: the last session's agent, branch, absolute start and end, billed tokens with their provenance, the files its queries surfaced, the notes written since and tagged open threads, under a hard 400-token cap. Deterministic (the same store, notes and branch state give the same bytes — the header carries the session's own timestamp, not the generation time), redacted, free of relative times, and collapsed to one line past `contextTtlDays` (14 when unset). The `SessionStart` hook hands it to the agent as `hookSpecificOutput.additionalContext`; writing it into `CLAUDE.md`, `AGENTS.md`, `.github/copilot-instructions.md` and `.github/gemini-context.md` is opt-in (`session.injectSummary`) and is only ever done by a generate run, never by a hook.
- **Retention and privacy** (#684, PR #923) — `session.retention.days` (90) folds older sessions into monthly rollups keyed by (month, agent, model, provenance); `session.logQueries` is `hashed` (a 12-hex digest) by default, `full` (the redacted text) or `off`, and `ask` records its query only against a session the store already holds. Compaction copies across events appended while it rewrites and carries lines it does not understand through byte for byte.
- **`note --tag <name>`** (#686, PR #923) — `todo` / `open` / `thread` / `next` notes surface as open threads in the summary.
- **`sigmap doctor` checks the session store and the hooks** (#684, PR #923) — only for a repo that has opted in; a hook whose script has moved, an unreadable line or an oversized store gets a warning with the fix.
- **`budget` and the MCP `get_budget` tool show the host's billed tokens in a separate `measured` block** (#684, PR #923) — present only when the session key is a store session. Existing fields, JSON keys and the default UTC-day session key are unchanged, and the figure is never added into the chars/4 estimate beside it.
- **Guards** (PR #923) — four suites, 85 cases: real concurrent writer processes; the hook run against hostile configs, a FIFO and a shell-metacharacter install path (executed through `sh`); fixtures that reproduce the measured transcript quirks. A 65-mutant sweep of the new code is fully killed; the first sweep's three survivors each pointed at a test that passed for the wrong reason, and the tests were fixed, not the code.

### Changed
- **`hooks install claude` writes `.claude/settings.local.json`** (PR #923) — the hook command embeds an absolute path to the install, which in the committed `settings.json` would break every teammate's session; `--shared` opts in. The path is POSIX single-quoted, so spaces, `$`, backticks and quotes in it are not expanded; a settings file that is not valid JSON is refused rather than overwritten, and every other key and hook is left as found.
- **`session hook` is handled before project-root resolution and `loadConfig`** (PR #923) — a malformed config or an `extends` URL (which `loadConfig` fetches synchronously) cannot fail or stall it. It reads only `session` and `contextTtlDays` straight from `gen-context.config.json`, follows no `extends`, never touches the network and exits 0 on every path; each thing it records is attempted on its own, so a usage event that cannot be written never costs the session its `end`.
- **Numbers say what they are** (PR #923) — a cache category an agent never reported is stored as unknown and printed `n/a`, not `0`, and a sum over sessions where only some reported it is shown as a floor (`≥7`); measured rows say they cover the main conversation only, in the list footnote, `session show`, the `measured` block and the summary.
- **The CLI reference documents the new surface** — `session` and `hooks` sections, ten quick-reference rows (127 usage rows now, the count in the page description), and the `session.*` keys in the config reference.

### Notes
- **Where this departs from the issue text** — #684 asked for an incremental parse from a stored byte offset; repeats of a message sit up to ~2,700 lines apart, so it is a cumulative full re-parse counted once per `message.id`, which also makes double-fires and racing parsers idempotent by construction. #686 asked for plain-text `SessionStart` stdout; plain-text injection is not documented, `additionalContext` is. Hooks go in `settings.local.json`, not the committed file; summary injection into instruction files is opt-in because those files are committed; and `budget` is additive only — flipping the default session identity from the UTC day to the real session is the v9.0 decision and is not made here.
- **Found by an independent review of the first cut, reproduced, then fixed before release** (twelve defects) — compaction lost events appended while it rewrote the file and deleted lines of another schema version; a malformed `gen-context.config.json` made the hook exit 1, and an unreachable `extends` made it exit 0 having recorded nothing, because both ran before the hook branch; a FIFO named `*.jsonl` hung the hook in `open(2)`; an oversize `message.model` made the usage event unwritable and the session never closed; unreported cache categories were stored as 0; `<synthetic>` placeholders turned one-model sessions into "mixed"; transcript strings reached terminals and the summary unsanitised; `JSON.stringify` is not shell quoting; and `log --transcript` on a missing file recorded a phantom session. The fold's `branch` / `endReason` also depended on line order.
- **Published metrics — every figure holds** — a fresh `benchmark:all` on the shipping tree (the 43 canonical clones for the matrix, the 50 as real directories for the honest benchmark, and the 43 canonical ones as real directories for test-discovery) reproduces v8.70.1's reports leaf for leaf apart from their version stamp, timestamps and captured output tails: token reduction 95.7%, hit@5 on the retrieval corpus 80.4%, the task-success proxy 61.9%, prompts per task 1.58 (44.4% fewer), test-discovery F1 98.0%, the grounding corpus (seven fixtures, every precision and recall 1), and the honest comparison 89.6% (112 of 125) against 39.2% (49 of 125) — **2.29×**. The honest report's grep-baseline MRR moves in two unpublished sub-buckets (easy 0.187 → 0.186, small 0.299 → 0.295) and holds at 0.192 overall; a last-digit wobble of this kind has been recorded in earlier releases and its cause was not found, so it is listed and not chased. `benchmarks/latest.json`, `version.json`, the README and the pages that quote them change only their id (`sigmap-v8.71-main`), date and version labels.
- **The one figure that moves — the self-scored `hard` split, 73.3% → 72.2% (66 → 65 of 90) — is index drift, measured against a control, not a ranking change.** `hard` scores against SigMap's own source, and this release adds ten files to it, all of them in the index (six modules under `src/session/` and four test suites). Clean worktrees of the `v8.70.1` tag and of this release's `develop`, index regenerated in each: the ranking code (`src/retrieval`, `src/graph`, `src/eval`, the extractors and the gate itself) is byte-identical between them; of the 162 gate tasks that have a rank (8 more share no token with their question and cannot move), 34 move — a median of two ranks, at most nine — and exactly one crosses the top-5 line, `h087` (rank 4 → 6); with the volatile recent-changes block switched off in both trees the picture is the same (34 moves, the same single flip), so it is not that artefact. `mined` 61.7% and `easy` 90.0% are unchanged, the control reproduces v8.70.1's own 73.3%, and the enforced 70% floor holds with two tasks of headroom (it was three).
- **Not done** — subagent (sidechain) transcripts are not read (stated in the record and wherever the numbers appear); only a Claude Code transcript adapter exists, so other agents use `log --from-json` (Codex and Gemini adapters stay behind their spikes, #690 and #691); #685 (MCP `log_session_usage`), #687 (dashboard sessions view) and #689 (advisory routing) are P3 and remain open under #682. Two residual windows, both documented: a line appended in the instant between compaction's last size check and its rename can still be lost, and two processes that find the same stale lock at the same instant may both compact (idempotent, so one redundant rewrite). The hook command is POSIX-quoted; a `cmd.exe`-only setup is untested.
- **Validation** — `validate:retrieval` (hard 72.2% — 65 of 90 — above its 70% floor with two tasks of headroom, mined 61.7% and jvm no-regress), `validate:xrepo` (42 of 83), `validate:source-roots` (37 repositories), `validate:grounding-coverage` (43 repositories at or above their floors), `validate:benchmark-determinism` (cross-suite runs identical at 89.6% over 125 tasks), `validate:grounding` (14 of 14 verdicts, every detector group at or above its floor) and `validate:squeeze` all pass, each run in the layout it needs — real directories for the ones that skip or fail on symlinks, and the seven repositories `fetch:xrepo` adds set aside for test-discovery and grounding-coverage (#893). 236 integration suites (run on a clean worktree of the release commit, the way CI runs them), 28 fixture tests, the R-language tests and the 14 Python AST tests pass; `check:metrics`, `validate:llms`, `build-bundle --check` (193 modules) and a local VitePress build are clean.

---

## [8.70.1] — 2026-10-08

Patch. SigMap's own surfaces said things its behaviour did not back, and the plainest case was a command that failed a diff with nothing wrong in it: `sigmap create` ran `review-pr` as stage 4/4, and `review-pr` counted the files SigMap itself generates (#918, closing #669, #784 and #816; PR #919). The same real change passed with 6 files and failed with 10 and a false `scope drift: 6 top-level dirs (.context, .github, app, lib, src, test)` once `.context/*` and `.github/copilot-instructions.md` were staged. The rest of the batch is the same defect in smaller places: a git hook that multiplied, a summary box naming the wrong output, a stack-trace enrichment that picked the wrong function, and documentation that stated counts and output SigMap never produced.

### Added
- **`sigmap doctor` checks the git post-commit hook** (#784, #918, PR #919) — a tenth check, `Git hook`. It is ok when `.git/hooks/post-commit` runs a SigMap install that exists, and a warning, with the command that fixes it, when there is no hook or one that does not run SigMap, when SigMap runs more than once per commit, when the hook points at an install that is gone, when the file is not executable (git skips it), or when `core.hooksPath` sends git to another directory. In a worktree or submodule there is no `.git/hooks` to read, and the check says so. A missing hook is a warning, never an error, so `doctor`'s exit code does not change — but a repository without a hook now reads `0 error(s), 1 warning(s)` where it read `All checks passed`.
- **`src/util/post-commit-hook.js`** (#784, #918, PR #919) — the one place that knows the hook's shape: the line `--setup` writes, whether a line is SigMap's, the install, and the inspection `doctor` reads. A line is SigMap's when it has the shape SigMap writes — `node <…gen-context.js | …/sigmap> --generate …` — and nothing else in a hook is.
- **`--generate` in `--help`** (#784, #669, PR #919) — documented as the hook-facing alias of a bare run. It is the v0.1.0 spelling, `packages/core/README.md` promises it unchanged, and every hook ever installed passes it; the hook line itself is byte-identical. The command table gains `BARE_RUN_ALIASES`: the guard that greps the CLI core for every advertised flag exempts exactly these, and a test runs each alias against a bare run and compares the generated file.
- **`review-pr` says what it left out** (#918, PR #919) — `ignored` and `summary.generatedIgnored` in `--json`, `(N SigMap-generated output(s) in the diff not reviewed)` in the terminal output, and the same line in the PR Evidence report.
- **`gain --json` carries a `costBasis` statement** (#816, PR #919) — `estimate — saved = whole-file baseline minus SigMap context (a counterfactual); dollars apply a dated input-token price table, not billed usage`, the disclosure `ask --json` and `--cost --json` already carry. The terminal output already said "Est. money saved … as of <date>".
- **A guide to measuring AI credits** (#816, PR #919) — [Measure AI credits](https://sigmap.io/guide/measure-ai-credits): a before/after procedure using GitHub's own AI-usage billing, written from GitHub's current billing documentation (usage is logged per UTC day, so the two arms get separate days), and a table of what `sigmap gain` does and does not tell you. SigMap publishes no credits figure; the guide is how you get your own.
- **Guards** (PR #919) — one new suite, `post-commit-hook` (20 cases: the line byte-for-byte, a global install that re-runs setup, copies collapsing, a team's own `gen-context.js` line surviving, every `doctor` state, the real `--setup` output on a throwaway repository); new cases in `review-pr` (including a sweep that writes every shipped adapter's real output and requires `review-pr` to recognise it, so a new adapter cannot reintroduce the defect), `squeeze`, `command-table`, `multi-output`, `monorepo`, `coverage-populations`, `daemon` and `gain`; and `check-doc-counts` now guards four live lines it could not see. The new behaviour was broken one line at a time in a scratch copy, 30 ways: 28 were caught at once, and the two survivors — a test that also passed under "last match wins", and a guard the surrounding rule made redundant — were fixed.

### Fixed
- **`review-pr` and `create` no longer count SigMap's own outputs** (#669 m5, #918, PR #919) — `.context/*` and an adapter file that is generated from its first line (`.github/copilot-instructions.md`, `CLAUDE.md`, `AGENTS.md`, `.cursorrules`, `.windsurfrules`, the OpenAI and Gemini files, `llms.txt`, `llm-full.txt`) are left out of "files changed", the scope-drift directory count and the risk labels (`.context/gain.ndjson` read as `risk: source`). A `CLAUDE.md` or `AGENTS.md` with human text above the managed marker is a file someone edits and stays in the review, and `llm.txt` — a template you fill in — is never ignored. `sigmap create` stage 4/4 no longer fails on a diff that is only a real change plus what SigMap wrote.
- **`--setup` re-run on a global install added another hook line each time** (#784, #669 m3, #918, PR #919) — the line a global install writes is `node ".../bin/sigmap" --generate …`, which contains no `gen-context.js`, and the idempotency check looked for that substring: it never matched, said `installed post-commit hook` again and appended a copy, so the context regenerated once more on every commit. A line is now recognised by its shape, replaced in place, and duplicates collapse.
- **`--setup` deleted lines of a hook it did not write** (#784, #918, PR #919) — the rewrite dropped every line containing `gen-context.js`, including a team's own `node scripts/gen-context.js …` step. Only SigMap's own line is replaced now; every other line keeps its place.
- **`--setup` names the file it wrote** (#784, #918, PR #919) — `installed .git/hooks/post-commit`, the string `cli.md`, `mcp.md` and `troubleshooting.md` already promised and the code never printed — and warns when `core.hooksPath` would send git somewhere else.
- **The summary box named the wrong output** (#669 m1, #918, PR #919) — `--adapter claude` printed `Output: .github/copilot-instructions.md` whatever was written — a literal, right only for a run that wrote exactly that file. It names the files the run wrote: the configured outputs, a custom copilot path, an `--output` copy; more than three are counted.
- **`--monorepo` counted a file once per overlapping source root and printed a negative token reduction** (#669 m2, #918, PR #919) — every package is given `['src', 'lib', 'app', '.']`, `.` holds the others, and `coverageScore` walked each without deduplicating: one file read "2 of 2 source files included". A package whose source is smaller than the fixed context header printed `Token reduction: −872%` while `gain` recorded 0; it now says `none`.
- **Stack-trace enrichment attached the wrong function** (#669 m4, #918, PR #919) — `enrichFrame` read a signature's `:start-end` anchor from the end of the line, but the one-line doc hint follows it, so the by-line lookup missed for every hinted signature and the by-name fallback took `module.exports = { … }`, which names every function it exports. Measured on this repository's own index over 1,707 anchored functions: the enclosing signature is now returned for **99.8%** (1,704), up from 55.4% (946); none of the 759 hinted signatures matched before and all do; the answer `module.exports = { … }`, given 411 times, is given once (a probe artefact in one regression fixture of packed one-line functions). The squeeze benchmark is unchanged (enrich 20% before and after) — its fixtures carry no hint.
- **The MCP tool count was wrong in the source and in live pages** (#669 m6, #918, PR #919) — `src/mcp/server.js` said 21 and `src/mcp/tools.js` 20 and omitted `get_budget` and `query_knowledge_map`; 22 are served. The README listed 20; `compare-alternatives.md` (twice) and `troubleshooting.md` (twice) said 9; `docs/readmes` said 3, 7 and 19. All say 22 now.
- **Documentation showed output SigMap never printed** (#918, PR #919) — the `--setup` samples in `mcp.md` and `troubleshooting.md` (`✓ detected …`, `✓ added MCP server entry →`, `context will regenerate on every git commit`) are replaced with the real lines.
- **A `gain` test passed in the full suite and failed on its own** (#918, PR #919) — it priced the repository's own gain log, which exists only after earlier tests have written it; it seeds its own project now.

### Changed
- **`review-pr` reports fewer files for a diff that contains generated outputs** (#918, PR #919) — the count, the verdict and the exit code of a diff are now those of its real files; a CI gate on `review-pr --staged` or `create --staged` that was failing on SigMap's own files passes.
- **Coverage is counted over files, not over (file, source root) pairs** (#918, PR #919) — the post-run summary, `--report`, `--health` and `doctor` take their totals from the same walk, so a configuration whose `srcDirs` overlap (`['src', '.']`, or `--monorepo`'s) now reports the number of files that exist.
- **`daemon status` exit codes are in `--help` and the quick reference** (#669 m7, #918, PR #919) — `status` exits 1 when not running, in the human and the `--json` form; `--json` prints a different shape per subcommand (`status`: `{ running, pid, pidFile, logFile }`; `start`: `{ status, pid, logFile }`; `stop`: `{ status, pid }`), which `cli.md` had described as one. Tests pin the exit codes and shapes.
- **`.context/usage.json` is documented** (#669 m8, #918, PR #919) — the star-nudge run counter, written by every generate, `ask` and `squeeze` run, one per project (its header comment said "once per machine"), counts and dates only, and not governed by `--track`, `--no-track` or `SIGMAP_NO_TRACK=1`, which control the two run logs. Whether the two opt-outs should skip it is left to the maintainer.
- **`--eval` is in the quick-reference row of `--benchmark`** (#669 m10, #918, PR #919).
- **`cli.md` documents the hook, `--generate` and the tenth `doctor` check**, and the `--setup` section says what is written, that a re-run changes nothing, and that only SigMap's own line is ever replaced (PR #919).

### Notes
- **Published metrics — only the grep side of the honest comparison moves** — a fresh `benchmark:all` on the shipping tree (the 43 canonical clones for the matrix, the 50 as real directories for the honest benchmark, and the 43 canonical ones as real directories for test-discovery) reproduces v8.70.0's reports leaf for leaf apart from their version stamp and timestamps: token reduction 95.7%, hit@5 on the retrieval corpus 80.4%, the task-success proxy 61.9%, prompts per task 1.58 (44.4% fewer), test-discovery F1 98.0% and the grounding corpus (seven fixtures, every precision and recall 1). The honest comparison keeps SigMap at **89.6%** (112 of 125) and moves its baseline: single-shot grep reads **39.2% (49 of 125)** where it read 40.0% (50), its MRR 0.193 → 0.192, so the lift reads **2.29×** where it read 2.24× (+50.4 pts against +49.6). `benchmarks/latest.json`, `version.json`, the README and the pages that quote the pair are regenerated or edited to match.
- **Why the grep baseline moved — measured, not assumed** — nothing outside the self-repo task set (`retrieval`, 20 tasks) changed: plain grep's one hit there became none, and every other repository's result is identical. The honest autopsy differs in two leaves — the published grep hits 50 → 49, and SigMap's own generated files in grep's top-5 places 126 → 127 of 625. The task is `t018` ("usage log tracking NDJSON runs", answer `src/tracking/logger.js`): the scan ranked `logger.js` 5th on the v8.70.0 tree, and on this one the 5th place is `.github/copilot-instructions.md` — the generated file the scan includes (the v8.68.0 finding above), which now holds more of the question's words. A control — the v8.70.0 tag tree in the same layout, with the same 50 clones — reproduces 40.0%, MRR 0.193 and 2.24× exactly, so the move is the repository's content and not the environment. It is published as measured, as it would have been had it moved the other way: the report itself marks the self-repo set as drifting with development by design. In a checkout with symlinked clones the same tree reads 40.0% and 2.24× — the scan walks a different file set there, which is why the published figure is only ever recorded from the layout `retrieval-benchmark.md` describes.
- **Where #669, #784, #816 and #918 stand** — all four close with this release. #669's m9 (`--suggest-tool` sample) was already fixed in v8.49.2 and v8.63.0, and #816's in-output "estimate" label already existed; what was open of each is above.
- **Found on the way, not fixed — `sigmap --watch`, `daemon start` and the end of `--setup` crash on Linux with Node 18.** `watchMode` calls `fs.watch(dir, { recursive: true })`, which Node supports on Linux only from 19.1; on 18 it throws `ERR_FEATURE_UNAVAILABLE_ON_PLATFORM`, and `package.json` declares `engines: node >=18.0.0`. Reproduced on untouched `develop` in a `node:18` container (18.20.8). `daemon`'s detached watcher exits right after its first generate; `--setup` installs the hook and registers MCP before it reaches the watcher, so those succeed. It was found because two of this release's tests, which make several calls after `daemon start`, failed on Node 18 in CI; they now run against a stand-in process. The fix — non-recursive per-directory watches, or raising `engines` — is a separate decision. macOS and Windows support recursive watching natively.
- **Not done** — letting `--no-track` / `SIGMAP_NO_TRACK=1` skip `usage.json` (two lines; a decision); making an unknown flag an error rather than falling through to a bare run (breaking, and the code reads flags that `--help` does not list); and, from the second `--monorepo` run on, each package re-indexes its own generated `.github/copilot-instructions.md` because `.` is one of its source roots.
- **Validation** — `validate:retrieval` (hard 73.3% — 66 of 90 — above its 70% floor with three tasks of headroom, mined and jvm no-regress), `validate:xrepo` (42 of 83, eight tasks of headroom), `validate:source-roots` (37 repositories), `validate:grounding-coverage` (43 repositories at or above their floors), `validate:benchmark-determinism` (cross-suite runs identical at 89.6% over 125 tasks), `validate:grounding` (14 of 14 verdicts, every detector group at or above its floor) and `validate:squeeze` all pass, each run in the layout it needs — real directories for the ones that skip or fail on symlinks, and the seven repositories `fetch:xrepo` adds set aside for test-discovery and grounding-coverage (#893). 232 integration suites (run on a clean worktree of the release commit, the way CI runs them), 28 fixture tests, the R-language tests and the 14 Python AST tests pass; `check:metrics`, `validate:llms`, `build-bundle --check` (187 modules) and a local VitePress build are clean.

---

## [8.70.0] — 2026-10-07

Minor. `sigmap verify` reported real symbols as fabricated, and the 25-signature cap that #910 blamed turned out to be the smallest of three reasons (#914, #910). `fake-symbol` — and `verify-plan`'s `unknown-symbol`, an *error* — asked one question, whether a name is in the symbol index, and the index is a summary of the repository: 25 signatures a file, only the files under the detected source roots, only the constructs an extractor lists. Measured over the documentation of 35 of the repositories the benchmarks clone, the **355 distinct names `verify` flagged** split: 58% are defined nowhere (correctly flagged), **32% are defined only in files the index does not hold** (another source root, `examples/`, `docs_src/`, tests — cobra's index holds `doc/` and none of its 25 root files), 7% are defined in an indexed file the extractor never listed (`export const immer = impl as Immer`, `fastify.addSchema = …`), and **3% are past the cap** — httpx's `Cookies.extract_cookies`, 1,100 lines into a file whose entry stops at 25. `judge` has deferred to that verdict since #909, so the same real symbol also failed a correct answer. This release looks a name up in the source before it reports it.

### Added
- **`src/verify/source-confirm.js`** (#914, #910, PR #915) — `confirmSymbols(cwd, names)`. A name is confirmed, and not reported, when a call or a definition form of it occurs in the comment- and string-masked code of a file of the checkout: `name(` and `name<T>(`, a function-valued binding (`name = (…`, `name: function`, `name <- function(`), a keyword definition with an optional generic or receiver (`def`, `func`, `fn`, `fun`, `class`, `struct`, `interface`, `trait`, `enum`, `type` …), or an exported binding (`export const name`, `exports.name =`). Never the bare word — the standard `judge` already applies to the context (`hasStrongEvidence`, #909) — so a comment, a docstring, a string, a template or regex literal, or a text block (Java, Kotlin, Scala, Swift, C#, Dart) confirms nothing. Only the names that would otherwise be flagged are looked up, in one pass, over every code file of the checkout except the generator's `exclude` and the project's own, dot directories, vendored and generated trees (`vendor`, `third_party`, `venv`, `dist`, `*.min.js`, `*.generated.*`, `*.pb.*`), symlinks and files over 1.5 MB — the indexed files first, then a sorted walk — under a deterministic budget of 64 MB and 25,000 files (no clock, so output stays byte-stable). A name not confirmed within it stays reported exactly as before. Lua, PowerShell, SQL and markup are not scanned: their comments are not blanked.
- **`summary.symbolsConfirmed`** (#914, PR #915) — an additive key on the `verify` summary: the names the index lacked and the source calls or defines. They are not findings.
- **A Ruby grounding fixture** (#914, PR #915) — the corpus could not see this class of false positive: its fixtures are a handful of files under 25 signatures each, all inside the roots, so the index is complete there by construction. A Ruby class of 32 methods (the last seven past the cut), a function in `scripts/` outside the only indexed root, and two fabricated names that occur only in a comment and in a string of the class. On `develop` `verify`'s symbol precision on it is 69.6% (seven real symbols flagged) and the judge's verdicts 13 of 14; with the change, 100% and 14 of 14. The corpus is now seven fixtures in seven languages; no floor moves, since every kind was 1.0 before and is 1.0 after.
- **Guards** (PR #915) — one new suite, `verify-source-confirm` (24 cases: every form in every language family, what masking must blank, whole identifiers only, every exclusion, the size cap, the walk order and the budget, then a real generated index through `verify`, `verify-plan`, `judge` and the CLI), checked by breaking the behaviour 34 ways in a scratch copy, each caught.

### Fixed
- **`fake-symbol` no longer flags a real symbol the index does not hold** (#914, #910, PR #915) — past the 25-signature cap, in a file outside the detected roots, or in a construct the extractor does not list. httpx's `Cookies.extract_cookies`, `set_cookie_header` and `clear` — the three #910 measured — are no longer reported; a near-miss (`extract_cookiez`) still is.
- **`verify-plan` no longer fails a plan on a real symbol outside the index** (#914, PR #915) — `unknown-symbol` is an *error*, so a plan that cited an existing method past the cut was blocked on a symbol that exists.
- **`judge` no longer fails a correct answer for the same reason** (#914, PR #915) — it defers to `verify`'s verdict (#909), so a claim `verify` no longer flags is grounded through the repo.

### Changed
- **`verify` and `verify-plan` can report fewer findings, and `judge` can pass an answer it used to fail** (#914, PR #915) — a CI gate on any of them sees fewer failures; what remains is a name the source neither calls nor defines. A name the code only *calls* is not a fabrication either, whether the repository or a library it uses owns it: about a third of the names confirmed on the 35 repositories have no definition there (Guzzle's PSR-7 `getStatusCode`, Rails' `assert_nil`, the DOM's `attachShadow`, or a generic definition the grep oracle could not parse), and the installed-library grounding covers only JS/TS and Python.
- **The `verify_suggestion` tool description, the verify guide, `cli.md` and `KNOWN_LIMITATIONS.md`** say a symbol is reported only when it is in neither the repository's index nor its source, and what the scan does not read; the honesty page keeps naming the residual false positives (Lua, PowerShell, SQL, excluded trees, files over 1.5 MB, the budget).
- **Declarations in backticks stay unread** (#914, #910) — a declaration still names an existing symbol in an answer that describes code but proposes one in a plan. The comment that tied that decision to the cap now says the cap no longer decides a symbol's fate.

### Notes
- **Published metrics — only the grounding corpus moves** — a fresh `benchmark:all` on the shipping tree (the 43 canonical clones for the matrix, the 50 as real directories for the honest benchmark, and the 43 canonical ones as real directories for test-discovery) reproduces v8.69.0's reports leaf for leaf apart from their version stamp and timestamps: token reduction 95.7%, hit@5 on the retrieval corpus 80.4%, the task-success proxy 61.9%, prompts per task 1.58 (44.4% fewer), the honest comparison 89.6% against 40.0% (2.24×) and test-discovery F1 98.0%. There is no cosmetic drift this time — the honest report's grep-baseline MRR holds at 0.193. The one report that moves is the grounding corpus: `benchmarks/reports/grounding-regression.json` and the `grounding_regression` block of `benchmarks/latest.json` now count seven fixtures in seven languages (six and six), and the engines' totals grow (the file fakes `verify` catches 13 → 14, the symbol fakes 12 → 16, the judge's correct verdicts 12 → 14 of 14); every precision and recall stays 1 and no floor moves.
- **A false-positive sweep on code this project does not control** — the old and the new `verify`, the real implementation on its default path, over the markdown of 35 of the repositories the benchmarks clone (267 documents that contain a symbol claim): issues **2,275 → 1,956**, all 319 dropped ones `fake-symbol`, **no new finding of any type**, and every name that stopped being flagged occurs in the repository's code (an independent grep). 20,171 mutated, fabricated names — a swapped letter, a suffix, a prefix of real definitions — were run through the primitive and **none was confirmed**. On this repository's own 88 documents (31 with a symbol claim) the same comparison reads 540 → 538, none new; the name it stopped flagging is `deriveLanguages`, a real function in `scripts/lib/` outside the indexed roots. Cost: nothing when nothing would be flagged; otherwise 2–54 ms a document on 33 of the 35 repositories, 103 ms on svelte (7,713 files) and 136 ms on rails (3,450), the slowest single call 623 ms, and the scan budget was never reached — not even when scanning for ~1,000 names that exist nowhere, which reads every file.
- **Self-scored retrieval, measured on clean checkouts** — the v8.69.0 tag and the release commit, each a clean worktree with the index regenerated, never a working tree. **No task changes between hit and miss** across the 231 tasks of the four splits: `hard` 73.3% (66/90) in both (MRR 0.568 → 0.573), `mined` 61.7% in both (0.482 → 0.482), `easy` 90.0% in both (0.842 → 0.842) and `jvm` 34.4% in both (0.229 → 0.229; none of its 61 tasks moves). 22 first-hit ranks move — 22 again with the generated `## recent changes` block switched off, where `hard` MRR reads 0.574 → 0.567, the opposite direction — almost all by a place or two (the largest, `mined` m051 107 → 101 and m016 214 → 219, are far outside the top 5; the few that touch it are hits before and after: `hard` h047 2 → 1 and h062 3 → 4), because the repository indexes its own source and this release adds to it (`src/verify/source-confirm.js`, a new test suite, a new fixture). No ranking, extraction, discovery or config code differs between the two trees.
- **Where #910 and #914 stand** — both close with this release. #910's own proposal — definition forms in the indexed files' text — could have recovered at most 34 of the 148 real names measured; the scan is wider (the whole checkout) and accepts a call, which is also what makes it recover the 143.
- **Not done** — `verify-plan`'s `redefines-existing` guard still cannot see a name the index lacks (the false-negative direction; a test pins it so a fix has to update it); Lua, PowerShell, SQL and markup are not scanned; and the retrieval-side gap behind the largest share of the 32% remains — cobra's flat Go layout, where the index holds `doc/` and none of the 25 root files, still blinds `ask` to them even though `verify` no longer depends on the index. Still open from #893: §4, §5, §7 and astro's `core/build/`. Security-aware `verify` is next.
- **Validation** — `validate:retrieval` (hard 73.3% — 66 of 90 — above its 70% floor with three tasks of headroom, mined and jvm no-regress), `validate:xrepo` (42 of 83, eight tasks of headroom), `validate:source-roots` (37 repositories), `validate:grounding-coverage` (43 repositories at or above their floors), `validate:benchmark-determinism` (cross-suite runs identical at 89.6% over 125 tasks), `validate:grounding` (every detector group at or above its floor) and `validate:squeeze` all pass, each run in the layout it needs — real directories for the ones that skip or fail on symlinks, and the seven repositories `fetch:xrepo` adds set aside for test-discovery and grounding-coverage (#893). 231 integration suites, 28 fixture tests, the R-language tests and the 14 Python AST tests pass; `check:metrics`, `validate:llms` and `build-bundle --check` (186 modules) are clean.

---

## [8.69.0] — 2026-10-06

Minor. `sigmap verify` and `sigmap judge` disagreed with each other, and with the truth, about imports — and the grounding corpus (#871) had recorded each disagreement as a known limitation in its own labels (#909, #672). **`judge` failed fully correct Go and Python answers**: a real module path (`example.com/fx/internal/rank`, `app.config`) is never quoted by a context, and the structural import check only ran where a `package.json` existed, so verdict accuracy read 10 of 12. It also **grounded a claim `verify` had proved fake** whenever a word, a substring or a basename of it occurred in the context — `rank` by the prose "to rank files by topic", `lib/index.js` by the basename of `src/index.js`, `merge_default` by a substring of `merge_defaults`. And `verify` could not see a local import outside JS at all. This release makes the two agree. `verify` decides a Python or Go import of the repo's own package from the repo itself, flags a name taken from a repo module that never defines it (**`fake-import-name`**), and reads multi-line imports, Go import blocks and Windows-style paths; `judge` lets that structural verdict outrank weak text and clears any import `verify` resolved. On the grounding corpus, judge verdict accuracy goes from 10 of 12 to **12 of 12**, verify import recall from 66.7% to **100%**, judge file and symbol recall from 91.7% and 83.3% to **100%**, and judge import precision from 60% to **100%**, with no recorded floor lower than before. Over the documentation of 12 third-party repositories (605 Python and Go import statements) the new checks produced no new finding and removed four existing false positives.

### Added
- **`fake-import-name`** (#909, #672, PR #911) — a sixth `verify` detector, medium confidence: a name imported from a repo module that resolves to exactly one file and occurs nowhere in that file's text (`import { helper, ghost } from './util'`, `const { a } = require('./x')`, `from app.config import load_config, ghost_loader`, across lines too). It is a necessary-condition check — a name the file never mentions cannot be exported by it — and it never fires for a default or namespace import, a wildcard re-export (`export *`, `module.exports = require(…)`, `from x import *`), a computed export (`exports[k] = …`, `__getattr__`), a package submodule (`from app import config`), a bare package, or a module that does not resolve to exactly one file. The suggestion is the closest name the module actually has.
- **Python and Go imports of the repo's own packages are verified** (#909, PR #911) — `src/verify/imports.js` (new) answers *resolved*, *unresolved* or *unknown*, and only *unresolved* is a finding. Python: a dotted import whose first segment is a repo package or module must name a file or package (a package is found through an empty `__init__.py`, which has no signature and so never reaches the index, so the disk is read); the standard library is resolved; a repo package that shadows a stdlib name (`queue/`, `types/`) is left unknown; a relative import must name a module the repo has. Go: an import under the `go.mod` module path (nested modules too, the longest path wins) must name a directory holding Go files; the standard library and `go.mod` requirements are resolved. A third-party Python import is left alone — which distribution provides `import yaml` is not decidable offline.
- **`summary.verifiedImports`** (#909, PR #911) — the import claims a `verify` run positively resolved, in any language, so a consumer can tell "checked and real" from "not flagged". `sigmap judge` clears import claims from it.
- **Parser coverage** (#672, #909, PR #911) — `extractImports` returns the names taken by name for ESM (single- and multi-line, `import type`, default plus named, `export { } from`), CJS destructuring (across lines, with renames), a `require(` split over lines and Python's parenthesised `from x import (…)`; Go imports (single, aliased, blank, block) are read inside a ```` ```go ```` fence only; `extractFilePaths` reads Windows separators (`src\a\b.js` is the claim `src/a/b.js`) and leaves string escapes alone; a generic call `` `parse<T>(x)` `` is a symbol claim.
- **An `import-name` kind in the grounding corpus** (#909, PR #911) — labelled fixtures in four languages (a fabricated name across lines, a destructured `require`, a TypeScript type import, a Python name, a Go package in an import block, a Windows-style fake path) and real claims that must stay clean (stdlib, a multi-line import, a real Windows-style path, an aliased re-export). The labels' notes that recorded the old limitations are rewritten, and the floors are re-recorded alone, none lower: verify import recall 0.6667 → 1, a new `import-name` floor at 1 / 1, judge file and symbol recall → 1, judge import precision 0.6 → 1, verdict accuracy 0.8333 → 1.
- **Guards** (PR #911) — one new suite, `verify-imports` (41 cases: every parser form, the Python and Go resolvers on real temporary repositories, the names check and what it must never flag, the guard, the judge precedence rule and the CLI), checked by breaking the behaviour thirteen ways in a scratch copy, each caught; and one changed case in `grounding-regression`, which looks a file claim up in its `/` spelling.

### Fixed
- **`judge` no longer fails a correct Go or Python answer** (#909, PR #911) — a real module path is never quoted by a context, and the structural import check ran only where a `package.json` existed, so the import was reported ungrounded and the verdict flipped to `fail` (verdict accuracy 10 of 12; the judge's import precision 60%). An import `verify` positively resolved — a repo module, the standard library, a `go.mod` requirement — is now cleared in any language.
- **`judge` no longer grounds a claim `verify` proved fake on weak text** (#909, PR #911) — a claim was grounded if the context merely contained it, so `rank` was grounded by "to rank files by topic", `lib/index.js` by the basename of `src/index.js` and `merge_default` by a substring of `merge_defaults`. Once `verify` has proved a claim fake, only evidence in its own form grounds it: a call or definition for a symbol, a path-aligned suffix for a file, a whole token for an import. Without a working tree the lexical match is byte-identical to before.
- **Every Python relative import was flagged as unresolvable** (#909, PR #911) — `from .config import load_config` was reported "Import does not resolve: .config" even when `config.py` sits next to the file, because the file-based resolver was built for JS paths; fastapi's own docs had three. A relative import is now read against every module path the repo has.
- **A JS default import was read as a Python `import`** (#909, PR #911) — `import D, { a } from './x'` and `import type { T } from './y'` each yielded a second claim, a Python `import D` / `import type`, which `judge` then reported as ungrounded.
- **`` `func (r *T) Name(x)` `` and `` `catch(e)` `` were symbol claims** (#909, PR #911) — the first word before a parenthesis was read as a callee, so `func` and `catch` were looked up as symbols; a keyword is no longer a callee.
- **Go import blocks and a `require(` split over lines produced no claim** (#909, PR #911) — both are now read.

### Changed
- **`verify` can now report on an answer that was clean, and `judge` can fail one that passed** (#909, PR #911) — a fabricated Python or Go local import and a fabricated imported name are new findings (and `fake-import-name` is a new key in `summary.byType`); a claim `verify` proved fake no longer passes `judge` on a prose word, a substring or a basename. Both are the point; a CI gate on either command can see a new failure.
- **Declarations in backticks are deliberately not read as symbol claims** (#909, #910, PR #911) — the proposal was to read `` `async def f(…)` `` as a claim. Run over httpx's own docs it flagged `extract_cookies`, `set_cookie_header` and `clear`, three real methods, because the symbol index keeps `maxSigsPerFile` (25) signatures per file and `httpx/_models.py` is cut at 1,277 lines. The same false positive exists today for call-form claims and is tracked as #910; `verify-plan`, where a declaration *proposes* a symbol, is untouched.

### Notes
- **Published metrics — only the grounding corpus moves** — a fresh `benchmark:all` on the shipping tree (the 43 canonical clones for the matrix, the 50 as real directories for the honest benchmark and test-discovery) reproduces v8.68.0's reports leaf for leaf apart from their version stamp: token reduction 95.7%, hit@5 on the retrieval corpus 80.4%, the task-success proxy 61.9%, prompts per task 1.58 (44.4% fewer), the honest comparison 89.6% against 40.0% (2.24×) and test-discovery F1 98.0%. `benchmarks/reports/grounding-regression.json` and the `grounding_regression` block of `benchmarks/latest.json` move: verify recall 0.938 → 1, judge precision 0.871 → 1, judge recall 0.9 → 1, verdict accuracy 0.833 → 1.
- **A false-positive sweep on code this project does not control** — the old and the new `verify` over the markdown of 12 pinned third-party repositories (flask, click, httpx, fastapi, rich, gin, cobra, echo, gorm, express, zod, axios: 326 documents and 605 Python and Go import statements) and this repository's 80 documents: **no new finding**, four dropped (three real fastapi relative imports, a zod `catch(…)`). The sweep also caught a bad edit to `extractNpmScripts` before it was ever committed (22 phantom `fake-npm-script` findings on express, zod and axios) and ruled out declaration claims.
- **Self-scored retrieval, measured on clean checkouts** — the v8.68.0 tag and the release commit, each a clean worktree with the index regenerated, never a working tree. **No task changes between hit and miss:** `hard` 73.3% (66/90) in both (MRR 0.573 → 0.568), `mined` 61.7% in both (0.482 → 0.482) and `easy` 90.0% in both (0.842 → 0.842), and `jvm` reads 34.4% (0.229), its recorded baseline. 18 of the 174 first-hit ranks move — 16 with the generated `## recent changes` block switched off — almost all by a place or two (the largest: `mined` m038 24 → 33 and m033 36 → 31, both misses before and after), because the repository indexes its own source and this release adds to it (`src/verify/imports.js`, a new test suite, grown fixtures). No ranking, extraction, discovery or config code differs between the two trees.
- **Where #672 stands** — it closes with this release. Its multi-line import forms are extracted and fixture-pinned, and no claim-extraction count on the existing corpus fell. One line of its proposal is not done by design (declarations in backticks, above).
- **Not done** — third-party Python imports (which distribution provides `import yaml` is not decidable offline), Java, Rust and C# import resolution, and a `fake-symbol` check that does not depend on the per-file signature cap (#910).
- **Validation** — `validate:retrieval` (hard above its 70% floor with three tasks of headroom, mined and jvm no-regress), `validate:xrepo` (42 of 83, eight tasks of headroom), `validate:source-roots` (37 repositories), `validate:grounding-coverage` (43 repositories at or above their floors), `validate:benchmark-determinism` (cross-suite runs identical at 89.6% over 125 tasks), `validate:grounding` (every detector group at or above its floor) and `validate:squeeze` all pass, each run in the layout it needs — real directories for the ones that skip or fail on symlinks, and the seven repositories `fetch:xrepo` adds set aside for test-discovery and grounding-coverage (#893). One cosmetic drift: the honest report's **grep-baseline MRR** reads 0.193 where the committed one said 0.192 (easy 0.187 / 0.186, large 0.136 / 0.134) — unpublished and environment-dependent, listed and not chased. 230 integration suites + 28 fixture tests pass.

---

## [8.68.0] — 2026-10-06

Minor. SigMap's retrieval gates said **how many** tasks miss and never **why**, and the opt-in ranking signals sat in the config reference with no recorded verdict on whether they were worth keeping (#674, #703). This release adds the instruments that say why — `--why` on every split, `--signals` for each opt-in signal against the shipped ranker task by task, `--autopsy` for where SigMap and a whole-file grep scan disagree — and acts on what they found. The largest class of miss, on the third-party corpus and on the JVM split alike, shares no token with the question, and 11 of `xrepo`'s 12 such answers hold a rare word of the question in their own source, which a signature map drops. So **`retrieval.bodyWords`** indexes each file's rare body words into the ranker's prose field. On `xrepo` it takes 42 of 83 to **57** (50.6% → 68.7%, MRR 0.354 → 0.483), winning 16 tasks and losing 1; the 125-task honest corpus goes 112 → 116 (89.6% → 92.8%) without losing one; over the 439 tasks of six corpora it is +24 (won 27, lost 3), no corpus loses net, and none of the 90 cells of a sweep over its two constants does either. **It is off by default**: turning it on moves every published retrieval number and every baseline, which belongs to a release that re-records them, so with it off nothing changes and no published figure moves. The same measurements retire two signals that earned nothing — `retrieval.centralityBlend` moved the rank of 4 of 314 tasks and changed one hit, a loss, and `retrieval.surfaceEnrichment` changed two, one each way — which still work, warn once, and are removed in v9.0. Every published figure was re-measured on the tree that ships it.

### Added
- **`retrieval.bodyWords`** (#905, #674, PR #906) — opt-in, default `false`. A signature map keeps a file's shape and drops what its body says, so a question in the words the code uses to do something shares no token with the file that does it and that file scores zero. Each file's *body words* now join BM25's prose field. A word qualifies when no more than 5% of the indexed files hold it, the file's own index entry lacks it, and it is not a number, under three characters, or a word that only frames a question (`how`, `does`, `whether`); a file keeps its 200 best, ordered by the lines that hold them and then alphabetically, so the result never depends on the order files arrive in. Read by `ask`, `--query` and the MCP `query_context` tool, cached at `.context/body-words.json` keyed by the mtime of the complete index — not of the newest file in `.context/`, because `ask` rewrites `query-context.md` on every call and a rebuild reads every source file. The words reach the ranker only: never `sig-index.json`, the generated context file or anything rendered into a prompt, and a test generates with the flag on and off and compares them. Files edited after the last regeneration, and files the MCP `notify_*` tools add in between, carry no body words until the next one. Cost, measured once on one laptop and not a recorded benchmark: about 0.7 ms per indexed file to build (1.9 s for laravel's 2,618 files), a cache of about 0.2 KB per file, 6–23 ms more per query on the largest repositories. The constants were chosen from a sweep, not a peak: 5% and 200 sit inside a flat region (+24 to +32 over 439 tasks for every share from 5% and 50 words up) as the smaller index, and lose 3 tasks, as few as any setting in it
- **`--why`, `--per-task`, `--json` and `--signals` on the retrieval gate** (#905, #674, #703, PR #906) — `npm run benchmark:retrieval -- --why` places each miss of `hard`, `mined`, `easy` and `jvm` in exactly one class (the classifier `xrepo --why` already used, moved to `scripts/lib/attribution.mjs` and re-exported, not copied), gives the hit rate over the tasks a word-matching ranker can reach, and says for each miss whether the answer's own words could have served the question: in its index entry, only in its source (with how many files hold each word), or nowhere. The attribution has to agree with the gate's own hit count or the report refuses to print. `--signals` ranks each opt-in signal against plain task by task, plus the one configuration `ask` actually runs, which hands `rank()` no import graph; every input is built the way production builds it, except that expansions are mined in memory so a pinned checkout is never written to. `SIGMAP_RETRIEVAL_DATA` points a test at a throwaway repository, as `SIGMAP_XREPO_DATA` already did for `xrepo`. Without the new flags the report is unchanged
- **`xrepo --signals`, and a baseline that records the account of its misses** (#905, PR #906) — `--save` now also records, beside the number, what the misses are made of (the class of each, the hit rate over reachable tasks, and for the no-token misses whether the answer's own source holds a distinctive word of the question). The account is of the whole corpus, so a partial run keeps the one already recorded rather than replacing it with a fragment
- **`run-honest-benchmark.mjs --signals` and `--autopsy`** (#905, #674, PR #906) — the same arms on the 125-task corpus the headline is measured on, and who finds what, SigMap or a whole-file grep scan, with the grep scan also run over the same files minus the ones SigMap itself writes. The grep baseline moved verbatim to `scripts/lib/grep-baseline.mjs`, and the benchmark's output is byte-identical to before
- **`npm run benchmark:signals` and `npm run benchmark:body-words-sweep`** (#905, PR #906) — record `benchmarks/reports/signal-arms.json` (every opt-in signal against plain over six corpora, 439 tasks) and `benchmarks/reports/body-words-sweep.json` (15 settings of the two constants over the same six). They record measurements, never a decision
- **Guards** (PR #906) — seven new suites, 80 cases (`body-words` 22, `retrieval-attribution` 22, `retrieval-diagnosis-guide` 13, `signal-arms` 11, `retrieval-gate-why` 6, `body-words-sweep` 3, `signal-deprecation` 3) and one more case in `xrepo-attribution` (15). The guide section below is held to the saved reports figure by figure — the class table to the baselines, the arms table to `signal-arms.json`, the autopsy to `honest-autopsy.json`, the sweep to `body-words-sweep.json` — and the test was mutation-checked by changing a prose number, a range and a table cell, each of which it caught

### Fixed
- **The gates write their `--json` document whole before they exit** (#905, PR #906) — the xrepo gate printed it with `console.log` and then called `process.exit()`. Through a pipe stdout is asynchronous, and an exit cuts the write off at the pipe buffer, so a document larger than 65,536 bytes reached its reader as truncated JSON. It never mattered while the document was small; with `--signals` or `--why` it is not, and the verdict runner that reads it failed with a parse error at exactly byte 65,536. `scripts/lib/write-sync.mjs` writes synchronously, retrying while the pipe is full; the retrieval gate already did this inline and both gates share the helper now. The test writes 400,000 bytes through a pipe from a process that exits at once and counts what arrives, and the same write through `process.stdout.write` delivers 65,536 of them

### Changed
- **`retrieval.centralityBlend` and `retrieval.surfaceEnrichment` are deprecated** (#703, #905, PR #906) — measured against the shipped ranker, task by task, over the third-party corpus, this repository's own splits, the JVM repositories and the honest corpus, neither earns its keep. Centrality moved the rank of 4 of 314 tasks and changed one hit, a loss (express `x037`); surface enrichment changed two hits, one each way (express `x038` won, `x040` lost) and adds pseudo-signatures to the index. Both still work: `loadConfig` warns once per process when a config turns one on, with the guide's address, so a user hears before v9.0 removes the key rather than after, and the config reference marks both rows. Nothing is deleted, because removing a config key is breaking. `retrieval.minedExpansions` stays opt-in (+3 on the third-party corpus, won 4, lost 1 — five tasks changed, which a sign test cannot tell from chance) and `retrieval.callGraphBoost` is left to its own decision: it is not in #703, and the measurement shows it net −3 (won 3, lost 6)
- **The `jvm` baseline is re-recorded, alone** (#905, #674, PR #906) — `benchmarks/retrieval-baseline.json` held 21.3% hit@5 (MRR 0.137) for `jvm`, which has not reproduced since v8.66.0 measured 34.4% on the tree, so the no-regress check protected a figure 13 points below the one that exists and a drop to 21.3% would have passed. Re-recorded from a pristine worktree with `learned: false`: 21 of 61 = **34.4%**, MRR 0.229, P@5 0.075, with the account of its misses (0 not indexed, 1 demoted by a path penalty, 24 sharing no token with the question, 15 ranked; 5 tasks name only a test file; 37 of 61 are reachable by a word-matching ranker, where the rate is 56.8%). `hard`, `mined` and `easy` are untouched and the file round-trips byte for byte; `hard`'s stored 75.6% still does not reproduce (the gate reports it, and enforces a 70% floor instead)
- **`xrepo-baseline.json` gains the `why` block, and nothing else** (#905, PR #906) — re-saved from a clean worktree: every repo entry and the overall totals are byte-identical (42 of 83, MRR 0.354). It records what the 41 misses are made of — 1 not indexed, 0 demoted by a path penalty, 12 with no token in common with the question, 28 ranked below the top 5 — and that 11 of the 12 no-token answers hold a distinctive word of the question in their own source
- **The retrieval-benchmark guide gains "Where the misses come from"** (#905, #703, #674, PR #906) — what the misses are made of, what the `jvm` split measures, the `hard` split against grep, the opt-in signals and the rule they are held to (a default at +5 on the third-party corpus and no corpus net-negative; deprecated at a net that is not positive with at most two hits changed; otherwise opt-in), body words, and how far the honest corpus is from 90%. Its "Hard split and size buckets" table had drifted from the saved honest report since v8.62.0 — its easy, hard and medium rows read 91.8%, 60.0% and 80.8% where the report reads 92.7%, 66.7% and 84.6%, and its grep figures for the easy split and the large bucket 39.1% and 31.7% where it reads 38.2% and 30.0% — and is regenerated from it

### Notes
- **Published metrics — none moves** — a fresh `benchmark:all` on the shipping tree (the 43 canonical clones for the matrix, the 50 as real directories for the honest benchmark and test-discovery) reproduces v8.67.0's reports leaf for leaf. Token reduction 95.7%, hit@5 on the retrieval corpus 80.4%, the task-success proxy 61.9% (65 correct, 19 partial, 21 wrong of 105), prompts per task 1.58 (44.4% fewer), the honest comparison 89.6% against an unchanged 40.0% grep baseline (2.24×) and test-discovery F1 98.0% (28 repositories, 2,377 implementations) are all identical, and so are the token-reduction, retrieval, quality, task, grounding-regression and test-discovery reports. `benchmarks/latest.json` differs from the committed one in `benchmark_id`, `benchmark_date` and the provenance stamps of its six source reports, and in nothing else. The honest report's grep-baseline MRR reads 0.192 where the committed one reads 0.193 (and 0.186 and 0.134 for the easy split and the large bucket, where it read 0.187 and 0.136): the v8.67.0 tree measured in the same layout today reads 0.192 as well, so it is not this release, the cause is not determined, and none of the three is published
- **Self-scored retrieval, measured on clean checkouts** — the v8.67.0 tag and the release commit, each a clean worktree with the index regenerated, never this working tree. **No task changes between hit and miss:** `hard` 73.3% (66/90) in both (MRR 0.573 → 0.573), `mined` 61.7% in both (0.472 → 0.482), `easy` 90.0% in both (0.850 → 0.842) and `jvm` 34.4% in both (0.229 → 0.229). 24 of the 170 first-hit ranks move — seven inside the top 5 (`hard` h017 4 → 3 and h089 3 → 4; `mined` m003 4 → 3, m040 3 → 4, m048 3 → 4 and m059 3 → 1; `easy` t006 2 → 3) and seventeen outside it. **It is not a ranking change, and that is measured, not argued:** this release's ranker run over the v8.67.0 tree's index (regenerated with `changes: false`) returns the same first-hit rank for all 170 tasks as v8.67.0's ranker does. What moves is the index the ranker is handed. The repository indexes its own source, and this release adds `src/retrieval/body-words.js` and changes the bundle and five other modules; and the generated `## recent changes` block names different symbols, which accounts for three of the seven moves inside the top 5 (h089, m040 and m048 disappear with `changes: false` in both trees; 21 of 170 still move, four of them inside the top 5, and none changes hit/miss status). The v8.67.0 notes published `hard` at 74.4% (67/90) for its release commit; the tag itself, clean, reads 73.3% (66/90) with the block on or off, and the 70% floor has three tasks of headroom where the published reading had four — the same artefact, not a regression.
- **The published grep baseline counts SigMap's own output files** — the whole-file grep scan behind 40.0% walks every file in a repository, including `.context/` and the adapter outputs SigMap itself wrote there, and 126 of the 625 places in grep's top 5 (125 tasks × 5) are such files. With them left out grep reads 57 of 125 (45.6%) and the honest lift is **1.96×** instead of 2.24×; SigMap's own figure does not move. The published figure is not changed here — it is the series every earlier release is comparable against, so restating it is a decision for a release of its own — and both readings are recorded in `benchmarks/reports/honest-autopsy.json`. The same autopsy finds that against that scan the two methods disagree on 61 of 125 tasks, SigMap alone winning 58 and grep alone 3
- **Where #674 and #703 stand** — #674 asked for the honest corpus at 90%: the `jvm` breakdown, the autopsy, a measure-gated ranking change and the corpus against 90% are all delivered, but the 90% holds only with `retrieval.bodyWords` on (116 of 125, 92.8%); as shipped it reads 112 (89.6%), one task short, so #674 stays open until the default flips. #703 re-measured the flat signals: two are deprecated, one stays opt-in and one, the call-graph boost, is net −3 and is the next decision
- **Decisions this release does not make** — flipping `retrieval.bodyWords` to a default (it meets the rule, but it moves every published retrieval number and baseline, and `src/eval/runner.js` and the honest benchmark rank without any signal, so they would have to read the flag to keep measuring what ships); restating the published honest lift; the call-graph boost; and `ask`, which calls `rank()` without the import graph the benchmark runner and the MCP tool pass (the arm that models it is net −2 over the five corpora it applies to, won 3, lost 5)
- **Validation** — `validate:retrieval` (hard above its 70% floor, mined and jvm no-regress), `validate:xrepo` (42 of 83, eight tasks of headroom), `validate:source-roots` (37 repositories), `validate:grounding-coverage` (43 repositories at or above their floors), `validate:benchmark-determinism` (cross-suite runs identical at 89.6% over 125 tasks), `validate:grounding` and `validate:squeeze` all pass, each run in the layout it needs: the determinism, grounding-coverage and source-roots gates skip or fail when the clones are symlinks, so they ran against real directories and the output names the corpus
- **Known limits** — a question that shares no word with the file that answers it and holds no rare word in that file's body still cannot be found by a method that matches words: on the honest corpus that is 4 of the 13 misses as shipped (the other 9 are ranked, 5 of them 6th–10th). The `## recent changes` block is still indexed as signatures of a repository's last file, so the self-scored corpora drift with every commit; the zero-config import graph still covers `src`, `app`, `lib`, `R` and `inst` whatever roots detection chose; and #893 §2.4, §4, §5 and §7 and #876 are not part of this release

---

## [8.67.0] — 2026-10-05

Minor. v8.66.0 added `xrepo`, a gate on 83 questions across 16 repositories nobody here controls, and it scored **40 of 83 (48.2%)** zero-config. Attributing each of its 43 misses showed that the cheapest to fix — and the only ones that trade nothing against another corpus — were answers that **never reached the index**: a source root zero-config detection could not find, an extractor that returned no signatures for valid code, or a file name a path classifier took for documentation. This release closes those and adds the attribution that found them. Zero-config `xrepo` reads **42 of 83 (50.6%, 95% interval 40.1–61.1%)**; Riverpod, Phoenix and godot-demo-projects, whose `srcDirs` the gate had to pin because detection could not reach their code, scored **0 of 15** with the pin removed and are now measured with no pin at all, at **8 of 15**. The change is in what gets indexed, not in how it is ranked: three discovery rules, four extractor constructs and one path classifier. It moves two published figures because more files are indexed — hit@5 on the retrieval corpus 79.7% → 80.4% and the honest comparison 88.8% → 89.6% (2.22× → 2.24×), both from one repository, axios, which goes from 29 to 47 indexed files — and it reads one task higher on the self-scored `hard` corpus (74.4% against 73.3%), which is **not** an improvement: two queries move because the generated `## recent changes` block names different symbols, as measured under Notes. Every published figure was re-measured on the tree that ships it.

### Added
- **`xrepo --why`: every miss placed in exactly one class** (#900, #674, PR #901) — `npm run benchmark:xrepo -- --why` says *how* each task misses, because a hit rate says how many do and nothing about the remedy: the answer is not indexed (detection or an extractor), it is demoted by a path penalty (a path classifier), it shares no token with the question, or it ranks 6–10, 11–20, 21–50 or beyond 50 (ranking, by distance from the top 5). The penalty class is a counterfactual — the penalty is divided out of the final score and the list re-sorted with the ranker's own tie-break — so it answers only whether the file would have made the top 5 had its path not been demoted. The classifier is a pure function in `scripts/lib/xrepo-gate.mjs` over the ranker's complete result. The flag is report-only: it records nothing, and without it the report and the `--json` shape are unchanged. At the first run four answers were unindexed on a detected root (and fifteen more behind the three pins) and one was demoted by a path penalty; the 41 misses that remain are 1 not indexed, 0 demoted, 12 with no token in common and 28 ranked beyond the top 5 (9 / 5 / 5 / 9) — only the last group is ranking work, the kind that trades one corpus against another
- **Zero-config source roots for Dart pub workspaces, Elixir mix projects and GDScript** (#893 §1, PR #901) — with the pins removed the three repositories scored 0 of 15 although the language was detected correctly each time and the resolver still had no way to reach the code. Dart: `pubspec.yaml` is a package manifest now, and a `workspace:` key, a `melos.yaml` and an umbrella `mix.exs` with `apps_path` each declare a workspace. A language that keeps a package's source in one named directory (new registry field `packageSrcDir`: Dart and Elixir, both `lib/`) contributes that directory and nothing else — the package root would drag in `test/` and `example/` and, in Riverpod, a 244-file lint-fixture package; in such a workspace the members' directories *are* the source, so a docs site or a benchmarks directory at the top of the repository is not a root, and the six-root cap becomes 40 (one per member, as for a multi-module JVM build). Elixir: `.ex` and `.exs` count as code, which they did not, so `lib/` scored zero and the JavaScript in `assets/` and `priv/` won; a new registry entry penalises `priv/`. GDScript: `.gd` counts as code, and a language rooted at the repository by construction (new registry field `rootedAtRepo`) makes `.` a source root once the tree holds at least three scripts, decided from the `.gd` files alone because the gate's godot checkout is sparse. Resolved, zero-config: Riverpod → ten `packages/*/lib` roots (was `website` and `benchmarks`), Phoenix → `lib` first (was `assets` and `priv`), godot-demo-projects → `.` (was none)
- **Guards** (PRs #901, #902) — `doc-basename-precision.test.js` (10), `extractor-index-gaps.test.js` (42: every construct paired with its plain sibling, in TypeScript and in JavaScript), `source-roots-dart-elixir-gdscript.test.js` (14), `xrepo-attribution.test.js` (14: every class with fake rankings, and three end-to-end runs on a throwaway pinned repository that prove the flag wires the real ranker to the classifier) and three new cases in `xrepo-corpus.test.js` (19) that pin every figure on the retrieval-benchmark page's `xrepo` section to `benchmarks/xrepo-baseline.json`. All were mutation-checked; the first version of the attribution tie-break test passed with the tie-break removed, because its tied files were already in path order, so the fixture now places a file whose name sorts before its tie *after* it in the list

### Fixed
- **Four constructs no longer extract as nothing** (#893 §2.1–2.3, PR #901) — each made an extractor return zero signatures for a real implementation file, so the file never reached the index. C#: the type regex had no `partial` slot, so every `partial` class, struct, interface and record was dropped (Serilog's `PropertyValueConverter.cs`). Swift: the inheritance clause could not contain `@`, so `: @unchecked Sendable` and `: @retroactive Equatable` dropped the whole type (Alamofire's `RetryPolicy.swift`). TypeScript and JavaScript: there was no `export default function f`, no `export default class C` (TypeScript) and no way to resolve `export default <identifier>` to a declaration that is itself not exported (vue-core's `pluginScoped.ts`). The export loops now share one emitter, so a default export and a resolved one take the same path as `export function`; an imported identifier resolves to nothing and an already-exported name is not listed twice. In JavaScript `export default <identifier>` resolves only const-bound arrows, because a non-exported function declaration is already extracted and resolving it too would list it twice
- **A doc basename is documentation only when it is not source code** (#893 §3, PR #901) — `isDocsFile` matched `README`, `CHANGELOG`, `HISTORY`, `SECURITY`, `CHANGES`, `AUTHORS`, `NOTICE` and the rest with *any* extension, so `history.ts`, `security.py` and `changes.rb` were "docs" and lost 80% of their score. Excalidraw's undo/redo implementation (`history.ts`) ranked 20th for the one question about undo and redo; undemoted it ranks 1st. The exception is a deny-list of programming-language extensions rather than an allow-list of prose ones. A census of every tracked file in the 50 local benchmark repositories (66,691 files) found 16 whose class an allow-list would change — eight real source files and eight genuine documents it would wrongly release (`README.Rmd`, `LICENSE.python`, `LICENSE.note`, `Readme.scalatex`) — and the deny-list moves exactly the eight source files and no document. `isTestFile` and `isGeneratedDir` are unchanged on purpose: `test_` as the only test signal fires on 62 code files and every one is a test or test infrastructure, and the any-depth `build/` rule changes nothing until the directory walkers change with it
- **A function named `async` is not listed as an async function** (#902; introduced and fixed within this release, so no published version had it) — the export loops added above detected the modifier with `/\basync\b/.test(m[0])` over the *whole* match, so the word in a function's name counted: Svelte's `export function async(node, blockers, expressions, fn)` was listed as `export async function async(…)`. v8.66.0's test, `/export\s+async/`, anchored the keyword right after `export` and could not be fooled that way; the rewrite that added `export default function` dropped the anchor. It was found by the extraction diff below, which showed exactly one file changed for the worse. The modifiers are captured groups now, in both extractors; eight cases cover a function merely named `async`, the genuine modifier on a function of that name, the default forms and names that merely contain "async", and four of them fail on the unfixed source

### Changed
- **`xrepo` is zero-config throughout and its baseline is re-recorded, alone** (#900, PR #901) — the three `srcDirs` pins are deleted from `benchmarks/xrepo-repos.json` and `benchmarks/xrepo-baseline.json` is re-recorded with `--save` in its own commit, nothing hand-edited: 40/83 → 42/83. Task by task: Alamofire x012 unreachable → rank 4, Excalidraw x026 miss → rank 1, Serilog x052 unreachable → rank 1, vue-core x044 reachable and still a miss, Phoenix x062 rank 5 → miss, Riverpod and godot-demo-projects unchanged at 1/5 and 3/5 with no pin. x071 (Astro's `core/build/`) is the only task still unreachable. **Phoenix reads 4/5 where its pin scored 5/5, and that is a change of measurement path, not a regression**: with a config file present the import graph is built over the pinned roots; with none, `buildFromCwd` falls back to `src`, `app`, `lib`, `R` and `inst` whatever roots detection chose, so for Phoenix the graph covers 75 of the 224 indexed files. The index is the same (240 files, identical signatures) and so are the six roots; x062 ranks 5th under a graph over those roots and misses under the default-directory graph. Every product caller of `buildFromCwd` — `ask`, `plan`, `--impact`, the MCP tools — passes no source directories, so the zero-config figure is the user's experience, which is what the gate exists to measure
- **`source-root-baseline.json`: Riverpod's entry, alone** (PR #901) — roots 2 → 10, files reached 697 → 159. The old 697 were almost all `website/` documentation snippets, none in a package's `lib/`; the new 159 are every Dart file under `packages/*/lib`. A plain `--save` would also have added four entries (Astro, Django, Excalidraw, tokio — the `xrepo` clones) and changed five that were already stale before this work (cobra, echo, gin, gorm, polly), none of them caused by it, so only Riverpod's entry was edited. On the 43-repository gate it is the one repository that moves
- **`sigmap tune` proposes `monorepo: true` for a pub workspace, a `melos.yaml` workspace and an Elixir umbrella** (PR #901) — the rule it already applied to pnpm, turbo and nx (`marker: pubspec.yaml workspace`). Across the 50 local benchmark repositories the monorepo verdict changes for exactly two, both Dart workspaces (Riverpod and dio), and `roots`, `tune` and `--monorepo` still share one verdict. A Dart or Elixir workspace is indexed as its members' `lib/` directories, so a package's `test/`, `example/` and `tool/` are no longer roots
- **The retrieval-benchmark guide's `xrepo` figures cannot drift from the baseline** (PR #901) — its results table, interval and headroom were typed by hand and guarded by three loose regexes, so it could say 40/83 while the baseline said 42/83 and nothing failed. Three tests now pin each row of the table, the overall row with its Wilson interval and the floor's headroom, and the `--why` table, whose rows must sum to the misses behind the headline and whose unindexed row must be the baseline's own unreachable list

### Notes
- **Self-scored retrieval, measured on clean checkouts** — v8.66.0 and the release commit, each a clean worktree with the index regenerated, never this working tree. `hard` 73.3% (66/90) → **74.4%** (67/90), MRR 0.579 → 0.579; `mined` 61.7% → 61.7% (0.472 → 0.472); `easy` 90.0% → 90.0% (0.850 → 0.850); `jvm` 34.4% → 34.4% (0.229 → 0.229). Four first-hit ranks move: h007 17 → 18 and m009 11 → 12, both outside the top 5, and h020 9 → 2 and h032 1 → 2. **The `hard` gain is not an improvement and is not claimed as one.** Adding only this release's four new test files to a v8.66.0 tree reproduces h007 and m009 exactly — the repository indexes its own tests, so more files compete — and h020 (a query about which package of a monorepo a question belongs to) and h032 (about emitting a rules file when a workspace opens) both vanish with `changes: false` in both trees: the generated `## recent changes` block is indexed as signatures of the repository's last file (`src/workspace/detector.js`), so a branch whose recent commits name `workspaceMarker` and `source-root-resolver` moves a query about monorepos. With the block off, two ranks move (h007 and m009) and no task changes hit/miss status. Only the `xrepo` and `source-roots` baselines and one grounding floor (below) are re-recorded
- **Published metrics** — a fresh `benchmark:all` on the shipping tree: hit@5 on the retrieval corpus 79.7% → 80.4%, the task-success proxy 59.0% → 61.9% (65 correct, 19 partial, 21 wrong of 105; was 62 / 21 / 22), prompts per task 1.62 → 1.58 (43.1% → 44.4% fewer), the honest comparison 88.8% → 89.6% against an unchanged 40.0% grep baseline (2.22× → 2.24×), and the average token reduction 95.75% → 95.68% (95.7% published both times); test-discovery F1 is unchanged at 98.0%. All of it is five repositories' indexes. axios goes from 29 to 47 indexed files (92.9% → 91.4% reduction) and from 4/8 to 5/8 on hit@5: three of its tasks reach rank 1 (two from rank 5 and 2, one from outside the top 5) and one slips from rank 7 to 10. serilog gains one indexed file, vapor nine grounded symbols, vue-core two files and svelte four; the other sixteen repositories are unchanged in files, tokens and tiers, and the total output grows from 256,098 to 257,273 tokens. The honest comparison's extra task is axios again
- **An extraction diff over 9,512 files** — v8.66.0's extractors against this release's over every tracked C#, Swift, TypeScript and JavaScript file in the 50 benchmark clones. 346 files that extracted nothing now extract, 64 more gain signatures, and **no file loses one**: 22,351 → 23,407 signatures (+1,056), the largest gains in Polly (+429), Alamofire (+201), Vapor (+127), Astro (+116 across its JavaScript and TypeScript) and Svelte (+73). Before the #902 fix the same diff showed one file that changed for the worse
- **The honest figures depend on what sits inside the working tree** — its self-repository task set builds the grep baseline by walking the tree it runs from, and the size bucket is chosen by the file count (small below 200, medium to 1,000, large above). With the 50 benchmark clones present as real directories inside `benchmarks/repos`, the layout every earlier figure was measured in, the walk visits 60,854 files and the repository is "large"; the committed v8.66.0 code reproduces 88.8% against 40.0% (2.22×) there exactly, and the published numbers keep that layout so the series stays comparable. In a clean checkout without them, the repository is "medium" and the same release code reads SigMap 89.6% against a grep baseline of 41.6% (2.15×) — SigMap's own figure does not change, the baseline does. Neither layout is changed here
- **Cross-platform** — the `xrepo` gate reads the same on macOS and in CI on Linux: 42 of 83, MRR 0.354, P@5 10.6%, eight tasks of headroom over the 40.0% floor
- **Grounding coverage** — `validate:grounding-coverage` is not run in CI (it needs the benchmark clones as real directories) and failed on the release tree: alamofire reads 86.5% (212 of 245 defined symbols) against a floor of 92.0%, where v8.66.0 reads 98.0% (146 of 149) on the same clone. The universe gains 96 names and loses none, because Swift classes declared `: @unchecked Sendable` — `Session` and `Request`, Alamofire's two largest — extract now (48 and 53 signatures, were 11 and 9). 74 of the new names are in the index; 22 are not, because the generator's per-file limits keep 26 of `Session.swift`'s 48 signatures; and 8 names that were grounded are pushed out by the same limits, since they were visible only because the class ahead of them was not. Net +66 grounded symbols (146 → 212). Only alamofire's floor is re-recorded, 0.92 → 0.81, by the harness's own rule; the universes of axios, polly, redux, serilog, svelte, vapor, vue-core and zod moved too and stay above theirs. The 8 displaced names are a cost of the per-file limits and are not addressed here
- **Documentation tables that were already stale** — measured against v8.66.0's own reports, three rows of the task-benchmark snapshot (gin, Laravel, Akka) and the whole grounded-symbols table of the quality guide did not match (all 21 rows), and the guide quoted a 38% average where the report said 42%. They are regenerated from this release's reports with the figures that moved, not carried forward
- **Found while building it — not fixed here** — in zero-config the import graph is built over `src`, `app`, `lib`, `R` and `inst` whatever roots detection chose (`buildFromCwd`), which reaches ranking on every zero-config repository and needs its own measure-gated change; the `## recent changes` block is indexed as signatures of a repository's last file, so the self-scored corpora drift with every commit, possibly part of why the stored `hard` baseline (75.6%) does not reproduce (a hypothesis, not measured); the JavaScript arrow loop tests `m[0].includes('async')` over its whole match, so `export const asyncMap = (xs) =>` is listed `export const asyncMap = async (xs) =>` — it predates this release; the directory walkers skip `build/` by basename at any depth (about fourteen of them, Astro's x071), which needs one shared skip primitive first; #876 as written would regress retrieval, because `gen-context.js` is half generated and half hand-written and easy-corpus task t006 expects the hand-written core, so the fix has to be region-aware
- **Known limits** — the 41 remaining `xrepo` misses are ranking and vocabulary, not indexing: #674 (the JVM and hard-split frontier), #703 (re-measure the flat signals) and #812 (an agent-level A/B) are not part of this release, and neither are #893 §2.4, §4, §5 and §7 (the walker, the host `python3`, the `TEST_ROOTS` case and the shared `benchmarks/repos/`)

---

## [8.66.0] — 2026-10-05

Minor. SigMap's ranking weights were gated almost entirely on corpora this project wrote or can influence — `hard` scores against its own source, `mined` is its own commit history, `jvm` covers two repositories — so a ranking regression on a repository nobody here controls could ship green, which is how #805, #807 and #808 reached users. This release adds the instrument that was missing: **`xrepo`**, 83 questions across 16 third-party repositories pinned to exact commits, each labelled with the files that answer it and a written reason, scored the way a first-time user's run indexes a repository, with an enforced floor, per-repo no-regress and its own CI job. It scores **40 of 83 (48.2%)** with a 95% interval of 37.8–58.8% — far below `hard` (73.3%) and `mined` (61.7%), which is what an instrument for repositories we do not control should show. It already found defects the self-scored corpora cannot see (#893), and it sits beside a fix for the corpus it was built next to: five of the 23 `mined` tasks had been labelling a build artefact as the answer (#883). **No ranking, detection or signature-extraction behaviour changes** — `src/`, `packages/` and the bundle are untouched apart from the version constant and one extractor fix, the todos masking of #877 (PR #895, by @tunglambk), which edits `src/extractors/scan.js`, `src/extractors/todos.js` and their copies in the bundle and changes only which comments the generated `## todos` section lists. What it changes and what it costs is measured under Notes, and every published figure was re-measured on the tree that ships it.

### Added
- **`xrepo`: a labelled third-party retrieval corpus and gate** (#810, #892, PR #894) — `benchmarks/xrepo-repos.json` pins 16 repositories (gin, OkHttp, Alamofire, tokio, Excalidraw, Django, Flask, Express, vue-core, Laravel, Serilog, Riverpod, Phoenix, Astro, plenary.nvim, godot-demo-projects) to exact commits. `scripts/fetch-xrepo-repos.mjs` fetches them idempotently — shallow, or blob-less sparse for Astro and the Godot demos — and verifies HEAD against the pin. `scripts/run-xrepo-gate.mjs` scores the corpus with auto-detected `srcDirs`, no config file, `learned: false` and a hermetic restore; it reports per-repo and overall hit@5, MRR and P@5 with a Wilson 95% band, enforces an overall floor (0.40, six tasks of headroom) on a complete run and per-repo no-regress against `benchmarks/xrepo-baseline.json`, and exits 0 when the repositories are absent unless `--require-repos`. `npm run fetch:xrepo`, `benchmark:xrepo` and `validate:xrepo`; a full run takes about 47 seconds
- **83 labelled tasks** (`benchmarks/tasks/retrieval-xrepo.jsonl`, PR #894) — each a question, one to three expected files and a written rationale, authored by reading the code before any ranker run and leak-free by the checks the hard split uses (no query stem shared with an answer's file name, no four-word run in its signatures). A second, independent annotator saw only the questions: 79 of 83 file sets matched exactly (95%), all 83 shared at least one file and none were disjoint; the label is what both named, so serilog x054 was cut back to the shared set, and three partial disagreements stay, marked `"audit": "partial"`. Both annotators were language models, so the agreement bounds labelling noise, not blind spots they share. The external audit's own gin routing question is in verbatim, with `gin.go` omitted from its expected files because the query names the project and would leak against that basename
- **Eligibility of an answer never uses the ranker's own classifiers** (PR #894) — `isDocsFile`, `isTestFile` and `isGeneratedDir` demote files at ranking time and misfire on real source, so a corpus that excluded whatever they call "not source" could never reveal it. What may be an answer is decided by conventional test, docs and example directories, language-specific test-file names, a top-level build-output directory and non-source extensions. This was caught mid-build: the first checker reused them and rejected excalidraw's `history.ts`, plenary's `test_harness.lua` and Astro's `core/build/`, all legitimate
- **Tasks the index cannot reach are measured, not hidden** (PR #894) — a task whose every expected file is missing from the zero-config index is recorded as *unreachable* in the baseline; there are four today (Alamofire's `RetryPolicy.swift`, vue-core's `pluginScoped.ts`, Serilog's `PropertyValueConverter.cs`, Astro's `static-build.ts`). The gate fails when a task that was reachable becomes unreachable — the #805 shape, the answer silently falling outside what is indexed — and not on the gaps themselves
- **A `xrepo` CI job** (PR #894) — beside the Node matrix, so it is a normal check on every pull request and can be made a required one. The cache of `benchmarks/repos` is keyed on the manifest, `fetch-xrepo-repos.mjs` fetches only what is missing or off-pin, and the gate runs with `--require-repos`. The first run, on a cold cache, fetched all 16 repositories in about 25 seconds, scored them in about 29 and read 40/83, identical to the macOS baseline
- **An extractor-to-corpus guard** (#701, PR #894) — `benchmarks/corpus-coverage.json` and `corpus-floor.test.js`. Coverage is derived from what every corpus's expected files are and never declared; a language with fewer than three labelled tasks must carry a recorded exemption or known gap, and a gap that closes must leave the list, so the lists can only shrink. Elixir (5 tasks), Astro (7, three answered by an `.astro` component), Lua (6) and GDScript (5) are measured now; `objc`, `r`, `svelte`, `typescript_react` and `vue_sfc` are recorded gaps
- **Layout fixtures: flat Go, Gradle multi-module Kotlin and SwiftPM `Sources/`** (#810, PR #894) — `layout-retrieval.test.js`, nine guards built inline in temp directories, since fixture trees committed under `test/` would be indexed into this repository's own corpus. Each says what its layout actually proves: for flat Go the test, mock, README and CI file all surface and are demoted; for Kotlin the test source sets never reach the index at all; for Swift a `Tests/` file is indexed under a lowercased key on a case-insensitive filesystem and not at all on a case-sensitive one
- **Guards** (PR #894) — `xrepo-gate.test.js` (27: the real script end to end on a throwaway pinned repository — floor, regression, stale baseline, newly-unreachable, `--require-repos`, off-pin, hermetic restore, zero-config ignoring a stale config), `xrepo-corpus.test.js` (16), `corpus-floor.test.js` (6), `layout-retrieval.test.js` (9), `corpus-generated-outputs.test.js` (9), and two new cases in `benchmark-isolation.test.js`

### Fixed
- **The mined corpus no longer labels a build artefact as the answer** (#883, PR #894) — five of its 23 tasks (m001–m005) listed the bundled `gen-context.js` as their only expected file, because tooling rewrites it on nearly every source commit and the miner records the files a commit touched. They were unwinnable although the ranker returned the real implementation first. `mine-corpus.mjs` now removes generated outputs — the bundle, `.context/`, adapter outputs, `llms*.txt` — from a commit's touched files before the share and focus checks, so they also stop inflating the denominator every real file's share is measured against. `check-corpus.mjs` rejects one as an expected file; the bundle only for mined tasks, because a hand-labelled task may legitimately name it for its hand-written CLI core (easy-corpus t006 does). Re-mined over the full history: 23 → 60 tasks — 17 kept, 1 relabelled, 5 dropped, 42 new
- **A plain re-mine no longer drops the oldest tasks** (PR #894) — `--limit` defaulted to 960, which was the whole history on the day it was written; at 1,331 commits it silently covered only the newest, so a re-mine would have lost the 12 oldest tasks. It defaults to the whole history now, and `--out` accepts an absolute path (`join(ROOT, abs)` wrote into the wrong place)
- **Corpus tooling no longer inherits the ranker's path classifiers** (PR #894) — the miner's generated-output predicate used `isGeneratedDir`, which reads any `build/`, `out/` or `vendor/` as generated output at any depth, and flagged Astro's real `src/core/build/` pipeline. It is self-contained now and recognises build output only as a top-level directory; re-mining under the narrower rule reproduces the committed corpus byte for byte
- **The hermetic benchmark restore leaves no empty directory behind** (PR #894) — `withSharedRepoContext` deleted the artifact files a generator wrote into a repository that had none but left the directory it had created for them, so a run against a checkout without `.github/` left an empty `.github/` and "byte-identical" was untrue. The snapshot now records whether each artifact's parent existed and restore removes the ones the run created; `rmdir` refuses a non-empty directory, so a pre-existing `.github/workflows/` is never touched
- **The todos extractor no longer reads markers out of string literals** (#877, PR #895) by @tunglambk — `src/extractors/todos.js` matched `/(?:\/\/|#)\s*(TODO|FIXME|HACK|XXX)\s*:?\s*(.+)/i` against the raw line, so it was case-insensitive, had no word boundary, and never looked at whether the `#` or `//` it found was a comment at all. Every one of these was reported as a TODO on a real tree: `lines.push('## todos')`, `'# todo list'`, `# todos are cached here`, `// Todoist client`, `#hackathon`. Markers are now matched on masked source — the shared `scan.js` gains `maskStrings` (string, template and regex contents blanked, comments kept verbatim) — so only comment text is read; the marker is case-sensitive uppercase bounded by a word boundary, with the lowercase `todo:` shorthand accepted only because the colon makes it unambiguous, and `/*` joins `//` and `#` as a recognised opener so `/* HACK */` is found instead of being dropped

### Changed
- **The `mined` baseline is re-recorded, alone** (PR #894) — `0.609 / 23 tasks / MRR 0.420` → `0.617 / 60 tasks / MRR 0.473`, measured on a pristine `develop` worktree and in its own commit; `hard`, `easy` and `jvm` entries are untouched. The old entry's MRR did not reproduce either: the 23-task corpus measures 0.401 on that tree
- **The retrieval gate states `mined`'s uncertainty from the corpus it scores** (PR #894) — it printed a parameter-sensitivity range (53–73%) that was only ever measured on the old 23-task corpus. It prints a Wilson 95% interval now: 49.0–72.9% over 60 tasks
- **`xrepo` generates with `python3` shadowed** (PR #894) — the default Python extractor shells out to the host's `python3` once per file, so a committed number would depend on which Python is installed (Flask reads 5/5 with it and 4/5 without) and Django alone, with 2,933 Python files, took minutes. With it shadowed every machine uses the pure-Node regex extractor; it is the only host tool the default extraction path consults

### Notes
- **Measured against a clean v8.65.3 worktree** — the release content applied to a clean `develop` checkout, with the index and the import graph regenerated in each, never this working tree: measured there, the same comparison shows four further rank shifts (h028, h077, m009, m038) that two clean checkouts do not reproduce, and I did not isolate which part of that tree causes them. hit@5 is identical on every self-scored corpus: `hard` 73.3% (66/90, MRR 0.579 → 0.579), `mined` 61.7% (37/60, MRR 0.473 → 0.472 — the re-mined corpus scores the same on the v8.65.3 tree) and `easy` 90.0% (MRR 0.850 → 0.850). `jvm` is 34.4% on both sides, because it scores other repositories with an unchanged ranker and unchanged signatures. In the clean trees four first-hit ranks move, one inside the top 5 and three outside it. m003 goes 3 → 4 — a razor-thin tie (`objc.js` 15.522 against `r.js` 15.534 in the release tree) that flips under any addition to this repository's own index, so the new files' vocabulary was not tuned to avoid it. The other three are `hard` tasks that PR #895's edits to this repository's own index push further down, none of them near the top 5: h020 9 → 10, h026 10 → beyond 30 and h067 13 → 14 (h026 because a `require` and two constants now sit between the doc comment and `extractTodos`, which drops the description of `todos.js` from the index). `easy` does not move, though the top-5 lists of ten `hard`, ten `mined` and three `easy` tasks differ in at least one file
- **No published metric moved** — a fresh `benchmark:all` reproduces 95.7% token reduction, 79.7% hit@5 (5.9× over the 13.6% baseline), 59.0% task success, 43.1% fewer prompts, 88.8% against 40.0% on the honest corpus (2.22×) and 98.0% test-discovery F1 — first on the tree before PR #895 and again on the merged tree, where `gen-benchmark-latest` writes a `latest.json` identical to the committed one. Only the version, the benchmark id (`sigmap-v8.66-main`) and the date change in `benchmarks/latest.json`, `version.json` and the README block. The per-repo reports in `benchmarks/reports/` differ between the two runs only in timestamps, wall-clock timings, the grep baseline's MRR and the output size of three repositories that are among the twelve whose `## todos` section changed (abseil-cpp 21,677 → 21,696 tokens, Riverpod 20,831 → 20,693, ggplot2 18,645 → 18,632), which takes the total from 256,230 to 256,098 tokens and Riverpod's hallucination-risk proxy from 57.3% to 57.4%; `token-reduction`, `quality`, `task-benchmark` and `honest-baseline` are refreshed from the merged-tree run, and the total is updated in the benchmark guide
- **What the todos fix does to the `## todos` section** (PR #895) — measured over this repository and 50 pinned third-party checkouts, 60,964 files. Signatures are identical for all 47,911 files that reach an extractor (327,058 on each side), and the generated context differs only in its `## todos` section (and the token counts derived from it), in 12 of the 50 repositories. The extractor lists 2,762 entries where it listed 2,873: 197 false positives are gone (a marker inside a string or inline code, `Todoist`, `hackathon`, a `file:///xxx` URL), 135 `/* … */` markers are found (116 of them in libuv), and 47 entries that read as markers are no longer listed — 35 are lowercase or capitalised (`// todo x`, `# Hack: x`, `// ToDo: x`; only the all-lowercase `todo:` with a colon is still accepted), 11 are a bare `// FIXME:` whose message is on the next line, and 1 follows an unterminated quote. The classification is a language model's reading of each entry against its source line, not a person's. Masking is per line and not language-aware, so a trailing marker after an odd number of quote characters (`it's fine # TODO: z`) is missed as well, and in a `#` comment a message that begins with a quoted token loses that token (`# TODO: 'x' rest` is stored as `rest`). The stage is about 11× slower in isolation (14 s against 1.3 s over 435 MB) and invisible in a whole run: five large repositories move by −0.9 s to +0.3 s. None of this is fixed in this release
- **A first run read test-discovery at 95.3%, and that was not a regression** — `benchmark:test-discovery` walks every directory under `benchmarks/repos/`, and `fetch:xrepo` had put seven repositories there that no other suite expects, taking it from 28 repositories to 33 (2,377 → 3,118 implementations scored). With them set aside it reads 98.0% (precision 97.1%, recall 98.8%), exactly as before. `validate:grounding-coverage` fails in the same situation, once per repository, for lack of a recorded floor. Both are #893, and the benchmark guide now says to set the seven aside before a release run
- **What the first `xrepo` run found** (#893; none fixed here, since this release changes no ranking or detection behaviour) — zero-config detection never reaches Riverpod's `packages/*/lib` (it picks `website` and `benchmarks`), Phoenix's `lib/` (`assets`, `priv`) or the Godot demos (nothing), so every answer there was unindexed and their manifest entries pin `srcDirs` with the measured reason. Four more tasks are unreachable on a detected root: a TypeScript file ending `export default <identifier>`, a C# `partial` type, a Swift class with `@unchecked` in its inheritance clause, and everything under a directory named `build/`. `isDocsFile` demotes real source named `history.ts`, `security.py` and the like by 80%, so excalidraw's undo/redo question ranks `history.ts` 20th instead of 1st. And the default Python extractor depends on the host's `python3`: Flask reads 5/5 with it and 4/5 without
- **Cross-platform** — all 83 tasks score identically on a case-sensitive APFS volume and in the first CI run on Linux, which started from a cold cache: 40/83 and MRR 0.330 both times
- **Stored baselines** — only the `mined` entry of `benchmarks/retrieval-baseline.json` is re-recorded. Its stored `hard` (75.6%) and `jvm` (21.3%) still do not reproduce — 73.3% and 34.4% measured — and are tracked separately
- **Known limits** — the four unreachable tasks and the five languages in `corpus-coverage.json` `knownGaps` (`objc`, `r`, `svelte`, `typescript_react`, `vue_sfc`) are recorded, not fixed. Both annotators of the corpus were language models. #674 (the JVM and hard-split frontier), #703 (re-measure the flat signals) and #812 (an agent-level A/B) now have a corpus to be measured on, but are not part of this release

---

## [8.65.3] — 2026-10-05

Patch. The ranker's stemmer did not give a word and its inflections the same stem: `classify` stayed `classify` while `classified` became `classifi`, so a question phrased naturally — "how are test files classified" — never met `classify` in the code, and the file that answers it, `src/util/file-class.js`, sat at rank 15 on this tree. Six of ten common pairs failed. All ten now meet, along with `register`/`registered`, `trigger`/`triggered` and `map`/`mapping`, and that query ranks the file 4th.

### Fixed
- **A word and its inflections now reach one stem** (#875, PR #889) — `-ied` becomes `y` (`classified` → `classify`); the silent `e` comes off the base (`cache`, `caching` → `cach`) except where the stem would then end in a lone `s`, which the plural rule eats when a stem is stemmed again (`pars` → `par`), so those keep it and `-ing`/`-ed`/`-er` put it back (`parse`, `parsing` → `parse`); `-er` and the derivational suffixes need a root of 5 or more characters, so `order` is no longer `ord` + `er` and `normal` is no longer `norm` + `al`; an `-er` under `-ed`/`-ing` comes off too (`registered` → `register` → `regist`); doubled consonants collapse (`mapping` → `map`); and `-ify`, `-ifier`, `-ification` fold to the root when 4 or more characters are left (`classify` → `class`, so `classified` meets a `file-class` path, while `verify` and `notify` are untouched). Each rule was kept or dropped by a same-tree retrieval control, not chosen on principle: more than twenty variants were run through the same harness
- **A mined-expansions cache written by the old stemmer is rebuilt** (#875, PR #889) — its keys are stems, and it is keyed by the context's mtime, so after an upgrade the old cache would have been served unchanged and matched nothing. Its schema version moves from 1 to 2

### Added
- **`stemmer-inflections.test.js`, 15 guards** (PR #889) — the issue's ten pairs; 28 inflection families that must each reach one stem; the guards against over-stripping (`order`, `normal`, `verify`); stability of re-stemming for every family word and for 98% or more of this repository's own identifiers; the lone-`s` rule; the motivating query on a miniature index where the old stemmer left the file outside the top 12 and the new one ranks it first; and the stale-cache check. 10 of the 15 fail on v8.65.2; the other five are precision and short-word guards that must hold both before and after

### Changed
- **`stem()` is memoised** (PR #889) — it is pure and a corpus repeats a small vocabulary. A cold single `rank()` on a 1,200-file repository takes about 83 ms where it took about 94 ms
- **One corpus task is no longer "hard"** (PR #889) — the leakage check works on stems, so a better stemmer finds leaks the old one could not: `retrieval-jvm-akka` task `m018` ("…warning log API" → `Logging.scala`) now shares the stem `log` with its answer's filename, and `validate-task-corpus` rejects it as a hard-split violation. It is relabelled `easy`, the allowed remedy (189 → 188 hard tasks). No score moves, because the gate scores every task in the file whatever its split
- **Three tests stop pinning stems as if they were words** (PR #889) — `bm25.test.js` asserted the keys `pars` and `serv`, `hard-corpus.test.js` asserted that a leaked token is the surface word `time` (it is reported as a stem, now `tim`), and the `mined-expansions` fixture used made-up tokens ending in a consonant and `e`. They assert the behaviour now

### Notes
- **Measured against a same-tree control** — the unmodified tree, run through the same harness over 299 tasks (every corpus the project uses; the harness reproduces the gate's own numbers on the control exactly). hit@5 209 → 212, hit@3 190 → 197, hit@10 221 → 226, MRR@30 0.5576 → 0.5636. Per corpus, hit@5 is hard 66 → 66, mined 14 → 14, easy 18 → 18, jvm 18 → 21 and per-repo 93 → 93 — no corpus loses a task. `validate:retrieval --no-regress` passes: `hard` 73.3% and `mined` 60.9%, both unchanged, and `jvm` 29.5% → 34.4%
- **The headline benchmark moves, and not all of it up.** The 18-repo average hit@5 goes 78.6% → 79.7%, and a same-tree control on that benchmark shows why: exactly one task enters the top 5 (svelte, 3 of 5 → 4 of 5). The other differences are MRR-only: okhttp 1.000 → 0.900 (one task from rank 1 to 2), rails 0.717 → 0.733, akka 0.633 → 0.617. **The modeled task-success proxy falls from 61.0% to 59.0% and prompt reduction from 43.4% to 43.1% (1.61 → 1.62 prompts per task)**, because both are computed from rank tiers and rank-1 hits fall from 64 to 62 of 105 tasks while rank 2–5 rise from 18 to 21 and misses fall from 23 to 22
- **The honest-corpus figure moves for a different reason.** It reads 88.8% (111 of 125) against the stored 88.0%, a lift of 2.22× against 2.20×. The same-tree control already scored 111 of 125 before this change, so none of that is the stemmer: the stored figure predates drift in the self-repo task set, which scores against the live repository by design
- **What got worse.** On the per-repo tasks rank-1 hits fall 63 → 60 (three tasks, express-h002, flask-h002 and okhttp-t001, move from rank 1 to 2 and none leaves the top 5), and four tasks fall from rank 5 to 6 (h027, h043, h081, axios-t003) against four that enter the top 5 (h013, h045, h079, express-t004). These follow new, correct conflations — `registered` now meets `register` — giving a neighbouring file extra matches. The honest benchmark shows the same two tasks: its 15-task hard split keeps hit@5 at 60.0% but its MRR falls 0.556 → 0.489 (the same-tree control reproduces 0.556, so this is express-h002 and flask-h002 and nothing else), and the honest corpus's MRR reads 0.719 against the stored 0.730. One task is 1.1pp on `hard`, so read these as a band, not a point
- **`stem()` is not idempotent for stacked derivational suffixes.** A fixed point (stemming until nothing changes) is, but it merges `implement` with `implemented` and `implementation`, which dilutes a very common query verb: it cost mined task m007 (rank 5 → 7) and would have failed `validate:retrieval --no-regress`, so it is not what ships. Violations over 12,003 real identifiers from the benchmark repos fall from 322 to 152, and over this repository's own 5,103 identifiers from 2.86% to 1.33%. The residue is stacked chains such as `implemented`, `incremental` and `recursive`
- **Known limit:** `ll` is never undoubled, because `fill`, `call` and `install` are real roots, so `cancelled` and `cancel` stay apart
- `benchmarks/retrieval-baseline.json` is not re-recorded: its stored `hard` of 75.6% still does not reproduce, and that is tracked separately

---

## [8.65.2] — 2026-10-04

Patch. About 4% of JavaScript function anchors were wrong: a body that ran on to a later function or the end of the file, or collapsed to one line. The `:start-end` anchor is the line range an agent reads through `sigmap lines`, `get_lines` and `--with-source`, so a wrong one sends it to the wrong code with full confidence. An independent check — V8 compiling each anchored slice, and the bare column-0 closing brace this repository writes — found 75 of 979 anchors wrong on `develop`; it finds none now.

### Fixed
- **Regex literals no longer unbalance the block scan** (#874, PR #886) — `maskCode` blanked comments and string contents but not regular-expression literals, so the braces, parens and quotes inside one (`/\{(\w+)\}/g`, `/['"]/g`) unbalanced every block scan after it, and a `//` inside one (`/\//g`) read as a comment. `scan.js` now has an opt-in `js` mode: a `/` divides after a value (an identifier, number, string, `)` or `]`, or a keyword-shaped word after a `.`) and starts a regex after an operator, an opening bracket or a word like `return`. Escapes and `[...]` classes are honoured, a regex never spans lines, and `</tag>` is never read as one
- **A template literal nested in another's `${ }` no longer ends the outer one early** (#874, PR #886) — the issue did not name this second cause. `` `…${t.map((x) => `\`${x}\``)}…` `` closed at the inner backtick, which broke the scan after it, and it accounted for the last stubborn failure (`src/evidence/pack.js`). `${ }` expressions are now scanned with the same token step as the main loop, so a regex inside one is handled too
- **The call graph had the same gap** (#874, PR #886) — `maskJs` in `call-graph.js` was a byte-for-byte copy of `maskCode`. It now delegates to the shared scanner, with the `js` mode for JS and TS files

### Added
- **`js-anchor-masking.test.js`, 55 guards** (PR #886) — regex content (braces, parens, both quote kinds, a backtick, `//`, `/*`, an escaped slash, a slash inside a class, flags), 14 prefixes after which a `/` starts a regex and 7 operands after which it divides, closing JSX tags, nested templates, a regex inside a `${ }`, the three extractors, the issue's seven examples, and a check that the oracle can fail. It includes the **self-audit**: every anchored column-0 function declaration in `src/` and `packages/` must end on the line V8 says it does — 0 of 984 are wrong, and 33 of the 55 tests fail on the previous release

### Changed
- **Two JS and TS files gain symbols the old scanner had swallowed** (PR #886) — axios `AxiosHeaders` and vue-core `stringifyExpression`. Across 5,618 JS and TS files in this repository and the benchmark corpora, 59 change in their output: 57 only in their anchors, 2 by gaining a symbol. Nothing is lost. The per-repo grounding gate's universe grows by 11 symbols (25,557 of 33,970 grounded; 75.2% as before), and the axios map is 123 tokens larger

### Notes
- **Other languages are untouched.** Without the option the scanner's output is byte-identical to the previous one across 16,898 real files (99 MB) of every language in this repository and the benchmark corpora
- **One measured figure moves, by 0.1 points.** axios's generated map grows from 2,151 to 2,274 tokens (93.3% → 92.9% smaller than the source) because `AxiosHeaders` is now indexed, which takes the average token reduction across the 21 repos from 95.8% to 95.7%. The pooled reduction stays at 98.1%, and no other repository's output changes. It is the cost of a symbol the old scanner had been losing
- **Retrieval does not move.** `validate:retrieval` reads hard 73.3% and mined 60.9% on this branch and on `develop`'s own HEAD in the same working tree, and the 18-repo retrieval benchmark has no per-repo difference
- **Known limit:** a regex straight after a `)` (`if (x) /re/.test(y)`) still reads as division, the standard ambiguity of a one-token lookback. It cannot unbalance a block unless the regex itself holds a lone brace
- **Not in this release:** #875 (stemmer conflation), #877 (the todos extractor matches `'## todos'` in a string — it needs the opposite mask, which keeps comments and hides strings) and #876 (the bundled entrypoint is indexed as source)

---

## [8.65.1] — 2026-10-04

Patch. A fix for data loss. The writers found their generated block with `existing.indexOf('## Auto-generated signatures')` — the first occurrence anywhere in the file — and discarded everything after it. A context file that merely *mentioned* the marker, in prose, in a code block or in a doc about SigMap itself, lost every human line that followed the mention on the next run, silently, and unrecoverably when the file is untracked. This repository's own `CLAUDE.md` was truncated mid-sentence that way.

### Fixed
- **A file that quotes the marker no longer loses the text after the quote** (#873, PR #882) — the new `src/util/managed-section.js` decides what the managed section is: a heading immediately followed by the generator's `<!-- Updated by gen-context.js -->` stamp, never inside a fenced code block, the last one winning. CRLF files are matched, and an unterminated fence is not a fence — otherwise one stray ``` would hide the real marker and a fresh block would be appended on every run. Reproduced on `develop` for both the `claude` and `codex` outputs before the fix
- **The CLI core's own writer had the same bug** (#873, PR #882) — `outputs: ["claude"]` writes `CLAUDE.md` through `writeClaude` in `gen-context.js`, not through the adapter, and the issue named only the four adapters. It now uses the same helper, and its private copy of the marker is gone
- **A human file mentioning "Code signatures" was replaced whole** (#873, PR #882) — copilot, gemini and codex decided a file was a pre-marker generated block with `existing.includes('# Code signatures')`, a substring test with the same failure mode. A file is now replaced whole only when it *is* a generated block from its first line
- **Injected blocks no longer land inside a prose line** (#873, PR #882) — the Bash allowlist block and the skills block were inserted above the first mention of the marker. They go above the real section, at the start of its line
- **Files already damaged by the old bug repair in place** (#873, PR #882) — the old slice left the heading glued to the end of the prose line that had quoted it, inside a code fence the truncation never closed, which the generated block's own fences then mis-paired. That shape is recognised, so the next run replaces the stale body once and the file stays stable instead of gaining a second 60 KB block
- **Readers took human text after a mention for signature sections** (#873, PR #882) — `ranker` and `coverage-score` sliced the file at the first mention of the marker

### Added
- **`src/util/managed-section.js`** (PR #882) — the one place that finds and replaces the managed section: `findManagedSection`, `replaceManagedSection`, `managedSectionLineStart`, `isEntirelyGenerated`. Pure string functions, no dependency, bundled into `gen-context.js`
- **A warning when a human heading shares the marker's title** (PR #882) — a bare `## Auto-generated signatures` line is replaced only when a SigMap-generated block follows it. Otherwise the file is left alone, a new section is appended after it, and `[sigmap] <file>: found "## Auto-generated signatures" at line N but what follows it is not a SigMap-generated block` is printed
- **`managed-section.test.js`, 45 guards** (PR #882) — the helper; every adapter against an inline mention, a fenced mention, a fenced two-line example, a real marker, a bare marker and a same-titled human section, each byte-stable on a second run; the CLI end to end; the repair of a damaged file with no growth; the readers; the skills injector; and a structural check that no writer or reader keeps its own lookup

### Changed
- **A file with generated content below an intro and no marker gets a new section appended** (PR #882) — it used to be replaced whole, taking the intro with it. The stale block stays above the new one. Losing nothing was preferred over de-duplicating a pre-marker format that no current version writes

### Notes
- **Text already lost cannot be restored.** A file the old bug truncated is untracked more often than not; the next `sigmap` run repairs its structure but cannot bring the text back
- **No measured figure changes.** Retrieval is unaffected: the `hard` gate reads 73.3% on this tree before and after the change
- **Not in this release:** #874 (about 4% of JS function anchors are wrong), #875 (stemmer conflation), and `coverage-score` looking for `GEMINI.md` while the gemini adapter writes `.github/gemini-context.md`

---

## [8.65.0] — 2026-10-04

Minor. Two measurement defects in the grounding benchmarks, fixed together because they share one harness and one gate. `benchmark:grounding` compared a universe built from a hard-coded source-directory list against an index built from the generator's own resolved roots, so it printed rows it had not measured (clap read 0/0) and charged the index for symbols it never covers. And grounding accuracy — how often `verify` and `judge` are right about whether a cited file, symbol or import is real — had never been measured on answers whose truth is known. Both now are, offline and deterministically.

### Added
- **Labelled grounding regression corpus** (#673, PR #872) — `benchmarks/tasks/grounding-fixtures/` holds a small checked-in repo for each of go, java, javascript, python, rust and typescript, with a `good.md` (every claim real), a `bad.md` (planted, labelled fakes) and a `labels.json`. They are checked in, not cloned, so CI and third parties run them with no setup
- **`scripts/run-grounding-regression.mjs`** (#673, PR #872) — indexes each fixture with the real generator in a temp copy, runs `verify` and `judge` over both answers, and reports precision and recall per claim kind (file, symbol, import, npm script) plus the judge's pass/fail verdict accuracy. A flagged value that is not a labelled fake counts as a false positive. No LLM, no network; two runs are byte-identical apart from the `generated` stamp
- **`npm run validate:grounding`** (#673, PR #872) — gates the corpus against `benchmarks/grounding-regression-baseline.json`, in CI beside the retrieval gate. A kind with no labelled fake, or a corpus under five languages, fails rather than passing vacuously. `benchmark:grounding-regression` saves the stamped report, and the suite runs as a step of `benchmark:matrix`
- **`grounding_regression` in `benchmarks/latest.json`** (#673, PR #872) — pooled verify and judge precision and recall, judge verdict accuracy, and the fixture and language counts. It sits beside `test_discovery`, outside `metrics`, so the `version.json` mirror is unchanged
- **Per-repo coverage floors** (#704, PR #872) — `benchmarks/grounding-floors.json` records each benchmark repo's minimum, written by `run-hallucination-benchmark.mjs --save-floors` five points under the measured value. `--gate` fails a repo under its own floor, a repo with no floor, or an unmeasured repo; `npm run validate:grounding-coverage` runs it
- **`grounding-regression.test.js`, 18 guards, and 7 new guards in `hallucination-benchmark.test.js`** (PR #872) — the scoring arithmetic, corpus integrity (every planted fake is in `bad.md`, none in `good.md`, none exists on disk), determinism, the committed baseline passing, and the gate failing on a recall drop, a precision drop, an unmeasured kind, a shrunken corpus and a verdict-accuracy drop; and for the harness, the in-scope universe, the unmeasured status, and the floor policy
- **Docs: Grounding accuracy (labelled fixtures)** (PR #872) — section 6 of `docs-vp/guide/benchmark.md`

### Fixed
- **`benchmark:grounding` measured two populations as one ratio** (#704, PR #872) — the universe is now the generator's own scope: `loadConfig` plus the shared per-repo override, less the test, mock and generated files its drop order removes first. An empty universe is `unmeasured` with `coverage: null`, is left out of the aggregate, and fails the run with or without `--gate`. The Kotlin and Go collapse in the issue was this mismatch, not an extractor defect: okhttp 0.1% → 89.9%, kotlinx-coroutines 4.5% → 100%, cobra 14.8% → 90.5%, gin 27.8% → 93.4%, echo 39.0% → 95.6%, and clap's 0/0 → 36.1%

### Changed
- **`measureGrounding` returns `status` and `files`, and `coverage` is `null` when nothing was measured** (PR #872) — it was `0`. The saved `hallucination.json` is stamped like every other report
- **The aggregate availability is 75.2%, over measured repos only** (PR #872) — the lowest repos are now visible and pinned by floors: zod 32.0%, clap 36.1%, libuv 50.1%, fmt 57.8%. No published page quoted the old figure

### Notes
- **The corpus records what the detectors get wrong today, deliberately.** The judge fails a good Python or Go answer that cites a real bare import of a repo module, because it can only clear a bare import when a `package.json` exists: judge import precision is 60% (4 false positives) and 10 of 12 verdicts are right. `verify` skips non-JS bare imports by design, so its import recall is 66.7%. The judge also clears a fake name that is a substring of a real one, and a real basename under the wrong directory. The floors hold these numbers, so a fix raises them and a regression lowers them
- **`validate:grounding-coverage` is not in CI.** It needs the cloned benchmark repos, so it runs locally and at release time like `benchmark:honest`
- **Not in this release:** a fix for the judge's bare-import false positives (related to #672)

---

## [8.64.0] — 2026-10-04

Minor. A provider's prompt cache matches on an exact prefix, so the first byte that differs ends the hit and everything after it is billed as new input. SigMap put a block that changes on every commit — headed by an age that changed on every run — ahead of the whole signature body, so the body could never be a cache hit. Every written context file is now a stable body, then a marker, then the volatile tail; `--format cache` writes the two as separate blocks; and `--report` says whether the stable prefix is long enough for each model to cache it at all.

### Added
- **`cacheLayout: "stable-prefix"` (default) | `"legacy"`** (#683, PR #868) — the stable body comes first, then an invisible `<!-- sigmap:volatile -->` marker, then `## recent changes`, `--diff` output, model-routing hints and the wall-clock stamp. A new commit changes only what follows the marker. `"legacy"` restores the previous order. An unrecognised value warns and falls back to the default
- **`cacheTtl: "5m" | "1h"`** (#683, PR #868) — the TTL on the cached block `--format cache` writes. Exactly those two values; anything else warns and falls back to `"5m"`. `ttl` is emitted only for `"1h"`, since 5m is the API default
- **Per-model cache fit-check** (#683, PR #868) — `--report`, `--report --json` (under `cacheFit`) and `--format cache` compare the stable prefix against each model's `cacheMin` from the model profile. A prefix within ±15% of a minimum is reported as `borderline — verify with a provider token counter` and never given a verdict, because SigMap counts characters and the provider counts tokens. A model with no verified `cacheMin` is left out, and the `legacy` layout reports none (it has no stable prefix to measure)
- **`src/format/cache-layout.js`** (PR #868) — the one place that owns the marker, the two config enums, the stable/volatile split, the Anthropic system blocks and the fit-check. It holds no model literal; every minimum is read from the profile
- **`cache-layout.test.js`, 46 guards** (PR #868) — the order in all seven written outputs, no timestamp ahead of the signature body, no relative age, byte-identical reruns apart from stamp lines, a new commit leaving the stable prefix untouched, the legacy opt-out, the TTL enum, the borderline band at both edges, and `--report --json`
- **Docs: Prompt-cache layout, cache economics and fit check** (PR #868) — in `docs-vp/guide/config.md`. Verified against the vendor pages on 2026-10-04: a 5m write costs 1.25× the input price and a 1h write 2×; a read costs about 0.1× (0.05× on Opus 5.5); break-even is the 2nd request at 5m and the 3rd at 1h, and a 1h write across two requests costs 2.1× against 2× uncached. OpenAI and Gemini cache automatically on an exact-prefix match

### Changed
- **`## changes (last N commits — 5 minutes ago)` is now `## recent changes (<branch>@<commit>)`** (#683, PR #868) — in both layouts. The relative age was false the moment the file was written and differed on every regeneration, so it was a bug and not a layout choice. No written context file carries a relative age
- **Adapters stamp their wall-clock time at the end** (#683, PR #868) — claude, copilot, cursor, windsurf, openai, gemini and llm-full each put an absolute timestamp at the top of the file, which busts a prefix cache just as the relative age did. It now trails the content; `"legacy"` keeps it in the header. The `--output` copy follows the same rule
- **`--format cache` writes a `system` array, not one object** (#683, PR #868) — a cached block carrying `cache_control`, then the volatile tail without it. An empty tail is omitted, since the API rejects an empty text block. `formatCache(content, { ttl })` and `formatCachePayload(content, model, { ttl })` take the TTL
- **`docs-vp/guide/repomix.md` and `roadmap.md` no longer claim "−60% API cost"** (PR #868) — the figure was never measured, and the repomix table said a cache write costs "full cost" when it costs 1.25× or 2×. Whether caching saves money depends on how many requests reuse the block inside its TTL

### Notes
- **Breaking for one kind of consumer.** Anything that parses `.github/copilot-instructions.cache.json` as a single `{ type, text, cache_control }` object now receives an array. It is the one change here that is not additive
- **The byte layout of every committed `CLAUDE.md` / `AGENTS.md` changes on the next run.** The recent-changes block and the `Updated:` stamp move to the end, so the first regeneration after upgrading produces a large one-off diff
- **The fit-check is Anthropic-only today.** The profile carries a verified `cacheMin` only for the Claude models; OpenAI and Gemini rows are `null`, so they get no verdict. Gemini's page lists minimums, but they were not entered into the profile in this release
- **The fit-check is printed beside the cache payload, not inside it.** An extra field in an Anthropic `system` block is rejected by the API, so the payload stays a pure copy-paste
- **Not in this release:** #689 (roster-resolved hints in `ask`, and the measured-basis path)

---

## [8.63.0] — 2026-10-04

Minor. SigMap held two model tables that had never met. `--suggest-tool` recommended `claude-sonnet-4-6` and `gpt-5-2`; `gain --model` rejected both. Neither table carried a date and neither could be corrected from config. There is now one dated table behind both, every output that prints a model or a price prints the date, and a `models` config block overrides any figure.

### Added
- **`src/config/models.js` — the one model table** (#688, #778, #865, PR #866) — model id → vendor, tier, input price, context window and cache minimum, under a single `asOf` date (2026-10-04). Each figure was read from the vendor's own pricing or models page on that date; a figure a page did not state is `null`, not a guess
- **`models` config namespace** (#688, PR #866) — `asOf`, `roster`, `prices`, `windows`, `cacheMin`, `charsPerToken`, `tiers`. A config value wins over the shipped one per model and per field, and a value of the wrong type is ignored rather than trusted
- **`models.roster`** (#688, PR #866) — declare the models you actually have and `--suggest-tool` and the routing section name only those. A tier the roster has no model for says so instead of suggesting one you cannot use
- **The profile date on every consuming output** (#688, #778, PR #866) — `--suggest-tool`, the routing section (generate and MCP `get_routing`), `gain`, `gain --models`, `--cost` and `ask` print `as of <date>` and whether it is the shipped profile's or your config's
- **`sigmap doctor`: a ninth check, `Model profile`** (#688, PR #866) — warns once the profile in force is more than 90 days old, or when the roster names a model with no price on record. There is no live price fetch, opt-in or otherwise, so the date is the only freshness signal
- **`--suggest-tool --json`: `modelIds`, `asOf`, `asOfSource`, `roster`, `basis`** (PR #866) — `tier`, `label`, `models` and `costHint` are unchanged in shape. `--cost --json` and `ask --json` gain `priceAsOf` and `tokenBasis`
- **`model-profile.test.js`, 23 guards** (PR #866) — including one that reads the source of `pricing.js` and `hints.js` and fails on a model name or a dollar figure

### Changed
- **`pricing.js` and `hints.js` derive from the profile** (#778, PR #866) — neither holds a model or price literal, so a name the advice prints is always one `gain --model` accepts
- **Family keys are aliases for the current model** (PR #866) — `claude-sonnet`, `claude-opus` and `claude-haiku` are still accepted and now report the model they stand for (`claude-sonnet-5-5`, …)
- **Dollar figures moved, because the old rates were wrong** (PR #866) — the `gain` default resolves to Sonnet 5.5 at **$2/MTok** (was $3), so "Est. money saved" reads a third lower for anyone on the default. `claude-opus` is $4 (was $5) and `minimax-m3` is $0.30 (was $0.60). Token counts and reduction percentages are not affected
- **`gemini-1.5-pro` and `gemini-1.5-flash` are no longer priced** (PR #866) — the vendor publishes no rate for them. They fall back to the default with the existing unknown-model notice; add your own under `models.prices` to keep using one
- **Within a vendor, a higher tier never costs less than a lower one** (#778, PR #866) — test-pinned. The old table put `gemini-2-5-pro` in *powerful* above `gemini-3-1-pro` in *balanced*
- **A roster can lower the auto budget cap** (#688, PR #866) — with `modelContextLimit` unset, the cap uses the smallest known roster window when that is below the default. It never raises the cap, and an explicit `modelContextLimit` always wins
- **Token counts priced against a model say how they were obtained** (#688, PR #866) — `est. (chars/4)` unless `models.charsPerToken` gives that model a factor, which is then applied and named
- **`docs-vp/guide/cli.md`: the `--cost` section showed output the command never produced** — a five-model table and a "supported models" list naming `claude-3-haiku` and `gpt-4`. Rewritten from real output

### Notes
- **The quality benchmark still has a price table of its own.** `scripts/run-quality-benchmark.mjs` prices "Claude Sonnet" at $3.00 from a literal last verified in 2026-07, and that is where the published "$12,000+/month Sonnet" comes from. The profile says $2.00 for the current Sonnet. The benchmark was not re-priced in this release — the row is unchanged and now carries a note on the quality page saying which rate it uses. Nothing tracks unifying it yet
- **The doctor warning is a clock.** On 2027-01-03 every install of this release starts warning until `models.asOf` is set or SigMap is upgraded. That is the behaviour #688 asks for; it also means the shipped date has to be re-verified in a release before then, and nothing enforces that
- **What was verified, and how.** Anthropic's pricing and prompt-caching pages and MiniMax's pay-as-you-go page were read directly. The OpenAI and Gemini figures were read through a page summariser on the same day, so those rows are the ones worth a second look. Context windows are unset for the Gemini, MiniMax and `gpt-4o` entries and cache minimums for every non-Claude model, because the pages did not state them. Two prices carry a condition recorded in the source: `gemini-3.8-flash` is the vendor's rate through 2026-12-31, and `minimax-m3` is the rate for requests up to 512K input tokens
- **Not in this release:** #689 (roster-resolved hints in `ask`, and the measured-basis path) and #683 (the cache-stable context layout and its fit-check, which will read `cacheMin` from this table)
- **No published metric moved.** A fresh `benchmark:all` reproduces 95.8% / 78.6% / 43.4%, 88.0% vs 40.0% and test-discovery F1 98.0% exactly, and all five source reports are stamped `8.63.0 / 2026-10-04`. The benchmark id advances to `sigmap-v8.63-main`
- **`hard` hit@5 moved for the first time since v8.56.0: 73.3% → 74.4%.** `ranker.js` is not modified. A per-task diff against a pristine v8.62.2 worktree accounts for it: h027 moved from rank 6 to rank 5, with its query, expected file and first three results unchanged. That is the indexed file set shifting term weights, not better ranking. `hard` MRR reads 0.577 against a 0.578 control because h025 and h087 each lost a rank
- **Three tasks now rank the new module above the expected file** — h025 (`hard`), m015 and m016 (`mined`, MRR 0.411 → 0.401 at an unchanged 60.9%). For the two mined tasks the corpus is behind the code: those commits edited model names in `hints.js`, and this release moved the names into `models.js`. The labels were not changed. `easy` MRR 0.825 → 0.817 on one task (t011); `jvm` 29.5% / 0.195 did not move
- Full suite **207 integration + 28 unit, 0 failed** · `check:metrics`, `validate:llms`, `check:doc-counts` green · docs build green · bundle reproducible from `src/` (181 modules) · supply-chain gate green (no shell spawns, no install scripts, `main` exports the API, no fingerprinting) · tarball 1019KB / 204 files

---

## [8.62.2] — 2026-10-04

Patch. `sigmap --analyze` and `sigmap plan` each stated things about a repo that the code behind them could not support. `--analyze` reported 5 of this repo's 182 source files as tested. `plan` left the file a task names off its "Likely to change" list while listing a CI fixture. Both now rest on evidence the output names.

### Fixed
- **`--analyze` marked almost nothing as tested** (#769, #862, PR #863) — the check walked `test/` one level deep and matched a basename as a substring, so a test in `test/integration/` was invisible and `fix` matched the directory `fixtures`. A file is now covered when a test file targets its stem or loads it. On this repo: 5 → 137 of 182 files
- **`plan` "Likely to change" was the wrong band** (#774, #862, PR #863) — it was the ranker's *medium* confidence band, which by construction leaves out the high-confidence files (the ones the task names) and admits anything scoring a third of the top match. It is now the `high` band, implementation files only: tests, fixtures, CI and docs stay off unless the task asks for them
- **`plan` and `--analyze` could disagree about the same file** (#862, PR #863) — `plan` asked whether a function name appeared as a token in any test, a third heuristic that could not say which test it meant. Both commands now read one index, and `plan` prints the covering test files beside each covered file
- **A same-named test was credited to every file of that stem** (PR #863) — `extractors/patterns.test.js` counted as a test of `security/patterns.js`. A same-named test now belongs to the file it loads

### Added
- **`src/analysis/test-coverage.js`** (#862, PR #863) — the shared coverage index. Two kinds of evidence: the naming rule `findRelatedTests` already used, and a load — a `require` / `import` that resolves to the file, or its path built with `path.join` / `path.resolve`. A path a test only mentions is not a load, and fixture directories hold no tests
- **`relatedTestsIndex`** in `src/evidence/pack.js` (PR #863) — `findRelatedTests` indexed once for many lookups, pinned equal to it by a test
- **Score and reason on every "Likely to change" entry** (#774, PR #863) — the score relative to the top match and the task words the file's path and signatures carry (`"pattern" in path and signatures`), so a weak match can be discounted rather than trusted
- **`plan --json`: `likelyToChangeEvidence` and `relatedTests`** (PR #863) — `likelyToChange` stays a string array, so existing consumers are unaffected
- **`plan-analyze-evidence.test.js`, 22 guards** (PR #863) — on fixture repos and on this repo

### Changed
- **`docs-vp/guide/cli.md`: the `plan` section described output the CLI never produced** — a "medium confidence" list in a layout the command does not print, and an `affectedTests` count that was never a key. Rewritten from real output, with the `--json` keys as a table

### Notes
- **The fix #769 proposed could not have worked.** `findRelatedTests` matches file-name stems, and none of the four files that issue lists shares a stem with its test (`judge-engine.js` ← `judge.test.js`, `orchestrate.js` ← `create.test.js`). The knowledge map's `tests` edges are built from the same helper and have the same gap; they are not changed here
- **"Untested" still means no test file names or loads the file.** A module exercised only through the CLI is not detected — 45 files on this repo, mostly extractors loaded by name. The label was not changed
- **Not changed: the `Intent : search` label for "add a new…" tasks** (the secondary note in #774). The intent list is part of the public Evidence Pack schema, so adding an intent is its own change, and nothing tracks it yet
- **No published metric moved.** A fresh `benchmark:all` reproduces 95.8% / 78.6% / 43.4%, 88.0% vs 40.0% and test-discovery F1 98.0% exactly, and all five source reports are stamped `8.62.2 / 2026-10-04`. `findRelatedTests` itself is untouched, which is why the test-discovery figure did not move
- **Ranking is untouched** — `ranker.js` is not modified — and every gated corpus holds its hit@5: `hard` 73.3%, `mined` 60.9%, `jvm` 29.5%, `easy` 90.0%. `hard` MRR reads 0.578 against 0.584 on a pristine v8.62.1 worktree, and a per-task diff accounts for all of it: one task (h034) moved from rank 1 to rank 2
- **The new module was caught polluting the benchmark before it merged.** A module's leading comment is indexed as prose, and the first header — a paragraph of history — put `test-coverage.js` in the top three for three unrelated `hard` tasks. Cut to a purpose statement, it stopped
- Full suite **206 integration + 28 unit, 0 failed** · `check:metrics`, `validate:llms`, `check:doc-counts` green · bundle reproducible from `src/` (180 modules) · supply-chain gate green (no shell spawns, no install scripts, `main` exports the API, no fingerprinting) · tarball 1003KB / 203 files

---

## [8.62.1] — 2026-10-04

Patch. SigMap crashed with `RangeError: Maximum call stack size exceeded` on any tree past roughly 125,000 files — a git root at the home directory was enough. The report named one frame. The same defect sat in four more places, and fixing only the reported one moved the crash from generation to `sigmap ask`.

### Fixed
- **Generation crashed on a tree past ~125,000 files** (#855, PR #860) — reported by @sidhunt — `buildFileList` appended each walk result with `files.push(...found)`. Spread passes every element as a separate call argument and V8 stops at roughly 125,000, so a large enough source dir was a `RangeError` before a single file had been read. It is now a loop
- **`ask`, `--query` and `plan` crashed on the same tree** (PR #860) — the ranker computed its confidence range with `Math.max(...scores)` / `Math.min(...scores)`, one argument per indexed file. Nothing in the report pointed here: it was found by running `ask` on a real 130,000-file tree after the first fix, where the reported frame was gone and the next command died instead
- **The dependency-graph walk had the same shape** (PR #860) — `src/graph/builder.js` returned a list per directory and spread it into its parent. It now collects into one shared array, the shape `call-graph.js` already used
- **`--analyze` crashed in its table formatter** (PR #860) — `Math.max(4, ...lengths)` took one length per file to size a column
- **Centrality normalisation had the same limit** (PR #860) — `Math.max(...ranks)` took one rank per graph node

### Added
- **`large-tree-spread.test.js`, 6 guards** (PR #860) — five fail on v8.62.0 and all six pass now. It creates no large tree on disk: the CLI case fakes one 150,000-entry directory through a `readdirSync` preload and the others build their inputs in memory, so the file runs in about 8 seconds — creating that many real files takes longer than that on macOS before the test has started

### Notes
- **No published metric moved.** A fresh `benchmark:all` reproduces 95.8% / 78.6% / 43.4%, 88.0% vs 40.0% and test-discovery F1 98.0% exactly, and all five source reports are now stamped `8.62.1 / 2026-10-04`. `benchmark_date` advanced to 2026-10-04, which moved 12 snapshot-date labels across six `docs-vp` pages by hand — no guard checks those
- **Ranking is unchanged, and that was measured rather than assumed.** The retrieval gate scores identically with the original and the rewritten ranker over the same index. On the release tree the gated corpora read `hard` 73.3% / 0.584, `mined` 60.9% / 0.411, `jvm` 29.5% / 0.195 and `easy` 90.0% / 0.825. `hard` MRR is 0.006 above v8.62.0 (0.578); with the ranker ruled out, that is the indexed file set — one new test file and edits in four modules
- **Verified on a real tree.** Generation completes on 130,000 files with real signatures in about 16 seconds, and 24 other commands run there without a stack overflow
- **Not fixed.** `sigmap evidence` did not finish within nine minutes on that tree — slowness, not a crash. `call-graph.js` still spreads same-directory siblings, which is bounded by one directory's size. The two side notes in #855 (generated files written into the repo; the coverage grade next to the headline reduction) are separate from the crash
- Full suite **205 integration + 28 unit, 0 failed** · `check:metrics`, `validate:llms`, `check:doc-counts` green · bundle reproducible from `src/` (179 modules) · supply-chain gate green (no shell spawns, no install scripts, `main` exports the API, no fingerprinting) · tarball 996KB / 202 files

---
## [8.62.0] — 2026-10-03

Minor. Two languages move to Tier 2 — Objective-C and PowerShell — both contributed by @sujalmallick. The Objective-C extractor passed its fixture and its 15 tests, and was then run over 839 real `.m` / `.mm` files before release. About 11% of what it emitted there was not a declaration, so this release ships the extractor together with the review that corpus forced.

### Added
- **Objective-C Tier 2 extractor** (#841, PR #852 integrated as PR #857) — thanks @sujalmallick — dedicated anchored extraction for Objective-C (`.m`, `.mm`) and Objective-C headers (`.h`):
  - **Language constructs:** `@interface`, `@implementation`, `@protocol`, categories (`@interface Class (Category)`), `@property` declarations with attributes (`nonatomic, copy`), and instance/class methods (`-`/`+`) with multi-part selectors and balanced block argument types (`void (^)(NSError *)`). Top-level C functions and `typedef NS_ENUM`/`NS_OPTIONS` definitions are preserved with `:start-end` line anchors.
  - **Header delegation (`.h`):** `.h` remains mapped to `cpp` for reachability, but `src/extractors/cpp.js` sniffs `@interface`, `@implementation`, `@protocol`, and `#import` to delegate to `objc.extract`.
  - **MATLAB/Octave compatibility:** `.m` files with no Objective-C markers deterministically fall back to `src/extractors/generic.js`.
  - **Declaration-surface scanning:** members and C functions are read only at brace depth 0, so a body statement (`return CGRectMake(...)`, `x = a - b;`) never surfaces as a signature. Depth follows `#if` / `#else` branches and resyncs at each container and method head; forward declarations (`@protocol FooDelegate;`) open no container; method bodies anchor to their real closing brace at any length.
  - **Deterministic limits & anchors:** Container `@end` anchoring, member-level balanced masking via `scan.js`, 120 members per container cap, and 200 signatures per file cap with visible disclosure markers.
  - **Test file classification:** `src/util/file-class.js` recognizes PascalCase Objective-C test files (`FooTests.m`, `BarTestCase.mm`).
  - **Secondary registries & standalone bundle:** registered across `packages/core`, discovery, verify, config loaders, and synced into standalone `gen-context.js`.
- **PowerShell extractor (Tier 2)** (#840, PR #850) — thanks @sujalmallick — extracts `function`, `filter`, and `workflow` declarations with clean parameter names from inline or `param(...)` blocks, `[CmdletBinding()]` and `[OutputType]` attributes, doc-comment hints from `.SYNOPSIS`, PS5 classes, constructors, methods (with `hidden` filtering), enums, `Export-ModuleMember`, and `.psd1` manifest metadata. Test-file classification added for `*.Tests.ps1` (Pester). The code is in the v8.61.3 package; that release's entry never recorded it, so it is recorded here

### Fixed
Found by running the new extractor over real Objective-C (a React Native dependency tree) rather than the fixture; none of these reached a release.
- **A forward declaration was read as a container** (PR #857) — `@protocol FooDelegate;` opens no block, so it ran to the *next* container's `@end` and re-emitted that container's members under the wrong name. Forward protocol declarations sit above most real `@interface` blocks
- **A statement in a method body was emitted as a C function** (PR #857) — `return CGRectMake(0, 0, w, h);` has the same `type name(...);` shape as a prototype. 335 of these in the corpus
- **Any `-` or `+` inside `@implementation` could start a "method"** (PR #857) — `kNone = -1` became `- 1`, and `a - b` became `- b`. 805 of these in the corpus
- **A method body past 4KB lost its end anchor** (PR #857) — the balanced reader's default window is a parameter-list ceiling. The method anchored to one line, and its body was then scanned for members, so a single long method could fill the 120-member cap with noise and crowd out the real ones
- **`#if` / `#else` branches that each open a brace hid every later method** (PR #857) — found while verifying the fix above: depth tracking that ignores the preprocessor counts both branches' braces against one `}`. Each branch now restarts from the depth at the `#if`, and depth resyncs at every container keyword and column-0 method head, so a residual imbalance costs one end anchor rather than the rest of the container
- **A C++ header that only mentions `@interface` in a comment lost its class members** (PR #857) — the `.h` sniff in `cpp.js` ran on raw text, delegated to the ObjC extractor, which found no markers once comments were stripped and fell through to the generic one. The sniff now runs on comment-stripped text
- **A header delegated to the ObjC extractor dropped its plain `struct` / `class`** (PR #857) — C++ type extraction was gated to `.mm`; it now covers delegated headers too
- **`@interface Box<ObjectType> : NSObject` lost its superclass** (PR #857) — a lightweight-generics parameter list sat where the pattern expected the category or superclass

### Changed
- **Published counts: 38 languages, 52 extractor modules** (was 37 / 51) — 15 surfaces across README, `docs-vp`, `llms*.txt` and KNOWN_LIMITATIONS followed, all through the drift guards rather than by hand. Tier 2 is now 13 languages; doc hints stay at 7 (PowerShell adds them, Objective-C does not)
- **`.m` is now a recognised source extension** — in discovery, coverage, `tune`, closest-match suggestions and `verify` path parsing. A `.m` file with no Objective-C markers is treated as MATLAB/Octave and goes to the generic extractor

### Notes
- **No published metric moved.** A fresh `benchmark:all` on the release tree reproduces 95.8% / 78.6% / 43.4%, 88.0% vs 40.0%, and test-discovery F1 98.0% exactly; the report diffs are version stamps, timestamps and durations only. All five sources now read `8.62.0`, and `benchmark_id` moves to `sigmap-v8.62-main` — the first minor-line change since the provenance guard (#854) landed, so this is the first release where the 8.61-stamped reports would have been a hard failure had the run been skipped
- **Self-repo retrieval MRR moved, hit@5 did not — and the cause is v8.61.3, not this release.** `hard` 73.3% / 0.584 → 0.578, `mined` 60.9% / 0.389 → 0.411, `easy` 90.0% / 0.792 → 0.825; `jvm` (external repos) unchanged at 29.5% / 0.195. Two control trees isolate it: the tree v8.61.3 was *measured* on reproduces the old figures, and the tree it was *tagged* on already reads the new ones. The PowerShell merge landed between the benchmark run and the tag. Adding the Objective-C module moved nothing
- **12 regression tests** added to `objc-language.test.js` (15 → 27); 10 of them fail against the extractor as contributed. The `expected/objc.txt` fixture output is byte-identical before and after the fix
- The corpus check drops two kinds of output that were never right: 53 `RCT_NOT_IMPLEMENTED(- (instancetype)init)` macro arguments, which had been anchored to the method following them, and C++ member functions defined inline in a `.mm` class body, which had been listed as top-level functions (the class itself is still listed)
- Full suite **204 integration + 28 fixture, 0 failed** · `check:metrics`, `validate:llms`, `validate:retrieval` green · docs build clean · bundle reproducible from `src/` (179 modules)

---

## [8.61.3] — 2026-10-03

Patch. A published snapshot now carries, per source report, the release it was measured on — because the release that shipped yesterday published a figure measured by a run nobody made during it, and four gates passed without objecting.

### Fixed
- **A published metric could be carried from an earlier release and read as fresh** (#707, #854, PR #856) — v8.61.2 shipped `test_discovery: { f1: 0.98, hit_at_1: 0.974 }` stamped `sigmap-v8.61-main`, measured on 2026-10-01 from a run that was never invoked during that release; the 98.0% F1 went onto the roadmap Stats line as current. `check:metrics` passed **four times** across that release without objecting, because it verifies `latest.json` against the *saved* reports and never that a saved report belongs to the release being stamped. #707's original instance was worse: a v8.49 snapshot carrying a test-discovery number measured at **v8.8.0**, 41 minor versions earlier. Three structural causes, all live until now — no single target regenerated the five sources (`benchmark:matrix` produces four; `benchmark:honest` and `benchmark:test-discovery` are separate `--save` scripts no flow invoked, so running four of five looked identical to running all five), four of five reports carried no version at all so a version guard could not even be written, and `latest.json` misdeclared its own sources
- **`latest.json` declared four sources while the generator read five** (#707, PR #856) — the one field whose job was provenance had the wrong provenance. `sources` is now derived from what the run actually read, so the declaration cannot drift from the reads again
- **"95.8% token reduction" read as a per-call cost saving it does not support** (#811, PR #856) — it measures the generated map against *every source file in the repository*, which is a map-size measurement; an agent's context footprint is not the whole repo. Reworded in `sync-metrics.mjs` rather than in prose, because a prose-only fix is reverted by the next `sync-metrics` run
- **`stamp()` kept a rewritten report's old date** (PR #856) — it set `generated` only when absent, so regenerating a report preserved the previous run's timestamp: exactly the confusion the module exists to remove. `generated` is now always overwritten
- **A missing `latest.json` crashed instead of reporting "stale"** (PR #856) — computing the snapshot once (to stop a duplicated warning) dropped the `try/catch` the original `latestInSync` had, turning an absent file into an `ENOENT` trace

### Added
- **`scripts/lib/report-stamp.mjs` — the one provenance shape** (#854, PR #856) — every `--save` path stamps through `stamp()`, which records the version and always overwrites `generated`. Seven benchmark scripts now route through it instead of each writing its own metadata
- **The snapshot refuses to mix release lines** (#854, PR #856) — `gen-benchmark-latest.mjs` hard-fails when a source report was produced on a different **minor** line, naming the report and the version that produced it. Scoped to the minor deliberately: `benchmark_id` is `sigmap-v8.61-main`, so a report measured at 8.61.0 is legitimately part of the v8.61 snapshot and a patch must not be forced to re-run every suite. Within-line differences are not failures, so they are made **visible** instead — each source publishes the version and date it was measured on
- **`classifySources` separates two failure modes that are not the same** (#854, PR #856) — `drifted` says which release produced it and it is the wrong one (hard failure; this is #707), while `unstamped` predates stamping so provenance is genuinely unknown (published as `version: null` and warned about). Hard-failing on the second made `check:metrics` fail against the committed reports, breaking CI and `prepublishOnly`, and the only escapes were a flag day requiring every suite to re-run first or hand-writing versions into legacy reports — fabricating the exact fact being recorded. The snapshot says "unknown" out loud, and the state clears itself the first time each suite runs
- **`npm run benchmark:all`** (#854, PR #856) — one target for all five sources, so "I ran the benchmarks" cannot mean four of them
- **`metric-provenance.test.js`, 10 guards** (#854, PR #856) — three mutations each fail exactly one: disabling the drift guard, reinstating the hand-written `source` string, and reverting the cost-claim wording. The drift test is hermetic — it copies the reports into a temp root, ages one to 8.8.0, and asserts the generator exits non-zero naming it

### Changed
- **`benchmarks/latest.json` publishes a `sources` block** — five entries, each with the version and date its report was measured on. All five currently read `8.61.2 / 2026-10-03`, so the unknown-provenance warning is silent

### Notes
- **No published metric moved.** The fresh `benchmark:all` run reproduces 95.8% / 78.6% / 43.4% and 88.0% vs 40.0% exactly. `benchmark_date` advanced to 2026-10-03, which moved 12 snapshot-date labels across six `docs-vp` pages — **no guard checks those**, and they were corrected by hand. Roadmap release dates are deliberately untouched
- The drift guard is retrospective only in what it can prove: it validates the reports present now. The `hard` corpus figure recorded for v8.61.1 still does not reproduce on a pristine tree, and this release does not fix that — it makes the next such divergence attributable instead of invisible
- Full suite **202 integration + 26 unit, 0 failed** · `check:metrics`, `validate:llms`, `check:doc-counts` green · bundle reproducible from `src/` (177 modules) · supply-chain gate green (no shell spawns, no install scripts, `main` exports the API, no fingerprinting) · tarball unchanged at 967KB / 200 files — `scripts/` is not in `files[]`, so the new helper ships nothing

---

## [8.61.2] — 2026-10-02

Patch. One defect class, found at four surfaces: a canonical fact kept in a hand-maintained second copy, with nothing failing when the copies diverged. Plus the ranker bug that the first half of the work exposed by adding a single file.

### Fixed
- **A CI gate that passed on 241% coverage** (#818, PR #849) — `--ci` computed `index.size / fileList.length`, which is not a ratio: the persisted index deliberately holds more than the current config scopes (declared entrypoints, test roots, CI definitions, files a `srcDirs` change dropped), so the quotient runs past 100% and the threshold stops meaning anything. A gate set to `--min-coverage 200` would have passed. `validate` had the identical formula and reported 218%; #770 fixed it **there**, and the comment it left behind explaining why the old form "stopped meaning anything" sat three screens above a surface still using it. Both now call one function and report the same labelled figure
- **`validate` disagreed with every other surface on an empty repo** (#818, PR #849) — its own `Math.round((covered / total) * 100) : 0` agreed with the shared primitive on every populated repo and read **0%** where the other three read **100%**, one repo making two contradictory statements about whether anything was left uncovered. Nothing in scope means nothing left uncovered; `coveragePct` now states that convention in exactly one place
- **`--help` drifted from the dispatcher it claimed to render from** (#817, PR #849) — it was a 113-line template literal maintained by hand beside the `KNOWN_COMMANDS` set the guard dispatches on, and the comment above that set already asserted "`sigmap --help` renders from the same vocabulary". Writing the table out of the literal found four live drifts: the `gain --since 7d` description sat one column off (visible in `llms.txt` too), `ask --squeeze-threshold` printed a literal `%%` from a `printf` escape a template literal never needed, `Adapters (v3.0+)` omitted `willow` and was a release behind `packages/adapters/`, and `--ci` was dispatchable and documented in `cli.md` but absent from `--help` entirely
- **The import-graph boost counted popularity as relevance** (#851, PR #849) — `GRAPH_BOOST_AMOUNTS.hop1` (0.40) is added once per importing seed, so a shared utility with 23 scoring importers collected 23 × 0.40 = **9.2** and ranked 3rd for a query it shares no token with — `bm25 0`, every match signal `0`, above every genuine match but the top two. What normally hid it is `_computeHubs`, which suppresses any file with `>= ceil(fileCount * 0.2)` importers: that utility has **exactly 36**, so it was suppressed at 180 graph nodes and not at 181. The suppression of a 9.2-point phantom rested on a `Math.ceil` step that any single added file can cross, which is how the first half of this release failed `validate:retrieval` while touching no ranker code

### Added
- **`src/cli/command-table.js` — the only CLI vocabulary** (#817, PR #849) — 115 ordered usage rows. `--help` renders from it, `KNOWN_COMMANDS` and `FLAG_GATED_COMMANDS` derive from it, and the adapter line reads `listAdapters()` rather than a literal that can fall behind the directory. Adding a command means adding a row; there is nowhere else to add it
- **`coveragePct` and `indexedCoverage`** (#818, PR #849) — the only definitions of the file-coverage ratio. `indexedCoverage` is an intersection over the in-scope list, so it cannot exceed 100% by construction, which is what the quotient it replaced could not promise
- **`--ci` in `--help`, and its population named in both verdict lines** (#818, PR #849) — `indexed 98% (185/189 files) ≥ 80%` on this repo at this commit, the rule #762 set for every other surface
- **Structural drift guards, 25 assertions over two files** (#817 / #818, PR #849) — `command-table.test.js` requires the table and the dispatch chain to agree in **both** directions, every flag advertised under a command to be read by that command (#775's class), `--help` to equal the renderer, and `llms.txt` to keep the line shape `generate-llms.mjs` filters on. `shared-definitions.test.js` allows the coverage ratio and the reduction average exactly one definition each, requires all five coverage surfaces to label their population, and requires same-population pairs to produce the same number. Structural rather than numeric on purpose: a numeric check passes whenever today's two copies happen to agree
- **`graph-boost-relevance.test.js`** (#851, PR #849) — pins that a non-matching file takes one hop-1 bonus and may not accumulate, that a zero-score direct neighbour still receives that one bonus, and that a matching file keeps its full accumulation

### Changed
- **`validate` on a repo with an empty in-scope set reports 100%, not 0%** (#818, PR #849) — and no longer warns that 0% is below the recommended 70%. This is a user-visible change in one edge case, and it aligns `validate` with the convention the other three surfaces already used
- **Hop-1 graph boost: one free bonus, accumulation gated on a real match** (#851, PR #849) — measured on this tree with the condition toggled, it recovers `mined` hit@5 **56.5% → 60.9%** (MRR 0.380 → 0.389) and lifts `jvm` MRR 0.192 → 0.195, with `easy` unchanged and `hard` MRR moving −0.002 (0.586 → 0.584). Net against the v8.61.1 baseline every gated corpus is **unchanged**: the 4.4pp was lost by adding the module, which exposed the bug, and is given back by the fix rather than won on top of it

### Notes
- v8.61.1 judged #817's generation half "a 136-line rewrite of a literal that is currently correct, with regression risk and no defect to fix". The literal was **not** currently correct — four drifts above — so the assessment is withdrawn
- Two fixes for #851 were measured and rejected, and both are recorded in the test file so they are not re-attempted. Refusing to boost non-matches outright deletes a **designed** behaviour: lifting a zero-score direct neighbour is how a file that implements what a matching file calls gets found, and `ranker-order-invariance.test.js` pins it (#596) — that variant fails two tests there plus the A12 uppercase-path case. Capping everyone at one bonus flattens accumulation for files that legitimately match, which reordered the matches among themselves and cost a real rank-5 answer its place, so the task stayed a miss either way
- A test-authoring trap worth recording: the first draft of `graph-boost-relevance.test.js` quoted a mined task's query verbatim in its header comment. The mined corpus is built from this repo's own commit subjects and the files they touched, so the test became a **better match for the task than the answer was**, took rank 4 and failed the gate by itself. The corpus leak guards (`queryLeakage`) check basename leaks and verbatim n-grams **in the tasks**, not in the repo's files — nothing detects contamination from that direction. Benchmark queries must not be quoted in indexed source
- Full suite **201 integration + 26 unit, 0 failed**. Two earlier runs failed with `ENOSPC` during the benchmark-plus-fixture burst rather than on a defect; `each-flag.test.js` passes 11/11 standalone and CI was green on Node 18/20/22 for the same code
- Bundle reproducible from `src/` (177 modules) · `check:metrics`, `validate:llms`, `check:doc-counts` green · `validate:retrieval`, `validate:source-roots`, `validate:squeeze` and the cross-suite determinism check all pass · supply-chain gate green (no shell spawns, no install scripts, `main` exports the API)
- **No published number changes.** The fresh matrix and honest runs reproduce 95.8% / 78.6% / 43.4% and 88.0% vs 40.0% exactly; the only diffs in `benchmarks/reports/` are `durationMs` and the version stamp
- `hard` reads 73.3% against a stored baseline of 75.6%. That −2.3pp reproduces on an untouched `develop` worktree and is **pre-existing drift**, not from this release; the gate reports it without enforcing it, because `hard` scores against this repo and moves with the indexed file set. Re-recording stays scheduled with the number-provenance work (#707/#811) rather than being refreshed silently here

---

## [8.61.1] — 2026-10-02

Patch. A documented output contract that was partly fiction, and the guard that was missing for the whole class.

### Fixed
- **`ask --json` omitted two of the five keys its documentation promised** (#662, PR #846) — `cli.md` had described the object since before v8.54.2 as carrying `intent`, `coverage`, `cost`, `riskLevel` and `rankedFiles`. `rankedFiles` was **never implemented**, and no surface emits that name — the closest, `--query --json`, calls its array `results`. There is no `cost` key either; the figure ships as `costBefore`/`costAfter`/`savingsPct`, because a saving needs both sides of the comparison to mean anything. A consumer written against the documented contract got `undefined` twice
- **`ask` was the one command whose ranked selection could not be read back from its own JSON** (#662, PR #846) — `selectedFiles` is a count and `contextPath` is a file to re-parse, so an agent that wanted the files and their scores had to issue a second query against the same index it had just ranked

### Added
- **`rankedFiles` in `ask --json`** (#662, PR #846) — the ranked selection as `[{ rank, file, score, tokens }]` in rank order, the same per-result shape `--query --json` uses minus `sigs`: those are already in the context file the same run wrote, and repeating them would double the payload for no new information. Scores are rounded exactly as `cutoffScore` is, so the last row's score **is** the cutoff rather than a near-miss differing in the fourth decimal — two roundings of one number is the defect this project keeps closing, so the agreement is asserted
- **An output-contract guard for the `--json` surfaces** (#845, PR #846) — `test/integration/json-key-contract.test.js` reads the documented key list **out of `cli.md`** and asserts every key is really emitted, for `ask`, `--callers` and `judge`. The list is read rather than restated: a hand-kept copy in the test would be a third place to drift, which is the defect and not the fix. A negative case proves the comparison fails rather than passing quietly, and six of its eleven tests fail against the pre-fix binary

### Changed
- **The documented `ask --json` key list names only keys that exist** (#662, PR #846) — and states the three cost keys instead of implying a single `cost` field

### Notes
- #661 already guarded that every dispatchable **command** appears in `--help`, and #817 asks for the same at **flag** level; neither covered **output keys**, which is how a documented-but-absent key survived several releases. The exposure was live rather than theoretical: v8.61.0 added fourteen keys to this exact surface
- The other two documented contracts were checked and found exact — `--callers` 9/9 keys, `judge` 4/4 — so `ask` was the only breach. Both are pinned anyway, because the point is the class rather than the instance
- #817's first criterion, rendering `--help` from a canonical table, is deliberately **not** done: the command-level drift it targets is already guarded, and every flag `--help` advertises is parsed today (the six a naive `args.includes` scan flags are all read via `process.argv` or a helper), so it would be a 136-line rewrite of a literal that is currently correct. #817 stays open for the generation half

---

## [8.61.0] — 2026-10-02

Fourth PR of ladder **R2**. Three defects on **one surface** — `ask`, the command the product is used through — so they shipped together. Two are R2's own theme (every figure names its basis); the third closes the gap between what the map saves and what the agent actually spends.

### Added
- **`ask --with-source`** (#814, PR #836) — `ask` emitted signatures only, so an agent that then needed a body opened the **whole file**: the exact cost the map exists to avoid, handed back one level down. `--with-source` slices the top symbols' lines from the `:start-end` anchors every extractor already emits, and attaches the blast radius so the agent sees what else a change there touches without a second query. Breadth first — up to three symbols per file, files in rank order — so one long member list cannot eat the budget. Bodies are secret-scanned with the same redactor `get_lines` uses, and an export list never takes a budget slot because it is already in the signature section verbatim. Strictly **opt-in**: the default context is prefix-identical, asserted by a test
- **`ask --source-budget <tokens>`** (#814, PR #836) — the source addendum is budgeted against the project's existing `maxTokens` minus what the signatures already spent, so there is no second knob to tune; this flag overrides it for a one-off deep read. A body that does not fit is skipped **whole** and the omission disclosed in both the summary line and the written context — half a function is not a cheaper answer, it is a wrong one
- **Stale-index banner on `ask` and the MCP read tools** (#815, PR #836) — `judge` has warned since v8.54.2 (#780) when the context it scores against is older than the sources it describes. `ask`, `read_context`, `search_signatures` and `query_context` answered from the same ground in **silence**, so a stale answer was byte-indistinguishable from a fresh one: `[sigmap] ⚠ context is 11.8 hour(s) older than src/mcp/handlers.js — this answer is ranked against stale ground`
- **`src/retrieval/selection-quality.js`** (#806, PR #836) — `classifySelection()` splits a result set into the implementation an answer can be grounded in and the support files it cannot, and names the composition: `Selection : 2 source, 3 support (test, docs, ci)`. A selection with **no** implementation in it warns and points at `--explain`
- **`src/retrieval/with-source.js`** (#814, PR #836) — anchor parsing, budgeted symbol slicing with a path sandbox matching `get_lines`, and a blast radius that reuses `--impact`'s reverse-dependency walk, so `ask --with-source` and `sigmap --impact <file>` cannot disagree about who depends on what
- **`STALE_TAILS` in `src/judge/context-source.js`** (#815, PR #836) — one definition of "stale" for three surfaces rather than one rule each: the threshold and the gap wording are fixed in the shared module and only the consequence clause varies, because what a stale index does to a verdict is not what it does to a ranking. `judge`'s own line stays byte-identical to what #780 shipped

### Fixed
- **`ask` printed `Coverage : 100%` over a result set with no source code in it** (#806, PR #836) — verified on a fresh `gin` clone whose five selected files were a test, a README, a CI workflow and two unrelated sources, with not one of `gin.go`, `routergroup.go` or `tree.go` among them. The figure is fed every file the scan found, so it reports how much of `srcDirs` is **readable** — 100% in any healthy repo, whatever the query returned. The #762 precedent applies: the defect is the missing population, not the number. It now reads `readable 100% (179/179 files in srcDirs)`
- **`ask` printed `Risk : NONE` whether or not anything had been assessed** (#806, PR #836) — on a clean checkout the probe legitimately counts zero changed files; outside a git repo it throws and the old code still rendered a level. Printed bare next to a coverage figure about an unrelated population, the pair read as "this answer is trustworthy" when nothing had been verified. Risk now names its basis — `NONE (0 file(s) changed vs HEAD)` — or reads `not assessed (no git repo, or git unavailable)` when the check could not run

### Changed
- **`ask --json` names the basis of every figure it reports** (#806, PR #836) — `coveragePopulation`, `coverageIncluded`, `coverageTotal` and a `coverageBasis` that states what the number is **not** ("NOT whether the query found the right files"); `riskAssessed`, `riskChangedFiles`, `riskBasis`; `sourceFiles`, `supportFiles`, `sourceFree`; `stale`, `staleWarning`; and `withSource` plus a `source` report carrying the budget, spend, skip count and blast radius. Every pre-existing key is unchanged, so no consumer breaks
- **`--help` and `llms-full.txt` document `--with-source`** (PR #836) — `sigmap ask "<query>" --with-source   Add top-symbol bodies + blast radius (budgeted; --source-budget <n>)`

---

## [8.60.0] — 2026-10-01

Third PR of ladder **R2**. Two commands reported a **narrower scope than they claimed**, and neither said so. R2's theme is one definition per number; this is its sibling — every claim names its basis.

### Fixed
- **`--diff <ref>` silently excluded uncommitted work** (#667, PR #832) — it ran `git diff <ref>..HEAD`, which is ref-vs-HEAD and therefore **excludes the working tree**, while the flag is documented as "changes since `<ref>`". A developer with local edits got a diff that omitted exactly the files they were editing: on a fixture with one committed and one uncommitted change it reported `diff-vs-HEAD~1 files: 1`. The ref form is now `git diff <ref>` — ref vs working tree, committed and uncommitted alike
- **The same wrong range existed twice** (#667, PR #832) — in the CLI and in the `get_diff_context` MCP tool, so the two surfaces could answer the same question differently. `src/util/git.js` `changedFiles()` now owns all three ranges and both call it. The MCP tool description no longer advertises `base..HEAD`
- **`--callers` asserted a zero it could not support** (#768, PR #832) — it printed `zero method blast radius` for symbols that are demonstrably called. Two systematic blind spots, neither of which is "no callers exist": the graph walks `srcDirs` only, so the CLI entry point — the largest caller of every `src/` module — contributes no edges; and `requireSourceOrBundled('./src/…')` is a dynamic load the resolver cannot follow. This is the exact claim a developer leans on before changing a signature, and it was unqualified while `--impact` in the same codebase already labelled itself a lower bound

### Added
- **`src/util/git.js` `changedFiles(cwd, {base, staged})` and `REF_RE`** (#667, PR #832) — one owner of the three diff ranges: default `git diff HEAD` (working tree vs HEAD), `{base}` `git diff <base>` (working tree vs base), `{staged}` `git diff --cached` (index vs HEAD)
- **Scope disclosure on `--callers` / `--callees`** (#768, PR #832) — `buildCallGraph` returns the scope it searched and counts the module loads it could not follow, and both formatters carry the qualification: `_no caller found (lower bound — searched src, packages, 177 file(s); 17 dynamic module load(s) could not be followed)._`
- **`--callers --json` gains `lowerBound: true` and `scope`** (#768, PR #832) — so a machine consumer cannot read an unqualified zero either. The MCP `get_method_impact` tool shares `formatCallGraph` and inherits all of it

### Changed
- **`--help` states the exact git semantics of all three diff forms** — bare = working tree vs HEAD · `<base-ref>` = working tree vs base · `--staged` = index vs HEAD
- **A counted `--callers` result carries the qualifier too** — the number is a lower bound whether it is zero or not, and `--callees` is labelled for the same reason

### Measurement
- **Bare `--diff` and `--diff --staged` are byte-identical**, asserted by a regression test that passes on **both sides** of this change — which is what makes it a guard rather than a dead test
- This also **removed a direct `child_process` call from the CLI**: the old `getFilesChangedSinceBase` had its own inline `execFileSync` rather than routing through `src/util/git.js`. The ref stays a separate argv element guarded by `REF_RE`, never interpolated into a command string
- **14 tests; 13 fail against v8.59.0.** Coverage includes the uncommitted change appearing on both CLI and MCP for the same ref, an invalid ref refused before reaching git's argv, a structural assertion that neither surface builds a `<ref>..HEAD` range, and a fixture whose only caller lives **outside `srcDirs`** — the precise blind spot — not being reported as zero-risk
- Full suite **196 integration + 26 unit, 0 failed**
- **No measured number changes.** This touches diff scope and call-graph reporting, not retrieval or extraction; `latest.json` untouched and `check:metrics` green

---

## [8.59.0] — 2026-10-01

Second PR of ladder **R2 — "one definition per number, pinned structurally"**. Two defects in the same command, so they shipped as one change.

### Changed
- **`--dashboard` writes `.context/dashboard.html`** (#782, PR #829) — it wrote into `benchmarks/reports/`, a directory SigMap does not own. In a consumer repo that path either does not exist, so SigMap created it, or it means something else entirely; either way the file landed outside the `.context/` line `--init` gitignores. **Migration:** if you referenced `benchmarks/reports/dashboard.html`, point at `.context/dashboard.html` or pass the new `--out`. An audit of the published surface confirms this was the only hardcoded write outside `.context/` — every other `benchmarks/` reference is an optional *read* with a graceful fallback
- **The per-language chart shows the languages actually present**, busiest first (#663, PR #829) — it charted a fixed 21 bars against a positionally-aligned list of 21 label abbreviations. Charting all 36 supported languages would put 20px between labels and most are zero in any one repo, so it renders what is there, with an empty state when none are

### Fixed
- **Dashboard coverage graded against a stale 21-language list** (#663, PR #829) — `LANGUAGE_KEYS` in `src/format/dashboard.js` had drifted from the 36 languages the project ships, so a repo written in Elixir, Lua, R, GDScript, Astro, TOML, Terraform, GraphQL or Protobuf read as uncovered
- **The denominator was only half of it** (#663, PR #829) — `detectLanguage()` in the same file was a **second** extension map covering the same 21 languages, so the numerator could never reach a widened denominator. Raising `supported` 21 → 36 alone would have moved this repo from 2/21 to 2/36 — making the published figure **worse**. Detection and the supported set now come from the same module

### Added
- **`dispatch.LANGUAGES`** (#663, PR #829) — the languages SigMap can extract, derived from `EXT_MAP`'s values plus the two `langFor` routes by *filename* rather than extension (`dockerfile`, `pipeline`). It reproduces `scripts/lib/source-meta.mjs` `deriveLanguages()` **byte-identically** — the list `version.json` publishes and `check-doc-counts` gates. `source-meta.mjs` itself cannot be used at runtime: it is ESM under `scripts/` (not in `package.json` `files`) and `readdirSync`s `src/extractors/`, which does not exist in the standalone bundle
- **`--dashboard --out <path>`** (#782, PR #829) — explicit destination, parent directory created, matching `wiki --out`. `--json` reports the path actually written

### Measurement
- On this repo the figure moves `9.5% (2/21)` → `8.3% (3/36)`. The percentage **drops because the denominator is finally honest**; the numerator rose too (2 → 3 — `markdown` was invisible before). On a fixture using Elixir, Lua, R and Terraform it moves **0/21 → 4/36**
- The `#591` note warned that folding the dashboard's map into `EXT_MAP` "would miscount languages" because `.tsx → typescript_react`. That no longer applies: `deriveLanguages()` already counts `typescript_react` as its own entry, so matching dispatch **agrees** with the gated count rather than diverging from it. `extension-map-single-source.test.js` stays green
- **Five of the 11 new tests are structural** — `dashboard.js` declares no `LANGUAGE_KEYS` and no extension map of its own (asserted on comment-stripped source, so the explanatory comments cannot satisfy it), the chart carries no positional label list, the denominator is tied to **both** `dispatch.LANGUAGES` **and** `version.json.languages`, `--dashboard` creates no directory outside `.context/`, and `--help` no longer advertises the old path
- All **11 fail against v8.58.0** (verified in a throwaway worktree: 0 passed, 11 failed). One initially passed because its callback was marked `async` while the harness calls `fn()` without awaiting — the assertion threw into an unawaited promise and reported a pass regardless; removing `async` took the control from 1/11 to 0/11
- Full suite **195 integration + 26 unit, 0 failed**
- **No measured number changes.** This touches the dashboard and extractor dispatch, not retrieval or extraction output; `latest.json` untouched and `check:metrics` green

---

## [8.58.0] — 2026-10-01

First PR of ladder **R2 — "one definition per number, pinned structurally"**. `validate`, `doctor` and `status` each held a private definition of what the signature index contains and when it was last built, so on a **healthy** index all three contradicted each other. Two open issues, one root cause, one change.

### Fixed
- **`validate` called 266 legitimate index entries stale, and advised a re-run that could not help** (#770, PR #826) — `generate` writes the index over an **augmented** population: the configured `srcDirs` walk, widened by the declared package entrypoints, every test root and every CI definition. All three widenings are deliberate — they are how `sigmap ask` reaches code that lives outside `srcDirs` by construction. `validate` measured that index against the **un-widened** list, so every widened entry read as stale. On this repo the 266 decomposed exactly: 256 under `test/`, 10 under `.github/`, **zero** actually stale. Stale is now only what the shared classifier cannot justify
- **`doctor` counted the same entries as indexed coverage and called the index fresh** (#770, PR #826) — one bare total (`447 file(s) indexed`) over a population deliberately wider than the source tree, so it read as coverage and never surfaced a genuinely stale entry
- **A deleted file survived the full run `validate` told the user to perform** (#770, PR #826) — `saveCache()` writes the cache map back **whole** and never pruned it, and `ranker.buildSigIndex()` merges that cache into the retrieval index, so a deleted file stayed indexed until a version bump busted the cache. This was the half that made the remediation text literally unactionable
- **`status` reported `Last index: never` whenever tracking was off** (#664, PR #826) — freshness came solely from `readLog()` (`.context/usage.ndjson`), which only exists under `--track`/`config.tracking`, i.e. not by default. `doctor` read context-file mtimes in the same repo and called the index up to date

### Added
- **`src/analysis/index-state.js` — one owner of the index population and its age** (#825, PR #826) — `TEST_ROOTS` / `CI_DIRS` are imported by `generate`'s `collectTestEntries` / `collectPipelineEntries`, so the collector and the classifier **cannot drift**; `classifyIndexEntries()` splits in-scope / augmented / missing / out-of-scope; `indexFreshness()` resolves usage log → `.context/sig-index.json` → context mtime, **disclosing which**; `changedSince()` is lifted out of `doctor` so `status` counts the same population
- **Per-class remediation** (#770, PR #826) — `staleRemedies()` names a command per stale class rather than one message for both: a deleted file is cleared by a full run, a file that merely left `srcDirs` is a config question
- **`sig-cache.pruneMissing()`** (#770, PR #826) — run by `generate` before `saveCache`. Keyed on **existence only**, never on the current scope, so a per-package monorepo run cannot evict another package's entries
- **`validate --json` gains `augmentedEntries`, `augmentedByReason`, `missingEntries`, `outOfScopeEntries`**; **`status --json` gains `indexSource`** (PR #826)

### Changed
- **`validate`** — `266 stale` → `268 beyond srcDirs (256 test, 10 CI, 2 entrypoint)`, named rather than miscounted
- **`doctor`** — `447 file(s) indexed` → `179 in-scope file(s) indexed · 268 beyond srcDirs (…)`; the index check **warns** while stale entries exist, and freshness no longer claims "up to date" over a stale index
- **`status`** — `never — run: sigmap` → `1h ago (v8.57.0, 447 files) — from .context/sig-index.json`, and the changed-since count now matches `doctor`'s exactly

### Measurement
- **Index size does not move.** This is a population **widening**, not a prune: the classifier reads the entries the index already holds rather than re-walking the tree. Pinned by a test that runs `generate` and asserts 0 stale on a fixture carrying a test root, a workflow and a declared entrypoint
- **Four of the 14 new tests are structural**, per R2's exit criteria — they pin the single definition rather than a number: `collectTestEntries` imports `TEST_ROOTS` and does not redeclare it, `collectPipelineEntries` likewise for `CI_DIRS`, all three surfaces consume the primitive, and `doctor._countChangedSince` keeps no private `readdirSync` walker
- All **14 fail against v8.57.0** (verified in a throwaway worktree: 0 passed, 14 failed) and pass here
- Full suite **194 integration + 26 unit, 0 failed**
- **No measured number changes.** This touches the index-reporting path, not retrieval or extraction; `latest.json` untouched and `check:metrics` green

---

## [8.57.0] — 2026-10-01

Closes the last two open items of ladder **R1**. Both defects sit in the same four-stage `create` pipeline, and together they meant the grounded-creation loop could neither fail honestly nor succeed at the thing it exists for — so they shipped as one change.

### Fixed
- **`create` exited 0 having run none of its four guard stages** (#767, PR #823) — `summary.ok` was `failed === 0`, which is **vacuously true over an empty set**. A CI step that shelled out to `create` therefore read success from a run that verified nothing: `0/4 ran · 0 passed · 0 failed · 4 skipped`, `$? = 0`. `ok` is now `!nothingRan && failed === 0`, and the summary carries a `nothingRan` flag so the condition is legible to `--json` consumers rather than inferred from a zero count
- **Stage 2 rejected the symbols the plan intended to create** (#666, PR #823) — `verify-plan` checked every name in a plan for *existence*, so `create "add a helper to format dates"` → plan names `formatDate` → stage 2 errored on code that, by construction, does not exist yet. The pipeline's **primary use case was unreachable pre-implementation**. A plan has two kinds of name in it, and checking them identically is the bug: references must exist, **introductions must not**

### Added
- **`Creates:` plan section — introductions, verified in reverse** (#666, PR #823) — names under a `Creates:` section are checked for *absence*, which both unblocks the happy path and adds a **redefinition guard** that did not previously exist: a plan claiming to create something already in the repo is now an error. Introductions are excluded from the existence and blast-radius checks and classified by shape — a `/` or a file extension means a file, anything else a symbol. The label is matched as a heading (`## Creates`, `### Creates new`) or a label line (`Creates:`, `**Creates:**`), inline or as the bulleted/indented lines beneath it
- **`verify-plan --creates <names>`** (#666, PR #823) — comma-separated introductions for plans carrying no `Creates:` section; merged with the section when both are present. `create --creates` forwards the same list to stage 2
- **The scaffold stage's proposal is an allowlist for stage 2** (#666, PR #823) — when stage 1 proposes `userWidget.js`, stage 2 is told it is an introduction, so the pipeline no longer rejects the file it just designed. No flag needed: inside `create` the two stages now share what stage 1 decided
- **`create` exit code `2` — "nothing ran"** (#767, PR #823) — distinct from `1`, which still means *a stage ran and failed*, so a CI gate can tell a clean run from an empty one. It matches `judge`'s existing inconclusive code rather than inventing a third convention. Each stage now carries the input it needs (`STAGE_NEEDS`), printed when nothing ran, so the exit is **actionable** rather than merely non-zero
- **`verify-plan` reports introductions** — `summary.filesIntroduced` / `summary.symbolsIntroduced`, an `introduces[]` array carrying each name's existence verdict, and a `redefines-existing` issue type

### Changed
- **`verify-plan` scope counts introduced files too** — the scope figure is the surface the plan touches, and a file it creates is part of that. With no introductions present the count is unchanged, since `extractFilePaths` already dedupes
- **`create --json` exits on the same code as the human path** — previously `0`/`1` only, so the JSON consumer could not observe the nothing-ran case at all

### Measurement
- **Behaviour is unchanged without the new section or flag.** Every name stays a reference and standalone `verify-plan` is as strict as before — asserted by a test that runs the *same plan both ways* rather than by inspection
- The `Creates:` label is deliberately strict — a heading or a colon — so prose like `Creates a new helper for dates.` does not silently adopt the bullets beneath it as introductions. Pinned by its own test
- **41 tests** across the two suites (19 `create`, 22 `verify-plan`), covering 0-ran, one-ran-passing, mixed pass/fail, exit-code ↔ `summary.ok` agreement in all three outcomes, both redefinition kinds, and the end-to-end create happy path. Full suite **193 integration + 26 unit, 0 failed**
- **No measured number changes.** This touches the `create`/`verify-plan` guard path, not retrieval or extraction; `latest.json` untouched and `check:metrics` green

---

## [8.56.0] — 2026-10-01

### Fixed
- **A flat repo root was never a candidate source root** (#805, PR #821) — `_enumerateCandidates` only ever walked *directories*, so on a flat layout — the normal shape of a Go module — `.` could not be selected no matter how much source sat there. A fresh `gin` clone detected `["internal","binding","render","codec","ginS","testdata"]` and left `gin.go`, `routergroup.go`, `context.go` and `tree.go` invisible; on a reduced 13-file fixture only **2 files were scanned** and `explain gin.go` reported `EXCLUDED`. It also preferred `testdata`, a fixture directory the go tool ignores outright. Two **structural** signals now qualify the root, deliberately not one tuned ratio: a `go.mod` carrying root-level `.go` files — a Go module root *is* a package, which is the toolchain's own model — and, generically, a root holding at least 20% of the tree's code files. Measured across all 43 cached benchmark repos this selects exactly the four Go modules (`cobra`, `echo`, `gin`, `gorm`) and changes nothing else: every non-Go repo has **zero** root-level `.go` files and sits at or below 4% share. `gorm` is at 10%, which is why the `go.mod` rule had to be structural rather than a threshold. `_dedupeNested` now knows `.` is the parent of everything, so a flat layout resolves to `["."]` instead of walking the same files twice
- **…and nothing told the user** (#805, PR #821) — a coverage figure computed over `srcDirs` cannot see a file the detector never selected, which is how the broken case reported a plausible *"indexed 67% (2/3 files)"* while ten of thirteen source files were missing. The number was not wrong about its own population; nothing disclosed that the population was wrong. New `outsideSrcDirs` counts implementation files outside `srcDirs` with an extension breakdown, and both `validate` and `doctor` report it. It is a **separate primitive**, not a new denominator inside `coverageScore`: the named populations (#762) are pinned, and the fix is to disclose what is missing rather than redefine coverage
- **Three monorepo detectors disagreed about the same repo** (#781, PR #821) — the marker-based pair (`_detectMonorepo` in the source-root resolver, duplicated byte-for-byte as `_monorepoMarker` in `tune.js`) answered *no* while the layout scan found two packages. So `roots` and `tune` told the user they were not in a monorepo while `--monorepo` demonstrably processed `packages/core` and `packages/cli`, and `tune` never proposed `monorepo: true` for a layout the mode supports. New `src/discovery/monorepo.js` answers it once and reports **how** it decided — a declared workspace and a layout-only match are different facts, and collapsing them into a bare boolean is exactly what let the disagreement hide

### Added
- **`validate` and `doctor` disclose source files outside `srcDirs`** (#805, PR #821) — graded on **share, not raw count**. The first implementation warned about *297 files* on this repo, because `test/`, `scripts/` and `benchmarks/` are deliberately outside `srcDirs`; a check that cries wolf on a correct configuration teaches the user to ignore it. This repo now reads `✓ 176 in scope · 4 outside (2%)`, while a wrongly-configured flat repo reads `⚠ 10 of 13 implementation file(s) are OUTSIDE srcDirs (77%) — 10.go in .`. `validate --json` carries the figure as `outsideSrcDirs`; `doctor` carries it as a new `srcdirs-coverage` check
- **`roots` and `tune` name the evidence behind the monorepo verdict** (#781, PR #821) — `Monorepo: yes  (layout: 2 manifests under packages/)`, and `tune`'s recommendation reason is the same string, so a layout-only match is distinguishable from a declared workspace at a glance

### Changed
- **`testdata` and the fixture-directory family are never preferred as source roots** (#805, PR #821) — `testdata` is Go's fixture convention and the go tool ignores it outright; `test-data`, `__fixtures__`, `snapshots` and `__snapshots__` join it in the penalised set
- **Both new tree walks stop at nested repositories** (#805, PR #821) — recorded because it was a real defect introduced and then fixed inside the same change. `outsideSrcDirs` was walking **53,013 files** on this repo, 47,327 of them inside `benchmarks/repos/` — 43 cloned repositories whose files could never be the user's source. A `.git` entry is the marker, which also covers submodules and any vendored checkout the exclude list does not happen to name. Same answer, **232ms → 111ms**
- **One existing assertion was corrected rather than worked around** (#805, PR #821) — `v650-source-root-resolver.test.js` required `internal` as a *separate* root for a Go module, which is the #805 defect stated as a requirement. It now asserts the corrected contract (`.` is the root and covers `internal/`), with `vendor` still excluded both from the roots and from the walk

### Measurement
- 23 new tests, each verified **failing** against a `v8.55.0` worktree before the fix. Full suite **193 passed, 0 failed**; `validate:source-roots` PASS across 33 repos; bundle reproducible at 173 modules
- This release changes **what gets indexed** for `gin`, `cobra`, `echo` and `gorm` — all four carry benchmark tasks — so retrieval and honest figures move for the first time on those repos. Every number below was re-measured against a `v8.55.0` control rather than assumed

---

## [8.55.0] — 2026-09-30

### Fixed
- **The ranker kept its own, strictly weaker copy of the file-category rules** (#808, PR #819) — `_computePenalty` recognised only `foo.test.js` and a `test/` path segment, so Go's `routes_test.go`, Python's `test_foo.py`, Rust's `foo_test.rs` and the JVM's `FooTest.java` were **never penalised at all**; a root `README.md` matched no docs *directory* segment and so carried no penalty either; and CI files had no category whatsoever. On "How does gin route requests through its middleware chain?" that put `middleware_test.go` at rank 3 and `README.md` at rank 4 — both at `penalty=1.00` — pushing `routergroup.go` out of the top 5 entirely. The budget drop order had the correct patterns the whole time (#592); the two subsystems simply never shared them. New `src/util/file-class.js` is now the single source of truth and both consume it, so they cannot diverge again
- **Zero-score files were numbered as ranked results** (#807, PR #819) — `rank()` ended in `slice(0, topK)` with no floor, so a query that matched nothing still returned a full table. On a fresh `gin` clone, four `.github/workflows/*.yml` files scoring **exactly 0.00** filled ranks 3–6 of a routing query. A rank is a claim of relevance and `0.00` is the absence of one; rows scoring zero are now dropped, and a query that matches nothing renders an explicit no-match instead of filler
- **A query token equal to the project name lifted files on path alone** (#807, PR #819) — `pathMatch` was a flat bonus, so on `gin` the token "gin" matched the repo name and raised `ginS/gins.go` and `.github/workflows/gin.yml` over the real source despite carrying no discriminating power. Path matches are now scaled by the token's inverse document frequency across indexed paths — the same intuition BM25 already applies to signature tokens. On that corpus "gin" resolves to an IDF of 0.29, collapsing its path bonus rather than removing the signal
- **`stem()` never unified singular and plural, so `ask "where do users log in"` matched nothing** (PR #819) — found while fixing the above, with the new `--explain` view. `users` folded correctly to `user`, then the derivational pass stripped `-er` to `us`, tripped the three-character minimum, and reverted all the way to the **raw input** — so `stem("users")` returned `users` while `stem("user")` returned `user`, and the two never met. Every token in that query therefore scored 0, and because `score = bm25 × penalty × (1 + blend)`, a zero BM25 base makes every other signal irrelevant. The guard now keeps the plural-folded form. Measured neutral on hit@5, and it is why that query previously only "worked" by zero-score padding happening to sort the right file first
- **`--query "…" --explain` was swallowed by the `explain <file>` alias** (PR #819) — `--explain` was already a global alias meaning "explain this file", and its dispatch runs before the `--query` branch, so the new ranking diagnostic hit `Usage: sigmap explain <file>` and exited 1. The alias is now scoped so it does not claim `--explain` when `--query` is present. `sigmap ask` was unaffected (it dispatches earlier), and `sigmap --explain <file>` is unchanged

### Added
- **`ask --explain` and `--query "…" --explain` — diagnose why a query missed** (#813, PR #819) — `ask` gave a file list and a cutoff score with no view of what scored, what was close, or which signals drove the order. The diagnostic prints three things, in the order a miss is actually diagnosed: **per-token corpus coverage** (a token matching zero files answers "why did my query miss" more often than anything else, and it is counted over *stems* because BM25 matches on stems — counting raw tokens made the table report "users matched nothing" on a query BM25 scored 1.24), then each selected file with every contributing signal — path, symbol, prefix, bm25, graph, call-graph, centrality, learned weight, penalty — and **the reason** when a file was demoted, then the near-miss candidates that scored above zero but below the cutoff. Opt-in, so default output is byte-identical; and because it is a diagnostic it writes nothing to `.context/` and does not overwrite the `--followup` session
- **`src/util/file-class.js` — one definition of what a file *is*** (#808, PR #819) — `isTestFile`, `isMockFile`, `isDocsFile`, `isCiFile`, `isGeneratedFile` and `isGeneratedDir` as pure string predicates with no fs access, so the bundled CLI core and every `src/` module share them. The token-budget drop order now delegates to it rather than holding its own copy. Two new categories the ranker never had: **mocks/fixtures** (0.3) and **CI definitions** (0.15) — SigMap indexes pipeline files on purpose, so they are demoted for every query that is not about them and restored to 1.0 for one that is
- **A Trendshift badge on the README** (PR #804)

### Changed
- **`symbolMatch` now outweighs `pathMatch` — defining a thing beats mentioning it** (#808, PR #819) — the weights were inverted (0.5 against 0.8), so a file whose path merely contained the token, or a test naming the behaviour repeatedly, outscored the implementation. `symbolMatch` rises to 0.9. `pathMatch` deliberately **stays at 0.8**: cutting it to 0.45 *as well* double-suppressed the signal against the IDF scaling above and cost 4.5pp of hit@5 on the hard corpus, because a well-organised path is genuinely informative. Recorded because it was settled by measurement rather than intuition
- **`rank()` takes `includeZeroScore` for callers that boost after ranking** (#807, #776, PR #819) — zero-score suppression would otherwise have removed a file *before* a session note could lift it, and a note naming a file is explicit user evidence. `ask` opts in only when a relevant note exists, then filters at its own selection boundary, so nothing the note did not lift reaches the output
- **Two tests stopped asserting on padding** (PR #819) — `callgraph-boost` and `semantic-bridge-2` used the presence of a zero-score file in ranked output as an observation channel for boost *eligibility*. They now opt into `includeZeroScore` for that observation, which is what the option is for

### Measurement
- Verified against a **pristine `develop` worktree as the control**, not against the stored baseline alone: `hard` **72.2%** with the change and **72.2%** without it — no regression — `mined` **60.9%** unchanged, and `jvm` **21.3% → 29.5% (+8.2pp)**, which is the Go/JVM test-penalty fix landing. 192 integration tests pass, 28 of them new
- **Disclosed, not silently fixed:** `benchmarks/retrieval-baseline.json` records `hard = 75.6%`, and that figure **does not reproduce on `develop` today** — the untouched tree measures 72.2%. The drift is pre-existing and is left un-rerecorded here rather than refreshed as a side effect of an unrelated change, because `hard` scores SigMap against its own repository and moves with the indexed file set. Re-recording belongs with the number-provenance work (#707, #811)
- The ranking weights above are currently gated on that same self-scored corpus. The labelled third-party corpus that could falsify them (#810) does not exist yet

---

## [8.54.2] — 2026-09-30

### Fixed
- **`ask --top <n>` was documented and ignored** (#775, #801, PR #802) — `--help` advertised it, `--query` and `evidence` both parsed it correctly, and `ask` hardcoded `topK: 5`. `sigmap ask "…" --top 2` and `--top 20` produced context files differing only in their `Generated:` timestamp. Now parsed and used; an invalid value **errors** rather than silently falling back to 5, because doing something other than what the flag said is the defect being fixed
- **A pinned `maxTokens` was silently overridden** (#783, #801, PR #802) — `autoMaxTokens` defaults to true and replaces the configured budget, but the notice explaining that lived inside the `--report` renderer. On the default run — where almost everyone sees it — the user's `500` simply vanished, leaving the word `auto-scaled` in the coverage line as its only trace. The notice now prints once, on every path
- **…and that notice was wrong in the other direction too** (#783, PR #802) — with no pinned value at all, `--report` still announced *"your maxTokens:6000 config was overridden"*. `6000` is SigMap's own default, not the user's config: the check compared the **merged** `config.maxTokens`, and `loadConfig` recorded no provenance, so "the user set this" was unknowable. `loadConfig` now records `_userKeys` (the merge loops already skip `_`-prefixed keys, so it cannot collide or be re-merged) and the notice speaks only about a value the project actually set

### Added
- **Notes reach retrieval — `sigmap note` is no longer write-only** (#776, #801, PR #802) — every `readNotes` call site in the shipped tree was the `note` command listing its own notes, `status` counting them, or the MCP `read_memory` tool. Never `ask`, `--query`, `rank()`, `plan` or `evidence`, so a note saying *"the redaction logic lives in src/patterns.js"* could not influence a query about redaction — the one thing a decision log exists for. New `src/session/note-relevance.js` scores notes against the query with the ranker's own tokenizer, boosts the files a relevant note names, and renders matching notes into `.context/query-context.md` under a `## Notes` heading. Relevance-gated and bounded, so notes never leak into unrelated queries, and **inert when no notes exist** — a repo that never ran `note` produces byte-identical output
- **`ask` reports what it selected** (#775, PR #802) — the summary gave tokens, coverage and cost but never which files were chosen or where the cut fell, so a result could not be audited or reproduced from its own output. It now prints the selected file count, the score at the cutoff, and a sha256 of the emitted context (the `Generated:` line excluded, so the same query over the same repo hashes identically). `--json` carries `topK`, `selectedFiles`, `cutoffScore`, `contextHash` and any matching `notes`

### Changed
- **The note boost is additive and scaled to the query's own top score** (#776, PR #802) — recorded because both halves were settled by measurement, not intuition. A *multiplier* cannot lift a zero-scoring file, and zero is exactly when a note is most valuable: the ranker found no lexical overlap and a human already knew the answer. A fixed *constant* fails differently — observed scores span roughly 4–30 across queries, so any absolute number is decisive on one query and invisible on another. Separately, `rank()` slices to `topK` before returning, so boosting its result could never lift a noted file **into** the selection; `ask` now ranks a wider pool when a relevant note exists, boosts, then slices
- **The ranking core is untouched** (#776, PR #802) — `applyNoteBoost` is reachable only from the `ask` handler; `rank()` and every benchmark script never import it. `npm run validate:retrieval` passes with **mined +0.0pp**, the corpus nobody tuned against

---

## [8.54.1] — 2026-09-30

### Fixed
- **`redact` missed the credentials an AI-tooling repo actually holds** (#771, #798, PR #799) — five of seven shapes passed through untouched: Slack tokens, Slack webhooks, OpenAI project and legacy keys, Anthropic keys. The cause was a single character. `sk_live_`/`sk_test_` (Stripe, **underscore**) was covered; `sk-` (OpenAI/Anthropic, **hyphen**) was not, so the command whose whole job is keeping secrets out of an AI context file let the three most common modern API-key formats through. Five patterns added, anchored with `\b` so `sk-` cannot match inside `risk-`, and ordered so the hyphenated forms are never misreported as each other
- **`verify` reported standard globals as hallucinations** (#777, #798, PR #799) — the allowlist was an inline literal that stopped at `encodeURIComponent`, so `structuredClone()` — a Node and browser global since Node 17 — was flagged as fabricated at **`high` confidence**. Globals now live in `src/verify/globals.js` as grouped data (184 names across es/web/node/test/python) rather than a hand-maintained literal, so a missing one is a one-line addition to the right group
- **`verify`'s suggestions were worse than its findings** (#777, #798, PR #799) — `buildSymbolCandidates` walked the entire signature index, so `structuredClone()` was answered with `structuralFixture()` from a test file and `debounce()` with `resource()` from `test/fixtures/main.tf`. Applying either would corrupt the answer it claims to correct. The suggestion pool now excludes test and fixture paths and declarative languages — `CODE_EXTS` is deliberately **not** reused, because it includes `.tf`, `.sql`, `.graphql` and `.css`, whose top-level names are resources, tables and selectors, not callables. A 0.34 similarity floor drops the rest (`debounce` → `drone` was surviving the default 0.5 ratio); the high/medium band that makes the feature useful is untouched, so `buildEvidencPack` → `buildEvidencePack()` and `scanx` → `scan()` still resolve. No suggestion beats a wrong one
- **`explain` reported a file that does not exist as an exclusion** (#772, #798, PR #799) — a missing path fell through to the "no signatures" branch and printed `EXCLUDED — no extractable signatures`, advising the user to *"check that the file contains function/class definitions"*, at **exit 0**. It now reports `NOT FOUND`, names the path, and exits **1**. The MCP `explain_file` handler already checked existence; only the CLI path did not. **Note for scripts:** `sigmap explain <missing-file>` changes from exit 0 to exit 1

### Added
- **`explain` has a test file** (#785, #798, PR #799) — it previously had none, which is how #772 shipped. `test/integration/explain.test.js` covers every status the handler can emit — `not-found`, `.contextignore`, not-in-srcDirs, no-signatures, included — in both human and `--json` form

### Changed
- **Two claims in the source issues were stale and are recorded rather than "fixed"** (#798) — #785's *"5 of 11 redact patterns unasserted"* was already solved: `redact.test.js` carries a table-driven `PATTERNS` gate, which is exactly why adding #771's patterns failed the suite until samples existed. And #777's *"consult the installed-lib index"* was already implemented (`hallucination-guard.js:208`) — `debounce` flags in this repo only because SigMap declares zero dependencies, verified by a fixture repo declaring `lodash` where `verify` already reported `✓`. One acceptance criterion in #798 ("the five-line answer produces 0 findings") was wrong as written and was corrected on the issue instead of being met by weakening the guard: a symbol from an undeclared library **should** flag

---

## [8.54.0] — 2026-09-30

### Changed
- **`sigmap judge` scores technical content, not English** (#795, #779, PR #796) — `judge` was the last grounding surface whose *verdict* rested on raw word-overlap. `groundedness()` now uses the ranker's own `tokenize()`/`stem()` from `src/retrieval/bm25.js`, so the judge and retrieval agree on what a token is: `buildEvidencePack` and `build evidence pack` scored **0.750 vs 0.333** for the same fact and now score identically. Ordinary-English vocabulary is dropped from both sides before scoring, so filler can neither inflate nor dilute a grounded answer — the reported prose case goes **0.212 → fail** to **0.643 → pass** with every claim still `1/1 grounded`. The shipped `learnBoostAbove`/`learnPenalizeBelow` band still separates the measured 80%/30% mixtures under the new scorer, so the `--learn` defaults are unchanged
- **Generic phrases are warnings, never a verdict** (#765, PR #796) — a fully-grounded answer failed, exit 1, *at `high` confidence*, solely because it contained the word "typically,". `GENERIC_MARKERS` moved out of `reasons[]` into a new `warnings[]` that never flips the verdict, and are matched on word boundaries so `in general` no longer fires inside `in general-purpose`. A warning now caps confidence below `high` — the judge cannot report high confidence in a result a stylistic signal had any part in

### Added
- **`inconclusive` verdict — "nothing to judge" is not the same as "wrong"** (#766, PR #796) — an empty response file was scored as a genuine failure, giving CI the identical signal a confidently hallucinated answer produces. An empty response, an empty context, or a response with no scoreable tokens now verdicts `inconclusive` and exits **2**, naming the file; `--learn` never learns from it. `pass`=0 and `fail`=1 are unchanged, so existing CI gates keep working
- **`judge` reads stdin and defaults its context** (#780, PR #796) — `--response` accepts `-` and a bare pipe, so `… | sigmap judge` works without writing the model's output to disk first. `--context` is now optional: it resolves the context this repo already generated and names which file it used
- **Stale-context warning** (#780, PR #796) — `judge` never compared the context file's age against the sources it describes, so an answer could be judged against ground that had moved with no hint. A context older than its newest source now warns, naming the gap and the file. New `src/judge/context-source.js` owns the resolution and the freshness check, mirroring the adapter-output list `sigmap doctor` already checks so both commands agree on what "the repo's generated context" means
- **Per-claim detail in the human output** (#780, PR #796) — the checked-claims table existed only in `--json`, so on a failure the reader could not see which claim was checked or how it resolved without re-running the command. It now prints on `fail`/`inconclusive`, alongside the warnings block

---

## [8.53.0] — 2026-09-29

### Added
- **One read path for run history, with named populations** (#773, PR #793) — `src/tracking/usage-source.js` normalises both run stores into a single record shape, dedupes a run logged to both, and reports which stores contributed so a caller can label what it is showing. `--health`, `history` and the dashboard consume it; `gain` and `budget` already read the gain log directly. Populations stay distinct and now say so: **524 generate runs**, **2,047 operations** and a session window are different things — `gain` records `ask` queries alongside generates, which is how one log described itself as both 2,047 and 525. Same rule #762 established for coverage: differing numbers are fine, unlabelled ones are not

### Fixed
- **Three surfaces reported "no history" while the log held hundreds of runs** (#773, PR #793) — four commands published a token-reduction figure and no two were comparable. The cause was not arithmetic: `tracking` defaults to **false**, so `.context/usage.ndjson` is never written — and that is the store `--health`, `history` and the dashboard read, while `recordUsage` writes `.context/gain.ndjson` unconditionally. Three surfaces looked empty because they read the one store nobody fills. On this repo `--health` reported *"token reduction: no history, total runs: 0"* beside a gain log holding 525 generates. It now reports `96.6% (mean of 524 generate run(s) · vs whole-file baseline)` and `524 (generate runs; gain counts every operation)`, and `history` shows `last 10 of 524 runs · gain.ndjson` instead of *"No usage log entries"*
- **`history` printed "(last 1 runs)" for an empty log** (#773, PR #793) — `Math.max(last.length, 1)` forced a floor of one, so a log with nothing in it reported a run that never happened. An empty log now says so
- **`history` rendered unrecorded fields as measured values** (PR #793) — `gain` records no `fileCount` or `overBudget`, which the table printed as `0` and `no`. That is the **same defect #764 fixed in `bench --submit`**, surfacing in a different command: a field the source never recorded displayed as though it had been measured. Both now render `—`

### Changed
- **The issue's premise was corrected while fixing it** (#773) — #773 names `.context/usage.json` as a third token store. It is not: that file is the star-nudge run counter and has nothing to do with tokens. There were **two** token stores, not three, which changes what "one store" had to mean and is recorded here so the next reader does not go looking for a third

---

## [8.52.2] — 2026-09-29

### Fixed
- **v8.52.1 published to npm but shipped no binaries** (PR #791) — every `Build` job in `Release Binaries` failed at *Smoke-test binary*, so nothing was uploaded and *Attach to GitHub Release* then died on a missing `dist/release/`. `scripts/verify-binary.mjs` test 9 runs `bench --submit` in an empty `TMPDIR` and treated a non-zero exit as failure — but since v8.52.1 that case exits 1 **deliberately** (#764): there is no local metric to submit, and a green exit previously said "ready to paste" for a block carrying nothing measured. Test 9 now asserts what it is actually about — that the submission block is still printed — and accepts the non-zero exit, capturing stdout from the thrown error the way the other exit-tolerant checks do. **The v8.52.1 GitHub Release remains without binary assets**; npm `sigmap@8.52.1` was unaffected, since binaries are not part of the npm package. Users needing a standalone binary should take v8.52.2

### Changed
- **A behaviour change reached a tag while PR CI was fully green** (PR #791) — this was the *fourth* place depending on the old `bench --submit` exit contract. Three were found and fixed while doing #764; this one was missed because `release-binaries.yml` is `verify-binary.mjs`'s only caller and it triggers on **tag push, never on pull requests**. Both #789 and #790 passed every check while the failure was already guaranteed. The smoke test only runs after the tag exists, which is the worst moment to learn a CLI contract moved — running it against a single ubuntu build in PR CI is the structural fix and is tracked separately

---

## [8.52.1] — 2026-09-29

### Fixed
- **`sigmap share` printed a multiplier measured nowhere, and invented the user's numbers when none existed** (#763, PR #789) — the share text appended the string literal `6× better results` against a published lift of **2.12×**, an overstatement of roughly three times, in output whose entire purpose is to be pasted into a public post. Worse, `let reduction = 97, hitAt5 = 88` meant a repo that had never run a benchmark emitted *"97% fewer tokens · 88% retrieval accuracy"* as the **user's own measurements**. Every number is now traceable or absent: local figures carry `(this repo)`, the lift carries `(published)` and is read from the same `benchmarks/latest.json` that `compare` reads — so the two commands cannot advertise different multipliers — and a repo with no history says *"not benchmarked locally yet"* instead of substituting defaults. A measured `0` is also now used rather than discarded, since `if (tok.reduction)` treated a real zero as missing
- **`sigmap bench --submit` rendered an unmeasured entry as a measured zero** (#764, PR #789) — `ret.hitAt5Pct || Math.round((ret.hitAt5 || 0) * 100)` collapses a **missing** field to `0`, which then passes the `!= null` render guard, so a history entry carrying no hit@5 printed `hit@5 : 0%` — indistinguishable from a genuine score of zero — inside a block the command explicitly asks users to paste into a public Discussion. Now `!= null` throughout: absent renders `not run`, a measured `0` still renders `0%`, and text mode exits non-zero when nothing local was measured so `bench --submit > block.txt && post` cannot publish an empty submission silently. The `--json` mode deliberately keeps exit 0 — it already states the condition as `local: null`, which a consumer can check, and it is a machine contract other tooling exits-0 against

### Changed
- **Three committed tests had grown to depend on the fabricated numbers** (PR #789) — the hardcoded 97/88 defaults made `share` look unconditionally rich, so a test asserted its output always contains `tokens`. That held only because the command invented a token figure when no benchmark history existed, which made the test **environment-dependent**: it passed on a working copy carrying a gitignored `.context/benchmark-history.ndjson` and failed on a fresh CI clone. It now asserts the contract that actually holds in both — report measured numbers, or state there are none — verified with the history file present and moved aside. The two `bench --submit` tests encoded the old exit-0 contract for a history-less fixture and were re-pointed at the corrected behaviour, keeping their real assertion that the block still prints

---

## [8.52.0] — 2026-09-29

### Added
- **One coverage primitive, with named populations on every surface** (#762, PR #787) — four commands printed a coverage percentage for one repo and no two agreed: `validate` 98% (175/179), `doctor` 100%, `--health` 100% (170/170), `--report` 54% (91/170). They were never in conflict about a fact — they measured **different populations** through the same primitive, and none of them said which. Three populations are now named and carried on every figure: **`in-context`** (survived the token budget — what the agent actually sees), **`indexed`** (present in the retrieval index, budget or not) and **`readable`** (readable on disk under `srcDirs` — an access check, not a coverage claim). `formatCoverage()` renders `<population> <pct>% (<included>/<total> <noun>)` and **throws on an unknown population**, so a bare percentage cannot be printed by accident; `inContextFiles()` parses the `### <relpath>` sections of the generated context file rather than the index. Differing numbers were always fine — unlabelled ones were not

### Fixed
- **`doctor` called the retrieval index "in context", contradicting the run that built it** (#762, PR #787) — it fed `coverageScore` the output of `buildSigIndex` and then printed *"100% of source files in context"*. The index deliberately holds more than the token budget admitted, so `doctor` claimed **100% in-context** while the very run that produced that context reported **54%** — two directly contradictory statements about one artifact on disk, and the reason this was a defect rather than a labelling gap. `doctor` now measures the context file and agrees with `--report` exactly: in-context 54% (91/170). `validate` (indexed 98%) and `--health` (readable 100%) still differ, correctly, and now say why

### Changed
- **Four command outputs changed shape** (PR #787) — `validate`, `doctor`, `--health` and `--report` each now print a population label with an explicit numerator and denominator. `doctor`'s figure in particular moves from 100% to the honest in-context number, which will read as a *drop* on first upgrade and is not one: it is the first time that line has measured what it claims. Nine assertions pin both halves — every figure names its population, and the two surfaces claiming the same population must produce identical numbers — each mutation-checked in both directions

---

## [8.51.10] — 2026-09-29

### Fixed
- **`sigmap compare` advertised a bigger lift than the project publishes** (#760, PR #761) — the command whose entire job is *"SigMap vs a baseline"* scored against `randomBaseline` (~16%) and reported a **4.9× lift**, while README, `docs-vp/`, `version.json` and `benchmarks/latest.json` all publish the honest corpus: **86.4% vs 40.8%** against a single-shot grep agent, a **2.12× lift**. The honest corpus exists *precisely because* the random baseline overstates — v8.19 introduced it to stop quoting random-selection lift, and this command was never switched over. Same failure class as #697 (counts drifting across surfaces) and #743 (the measurement certifying its own bug). `compare` now spawns `run-honest-benchmark.mjs --json`, which already emits pure JSON and runs in **~38s against the ~90s** retrieval run it replaces, so the fix is also faster. The output names the baseline (`SigMap vs grep agent`, corpus size) so no reader can mistake which comparison they are looking at
- **The token row beside it was fabricated** (#760, PR #761) — `Avg tokens 93 vs 1,289,556` derived its baseline from `fileCount * 4000`: four thousand tokens per file, **assumed, never measured**, and rendered next to a real signature count as though both were observed. It now reports the measured **95.8% average reduction** from `latest.json`, explicitly labelled as coming from the saved benchmark rather than from this run
- **`compare --json` has never been pipeable** (PR #761) — the progress line used `console.log`, putting a human string on stdout ahead of the machine payload. That is the same defect as #757 one level up: diagnostics on the machine channel. Moved to stderr, so the JSON mode now pipes cleanly into a parser

### Changed
- **`compare`'s claim is now pinned to `latest.json` by test** (PR #761) — a regression test asserts the command's hit@5 pair agrees with the published SSOT *and* that README carries the same two figures, so the command and the project cannot drift apart again. Eleven assertions, each mutation-checked: reverting to the random baseline, or putting progress back on stdout, fails exactly one test
- **The v8.48 CLI audit backlog is closed** — #656, #657, #658, #660 and #661 were each re-verified individually rather than bulk-closed, with the evidence recorded on every issue: weight decay converges 1.5 → 1.138 toward 1.0 (#657); `displayPath` restores original casing so `--impact` renders `src/MyService.js` (#658); `validate` coverage is bounded by construction with stale index entries counted separately (#660); zero implemented subcommands are missing from `--help` (#661); and the `--report --json` over-budget gate fires correctly — `overBudget: true` exits 1 in both JSON and text mode, `exitWithCode()` having replaced the `process.exit(0)` that clobbered it, with three dedicated cases in `test/integration/audit-criticals.test.js` (#656)

---

## [8.51.9] — 2026-09-28

### Fixed
- **`sigmap compare` failed for every user, and made them wait ~90 seconds first** (#757, PR #758) — the command spawns `run-retrieval-benchmark.mjs --compare` and does a strict `JSON.parse` of that process's **entire** stdout, but the payload was emitted at the bottom of the script, *after* the terminal table. So stdout was a box-drawn results table followed by the JSON, the parse died on the leading `─`, and `compare` exited 1 — after running the full 18-repo retrieval benchmark. Both halves were correct; only their **order** was wrong. `--json` had always got this right, emitting and calling `process.exit(0)` before any human output. `--compare` now does the same. Found by smoke-testing the whole CLI surface command by command: **93 of 97 green**, and this was the only genuine defect — the other three were correct refusals reported from the wrong directory (`--diagnose-extractors` needs SigMap's own fixtures and passes 36/36 from the repo root; `scaffold` declines below its confidence floor in a repo with no naming convention, and proposes correctly at 100% consistency when one exists)
- **The first fix for the above broke it differently** (PR #758) — moving the block above the table made it read `avgHit` and `avgRand`, which are accumulated by the loop that *prints* that table, so it became a `ReferenceError` at runtime rather than a parse error at the boundary. The block now derives the same task-weighted averages straight from `results`, with no dependency on the rendering path, and a test pins that it never reaches for those locals again. Exiting early must also not silently stop recording the run, so the benchmark-history append became a parameterised function called on both paths
- **The `compare` consumer now degrades instead of failing outright** (PR #758) — it falls back to the last JSON-looking line on stdout and validates the `{sigmap, baseline}` shape before using it, so a future stray line costs a malformed table rather than a dead command

### Changed
- **Full-surface verification run** — all 20 benchmark and gate scripts executed (matrix, retrieval, quality, task, honest, verify, squeeze, test-discovery, terse, callgraph-boost, callgraph-jvm, centrality-blend, surface-enrichment, mined-expansions, source-roots, retrieval-gate, grounding, cross-suite determinism, validate:llms, check-corpus) — **20/20 pass**. Run without `--save`, so the released v8.51.8 reports were left intact and no published metric moved. Headline figures held: **86.4% vs 40.8% grep (2.12× honest lift)**, test-discovery **F1 98.0%** (P 97.1 / R 98.8), squeeze 73–89% reduction at 100% ground-truth retention, terse 10.8% signature-token reduction

---

## [8.51.8] — 2026-09-28

### Fixed
- **Two of four strategies never told the agent that SigMap exists** (#754, PR #755) — reported as "in per-module mode the sigmap commands are not getting added in the copilot instruction file so the LLM does not pick it up." The always-on primary output is the only file an IDE auto-injects, so a missing `## SigMap commands` block there means the agent never learns the CLI is available. Two independent causes: `runPerModuleStrategy` hand-built its overview and never called `usageBlock()` — the per-module `context-<module>.md` files *did* carry it via `formatOutput`, but those are on-demand, so the one file that is actually injected was the one without it; and `runHotColdStrategy` fell back to a bare HTML comment whenever `hotEntries` was empty, which skipped `formatOutput` and the block with it. That second case is the worst moment to lose it — "nothing changed recently" is exactly when an agent needs telling to run `sigmap ask` rather than concluding the repo has no context at all. `full` and `index` were unaffected throughout. The per-module overview also closed with *"Inject the relevant module file into your IDE context window"*, an instruction only a human can act on; it now points at `sigmap ask`, which spans every module so the agent does not have to pick one
- **`maxTokens` was not honoured as a total — the fixed preamble was never budgeted** (PR #755) — `applyTokenBudget` reserved a hardcoded `max(200, 10%)` for what its own comment called a "~150-token fixed preamble", a literal that had already drifted from the thing it described. Growing the commands block to ~224 tokens therefore pushed a `maxTokens: 500` run to 554. The reserve is now measured from `usageBlock()` directly plus a named constant for the adapter header, markers, coverage line and budget disclosure — measured at 124 tokens, not the 80 first guessed. Both breaches were invisible locally and caught only by CI, because whether the budget overflows depends on how many entries happen to fit, so a guard now measures the **emitted** preamble against what is reserved and fails if reality outgrows it. Measured after the fix: `maxTokens` 500 → 440 emitted, 4000 → 3474

### Changed
- **The commands block is now directive, and names the commands that matter** (#754, PR #755) — it listed four commands out of roughly fifty, passively, in a table an agent reads past. It now opens with **"Run these yourself in the terminal"** and adds the commands that change what an answer costs or whether it is grounded: `sigmap lines <file> :<line>` (read an anchored range instead of a whole file — the single biggest saving available), `sigmap --impact` and `--callers` (blast radius before editing a file or a function), `sigmap verify` (the grounding guard), and `sigmap explain` (why a file is or is not in context). The long-form version of this already shipped in `sigmap skills install`, but that is opt-in; this block is what every agent gets without asking. Cost measured rather than assumed, since it ships in every context file and under `strategy:"index"` the whole always-on file is ~500 tokens: the block grew ~90 → ~224 tokens and **every published metric is unmoved — 95.9% token reduction, 78.6% hit@5, 61.0% task-success proxy, 43.4% prompt reduction**. A guard fails the build if the block exceeds 320 tokens
- **Two committed tests were asserting the wrong thing and are now stricter, not looser** (PR #755) — `adapter-tool-instructions.test.js` pinned `` `sigmap ask "<your question>"` `` verbatim, so rewording a *placeholder* broke a test whose purpose is to check **which commands are published**; it now asserts the command, with new assertions for the directive framing and each added command. And `token-budget.test.js` asserted output ≤ `maxTokens` while leaving `autoMaxTokens` on, so the auto-scaler legitimately raised the real target (4000 → 4536) and the assertion was checking a bound the tool never promised — it held locally and breached in CI at 4083, reading as a regression when it was not. It now pins `autoMaxTokens: false`, matching its own stated intent and the sibling case that had already learned this, and the auto-scaled path keeps its own test against the scaling ceiling

---

## [8.51.7] — 2026-09-28

### Added
- **Declared dependencies now reach the instruction file, for every ecosystem** (#747 follow-up, PR #749) — reported as "only npm projects write about the packages they use". `## versions (installed direct deps)` resolves versions out of `node_modules` and `site-packages`, so it can only ever describe npm and Python: a Maven, Go, Cargo, Gem or Composer project got **nothing**, and an npm project that had not run `npm install` got nothing either. A new `## dependencies (declared — <ecosystems>)` section carries the manifest-declared pins. It is labelled separately rather than merged, because "what the manifest asks for" and "what is installed here" are different claims — and the installed one is the stronger, so it still leads. The heading names the ecosystems it covers, so the claim is checkable rather than implied
- **Java and Kotlin imports appear in the `## deps` import map** (PR #749) — there was no JVM mapping whatsoever, so a file importing jackson produced an empty row while the POM beside it declared jackson. `extractJavaDeps` reduces an import to its package, drops the `java.*`/`javax.*` platform, and handles the static-import form whose trailing member is lowercase and so was not removed by the class rule
- **Prepared releases are tagged automatically on merge to `main`** (#751, PR #752) — pushing the tag was the last manual step of the release flow, and missing it is silent: **v8.51.5 sat untagged with npm serving 8.51.4 while `main` claimed 8.51.5**, and v8.51.6 repeated it a day later. The tag is what triggers `npm-publish.yml` and `release-binaries.yml`, so a missed tag means no release at all. `tag-on-merge.yml` tags a push to `main` only when `package.json` equals the newest `CHANGELOG.md` header and no such tag exists; every other state is a logged no-op, because a half-prepared release must never be published by accident. `SYNC_PAT` is required rather than optional — a tag pushed with `GITHUB_TOKEN` starts no other workflow, so it would leave a tag with no release behind it, strictly worse than not tagging — and the job refuses loudly instead of creating that state

### Fixed
- **Manifests were discovered at the repo ROOT only, so a multi-module build reported nothing** (#747, PR #748) — `collectDependencies` probed `cwd/<manifest>` and never walked, so the normal shape for Java — an aggregator POM whose `<modules>` hold the actual dependencies — reported `pom.xml  root@1.0.0  (0 deps)` with **every declared dependency invisible**. Same for a nested `requirements.txt` or any nested workspace. Now a bounded walk (depth 4, 200 manifests) reports each with its own path. Two things the fix surfaced and had to handle: the walk descended into whatever the repo deliberately excludes — sigmap's own `benchmarks/repos/` holds **43 cloned third-party repos**, and every one of their manifests was being reported as a sigmap dependency — so `findManifests` now reads the project's `exclude` config and `.contextignore` directly, and fixture trees are skipped for the same reason; and sorting the walk alphabetically silently reassigned project identity, because callers pick "the first manifest that has a name", so composer.json's `vendor/app` displaced package.json's `shop`. The sort now follows the order `MANIFESTS` declares, which is both stable and the meaningful precedence
- **`<parent>` shadowed the project's own identity in every Spring Boot POM** (#747, PR #748) — the identity scan took the first `<artifactId>` before `<dependencies>`, which is the parent's whenever one is declared, so the project reported itself as `spring-boot-starter-parent`. Now read from the POM's own coordinates, with the parent used only as the version fallback — Maven's own rule
- **`<dependencyManagement>` entries were counted as dependencies** (#747, PR #748) — those are version constraints, not dependencies. They inflated counts and leaked into `sigmap sbom` as components the project does not depend on
- **Maven scope collapsed to runtime/test, erasing the compile-time distinction** (#747, PR #748) — `provided`, `compile`, `runtime` and `system` all became `runtime`, so lombok at `<scope>provided</scope>` — a compile-time dependency that is **not shipped** — was indistinguishable from one that is. That is exactly the distinction an SBOM consumer needs. Scopes now map faithfully, and `<scope>import</scope>` is dropped, being a BOM pointer rather than a dependency
- **The `## deps` import map dropped every package, showing only internal wiring** (PR #749) — `extractTSDeps` matched only specifiers beginning with `.`, so `require('express')` and `import axios` produced nothing and a JS file's row named its relative imports but never the libraries it depends on. It now collects bare specifiers too (scope preserved, subpath dropped, `node:` and absolute ignored) and lists packages ahead of relative paths, since which libraries a file uses is the scarcer signal
- **`extractLuaDeps` was defined, exported, and dispatched from nowhere** (PR #749) — dead since it was written, so no `.lua` file ever contributed a dependency row. Now wired, with a test asserting it stays reachable
- **Nested types were under-reported or misattributed in Java, Swift and C#** (#741, PR #750) — three languages, three **different** root causes, which is why this could not be one shared patch. In C# the nested type was reported but its members were not: the member scan demanded an explicit `public|internal|protected`, and interface members are implicitly public — Java already drew this distinction via an `implicitPublic` option, and C# now does too. In Swift the type regex was anchored at column 0, so a nested type was never reported *while the member scan matched its methods against the enclosing block*, attributing them to the wrong owner. In Java the same column-0 anchor meant the nested type and its members were both absent — no misattribution, but no surface either. Correcting the reporting without scoping the members produces duplicates, exactly what happened in Kotlin/Scala (#738), so both halves land together and every test asserts zero exact duplicates. Measured on cached repos, 300-file samples: **akka 3,151 → 4,462 (+42%)**, serilog 1,108 → 1,163, alamofire 1,466 → 1,585, spring-petclinic 13 → 14. Duplicate counts are unchanged everywhere — alamofire's 22 are pre-existing anchor-less overload shapes, verified old-vs-new rather than assumed. The committed `test/expected/csharp.txt` recorded `interface IUserRepository  :31-35` with **no members** while the fixture declares two, and `--diagnose-extractors` reported that as a pass: the fifth committed expectation found this cycle asserting a bug was correct, after ruby (#735), kotlin and scala (#738), and the quality-page figures (#694)
- **CI skipped stacked pull requests entirely, leaving them permanently unmergeable** (#751, PR #752) — `ci.yml` filtered `pull_request` to `branches: [develop, main]`, so a PR whose base is another feature branch matched no workflow and ran only the external Snyk check. Required checks could then never be satisfied, so the PR sat blocked with no way to go green until the branch below it merged; #749 and #750 both hit this, and measured across the stack the two feature-based PRs had **zero** `pull_request` runs against #748's one. The filter is gone. The tag-decision logic is shell inside YAML — the kind of code never exercised until it misfires on `main` — so its tests extract that script and run it against real git repos rather than asserting on the text of the workflow; writing them caught two defects in the first draft, that `secrets` is unavailable in a step `if:` (the refusal would never have fired) and that `set -euo pipefail` plus a non-matching `grep` aborts the step (a CHANGELOG with only `[Unreleased]` would have failed every push to `main`)

### Changed
- **Average token reduction 96.1% → 95.9%, and the 0.2pp is the feature** — the new declared-dependencies section adds real content to every context file that has a manifest, so the reduction ratio falls slightly. The drop lands exactly where the two features landed, which is how the attribution was verified rather than assumed: express −1.5, okhttp −1.0, spring-petclinic −0.7, fastify −0.7 (manifest-bearing), serilog −0.5 and vapor −0.5 (the C#/Swift nested-type work), with the two R repos unchanged within noise at +0.1. express's context file now carries a `## dependencies (declared — npm)` block naming 30 package pins that were previously absent entirely. Every other headline metric is unmoved — **hit@5 78.6%, task-success proxy 61.0%, prompts per task 1.61, prompt reduction 43.4%**, and the honest grep pair at 86.4% vs 40.8% (2.12× lift). Worth stating plainly because the direction looks like a regression and is not: the ratio got worse because the artifact got more useful, which is the same trade recorded in v8.51.6 and the reason the retrieval corpus scores the budgeted context file rather than the extractor

---

## [8.51.6] — 2026-09-28

### Fixed
- **Nine extractors truncated, corrupted or dropped declarations at the first `)`** (#695, #696, PRs #739, #740, #742) — `\(([^)]*)\)` stops at the first closing paren, so a nested call in a default, a function-typed parameter or a `)` inside a string default ended the parameter scan early. One root cause, three symptoms: Swift rendered `func f(cb) → Int, n: Int) -> Int` (structurally malformed), C# and PHP silently lost the closing paren, and **C++ dropped whole declarations** — which then became `fake-symbol` false positives in `sigmap verify`, because a symbol that was never indexed cannot be grounded. Kotlin was the sharpest case: `fun f(a: Int = g(1, 2))` rendered `fun f(a, 2)`, a well-formed signature naming a parameter that does not exist. Swift, Dart, Rust, C#, PHP, Ruby, C++, Kotlin and Scala now resolve parameters with the shared balanced scanner (`src/extractors/scan.js`), joining Go and TypeScript/JavaScript. **Every committed happy-path fixture is byte-identical after the migration** — the change is confined to inputs the old scanner mishandled, and `test/adversarial-defects.json` is now empty for all twelve corpus languages
- **A body-less class swallowed the next class's body, hiding it entirely** (#738, PRs #739, #740) — `(?:[^{]*)\{` on the Kotlin and Scala type headers matched NEWLINES, so `data class A(val x: Int)` followed by `class B { … }` reported **A with B's members** and B appeared nowhere. Misattribution rather than truncation: every symbol named is real, just bolted to the wrong owner, which is exactly what `verify` cannot flag. It was live on both committed fixtures — `test/expected/kotlin.txt` recorded `class User :4-14` carrying UserService's methods, and `--diagnose-extractors` reported it as a pass. Measured on the benchmark corpus, the misattribution was hiding **more than half the types**: akka 836 → 2,545, okhttp 413 → 619, kotlinx-coroutines 450 → 670. Fixing the *finding* of nested types then exposed a second defect — a method inside a nested type was emitted under both the outer and the nested owner — so `blankNestedTypeBodies` scopes each member to its real owner; zero duplicate signatures remain across all three repos
- **A PHP declaration sharing its line with `<?php` extracted nothing at all** (#696, PR #742) — the top-level scan was anchored at column 0 and the opening tag occupied it, so `<?php function f($a) { … }` yielded an empty result while the own-line form worked. Common in short helper files, generated stubs and template partials, every symbol in which became a `fake-symbol` false positive. Now `function f($a)  :1-1`
- **Ruby emitted every top-level `def` after a blank line twice — and the test suite asserted that was correct** (#735, PR #736) — the member scan used `/^\s+def/gm`, and `\s` matches **newlines**, so `^\s+` spanned the blank line after an `end` and matched a column-0 `def` as if it were indented; the top-level pass then matched the same declaration again. `test/expected/ruby.txt` contained **both** the phantom indented member and the real entry, so a green 36/36 was ratifying a duplicated signature. Same character-class family as the `^`-anchored class regex closed in v8.51.1
- **Rust lifetimes read as char literals to the mask, dropping the declaration** (#695, PR #742) — `&'db`, `<'_>` and `'static` open a single quote, which `maskCode` treats as a char-literal opener; the mask desynchronised and the balanced reader failed silently. **208 signatures on rust-analyzer**, every one lifetime-annotated. Lifetimes are now blanked on the mask surface only, so the rendered signature keeps them and `'x'` stays a real char literal
- **A deleting comment strip desynchronised every extractor's scan surfaces** (#695, PR #742) — all nine used `replace(/\/\/.*$/gm, '')`, which REMOVES characters, while `maskCode` preserves length; offsets computed on one therefore did not address the other. Every migrated extractor now uses the length-preserving `stripComments`
- **Python's keyword-only `*` marker was dropped** (#702, PR #742) — `def f(a, *, b=2)` rendered `def f(a, b=...)`, implying `b` was positional. The AST tier now emits the bare separator
- **Dart deleted named-parameter groups wholesale** (#695, PR #742) — `replace(/\{[^}]*\}/g, '')` removed `{int b, int Function(int)? cb}` from every signature. That is real API surface; the group is now kept, with defaults dropped at depth 0

### Changed
- **The token budget now guarantees every module a foothold** (#743) — the budget spent itself strictly best-first across the whole repo, so one module could consume all of it. Measured on akka: `akka-stream` took **all 128 surviving slots** while `akka-actor` (192 files) and `akka-cluster` (28 files) got **zero** — two of three configured `srcDirs` rendered invisible. Completer extraction makes this strictly worse rather than better, because more signatures per file means the leading module exhausts the budget sooner; the nine-extractor work above briefly dropped measured hit@5 to 75.3% for exactly that reason, entirely from akka (1.0 → 0.4). The extraction was right and the drop order was wrong. A bounded per-module floor (24 files, capped at 60% of the budget) now runs before the global best-first pass, so a module can be thinned but never erased, and the first file of every module is always offered. A **single-module repo is byte-identical to before**, so only genuinely multi-module repos change. Two weaker designs were implemented and measured first and are recorded in the code so they are not re-attempted: equal round-robin recovered akka but cost rails (1.0 → 0.8) and gin (1.0 → 0.875), and strictly proportional share was worse than doing nothing (akka 0.4 → 0.2, rails 1.0 → 0.6). With the floor in place every headline metric returns to its pre-migration value while keeping the extractor improvements — **hit@5 78.6%, task-success proxy 61.0%, prompt reduction 43.4%** — and the honest grep pair was unaffected throughout at 86.4% vs 40.8% (2.12× lift). Worth naming because it will recur: the retrieval corpus scores the **budgeted context file**, so a completeness gain can lower a published number while improving the product
- **Rust extraction excludes code embedded in string literals** (#695, PR #742) — a consequence of moving to `maskCode`: declarations living inside `r##"…"##` test-fixture strings are no longer extracted as if real. rust-analyzer reads 5,514 → 5,502 signatures, and the 12 removed were phantom entries for functions the crate does not expose

---

## [8.51.5] — 2026-09-27

### Added
- **An adversarial extractor fixture corpus, with a defect ledger** (#702, PR #736) — `--diagnose-extractors` reported **36 fixtures, 36 pass, 0 fail** while ten languages corrupt, truncate or drop declarations on shapes that appear in ordinary code. The corpus was broad (one per language) but happy-path only, so it could not detect corruption — and it is the evidence cited for the tier labels in `KNOWN_LIMITATIONS.md`. `test/fixtures-adversarial/` now exercises 12 languages against nested calls in defaults, closure/function-typed parameters, nested generics, `)` inside string defaults, collection defaults and trailing commas; `test/expected-adversarial/` snapshots what each produces **today**; and `test/adversarial-defects.json` records which snapshot lines are wrong, the correct signature, and the owning issue. The ledger is load-bearing in both directions — behaviour drifting without a ledger update fails, and *fixing* a language also fails, which forces the entry out — so `defects: []` is a positive claim rather than absent testing. Measured, this corrects #695's own table: **Python is fine** via the AST tier (`def f(a, b=...)`; only the regex fallback drops it), and **Rust and C# carry defects #695 never measured** — Rust's `->`→`→` substitution fires on the *closure* arrow, so the return type is stated twice in two notations. `go` and `java` are clean controls, which is exactly what the shared balanced scanner buys the other eight
- **`sigmap gain --models`** (#665, PR #734) — thanks @AJambla — lists the known pricing model keys and their per-MTok rates, so a name can be checked before it is used

### Fixed
- **`gain --model <typo>` silently priced with the default model** (#665, PR #734) — thanks @AJambla — `resolvePrice()` mapped any unknown model key to `claude-sonnet` and the dashboard printed the resulting dollar figures with no notice, so a typo like `gpt4o` looked like a valid quote. It now returns `requested` + `fallback`, the gain handler emits one stderr line naming the requested model, the model actually used and its rate, and `gain --models` lists the alternatives. Exit code and dashboard output are unchanged — the fallback is **disclosed, not removed**, which is the right call for a figure someone may already be quoting
- **Ruby emitted every top-level `def` after a blank line twice — and the test suite asserted that was correct** (#735, PR #736) — `src/extractors/ruby.js` scanned class members with `/^\s+def/gm`, and `\s` matches **newlines**, so `^\s+` spanned the blank line after an `end` and matched a column-0 `def` as if it were indented; the top-level pass then matched the same declaration again. The committed `test/expected/ruby.txt` contained **both** the phantom indented member and the real top-level entry, so `--diagnose-extractors` reported a green 36/36 while ratifying a duplicated signature. Same class as the `^`-anchored class regex closed in v8.51.1 — a character class meant to express "indentation" that also matched line breaks. Now `/^[ \t]+def/gm`, the expectation is corrected, and a guard fails any committed expectation containing a duplicate signature
- **Published language/extractor/MCP-tool counts drifted wherever `sync-metrics` did not reach** (#697, #698, PR #733) — `sync-metrics.mjs` wrote only `version.json` and `README.md`, so the `docs-vp/` site that actually deploys to sigmap.io was hand-maintained: `languages.md` stated **31** in both of its SEO `content:` meta lines and **36** in its body, on one page, and `repomix.md` said 29. The SEO lines are what search results and social cards render. Markers cannot fix that half — an HTML comment inside a YAML `content: "…"` string is emitted verbatim into the rendered `<meta>` tag — so `scripts/check-doc-counts.mjs` classifies every occurrence instead: **canonical** (must equal `version.json`), **exempt** (a different metric sharing the noun, with the reason recorded — `17 languages` is the source-root resolver's coverage, `13` is what the benchmark repos span), or **historical** (frozen roadmap rows). Anything matching none of the three fails as unclassified, so a new count cannot quietly become the next 31-vs-36. Wired into `check:metrics`, with `npm run fix:doc-counts` to rewrite drift
- **The README promised a line anchor for every symbol; five languages emit none** (#697, PR #733) — measured, Ruby, R, Lua, Elixir and C/C++ carry no `:start-end` anchors while JavaScript and Go do, and `KNOWN_LIMITATIONS.md` said so in its Tier-3 row while the README claimed the opposite. The claim is now scoped to the AST and anchored-regex tiers and points at the limitations page, with a test that re-measures real extractor output so it cannot drift back into an absolute. The tier table also named **none** of R, Lua, Elixir or Astro; all four are now placed, and Astro sits in **Tier 2, not Tier 3** — measured, its frontmatter script routes through the TS/JS path and does carry anchors

---

## [8.51.4] — 2026-09-26

### Fixed
- **The quality benchmark counted R as zero and published it as "0% grounding"** (#694, PR #731) — `countGroundedSymbols` tested every line of generated context against a hardcoded keyword-prefix allowlist (`function `, `class `, `def `, `fun `, `struct `, … plus a `→` return-arrow fallback), so any language whose signature begins with the **identifier** rather than a keyword matched nothing and counted as zero. R is the worst case: its signatures are shaped `name <- function(args)`, so ggplot2 counted **1** grounded symbol against **964** real signature lines — a 964× undercount, published as 0% grounding for a language the project markets as a headline capability, with a dedicated `benchmarks/R_LANGUAGE_BENCHMARKS.md` and an `r-language.test.js` in `npm test`. The generated context already delimits signatures as fenced blocks under `### <file>` headers, so counting non-empty lines inside those fences is language-agnostic and cannot silently read as zero when a new extractor lands. Three more repos were wrong the same way — **ggplot2 1 → 964 (0% → 51%)**, **shiny 0 → 548 (0% → 41%)**, **dplyr 2 → 517 (0% → 71%)**, **svelte 380 → 1108 (17% → 50%)**, vue-core 244 → 666, spring-petclinic 59 → 361 — moving the aggregate from 9,544 grounded / 57,290 dark to **15,674 / 51,183**. The counter is extracted to `scripts/lib/signature-count.mjs` so it is unit-testable; the benchmark script executes on import
- **`groundingPct` could exceed 100%** (#694, PR #731) — the ratio divides by `estimatedRawSymbols`, a `rawTokens / 200` **heuristic**, so a repo whose measured signature count beat the estimate printed an impossible percentage; okhttp published **114%**. When that happens the estimate is what is wrong, not the measurement, so the ratio is clamped, the row is flagged `estimateReliable: false`, and it is excluded from the reported average **with the exclusion and both counts printed** rather than silently dropped (`axios 183 > 161`, `okhttp 179 > 156` — 2 of 21 repos once the counting is correct). Same class as the `validate` coverage-above-100% bug closed in v8.49.2
- **A zero that coexists with a non-empty context now fails the suite** (#694, PR #731) — the R undercount published for months because nothing asserted that a repo with a full context file must count more than zero signatures. The suite now exits 1 and names the repo instead of writing the number into `quality.json` and the public benchmark page. `contextLines` is measured **inside** the hermetic wrapper alongside the signature count, since reading the file afterwards would measure the artifact the wrapper just restored (#706)

---

## [8.51.3] — 2026-09-26

### Fixed
- **Benchmark suites rewrote the shared corpus they were supposed to only read** (#706, PR #729) — `benchmarks/repos/*` is shared state, and `run-honest-benchmark` never regenerates: it reads each repo's context AS-IS via `runner.buildSigIndex`. So any suite that regenerated a repo and left the result on disk silently decided what every later suite measured — the headline hit@5 depended on which suite ran last, which is the exact opposite of the reproducibility the project claims. Two earlier fixes each closed only half the hole: #522 restored `gen-context.config.json` but not the generated context, and #480 restored the markdown adapters but omitted **`.context/`** — the directory holding `sig-index.json`, which is precisely what `ranker.buildSigIndex` reads ([`ranker.js:622`](https://github.com/manojmallick/sigmap/blob/main/src/retrieval/ranker.js#L622)). A function named `measureGroundingHermetic` therefore still rewrote the retrieval index on every call. Separately, `run-benchmark.mjs` restored nothing at all and generated with whatever config happened to be on disk, overwriting the canonical contexts with a **default** config. Measured on the 43-repo corpus: one pre-fix quality-suite run rewrote **42 of 86** tracked artifacts; after this change a full `--cross-suite` determinism run leaves all 86 byte-identical. New `scripts/lib/shared-repo-context.mjs` owns the whole artifact set (adapters + config + `.context/`) and the shared override table in one primitive that restores in a `finally`, so a throwing measure step cannot leak either; `run-quality-benchmark.mjs`, `run-benchmark.mjs` and `run-hallucination-benchmark.mjs` all regenerate through it and their hand-rolled restores are gone. Note that the `86.4% → 89.6%` swing reported in #706 **no longer reproduces on v8.51.2** — source-root auto-detection improved in v8.51.0, so several per-repo overrides are now redundant and the leak happens not to move the score today; the structural defect was still live, and the new guards assert **artifact bytes rather than a score** precisely because a score-based guard is what let #522 regress unnoticed
- **The determinism gate existed, worked, and nothing ran it** (#706, PR #729) — `scripts/check-benchmark-determinism.mjs` correctly detects cross-suite skew and `package.json` exposed it as `validate:benchmark-determinism`, but no workflow invoked it, which is why #522 could regress silently. A new `.github/workflows/benchmark-determinism.yml` runs the cross-suite gate on PRs touching `scripts/` or `benchmarks/`, and the corpus-free artifact-level guard now runs on **every** PR via the existing integration suite. The gate also stops reporting a missing corpus as a determinism failure: with no cached repos it prints an explicit SKIP and exits 0, because a false red is as corrosive to a trust claim as a false green

---

## [8.51.2] — 2026-09-25

### Added
- **A docs-nav guard that fails when a guide page has no sidebar entry** (#700, PR #724) — thanks @tunglambk — `docs-vp/guide/methodology.md` built and deployed, but no entry in `docs-vp/.vitepress/config.mts` pointed at it, so the page explaining how the benchmarks are produced was reachable only by typing the URL; the existing docs check only proved the site compiled. `test/integration/sidebar-coverage.test.js` derives the sidebar links from the config and the pages from disk, then asserts both directions, so a new page must be linked and a renamed one can't leave a dead link. Methodology is now in the Benchmarks sidebar group and cross-linked from all five benchmark pages, and the links that said "methodology" while pointing at the benchmark overview (`README.md`, `how-i-built-sigmap.md`, `local-llms.md`) now point at the page itself

### Fixed
- **The Python AST extractor never ran outside its own unit tests** (#693, PR #726) — thanks @rudi193-cmd — `python_ast.py` existed, was tested, and was documented in `KNOWN_LIMITATIONS.md` as Tier 1 ("Native CPython AST parse … when `python3` is on PATH"), but nothing in the shipped pipeline ever passed it a file path, so every Python file in production fell through to the Tier-2 regex tier. `extractFile` now threads the path to every extractor, and `python_ast.py` resolves from both the dev and packaged layouts. **This changes Python signature output where `python3` is available** — the tiers differ in ordering, in `self`, in `opts=...` versus `opts`, and in the `*` keyword marker — which is the documented Tier-1 behaviour finally taking effect rather than a new divergence. A repo built on a machine without `python3` still gets the regex tier, as the limitations table has always stated. Resolving this against v8.50.0's path-based pipeline routing needed care: passing the path to every extractor is what activates the AST tier, but gating it on `fs.existsSync` and falling back to `undefined` would have broken location-based routing for in-memory content, so the fallback is the original path string — `tryNativeExtract` returns `null` for a path it cannot read, so Python degrades to regex on its own
- **The two Python tiers disagreed on the implicit receiver** (follow-up to #693) — the regex tier has always filtered a leading `self`/`cls` ([`python.js:263`](https://github.com/manojmallick/sigmap/blob/main/src/extractors/python.js#L263)); the AST tier emitted it. Activating the AST tier in production surfaced the divergence immediately: **233 of flask's 235 methods** carried a receiver that conveys nothing, costing ~3% of Python signature bytes and making the same file extract differently depending on whether `python3` was installed. This is the same shape as the TS/JS accessor asymmetry closed in v8.51.1 — two code paths for one language, diverging because nothing compared them. The receiver is now dropped by POSITION AND NAME, so a `@staticmethod`'s real first argument and a parameter genuinely named `self` further along both survive, and defaults stay aligned. Seven tests now compare the tiers directly: same symbols, same parameter conventions, with the AST tier still carrying the type annotations that justify its token cost
- **Willow adapter payload and docs** (PR #726) — thanks @rudi193-cmd — `knowledge_ingest` now sends a `content` field, and the docs point at [willow-memory/willow-mcp](https://github.com/willow-memory/willow-mcp)
- **`cli.md` understated what `sync` writes** (#700, PR #724) — thanks @tunglambk — the `sync` section listed `llm.txt` and `llms.txt` and stopped its example after `llm.txt`, but the command also writes `llm-full.txt` and reports four files. The section now matches what the command actually prints. The `explain` section is also explicit about its three exclusion reasons — `.contextignore`, `srcDirs`, and an extractor that returned no signatures — and notes that it doesn't model the token budget
- **Config reference: dead keys removed, every `DEFAULTS` key documented, drift gated** (#708, PR #725) — thanks @tunglambk — `docs-vp/guide/config.md` documented `enrichTodos`, `enrichChanges` and `enrichCoverage`, none of which exists in `src/`, `packages/` or `gen-context.js`; `loadConfig` drops them as unknown keys, so the copy-paste sample config silently did nothing. Checking every key against `src/config/defaults.js` and its consumer also caught `outputPath` (the key is `output`), `retrieval.preset` (read by nothing) and `gainTracking` (dropped as unknown before `isTrackingEnabled` sees it), and found eleven keys the page omitted — `todos`, `changes`, `changesCommits`, `maxSigsPerFile`, `depMap`, `routing`, `impactRadius`, `format`, `exclude`, `tracking` and `impact.depth`. Three `DEFAULTS`-only keys are now listed with a factual note that nothing reads them (`adapters`, `mcp.autoRegister`, `impact.includeSigs`), so the table covers `DEFAULTS` exactly. New `test/integration/config-docs.test.js` derives the documented keys from the page's own tables and the accepted keys from `DEFAULTS`, fails on drift in either direction or on a sample block that uses an unknown key, and checks each documented default against `DEFAULTS` too — skipping abbreviated (`…`) and prose cells — which caught `diffPriority` (`false` → `true`), `srcDirs` (three of 42 entries shown as if the whole list) and `testDirs` (wrong order); `version.json`'s derived test count is synced to 173

---

## [8.51.1] — 2026-09-25

### Fixed
- **Mixin-composed classes were dropped entirely — 34% of a Lit codebase** (reported against [ing-bank/lion](https://github.com/ing-bank/lion)) — the class regex matched the heritage clause inline, `class (\w+)(?:\s+extends\s+([\w.]+))?\s*\{`, which cannot match a **call expression**. `extends LocalizeMixin(LitElement)` — the idiomatic Lit/web-component composition — failed the extends branch, and because that branch was optional the fallback needed `{` immediately after the class name and failed too. The result was not a missing `extends` annotation: the **entire class vanished** — no class line, no methods, nothing. On lion that was **111 of 326 classes (34%)**, including `LionProgressIndicator`, which extracted zero signatures despite being a plain, well-formed component. Both extractors now walk to the body brace with a bounded, depth-aware scan instead of matching the heritage inline, so any superclass expression resolves — including nested chains like `A(B(C(LitElement)))`. Measured on lion: **517 → 597 files, 797 → 1,017 symbols**, with 129 mixin compositions now visible
- **Indented classes were dropped** (same report) — the class regex was `^`-anchored with no allowance for leading whitespace, so a class had to start at column 0. That silently excluded the mixin-factory form every web-component library uses (`const Impl = superclass => class SlotMixin extends superclass { … }`), where the class sits indented on its own line. lion's `SlotMixin`, `ScopedElementsMixin` and friends now extract their members
- **TypeScript lost every `get`/`set` accessor** (found while fixing the above) — `javascript.js` had always carried `get`/`set` in its member-modifier list and `typescript.js` had not, so a TS class silently shed its accessors while the JS extractor kept them. That asymmetry is how the gap survived, and it matters most exactly where it was found: in a Lit component, `static get properties()` **is** the reactive surface. A test now pins that the two extractors agree on which members a class has

### Added
- **Source-root coverage gate** (`npm run validate:source-roots`) — source-root detection can return almost nothing while every existing gate still passes, which has now happened twice: the CI extractor was inert through a whole release, and multi-module JVM layouts indexed 4 files of 596 for far longer. Neither was caught, for the reason the JVM call-graph gate already documents about itself — the gated retrieval corpus is JavaScript and measures *ranking* over an index it assumes is populated. A ranker scores what it is given; it cannot report what detection never handed it. The gate asserts the input side directly: per repo, how many source files detection reaches out of how many exist. A 5% floor catches a collapse even if the baseline were recorded while broken (pre-fix okhttp reached 1.1%, akka 2.3%), and a 10%-tolerance baseline catches narrower regressions that stay above it (retrofit, 35 files against 196). Skips when `benchmarks/repos` is absent — every CI run — so 8 hermetic tests cover the guard itself
- **Known gap recorded, not fixed** — the gate's first real run found kotlinx-coroutines reaching ~10%: it uses a flat multiplatform layout (`<module>/<target>/src`, e.g. `kotlinx-coroutines-core/common/src`) rather than the `src/<sourceSet>/<lang>` form v8.51.0 covers. Recorded in the committed baseline so it cannot silently worsen

---

## [8.51.0] — 2026-09-25

### Fixed
- **Multi-module JVM projects indexed almost nothing** (PR #721) — a standard Gradle/Maven/sbt build keeps its code under `<module>/src/main/<lang>`, but the root-level candidate scan never reached it: `_countSourceFiles` looks two levels deep and the source sits at four, so every module scored 0 and the only survivor was whatever dir happened to hold a manifest. Measured before the fix: **okhttp indexed 4 files of 596, akka 29 of 2,651** — on the layout that covers a large share of the Java/Kotlin/Scala world. Module source sets are now enumerated directly, and the six-root cap (tuned for JS layouts, where six is generous) is lifted only for these builds, since one root per module is the correct answer rather than over-detection. Detection is **structural** — two or more module source dirs on disk — with Gradle `include`, Maven `<modules>` and sbt `lazy val … = project` as secondary signals, so a build file declaring modules that are not present cannot mislead it
- **Kotlin Multiplatform source sets were invisible** (PR #721) — everything assumed the source set is called `main`, which has not been true of Kotlin for years. okhttp's core module keeps 307 files under `okhttp/src/jvmMain/kotlin` and `src/androidMain/kotlin`, none of which matched. Source sets are now discovered rather than assumed, so `commonMain`, `jvmMain`, `androidMain`, `nativeMain` and custom sets are all found; anything test-shaped (`src/test`, `commonTest`, `androidHostTest`) is excluded, because test files are indexed by their own pass and must not become source roots
- **`JVM_PATH_PATTERN` was anchored to the repo root** (PR #721) — it matched `src/main/java` but not `<module>/src/main/java`, so it also silently withheld its +5.0 score from the `packages/<pkg>/src/main/java` candidates the monorepo branch had been enumerating all along

### Changed
- **Measured effect across 15 real repos** (PR #721) — okhttp 4 → 326 files, akka 29 → 582, retrofit 571 → 697, kotlinx-coroutines 40 → 90, gson 244 → 265. The nine non-JVM-multi-module repos in the same sweep (express, fastapi, httpx, laravel, clap, cobra, sidekiq, dio, upickle) scanned an **identical** file count before and after, so the change is confined to the layout it targets

---

## [8.50.1] — 2026-09-25

### Fixed
- **Three dependency-inventory defects found by field-testing against 10 real repos** (PR #719) — none crashed; all three put wrong rows into an SBOM, which is precisely the failure mode the "no CVE feed" decision exists to avoid. **(1) PEP 508 environment markers produced phantom packages** — httpx declares `"brotli; platform_python_implementation == 'CPython'"`, and a naive quoted-string sweep split it at the *inner* quotes and reported **`CPython` as a dependency**; `pkg:pypi/CPython` would have reached a scanner as a real component. TOML array strings are now matched by the outer quote style, and the `;` marker is stripped before the requirement is parsed. **(2) Composer platform constraints were emitted as components** — laravel produced 10 rows (`php`, `ext-mbstring`, `composer-runtime-api`, …) with no purl, because they have no registry entry; they stay in the inventory, where the PHP version bound is useful grounding, but are flagged and excluded from the SBOM. **(3) Wildcard versions were pinned** — dio's `cli_util: any` became `pkg:pub/cli_util@any`; a version must now contain a digit, so `any`/`latest`/`*` resolve to unversioned. Across all 10 repos the SBOM now emits **0 unresolvable and 0 wildcard components**
- **Gradle did not resolve its own version variables** (PR #719) — Maven `${property}` placeholders were resolved from the start, but the Gradle path left `"org.webjars.npm:bootstrap:${webjarsBootstrapVersion}"` carrying a literal placeholder as its version — the same uselessness the Maven resolution exists to prevent. `ext.NAME = "v"`, `def NAME = "v"`, `ext { }` blocks and `gradle.properties` are now resolved, in both `${name}` and bare `$name` form; an unknown variable stays literal rather than resolving to something wrong, and is never pinned. On spring-petclinic this takes the unresolved count to zero. (The version-catalog path was already correct: okhttp resolves 85/85 through `version.ref`.)
- **`strategy: "index"` overstated its own saving by up to 3x** (PR #719) — the reported figure compared the stub against the **uncapped** retrieval index, but `full` applies a token budget and never emits all of it. On fastapi that claimed ~64,667 tokens/turn where `full` actually emits ~19,910. Capping at the budget ceiling still overshot by ~26%, because the budget is a ceiling rather than an outcome, so the same `applyTokenBudget` pass `full` would run is now run and measured. The figure is now conservative — it counts the signature payload, not the usage/deps sections `full` also emits — and reports the basis inline (`~N after its budget`). Separately, a repo whose whole dump is smaller than stub + one query is now told that its **first** answer is cheaper under `full` even though every later turn is cheaper under `index`; reporting only the per-turn saving implied a first-turn win that is not there (measured on express: full 1,374 vs stub 537 + query 1,094)

- **The CI/pipeline extractor was correct but unreachable through `generate`** (PR #717 follow-up) — v8.50.0 shipped `src/extractors/pipeline.js` and wired it into `langFor`, but not into **file discovery**. `.github/workflows/` is a root dotdir: it is never in `srcDirs`, never auto-detected as a source root, and therefore never walked — so the generate pipeline never handed a workflow to the extractor. The extractor passed 29 direct tests while the feature did nothing in real use: on a repo with `src/` and `.github/workflows/ci.yml`, `sigmap ask "where does deploy happen"` returned **no workflow signatures at all** — the exact question the feature was built to answer. The fixture that made the tests pass lives under `test/fixtures/.github/workflows/`, which is reachable only because `collectTestEntries` sweeps `test/`, and that masked the gap. `collectPipelineEntries` now walks the CI locations (`.github`/`.gitea`/`.forgejo` workflow dirs, `.circleci`, `.woodpecker`, and the repo root for the single-file forms) and indexes anything the extractor's own `platformFor` claims, so routing cannot drift from `langFor`. Same contract as test files: **indexed so `sigmap ask` reaches them, never rendered into the prompt artifact**, so the generated context file stays byte-identical for anyone who was not asking for this. Five end-to-end tests now drive the CLI rather than the extractor — three of them fail against v8.50.0

---

## [8.50.0] — 2026-09-24

### Added
- **Semantic CI/pipeline extractor** (#3, PR #717) — the generic YAML scanner reduced a GitHub Actions workflow to four lines: `keys: [name, on, jobs]` plus one `job: <id>` each, with **no triggers, no runner, no steps, no `needs`, no secrets and no line anchors**. That answers none of the questions actually asked of a pipeline file — what runs on a PR, where deploy happens, which secrets release needs, why publish did not fire. `src/extractors/pipeline.js` parses these files structurally and emits semantic signatures with real `:start-end` anchors, so `sigmap lines` can jump straight to a job. Covers GitHub Actions (plus Gitea/Forgejo, same schema), composite `action.yml`, GitLab CI, CircleCI, Azure Pipelines, Bitbucket, Drone/Woodpecker, Docker Compose and Jenkinsfile. On the committed fixture: **4 flat keys → 9 anchored semantic lines** carrying triggers, runner, `needs`, `if` and the real commands. Zero-dependency by constraint — `scanYaml` is a small indentation-aware line scanner, not a YAML library; block scalars are skipped wholesale so shell bodies never parse as structure, and malformed input degrades to no signatures rather than throwing mid-build. Routing is by **path**, ahead of the extension map (`.github/workflows/ci.yml` is a workflow first and YAML second; `Jenkinsfile` has no extension at all), with a narrow content sniff in `yaml.js` for workflows vendored outside their conventional location. This also collapses the duplicate CI parsing `yaml.js` and `src/map/build-ci.js` had both been doing
- **Real dependency coordinates across nine ecosystems** (#2a, PR #717) — `config-manifest.js` detected manifests but extracted almost nothing from most of them: `pom.xml (maven) | present`, `requirements.txt (python) | present`. "Present" names a file without naming a single package or version, which is not grounding. `src/deps/inventory.js` reads **declared** dependencies out of the manifests themselves, so it works on a checkout that has never been installed: npm (all four scopes), `requirements.txt`, `pyproject.toml` (PEP 621 and Poetry), `pom.xml`, `build.gradle(.kts)`, Gradle version catalogs, `go.mod`, `Cargo.toml`, `Gemfile`, `composer.json`, `*.csproj` and `pubspec.yaml`. Two details carry the value: Maven `${property}` placeholders resolve against the POM's own `<properties>` (an unresolved `${jackson.version}` is exactly as useless as the "present" it replaces), and when a lockfile is present the **exact locked version wins over the declared range** — `^5.1.0` is not what the code runs against, and a model grounded on the wrong major writes the wrong API. TOML sections are split by a real table walker rather than a regex lookahead, because JavaScript has no `\Z` anchor and the obvious `(?=^\[|\Z)` fails to terminate the *last* table in a file — which is where `[dependencies.x]` and `[libraries]` usually live
- **`strategy: "index"` — always-on map, signatures on demand** (#1a, PR #717) — under `full`, the generated context file carries the whole budgeted signature dump and every adapter auto-injects it: **~13,900 tokens on this repo, paid on every session before a single question is asked**. That does not merely cost tokens, it *suppresses retrieval* — an agent already holding a superset of what `sigmap ask` would return is correct not to call it, so the push artifact was out-competing the pull path it exists to feed. The new strategy keeps the always-on file to a map (how to retrieve, module rollup, entry points, direct-dependency version pins) and leaves every signature in `.context/sig-index.json`, which `sigmap ask` already reads and no adapter injects. Measured on this repo: always-on **55,567 B (~13,892 tok) → 1,510 B (~377 tok)**, and a first answer **~13,892 tok → ~1,385 tok** (stub plus one `ask`). The retrieval index is written before the strategy branch for every strategy, so switching changes only *where* signatures are injected and never what retrieval can reach — pinned by a test asserting the index is byte-identical under `index` and `full`. **Ships opt-in:** `full` remains the default and the repo's own config still uses it, both pinned by tests; a default flip belongs in v9 behind a published before/after, not in a minor release
- **`sigmap sbom` — deterministic CycloneDX 1.5 export** (#2c', PR #717) — the ask behind this was "flag CVEs in my dependencies", and SigMap deliberately does **not** do that: a network-sourced vulnerability section would make two runs on the same commit disagree, contaminating the byte-reproducibility claim for every artifact SigMap produces; a stale or wrong CVE claim is worse than no claim and would mean owning a vulnerability feed forever; and osv-scanner, Dependabot, Trivy and `npm audit` already do it well and free. So SigMap emits the one thing those scanners need and cannot derive from a signature map — a complete component list: `sigmap sbom --out sbom.json && osv-scanner --sbom sbom.json`. Correct purls per ecosystem (maven splits groupId/artifactId into namespace + name, Go keeps its slash-separated module path and `v` prefix, npm scopes percent-encode the `@`). `serialNumber` and `metadata.timestamp` are optional in the spec and are **omitted** — both would vary run to run — and components sort by `bom-ref`, so output is byte-identical across runs
- **`sigmap deps`** (#2a, PR #717) — lists the same inventory for humans, grouped by ecosystem, marking which versions came from a lockfile (`--json`, `--runtime`). It states plainly that vulnerability scanning is out of scope and names what to pipe into instead, so the boundary is visible at the point of use rather than only in docs

### Changed
- **Extractor resolution understands paths, not just extensions** (PR #717) — `langFor` now routes CI/pipeline definitions by path before consulting `EXT_MAP`. Resolution stays single-source (#591): this is a path rule inside the one dispatcher, not a second extension map. The test harnesses that derive coverage from fixture filenames — `test/run.js`, `extractor-fixture-coverage`, `extractor-reachability` and `--diagnose-extractors` — now key fixtures by **relative path** so a path-routed extractor is exercised where it actually resolves, with the walk restricted to routing directories so the sample projects under `r-package/` and `binary-smoke/` are not mistaken for language snapshots
- **The generate summary no longer overclaims under `index`** (PR #717) — reporting a headline token-reduction percentage without saying the signatures merely moved would be an overclaim, so the summary now states they live in `.context/sig-index.json` and are pulled by `sigmap ask`. Relatedly, below the crossover (~400 tokens of signatures) the stub's fixed overhead costs *more* than inlining everything; those repos are told `strategy:"full" is cheaper here` rather than shown a saving of zero
- **SBOM versions derived from a range are labelled as inferred** (PR #717) — where a manifest declares a range rather than a pin, the lower bound is used (over-reporting rather than under-reporting against a vulnerability database) and the component carries `sigmap:versionInferred: lower-bound-of-range` with the original spec preserved in `sigmap:versionSpec`. `sigmap sbom` reports pinned-vs-inferred counts on stderr so callers can state how precise a scan result actually is
- **`config-manifest` renders coordinates instead of presence** (#2a, PR #717) — `PROJECT_MAP.md`'s manifest table now shows project identity and per-scope dependency counts per manifest, plus a direct-dependency pin list, replacing the bare `present` flag. Pins render in each ecosystem's own requirement syntax (`requests==2.31.0`, not `requests@==2.31.0`)

---

## [8.49.2] — 2026-09-16

### Fixed
- **A typo'd subcommand silently rewrote your context files** (#655, PR #710) — an unrecognized first argument fell through all 37 `args[0] === '…'` dispatch branches onto the **default generate path**, rewriting `AGENTS.md`, `CLAUDE.md`, `.github/copilot-instructions.md` and `.github/gemini-context.md` in the cwd and exiting 0. `sigmap bench` and `sigmap impact src/file.js` (the form some docs advertised — the real flag is `--impact`) both triggered it, so a typo was an unintended write with no warning. The CLI now carries a `KNOWN_COMMANDS` vocabulary and rejects an unrecognized bare word **before any dispatch**, exiting 1 with a zero-dependency levenshtein-2 suggestion (`unknown command 'asl' — Did you mean 'ask'?`); `bench` is gated on the `--submit` it always required. Bare invocation and every flag form are byte-identical to before
- **`--report --json` never fired its documented CI exit gate** (#656, PR #710) — the help text and docs promise "exits 1 if over budget" so pipelines can fail fast, but the report path set `process.exitCode = 1` and the dispatch tail's unconditional `process.exit(0)` clobbered it: the JSON said `overBudget: true` and the process exited 0, so **every CI job trusting that contract was silently green**. The gate now covers both renderings — text `--report` shares the semantics rather than only printing a warning — and report paths exit through a new `exitWithCode()` helper. `process.exitCode` is assigned in exactly one place, so no other dispatch path can lose a non-zero code
- **`learn` weight decay converged on 0 instead of the documented 1.0** (#657, PR #710) — maintenance decay multiplied every stored weight by `DECAY`, so `w * DECAY` trended to zero (floor-clamped at 0.30): penalties deepened forever and boosts eventually crossed below 1.0 into penalty territory, the opposite of what `sigmap weights` documents. Measured before the fix: a file penalized to 0.9 reached 0.696 after five unrelated `learn` calls. Decay is now `BASELINE + (w - BASELINE) * DECAY`, converging on neutral from both directions, and entries within `NEUTRAL_EPSILON` of 1.0 are pruned so `.context/weights.json` stops accumulating decayed-out noise. This also unblocks cross-session failure learning (G10), where a persistent store would have amplified the drift
- **`--impact` and `plan` mangled paths on every macOS checkout** (#658, PR #710) — dependency-graph node keys are lowercased for case-insensitive matching, so `path.relative(cwd, key)` found no common prefix against a real-case `cwd` and climbed to the filesystem root: `--impact` printed `../../../../-users-manojmallick-sigmap/…/src/scorer.js` in both human and `--json` output, and `plan` rendered `src/userservice.js` for `src/userService.js`. The BFS results were always correct — only rendering was broken. Graphs now carry a `realPaths` map (graph key → original-case path) and every display surface renders through one `displayPath()` helper in `src/graph/path-key.js`, the module that already owned the key convention. Swept: `--impact` human + JSON, `plan` impact radius, and the `wiki` hub/entry-point tables. Graph identity is unchanged, so dep/impact matching stays case-insensitive
- **`compare` burned ~30–60s and then crashed outside this repo** (#659, PR #711) — the handler unconditionally spawned the install-dir-anchored 21-repo retrieval benchmark, but neither `scripts/run-retrieval-benchmark.mjs` nor `benchmarks/tasks/` ships in the npm package, so from any installed copy it spawned the full matrix and died on `Could not parse benchmark output`. It now probes for both before spawning anything and falls back to the user's own `.context/benchmark-history.ndjson` — the same store `share` reads — so `compare` still gives real before/after numbers in any repo, reading only from cwd and writing nothing. ~30–60s and exit 1 becomes ~140ms and exit 0. Inside the source checkout the live comparison is unchanged
- **`validate` reported coverage above 100%** (#660, PR #711) — coverage was `sigIndex.size / fileList.length`, where numerator and denominator are different populations: the persisted index can hold files the current config no longer scopes (deletions, `srcDirs` changes, a different strategy). This repo reported **218%**, at which point the number means nothing. Coverage is now the intersection over the in-scope list — ≤ 100% by construction — and the two residuals are surfaced separately because they say different things: `notIndexed` is missing context, `staleEntries` is a stale index. The same repo now reports 98% (170/174) with 210 stale entries called out
- **Twelve shipped commands were missing from `--help`** (#661, PR #711) — `ask`, `compare`, `explain`, `history`, `judge`, `plan`, `roots`, `run`, `share`, `suggest-profile`, `sync` and `bench --submit` all dispatched but were undocumented at the help layer, compounding #655: a user following stale docs typed a form the dispatcher rejected. All twelve are now listed, grouped with their kin. `docs-vp/guide/cli.md` drift corrected in the same pass: `--routing` was described as *printing* a routing table when it is a generation flag that **embeds** hints in the output; `--suggest-tool` showed an output format the CLI no longer emits; `--eval` was undocumented as a `--benchmark` alias; and the ranker was called **TF-IDF** in two places when it is identifier-aware **BM25** plus keyword/path weights, graph and centrality boosts, and learned weights

### Added
- **`compare --run`** (#659, PR #711) — demands the live 21-repo comparison and exits 1 with an explanation when the benchmark corpus is absent, instead of silently falling back to local history. `compare --json` outside the checkout emits the history form (`{mode, available, runs, hitAt5, tokenReduction}`)
- **`validate` freshness residuals** (#660, PR #711) — `validate --json` gains `indexedInScope`, `notIndexed`, `staleEntries` and `totalFiles` alongside `coverage`; the text rendering warns when the index holds out-of-scope files. All additions are additive — the `--query` report shape is untouched
- **Two drift gates that turn doc rot into a CI failure** (#661, PR #711) — `test/integration/help-command-coverage.test.js` derives the command vocabulary from the **dispatch chain itself**, not from a hand-maintained list, then asserts every dispatched command has a `--help` line, is accepted by the #655 guard, and appears in `cli.md` — and that the guard vocabulary invents no command the dispatcher cannot handle, so the two cannot drift apart in either direction. It earned its keep on the first run by catching `explain`, `run` and `sync` missing from `cli.md` entirely, which the issue had not listed; those now have full sections. `test/integration/audit-criticals.test.js` and `audit-high.test.js` add 24 regression cases across the seven fixes above, run under a deliberately mixed-case temp root so the #658 shape actually reproduces

---

## [8.49.1] — 2026-09-15

### Fixed
- **Signature scanning no longer redacts type annotations** (#680, PR #681) — **regression fix for v8.49.0.** The Generic Secret pattern widened in PR #671 (below) is shared with the signature scanner, where `secretScan` is **on by default** and `scan()` replaces the *entire* signature line. In code an unquoted value token is a type annotation, not a secret, so `function hash(password: PasswordHasher)`, `interface Creds { api_key: ApiKeyProvider }` and `const secret: SecretManagerClient = …` were silently replaced with `[REDACTED — Generic Secret detected in …]` in generated `CLAUDE.md`/`AGENTS.md` — auth-related declarations disappearing from context with no warning. The two consumers are now split instead of either being weakened by a heuristic: the unquoted variant is marked `textOnly` and skipped by the scanner, while `sigmap redact` keeps it in full. Signature scanning is byte-identical to pre-#671; the `redact` fix below is unaffected and all of its tests pass unmodified. **Anyone on v8.49.0 with secret-adjacent type names should upgrade**

### Added
- **`sigmap redact` masks unquoted secrets (M7)** (#668, PR #671) — thanks @tunglambk — the Generic Secret pattern required a quoted value, so the common `.env`/YAML shape `password=SuperSecret123!` passed through unmasked while `password="SuperSecret123!"` was caught. The value alternation now also accepts an unquoted token up to whitespace/EOL (`password=…`, `api_key: …`), keeping the 8-character floor and the key list unchanged; quoted behaviour is byte-identical, and short (`password=x`), empty (`password=`) and benign lines are still ignored. _(Merged shortly before the v8.49.0 release cut, so the code shipped in v8.49.0; recorded here with its scanner-side correction above.)_

---

## [8.49.0] — 2026-09-15

### Added
- **Judge confidence + checked-claims explainability (J4)** (#653, PR #654) — the judge returned a verdict and reasons but not *how sure it is* or *what it actually checked*: grounded claims were only counted, so a verdict resting on word overlap alone looked identical to one backed by structural verification of every claim. `claimGrounding` now emits an additive `checked` array — one record per claim with its grounding route (`"context"`: the context quotes it; `"repo"`: the structural pass cleared it; `null`: ungrounded) — plus an Evidence-Pack-style `coverage` ratio, and `judge()` derives a deterministic **`confidence: { level, basis }`**: `high` when the structural pass ran, every claim grounded, and the score clears the threshold by ≥ 0.15; `medium` for lexical-only checks or thin margins (ungrounded symbol findings are medium-certainty by the verify taxonomy); `low` when no concrete claims exist and the verdict rests on word overlap alone. The `basis` names the factors, so the level is auditable, not oracular. Human output gains `Confidence` and `Claims` lines; all JSON additions are additive and existing consumers are untouched

---

## [8.48.0] — 2026-09-15

### Added
- **Repo-mined query expansion behind a measure gate (B2)** (#649, PR #650 + #651) — the static `EXPANSION_GROUPS` synonym table is a global prior; the new `src/retrieval/mined-expansions.js` mines a per-repo one: tokens co-occurring within the same file's path + signature vocabulary become weighted expansion candidates ("auth" ↔ "session" learned from *this* repo). Precision filters — document-frequency floor and ceiling, minimum co-occurrence, top-4 neighbors by conditional probability, static-pair exclusion — with deterministic sorted JSON cached at `.context/mined-expansions.json` (mtime-keyed). `expandQuery` merges mined synonyms below the curated weight (original > static ≥ mined, never overriding); wired opt-in as **`retrieval.minedExpansions`** through `ask`/`--query`/`query_context`. The measure gate (`npm run benchmark:mined-expansions`, report committed) covered **all 23 corpora (299 tasks)** after PR #651 fixed the corpus mapping that silently skipped the self-repo splits: cross-repo hit@5 **89.5% → 90.5%** (fastify +1) and JVM +1 (akka) — the first retrieval feature in the series to measure above zero — but the leak-free **hard split regressed 67/90 → 66/90** and overall MRR fell 0.562 → 0.559, the exact hit@5-only trap documented in `bm25.js`. **Default stays off**; the wins live on sparse-context repos and the standing benchmark is the gate for revisiting. Deterministic, diffable, zero deps — SigMap's answer to embeddings

---

## [8.47.0] — 2026-09-15

### Added
- **Java extractor on the balanced scanner + modern-Java surface (G4 increment 3)** (#646, PR #647) — the Java extractor still parsed with a naive comment strip and `[^)]*`/`<[^>]+>` captures: a `//` or `/*` inside a string corrupted the rest of the line, braces inside strings derailed the class-body depth count, an annotation with arguments on a parameter (`@Size(max = 10) String name`) truncated the param list, and a generic method with nested bounds was missed. It now runs on the shared `scan.js` core: string-aware comment stripping, masked brace counting, and balanced reads for member params, generic bounds, and type headers. The regexes also learn modern Java — **generic type names** (`interface Repository<T, ID>` was silently missing, as the old pinned fixture output itself proved), **records** with header components, **sealed/non-sealed** types, **implicit-public interface methods** (safe: interface bodies hold no statements), and annotation-argument params. Existing fixture output stays byte-identical with 11 new pinned lines. `.java` deliberately stays out of `EXACT_PARAM_EXTS` — Java has no top-level callables and dotted calls are never flagged, so nothing from a `.java` file could ever enter the arity index; the reasoning is recorded at the constant. Retrieval gate PASS

---

## [8.46.0] — 2026-09-14

### Added
- **Go extractor on the balanced scanner + Go joins arity-checked verification (G4 increment 2)** (#643, PR #644) — the Go extractor still parsed with `[^)]*` and a hand-rolled comment strip: a nested func-typed param (`func Apply(f func(int) error, n int)`) truncated at the first `)`, a generic function (`func Map[T, U any](…)`) was missed entirely, a generic receiver (`func (s *Stack[T]) Push(…)`) failed the receiver regex, and a `//` inside a string corrupted the rest of the line. It now runs on the shared `scan.js` core (the v8.27.0 JS/TS precedent): string-aware comment stripping, `readBalanced` parameter capture (nested func types, multiline lists), type parameters on funcs **and** types, generic receivers, and balanced interface-method params — existing fixture output stays byte-identical, nine new signature shapes are pinned. With Go params exact, `.go` joins `EXACT_PARAM_EXTS`: plain top-level funcs enter the D1 arity index (receiver methods stay out — dotted calls are never flagged), `parseParams` learns Go type-variadics via a depth-0 `...` scan (strictly conservative: variadic only suppresses flags), and ` ```go `/` ```golang ` blocks pass the guard's arity filter. Retrieval gate PASS (67/90 tasks, floor 70%, 4 tasks of headroom)

---

## [8.45.0] — 2026-09-14

### Added
- **Structural judge — the last grounding surface converges on the one engine (J1)** (#640, PR #641) — `sigmap judge` checked an answer's symbol/file/import claims with `ctxLower.includes()` against the context text alone, so a real repo symbol the context happened not to quote was flagged as a hallucination and the installed-library moat never fired at the judge surface. `claimGrounding` now delegates its structural half to the verify engine (the same `buildSymbolSet` + `buildLibraryIndex` map `sigmap verify` uses): with a cwd, a claim is grounded when the context quotes it **or** its check class ran and the guard did not flag it — repo symbols, `.d.ts`-exported library symbols, declared imports, and existing files stop false-flagging while fabrications still fail. `verify()`'s summary gains an additive `checks` field (`symbols`/`files`/`relativeImports`/`bareImports`/`scripts`) stating which claim classes actually ran, so "not flagged" is never mistaken for "verified" on a repo with no index. The CLI always passes cwd; cwd-less behavior is byte-identical; reasons say "not grounded in context or repo index" when the structural pass ran. One grounding engine, two commands
- **Configurable judge learning thresholds with derived defaults (J2)** (#638, PR #639) — the `--learn` boost/penalize band (0.75/0.40) and the 0.25 verdict threshold move from hardcoded constants into a new `judge` config section (`threshold`, `learnBoostAbove`, `learnPenalizeBelow`); the CLI seeds judge options from `loadConfig` and `--threshold` still overrides. The defaults are measured, not hand-picked: a drift-guard test constructs exact-ratio mixture answers from the repo's own ≥7-char vocabulary (stop-list-proof) — 80% context-grounded must land in the boost band, 30% in the penalize band — and pins the band ordering. Behavior at defaults is unchanged

---

## [8.44.0] — 2026-09-14

### Added
- **Knowledge map increment 4: evidence packs become views over the store** (#635, PR #636) — the #543 epic's last re-basing item, deferred in #632. A new `relatedTestsView(map, rels)` reads related tests for a whole file list from the store's `tests` edges in one pass (keys are the caller's original path strings; store-absent files are omitted so callers can fall back). `buildEvidencePack` sources `relatedTests` from the view with **byte-identical output** — `grounding.contextHash` parity with the legacy per-file discovery is pinned by test, and callers injecting `opts.sigIndex` keep the legacy path entirely, so fake-cwd unit builds create no `.context` cache. `buildPrEvidence` derives blast radius (`impactView`) and related tests from the cached store instead of rebuilding the signature index **and** import graph on every call, with the legacy rebuild retained as fallback; blast counts match the graph path, tests/routes are store-enriched supersets, and the report stays byte-stable given a fixed tree

### Fixed
- **Context-less stores dropped every graph edge on case-sensitive filesystems** (PR #636) — graph keys are lowercased, so `relOfGraphKey`'s realpath probe failed on Linux whenever the true path contained uppercase and the file was missing from the signature index, silently discarding all `imports` edges (surfaced as flaky CI where the mkdtemp suffix case decided the outcome). The probe now falls back to prefix-matching the lowercased cwd; a regression test pins an uppercase tmp dir without a gen-context run

---

## [8.43.0] — 2026-09-14

### Added
- **Knowledge map increment 3: `get_impact` and `get_architecture_overview` become views over the store** (#632, PR #633) — the #543 epic's derived-views plan lands. Both MCP handlers now read the mtime-cached store via `loadOrBuild` instead of rebuilding the import graph and signature index on **every call**. `impactView` keeps the graph path's exact BFS semantics (direct = level 1, transitive deeper, depth 0 = unlimited; parity pinned by a realpath-normalized set-equality test) and answers get richer from typed data: affected tests now include the store's discovered `tests` edges — a test covering an impacted file counts even when it doesn't import it — and route totals count real `route` nodes instead of PROJECT_MAP.md table lines (the old heuristic counted every table row in the file). File nodes carry a `tokens` estimate, graph-only endpoints get nodes via realpath recovery, and `SCHEMA_VERSION` bumps to 3. Evidence packs deliberately stay on their own path (schema-stable, hash-anchored artifact — deferred on the epic). Along the way the parity test exposed that the old path mangles displayed paths when the cwd contains capital letters (`../../t/…` artifacts on macOS tmpdirs) — the store's realpath handling is the correct one

---

## [8.42.0] — 2026-09-14

### Added
- **Knowledge map increment 2: env-var, migration, and script nodes + reads-env edges** (#629, PR #630) — the three node kinds from the #543 epic's proposed shape that increment 1 left out. The producers (`env-schema`, `migrations`, `build-ci`) now expose structured collectors alongside their unchanged markdown rendering, following the `collectRoutes` precedent — `collectEnvReads` gains the per-file attribution the old Set-based scan discarded. The store adds `env:<NAME>` nodes (with a committed-`.env.example` flag — example-declared-but-unread variables still get nodes, a dead-config signal), `migration:<rel>` nodes (parsed version/name), `script:<runner>:<name>` nodes (npm scripts, CI workflows, Makefile targets), and `reads-env` edges file → variable; `SCHEMA_VERSION` bumps to 2 so v1 caches rebuild. `query_knowledge_map` gains `{ env: "DATABASE_URL" }` — which files read a variable and whether a committed example declares it

### Fixed
- **The knowledge-map source was binary to git** (#629, PR #630) — the store's edge delimiter was a raw NUL byte embedded in the source, so git rendered every diff of `knowledge-map.js` as `Bin` (that is why PR #627's diff was unreviewable). The delimiter is now the escaped form (backslash-u0000 in source) — identical runtime behavior, reviewable text diffs, and a regression test pins the file stays NUL-free

---

## [8.41.0] — 2026-09-14

### Added
- **Unified knowledge map — increment 1 of the #543 epic** (#626, PR #627) — `src/map/knowledge-map.js` builds one typed store over what SigMap already extracts, instead of a new scan: **nodes** (`file`, `symbol`, `lib@version`, `route`) and **edges** (`imports`, `calls`, `defines`, `tests`, `uses-lib`, `exposes-route`) assembled from the signature index, dependency graph, call graph, library index, and route table. Serialization is canonical (sorted keys, NUL-delimited edge identity so route ids with spaces survive), cached at `.context/knowledge-map.json` keyed on context mtime, and schema-versioned (`SCHEMA_VERSION: 1`). Path identity is realpath-normalized with lowercased abs→rel matching, so macOS symlinked tmpdirs and the graph builder's lowercased keys resolve to the same node. A new **`query_knowledge_map` MCP tool (22nd tool)** answers `upgrade-impact` ("what breaks if I bump `zod`?" — lib → importing files → their dependents), `neighbors` (every typed edge touching one file), and `summary` (node/edge counts by kind) — the first cross-source query surface; later increments re-base `get_impact`/`get_architecture_overview`/evidence packs as views over the same store

---

## [8.40.0] — 2026-09-14

### Added
- **Elixir extractor (Tier 3)** (#538, PR #623) — `.ex`/`.exs` in the Lua/Ruby family: `defmodule` blocks with `@moduledoc` hints; `def`/`defp`/`defmacro` with params (parens optional, `when` guards stripped, `%User{} = user` patterns reduced to binding names, `\\` defaults dropped); `@spec` as a `→ ret` hint and `@doc` first sentence as a doc hint on the next def; single-underscore names filtered, dunder macros kept. Deps genuinely resolve: `alias`/`import`/`use`/`require` module names become graph edges via the `lib/` snake_case convention with longest-suffix matching — external modules miss the file set, so no false edges
- **Astro SFC extractor** (#539, PR #624) — `.astro` frontmatter between `---` fences is delegated to the real TypeScript extractor with anchors shifted to file coordinates (the non-exported `interface Props` convention handled by a same-line export prefix, so line numbers survive). Astro-specific passes add the `Astro.props` destructure, non-exported top-level functions, and awaited data-loading consts; capitalized template components land as a compact `uses A, B` hint. With #537's component surface (v8.39.0), every item in the #541 ranked build list has shipped

### Fixed
- **The CLI kept its own extension→extractor map, and it had drifted** (#538, PR #623) — a third resolution map, the exact class #591 eliminated, lacking `.lua` and `.gd`: **Lua and GDScript had been silently falling to the generic fallback in the generate pipeline** while their extractors passed every direct test. Deleted rather than patched — resolution now delegates to `dispatch.js` (verified a strict superset before deletion), and a regression test generates a repo with `.lua` + `.ex` files and asserts both reach their real extractors end-to-end

---

## [8.39.0] — 2026-09-14

### Added
- **Web-component surface: Lit, Angular, and vanilla custom elements** (#537, PR #621) — first item in the #541 ranked build list. The TS/JS extractors saw a component's class and methods but lost everything that makes it a component: the `@customElement` tag name, `@property`/`@state` reactive fields, Angular's `@Component` selector and `@Input`/`@Output` pairs, and the base class — for an agent those ARE the public API, and a query for `user-card` could never find `UserCard`. Decorator-aware enrichment in the hooks/Zustand idiom family (a shared `component-surface` helper used by both extractors, not a new extractor): component classes now print their `extends` base, a `custom element <tag>` or `selector 'app-x'` member, and typed reactive/input/output fields with decorator-line anchors; `customElements.define('x-y', Cls)` attaches the tag in both TS and JS. Every addition is gated on detecting a marker, and a marker separated from its class by real code does not attach (decorators-only gap, pinned by test). Byte-identity for non-component code verified two ways: the fixture suite unchanged, and an old-vs-new sweep across 1,291 real files (sigmap + zod + express + vue-core + svelte) with zero divergence

---

## [8.38.0] — 2026-09-14

### Added
- **T4: read-only SCIP import with a quality guard** (#618, PR #619) — the final rung of the #542 host-toolchain ladder; every checkbox on that epic is now done. `exactness: { scip: true }` reads a CI-produced `index.scip` at the repo root as a signature source: compiler-typed signatures free at extraction time, import only. A ~100-line **zero-dep protobuf wire reader** (varints + length-delimited, unknown fields skipped by wire type) parses the index — field numbers grounded from the scip bindings vendored by scip-typescript and validated against a real index that tool produced, never guessed. `documentation[0]` fences carry the compiler's own rendering (`function fetchUser<T extends { id: string; }>(id: string, opts?: ...)` — richer than the regex tier or the T2 AST walker), `documentation[1]` becomes the doc hint, definition occurrences give start anchors and `enclosing_range` real end lines, and `Metadata.tool_info` names the acceptance-gated header label (`toolchain=scip:<tool>@<version>`, composing with the T2/T3 labels). Same per-file quality guard as the LSP tier — a sparse or stale index entry can never lose surface vs the regex floor. Measured on zod with a real scip-typescript index (11 MB, parsed once in ~0.4s): 228 of 286 files served, 0 guard refusals, 58 uncovered files fell back silently — **effective signatures 1,185 → 8,173 (+590%)**. The ladder on one corpus: regex 1,185 · T2 AST 1,831 · T4 SCIP 8,173. Hermetic tests write their own minimal valid index with a ~30-line wire writer, so CI needs no SCIP tooling

---

## [8.37.1] — 2026-09-14

### Fixed
- **Full generate 15s → 0.97s: the return-hint regexes were quadratic** (#615, PR #616). A CPU profile put 93.6% of a full self-generate on the two JSDoc `@returns` patterns in `buildReturnHints` — their lazy `[\s\S]*?` gaps were free to scan across comment boundaries, so every docblock without a matching declaration tail walked toward end-of-file: O(n²) on docblock-dense files. This was the real cause of the CI timeout flakes that v8.37.0 recalibrated around; the timeouts treated the symptom, this removes the cause (CI test jobs dropped from ~3m30s to ~1m40s). Rewritten as one linear pass over well-formed docblocks with sticky declaration matches. Verified against the old implementation on 947 real files: 934 byte-identical, and every one of the 13 divergences is the old pattern's bug being fixed — the unbounded gap could bind a hint across an intervening comment to a later declaration (`composeHealth` carried a distant `object` tag instead of its own docblock's type; express's `stringify()` was labeled `ServerResponse` instead of `string`). Retrieval gate: hit@5 identical on all four corpora, hard MRR −0.001 from the corrected tokens, baseline re-recorded. A new guard test pins the correct binding semantics and a linear-time bound on a 3,000-docblock file

---

## [8.37.0] — 2026-09-14

### Added
- **T3 spike: zero-dep LSP client with a per-file quality guard** (#612, PR #613) — the second rung of the #542 host-toolchain ladder. `exactness: { lsp: true }` asks a language server the machine already has (clangd/gopls/rust-analyzer, or `exactness.lspServers` command overrides) for `textDocument/documentSymbol` and renders the hierarchical result — server-typed details, exact multiline ranges — into the signature vocabulary. The session is pipelined and synchronous: all six frames written up front via `spawnSync` (args array, never a shell), responses parsed from captured stdout; ~300ms per file with clangd, and a cross-run cache in `.context/lsp-cache.json` keyed by content hash + server binary size/mtime makes warm regenerates free. Measurement forced two designs the plan did not predict: a **per-file quality guard** — a server parsing standalone can be macro-blind (clangd reported 7 of `fmt/format.h`'s hundreds of symbols because `FMT_BEGIN_NAMESPACE` never expanded), so an LSP result is accepted only when it does not lose surface vs the regex tier, ties to LSP for exact anchors — and **dead-server marking scoped to true spawn errors only**, after one transient per-file failure poisoned the server for 12 of 19 files. Guarded, the tier is strictly non-losing: libuv (C) +37%, spdlog +15%, fmt +2% effective signatures vs regex alone. The header labels `toolchain=<server>@<version>` only for results actually accepted, composing with `typescript@<version>` from #609. Hermetic tests run a fake LSP server speaking the real framed protocol — positive path, both fallback shapes, cache hit/invalidation, and guard refusal all run in CI with no host tools

---

## [8.36.0] — 2026-09-14

### Added
- **T2 exactness: TypeScript via the target repo's own compiler** (#609, PR #610) — the first shipping increment of the #542 host-toolchain tier ladder. `exactness: { typescript: true }` parses `.ts` with the repo's own `node_modules/typescript` (the user's install, never bundled — the lib-index precedent), shipped dark behind the flag with a silent, byte-identical regex fallback for every failure shape: flag off, package absent, or package without the compiler API. That last shape is not hypothetical — **typescript@7**, the Go-native compiler and current npm latest, exposes only `version` through its CommonJS entry, so the resolver rejects it cleanly and 7.x repos stay on the regex floor until the LSP tier (#542 T3, which is what tsgo actually speaks); a hermetic test pins that exact package shape. Determinism honesty: when native extraction fires, the generated header's meta line carries `toolchain=typescript@<version>`, so byte-stability is stated per toolchain version (KNOWN_LIMITATIONS gains the opt-in AST tier row). Measured with typescript@5.9.3 on zod (286 files): 0 parse failures, 256/286 byte-identical, signatures 1,185 → 1,831 (+54%) — audited class by class: typed arrow consts whose annotations defeat the regex tier's `[^=]+` guard, exact end-line anchors across multiline declarations, and the removal of spurious "members" regex extracted from nested object-type literals. `.tsx` deferred: its extractor speaks a different output vocabulary and is its own increment

---

## [8.35.0] — 2026-09-13

### Added
- **Extractor ceilings raised to Java parity** (#576, PR #606) — completing the half of #576 that eec4a21 deliberately split out. Three layers of silent truncation raised together: per-class member ceilings 8 (6 for gdscript) → 120, per-file ceilings 25–50 → 200 so the configured `maxSigsPerFile` governs output rather than a literal buried in each extractor, and — the dominant hider on real repos — class-body scans capped at 2–5 KB in 11 extractors versus Java's 200 KB, which silently discarded every member past the window *and* anchored class end-lines short. akka's `scaladsl/Source.scala` now extracts 48 typed members spanning `:241-1033`; before, 8 members with the end anchor near the top of the file. The bare `methods.slice(0, 8)` in go/python/rust — missed by the disclosure pass because the guard regex only matched `members|sigs` — is now disclosed and raised, and the guard covers `methods`. The original attempt at this was rejected by CI reading hard hit@5 as 75.6% → 72.2%; re-measured with the order-invariant gate below, hard is 75.6% → 75.6% bit-stable. The rejection was the instrument. Cost, measured: jvm 23.0% → 21.3% (net −1 of 61, akka same-band reshuffles under a corpus with ~15× more visible members) and member-heavy repos keep 1–2pp more tokens (serilog 96.3% → 94.9%, okhttp 94.3% → 92.1%) with the token budget still capping context size
- **`server/discover` (MCP spec 2026-07-28)** implemented session-less, per the schema: `CacheableResult` envelope (`resultType`/`cacheScope`/`ttlMs`) + `supportedVersions` + `capabilities` + `serverInfo`, deterministic so the TTL stability promise holds. Clients can learn the honest version list before any handshake — forward-compatible plumbing, deliberately *not* a claim to serve that revision's whole surface (#545, PR #607)

### Fixed
- **Gate scores no longer depend on git history depth** (#596, PR #604). The graph-boost hop-1 loop evaluated its seed condition (`score > 0`) while mutating scores in place, so a zero-scored file boosted by an earlier-visited seed became a seed itself — but only when it sat after its booster in the index, and index order is what git history changes via the recent-commits hoist. 108 of 113 gate queries had such cascade seeds; reversing index insertion order alone changed the top-5 on 76 of 113 tasks. A shallow CI checkout therefore scored differently from a developer clone of the same commit — the disagreement that kept the retrieval baseline deliberately un-recorded for two releases. Seeds are now snapshotted before the loop (as the call-graph block always did, with the comment "so boosts never cascade") and hop-2 eligibility is frozen after hop-1. Ranking is bit-identical across insertion orders and git depths; hard rose 72.2% → 75.6% as removed cascade noise stopped crediting near-hub files (`truncate.js` carried graphBoost up to +10.4) into top-5 slots they had not earned. Baseline re-recorded and trustworthy again, unblocking #592 and #576
- **Token-budget drop order ran inverted on JVM repos** (#592, PR #605). "Drop test files first" only recognised `.test.`/`.spec.`/`_test.` filename patterns, so `src/test/java/**` and `*Tests.java` competed as ordinary production code — and won on recency. spring-petclinic's budget kept all 17 test files while dropping the application entry point, the `owner` entity package, and every owner template; the matrix retrieval benchmark could not return files that were not in the context, and no ranking change could have fixed it — the issue's original "sibling disambiguation" hypothesis did not survive measurement. Path-segment conventions (`test|tests|spec|specs|__tests__|e2e`) and PascalCase `*Test/*Tests/*Spec` suffixes now classify correctly (with a case guard so `contest.java` stays production), and entry points (`main.*`, `*Application.java`, `Program.cs`) get their own drop priority — the entry point is the most orientation-valuable file in a repo yet tiny, so the fewest-sigs tie-break was killing it. petclinic 60% → 80%, vapor 0% → 20%, riverpod 100% → 80% (three same-named `analysis_options.yaml` siblings became visible — completeness making ranking honestly harder), net +1 task across 18 repos; gated corpora untouched
- **MCP handshake echoed unspeakable protocol versions** (#544, PR #607). `initialize` returned whatever `protocolVersion` the client offered — the exact violation `@hasmcp/mcp-spec-test` reported, and the root cause of the companion report: the echo made the suite believe 2026-07-28 was supported, producing six phantom `server/discover` failures on a revision the server never really claimed (#545). Negotiation now runs against an explicit supported list (`2025-11-25` … `2024-11-05`); an unsupported or absent offer gets the newest supported version, never an echo, and `tools/list` rejects cursors it never issued with `-32602` (the spec's SHOULD) instead of silently restarting from page one. Conformance verdicts on both tested revisions went from **not conformant** (1 and 6 violations) to **conformant on what could be checked** (0 failures; remaining skips are honest inapplicability)

---

## [8.34.0] — 2026-09-13

### Added
- **Lua extractor** (Tier 3) — global and local functions, module-table functions (`function M.name`, `function M:name`), assigned functions, `require` module hints, and LDoc `---` doc comments as first-sentence hints (#540, PR #550) — thanks **@zerone0x**. The contribution shipped its own fixture and expected output, which is exactly what the #588 fixture guard now requires, contributed before that guard existed. Brought up to the disclosure convention it predates: its caps now report the true overflow rather than truncating silently, with the ceiling unchanged
- Call-graph definitions for **Kotlin and Scala** (#586, PR #602). `extractDefs` returned null for `.kt`/`.scala` and the walk did not collect them, so the graph was empty for both — and an empty graph returns no error, so `--impact` and blast radius silently read zero. That is the failure mode that cost a release in #561, and akka (Scala) sits in the gated JVM corpus, so CI exercised Scala in a way that could never detect it. Adds `jvmBodyRange` for expression bodies (`fun f() = expr`), which Java does not have. On a small Kotlin+Scala tree: 0 symbols / 0 edges → 8 / 2. Scope is pinned by test — same-file calls resolve, cross-file *receiver* calls do not yet, because receiver typing is Java-shaped

### Fixed
- Generated `context-*.md` splits from a previous `strategy` no longer pollute retrieval (#555, PR #601). Splits are discovered by filename pattern at read time, not by consulting the config, so a file left by an earlier strategy — or by a module since dropped from `srcDirs` — kept being merged into the index and steering every query. On a 524-file Java repo a stale 376 KB split held ranks 1, 3 and 4 with generated entities, one unrelated to the query, while both files implementing the feature fell outside the top 6 — with `sig-index.json` correctly holding zero entries for it. Each strategy now declares what it wrote and the rest is pruned, and the prune is reported rather than silent

---

## [8.33.0] — 2026-09-13

### Added
- The generated artifact now **says when the token budget left files out**. The `[sigmap] budget: dropped N file(s)` warning only ever went to stderr, which an agent reading the file never sees — on flask that meant 25 of 51 files present with no indication the other 26 existed, indistinguishable from a 25-file repo. `applyTokenBudget` attaches a non-enumerable summary to the array it returns, so all four call sites (full, per-module, hot-cold) gain the footer without a signature change. The wording states that the omitted files are still in the retrieval index and reachable via `sigmap ask`, and a test asserts it does not overstate the loss — replacing a misleading silence with a misleading warning would be no improvement (#587, PR #599)
- A test fixture for **every** language extractor, plus a guard that fails when one is missing (#588, PR #595). The 8 languages named in the issue were only part of it: the guard immediately found a ninth, `typescript_react` — `.tsx`, every React component, and the extractor that shipped a silent truncation cap in v8.32.0. It also caught a stale `test/expected/vue.txt` that outlived the `vue.js` deleted in v8.32.1, which had been making `--diagnose-extractors` print a silent `SKIP`. That diagnostic went from 21 passing with an unnoticed SKIP to 32 passing with none

### Fixed
- NestJS route paths now compose the `@Controller` prefix. `@Controller('cats')` + `@Get(':id')` emitted `:id` rather than `/cats/:id`, so the route pseudo-signature matched nothing a user would ask about — defeating the purpose of the feature, which exists so a route-worded query can reach a controller whose signatures never mention the path. The prefix is attributed per controller rather than per file, since a file may declare several. The other six claimed frameworks were verified unchanged (#585, PR #598)

### Changed
- Extractor resolution has **one source of truth**. Three places decided which extractor module to load and two had drifted: `src/eval/analyzer.js` carried a dead duplicate `.vue` key, and the `--diagnose-extractors` map still pointed at `vue.js` after that module was deleted — which is how an unreachable extractor survived unnoticed in the first place. The hand-maintained copy was also incomplete, with no `.gd` entry, so gdscript was never actually diagnosed despite having both a fixture and recorded expected output. `language-detector.js` and `dashboard.js` are deliberately **not** merged in: they map `.tsx` for language *statistics* and display *labels*, not resolution, and a test pins that distinction so a future dedup cannot quietly break language counts (#591, PR #597)

---

## [8.32.1] — 2026-09-13


### Fixed
- **Retraction of a v8.32.0 claim.** That release stated "every extractor now discloses what a ceiling dropped". It did not. `vue.js` was registered but unreachable (`.vue` dispatches to `vue_sfc`), so disclosure was added to dead code while the live `.vue` handler kept truncating silently; `.tsx` (every React component), `.properties`, `.toml` and `.md` still cut output with a bare `slice()`; and `r.js` called `capWithNotice` but eight inner caps stopped collection at the ceiling so it never fired — and when forced to, reported `+1 more` where 50 signatures were hidden. All fixed, ceilings unchanged, with a test that fails against the pre-fix extractors. The root cause was that three of those languages have no test fixture (#582, #583, #584, #588)
- The walk depth hid most code in JVM package layouts: `maxDepth: 6` indexed **6 of 47** Java files on spring-petclinic, because Java puts one directory per package segment. #561 had already raised the *graph* walk to 12, so extraction was the shallower half of an inconsistent pair. Depth now rises to 12 only for JVM layouts; an explicit `maxDepth` always wins. Gated JVM corpus 16.4% → 23.0% (#590)

### Changed
- Published retrieval hit@5 moves 81.1% → 78.9%. One of 18 repos accounts for it: spring-petclinic 100% → 60%, previously measured against an index holding 6 of 47 Java files. The leak-free `mined` corpus is flat and the leak-free `jvm` corpus improves, so the prior figure was inflated by under-indexing rather than this being a ranking regression. The two affected tasks are tracked as a ranking weakness the missing files were concealing (#592)

---

## [8.32.0] — 2026-09-12

### Added
- A gated **JVM retrieval corpus** — 61 tasks mined from `spring-petclinic` (32) and `akka` (29), leak-checked so no query shares a stemmed token with its expected file's basename. It scores against *other* repos, which puts it outside the feedback loop that makes the `hard` split move whenever sigmap's own source changes. `scripts/mine-corpus.mjs` gained `--repo` and gates its sigmap-specific rules on the target being sigmap itself, with byte-identical default output (#577, closes #575)
- `test/integration/docs-markdown.test.js` — guards the VitePress sources against the two failure modes that can break the docs build *after* a release is already tagged: unbalanced code fences, and `{{ }}` outside a fenced block, which Vue parses as an interpolation (#574, closes #573)

### Fixed
- Every extractor now **discloses what a ceiling dropped** instead of truncating silently. 20 extractors gained `… +N more` markers on their member and per-file caps (23 now carry them in total). The ceilings themselves are unchanged — raising them is a separate, measured decision (#578, #576)
  > **Correction (2026-09-13):** "every extractor" was wrong as published. `vue.js` was dead code — `.vue` dispatches to `vue_sfc` — so one of the 20 was unreachable; four reachable extractors (`.tsx`, `.properties`, `.toml`, `.md`) still truncated silently; and `r.js`'s disclosure was defeated by eight inner caps. Corrected in #589 (#582, #583, #584).
- The retrieval gate reused a gitignored index, so a "regression" could be pure staleness — this produced three separate false investigations, including one re-baseline. It now regenerates every index it scores, including one per JVM repo driven from `benchmarks/config-overrides.json` rather than a hand-written config (#579)
- The `sigmap lines` CLI example nested a fenced block inside a text fence; the inner fence closed early and a brace expression became a Vue interpolation. This failed the Pages build *after* v8.31.0 was tagged and published (#574)

### Changed
- The `hard` corpus is now **reported but not enforced** against the previous run — only against its 70% floor. Proven necessary in CI: a probe branch containing one two-assertion test file and no source change scored 75.6% → 74.4% and failed the gate, because `hard` scores sigmap against its own source and BM25 statistics shift with the indexed file set. `mined` and `jvm` keep `--no-regress` (#579)
- JVM baseline re-recorded at 16.4% hit@5 (from 18.0%) — a single task. `akka:m018` expects `Logging.scala`, which holds a class the 8-member ceiling truncates, so disclosure adds one `… +N more methods` line and BM25's length normalisation drops it from rank 5 to 6. A fix excluding markers from the scored term space did not move the number and was reverted rather than left in as unexplained complexity (#578)

## [8.31.0] — 2026-09-08

### Added
- `sigmap lines <file> <start>-<end>` — the CLI twin of the `get_lines` MCP tool, for environments where MCP is unavailable. Accepts a `:94` anchor pasted straight off a signature with `--context N`. Delegates to the same handler as MCP, so it shares the project-root sandbox, EOF clamping and secret redaction (#568)
- Spring interface calls now link to their implementation, so blast radius on the class that owns the code is no longer empty. Exactly one implementation resolves outright; several resolve only via a single `@Primary`; anything still ambiguous produces no edge rather than a guess (#565)
- A JVM call-graph gate (`npm run validate:callgraph-jvm`) asserting named caller→callee pairs and edge volume against a committed baseline — offline and deterministic. Verified to fail on a simulated revert (#567)

### Fixed
- The dependency graph was **empty** on Maven/Gradle repos: `buildFromCwd` hard-coded `srcDirs` to `src`/`app`/`lib`/`R`/`inst` and never read the project config, then capped the walk at 8 directories. Java package-import resolution already worked but was never reached. On a 524-file Spring repo: 0 → 524 nodes, 341 with importers (#561)
- The Java call graph discarded every `receiver.method(` call — 58% of call sites in a real Spring module — so controller→service edges did not exist. Receiver types are now resolved from field and local declarations; unresolvable receivers still produce no edge. Interface method declarations are indexed so calls to them have a target. On the same repo: 0 → 10,213 edges (#563)

### Changed
- Retrieval baseline re-recorded. The hard split moved 76.7% → 74.4% purely because the index is regenerated under a token budget and this release added ~1,000 lines; holding the index fixed, pre- and post-merge code produce identical results and the same 23 misses. MRR rose 0.639 → 0.644 (#569)

## [8.30.0] — 2026-09-07

### Added
- `sigmap-task` — an invokable prompt skill that drives the full grounding loop from the CLI, for environments where MCP is unavailable. Installs to `.github/prompts/sigmap-task.prompt.md` for Copilot (`/sigmap-task`) and through the normal skill path for other clients (#554)

### Fixed
- Java extractor: lifted three hard-coded caps that hid 85% of the API surface on real Java repos — an 8-member-per-class limit applied silently, a 25-signature-per-file cap that shadowed `maxSigsPerFile`, and a 5,000-character class-body scan limit. Omissions are now disclosed with a `… +N more` marker, matching the JS/TS path (#552)
- Retrieval: generated data holders no longer outrank real logic. A file whose members are overwhelmingly trivial accessors is demoted like other generated code, with an escape hatch when the query asks for an entity, model, DTO or accessor. Entities remain retrievable by their own symbols (#552)
- `sigmap mcp install vscode` wrote a config VS Code ignores — it emitted a top-level `mcpServers` key where VS Code requires `servers` with an explicit `type`. A config written by an earlier version is now migrated rather than left in place (#557)

## [8.29.0] — 2026-09-01

Minor release — **"Retrieval Index Split" (v8.29)**: the ranker stops reading the token-budgeted prompt artifact, and the ranking features that were silently inert start executing. Plus the first benchmark corpus this project did not author itself.

### Added
- **Complete retrieval index, separate from the prompt (#546, PR #547):** new `src/retrieval/sig-index-store.js` writes every extracted file to `.context/sig-index.json` **before** `applyTokenBudget` and before the strategy split, so it is complete for `full`, `per-module` and `hot-cold` alike; atomic write-then-rename so a concurrent `ask` never reads a half-written index. `buildSigIndex` merges it as the **base** (not on top): `_mergeSigIndex` only replaces when the source has *more* signatures, and a budget-collapsed entry has the same count as its full form, so merging the other way would have kept the anchors. Previously the ranker parsed the budgeted context file, so every file the budget dropped was unreachable at any rank — **53 of 155 source files here (34%)**. No ranking change can surface a file that is not indexed.
- **Index-only enrichment.** Module-header prose (`src/retrieval/module-doc.js`) is indexed but never rendered into a prompt: signatures describe a file's *shape*, the header describes its *purpose*, which is the vocabulary a behavioural query actually uses. Licence boilerplate is filtered (high df, no query value). Test files are indexed too — previously not scanned at all, so "where are the tests for X" had no answer at any rank. Neither reaches the prompt artifact.
- **Declared entrypoints are always scanned** — `package.json` `main` and every `bin` target, when they live outside `srcDirs`. A CLI's entrypoint is usually at the repo root and was therefore unindexed.
- **Leak-free benchmark corpora + CI gate.** `benchmarks/tasks/retrieval-hard.jsonl` (90 hand-authored leak-free tasks) and `benchmarks/tasks/retrieval-mined.jsonl` — mined by `scripts/mine-corpus.mjs` from commit subjects paired with the files those commits touched, so **nobody tuning the ranker wrote them**; a leaking query is dropped, never rewritten. `scripts/check-corpus.mjs` adds a verbatim 4-gram check on top of the existing basename-leakage check, because once module prose is indexed a query paraphrased from a file's own header is trivially retrievable. `scripts/run-retrieval-gate.mjs` (`npm run validate:retrieval`) gates CI on floor, regression and corpus hygiene, and runs with learned weights disabled so a developer's local `.context/weights.json` cannot change what CI sees.

### Fixed
- **Import- and call-graph boosts were inert.** `ask` never passed `graph` at all, and the lookup could not have matched anyway: `src/graph/builder.js` keyed nodes through `normalizePath` (lowercased) while `src/graph/call-graph.js` used a case-preserving `path.resolve`, so every `.get()` missed on any repo path containing an uppercase letter — i.e. every real checkout under `/Users/…` or `C:\Users\…`. New `src/graph/path-key.js` is the single key definition both builders delegate to. The centrality blend already carried a local `|| map.get(abs.toLowerCase())` workaround; that divergence is now removed at the source.
- **Scoring weights were dead config.** `rank()` discarded `scoreFile`'s score and kept only its penalty, so `DEFAULT_WEIGHTS` and all seven intent profiles changed nothing — zeroing every weight produced byte-identical rankings across 20 queries. The signal is now blended into the score (bounded and multiplicative, so it reorders matches and can never lift a zero-BM25 file). The per-intent profiles are **removed**: with the signal wired, a sweep on the leak-free corpus showed intent-specific weights producing identical metrics to a flat set at every blend value.
- **Negative-signal penalties fought the query.** A test file was multiplied by 0.4 even when the query asked for tests. Penalties now read the query terms directly rather than routing through `detectIntent` — that classifier is first-match-wins over its pattern object and `debug` precedes `test`, so "fix the failing test" classified as debug and never reached the test branch.
- **Line anchors leaked into the term space.** The strip was end-anchored, but extractors append a doc hint *after* the anchor, so 27% of signatures contributed their line numbers as index terms (840 junk tokens) — inflating document length for exactly the best-documented files, which BM25 then penalised through length normalisation. The ranker is documented as anchor-invariant; it now is.
- **Intent detection is multi-label** (`detectIntents`), ranked by match count, so `debug` no longer shadows `test`. Fixing it surfaced a second bug: `\btest\b` does not match "tests", so "write unit tests for the ranker" matched no intent at all and fell through to the default. Patterns now handle plurals across all seven intents; `sigmap ask` reports every matched intent.
- **The benchmark measured code users never ran.** `src/eval/runner.js` carried its own `rank` **and** its own `buildSigIndex` (hardcoded to `.github/copilot-instructions.md`), both bypassing production — so no ranking regression could appear in the numbers. Both now delegate.

### Changed
- Measured on leak-free corpora, ranker changes only: self-authored 90-task hit@5 **45.0% → 76.7%**; the independent mined corpus reads **60.9%**. The bias ladder those three corpora expose — leaky 90.0% / self-authored 76.7% / independent 60.9% — is why the mined split exists and is gated. It is small (1 task ≈ 4.3pp) and the defensible miner parameter range spans 53–73%, so it is documented as a band, not a point.
- Prompt artifacts do not grow: `CLAUDE.md` stays ~55KB; the 176KB retrieval index lives in gitignored `.context/`.
- Rejected after measurement, with reasons recorded in source so they are not re-derived: same-line locality, full per-symbol doc-hint recovery, pseudo-relevance feedback, and a name/body BM25F split — the last raised hit@5 by one task while lowering hit@1, hit@3 and MRR.
- `npm run test:integration` now runs `test/integration/all.js`; the hardcoded subset it ran before diverged from CI and was hiding failures.
- 14 new integration guards (`test/integration/retrieval-index.test.js`), each verified to fail when its bug is reintroduced; 139 test files; bundle rebuilt (154 modules); zero new dependencies.
- **npm Trusted Publishing (OIDC)** replaces the expiring automation token in the release workflow.

---

## [8.28.1] — 2026-08-22

Patch release — two silent-failure bug fixes: a false "zero importers" in the Python import graph, and an empty index under the per-module strategy.

### Fixed
- **Python absolute imports resolve through any ancestor root (#532, PR #533)** — reported and precisely diagnosed by **@ruurdboeke**, thank you: `extractFileDeps` probed only the importing file's directory and one parent for `from package.module import`, so `src/`-layout projects (source root on `sys.path`) silently produced no graph edge whenever the importer sat two or more directories below the root — and `get_impact` then reported **zero importers**, exactly the signal that says a change is safe to make. Fix: an ancestor walk from the importing file up to the project root (nearest first, 16-level cap), probing `<module>.py` and `<module>/__init__.py` per level; nearest-first preserves the old first-match semantics for same-dir/one-parent cases. 4 new tests incl. the verbatim issue repro and `get_impact` end-to-end.
- **Per-module strategy: `ask`/`query_context` find signatures again (#534, PR #535):** the per-module strategy writes one `context-<module>.md` per top-level srcDir and leaves the primary file as a thin overview — but the sig-index strategy enrichment merged only `context-cold.md` (hot-cold) plus the cache, so `sigmap ask` failed with "no context file found" and the `query_context` MCP tool returned an empty index on every per-module repo. Fix: enumerate `.github/context-*.md` (sorted, deterministic) and merge each — the cold-file merge generalized to every strategy split. 4 new tests on a real generated two-module fixture incl. the exact reported failure; hot-cold and full strategies verified unchanged.

### Changed
- 8 new integration tests (138 test files); bundle rebuilt; zero new dependencies.

---

## [8.28.0] — 2026-08-18

Minor release — **"Arity Guard" (v8.28, D1)**: verification now checks not just *does this function exist* but *is it being called with a plausible number of arguments* — the payoff of the v8.27 balanced scanner.

### Added
- **Arity-checked verification (#529, PR #530):** new `src/verify/arity.js` — `parseParams` turns a signature's exact parameter list into an arity range (`=` defaults and TS `?`-optionals lower `min`; `...rest`/`*args`/`**kwargs` mark the signature variadic; destructuring patterns count as one parameter; depth- and quote-aware throughout), `buildArityIndex` builds a per-name range from top-level callables in exact-param languages only (JS/TS via the balanced scanner, Python via AST; names whose signatures disagree across files are marked ambiguous and never checked; indented members excluded), `extractCallArgCounts` reads calls from answer code over masked text (nested calls and comma-containing strings count correctly; argument emptiness judged on the original text; dotted calls, definitions, `new`-expressions, and control keywords skipped), `checkArity` (variadic signatures flag only too-few). Wired into the Hallucination Guard as detector 3b — **`arity-mismatch` at medium confidence**, with the repo signature + file as the suggestion; `verify_suggestion` (MCP) and `sigmap verify-ai-output` inherit automatically; `opts.arityIndex` keeps hermetic callers unchanged. Conservative by construction: uniquely-resolved · top-level · non-variadic · undotted · known-symbol calls in JS/TS/Python code blocks only — unknowns stay `fake-symbol`. `KNOWN_LIMITATIONS.md` documents the checks and their gates.

### Changed
- 6 new integration tests incl. end-to-end through a real context file (136 test files); bundle rebuilt (151 modules); zero new dependencies.

---

## [8.27.0] — 2026-08-18

Minor release — **"Tokenizer Core I" (v8.27, G4 increment 1)**: the hand-rolled balanced scanner lands and JS/TS extraction stops truncating at the first `)` — the first slice of the v9.0 grounding track and the stated precondition for arity-checked verification (D1).

### Added
- **Shared balanced scanner (#526, PR #527):** new `src/extractors/scan.js` — three deterministic, length- and newline-preserving passes: `stripComments` (string-aware — `//` inside a string literal survives, fixing the `url = "https://x"` corruption class), `maskCode` (comments + string/template contents blanked so every delimiter found is structural), and `readBalanced` (depth-matched close index, capped). Generalizes the repo's own `maskJs`/`readBalancedParens` patterns; explicitly NOT tree-sitter — zero dependencies, deterministic by construction.

### Changed
- **JS/TS extraction is balanced (#526, PR #527):** every `\(([^)]*)\)` param capture in `javascript.js`/`typescript.js` (top-level functions, arrow consts, class members, TS interface methods) is replaced with match-to-`(` + depth-matched close — `f(a, b = g(x))`, `c = ")"`, and destructuring-brace params now capture fully, with body/anchor endpoints computed from the real close index. JS class members gain the TS control-keyword guard. TS `normalizeParams` strips types depth- and quote-aware: `(cb: (x: number) => void)` → `cb`, generics consumed with the annotation, defaults after typed params preserved (`m: Map<K,V> = new Map()` → `m = new Map()`). Shipped behind the byte-identical-or-better gate: the full existing suite passes unchanged; 12 new adversarial tests (135 test files). `KNOWN_LIMITATIONS.md` updated — nested-paren gap fixed for JS/TS, the 9 remaining Tier-2 languages stay listed for later G4 increments. Extractor-module count honestly 42 → 43 (`scan` registered as a helper so the language count stays 33).
- **Measured trade, documented honestly (v8.20 precedent):** fuller param text adds lexical tokens that dilute BM25 on the file-discovery corpus — retrieval hit@5 **82.2% → 81.1%** (one task partial → wrong), honest lift 1.76× → 1.73×, token reduction unchanged at 96.8%. **Gate-verified real** (`validate:benchmark-determinism` identical cross-suite), not harness noise. The point of the trade: params are now *exact*, which is what D1 arity-checked verification consumes — correctness over corpus points, per the grounding-first north star.

---

## [8.26.2] — 2026-08-18

Patch release — **"Honest Harness" (#522)**: the benchmark suite's cross-suite instability is diagnosed, fixed, and gated — and the headline retrieval number honestly resettles on the now-stable harness.

### Fixed
- **Benchmark cross-suite determinism (#522, PR #524):** two measured root causes. (1) The quality suite carried a stale 13-entry local copy of the retrieval harness's 21-entry `CONFIG_OVERRIDES` table and regenerated every repo unconditionally — the missing entries (express, flask, spring-petclinic, serilog) got default-srcDirs contexts, silently overwriting the canonical ones (measured: honest hit@5 77.6% → 66.4% after a quality run; flask 0.875 → 0). (2) The 20-task `retrieval` set scores against the **live SigMap repo**, whose context legitimately changes every release (measured: 0.85 → 0.55 over three releases) — real development drift, previously indistinguishable from harness noise. Fixes: a single canonical `benchmarks/config-overrides.json` loaded by both suites; the quality suite now mirrors the retrieval harness's apply/restore semantics exactly (always apply · regenerate · restore in `finally`); the honest report labels the self-repo row (`selfRepo: true`, `*` + note in output). New gate `npm run validate:benchmark-determinism` runs honest → quality → honest and fails on any divergence — verified green post-fix (identical at 77.6% / 125 tasks). 5 CI-safe source-level guard tests.

### Changed
- **Headline honesty, again:** with the harness stable, the honest baseline resettles — the previously published 82.4% hit@5 included ~5pt of unlabeled self-repo drift. The refreshed numbers in this release are the first produced under the determinism gate. 134 test files.

---

## [8.26.1] — 2026-08-18

Patch release — **"Trust Quick Wins II" (G1)**: the extraction layer gets the same honesty treatment the benchmarks got in v8.19.

### Added
- **`KNOWN_LIMITATIONS.md` + README extraction-honesty tiers (#520, PR #521):** one page stating plainly what each extractor tier can and cannot do — Tier 1 AST (Python via `python_ast.py`, regex fallback without `python3`), Tier 2 anchored regex (the 11 `withAnchor` brace languages, doc hints on 6), Tier 3 pattern/heuristic (the rest + generic fallback) — plus the truncation caps (25 signatures/file, 8 members/block) and what falls off, the nested-paren regex gap (the stated G4/D1 precondition), and the honest `verify` implication: a real symbol missing from the index flags `fake-symbol` at **medium** confidence — a conservative false positive, never a silent pass. README carries a compact "Extraction honesty" tier label linking the page. A 6-check guard test drift-locks the doc's counts to `version.json` and cross-checks the Tier-2 count against the extractors that actually call `withAnchor`.

### Changed
- 6 new guard checks (133 test files). No runtime code changed; the npm tarball is unaffected.

---

## [8.26.0] — 2026-08-18

Minor release — **"Agent Economy III" (v8.26, F3+F4)**: the optimal SigMap usage loop ships as installable agent skills in every client's native format — completing the Agent Economy pillar (F1 budget → F2 tune → F3+F4 skills).

### Added
- **`sigmap skills` (#517, PR #518):** new `src/skills/skills.js` — two canonical, deterministic skill documents: **sigmap-usage-maximizer** (F3 — the spend-minimizing loop: `ask` before any file read · `get_lines` for anchored ranges instead of whole files · `verify_suggestion` before trusting generated code · `squeeze` any big log/trace/JSON · checkpoint via `create_checkpoint`/`note` · check `get_budget` and, near budget, summarize-then-drop; token accounting reads the F1 ledger — no LLM calls) and **sigmap-config-optimizer** (the F2 playbook: `tune` → review the evidence-naming reasons → `tune --apply` → `validate`). Multi-client installer mirroring the `mcp/install.js` CLIENTS pattern: Claude Code (`.claude/skills/<skill>/SKILL.md`), Cursor (`.cursor/rules/*.mdc`), Windsurf (`.windsurf/rules/*.md`), GitHub Copilot (`.github/instructions/*.instructions.md`), and Codex — a marker-delimited block injected into `AGENTS.md` **above** the `## Auto-generated signatures` marker, so the codex adapter's regeneration preserves it (proven by an end-to-end regeneration test). Human content is never touched; every install is idempotent (`installed`/`updated`/`already`). CLI: `sigmap skills list` and `sigmap skills install [--client <name> | --all] [--json]` — plain `install` wires only clients whose parent artifact exists (the `--setup` only-touch-existing precedent); `--client`/`--all` create. Zero new dependencies.

### Changed
- 8 new integration tests (132 test files); bundle rebuilt (149 modules).

---

## [8.25.0] — 2026-08-18

Minor release — **"Agent Economy II" (v8.25, F2)**: the discovery stack becomes a config optimizer — one command that recommends (and can apply) the config a repo actually needs.

### Added
- **`sigmap tune` (#514, PR #515):** new `src/config/tune.js` — `buildTuneProposal(cwd)` packages the existing discovery stack (`resolveSourceRoots`, workspace markers, client-artifact probes) into a deterministic recommended-config diff with one evidence-naming reason per change. Five rules, explicit user choices never overridden: **srcDirs pin** (resolver roots, confidence-gated, never proposed against user-pinned dirs — pinned srcDirs are stable across runs and protected from token-budget drops), **monorepo** (fires when a workspace marker exists and the mode is off; reason names the marker — `pnpm-workspace.yaml`/`turbo.json`/`nx.json`/`lerna.json`/package.json `workspaces`), **adapters** (additive from client artifacts present: `CLAUDE.md`→claude, `.cursorrules`/`.cursor/`→cursor, `.windsurfrules`→windsurf, `AGENTS.md`→codex), **exclude** (curated vendored/generated dirs present at root — `third_party`, `external(s)`, `generated`, `testdata`, `tmp`, `.cache` … — appended with defaults preserved), **autoMaxTokens** (fires only when a pinned budget is below a labeled ~25-tokens/file heuristic estimate). `applyTuneProposal` merges into `gen-context.config.json` preserving every user key; re-proposal after apply is empty (idempotent). CLI: `sigmap tune` is read-only by default (`--dry-run` alias), `--apply` writes and points to `sigmap validate`, `--json` for agents. Zero new dependencies.

### Changed
- 10 new integration tests (131 test files); bundle rebuilt (148 modules).

---

## [8.24.0] — 2026-07-28

Minor release — **"Trust Quick Wins I" (v8.24, G3a)**: the secret-redaction engine that already protects signatures, `get_lines`, and evidence packs becomes a standalone command for arbitrary text.

### Added
- **`sigmap redact` (#511, PR #512):** new `src/security/redact.js` — `redactText()` masks only the matched secret substring (`[REDACTED:<pattern name>]`), preserving surrounding text (unlike the generation-time scanner's whole-line replacement, which is unchanged). Findings carry 1-based line numbers with per-pattern counts. CLI: `sigmap redact [file] [--json]` — file argument or stdin; redacted text on stdout (pipe-clean), summary on stderr. Reuses the existing 10-pattern bank verbatim; zero new dependencies; never throws. 6 new integration tests including an every-pattern mask sweep (130 test files).

### Changed
- Test fixtures for secret patterns are assembled at runtime (no secret-shaped literals in committed blobs) — GitHub Push Protection rejected the first push over the fake samples, which validated the detection class this command implements.

---

## [8.23.0] — 2026-07-28

Minor release — **"Agent Economy I" (v8.23, F1)**: SigMap's token savings become queryable *during* a session. A spend ledger over the existing gain log, an optional budget threshold, and context-freshness age — as a CLI command and the 21st MCP tool.

### Added
- **`sigmap budget` + MCP `get_budget` (#508, PR #509):** new `src/tracking/budget.js` — `budgetStatus()` sums the session's gain-log entries (estimated SigMap-emitted tokens: spent/baseline/saved, op count), computes remaining/pct against an optional budget, and reports generated-context age with a stale flag. Session identity: `SIGMAP_SESSION` env override, else UTC day bucket; `recordUsage` now stamps every entry with `session` (legacy entries match day buckets by timestamp prefix). New opt-in config keys `sessionBudgetTokens` and `contextTtlDays` (both default `null`). CLI: `sigmap budget [--json] [--session <key>] [--budget <tokens>]`. The MCP tool advises degrade-gracefully tactics (terse encoding, `squeeze`, summarize-then-drop) at ≥80% budget. 7 new integration tests (129 test files); tool-count guards advanced 20→21.

### Changed
- **Scope honesty by design:** the ledger counts tokens **SigMap emitted** (chars/4, labeled `estimated-tokens` on every surface) — not the host chat's total spend, which a CLI cannot see. Context freshness replaces the originally-planned prompt-cache "injection TTL", which was unverifiable and got cut in the plan audit.

---

## [8.22.0] — 2026-07-28

Minor release — **"Hard Corpus" (v8.22)**: the benchmark corpus gains a no-leakage hard split with a deterministic leakage gate, and per-repo-size buckets stop tiny repos from flattering the average. The headline retrieval number gets harder — and honest.

### Added
- **Hard-split corpus + leakage gate + size buckets (#505, PR #506):** new `src/eval/corpus.js` — a task "leaks" when its BM25-tokenized query shares a stemmed token with the tokenized basenames of its expected files; `validateTasks` flags leaky `split: "hard"` tasks as violations, and `sizeBucket` groups repos at 200/1000 scanned files (tertiles of the 43-repo corpus). New CI gate `scripts/validate-task-corpus.mjs` (exit 1 on hard-split leakage). `loadTasks` carries the optional `split` field (default `easy`). `benchmark:honest` now reports hit@5/MRR per split and per size bucket — buckets use files scanned on disk, not the budget-capped context index. 15 hand-authored hard tasks (express, flask, axios, fastify, gin), all leak-free. 8 new integration tests (128 test files).
- **MiniMax LLM-ablation provider (PR #504)** — thanks @octo-patch: `MINIMAX_API_KEY` support in `scripts/run-llm-ablation.mjs` (OpenAI-compatible endpoint, default model MiniMax-M3, `MINIMAX_BASE_URL` override) plus a pricing entry and tests.

### Changed
- **Headline honesty, again:** the leakage gate measured that **90 of 110 pre-existing easy tasks leak filename tokens**, and the new hard split scores **33.3% hit@5 vs the grep baseline's 53.3%** — with leakage removed, grep currently wins; that measured vocabulary-mismatch ceiling is what B2 (repo-mined expansion, v9.0) exists to attack. Overall corpus (125 tasks): 72.8% hit@5, honest lift 1.63× (+28pt).

---

## [8.21.0] — 2026-07-19

Minor release — **"Semantic Bridge II" (v8.21)**: doc-comment hints reach Go, Rust, and Java, and the import graph gains a principled centrality prior for ranking — flag-gated and measured.

### Added
- **Go/Rust/Java doc-comment hints (#501, PR #502):** `buildDocHints` in the Go extractor (godoc `//` blocks above top-level `func`/`type`, compiler directives `//go:`/`nolint` skipped), the Rust extractor (`///` blocks above `pub fn`/`struct`/`enum`/`trait` and impl methods, `#[attr]` lines between doc and declaration tolerated), and the Java extractor (Javadoc on type declarations **and** public/protected members; tag-only blocks produce no hint). First prose sentence, 60-char cap, appended after the line anchor as `  # <hint>` — byte-format identical to the Python/JS/TS hints. Hints are mined from the original source since `extract()` strips comments before matching; undocumented signatures are byte-identical to before.
- **Centrality rank blend (#501, PR #502, opt-in `retrieval.centralityBlend`):** new `src/graph/centrality.js` — zero-dependency power iteration over the forward import graph (damping 0.85, 20 iterations, sorted nodes, dangling mass redistributed; deterministic), max-normalized to (0,1]. `rank()` blends `0.3 × centrality` as a small additive prior onto **positively-scored files only** (`signals.centrality`) — a tie-breaker among matches, never a way to surface non-matches. Wired like `callGraphBoost`: MCP `query_context` + CLI `ask`/`--query`, all non-fatal. New A/B measure gate `scripts/run-centrality-blend-benchmark.mjs` (`npm run benchmark:centrality-blend`).

### Changed
- **Measured and gated off by default:** the centrality A/B over 90 tasks / 18 repos scored both arms at 77.8% hit@5 (+0 tasks) — non-regressing but neutral on the lexical-favoring corpus, so `retrieval.centralityBlend` ships **off** per the measure gate; the v8.22 hard-split corpus (A3) is the next chance to show a real delta. 11 new integration tests (127 test files).

---

## [8.20.0] — 2026-07-19

Minor release — **"Semantic Bridge I" (v8.20)**: the JS/TS extractors gain the same doc-comment hints Python has carried for releases, and the cross-session stores get a single inspect/prune surface.

### Added
- **JS/TS doc-comment hints (#498, PR #499):** `buildDocHints` in the JavaScript and TypeScript extractors mines the first prose sentence of the JSDoc block immediately preceding each top-level function form (exported function, exported arrow const, top-level function) and appends it after the line anchor as `  # <hint>` — byte-format identical to the Python extractor's `extractDocHint`, restoring cross-language consistency. A tempered comment-body pattern prevents cross-block hint misattribution (caught in smoke testing before landing). The semantic value is proven directly by a new vocab-mismatch fixture: a query whose vocabulary is fully disjoint from every identifier retrieves the file **only** via its hint (BM25 score 0 without).
- **`sigmap memory` (#498, PR #499):** one view over the existing `.context/` cross-session stores — session, notes, weights, evidence, gain, usage — with per-store entry counts, size, and age; `--json`; and explicit `--clear <session|notes|weights|evidence|all>`. Tracking stores (gain/usage) are listed but protected (they keep their own reset flows). No new storage, zero dependencies.

### Changed
- **Headline metric shift, documented honestly:** doc hints add English tokens that compete on the lexical-favoring corpus — one borderline task (`svelte-t002`) fell out of top-5 because competing public-API files' hints carry the query's words. **hit@5 86.4% → 85.5% task-level (−0.9pt), honest lift 2.02× → 2.00×**; grep baseline unchanged at 42.7%. Shipped default-on per the v8.18 anchors precedent and Python-parity; the v8.22 hard-split corpus (A3) will measure the semantic upside these hints exist for. 10 new integration tests (126 test files).

---

## [8.19.0] — 2026-07-19

Minor release — **"Honest Numbers" (v8.19, P0)**: the published retrieval lift now comes from a measured grep-agent comparison, not a random-file baseline, and every proxy metric says so on the label.

### Added
- **Honest grep-agent baseline benchmark (#495, PR #496):** new `scripts/run-honest-benchmark.mjs` (`npm run benchmark:honest`) scores the production ranker against an internal single-shot grep-agent baseline — a pure-Node, zero-dependency, no-child-process repo scan ranked by distinct-term coverage then occurrences, `.gitignore`-aware, deterministic ordering — on the same 110-task / 19-repo corpus and the same scorer. **Measured: SigMap 86.4% hit@5 / MRR .780 vs grep 42.7% / .228 → 2.02× lift (+43.6pt)** → `benchmarks/reports/honest-baseline.json`. `computeLatest` derives `grep_baseline_hit_at_5` + `grep_lift` from the report (optional-report pattern; hermetic fixture unaffected).
- **Claim-hygiene guard test:** `test/integration/honest-baseline.test.js` (7 checks) — report shape, derived-not-hand-typed metrics, version.json mirror, and a one-way door: the 6.4×-vs-random lift, the 13.6% random baseline, and the unsourced "10% without" claim can never reappear on README or llms surfaces; the benchmark script itself is guarded to stay child-process-free.

### Changed
- **Random-baseline lift retired from all human surfaces (#495, PR #496):** README and llms.txt/llms-full.txt now quote the measured grep-agent lift (2.02×) instead of 6.4×-vs-random; task success is labeled a **retrieval-tier proxy** ("modeled from retrieval tiers, not measured LLM sessions") and the "baseline 10%" / "up from 10%" claims are removed. The random-baseline fields (`baseline_hit_at_5`, `retrieval_lift`) remain in latest.json/version.json as data only. `readme-structure` guards advanced: README must show the grep baseline and must **not** show the random one.

---

## [8.18.0] — 2026-07-12

Minor release — **the §7.4 Phase-2 closer**: with these three changes, every quality-ceiling row in the master plan's scorecard is done or measure-gated-closed.

### Added
- **Line anchors for Kotlin, Swift, PHP, Scala, and Dart (#486, PR #487):** the v8.17 recipe applied to the remaining five brace languages — newline-preserving comment strips, brace-matched `:start-end` ranges on types, `:n-n` members, body-scan ranging for top-level functions (expression bodies and PSR next-line braces degrade to single-line anchors). All five fixture files anchor 100%; **9 brace languages** now carry Surgical Context anchors.
- **Route surface-enrichment, opt-in and measure-gated (#488, PR #489):** `collectRoutes` split out of the route-table analyzer (markdown unchanged); `enrichWithSurfaces` appends deterministic `route METHOD /path` pseudo-signatures to the defining file's rankable index entry (sorted, deduped, copy-on-write, idempotent). Config `retrieval.surfaceEnrichment` (default `false`) wired into `ask`/`--query`/`query_context`. **Measured** by the new `npm run benchmark:surface-enrichment` A/B: 280 route pseudo-sigs across 18 repos, 90 tasks — **delta +0** (the corpus never asks route-worded questions), so the default stays off per the gate; the fixture test proves the value case directly — a route-worded query retrieves the controller *only* when enriched.

### Changed
- **Docs — the agent's live loop (#490, PR #491):** new "Your agent's live loop" section in the MCP guide framing `query_context` → `get_callee_signatures` → `get_lines` → `verify_suggestion` → `get_method_impact` as what an agentic loop *calls for grounding* (grep finds; SigMap grounds); README gains the framing and the previously missing `get_method_impact` in its tool list.
- **Ranking is now anchor-invariant:** BM25 strips `:start-end` line anchors before tokenizing, so adding anchors to an extractor never shifts length normalization — this moved one borderline task from partial to **rank-1** (correct 61→62/90, task-success proxy 67.8→68.9%).
- **Headline metric shift, documented honestly:** anchors on the five new corpus languages consume real context budget, and one already-borderline Swift task (`vapor-t002`, a route-worded query) fell out of top-5 — **hit@5 87.8% → 86.7%** (stable across repeated runs, root-caused to the vapor repo). Rank-1 accuracy and task success went **up**; the trade buys Surgical Context anchors on 9 languages.

---

## [8.17.0] — 2026-07-12

Minor release — **line anchors for Java, Go, Rust, and C#** (§7.4 Lang ceiling, the roadmap's long-named "anchors for the remaining extractors" item).

### Added
- **Extractor line anchors for Java/Go/Rust/C# (#483, PR #484):** signatures from these languages now carry `:start-end` anchors — types/functions with bodies get real brace-matched ranges, single-line members get `:n-n`, Rust bodyless items (unit structs, trait declarations) get single-line anchors. Prerequisite fix folded in: the four extractors' comment strips are now **newline-preserving** (block comments previously collapsed outright, making true line numbers impossible — regression-tested with a multi-line license header above declarations). Downstream, verified: Evidence Pack `anchorCoverage` goes **0 → 1.0** on Go/Java fixtures with populated `sourceLines`, and `get_lines` (Surgical Context) works on all four languages. Expected extractor fixtures regenerated; `parseAnchor` round-trips every emitted anchor.

---

## [8.16.1] — 2026-07-12

Patch release — **benchmark hygiene**; the published package is unchanged (scripts + tests only).

### Fixed
- **Hermetic grounding benchmark (#480, PR #481):** the grounding suite regenerated the shared cached benchmark repos with a plain default config, silently overwriting the retrieval harness's per-repo-scoped contexts — later context-reading suites saw degraded indexes (the callgraph A/B measured 32.2% hit@5 instead of ~87.8%). `measureGroundingHermetic` now snapshots every context artifact before its regen and restores them byte-exactly after measuring (leftovers removed). Verified: A/B 87.8% → grounding → 87.8%; first retrieval run post-grounding 87.8% with no transient; grounding's own aggregate unchanged. The callgraph A/B also discloses it reads contexts as-is. 3 regression tests.

---

## [8.16.0] — 2026-07-12

Minor release — **Evidence Pack schema v2** (the last Machine-lever item from the master plan §7.4). Also the first published release carrying v8.15.0, which was prepared but never tagged (see its note below).

### Added
- **Evidence Pack schema v2 (#477, PR #478):** additive over v1 — `schemaVersion: '2.0'` + `schemaUrl` pointing at a **published draft-07 JSON Schema** (`sigmap.io/schemas/evidence-pack-2.json`) that CI/agents can validate packs against; **`files[].riskFactors`** exposes *every* matched risk category in precedence order (a migration touching payments carries `['migration','payment']`) while `riskLabel` stays the first factor for v1 consumers; a **`testDiscovery` provenance block** carries the measured accuracy of the stem-affix related-tests method (**F1 0.98, precision 0.971, recall 0.988** over 3,701 pairs / 28 repos) — constants sourced from the committed benchmark report and guard-tested against it; and `generator: { name, version }` records what built the pack. Byte-stable; `contextHash` determinism preserved.

---

## [8.15.0] — 2026-07-11

> **Not published as a standalone release** — prepared and merged to main, but never tagged; first shipped as part of v8.16.0.

Minor release — **call-graph ranking boost, opt-in and measure-gated**. The milestone item "call-graph edges into ranking" is done — and shipped **dark**, because the measure gate said so.

### Added
- **Call-graph ranking boost (#474, PR #475):** `buildCallFileGraph` collapses symbol edges to deterministic file-level bidirectional edges; `rank()` gains `opts.callGraph` — a single-hop, hub-suppressed neighbor boost (`callHop: 0.30`) with a `callGraphBoost` explain signal. Config-gated (non-fatal) into `ask`, `--query`, and the `query_context` MCP tool via **`retrieval.callGraphBoost` (default `false`)**. **Measured** by the new `npm run benchmark:callgraph-boost` A/B (90 tasks / 18 cached repos through the full ranker): import-graph arm 80% hit@5, +call-graph arm 80% — **delta +0, no repo moved** — so per the gate the default stays off; the boost exists for call-topology-heavy repos (Go/Java same-package) where import edges structurally can't see the relationship. The headline BM25 harness is untouched and reproduces 87.8%. Report: `benchmarks/reports/callgraph-boost.json`.

---

## [8.14.0] — 2026-07-11

Minor release — **call-graph support for Java, Go, and Rust** (GR1 language expansion). The method-level call-graph goes from 2 to 5 languages, and every consumer — `--callers`/`--callees`, blast-radius scoring, `review-pr` method-blast findings, `get_method_impact` — inherits them with no further changes.

### Added
- **Java/Go/Rust call-graph (#471, PR #472):** new def extractors in `src/graph/call-graph.js` — Go `func` + receiver methods (parenthesized return lists handled), Java methods + constructors (generics/`throws` tolerated; control-flow and `new Foo(){}` anonymous classes rejected), Rust `fn` incl. generics + `where` clauses and `impl` methods (bodiless trait declarations skipped). New **lifetime-safe `maskRust`** masker: `'a` lifetimes pass through untouched while char literals and strings are masked, preserving offsets. **Same-package resolution scope:** Go/Java call same-package functions across files with no import statement, so same-directory same-language siblings join the resolution scope (sorted, deterministic). Per North-Star #1, unparseable constructs are skipped — never a parser dep. Surface claims updated to "JS/TS, Python, Java, Go, Rust" in `--help`, the `get_method_impact` description, and the MCP guide.

---

## [8.13.0] — 2026-07-11

Minor release — **method-level blast-radius scoring** (GR2, the biggest Phase-2 lever in the master plan §7.4). The D4 call-graph finally has consumers: review findings, the PR Evidence report, and a 20th MCP tool now answer *which functions break*, not just which files.

### Added
- **Method-level blast-radius scoring (#468, PR #469):** new `src/graph/blast-radius.js` — for each changed file, reverse-BFS the method call-graph and score the change with a documented deterministic formula (`min(100, direct×4 + transitive×1)`; tiers none/low/medium/high/critical). Wired into three consumers: `review-pr` gains a `methodBlast` result field and a `method-blast` finding on high/critical tiers; the **PR Evidence** report gains a per-file `Method blast radius: N function(s) impacted (score X/100, tier)` line with top caller ids; and the new **`get_method_impact`** MCP tool (`symbol`, `direction: callers|callees`, `depth`) exposes per-symbol blast radius to agents — **19 → 20 MCP tools**. Graceful degradation when no call graph resolves; byte-stable output for a fixed tree.

---

## [8.12.0] — 2026-07-11

Minor release — **`sigmap wiki`** (D9, the final unstarted in-boundary item from the master plan §3.5 backlog). With this, every in-boundary initiative D1–D9 has shipped.

### Added
- **`sigmap wiki` — deterministic architecture narrative (#465, PR #466):** writes `.context/WIKI.md` composed entirely from data SigMap already computes — overview (indexed files, modules, signature tokens, health grade), module rollup with key files, dependency flow (hub files, entry points, cycle count from the import graph), conventions summary, and navigation pointers. Template prose only: **no LLM, no network, no timestamps** — two consecutive runs on an unchanged repo are byte-identical (regression-tested). `--out <path>` overrides the target; `--json` emits the structured data instead. Graph paths are relativized against the builder's normalized base so hubs/entries render repo-relative on macOS tmpdirs.

---

## [8.11.0] — 2026-07-11

Minor release — the **terse signature encoder** (D7 from the master plan), shipped under its measure-first gate: the public reduction number comes from a benchmark run on this repo, never borrowed from another tool's prose-compression claims.

### Added
- **`--terse` — deterministic terse signature encoding (#462, PR #463):** opt-in compaction of the generated signature block (`function `→`fn `, tightened params/arrows/exports). Measured on this repo by `npm run benchmark:terse`: **10,232 → 8,580 sig tokens (−16.1%)** across 143 files / 780 signature lines. The `:start-end` line anchor and any trailing doc hint are preserved byte-exactly, so `get_lines`, evidence packs, `parseAnchor`, and symbol extraction keep working; the ranker parses terse context files (regression-tested). `terse: false` config default — default output is byte-identical when off. New `benchmark:terse` npm script (`scripts/run-terse-benchmark.mjs`) is the only legitimate source for this number.

### Changed
- **README:** replaced the flaky Star History embed with a reliable link (PR #461); added the 'Verified on MseeP' badge below the MseeP security badge (PR #460).

---

## [8.10.0] — 2026-07-09

Minor release — **honesty fixes** from a brutal code-review audit of the CLI surface: closing the gap between what each command *claims* and what it *does*. All changes are zero-dependency, deterministic, and the bundle stays reproducible from `src/`. ~40 new regression tests.

### Added
- **`judge` — claim-level grounding (#458):** beyond token overlap, `judge` now extracts an answer's concrete symbol/file/import claims and fails any the context does not contain — catching a hallucinated symbol that pure word-overlap would pass.
- **`review-pr` — real content-based secret scan (#458):** reads changed-file contents and matches known secret patterns, flagging a hardcoded key in an innocently-named file (not just files on a sensitive path).
- **`--health` — auditable composite (#458):** the score now returns a `components[]` breakdown (every deduction, labeled), revives the previously-unused over-budget-streak signal, and adds a "context never generated" penalty.
- **Import graph — alias resolution (#458):** the dependency graph resolves `tsconfig`/`jsconfig` `paths` + `baseUrl` aliases, re-exports (`export … from`), and dynamic `import()`, lifting `--impact`, `--map`, `--callers`, `plan`, and `review-pr` at once.

### Fixed
- **`validate --query` — real signal for natural-language queries (#458):** a lowercase query like `"login rate limit"` now produces a retrieval-confidence report (top file, score, tier) instead of the previous silent no-op.
- **`plan` — wired to the real planner (#458):** the CLI now uses `createPlan()`, fixing a bug where the impact traversal ignored its depth cap and ran unbounded, plus a path-casing bug; impact is unioned across high-confidence files and test coverage is labeled honestly.
- **`gain`/`--cost` — one pricing source (#458):** removed a duplicate inline price table that disagreed with `pricing.js` (gpt-4o priced at $5 vs $2.50 /Mtok), added an explicit `costBasis`, and fixed a `--model` argument-parsing bug.
- **`conventions` — no false consistency (#458):** single lowercase-word filenames are style-neutral, so a repo of `user.ts`/`order.ts` reports "unknown" instead of a spurious "100% camelCase".
- **`--health` — never-generated repos (#458):** a project with source but no generated context is no longer scored 100/A.

### Changed
- **`suggest-profile` (#458):** infers the task profile from the staged-diff composition (test ratio, breadth, doc/config mix) instead of one commit-message keyword.
- **Extractors (JS/TS) (#458):** per-file and per-class caps now append a visible `… +N more` marker instead of silently dropping the tail of large files.
- **`--health` metric relabel (#458):** `extractorCoverage` → `languageCoverage` (it measures language diversity, not extractor quality) and is grouped under `diagnostics`.
- **`learn` / `create` labels (#458):** honest output — a manual boost/penalty ledger, and a deterministic guard runner, respectively.
- **README (#456, #454, #455):** added the MseeP.ai security assessment badge — thanks @mseep-ai; moved the Star History chart into its own section; refreshed SEO/GEO positioning content.

---

## [8.9.1] — 2026-07-06

Patch release — **CI only; the published package is unchanged from 8.9.0.** Makes the GitHub Pages docs deploy self-healing so releases stop going red on a GitHub-side transient.

### Fixed
- **Pages deploy retries GitHub's transient "try again later" (#451):** GitHub's Pages backend intermittently returns `Deployment failed, try again later` within seconds of a push-triggered deploy, and `actions/deploy-pages` treats that status as terminal — so every release's first Pages deploy went red and needed a manual re-run (the identical artifact re-deployed ~1 min later always succeeded). `.github/workflows/pages.yml` now lets the first attempt fail softly (`continue-on-error`), waits 60s for the backend to settle, and retries once with the same official action. The job is green if either attempt deploys, and only red if both fail (the rare stuck-sha case, which still needs a fresh sha). No new dependencies; no change to the npm package.

## [8.9.0] — 2026-07-06

Minor release — **the watcher, detached (D1).** `sigmap --watch` keeps the signature index fresh but held a terminal in the foreground. This adds a managed background daemon so you can start it once and forget it — the roadmap's #1 friction win. Zero-dependency, shell-free, deterministic.

### Added
- **Detached watch daemon — `sigmap daemon start|stop|status` (#447, PR #448):** runs the existing `--watch` mode as a background process, launched with `spawn(process.execPath, ['gen-context.js', '--watch'], { detached: true })` — an arguments array, never a shell command string — and tracked by a PID file under `.context/` (`daemon.pid`; output → `.context/daemon.log`). `start` does an initial generate then detaches, is idempotent (a second start reports "already running", spawns no second process), and clears a stale PID file first; `stop` sends SIGTERM and removes the PID file (a no-op when nothing is running); `status` reports the running PID and log path, exits 0 when running / 1 when not, and self-cleans a stale PID file. Every subcommand supports `--json`. New module `src/daemon/daemon.js`; CLI dispatch mirrors `sigmap mcp <sub>` and is listed in `--help`.

## [8.8.1] — 2026-07-05

Patch release — **byte-stable context, reproducible benchmark.** Closes the determinism residual tracked in #440: `gen-context` output is now byte-identical run-to-run across all 43 benchmark repos, and the retrieval benchmark reproduces a single hit@5 (87.8%) instead of flapping 85.6–87.8%. Plus a test-count derivation fix, docs/CI serving fixes, and repo hygiene.

### Fixed
- **gen-context determinism residual — token-budget recency boost (#440, PR #444):** the recency boost stamped `mtime = Date.now()` on every recently-committed file. On repos where nearly every file is "recently changed", consecutive files often landed on the *same millisecond* — so which equal-priority files shared a millisecond (and thus fell through to the `filePath` tie-break instead of sorting by a distinct mtime) shifted run to run, swapping which files survived at the budget cutoff and making the output non-byte-stable. The `Date.now()` value wasn't just a boost: it encoded the alphabetical walk order that the budget's best-first sort relied on; the nondeterminism was only the millisecond *collisions*. Replaced it with a deterministic monotonic counter (`nextRecentMtime`) that reproduces the exact same processing-order ranking without collisions. Result: all 43 benchmark repos are byte-identical across two clean runs (excluding the `Updated:` timestamp), and retrieval hit@5 reproduces at **87.8%** with identical per-repo results. Adds an integration regression guard (`test/integration/gen-context-determinism.test.js`) that runs gen-context twice on a committed fixture and asserts byte-equality — verified to fail on the old `Date.now()` behaviour.
- **Derived test count after test relocation (503a6e5):** the test-count derivation globbed `tests/**/*.py`; after relocating `test_python_ast_extractor.py` into `test/` it matched neither pattern and dropped the count, failing `check:metrics` in CI. Now counts `test/**/test_*.py` (unittest-named), which matches the relocated test and excludes the fixture.
- **Docs / CI serving (b236e08):** serve the OG banner image and the Google Search Console verification file; run the Python extractor tests in CI.

### Changed
- **Repo hygiene (a49e9c5):** dropped orphaned demo GIFs and a dead script; relocated a stray test from `tests/` into `test/`.

## [8.8.0] — 2026-07-05

Minor release — **the squeeze engine, exposed mid-session (D6).** The always-on squeeze engine (`src/squeeze/`) that powers `sigmap squeeze` was reachable only from the CLI on pasted input. This release exposes it as an MCP tool an agent can call *mid-session*, and adds a named CLI entry point for compressing an agent/tool *response*. Zero-dependency, offline, deterministic — the last A+ ceiling item (Machine 9→10): the engine already shipped, this just exposes it.

### Added
- **`squeeze_output` MCP tool (#437, PR #438):** the 19th MCP tool (18 → 19) wraps the existing `squeeze()` engine so an agent can compress noisy tool/command output — a stack trace, CI/build log, or JSON payload — before it enters context. Keeps the signal (error frames, failing steps, JSON shape), strips the noise, and enriches the top stack frame with its signature; returns the squeezed text plus token-reduction stats. Passes the input through unchanged when no squeezable structure is detected, and returns usage on empty input. No LLM, no network. New handler `squeezeOutput` in `src/mcp/handlers.js`, wired through `src/mcp/tools.js` and `src/mcp/server.js`.
- **`sigmap squeeze --response <file|->` (#437, PR #438):** names the agent/tool response input explicitly (mirroring the existing `sigmap judge --response` convention), routing it through the same squeeze engine. Supports `--json`. Documented in `--help`.

### Fixed
- **Deterministic context output — three nondeterminism sources (#440, PR #441):** `gen-context`'s signature output was not byte-stable across runs on some repos, making the retrieval benchmark's hit@5 non-reproducible. Fixes: (1) the token-budget drop-order now has a final `filePath` tie-break, so which files survive the budget no longer falls through to filesystem `readdir` order (test files sharing a git-checkout mtime tied on every prior key); (2) the source-file walk sorts `readdir` entries by name for stable section order; (3) auto source-root detection sorts its candidate enumeration and adds tie-breaks to the score sorts, so the `MAX_ROOTS` cutoff admits a deterministic directory set. Adds a resolver determinism regression guard. A residual affecting a few large repos remains tracked in #440.

## [8.7.1] — 2026-07-05

Patch release — **multi-model cost savings + verified pricing.** The quality benchmark reported API input-cost savings for GPT-4o only; it now reports GPT-4o, Claude Sonnet, and Claude Haiku, and the hardcoded Claude rates were corrected to current published pricing.

### Changed
- **Multi-model cost savings (#433, PR #434):** `scripts/run-quality-benchmark.mjs` adds Claude Haiku to the pricing model and emits a per-model "cost savings by model" table (GPT-4o · Claude Sonnet · Claude Haiku). `docs-vp/guide/quality-benchmark.md` now shows all three models in the cost table, headline, and frontmatter. Pricing verified 2026-07 (per 1M input tokens): GPT-4o $2.50, Claude Sonnet 5/4.6 $3.00, Claude Haiku 4.5 $1.00.

### Fixed
- **Stale Claude pricing (#433, PR #434):** `src/tracking/pricing.js` (the `sigmap gain` dashboard's cost assumptions) corrected to current published rates — Claude Haiku $0.80→$1.00 and Claude Opus $15.00→$5.00 (Opus 4.8). GPT-4o ($2.50) and Sonnet ($3.00) were already correct.

## [8.7.0] — 2026-07-05

Minor release — **method/caller-level call-graph (D4 v1): the graph goes from files to functions.** SigMap's dependency graph was file-level only (imports → `--impact`/`get_impact`). This adds **symbol-level** edges — *which function calls which function* — and the **method-level blast radius** of changing a single symbol. Deterministic, zero-dependency, JS/TS + Python. This is the plan's single hardest unbuilt gap and the biggest remaining lever on graph intelligence (v9.5 GR1).

### Added
- **Method/caller-level call-graph (#429, PR #430):** new `src/graph/call-graph.js` builds symbol edges keyed by `relPath#symbol` for **JS/TS + Python**. Definitions are extracted with real body ranges (brace-matching for JS, indentation for Python) over **comment- and string-masked** source, so braces/calls inside literals never create phantom edges. Each call site is resolved with **high precision** — a call binds to a definition of that name in the **same file** first, then in a **directly-imported file** (reusing the existing file-level import graph); names with no repo definition produce **no edge**, avoiding global name-collision noise. Public API: `buildCallGraph(cwd)` → `{ forward, reverse, defs }`, `methodImpact(symbol)` (transitive callers = method blast radius), `methodCallees(symbol)` (what it transitively calls), plus formatters mirroring `src/graph/impact.js`.
- **`--callers` / `--callees` CLI (#429, PR #430):** `sigmap --callers <symbol>` prints the method-level blast radius (every function that transitively calls `<symbol>`); `sigmap --callees <symbol>` prints what it calls. Both accept a bare name or a `file#symbol` id, support `--json` and `--depth <n>` (0 = unlimited), and mirror the `--impact` command. Documented in `--help`.

## [8.6.0] — 2026-07-05

Minor release — **Phase 1 "bank the A": the grounding moat's supporting surface.** Three master-plan items land together: a self-contained, third-party-runnable benchmark harness (G1), installed dependency version pins in the generated context header (D8), and `verify` promoted to a documented flagship command (G2). All zero-dependency, deterministic, and in-boundary.

### Added
- **Public benchmark harness (#425, PR #426):** new `public-benchmarks/` — a self-contained, third-party-runnable retrieval harness. `repos.csv` (18 real repos pinned to exact commits), `queries.json` (90 natural-language query → expected-file tasks), `run.sh` (shallow-clones the pinned repos, then scores), `score.mjs` (maps each repo with `gen-context.js`, ranks with the **shipped** identifier-aware BM25 ranker `src/retrieval/bm25.js`, reports hit@1/hit@5/MRR), and a methodology `README.md`. Deterministic — pinned commits + a byte-stable map + rank-only math → the same numbers on any machine; no LLM, no API keys, no external deps. Dev-only (excluded from the npm package). Turns the published retrieval numbers from a claim into a third-party-verifiable fact (v9.0 G1).
- **Version pins in the context header (#425, PR #426):** the generated header now carries a `## versions (installed direct deps)` block of sorted `name@version` pins for installed JS + Python direct dependencies, so agents reading `CLAUDE.md`/`AGENTS.md` ground against what is **actually installed here** (compounds with the G5/D5 verify moat). New `collectVersionPins(cwd)` in `src/verify/lib-index.js` (versions only — no symbol parsing, cheap enough to run per-build); gated by a new `versionPins` config key (default on). Byte-stable given a fixed installed tree (D8).

### Changed
- **`sigmap verify` — the grounding flagship (#425, PR #426):** `verify` is now a first-class alias of `verify-ai-output` (identical flags, output, and exit codes), with a dedicated flagship section near the top of the README and a `--help` entry. Positions the deterministic grounding guard — the one capability no agentic-grep loop or competitor offers — as the headline (v9.0 G2).

## [8.5.0] — 2026-07-05

Minor release — **deterministic query expansion (a vocabulary-mismatch recall aid).** The BM25 ranker now bridges common code-domain synonyms/abbreviations so a query for `authentication` can still surface a file whose signatures only say `auth`. Zero-dependency, deterministic. **Honest framing:** measured on the retrieval benchmark, this is **benchmark-neutral** (hit@5 unchanged within the harness's 86.7–87.8% noise band at the shipped weight) — not a hit@5 improvement. The benefit is for real users whose query vocabulary differs from the code, a case the curated benchmark doesn't exercise.

### Added
- **Query expansion (#421, PR #422):** `src/retrieval/bm25.js` gains a curated, high-precision synonym/abbreviation table (`auth`↔`authentication`/`login`, `db`↔`database`, `ctx`↔`context`, `config`↔`configuration`, `req`/`res`, `init`, `impl`, …). `expandQuery()` adds synonyms to the query tokens at a **discount weight (0.15)** so an exact-term match always outranks a synonym-only match; documents are unchanged. Wired through the ranker, so `sigmap ask`, `--query`, and MCP `query_context` all benefit. A weight sweep confirmed higher weights regress retrieval, so 0.15 (benchmark-neutral) is the shipped setting.

## [8.4.0] — 2026-07-05

Minor release — **PR Evidence Report (v9.0 G3): a branded, deterministic review artifact.** SigMap already had the pieces — `review-pr` findings and `get_diff_context` — but no single Markdown comment an agent or CI could post on a PR. This adds it: one report that answers *"what changed, what it touches, and what to test"*, with no LLM.

### Added
- **PR Evidence Report (#417, PR #418):** new `src/review/pr-evidence.js` — `buildPrEvidence(changedFiles, cwd)` folds together, per changed file, its extracted **signatures**, **blast radius** (direct/transitive importers, impacted tests + routes), cross-language **related tests**, a **risk label**, and the **`review-pr` findings** (scope drift, god-node edits, missing tests, security-sensitive files). `formatPrEvidenceMarkdown` renders the branded **"🔍 PR Evidence Report"** — with **no wall-clock timestamp**, so it's byte-stable given a fixed tree (diff-friendly as a comment). Exposed via `sigmap review-pr --markdown` (alias `--evidence`); honors `--staged`/`--base`; the exit code reflects the review pass/fail so CI can both post the comment and gate on it. Reuses shipped zero-dep modules only; git stays behind the shell-free `git()` util.

## [8.3.0] — 2026-07-05

Minor release — **Python site-packages grounding: the moat now spans both major ecosystems.** v8.1/v8.2 built local-library grounding for JS/TS (`node_modules` `.d.ts`); this extends it to **Python**, so `verify-ai-output` and the `verify_suggestion` MCP tool ground AI-suggested Python code against the libraries actually installed in the project's venv — with pinned versions (D8). Zero-dependency, no Python runtime, deterministic.

### Added
- **Python site-packages grounding (#413, PR #414):** `buildLibraryIndex` (`src/verify/lib-index.js`) gains a Python pass alongside the JS/TS one. It reads direct deps from `requirements.txt` / `pyproject.toml` (PEP 621 `[project].dependencies` + Poetry), discovers the venv `site-packages` (`.venv|venv|env` → `lib/python*/site-packages`, or `Lib/site-packages` on Windows) **without spawning Python**, resolves each dep's installed module + version (`*.dist-info`, D8) with PEP 503 import-name normalization, and extracts exported names from the package's `__init__.py`/`.pyi` (`__all__`, top-level `def`/`class`, public assignments, and `from … import` re-exports). Both ecosystems merge into one symbol index — genuine installed-Python-library calls stop being false-flagged as `fake-symbol`. Byte-stable given a fixed installed tree; cached via `src/cache/sig-cache.js`; graceful on missing venv / unresolved deps.

## [8.2.0] — 2026-07-04

Minor release — **`verify_suggestion` MCP tool: the grounding moat, made consumable by agents.** v8.1.0 built local-library grounding inside the `verify-ai-output` CLI; this exposes it as the **18th MCP tool**, so a coding agent can verify its own generated code against the repo **and the libraries actually installed** in `node_modules` — *before it writes* — and get back the flagged issues plus the pinned versions it verified against (D8).

### Added
- **`verify_suggestion` MCP tool (#409, PR #410):** ground an AI code suggestion before writing it. `verify_suggestion({ code })` runs the Hallucination Guard against the repo signature index **and** the installed-library symbol index (the G5/D5 moat), returning a clean/✗ verdict, one line per issue (fake file / import / symbol / npm-script, with closest-match suggestions), and a **D8** line listing the installed libraries it verified against with pinned versions (`name@version`). Deterministic, offline, zero-dependency. Reuses the shipped `verify()` core; graceful on missing/empty `code`. MCP surface **17 → 18 tools**.

## [8.1.0] — 2026-07-04

Minor release — **v9.0 G5/D5: the local-library signature index (the private-API grounding moat, v1).** SigMap's hallucination guard can now verify AI suggestions against the libraries **actually installed** in `node_modules`, not just declared dependency *names*. This is a capability no competitor offers — Context7 knows only *public* library docs; SigMap grounds against the real installed tree. Local, zero-dependency, deterministic (byte-stable given a fixed installed tree).

### Added
- **Local-library signature index (#405, PR #406):** new `src/verify/lib-index.js` — `buildLibraryIndex(cwd)` resolves the **direct** dependencies declared in `package.json`, locates each under `node_modules/<dep>`, reads its version (**D8 version pinning**) and TypeScript declaration entry (`types`/`typings`, else `index.d.ts`), and deterministically extracts the exported symbol names. Bounded (per-file + dep caps), cached via `src/cache/sig-cache.js`, and graceful on missing/untyped/malformed packages.
- **Installed-library grounding in `verify-ai-output`:** `verify()` now unions installed-library symbols into its known-symbol universe, so genuine library calls (e.g. `Router()`, `debounce()`) stop being false-flagged as `fake-symbol`. The result summary gains `librariesIndexed` and `libraries` (`name@version`, D8). Auto-runs from the project's `node_modules`; opt-out via `libIndex:false`. Scope v1 is JS/TS `.d.ts`; Python site-packages and a standalone `verify_suggestion` MCP tool are deferred to a follow-up.

## [8.0.0] — 2026-07-04

Major release — **v8.5 "Repo-Context Coverage & Test Discovery" (C1 + C2 + C3).** Marks the v8 milestone: the signature map now reaches beyond functions/classes/routes into the repo's operational surface, impl→test discovery is measured rather than best-effort, and every Evidence Pack file carries a risk label from a richer, precedence-ordered set. All zero-dependency, deterministic, and in-boundary with the North-Star constraints. **No breaking API changes** — the `8.0.0` bump aligns the published version with the roadmap's v8 framing; existing `riskLabel`/`relatedTests` consumers keep working.

### Added
- **C1 — Repo-context coverage expansion (#402):** four dedicated zero-dep map analyzers under `src/map/` (mirroring `route-table.js`), wired into `gen-project-map.js` and the MCP `get_map` `MAP_SECTIONS` — `env-schema.js` (**Environment variables** — env reads across JS/TS/Python/Ruby/Go + `.env.example` keys), `build-ci.js` (**Build & CI** — npm/pnpm scripts, GitHub Actions workflows, Makefile targets), `config-manifest.js` (**Config & manifests** — package manifests across npm/Python/Rust/Go/Maven/Gradle/Ruby/PHP + notable config files), and `migrations.js` (**Database migrations** — Rails/Alembic/Prisma/Flyway/timestamped-SQL detection). `PROJECT_MAP.md` and `get_map` now surface all four sections.
- **C2 — Measured test discovery (#402):** `findRelatedTests` now normalizes cross-language test conventions (`test_x.py`↔`x.py`, `x_test.go`↔`x.go`, `XTest.java`↔`X.java`, `x.spec.ts`↔`x.ts`). New reproducible benchmark `scripts/run-test-discovery-benchmark.mjs` (`npm run benchmark:test-discovery`) scores it against an independent canonical-name gold oracle over `benchmarks/repos` — no LLM, pure string math — measuring **F1 98.0%, hit@1 97.4% across 28 repos / 3,701 gold pairs**. The headline number is surfaced in `benchmarks/latest.json` under `test_discovery`.
- **C3 — Richer risk labels (#402):** `riskLabelFor` now returns the v8.5 set — `migration | payment | auth | security | public-api | config | test | generated | source` — with strict most-specific-risk precedence (a migration touching auth is still `migration`; payment/auth outrank the generic `security` bucket). `test`/`generated`/`config`/`source` semantics are preserved so `findRelatedTests` and the verifier keep working. Extended coverage in `test/integration/evidence-pack.test.js`, `project-map.test.js`, and `benchmark-latest.test.js`.

### Fixed
- **Comparison-chart correctness multiplier (#399):** corrected the stale answer-correctness multiplier badge in `docs/comparison-chart.svg` (×5.2 → ×6.8) to match the current task-success benchmark.

## [7.31.0] — 2026-07-02

Minor release — **identifier-aware BM25 re-ranker.** Plain exact-token TF-IDF missed queries whose terms live *inside* code identifiers — `component emit` never surfaced `componentEmits` because that is one token sharing no exact term with the query. This was the dominant retrieval-miss cause. The new ranker splits identifiers, stems lightly, boosts path tokens, and scores with length-normalized BM25. Deterministic, zero new dependencies, no LLM/embeddings.

### Added
- **Identifier-aware BM25 re-ranker (#395, #396):** new zero-dependency `src/retrieval/bm25.js` with (1) identifier-aware tokenization (split camelCase / snake_case), (2) light stemming (`emits` → `emit`, `options` → `option`), (3) path-token boost (filename weighed 3×), and (4) BM25 length-normalized scoring instead of raw TF-IDF. Wired into the core ranker (`src/retrieval/ranker.js`) as the base relevance score — so `sigmap ask`, `sigmap --query`, and MCP `query_context` all benefit — with the existing negative-signal penalty and recency/graph/learned boosts layered on top. Also drives the benchmark runner (`src/eval/runner.js`) and the dev retrieval benchmark.
- **BM25 unit tests (#396):** `test/integration/bm25.test.js` covers tokenization, stemming, path boost, the `component emit` → `componentEmits` motivating case, and deterministic tie-breaking.

### Changed
- **Retrieval benchmark refreshed:** on the 18-repo / 90-task suite, hit@5 rose **75.6% → 86.7%** (retrieval lift 5.6× → 6.4×), with rank-1 gains on flask, spring-petclinic, rails, and svelte (60% → 100%). The task-completion proxy also improved (task success 52.2% → 67.8%, prompts/task 1.72 → 1.46) since it retrieves through the same ranker. Residual misses (vapor, serilog) are files whose signatures genuinely lack the query vocabulary — out of scope, they need semantic retrieval.

## [7.30.0] — 2026-06-23

Minor release — **v8.0 E2 + E4 (the "Pivot"):** completes v8.0 by repositioning every public surface to the chosen framing — *"the deterministic, verifiable grounding layer for AI code work"* — and framing coding agents as **consumers, not competitors**. The Evidence Pack code (E1/E3/D3 + `mcp install`) already shipped in 7.27–7.29; this is the positioning half. Docs/strings only — no runtime behaviour change, zero new dependencies.

### Added
- **Agent recipes (#389):** new README "Agent recipes" section with copy-paste setup for Claude Code, Cursor, Cline, Continue, Aider, OpenHands, and Codex CLI — each via `sigmap mcp install <client>` or a deterministic Evidence Pack, positioning agents as consumers of SigMap's map.
- **Surface docs for shipped commands (#389):** README now documents `sigmap evidence` (deterministic Evidence Pack JSON/Markdown) and `sigmap doctor` (setup diagnostics), which shipped in code but were undocumented.
- **Repositioning gate (#389):** `test/integration/repositioning.test.js` makes the pivot non-regressable — asserts the grounding-layer framing on README/`llms.txt`/docs `<title>`, recipes for every named agent, and the documented commands.

### Changed
- **E2 repositioning (#389):** README tagline, "What is SigMap?", "Why SigMap?" (token reduction demoted to proof) and the compare table; `docs/index.html` title/meta/keywords/JSON-LD + hero (and the stale `softwareVersion` 5.8.0 → current); `llms.txt`/`llms-full.txt` regenerated from `scripts/llms-manual.mjs`; the per-project adapter tagline in `src/format/llms-txt.js` (bundle rebuilt, reproducible); `docs/_config.yml`. The literal `context-engine` remains only inside the published JetBrains plugin URL slug.
- **Structure guards updated (#389):** `readme-structure.test.js` tagline/compare-table assertions moved to the new copy; `version-json.test.js` now derives the docs `softwareVersion` from `version.json` instead of a hardcoded stale value.

## [7.29.0] — 2026-06-23

Minor release — **v8.0 E4:** one-command, per-client MCP install so a cold user reaches a working MCP setup fast (the v8.0 <5-minute-quickstart exit gate).

### Added
- **`sigmap mcp install <client>` (#385):** targeted MCP wiring for a single client — `claude`, `cursor`, `windsurf`, `vscode`, `zed`, `codex`, `gemini`, `opencode`, or portable `mcp` (`.mcp.json`). Unlike `sigmap --setup` (which wires *every* editor at once and only updates configs that already exist), this **creates** the config dir/file when absent, is idempotent (re-running reports already-registered, never duplicates), and emits the correct shape per client — `mcpServers` JSON, Zed `context_servers`, or Codex YAML. `--global` selects the user-level config for clients that have both a project and a global scope (Windsurf, OpenCode). Composed in the zero-dep `src/mcp/install.js` — no system-shell spawns, no install scripts.
- **`sigmap mcp list` (#385):** lists every supported MCP client and its resolved config path (`--json` for a machine-readable array).

### Changed
- Regenerated `llms-full.txt` so the published surface lists the new `mcp install`/`mcp list` commands.

### Fixed
- Hardened two `--ci --min-coverage` integration tests (#385) that were order- and environment-dependent — they hard-coded an "unreachable" 99% threshold, but once the suite generates a full `src/` context the repo's measured coverage reaches 99–100%. They now pin the threshold relative to the actual measured coverage, so the gate-fails-above-achievable property holds deterministically everywhere.

## [7.28.0] — 2026-06-23

Minor release — **v8.0 E3:** a one-shot setup doctor so a cold user reaches a useful answer fast.

### Added
- **`sigmap doctor` (#381):** a one-shot diagnostic that runs seven resilient checks — git repository, config & source roots, generated context file, signature index, index freshness, coverage, and MCP wiring — and prints an **actionable fix** for anything wrong (e.g. "run: npx sigmap", "run: sigmap --setup", "increase maxTokens or expand srcDirs"). `sigmap doctor --json` emits `{ checks, ok, errors, warnings }`; the command exits **1** on a hard failure (no context file / invalid config) and **0** otherwise, so it is usable in CI. Composed from `loadConfig`, `coverageScore`, `buildSigIndex`, and the known adapter-output / MCP-config paths — zero new runtime dependencies, no system-shell spawns.

### Changed
- **Release CI self-heals `develop` (#380):** the develop→main release PR's head branch is `develop`, which the repo's delete-branch-on-merge setting removes on every release; the "Sync develop with main" workflow now fetches `main` and recreates `develop` from it when the ref is missing (else merges `main` in), so `develop` no longer needs manual restoration after a release.

## [7.27.0] — 2026-06-22

Minor release — **v8.0 D3:** two new MCP tools, taking the server from 15 to 17 tools. Both are composed from data SigMap already computes — zero new runtime dependencies, no system-shell spawns.

### Added
- **`get_diff_context` MCP tool (#376):** for every changed file (working tree, staged via `staged`, or vs a base ref via `base`) returns its current **signatures** + **blast radius** (direct importers, transitive count, affected tests/routes) + a risk label — one call gives an agent everything a review or a safe edit needs. Lists changed files **shell-free** through `src/util/git.js` (no `/bin/sh`). Optional `depth` controls the blast-radius BFS.
- **`get_architecture_overview` MCP tool (#376):** a one-call codebase map — module breakdown (files/tokens), the most depended-on **hub files**, the dependency-**cycle** count, and route totals. Extends `get_map` for orienting in an unfamiliar repo. Composed from `buildSigIndex`, `buildFromCwd`, and `detectCycles`.

### Changed
- MCP surface count is now **17 tools** across `--help`, README, `docs-vp/guide/mcp.md`, `version.json` (`mcp_tools`), and the generated `llms.txt`/`llms-full.txt`.

## [7.26.0] — 2026-06-22

Minor release — **v8.0 "The Evidence Pack & the Pivot" (E1):** the keystone artifact that makes SigMap consumable by machines instead of copy-paste.

### Added
- **Evidence Pack JSON v1 (#372):** new `sigmap evidence "<query>"` command emits a deterministic, machine-consumable signature-and-evidence map — a byte-stable JSON artifact (plus a `--markdown`/`--md` handoff rendering) that an agent or CI can ingest directly, every entry anchored to a real file, symbol, and line range. Schema v1: `{ schemaVersion, query, intent, files:[{ path, symbols, reason, confidence, sourceLines, relatedTests, riskLabel }], tokenBudget, droppedFiles, grounding:{ symbolCount, anchoredSymbols, anchorCoverage, contextHash, deterministic } }`. Composed entirely from shipped zero-dep modules (ranker, line-anchor parsing, security scanner, sha256 grounding hash). The pack carries **no wall-clock timestamp** — an unchanged repo yields byte-identical output and a stable `grounding.contextHash`, so the artifact is auditable. CLI flags: `--top`, `--budget`, `--out`; always writes `.context/evidence-pack.json`. `riskLabel` ∈ {generated, test, config, security, source} and `relatedTests` are best-effort v1 (measured test-discovery and richer labels land in v8.5).

---

## [7.25.2] — 2026-06-22

Patch release — **Trust Hygiene (H2):** reproducible bundle build. Completes the v7.25.x "Trust Hygiene" milestone (H1+H2+H3+H4 all shipped).

### Added
- **Reproducible bundle build (#369):** `scripts/build-bundle.mjs` (`npm run build:bundle`) deterministically regenerates the embedded `__factories` of `gen-context.js` from `src/` + `packages/adapters/` — sorted and de-duplicated — between two markers, leaving the preamble and the hand-written CLI core byte-identical. `build:bundle --check` asserts the committed bundle equals a fresh build and is wired into `prepublishOnly` and CI (next to the existing standalone `bundle-smoke` test on Node 18/20/22). A new `bundle-repro` test pins byte-for-byte reproducibility.

### Fixed
- **Duplicate / missing bundled modules (#369):** the bundle carried a duplicate `./src/eval/llm-ablation` factory (124 blocks for 115 `src/` modules) because `check-bundle --fix` prepended on each run; it now regenerates the whole section via `build-bundle`, so duplicates can't recur. The `willow` adapter — silently never embedded (the integrity check only verified `src/`) — is now bundled. The canonical bundle is **125 modules, one factory each**.

---

## [7.25.1] — 2026-06-21

Patch release — **Trust Hygiene (H4):** document the real CLI / MCP / adapter surface. Completes the v7.25.x milestone's documentation goals (only H2, the reproducible bundle build, remains).

### Added
- **Document the shipped surface (#366):** `sigmap --help` now lists the five wired-but-undocumented commands — `conventions`, `scaffold`, `verify-plan`, `review-pr`, and `create` (the grounded-creation pipeline). The README gains a "Grounded creation & guardrails" section, lists all 15 MCP tools, and adds the `willow` adapter to the integrations table. A new `surface-docs` test pins the documented surface to source (`--help` must list the commands, README's MCP count must equal `TOOLS.length`, every `listAdapters()` entry must appear in the README table), so the docs can never silently undersell the product again.

### Fixed
- **MCP tool undercount (#366):** the README advertised "10 on-demand tools" while the server ships **15** — corrected and now gated by the `surface-docs` test.

---

## [7.25.0] — 2026-06-21

Minor release — **Trust Hygiene (H1 + H3):** one generated source of benchmark truth, gated in CI. First installment of the v7.25.x milestone.

### Added
- **Single source of benchmark truth (#363):** `benchmarks/latest.json` is now generated from the benchmark reports (`scripts/gen-benchmark-latest.mjs`), and `version.json` metrics, `README.md` (via `<!--SM:KEY-->` markers), and `llms.txt`/`llms-full.txt` all read from it (`scripts/sync-metrics.mjs`). Every hand-typed metric is removed — published numbers can no longer silently drift from the measured reports. New `npm run metrics:sync` regenerates the whole chain; `npm run check:metrics` gates it in `prepublishOnly` **and** CI.
- **Truthful `version.json` (#363):** `languages`, `extractors`, `mcp_tools`, and `tests` are auto-derived from source via a shared `scripts/lib/source-meta.mjs` (the same derivation the llms generator uses, so the language count can never diverge). Added the `extractors` field.

### Changed
- **Every published number traces to one fresh, gated benchmark run (#363):** the long-standing drift (committed reports vs hand-typed README/`version.json`/`llms.txt`) is eliminated — all surfaces now derive from `benchmarks/latest.json`. This release regenerates that file from a **live** benchmark run (2026-06-21, `sigmap-v7.25-main`, 21 repos): hit@5 **75.6%** (13.6% baseline, 5.6× lift), token reduction **97%**, task success **52.2%**, prompts/task **1.72 → 2.84**, prompt reduction **39.4%**. `languages` corrected `31 → 33`; `extractors` (42) now reported.

---

## [7.24.2] — 2026-06-19

Patch release — surface the StarMapper stargazer map in the docs.

### Added
- **StarMapper stargazer-map badge + link (#360):** the README badge row gains a StarMapper badge and the Support section a "stargazers around the world" link; the docs site adds a community link — all pointing to the [StarMapper map](https://starmapper.bruniaux.com/manojmallick/sigmap) (517 stars across 37 countries). StarMapper is a client-rendered SPA with no verifiable badge endpoint, so a reliable shields.io static badge links to the map rather than embedding an unverifiable image. A README-structure test pins the StarMapper URL.

---

## [7.24.1] — 2026-06-19

Patch release — publish the first measured §9 grounding result.

### Added
- **§9 grounding result published (`version.json` `ablation`):** the first averaged §9 LLM A/B ablation on the fact-question corpus (v7.24.0) — 5 runs × 100 repo-fact tasks, Gemini `gemini-2.5-flash`. With SigMap's exact-signature grounding, flagged codebase-fact errors fell from **99.8 [99–100]** to **0.2 [0–1]** per 100 outputs (mean delta **99.6**). The ungrounded model, with no repo knowledge, fabricates a plausible-but-wrong file path on essentially every task (`src/sigmap/utils.py`, `src/sigmap/extract.py`, …); the grounded model — given exact signatures grouped by file — states the correct path. This measures **factual-recall grounding** (faithful use of provided context), not generative code correctness. Recorded under a new `ablation` block in `version.json`, separate from the retrieval/token/task metrics.

---

## [7.24.0] — 2026-06-19

Minor release — redesign the §9 ablation corpus so it measures grounding, not guard precision.

### Changed
- **§9 ablation corpus → checkable repo-fact questions (#356):** the previous "write a minimal example that requires X" tasks inherently elicited placeholder scaffolding (`src/main.js`, `minimal.js`, real modules referenced by basename), which a string-based guard cannot distinguish from claimed repo files — so the metric measured guard precision, not grounding. A 100-task run confirmed grounding drives *genuine* invented-file hallucinations to ~0 while with-arm scaffolding noise masked it (9 → 7). `scripts/gen-ablation-corpus.mjs` now generates fact questions — *"which file defines `<name>`, and what are its parameters?"* — where a wrong file path is an unambiguous, checkable hallucination and the prompt forbids example code. The grounded arm (given exact signatures grouped by file) answers correctly; the ungrounded arm must guess. Task ids `call-` → `fact-`; 100 real-symbol tasks; a regression test pins the methodology. Run: `npm run benchmark:llm-ablation -- --runs 5 --save`.

---

## [7.23.0] — 2026-06-19

Minor release — make the §9 LLM ablation produce a statistically stable number.

### Added
- **§9 ablation: `--runs N` averaging + 100-task corpus (#353):** the cleaned-guard §9 result is directionally clear (grounding cuts flagged codebase-fact errors ~13 → 3 per 100) but at N=40 with single-digit raw counts a single pass is noisy. `scripts/run-llm-ablation.mjs` gains `--runs N` (default 1) that runs the full task set N times with **fresh model calls per pass** and prints a mean ± [min–max] summary; `src/eval/llm-ablation.js` adds a pure, unit-tested `aggregateRuns(aggregates[])` (mean/min/max of without/with per-100 and delta). The committed corpus (`benchmarks/llm-ablation-tasks.json`) expands from 40 to **100** real-symbol tasks (`gen-ablation-corpus.mjs` default 40 → 100) for a tighter single-run estimate. The network touch stays confined to `scripts/`; the offline harness is unchanged. Run the robust headline with `npm run benchmark:llm-ablation -- --runs 5 --save`.

---

## [7.22.2] — 2026-06-19

Patch release — clears the two remaining `verify-ai-output` false-positive classes surfaced by the §9 ablation.

### Fixed
- **`verify-ai-output` no longer flags camelCase placeholders or documentation-placeholder imports (#350):** continuing from #347, the Hallucination Guard now also skips camelCase/Pascal placeholder filenames (`myExample.js`, `exampleConfig.ts`) via a case-boundary rule that still flags ordinary words (`resample.js`), and the `fake-import` detector skips obvious documentation placeholders (`@scope/utils`, `some-module`, `./local-file`, `./path/to/…`) while still flagging genuine missing packages and unresolved relative imports. In the §9 re-run after #347, grounding genuinely fixed 6 mis-path flags but the guard re-flagged 4 illustrative tokens (net +2); suppressing those exposes the true grounding signal (on those outputs, with-grounding flags drop 10 → 6, delta +2 → +9). The bundled `src/verify/parsers` and `src/verify/hallucination-guard` factories were regenerated for standalone-binary parity.

---

## [7.22.1] — 2026-06-18

Patch release — hardens the `verify-ai-output` file-path extractor against the dominant false-positive class.

### Fixed
- **`verify-ai-output` no longer flags runtime/library names or placeholder filenames (#347):** `extractFilePaths` now skips well-known `X.js` product names (`node.js`, `next.js`, `vue.js`, `express.js`, `three.js`, `d3.js`, …) and illustrative placeholder basenames (`example`/`sample`/`demo`/`placeholder`, including `minimal-example.js`). Genuine repo-shaped paths (`src/foo/bar.js`, `main.js`, `index.ts`) are still extracted, so real hallucinations are unaffected. This removes the dominant Hallucination Guard false-positive class — in the §9 ablation, 22 of ~34 flags were literally "Node.js" — turning the directional grounding delta into a clean signal. The bundled `src/verify/parsers` factory was regenerated for standalone-binary parity.

---

## [7.22.0] — 2026-06-18

Minor release — realistic §9 ablation (real-symbol corpus, exact-signature grounding, --verbose) + Gemini model fix.

### Added
- **Realistic §9 ablation — real-symbol corpus, exact-signature grounding, `--verbose` (#344):** the LLM A/B ablation now measures something meaningful. `buildGrounding` emits **exact signatures grouped by file** (what `get_callee_signatures` returns, bounded by `maxSignatures`) instead of a flat symbol-name dump — the real product behavior. New `scripts/gen-ablation-corpus.mjs` generates ~40 tasks from the repo's actual exported symbols/files (`benchmarks/llm-ablation-tasks.json`). `src/eval/llm-ablation.js` adds `scoreAnswerDetail` (count + issues) and `runAblation`'s `collectIssues`; the runner's `--verbose` prints every flagged item per arm. A 40-task Gemini run showed grounding reduced flagged errors 62.5 → 22.5 per 100 (directionally positive vs the earlier 4-task noise) — and `--verbose` revealed most flags are `verify-ai-output` file-path false-positives (e.g. "Node.js"), the next thing to harden before publishing a number.

### Fixed
- **Gemini default model (#343):** the ablation runner's default `gemini-2.0-flash` was retired by AI Studio (404 NOT_FOUND); the default is now the live `gemini-2.5-flash`. The `--model` flag selects any model.

---

## [7.21.0] — 2026-06-18

Minor release — LLM ablation runner gains a Gemini (AI Studio) provider.

### Added
- **Gemini provider for the §9 LLM A/B ablation runner (#340):** `scripts/run-llm-ablation.mjs` now supports Google Gemini via the AI Studio / Generative Language API (`generateContent`) alongside Anthropic. The provider is auto-detected from whichever key is present (`GEMINI_API_KEY` / `GOOGLE_API_KEY` → gemini; `ANTHROPIC_API_KEY` → anthropic); `--provider` and `--model` override, with a sensible default model per provider (`gemini-2.0-flash` / `claude-sonnet-4-6`). The no-key path lists both providers and exits 0. Run with `GEMINI_API_KEY=… npm run benchmark:llm-ablation`. The network fetch stays confined to `scripts/` — never the published library surface; the offline harness (`src/eval/llm-ablation.js`) is unchanged.

---

## [7.20.0] — 2026-06-18

Minor release — `init` writes a Creation workflow block into CLAUDE.md (grounded codegen, Gap 2 §6.2 — completes the plan).

### Added
- **`sigmap --init` documents the grounded-creation workflow in CLAUDE.md (#337):** the final IMPL item. `--init` now injects a marker-delimited "Creation workflow" block describing the four-stage pipeline (`scaffold` → `verify-plan` → `verify-ai-output` → `review-pr`, orchestrated by `sigmap create`) so an agent reading CLAUDE.md knows the guard-rail workflow exists. New zero-dependency, bundle-safe `src/init/creation-workflow.js` (`renderCreationWorkflowBlock`, `injectCreationWorkflow`); idempotent and marker-scoped (`<!-- sigmap-creation-workflow:start -->` … `:end -->`), it creates CLAUDE.md if absent, preserves human content, and coexists with the conventions + auto-generated-signatures blocks. **With this, every item in the grounded-codegen implementation plan is shipped** (the §9 LLM A/B ablation is built and offline-tested; a live run needs only an API key).

---

## [7.19.0] — 2026-06-18

Minor release — scaffold persistence (grounded codegen, Gap 2 §6.2).

### Added
- **Scaffold persistence — `.context/scaffold/latest.md` (#334):** `sigmap scaffold` now writes an accepted proposal to `.context/scaffold/latest.md` so the `create` pipeline and agents can read back the convention-matched proposal instead of re-deriving it. New zero-dependency, bundle-safe `src/scaffold/persist.js` (`renderScaffoldMarkdown`, `scaffoldPath`); the record captures the filename + naming style, export style, test file + framework, and any force-warning. Persisted in both human and `--json` modes (the JSON output gains a `persistedTo` field); a refused scaffold writes nothing.

---

## [7.18.0] — 2026-06-18

Minor release — `sigmap conventions --update` (grounded codegen, Layer 3 — completes the §4 flag set).

### Added
- **`sigmap conventions --update` — incremental rescan (#331):** refreshes `.context/conventions.json` only when source files have changed since the last scan; otherwise reports "up to date" and exits without recomputing. New zero-dependency, bundle-safe `src/conventions/update.js` (`changedSince`, `planUpdate`) compares source-file mtimes to the stored snapshot — `stale` when the snapshot is missing or any file is newer. The command re-extracts + rewrites when stale (reporting the changed count / "initial scan"), else skips the work. `--json` for machine output. This completes the IMPL §4 `conventions` flag set: `--conflicts`, `--inject`, `--report`, `--ci`, `--fix`, `--update`.

---

## [7.17.0] — 2026-06-18

Minor release — `sigmap conventions --fix` (grounded codegen, Layer 3 — completes the conventions flags).

### Added
- **`sigmap conventions --fix` — exhaustive rename/move checklist (#328):** the complete, actionable list of every source file whose name doesn't match the dominant convention, with full from→to paths, ready to paste into a task or PR. Distinct from `--conflicts` (a diagnostic summary with up to 3 example basenames) — `--fix` lists *every* offending file with its real path. New zero-dependency, bundle-safe `src/conventions/fix.js` (`buildFixList`) reuses `classifyNaming` + `toNamingStyle`; the command prints a checkbox checklist + count (or "no fixes needed") and is read-only (it never performs renames). `--json` for machine output. This completes the `conventions` flag set (`--conflicts`, `--inject`, `--report`, `--ci`, `--fix`).

---

## [7.16.0] — 2026-06-18

Minor release — LLM A/B hallucination ablation harness (grounded codegen, IMPL §9).

### Added
- **LLM A/B hallucination ablation harness (#325):** the honest measurement behind the grounded-codegen plan (IMPL §9). Runs a model twice per task — (A) no SigMap context, (B) with SigMap grounding — pipes both outputs through the hallucination guard, and reports the measured delta in flagged codebase-fact errors. New zero-dependency, bundle-safe `src/eval/llm-ablation.js` (`buildGrounding`, `scoreAnswer`, `runAblation`) keeps the model call **injected**, so the harness is fully offline-testable; the live runner `scripts/run-llm-ablation.mjs` wires Anthropic via `ANTHROPIC_API_KEY` and prints the A/B table + delta (`npm run benchmark:llm-ablation`), degrading to a graceful skip (exit 0) when no key is set. The network fetch is confined to `scripts/`, never the published library surface. Starter corpus in `benchmarks/llm-ablation-tasks.json`. This turns §9 from an offline coverage proxy into a ready-to-run real A/B — the moment a key is present, it produces the measured hallucination delta.

---

## [7.15.0] — 2026-06-18

Minor release — `sigmap conventions --ci` (grounded codegen, Layer 3 polish).

### Added
- **`sigmap conventions --ci` — gate CI on convention consistency (#322):** completes the consistency-tracking story started by `--report` (v7.14.0). A CI gate that fails when a repo's overall convention consistency falls below a threshold (`--min`, default 0.70), and — with `--no-regress` — also fails when the score dropped vs the last recorded snapshot (best-effort). New zero-dependency, bundle-safe `src/conventions/ci.js` (`ciGate`) reuses `overallScore`; the command is read-only (reads the last `.context/conventions-history.ndjson` snapshot for `--no-regress`, never appends) and exits non-zero on failure, so it drops straight into CI. `--json` for machine output. The remaining `conventions` flags (`--fix`, `--update`) and the §9 LLM A/B benchmark are follow-ups.

---

## [7.14.0] — 2026-06-17

Minor release — `sigmap conventions --report` (grounded codegen, Layer 3 polish).

### Added
- **`sigmap conventions --report` — consistency audit + trend vs last run (#319):** the next `conventions` flag (IMPL.md §4). Reports a per-convention consistency score (file naming, export style) and a single file-count-weighted **overall consistency score**, each with a delta vs the previous run — a trackable "how consistent is our style, and is it improving?" number. New zero-dependency, bundle-safe `src/conventions/report.js` (`scoreReport`, `snapshot`, `overallScore`); the command compares against the last snapshot in `.context/conventions-history.ndjson`, prints the audit with ▲/▼ trend arrows, and appends a fresh snapshot. `--json` for machine output. The remaining `conventions` flags (`--fix`, `--update`, `--ci`) and the §9 LLM A/B benchmark are follow-ups.

---

## [7.13.0] — 2026-06-17

Minor release — `sigmap create` (grounded codegen, Gap 2 — the pipeline capstone).

### Added
- **`sigmap create "<task>"` — orchestrate the 4-stage grounded-creation pipeline (#316):** the capstone of the grounded-codegen work. One command sequences the four guard stages — `scaffold` → `verify-plan` → `verify-ai-output` → `review-pr` — with `1/4`…`4/4` numbering and a single pass/fail summary. Each stage runs only when its input is present (`--name` → scaffold, `--plan` → verify-plan, `--answer` → verify-ai-output, the git diff → review-pr); a stage with no input is skipped and does not fail the run. New zero-dependency, bundle-safe `src/create/orchestrate.js` (`orchestrate`) delegates to the real stage modules — no logic duplication. CLI supports `--name`, `--plan`, `--answer`, `--staged`/`--base`, and `--json`, and exits non-zero when a ran stage fails. This completes the grounded-creation loop: every root cause (1–4) is closed and all four guard stages are now sequenced by one command.

---

## [7.12.0] — 2026-06-17

Minor release — `sigmap review-pr` (grounded codegen, Gap 2 — last guard stage).

### Added
- **`sigmap review-pr` — diff audit for drift + side effects (#313):** the last guard stage of the `sigmap create` pipeline (IMPL.md §6 step 4). After a PR is opened, it audits the diff for **scope drift** (too many distinct top-level dirs), **god-node edits** (changed files with transitive dependents above a threshold, via the impact graph), **missing tests** (a changed source file with no matching changed test), and **security-sensitive files** (`.env*`, auth, secrets, `package.json`/lockfiles, `.github/workflows/**`, Dockerfiles, keys). New zero-dependency, bundle-safe `src/review/review-pr.js` (`reviewPr`); deletions are excluded from the source/security checks. CLI `review-pr [--base <ref>] [--staged] [--json]` collects the diff via shell-free git and exits non-zero when any finding is present (CI-gate). With this, all four create-pipeline guard stages exist (`scaffold` → `verify-plan` → `verify-ai-output` → `review-pr`); the `sigmap create` orchestrator remains the final follow-up.

---

## [7.11.0] — 2026-06-17

Minor release — `sigmap verify-plan` (grounded codegen, Gap 2).

### Added
- **`sigmap verify-plan <plan.md>` — check a plan against the live index (#310):** the first piece of the `sigmap create` pipeline (Gap 2, step 2). Before an agent executes a plan, `verify-plan` validates it against the live index — referenced files and symbols exist, blast radius is acceptable, scope is in bounds — catching Cause 1+2 at plan time (cheaper than after the code is written). New zero-dependency, bundle-safe `src/plan/verify-plan.js` (`verifyPlan`): flags missing files and unknown symbols (with closest-match suggestions), computes per-file blast radius via the impact graph (flags high-blast-radius files), and flags broad scope. Plan input schema is **markdown** (consistent with `verify-ai-output`). CLI reads a file or stdin (`-`), supports `--json`, and exits 1 on blocking errors. The `sigmap create` orchestration and `review-pr` remain follow-ups.

---

## [7.10.0] — 2026-06-17

Minor release — `sigmap scaffold` with a confidence floor (grounded codegen, Layer 4).

### Added
- **`sigmap scaffold <name>` — convention-matched proposal with a confidence floor (#307):** the first slice of Layer 4 (Cause 3 — guessing structure for new code). Proposes a convention-matched structure for a new module — filename in the repo's dominant naming style, the export style to use, and a matching test file — but **only when the conventions are consistent enough**. New zero-dependency, bundle-safe `src/scaffold/propose.js` (`proposeScaffold`): the governing confidence is file-naming consistency, with a soft threshold (default 0.70, overridable via `--threshold`) and a **non-overridable hard floor of 0.50**. Below the threshold it refuses and surfaces the conflict (reusing `analyzeConflicts`); `--force` allows a proposal between the floor and the threshold (flagged with a warning), but never below the floor — a wrong proposal systematizes bad code. CLI supports `--ext`, `--threshold`, `--force`, and `--json` (refusal exits 1). Scaffold persistence (`.sigmap/scaffold/latest.md`), `--naming-pattern` override, and the `verify-plan` → `create` → `review-pr` pipeline remain follow-ups.

---

## [7.9.0] — 2026-06-17

Minor release — `sigmap conventions --inject` (grounded codegen, Layer 3).

### Added
- **`sigmap conventions --inject` — write the conventions block into CLAUDE.md (#304):** the next slice of Layer 3, completing the "agent sees the house style" link in the grounded-creation loop. Renders the detected conventions (file naming, export style, test framework — each with its dominant pattern and consistency tier) into a marker-delimited block and injects it into `CLAUDE.md`, creating the file if absent. New zero-dependency, bundle-safe `src/conventions/inject.js` (`renderConventionsBlock`, `injectConventions`): the injection is idempotent and marker-scoped (`<!-- sigmap-conventions:start -->` … `:end -->`), preserving all human content and coexisting with the existing `## Auto-generated signatures` block. `--report`, `--fix`, `--update`, `--ci`, and Layer 4 scaffold remain follow-ups.

---

## [7.8.0] — 2026-06-17

Minor release — `sigmap conventions --conflicts` (grounded codegen, Layer 3).

### Added
- **`sigmap conventions --conflicts` — per-convention breakdown + rename suggestions (#301):** the next slice of Layer 3. Where `conventions` reports the dominant pattern and a consistency tier, `--conflicts` surfaces *why* a convention is mixed — every variant pattern with its file count, share, a visual bar, and example files, plus rename suggestions that move minority file-naming files toward the dominant style. New zero-dependency, bundle-safe `src/conventions/conflicts.js` (`analyzeConflicts`, `toNamingStyle`, `renameSuggestion`); export-style conflicts list variants but no renames (that's a code change, not a rename). `scoreConvention(labels, refs?)` now attaches up to 3 example files per variant (backward compatible). `--json` emits the structured conflict report; a consistent repo prints "no conflicts". `--report`, `--fix`, `--update`, `--ci`, and CLAUDE.md injection remain follow-ups.

---

## [7.7.0] — 2026-06-17

Minor release — `sigmap conventions` (grounded codegen, Layer 3).

### Added
- **`sigmap conventions` — extract & report a repo's coding conventions (#298):** the first slice of Layer 3 (grounded code generation). Detects the dominant **file naming** style, **export style**, and **test framework** for TS/JS/Python so generated code matches the house style instead of drifting (Cause 4: naming/convention drift). New zero-dependency, bundle-safe `src/conventions/extract.js` exposes `classifyNaming` (PascalCase / camelCase / kebab-case / snake_case), `scoreConvention` (a reusable consistency scorer returning `{ dominant, dominantPct, variants, tier }` with tiers at 90% / 70% — Gap 1's scaffold-confidence floor will reuse it), and `extractConventions`. The command writes `.context/conventions.json` and prints a readable report; `--json` emits machine output. `--conflicts`, `--fix`, `--ci`, and CLAUDE.md injection are deferred to follow-ups.

---

## [7.6.0] — 2026-06-17

Minor release — the grounding benchmark (the offline GATE for grounded codegen).

### Added
- **Grounding benchmark — `npm run benchmark:grounding` (#294):** a deterministic, offline callee-grounding ablation that measures how much ground truth SigMap actually gives an agent. For each corpus repo: `coverage = grounded / universe`, where universe is every symbol defined in the source and grounded is the subset SigMap surfaces in its index (resolvable by `get_callee_signatures`); baseline is 0 (no SigMap → guess every reference). `scripts/run-hallucination-benchmark.mjs` prints per-repo + aggregate coverage; `--save` writes `benchmarks/reports/hallucination.json`; `--gate <pct>` exits non-zero below a threshold. It's an honest *ground-truth-availability proxy*, not a measured LLM hallucination rate (the LLM A/B ablation is a documented follow-up needing an API key). No LLM, no network — runs in CI.

---

## [7.5.0] — 2026-06-17

Minor release — read-time self-heal completes Layer 1 freshness.

### Added
- **Read-time self-heal — live index without agent hooks (#290):** the v7.4.0 write hooks kept the index fresh only if the agent called them; now `search_signatures` / `get_callee_signatures` reconcile the index with the source tree *on read*, so on-disk edits show up even when no hook fired — closing that single point of failure. New `src/cache/freshen.js` re-extracts files modified since the last `generate` (bounded to actual session edits, not the whole tree), persists to the sig-cache (which `buildSigIndex` merges), and is throttled per repo. Deletions stay the job of `sigmap_notify_file_deleted` (a cache entry may be a notify overlay for a not-yet-on-disk file). Verified end-to-end in the standalone bundle.

---

## [7.4.0] — 2026-06-17

Minor release — live-index write hooks (grounded codegen, Layer 1).

### Added
- **MCP write hooks — live index for agent-created code (#286):** three new tools — `sigmap_notify_file_created`, `sigmap_notify_symbol_added`, `sigmap_notify_file_deleted` — keep the index fresh while an agent creates/modifies/deletes files mid-session, so newly-written symbols are immediately resolvable by `search_signatures` / `get_callee_signatures` instead of being re-hallucinated. They update the persisted sig-cache, which `buildSigIndex` already merges, so changes are live on the next read. New bundle-safe `src/extractors/dispatch.js` (static extractor dispatch for the standalone bundle). Brings the MCP server to **15 tools**.

### Fixed
- **Standalone-bundle cache merge (#286):** the bundled `ranker` factory carried a raw `require('../cache/sig-cache')` that was never rewritten to `__require`, so the cache merge — and `get_callee_signatures`' cache path — silently failed in the SEA binary. Regenerated the factory; the full create→resolve→delete cycle now works from the bundle with no `src/` present.

---

## [7.3.0] — 2026-06-17

Minor release — a 12th MCP tool that gives agents exact callee signatures before they write.

### Added
- **`get_callee_signatures` MCP tool (#282):** returns the exact current signature(s) of named symbols (functions, classes, methods) from the index, so an agent never guesses a callee's parameter types from training memory — the highest-ROI step toward grounded code generation. Input `{ symbols: string[] }`; unknown names get a closest-match suggestion (reuses `verify/closest-match`). Brings the MCP server to **12 tools**. Wired into the standalone bundle (regenerated `mcp/*` factories) and validated end-to-end via the bundle-driven MCP test.

---

## [7.2.1] — 2026-06-17

Patch release — realistic per-query savings.

### Fixed
- **`ask` / `gain` baseline reflects real usage (#278):** `sigmap ask` measured savings against the *whole repo* (every query assumed feeding the entire source tree), which inflated the `gain` dashboard (cumulative baselines in the millions) and showed ~99% per query. The baseline is now the full content of the files SigMap actually surfaced for the query (the ranked top-K) — the true counterfactual: without SigMap you'd read those files in full; SigMap gives you their signatures. Drives the `ask` cost line, `--json savingsPct`, and the `gain` record. `generate` keeps the whole-repo baseline (it genuinely indexes every file → signatures).

---

## [7.2.0] — 2026-06-17

Minor release — release-pipeline robustness. Hardens the bundle/release machinery that produced the v7.1.0 binary failure, with no user-facing CLI changes.

### Added
- **Bundle integrity check (#266):** `scripts/check-bundle.mjs` verifies every `src/` module is registered in `gen-context.js` `__factories` (the standalone/SEA-binary code path). Runs in CI on every PR (Node 18/20/22) and in `prepublishOnly`; `--fix` inserts missing factories from source. `build-binary.mjs` reuses the same check. Catches — before merge — the gap that broke the v7.1.0 binaries.
- **version.json metadata gate (#268):** `scripts/check-version-meta.mjs` derives `mcp_tools` (from `src/mcp/tools.js`) and `tests` (test-file count) and fails on drift; wired into `prepublishOnly`. `languages` stays editorial. Corrected stale `tests` count.
- **Standalone-bundle smoke test (#274):** runs `gen-context.js` from a temp dir with no `src/` present (the binary path) — `generate` + `--health` + `gain` — in the Node 18/20/22 matrix. Functional complement to the presence check.
- **`docs/RELEASING.md` (#274):** documents the release flow, branch model, tag triggers, and the prepublish/CI gates.

### Fixed
- **`--health` clarity (#270):** the per-repo "extractor coverage" line (languages present in this repo ÷ supported) read as contradictory beside a 100/100 score. Relabeled as informational ("repo languages … not scored") with a "score basis" line. The `--health --json` `extractorCoverage` field is unchanged.

### Changed
- **Repo declutter (#272):** removed the committed, unreferenced `TESTING_IMPORT_GRAPH.md` (gitignored); stale planning docs archived out of the repo. `PROJECT_MAP.md` kept (live generated artifact).

---

## [7.1.0] — 2026-06-16

Minor release — a token-savings dashboard in the terminal, plus domain and sponsorship docs.

### Added
- **Token-savings dashboard — `sigmap gain` (#260):** surfaces cumulative savings right in the terminal — total tokens saved, % efficiency, estimated $ saved, latency, and a by-operation breakdown, plus `gain --all` for daily / weekly / monthly trends. Savings are captured per operation (`ask`, `generate`) into a dedicated local log `.context/gain.ndjson` (counts only — no paths, source, or query text). Capture is **default-on** and privacy-safe; opt out via `--no-track`, `SIGMAP_NO_TRACK=1`, or `config.gainTracking:false`. The legacy `usage.ndjson` / `--track` health log is unchanged. New `src/tracking/{aggregate,pricing}.js` (zero-dep aggregation + model→$/Mtok pricing) and `src/format/gain-terminal.js` (ANSI renderer, `NO_COLOR`/non-TTY safe). Flags: `gain --all | --json | --since <7d|ISO> | --top <n> | --model <name> | --reset`. "Saved" is labeled everywhere as an estimate vs the whole-file baseline.

### Fixed
- **Docs served at the sigmap.io root (#258):** the docs site now builds with base `/` (dropped the `/sigmap/` path prefix) and the project domain points to sigmap.io.

### Changed
- **Sponsorship transparency (#257):** README gained a Sponsor section with a tier ladder and funding goal; detail moved into `SPONSOR.md`, with an "About the maintainer" note and a low-barrier welcome.

---

## [7.0.1] — 2026-06-14

Patch release — supply-chain hardening and package hygiene, plus a wider star nudge.

### Fixed
- **Eliminated system-shell access (#252):** every `child_process.execSync` call (which runs via `/bin/sh -c`) was converted to shell-free `execFileSync` with an arguments array. Several commands had previously interpolated values into the command string (`git diff ${range}`, `HEAD~${n}`, `printf '%s' … | ${clipCmd}`, `node -e "…http.get…"`) — a real shell-injection surface. New `src/util/git.js` (`git()`/`tryGit()`) centralizes shell-free git; the `extends` config fetch passes the URL as an argv to node; `compare` spawns node by argv; clipboard copy writes via stdin. Net: zero `execSync`/`exec`/`shell:true` in the published surface, which clears Socket's "Shell access" capability alert.

### Changed
- **Star nudge now counts plain `sigmap` runs (#251):** the one-time GitHub-star nudge previously only counted `ask`/`squeeze`. Users who only run `sigmap` to generate the context file now also reach the 10-run threshold. Counted once per process at the end of generation (monorepo-safe, tracked at the repo root); interactive-only — silent under `--json`/`--report`/`--quiet`/non-TTY.
- **`main` points at the importable core (#252):** `package.json` `main` changed from the CLI bundle (`gen-context.js`, which runs `main()` + exits on `require`) to `packages/core/index.js`, matching `exports["."]`. Bundlephobia and legacy resolvers now see the real zero-dep API.
- **Removed unused device fingerprint (#252):** the star nudge no longer records `machineId = sha256(os.hostname())` in `.context/usage.json` — it was never read or transmitted. Dropped the now-unused `os`/`crypto` requires.

---

## [7.0.0] — 2026-06-14

Major release — **Squeeze** makes `ask` minimize pasted input by default, a behavioral change to the core command.

### Added
- **Squeeze — input minimization (#238):** `sigmap ask` now classifies a pasted blob (stack trace / CI log / JSON) and minimizes it before ranking — deduping frames, stripping vendor noise, collapsing repeated array items — and **enriches the top stack frame** with its real signature from the symbol index. New `sigmap squeeze <file|->` command and `--squeeze` (auto-accept), `--no-squeeze`, `--squeeze-threshold N` flags. New `src/squeeze/{classify,cilog,stacktrace,jsonpayload,index}.js`; zero-dep, deterministic, offline.
- **Star Nudge (#238):** a one-time, race-safe GitHub-star prompt after ≥10 runs / ≥8 successes (`.context/usage.json`).
- **`llms.txt` + `llms-full.txt` generator (#243):** SigMap's own LLM reference is generated from source of truth (MCP tools, config keys, languages, `version.json` metrics, CLI help), validated in CI so it can never go stale, and published to the docs site + repo root. `npm run generate:llms` / `validate:llms`; `prepublishOnly` regenerates before publish.
- **npm discoverability + GitHub Sponsors (#241):** benefit-driven description, 20 keywords, `funding` field + `.github/FUNDING.yml`.

### Changed
- **BREAKING: `sigmap ask` now classifies its input and may prompt** to minimize large pasted stack traces / logs / JSON before ranking. Interactive only — piped/CI usage is unaffected (no prompt), and `--no-squeeze` fully disables it.
- **Token budget keeps full signatures (#240):** when context exceeds `maxTokens`, low-priority files are dropped (and only marginal overflow collapses to anchors) — signatures keep their parameters/return types instead of being gutted to bare line anchors. The repo's own context config raises `maxTokens` (auto-scaling off) so it fits all files with full signatures.
- **One consistent usage block (#240):** every generated context file (CLAUDE.md / AGENTS.md / copilot-instructions.md / …) now carries a single canonical `## SigMap commands` block emitted from `formatOutput`; the redundant `## Tools` JSON in AGENTS.md was removed.
- **Benchmark repos pinned to fixed commits (#236):** retrieval/token benchmarks now clone pinned SHAs, so metrics move only when SigMap changes — not when upstream repos do.

### Fixed
- **Signatures no longer gutted under budget (#240):** the headline regression in the generated context files is resolved (see Changed).
- **prdiff symbol-name extraction (#247):** the changes block no longer emits phantom 2-char fragments (e.g. `+is`/`~is`); `extractName` now handles `export class`, `const x = () =>`, async/visibility modifiers, and returns nothing for re-export lines.

---

## [6.15.0] — 2026-06-09

### Added
- **`verify-ai-output` — Hallucination Guard Reliable MVP (Phase 1, #232):**
  - Two new deterministic detectors — **`fake-test-file`** (a referenced `*.test`/`*.spec`/`__tests__`/`test_*.py` path absent on disk, reported separately from `fake-file`) and **`fake-npm-script`** (`npm run X` where `X` is not a `package.json` script).
  - **Closest-match suggestions** (`src/verify/closest-match.js`) — Levenshtein + file-proximity over the symbol index attaches a heuristic hint to flagged names ("Did you mean `loadConfig()` in `src/config/loader.js:42`?"). Labeled as heuristic, with its own confidence bucketing.
  - **Finalized JSON schema** — every issue now carries `{ type, value, line, location, message, confidence, suggestion }`; `summary` gains `withSuggestion`. Detection confidence is `high` for path/dep/script checks and `medium` for symbol checks.
  - **Parser hardening** — multi-line `import { … } from '…'` statements and TypeScript `import X = require('…')` are now detected; `npm`/`pnpm`/`yarn run` script references are extracted.
  - **HTML report view** (`src/format/verify-report.js`) — `sigmap verify-ai-output <answer> --report [out.html]` writes a standalone, self-contained red/amber/green report (no external assets/scripts); a Markdown renderer shares the same structure for CI/PR comments.
  - **Proof harness** — `npm run benchmark:verify` scores each detector group against labeled cases and enforces precision targets (file ≥ 95%, import ≥ 85%, symbol ≥ 75%, script ≥ 95%), emitting a precision/recall CSV. Runs offline via a synthetic self-test; point it at real repos with `--manifest`.
  - New guide: `docs-vp/guide/verify-ai-output.md`.
- **Memory tools — `note`, `status`, and the `read_memory` MCP tool (Phase 1.5, #233):** closes the cold-start gap so an agent can recall *what we were doing and why* without re-scanning the repo.
  - **`sigmap note "<text>"`** — append to a cross-session decision log stored as append-only NDJSON at `.context/notes.ndjson` (each entry records text, ISO timestamp, and git branch). `sigmap note` with no text lists recent notes (`--list <N>`, `--json`). New module `src/session/notes.js`.
  - **`sigmap status`** — repo state at a glance: branch (with an unborn-branch fallback), dirty-file count, last index run (time, version, file count) with a **staleness** signal (tracked files modified since the last index), and notes summary. `--json` supported.
  - **`read_memory` MCP tool (11th tool)** — returns recent notes (most recent first) plus the last ranking-session focus from `ask`, formatted for agent consumption. Registered in `src/mcp/tools.js`, `handlers.js`, and `server.js`; bundled into the standalone binary.
  - New guide: `docs-vp/guide/memory.md`.
- The `verify-ai-output` (29 cases) and new `memory-tools` (13 cases) integration suites are now part of `npm run test:integration`.

### Changed
- MCP server now exposes **11 tools** (was 10) with the addition of `read_memory`; `version.json` `mcp_tools`, the `mcp.md` guide, and all tool-count test gates updated accordingly.

### Fixed
- `npm run test:integration` referenced a non-existent `test/integration/mcp-server.test.js`; corrected to `test/integration/mcp/server.test.js`.

---

## [6.14.0] — 2026-06-07

### Added

- **`verify-ai-output` — Hallucination Guard prototype (Phase 1 MVP, #227, PR #228):**
  - New command `sigmap verify-ai-output <answer.md> [--json]` flags fabricated claims in an AI answer against the real repository. Deterministic core — runs fully offline, no LLM.
  - Three detectors: **fake-file** (referenced path absent on disk), **fake-import** (relative import does not resolve; bare import absent from `package.json` deps, with Node/Python builtins allow-listed and scoped packages handled), and **fake-symbol** (called function/class absent from the SigMap symbol index via `buildSigIndex`).
  - Markdown report by default, `--json` for CI (`{ file, issues, summary }`). Exits `1` when any issue is found, `0` when clean.
  - New modules `src/verify/parsers.js` (file/import/symbol/code-block extraction) and `src/verify/hallucination-guard.js` (`verify(answerText, cwd, opts)`); all external lookups are injectable so the core is unit-testable.

### Fixed

- **Standalone binary build:** registered the new `src/verify/parsers` and `src/verify/hallucination-guard` modules in the `gen-context.js` `__factories` bundle. Without them the Release Binaries (Node SEA) build failed its pre-flight check (`missing from __factories`); `requireSourceOrBundled` falls back to `__require` in the single-file binary where `src/` is not present.

---

## [6.13.0] — 2026-06-05

### Added

- **Line anchors for JavaScript + member-level anchors (Surgical Context Phase 2.1, #223, PR #224):**
  - The **JavaScript extractor** now emits `:start-end` line anchors on top-level functions, classes, exported arrow functions, and `module.exports` — previously only TypeScript and Python carried anchors. JS block-comment stripping switched to the newline-preserving blank so anchor line numbers stay exact below a `/* … */`.
  - **Class methods and interface members** (TypeScript **and** JavaScript) now carry their **own** `:start-end` anchor spanning the member body, instead of inheriting nothing — unlocking method-level targeting with the `get_lines` MCP tool.
  - Measured effect: index-mode token reduction on real repos rises from ~4.6% to **32–42%** (axios 42.1%, fastify 41.1%, svelte 36.8%, vue-core 32.4%), now 100% anchored.

### Changed

- The bundled standalone `gen-context.js` extractor factories are re-synced with `src/` (the bundle had been stale since v6.11.0), so anchors work in the single-file distribution too.

### Fixed

- **Token budget could exceed `maxTokens` with many files.** The budget was signature-only and undercounted per-file section headers plus the fixed ~150-token preamble; with anchored (collapsible) signatures keeping more files alive, output could overflow. `applyTokenBudget` now budgets *rendered* cost (signatures + section overhead) against `maxTokens` minus a `max(200, 10%)` preamble reserve.

---

## [6.12.0] — 2026-06-05

### Added

- **Surgical Context Phase 2 — demand-driven retrieval (#219, PR #220):**
  - **`get_lines` MCP tool** (10th tool) — fetch an exact `{ file, start, end }` line range on demand. Lines are clamped to the file bounds, secret-scanned via the existing redactor, and sandboxed to the project root. This is the demand-driven workhorse: agents read the lines behind a `:start-end` anchor instead of re-opening whole files.
  - **`sigmap ask --mode index`** — two-tier output that emits only symbol-header pointers (`symbol  :start-end`), dropping parameter lists, return types, and bodies. Agents re-fetch bodies via `get_lines`.
  - **`sigmap ask --since <ref>`** — delta context that restricts ranked output to files changed since a git ref.
- **Token Reduction dashboard panel (Surface A)** — `sigmap --report` now renders a "Token Reduction" panel (whole-file baseline vs ranked signatures vs surgical, with per-repo rows), sourced from `benchmarks/reports/token-reduction.json` — numbers are never hand-typed.
- New **Surgical Context** guide (`docs-vp/guide/surgical-context.md`) covering line anchors, `--mode index`, `--since`, and the `get_lines` MCP tool.

### Changed

- **Budget-aware progressive disclosure** — when generated context exceeds `maxTokens`, the token budget now collapses signature bodies to their line anchors (keeping `symbol  :start-end`) *before* dropping whole files, degrading gracefully.
- **CI** — added `workflow_dispatch` to the develop→main sync workflow so it can be run on demand (PR #218).

---

## [6.11.1] — 2026-06-04

### Fixed

- **MCP hot-cold cold signatures in bundled server** — the bundled MCP server now includes the hot-cold "cold" signatures, so context lookups return complete results under the hot-cold strategy (closes #201, PR #216). Thanks @rudi193-cmd.

---

## [6.11.0] — 2026-06-03

### Added

- **Line anchors on signatures (Surgical Context Phase 1)** — top-level TypeScript and Python signatures now carry a `:start-end` line anchor (e.g. `export class UserRepository  :18-36`), so agents can read the exact lines instead of re-opening whole files. Rendered automatically by `ask`, `CLAUDE.md`, and every adapter — no consumer changes (closes #212).
- New shared `src/extractors/line-anchor.js` helper (`lineAt`, `anchor`, `withAnchor`).

### Fixed

- **Block-comment / docstring line-shift bug** — comment stripping that blanked `/* */` and `"""…"""` to `''` destroyed newlines and corrupted line numbers. Replaced with a newline-preserving strip so char-offset → line-number stays exact. The Python AST and regex fallback paths now produce identical anchors.

---

## [6.10.12] — 2026-05-27

### Added

- **Portable `.mcp.json` support** — MCP server registration now detects and prioritizes `.mcp.json` at the project root, making MCP configuration portable across multiple agentic harnesses (Claude, Cursor, Windsurf, etc.). Falls back to `.claude/settings.json` if `.mcp.json` doesn't exist (closes #209).

---

## [6.10.11] — 2026-05-22

### Fixed

- **Test assertions** — Updated integration tests to verify correct benchmark date (2026-05-22) and language count (31 with R + GDScript support). Tests now validate version.json metrics consistency across all documentation files.

---

## [6.10.10] — 2026-05-22

### Added

- **First-class R support** — R was already in the language detector and had an extractor, but several gaps stopped it from being usable end-to-end:
  - Registered `.r`/`.R` in `gen-context.js` `EXT_MAP` so the main pipeline actually invokes the R extractor (previously wired into the eval/analyzer path only).
  - Extended the dependency-graph builder (`src/graph/builder.js`) with an R branch: parses `source("path/file.R")` calls and, for R packages, resolves `localPkg::fn` references to the file that defines `fn` via a one-pass symbol scan over `R/`. `buildFromCwd` defaults now include `R/` and `inst/` dirs and Shiny entry files (`app.R`, `server.R`, `ui.R`, `global.R`).
  - Extended the R extractor (`src/extractors/r.js`) with R6 class detection (`Name <- R6Class("Name", public = list(...))`), S7 class detection (`Name <- new_class("Name", ...)` + `method(generic, Name) <- function(...)`), and roxygen2 docstring hints appended to function/class sigs (mirroring the Python extractor's docstring pattern).
  - New `src/discovery/r-manifest.js` module with zero-dep parsers for `DESCRIPTION` (Debian-control format, handles continuation lines and version constraints) and `NAMESPACE` (`export`, `exportPattern`, `exportMethods`, `S3method`, `importFrom`).
  - Added `extractRDeps` to `src/extractors/deps.js` for the dep-map section, recognising `library()`/`require()`/`requireNamespace("…")` and `pkg::fn`, skipping R base packages.
  - Extended the ranker's hub heuristic to recognise `R/utils.R`, `R/zzz.R`, `R/globals.R` and `*.r/*.R` files in the common hub-name set.
  - Test fixture `test/fixtures/r-package/` (DESCRIPTION + NAMESPACE + `R/`) and 8 new tests in `test/r-language.test.js` cover manifest parsing, `source()` edge emission, namespace-aware resolution, and hub detection. Existing `test/fixtures/r.r` extended with R6/S7/richer roxygen2 (closes #190).

### Fixed

- **MCP handler improvements** — Merged hot-cold cache and context-cold support into MCP index. MCP tools (`read_context`, `search_signatures`, `get_map`) now correctly serve signatures from multiple sources: primary context file (copilot-instructions.md), cold storage (context-cold.md), and sig-cache index. Fixes issue where MCP clients received partial results when using hot-cold or per-module output strategies.
- **Ranker hot-cold support** — Extended `buildSigIndex()` to merge signature indexes from multiple sources (primary file + context-cold.md + sig-cache). Added internal helper functions `_mergeSigIndex()`, `_buildSigIndexFromCache()`, and `_enrichSigIndexFromStrategy()` to support hot-cold and memory-efficient strategies without API breakage. Allows monorepo and per-module output strategies to serve complete signatures to rank and MCP handlers.
- **Windows path normalization in get_impact** — Implement case-insensitive path lookups in dependency graph for Windows compatibility. All paths in forward/reverse maps now normalized to lowercase, enabling `get_impact` to work correctly when file paths have different case (e.g., `src/Ledger/equity_ledger.py` vs `src/ledger/equity_ledger.py`). Applied normalization uniformly across JS, Python, Go, Rust, JVM, Ruby, and R import detection (closes #193).

---

## [6.10.9] — 2026-05-12

### Changed

- **Documentation updates** — Updated roadmap to reflect v6.10.8 completion with Python import detection in builder.js for get_impact MCP tool.

---

## [6.10.8] — 2026-05-12

### Fixed

- **Python absolute imports in builder.js for get_impact** — Added Python absolute import detection to `src/graph/builder.js` used by the `get_impact` MCP tool. Previously only `import-graph.js` had this support, causing `get_impact` to return empty blast radius for Python monorepos. Now both tools correctly detect `from package.module import X` patterns (closes #187).

---

## [6.10.7] — 2026-05-12

### Fixed

- **Python absolute imports in bundled gen-context.js** — Added Python absolute import detection (`from package.module import X`) to bundled extractImports function. The source code had this support but it was missing from the bundle, causing MCP tools to show empty import graphs for Python monorepos. Now matches source behavior correctly.

---

## [6.10.6] — 2026-05-11

### Added

- **Python absolute import detection** — Detects `from package.module import X` patterns in Python files, fixing empty import graphs for monorepos. Handles nested imports like `from services.auth.oauth import get_token` correctly (closes #181).
- **Comprehensive import graph diagnostics** — New `sigmap-diagnostics.js` tool and `src/analysis/diagnostics.js` module provide per-file metrics and budget decision explanations. Helps debug why files are included/excluded and why import graphs may be empty (closes #182).
- **Regression tests for MCP tools** — Added 8 comprehensive tests covering simple projects, monorepos, circular imports, and Python absolute imports. All tests passing to prevent regressions in `explain_file`, `get_impact`, and related tools.

### Fixed

- **Import graph edge resolution** — Improved `resolveJsPath` to handle additional extensions (.mjs, .cjs, .tsx) and better fileSet path handling. Import graph now correctly detects cross-file dependencies in complex project structures.

---

## [6.10.5] — 2026-05-11

### Added

- **Branching strategy tests** — Added regression tests verifying the develop-first branching workflow to ensure all PRs target develop before release merges to main.

---

## [6.10.4] — 2026-05-11

### Fixed

- **Bundled MCP tools extractImports export** — Fixed `extractImports` function not being exported from the import-graph factory in bundled gen-context.js, which caused `explain_file` (imports/callers) and `get_impact` MCP tools to fail with "extractImports is not a function" when running via `--mcp` server. Added comprehensive tests to prevent regression.

---

## [6.10.3] — 2026-05-11

### Fixed

- **MCP tools import graph analysis** — Fixed `extractImports` not being exported in bundled gen-context.js, which caused `explain_file` (imports/callers), `get_impact`, and `get_routing` tools to fail with "extractImports is not a function" error. Now all three tools correctly analyze file dependencies and impact blast radius.
- **Contributor attribution** — Added direct author commits for Denis Solonenko (GDScript extractor), Sean Campbell (Willow adapter, Python AST extractor), kumamaki (Claude adapter per-module), and Matt Van Horn (R language support) so they appear in GitHub contributors graph.

### Changed

- **Auto-sync workflow** — Added GitHub Actions workflow to automatically sync `develop` branch with `main` after each release, preventing future branch drift.

---

## [6.10.2] — 2026-05-11

### Added

- **Open-source agents documentation** — Comprehensive integration guides for OpenCode, Aider, OpenHands, and Cline with setup examples and context injection patterns. Clear separation of coding agents from inference backends.
- **Local LLM workflows guide** — Complete setup guide for Ollama, llama.cpp, vLLM with model recommendations, performance tuning, and benchmarking. Emphasizes model-agnostic nature: no API costs, full privacy, offline capability.
- **Integrations sidebar** — New VitePress navigation section highlighting open-source agents, local LLMs, MCP server, and Repomix integration.

### Changed

- **README model-agnostic messaging** — Updated to clarify support for cloud LLMs, open-source agents, and local models with full privacy. Removed proprietary-focused language.
- **Quick-start guide** — Added links to new agent and local-LLM guides in "Next steps" section.

---

## [6.10.1] — 2026-05-10

### Added

- **R language support (Phase 1)** — Extract function signatures from `.r` and `.R` files with support for function definitions (`<-`, `=`, `<<-` forms), multi-line arguments with string-literal protection, S4 patterns (setGeneric, setMethod, setClass), and private function filtering. Shiny framework detection via `app.R`/`ui.R`/`server.R` triplet.
- **Native Python AST extractor** — Fallback to `python_ast.py` using `ast.parse()` for accurate extraction of complex signatures (multiline args, stacked decorators, complex generics). Preserves regex fallback for Python 2 / no-Python3 environments. Zero breaking changes to output format.

### Fixed

- **ReferenceError in `--query`** — Fixed variable scope issue where `adpIdx` was undefined when no context file present. Moved variable declaration to proper scope before conditional block.
- **Windows path handling** — Normalized path separators in nested path deduplication. Windows backslashes no longer cause false negatives when matching nested source roots.
- **.contextignore patterns** — Fixed bracket character classes (`[Bb]in/`) being treated as literals. Fixed trailing slashes on directory patterns not matching nested paths. Added error handling for malformed bracket syntax.
- **Claude adapter in per-module and hot-cold strategies** — Fixed adapter not being written to output in per-module and hot-cold context strategies.

---

## [6.10.0] — 2026-05-05

### Added

- **Workspace-scoped retrieval for monorepos** — New `src/workspace/detector.js` module detects workspace packages from `package.json` workspaces field (npm array and Yarn v2 `packages` format). Automatically infers target package from query tokens (e.g., "rate limiting payments" → `packages/payments/`). Flags `--package <name>` (explicit) and `--global` (disable scoping) control retrieval scope. Files inside inferred package receive +0.30 score boost for tighter context.

---

## [6.9.0] — 2026-05-03

### Added

- **Task metadata for segmentation** — All 18 benchmark repositories now tagged with language, repo type (framework/library/tool/application), and size class (small/medium/large) to enable segmented benchmark analysis.
- **Benchmark methodology documentation** — Comprehensive guide explaining what SigMap measures (retrieval accuracy, task success, prompt reduction, token reduction), why these metrics matter, and how the 90-task test set was selected and evaluated.
- **Answer usefulness evaluation** — New metric tracking whether retrieved context actually enabled correct answers, scored in three tiers: fully-useful (rank 1), partially-useful (ranks 2-5), not-useful (not retrieved). Complements task success proxy with granular answer quality assessment.

---

## [6.8.0] — 2026-05-03

### Added

- **Session memory with 4-hour TTL** — Store intent, top-ranked files, and last query in `.context/session.json` to enable context carry-forward across multiple `sigmap ask` calls. Session expires after 4 hours, preventing stale context fixation.
- **`sigmap ask --followup` flag** — Carry context from previous session with intent-aware boosting: +0.2 score for same intent, +0.1 for topic switch (different intent). Never reduces scores, only adds contextual signals.
- **`sigmap plan "<goal>"` command** — Analyze change impact before editing: rank files by confidence level (inspect first vs. likely to change), compute impact radius using dependency graph, identify affected tests. Outputs human-readable table or JSON.

---

## [6.7.0] — 2026-05-03

### Added

- **2-hop graph traversal with decay** — Extended graph-boosted retrieval from 1-hop (0.40 boost) to 2-hop (0.15 boost for transitive dependencies), improving retrieval accuracy by catching cross-module architecture patterns. Exported `GRAPH_BOOST_AMOUNTS` constants for transparency.
- **Hub suppression** — Automatically suppress common utility files (`utils/`, `helpers/`, `shared/`, `common/`, `index`) and high-fanout files (>20% of codebase) from graph boosts to reduce false-positive boosts and improve ranking signal quality.
- **Incremental signature cache** — Introduced `sigCache: true` config key to enable incremental extraction, caching extracted signatures by mtime. Only re-extracts changed files on subsequent runs, dramatically improving performance on large codebases.
- **Cache health statistics** — Display cache file size, entry count, and freshness in `--health` output (text and JSON formats) for visibility into cache state and efficiency.

---

## [6.6.5] — 2026-04-30

### Added

- **Monorepo JVM project detection** — Enhanced source root resolver to detect `src/main/{java,kotlin,scala}` and `app/src/main/{java,kotlin,scala}` in monorepo workspace packages (packages/*, apps/*, services/*, modules/*). Added `src/test/{java,kotlin}` and `app/src/main/scala` to DEEP_PATHS for consistent detection across monorepo and non-monorepo structures.

---

## [6.6.4] — 2026-04-29

### Changed

- **JVM path pattern refactor** — Extracted JVM path regex pattern into a reusable constant `JVM_PATH_PATTERN` in source-root-scorer.js for improved testability and reusability. No behavior changes.

---

## [6.6.3] — 2026-04-29

### Fixed

- **JVM path pattern consistency** — Updated source root scorer regex to recognize Scala in both `src/main/scala` and `app/src/main/scala` directory patterns for consistent JVM project detection.

---

## [6.6.2] — 2026-04-29

### Added

- **srcDirs validation tests** — Comprehensive integration tests for srcDirs configuration validation. Tests verify all common directories, framework conventions, JVM project structures (Java, Kotlin, Scala), and proper path formatting.

---

## [6.6.1] — 2026-04-27

### Added

- **JVM project structure support** — Added auto-detection of Java, Kotlin, and Scala project directories. `srcDirs` now includes `src/main/java`, `src/main/kotlin`, `src/main/scala`, `app/src/main/java`, `app/src/main/kotlin`, `src/test/java`, and `src/test/kotlin` for out-of-the-box support of JVM-based projects.

---

## [6.6.0] — 2026-04-27

### Added

- **Session memory** — Carry context across follow-up queries within a coding session. New `src/session/memory.js` module manages session state with 4-hour TTL. Previous session's top-5 files get +0.2 score boost in next query; boost reduced to +0.1 if intent differs (topic-switch guard).
- **`sigmap ask --followup`** — Reuse previous session's context when making follow-up queries. Session automatically saved after each `ask` command for seamless context carry-forward.
- **`sigmap plan "<goal>"`** — Analyze change impact and plan modifications. Returns files grouped by confidence (inspect-first vs likely-to-change), impact radius, and affected tests. Supports `--json` output for agent integration.

---

## [6.5.2] — 2026-04-27

### Added

- **2-hop graph boost with decay** — `rank()` now traverses 2 hops in the dependency graph instead of 1. Direct imports (+0.40) and second-order imports (+0.15 with decay) receive score boosts for better context relevance in multi-layer dependency scenarios.
- **Hub suppression** — shared utility files (detected by >20% fanout threshold or static patterns like `util/`, `helper/`, `common/`) are now excluded from graph boosts to prevent over-boosting generic utilities.
- **Incremental signature cache (`sigCache`)** — new opt-in `sigCache: true` config key enables mtime-based caching of extracted signatures. Cache is automatically busted on version changes, and unchanged files skip re-extraction for faster subsequent runs.
- **Cache health statistics** — `--health` output now includes cache stats: entry count and disk size in KB. `--health --json` includes `cacheStats` field with `entries` and `sizeKb` when cache exists.

---

## [6.5.1] — 2026-04-25

### Added

- **Retrieval explain** — `rank()` and `scoreFile()` now return detailed signal breakdown (exactToken, symbolMatch, prefixMatch, pathMatch, penalty) for transparency in ranking decisions
- **7-intent ranking** — expanded intent detection from 4 to 7 patterns (debug, explain, refactor, review, test, integrate, navigate). Each intent applies tuned weights to prioritize relevant signals.
- **Negative-signal penalty layer** — formalized penalties for test files (0.4x), generated code (0.3x), documentation (0.2x), and node_modules (0.0x) to deprioritize non-source content

### Changed

- `formatRankTable` now shows penalty column and signals breakdown for top 3 results
- `formatRankJSON` now includes `intent` and `signals` fields in output for API consumers

---

## [6.5.0] — 2026-04-25

### Added

- **Source Root Resolver (v6.5)** — intelligent auto-detection of source directories for 17 languages and 50+ frameworks (Next.js, Django, Rails, Spring Boot, Flutter, Go, Rust, etc.). Uses multi-signal scoring: manifest files, language/framework detection, file density, git activity, and framework-specific srcDirs. Returns confidence level (high/medium/low) and detailed explanation. Integrated into `loadConfig()` with graceful fallback to legacy heuristics.
- **`.sigmapignore` pattern matching** — new `.sigmapignore` file support (fallback to `.contextignore`) for excluding directories. Supports simple patterns like `legacy/` and globs like `src/**`.
- **`sigmap roots` CLI command** — three modes: `--explain` (default, shows detected languages/frameworks and scores), `--json` (structured output), `--fix` (interactive prompt to correct srcDirs and write to config).
- **Monorepo detection and enumeration** — auto-detects monorepos via pnpm-workspace.yaml, turbo.json, nx.json, lerna.json, and package.json workspaces. Enumerates all sub-packages and common deep paths.

### Fixed

- **Framework-discovery tests** — updated registry entries to include all framework-specific srcDirs expected by legacy detector (Rails: db/spec/test, Laravel: resources/tests, Angular: projects/apps/libs, Next: hooks/utils).
- **Scoring penalty for framework srcDirs** — test directories (spec, test, tests) no longer penalized when explicitly in framework's srcDirs list.
- **CLI command ordering** — `roots` command handler now executes before `explain` to prevent flag conflict.

---

## [6.4.0] — 2026-04-23

### Changed

- **Docs version labels** — homepage hero badge now shows Release (v6.4.0) and Benchmark (sigmap-v6.0-main) as separate labels instead of a single conflated "Latest: v6.0" pill
- **Generalization benchmark** — upgraded all v5.9-main references in `docs-vp/guide/generalization.md` to v6.0-main snapshot
- **README overclaim fix** — removed "every time" from the comparison table; trimmed top demo block from 4 commands to 2
- **v6.3.0 release notes** — added release note callout blocks to benchmark, retrieval-benchmark, and task-benchmark docs
- **MCP docs** — added v6.3 native tool registration callout to `docs-vp/guide/mcp.md`
- **Content-consistency test** — new `test/content/v640-trust-sync.sh` bash script with 11 checks catches version/copy regressions

---

## [6.3.0] — 2026-04-22

### Added

- **Native tool registration (Level 3)** — `codex.write()` injects a `## Tools` JSON block into AGENTS.md with 5 named sigmap shell tools (`sigmap_ask`, `sigmap_validate`, `sigmap_judge`, `sigmap_query`, `sigmap_weights`); Codex CLI and OpenCode surface these in their tool picker. `claude.write()` injects a `## Bash allowlist` section into CLAUDE.md with `permissions.allow` patterns for all sigmap commands; adding these to `.claude/settings.json` bypasses the Claude Code confirmation prompt. Both sections are idempotent and preserve human content.

---

## [6.2.0] — 2026-04-22

### Added

- **`--setup` MCP auto-wire for 4 new targets** — `sigmap --setup` now registers the MCP server in `.vscode/mcp.json` (GitHub Copilot in VS Code 1.99+), `opencode.json` and `~/.config/opencode/config.json` (OpenCode), `~/.gemini/settings.json` (Gemini CLI), and `~/.codex/config.yaml` (Codex CLI — YAML format). All 5 new targets are idempotent and only written if the file already exists. Total `--setup` targets: 5 → 10.

---

## [6.1.0] — 2026-04-22

### Added

- **Tool instructions in every adapter (Level 1)** — each adapter's `format()` now embeds native-format SigMap command guidance: markdown table (copilot, codex), bullet list (claude), `#` comments (cursor, windsurf), instruction sentence (openai, gemini). Agents get `sigmap ask`, `sigmap validate`, and `sigmap judge` hints automatically in every generated context file.

---

## [6.0.3] — 2026-04-21

### Added

- **`--coverage` CLI flag** — enables test coverage annotation (`✓`/`✗` per function) at runtime without editing config; sets `testCoverage: true` on the loaded config before any run path.
- **`sigmap weights --export [file]`** — writes learned weights JSON to a file path, or prints to stdout if no path given (pipe-friendly for CI and team sharing).
- **`sigmap weights --import <file> [--replace]`** — merges imported weights into the local `.context/weights.json`; `--replace` discards existing weights and takes the imported set entirely. Incoming values are sanitized and clamped.

---

## [6.0.2] — 2026-04-21

### Fixed

- **Duplicate adapter headers (#104, #96)** — `writeOutputs()` now strips the `formatOutput()` preamble (`<!-- Generated... -->` + `# Code signatures`) before passing content to adapters, preventing double headers on every run. Introduces `stripFormatHeader()` helper applied to all adapter paths including `writeClaude()`.
- **Bundled codex factory (#96)** — the inline `__factories["./packages/adapters/codex"]` in `gen-context.js` was still delegating to `openai.format()` after the source-file fix in v6.0.1. Now uses clean `# Code signatures\n\n` + context, matching the source adapter.

---

## [6.0.1] — 2026-04-21

### Fixed

- **TypeScript extractor guard clauses (#97)** — `extractClassMembers` now skips control-flow keywords (`if`, `for`, `while`, `switch`, `do`, `try`, `catch`, `finally`, `else`) that were incorrectly emitted as method signatures when they appeared inside class bodies.
- **Codex/AGENTS.md adapter preamble (#96)** — `packages/adapters/codex.js` no longer delegates to the OpenAI adapter. Output is now clean `# Code signatures\n\n<context>` markdown with no "You are a coding assistant…" preamble, no HTML comment metadata block, and no duplicate headers.

---

## [6.0.0] — 2026-04-19

### Added

- **Graph-boosted retrieval (v6.0)** — `rank()` in `src/retrieval/ranker.js` now accepts `opts.graph`. After scoring all files, a +0.4 `graphBoost` weight is added to 1-hop forward-import neighbors of any file with `score > 0`. Measured lift: +1.1pp (82.2% → 83.3% hit@5 using ranker.js on 90 benchmark tasks).
- **`DEFAULT_WEIGHTS.graphBoost: 0.4`** — new weight constant; path-normalized relative↔absolute conversion handles the sigIndex/graph format mismatch.
- **Incremental signature cache (`src/cache/sig-cache.js`)** — `loadCache`, `saveCache`, `getChangedFiles`, `updateCacheEntries` persist extracted signatures keyed by absolute path + mtime to `.sigmap-cache.json`. Version-keyed so upgrades automatically bust the cache. Ready to wire into `gen-context.js` for 80–95% speed reduction on re-runs.
- **Graph-boosted MCP `query_context`** — `src/mcp/handlers.js` now builds a dependency graph via `buildFromCwd` and passes it to `rank()`, giving agents multi-hop neighbor boosting for free.
- **README rewrite** — full 15-section conversion-optimised README (tagline, npx demo, ❌/✅ replace table, workflow arrow, canonical benchmark block, install options, integrations, try-it, start guide, why-not-embeddings, license).
- **`test/integration/v591-readme.test.js`** — 50 tests covering all 15 README sections and consistency rules.
- **`version.json` updated** — bumped to `6.0.0`, `benchmark_id` to `sigmap-v6.0-main`, metrics updated from live benchmark run: `overall_token_reduction_pct: 96.9`, `retrieval_lift: 5.8`, `graph_boosted_hit_at_5: 0.833`.

### Changed

- **All package versions** synced to `6.0.0` via `scripts/sync-versions.mjs`.
- **`retrieval_lift`** corrected from 5.9× to 5.8× (actual benchmark run average).
- **`overall_token_reduction_pct`** corrected from 98.1% to 96.9% (simple average across 18 repos from live matrix run; 98.1% was a weighted-by-size figure from a prior run).
- **`task_success_proxy_pct`** corrected from 53.3% to 52.2% (live benchmark confirms 47/90 correct).
- **`prompts_per_task`** corrected from 1.67 to 1.68 (live benchmark output).

---

## [5.9.0] — 2026-04-18

### Added

- **`sigmap bench --submit`** — new CLI command that reads `version.json` + local `.context/benchmark-history.ndjson` and formats a shareable community benchmark submission block (text and `--json`).
- **`scripts/verify-checksums.mjs`** — new standalone script to verify a downloaded binary against its `.sha256` checksum file; exits 0 on match, 1 on mismatch.
- **SHA-256 checksum generation in `build-binary.mjs`** — each binary build now writes a matching `dist/<artifact>.sha256` file automatically.
- **22 integration tests** in `test/integration/v590-binary-polish.test.js` covering all acceptance criteria.

### Changed

- **`scripts/verify-binary.mjs`** — extended smoke tests with 5 new checks (tests 6–10): `ask`, `weights`, `history`, `bench --submit`, and `bench --submit --json`.
- **`version.json`** — bumped to `5.9.0`, `benchmark_id` updated to `sigmap-v5.9-main`.
- **`test/integration/v580-trust-completion.test.js`** — version assertion relaxed from exact `5.8.0` to `>= 5.8.0` so future releases don't break the test.

---

## [5.8.0] — 2026-04-18

### Added

- **`docs-vp/guide/compare-alternatives.md`** — new page comparing SigMap vs embeddings/RAG, RepoMix, Copilot context, and manual curation with side-by-side tables.
- **`docs-vp/guide/walkthrough.md`** — end-to-end walkthrough on a real repo (gin): ask → validate → judge → learn, with before/after token and cost table.
- **Canonical benchmark header block** — `:::info` snapshot block added to all 5 benchmark guide pages (benchmark, retrieval, task, quality, generalization), each referencing `sigmap-v5.8-main`.
- **30-second demo strip** — homepage `docs/index.html` now shows a terminal demo section (ask → validate → judge) directly below the stats bar.
- **User-type routing table** — `docs-vp/index.md` landing now opens with a "Who is this for?" table routing new users, daily users, team setup, MCP users, and monorepo evaluators.
- **Both new guide pages in sidebar** — `compare-alternatives` and `walkthrough` added under a new "Guides" section in `docs-vp/.vitepress/config.mts`.
- **`version.json` — `retrieval_lift` field** — `metrics.retrieval_lift: 5.9` added; `version` bumped to `5.8.0`; `benchmark_id` updated to `sigmap-v5.8-main`.
- **33 new integration tests** in `test/integration/v580-trust-completion.test.js` covering all 7 acceptance criteria.

### Changed

- **`version.json`** — bumped to `5.8.0`, `benchmark_id` updated to `sigmap-v5.8-main`.
- **SVG metrics** — `docs/impact-banner.svg`: `78.9%→80.0%` hit@5, `1.69→1.68` prompts, `40.6%→40.8%` prompt reduction card, "hallucinates" replaced with "unsupported answers"; `docs/comparison-chart.svg`: `78.9%→80.0%`.
- **`docs/index.html`** — `softwareVersion` structured-data updated to `5.8.0`; stats bar language count corrected from `21` to `29`.
- **`docs/readmes/vscode-extension.md`** — language count updated from `21` to `29 languages and formats` in badge, table, and architecture diagram.
- **`docs-vp/index.md`** — tagline updated to remove stale v5.5 text; `v5.7.0` snapshot reference updated to `v5.8.0`; stale v5.5 launch strip replaced with v5.8 announcement.
- **Benchmark sub-pages** — `retrieval-benchmark.md`, `task-benchmark.md`, `quality-benchmark.md`, `generalization.md` all updated to `v5.8.0` as latest saved run.
- **`generalization.md`** — adds "Why this matters" intro callout; stale `v5.5.0` snapshot reference updated to `v5.8.0`.
- **`v560-docs-sync` tests** — version assertions updated to accept `v5.8.0` as the current benchmark version.

---

## [5.7.0] — 2026-04-17

### Added

- **`version.json`** — canonical source of truth for version, benchmark date, language count (29), MCP tools (9), tests (495), and official benchmark metrics snapshot.

### Changed

- **README metrics** — `78.9%` → `80.0%` hit@5 and `1.69` → `1.68` prompts per task; benchmark table now matches official v5.7 snapshot.
- **README what's-new block** — replaced stale "v5.2" section with "What's new in v5.7" entry covering version.json, metrics sync, and language count correction.
- **`docs/index.html`** — `softwareVersion` updated from `5.5.0` to `5.7.0`.
- **`docs/languages.html`** — all user-facing "21 languages" occurrences updated to "29 languages and formats" (OG meta, Twitter meta, structured data headline, hero heading, stat badge, section heading, section sub).
- **`docs/quick-start.html`** — language count nav card updated from "21 languages" to "29 languages and formats".
- **`docs/repomix.html`** — current-copy language count updated from "21 languages" to "29 languages and formats".

---

## [5.6.0] — 2026-04-17

### Changed

- **Docs version labels** — all guide pages updated from `v5.2`/`v5.3`/`v5.4` workflow references to `v5.5`.
- **Benchmark sub-pages** — `retrieval-benchmark.md`, `task-benchmark.md`, `quality-benchmark.md` now show `v5.5.0` as the latest saved run (was `v5.3.0`/`v5.4.0`).
- **Canonical metrics** — `generalization.md` and `cli.md` updated to `80.0%` hit@5 and `1.68` prompts per task (were `78.9%` / `1.69`).
- **Judge vocabulary** — `judge.md` and `cli.md` judge examples now use only `Groundedness`, `Support level`, `Unsupported symbols`; removed `pass/fail` and raw `"verdict"` key.
- **Language count** — `docs/index.html` heading, list item, and structured-data description updated from `21 languages` to `29 languages and formats`; `softwareVersion` updated to `5.5.0`.
- **MCP tool count** — `mcp.md` description, heading, and test example updated from `8 tools` to `9 tools`.

### Added

- **Troubleshooting Issue 16** — new entry explaining the `--report` vs `--health` coverage-grade inconsistency and the v5.5 fix, with a before/after comparison table.
- **`test/integration/v560-docs-sync.test.js`** — 17 assertions covering all acceptance criteria for the docs sync.

---

## [5.5.0] — 2026-04-17

### Fixed

- **Coverage grade now accurate for mixed-content projects** — `coverageScore()` counts only code files (`.ts`, `.js`, `.py`, `.go`, etc.) in the denominator. Previously, `package.json`, `tsconfig.json`, `README.md`, and other non-code files were counted, causing inflated D-grades even when all code was covered (reported in discussion #81).
- **`--report` coverage label** — now reads `code files` instead of `source files`, and prints `(N non-code files skipped — json, md, config)` when non-code files were excluded.
- **`--report` actionable guidance** — modules marked `← attention needed` (<50% coverage) now show a tip block listing the three common causes and how to fix each.
- **`--health` label disambiguation** — coverage line renamed from `coverage … source files` to `file access … files accessible in srcDirs`, making it clearly distinct from the `--report` coverage metric.
- **`autoMaxTokens` silent-override warning** — when `autoMaxTokens` is active and overrides the user's `maxTokens` config value, `--report` now emits an explicit note explaining the override and how to disable it.

### Changed

- `src/analysis/coverage-score.js` exports `CODE_EXTS` (the allowlist Set) for use by other modules and tests.
- `coverageScore()` return object gains a `nonCodeSkipped` field (number of non-code files found in srcDirs but excluded from the denominator).

---

## [5.4.0] — 2026-04-17

### Added

- **Neovim plugin (`sigmap.nvim`)** — first-class Neovim integration in `neovim-plugin/`. Provides `:SigMap [args]` (async regen), `:SigMapQuery <text>` (TF-IDF retrieval in a floating window), `auto_run = true` (`BufWritePost` autocmd for source files), `require('sigmap').statusline()` for lualine/statusline widgets, and `:checkhealth sigmap` (validates Node 18+, binary presence, context file freshness).
- **Binary auto-detection** — plugin resolves the sigmap binary automatically: global `sigmap` → `npx sigmap` → local `gen-context.js` fallback; no manual config needed for most setups.
- **`release-neovim.yml` workflow** — tag `neovim-v*` to validate Lua files, run the full integration suite across Node 18/20/22, package the plugin as a `.tar.gz`, and create a GitHub Release.
- **CI now runs integration tests** — `ci.yml` runs both `node test/run.js` and `node test/integration/all.js` on every push and pull request.

---

## [5.3.0] — 2026-04-17

### Added

- **MCP auto-wire: Windsurf** — `sigmap --setup` now registers the MCP server in `.windsurf/mcp.json` (project-level) and `~/.codeium/windsurf/mcp_config.json` (global) using the standard `mcpServers` shape.
- **MCP auto-wire: Zed** — `sigmap --setup` now registers a context server in `~/.config/zed/settings.json` using Zed's `context_servers` shape (`command.path` / `command.args`).
- **Updated `--setup` snippet** — help output now prints manual config snippets for all four tools: Claude, Cursor, Windsurf, and Zed.

### Changed

- `registerMcp()` skips each target when the file does not exist and never overwrites an already-registered `sigmap` entry (idempotent).

---

## [5.2.0] — 2026-04-17

### Added

- **Learning engine** — new local-only weight store at `.context/weights.json` with path-normalized per-file multipliers, clamp safety (`0.30..3.00`), and decay on every non-reset mutation.
- **`sigmap learn`** — manually boost or penalize ranked files with `--good <files...>`, `--bad <files...>`, and `--reset`. Invalid or out-of-repo paths are skipped with warnings; the command exits non-zero when no valid targets remain.
- **`sigmap weights [--json]`** — explainability view for learned ranking multipliers. Human mode prints a compact table and reset hint; JSON mode emits the raw learned-weight object.
- **Opt-in judge learning** — `sigmap judge --response <file> --context <file> --learn` now extracts file headings from query/generated context files and applies small boosts or penalties when groundedness is confidently high or low.

### Changed

- **Ranker learned weighting** — `rank(query, sigIndex, { cwd })` now loads `.context/weights.json` and multiplies non-empty-query scores by learned file multipliers. Empty-query fallback ordering is unchanged.
- **Learning-aware rank call sites** — `sigmap ask`, `sigmap --query`, `sigmap validate --query`, and MCP `query_context` now pass `cwd` into the ranker so learned weights apply consistently across CLI and MCP flows.

## [5.1.0] — 2026-04-16

### Added

- **Benchmark history tracking** — all three benchmark scripts (`run-retrieval-benchmark.mjs`, `run-benchmark.mjs`, `run-task-benchmark.mjs`) now append a structured NDJSON entry to `.context/benchmark-history.ndjson` after each run (`type: "retrieval" | "token-reduction" | "task"`).
- **`sigmap history` benchmark trend rows** — when `.context/benchmark-history.ndjson` exists, `sigmap history` prints a retrieval `hit@5` sparkline row and a token-reduction sparkline row below the usage table. The command no longer exits early when the usage log is empty.
- **Dashboard `readBenchmarkTrend` uses local history** — `src/format/dashboard.js` now prefers `.context/benchmark-history.ndjson` over the CI-only `benchmarks/results/` directory, so the dashboard hit@5 trend chart populates for all users after running any benchmark locally.

---

## [5.0.0] — 2026-04-16

### Added

- **`sigmap judge --response <file> --context <file>`** — rule-based groundedness scoring engine (`src/judge/judge-engine.js`). Computes a 0–1 score from token overlap between an LLM response and its source context. Exits 0 when verdict is `pass`, exits 1 on `fail`. Supports `--json` (emits `{ score, verdict, reasons }`) and `--threshold` override.
- **Config `extends`** — `gen-context.config.json` now accepts an `"extends"` key pointing to a local JSON file path or HTTPS URL. The base config is deep-merged (DEFAULTS → base → local), with HTTPS responses cached for 1 hour in `.context/config-cache/`.
- **`sigmap history [--last N] [--json]`** — displays last N usage log entries as a table with a Unicode sparkline (▁▂▃▄▅▆▇█) for the token trend. Reads from `.context/usage.ndjson` (requires `tracking: true` in config).

---

## [4.3.0] — 2026-04-16

### Added

- **`sigmap validate`** — validates config (srcDirs exist, exclude patterns, maxTokens range), computes coverage as sig-index size / total source files, warns when coverage < 70%, exits 1 on hard errors. Optional `--query "<q>"` checks that PascalCase/camelCase symbols in the query appear in top-5 ranked context. Supports `--json`.
- **`sigmap --ci [--min-coverage N] [--json]`** — GitHub Actions exit gate: exits 0 when coverage ≥ threshold (default 80%), exits 1 otherwise. Uses sig-index vs source file count for a budget-aware coverage metric. Ready for `npx sigmap --ci` in CI workflows.
- **`extractQuerySymbols(query)`** — internal helper that extracts PascalCase and camelCase identifiers from a query string for symbol-level coverage checks in `sigmap validate`.

### Changed

- **`sigmap ask`** — now emits a stderr warning when coverage < 70%, pointing users to `sigmap validate` for diagnosis.

---

## [4.2.0] — 2026-04-16

### Added

- **`sigmap ask "<query>"`** — unified pipeline: intent detection → ranked mini-context → coverage check → cost estimate → risk level in one command. Supports `--json` for machine-readable output.
- **Intent detection** (`detectIntent`) — classifies queries as `debug`, `explain`, `refactor`, `review`, or `search` and adjusts ranking weights accordingly for higher-relevance results.
- **`sigmap query --context`** — writes a targeted mini-context (top-5 ranked files, ≤ 2 000 tokens) to `.context/query-context.md` for direct pasting into an LLM prompt.
- **`--cost [--model <name>] [--json]`** — prints per-model token/dollar cost comparison (raw source vs SigMap output). Supports `gpt-4o`, `gpt-4`, `claude-3-5-sonnet`, `claude-opus-4`, `gemini-1.5-pro`, and more.
- **`sigmap suggest-profile [--short]`** — reads the last git commit message and staged files to recommend a context profile (`debug`, `architecture`, `review`, or `default`).
- **`sigmap compare [--json]`** — human-readable CLI wrapper over the retrieval benchmark scripts, showing SigMap vs baseline hit@5, token counts, and lift multiplier.
- **`sigmap share`** — prints a shareable one-liner with live benchmark numbers and copies it to the clipboard via `pbcopy`/`xclip`.

---

## [4.1.2] — 2026-04-16 — Feat: --output <file> flag for custom context path

### Added

- **`--output <file>` flag** — write signatures to any custom path, not just
  an adapter's fixed location:
  ```bash
  sigmap --output .context/ai-context.md          # default generation
  sigmap --adapter claude --output shared/sigs.md # adapter + custom path
  ```
  The custom file is written **in addition to** the adapter's default output so
  existing tooling is unaffected.

- **Automatic discovery for `--query`** — the resolved path is persisted to
  `gen-context.config.json` as `customOutput` so subsequent `--query` runs
  find it automatically without needing to pass `--output` again:
  ```bash
  sigmap --output .context/ai-context.md          # generates + persists path
  sigmap --query "add a new extractor"             # auto-finds .context/ai-context.md
  ```

- **Priority order for `--query` context resolution** (most specific first):
  1. `--output <file>` flag — explicit path
  2. `--adapter <name>` flag — adapter's fixed output path
  3. `customOutput` in `gen-context.config.json` — persisted from last `--output` run
  4. Probe all known adapter output paths — existing fallback behaviour

- **Nested directories created automatically** — `--output a/b/c/file.md`
  creates any missing parent directories.

### Tests

- Added `test/integration/output-flag.test.js` (13 tests) covering: custom
  file creation, parseable headers, config persistence, nested dirs, missing
  arg error, `--adapter` + `--output` combo, explicit `--query` with `--output`,
  auto-discovery via persisted config, missing-file error, `--output` overrides
  `--adapter` during `--query`.

---

## [4.1.1] — 2026-04-16 — Fix: --query works with any adapter output

### Fixed

- **`--query` fails after `--adapter` generation** (`[sigmap] no context file found`):  
  `buildSigIndex` hardcoded `.github/copilot-instructions.md` as the only
  context file path, so `--query` always failed when any adapter other than
  `copilot` wrote to a different location (`CLAUDE.md`, `AGENTS.md`,
  `.cursorrules`, `.windsurfrules`, etc.).

  `buildSigIndex` now probes all nine known adapter output paths in priority
  order and returns the first non-empty index:
  ```
  copilot → claude → codex → cursor → windsurf → openai → gemini → llm-full → llm
  ```
  Human-written preamble before the `## Auto-generated signatures` marker
  (e.g. custom content in `CLAUDE.md`) is skipped so those `###` sections
  don't pollute the signature index.

- **`--adapter <name> --query "..."` combination ignored the adapter flag**:  
  The `--query` handler now detects a co-present `--adapter` flag, resolves
  that adapter's output path, and reads from it directly — so both forms work:
  ```bash
  # generate with claude adapter, then query without re-specifying adapter
  node gen-context.js --adapter claude
  node gen-context.js --query "add a new extractor"

  # or pin explicitly in one command
  node gen-context.js --adapter claude --query "add a new extractor"
  ```

- **`--analyze --json` output truncated at ~8 KB on macOS**:  
  Calling `process.exit(0)` immediately after `process.stdout.write(largeJson)`
  truncated output because the underlying pipe write is asynchronous even
  when `write()` returns `true`. Fixed by using the write callback so the
  process exits only after the OS has accepted all bytes.

### Tests

- Added `test/integration/query-adapter.test.js` (17 tests) covering every
  adapter output path (unit + CLI), probe order, marker-skipping, explicit
  `opts.contextPath` override, and empty-project fallback.

---

## [4.1.0] — 2026-04-15 — Smart Budget: auto-scaling token budget

### Added

- **Auto-scaling token budget** (`autoMaxTokens: true`, default on):  
  Replaces the old fixed 6 000-token default with a formula that sizes the budget to your repo:
  ```
  effective = clamp(ceil(totalSigTokens × coverageTarget), 4000, floor(modelContextLimit × maxTokensHeadroom))
  ```
  - `coverageTarget` (default `0.80`) — target fraction of source files to include
  - `modelContextLimit` (default `128000`) — model context window size; hard cap = `limit × headroom`
  - `maxTokensHeadroom` (default `0.20`) — fraction of the model window reserved for SigMap output (default hard cap: **25 600 tokens**)
  - Minimum floor: **4 000 tokens** (prevents tiny repos from being under-budgeted)
  - When the hard cap prevents hitting the coverage target by more than 10 percentage points, SigMap warns and suggests `strategy: "per-module"`

- **Four new config keys** (all optional, documented in `gen-context.config.json.example`):
  | Key | Default | Description |
  |---|---|---|
  | `autoMaxTokens` | `true` | Enable auto-scaling |
  | `coverageTarget` | `0.80` | Target fraction of source files |
  | `modelContextLimit` | `128000` | Model context window (tokens) |
  | `maxTokensHeadroom` | `0.20` | Fraction of context for SigMap |

- **Post-run summary annotation**: coverage line now shows `[budget: N auto-scaled]` when the formula overrode the configured `maxTokens`.

- **Per-module strategy budget fix**: each module now gets its own full effective budget instead of a proportional slice, which was the limiting factor that made `per-module` less useful than advertised.

- **Tracking log fields**: `autoBudget: true/false` and `budgetLimit: N` added to `.context/usage.ndjson` entries.

- **12 new integration tests** (`test/integration/auto-budget.test.js`): cover MIN floor, proportional scaling, hard cap, disabled auto-scaling, custom `coverageTarget`/`modelContextLimit`/`maxTokensHeadroom`, warning emission, and empty-project edge case.

### Changed

- `autoMaxTokens: false` + explicit `maxTokens` preserves the old fixed-budget behaviour exactly — fully backwards compatible.
- `printReport` now labels the budget `(auto-scaled)` vs `(fixed)` in the report line.

### Benchmarks (v4.1.0)
- Token reduction: **97.6% average** across 18 repos ✅  
- Retrieval hit@5: **84.4%** ✅  
- With auto-scaling enabled, all 18 benchmark repos now stay within a sensible budget that targets ≥ 80% file coverage rather than the old 6 K ceiling.

---

## [4.0.2] — 2026-04-15 — Bundle factory fix (re-release of 4.0.1)

### Fixed
- v4.0.1 was published to npm/GitHub Packages before the binary CI step ran, which meant the published package contained the incomplete bundle (missing `./src/analysis/coverage-score` factory). v4.0.2 is a clean re-release with all fixes from 4.0.1 and the correct bundle.

---

## [4.0.1] — 2026-04-15 — Config auto-detection fix

### Fixed
- **Bundled `loadConfig` lacked `detectAutoSrcDirs`**: the inline `__factories["./src/config/loader"]` copy inside `gen-context.js` was a stripped-down version that returned raw `DEFAULTS` without filesystem auto-detection. After `--init` wrote a config with 6 hardcoded `srcDirs`, auto-detection was bypassed and custom project directories were missed — causing coverage to drop for any project whose source lives outside those 6 dirs. The bundled loader is now fully in sync with `src/config/loader.js`.
- **`--init` config hardcoded `srcDirs`**: `gen-context.config.json.example` had `"srcDirs": ["src","app","lib","packages","services","api"]` as a plain value. Any project that ran `--init` would lock into those 6 dirs and lose auto-detection. The example now omits `srcDirs` entirely and uses `_comment` keys to explain that auto-detection runs automatically. Users who need custom dirs can add `srcDirs` manually.
- **`gen-context.config.json` (SigMap repo)**: restored explicit `"srcDirs": ["src","packages"]` so the repo's own context generation is not affected by auto-detection picking up `docs-vp/`, `scripts/`, `test/`, and `vscode-extension/`.
- **Example `outputs` updated**: `gen-context.config.json.example` now lists all four standard adapters — `["copilot","codex","claude","gemini"]` — matching the recommended setup.

### Benchmarks (v4.0.1)
- Token reduction: **97.6% average** across 18 repos ✅
- Retrieval hit@5: **84.4%** (up from 83.3% in v4.0.0)

---

## [4.0.0] — 2026-04-15 — Intelligence Layer

### Added
- **Coverage score** (`src/analysis/coverage-score.js`): measures what fraction of source files made it into context after token-budget application.
  - Grade scale: A ≥ 90% · B ≥ 75% · C ≥ 50% · D < 50%
  - Confidence indicator: HIGH / MEDIUM / LOW
  - Per-module breakdown per srcDir via `perModule` Map
- **Confidence indicators in all output writers**: every generated file now includes a metadata comment:
  ```
  <!-- sigmap: version=4.0.0 confidence=HIGH coverage=94% dropped=9 commit=abc1234 -->
  ```
  Applies to: `copilot`, `claude`, `cursor`, `windsurf`, `openai`, `gemini` adapters.
- **`--report` module heatmap**: ASCII bar chart per srcDir showing coverage percentage:
  ```
  Module Coverage:
    src                ████████████████ 100% (64/64 files)
    packages           ██████████████░░  86% (12/14 files)
  ```
  `--report --json` gains a `coverage` object with `score`, `grade`, `confidence`, `totalFiles`, `includedFiles`, `droppedFiles`, and `perModule`.
- **`--diff` risk score**: each changed file is now classified LOW / MEDIUM / HIGH based on reverse-dependency BFS, public API exports, route status, and config-file status:
  ```
  [sigmap] Risk: Changed files (3):
    src/auth/service.ts         [HIGH]    — exports public API, 5 downstream dependents
    src/config/database.ts      [MEDIUM]  — config file
    src/utils/format.ts         [LOW]     — no dependents, internal utility
  ```
- **Coverage in post-run summary**: every normal run now prints a `Coverage` line:
  ```
   Coverage       : A (97%)  — 76 of 78 source files included
  ```
- **Coverage in `--health` and `--health --json`**: coverage grade, score, and file counts are included in both text and JSON health output. `--health --json` adds `coverage`, `coverageGrade`, `coverageConfidence`, `coverageTotalFiles`, `coverageIncludedFiles`.

### Changed
- **Token budget drop order step 5**: now uses `signalQuality = sigs / linesOfCode` (least-informative files dropped first) instead of the previous "fewest sigs" heuristic.
- **`src/eval/analyzer.js` `analyzeFiles()` output**: each file stat now includes `linesOfCode` and `signalQuality` fields.

### Benchmark (v4.0.0)
- Token reduction: **97.6% average** across 18 repos (target ≥ 97.0%) ✅
- Retrieval hit@5: 83.3% (retrieval improvement targeted in v4.5 with adaptive query)

---

## [3.5.0] — 2026-04-14 — Phase C/D Intelligence Expansion

### Added
- **Phase C framework-specialized extractors** for richer framework-level signatures:
  - TypeScript React: `.tsx` component metadata (props, hooks, handlers)
  - Vue SFC: `.vue` component metadata (props, emits, slots, lifecycle)
  - Python dataclass/model patterns: dataclasses, Pydantic models, ORM-style fields
- **Phase D cross-module pattern extractor**:
  - Detects DI containers and injection signatures
  - Detects service, repository, middleware, and controller layer hints
  - Detects type-to-implementation linkage and domain use-case cues
  - Flags unsafe patterns (null-check risks, weak validation, error exposure)

### Changed
- **Extractor mapping expanded** so framework-specific files route to specialized extractors (`.tsx` and `.vue`) for higher-signal signatures.
- **Standalone/bundled runtime wiring updated** to include new Phase C/D extractors in factory resolution.

### Testing
- Added integration coverage for Phase C extractors (`phase-c-extractors`) and Phase D pattern inference (`phase-d-patterns`).
- Current results:
  - `phase-c-extractors`: 3 passed, 0 failed
  - `phase-d-patterns`: 10 passed, 0 failed

---

## [3.4.0] — 2026-04-14 — Phase A/B Coverage Expansion

### Added
- **Phase A extractor support** for high-value config and docs formats:
  - TOML: `.toml`
  - Java/INI properties: `.properties`
  - XML: `.xml`
  - Markdown technical docs: `.md`
- **Bundled runtime factory wiring** for new extractors so standalone/binary execution resolves the same modules as source mode.

### Changed
- **Framework-aware source discovery** defaults expanded for Next/React, Angular, Rails, Laravel, and Flask/Python-style layouts.
- **Strategy audit coverage rules** updated to treat Phase A formats as supported instead of important unsupported baselines.
- **Default srcDirs** broadened to improve first-run context quality on framework-heavy repositories.
## [3.3.4] — 2026-04-14 — Binary Bundle Fix

### Fixed
- **Standalone binary pre-flight now passes for new P1 extractors**
  - Added missing bundled `__factories` entries in `gen-context.js` for:
    - `./src/extractors/graphql`
    - `./src/extractors/protobuf`
    - `./src/extractors/sql`
    - `./src/extractors/terraform`
  - Resolves CI/build failure in `scripts/build-binary.mjs` reporting missing `src/` modules in bundle.

---

## [3.3.3] — 2026-04-14 — Auto srcDirs + P1 Extractors

### Added
- **P1 extractor support** for additional high-value formats:
  - SQL: `.sql`
  - GraphQL: `.graphql`, `.gql`
  - Terraform: `.tf`, `.tfvars`
  - Protobuf: `.proto`
- **Extractor registration updates** across runtime and core mapping so the new file types are parsed consistently.

### Changed
- **Auto source directory detection** (framework- and manifest-aware) in config loading and strategy auditing.
- **Auto maxDepth tuning** in strategy audit based on repository file-depth distribution.
- **Benchmark strategy-audit reports refreshed** to reflect improved source discovery and coverage.
- **Language support count updated from 21 to 25** across core README and extension README.

---

## [3.3.1] — 2026-04-10 — Patch: `--each --adapter` flag combination

### Fixed
- **`--each --adapter <name>` now works correctly** · [#37](https://github.com/manojmallick/sigmap/issues/37)
  - Running `sigmap --each --adapter claude` (or any adapter) from a parent directory containing multiple git repos now correctly writes the chosen adapter output (e.g. `CLAUDE.md`) inside each sub-repo.
  - Root cause: the `--adapter` handler ran before `--each` in `main()`, so `--each` was never reached when both flags were supplied together. The `--each` block is now evaluated first.
  - `runEach()` accepts an optional `adapterOverride` parameter that merges `outputs`/`adapters` into each sub-repo's config before calling `runGenerate`, mirroring how the standalone `--adapter` flag works.
  - Invalid adapter names passed alongside `--each` now exit non-zero with a clear error message listing valid adapters.

---

## [3.3.0] — 2026-04-08 — Context-Aware CLI & Command Switcher

### Added
- **Context-aware `--help` output** — `gen-context.js` and `gen-project-map.js` now detect how they were invoked and show the matching command in every usage example:
  - `npx sigmap --help` shows `npx sigmap <flag>`
  - `sigmap --help` shows `sigmap <flag>`
  - `gen-context --help` shows `gen-context <flag>`
  - `node gen-context.js --help` shows `node gen-context.js <flag>` (unchanged for local users)
  - Detection uses `process.argv[1]` path analysis (npx cache path, basename without `.js`, fallback)
- **`docs/cli.html` command picker** — four-tab switcher ("How you run it:") above the flags reference terminal updates every code block on the page (all `.tw` spans and `.term-title` bars) to the selected invocation style. Applies equally to `gen-project-map` references. Selection is saved in `localStorage` and restored on next visit.
- **`docs/readmes/`** — `vscode-extension.md` and `jetbrains-plugin.md` added for docs site cross-linking
- **`gen-context.config.json`** — example config committed alongside the repo for reference
- **Gemini adapter context file** — `.github/gemini-context.md` now generated alongside the copilot instructions file
- **SEO improvements across all docs pages** — structured data, canonical tags, improved meta descriptions, and `sitemap.xml` updated to v3.3.0

### Added (from `fix/defaults-css-coverage-budget-36` · #38)
- **`--each` flag — multi-repo parent directory support** · [#37](https://github.com/manojmallick/sigmap/issues/37)
  - Running `node gen-context.js --each` (or `sigmap --each`) from a parent directory that contains multiple independent git repos now processes each repo in one shot.
  - Scans immediate subdirectories; a subdirectory qualifies when it contains `.git` or a recognised project manifest (`package.json`, `pyproject.toml`, `Cargo.toml`, `go.mod`, `build.gradle`, `pom.xml`, `requirements.txt`).
  - Each sub-repo is processed independently: it loads its own `gen-context.config.json` when present, uses its own `srcDirs`, and writes its own context files (`.github/copilot-instructions.md` etc.) inside itself.
  - Summary printed at the end: `[sigmap] --each: done — 3 succeeded`.
  - Distinct from `--monorepo` (which processes workspace packages inside a single repo); `--each` targets sibling repos under a shared parent directory.

### Fixed
- **Default excludes expanded + `changesCommits` corrected** · [#36](https://github.com/manojmallick/sigmap/issues/36)
  - `changesCommits` default raised from `5` to `10` to match the documented recommended value.
  - Added `playwright-tmp`, `playwright-report`, `test-results`, `.turbo`, `storybook-static`, `.docusaurus` to the default `exclude` list so they are skipped on modern JS/TS projects without requiring manual config.
- **CSS extractor: utility-class noise elimination** · [#36](https://github.com/manojmallick/sigmap/issues/36)
  - Files where ≥70% of top-level selectors are single-word (e.g. Tailwind / compiled utility CSS) are now detected automatically and class extraction is skipped entirely, preventing the output from being flooded with low-signal entries like `.p-4`, `.flex`, `.text-sm`.
  - For semantic CSS, BEM/hyphenated class names (e.g. `.modal-header`, `.btn-primary`) fill output slots first; single-word names only fill remaining slots up to 8.
- **`testCoverage` false-positive coverage markers eliminated** · [#36](https://github.com/manojmallick/sigmap/issues/36)
  - Removed the "all word tokens" pass from `buildTestIndex` that caused common words appearing anywhere in a test file (comments, variable names) to mark unrelated functions as `✓` tested.
  - Index now only includes tokens extracted from test name strings (`it('...')`, `test('...')`, `describe('...')`) and identifiers directly invoked inside `expect(fn())` / `assert(fn())` calls.
- **Token budget: mock/fixture files drop before test files** · [#36](https://github.com/manojmallick/sigmap/issues/36)
  - Added `isMockFile()` helper and priority-9 drop tier in `applyTokenBudget`. Paths matching `mock`, `mocks`, `stub`, `stubs`, `fake`, `fakes`, `demo`, `__mocks__`, `fixtures` or file suffixes like `.mock.ts` now drop before test files (priority 8) and after generated files (priority 10), keeping real production code in context longer.
  - Fixed `applyTokenBudget` loop direction: generated/mock/test files now drop first (as intended) rather than source files being dropped first.
- **`--monorepo` now respects configured output adapter** · [#39](https://github.com/manojmallick/sigmap/issues/39)
  - Removed hardcoded `outputs: ['claude']` override — `--monorepo` now inherits `outputs` from the root config, defaulting to `copilot` (writes `copilot-instructions.md` per package).
- **IDE command resolution parity (VS Code/Open VSX/JetBrains)** · [#34](https://github.com/manojmallick/sigmap/issues/34)
  - Unified resolver now checks both `sigmap` and `gen-context` executables with consistent fallback order.
  - Improved cross-platform probing for local workspace bins, Volta/nvm/npm-global installs, and OS-specific command lookup (`where` on Windows, shell lookup on macOS/Linux).
  - JetBrains plugin now resolves commands more reliably outside Node-only projects and provides OS-aware install guidance when command lookup fails.

### Changed
- **Installation guidance for plugin users**
  - Updated VS Code/Open VSX and JetBrains setup docs to include all supported install paths: npm global, npm local, npx, standalone binaries in PATH, and project-local `gen-context.js`.

---

## [3.2.1] — 2026-04-07 — Patch: IDE Command Resolution & Plugin Parity

### Added
- **IDE command resolution parity (VS Code / Open VSX / JetBrains)** · [#34](https://github.com/manojmallick/sigmap/issues/34)
  - Unified resolver checks both `sigmap` and `gen-context` executables with consistent fallback order
  - Improved cross-platform probing for local workspace bins, Volta/nvm/npm-global installs, and OS-specific command lookup (`where` on Windows, shell lookup on macOS/Linux)
  - JetBrains plugin resolves commands more reliably outside Node-only projects and provides OS-aware install guidance when command lookup fails
- **`scripts/sync-versions.mjs`** — one-shot script to bump version across all package manifests and `gen-context.js` in sync
- **Updated plugin docs** — VS Code/Open VSX and JetBrains setup docs updated with all supported install paths (npm global, npm local, npx, standalone binaries, project-local `gen-context.js`)

---

## [3.2.0] — 2026-04-07 — Cross-Platform Standalone Binaries

### Added
- **Standalone binaries** — macOS (arm64 + x64), Linux x64, Windows x64 built via Node.js SEA
  - No Node.js or npm required to run SigMap
  - Download from GitHub Releases: `sigmap-darwin-arm64`, `sigmap-darwin-x64`, `sigmap-linux-x64`, `sigmap-win32-x64.exe`
  - SHA-256 checksums in `sigmap-checksums.txt` attached to every release
- **`scripts/build-binary.mjs`** — reproducible local binary build for the current platform
- **`scripts/verify-binary.mjs`** — smoke tests `--version`, `--help`, default generate, `--health`, `--report` against a fixture repo
- **`.github/workflows/release-binaries.yml`** — GHA matrix builds all 4 targets on tag push; attaches artifacts to the GitHub Release
- **`test/fixtures/binary-smoke/`** — minimal fixture project used by CI smoke tests
- **`docs/binaries.md`** — install guide covering download, `chmod +x`, macOS Gatekeeper, Windows SmartScreen, and checksum verification

### Technical
- Uses [Node.js SEA](https://nodejs.org/api/single-executable-applications.html) (Node 20 `--experimental-sea-config` + `postject`)
- `gen-context.js` updated to include previously-missing `src/` modules (`todos`, `coverage`, `prdiff`) in the SEA bundle; `requireSourceOrBundled()` fallback remains SEA-compatible
- Binary builds run natively per OS in GHA (no cross-compilation)
- `release-attach` job waits for the npm-publish Release to exist before uploading binary assets

---

## [3.1.0] — 2026-04-07 — Global Command Detection & VS Code Prerelease Fix

### Added
- **VS Code extension: global command auto-detection** — extension now finds `gen-context` installed via Volta, nvm, npm, or Homebrew without requiring `gen-context.js` in the project root or a manual `sigmap.scriptPath` setting
  - Probe chain: local `node_modules/.bin` → `~/.volta/bin` → `~/.nvm/versions/node/*/bin` (newest first) → `/usr/local/bin` → `/opt/homebrew/bin` → `~/.npm-global/bin` → login-shell `which`
  - Works on macOS GUI apps that do not inherit shell `PATH`
  - `resolveGlobalCommand()` + unified `resolveRunner()` added to `vscode-extension/src/extension.js`
- **VS Code extension: actionable error message** — when command is not found, notification offers "Copy install command" (copies `npm install -g sigmap` to clipboard) and "Open settings" buttons instead of a plain warning
- **Prerelease GitHub Actions workflow** — new `prerelease-publish.yml` for manual alpha/beta/rc releases across all 5 platforms (npm, GitHub Packages, VS Code, Open VSX, JetBrains) without marking as @latest
  - VS Code/Open VSX uses `major.minor.patch` versioning (VSCE prerelease constraint)
  - npm/JetBrains use full semver prerelease suffix (e.g. `3.1.0-beta.1`)

### Fixed
- **`output` config key not honored for copilot adapter** · [#30](https://github.com/manojmallick/sigmap/issues/30)
  - Custom `output` path in config now correctly used for copilot adapter instead of hard-wired `.github/copilot-instructions.md`
  - Added `resolveAdapterPath()` helper to centralize adapter path resolution
  - Other adapters (claude, cursor, windsurf) continue to use fixed paths as designed
  - 5 new integration tests ensure custom paths work correctly across all config combinations
- **JetBrains plugin: global `gen-context` command support** · [#29](https://github.com/manojmallick/sigmap/issues/29)
  - Plugin now resolves command via fallback chain: local `gen-context.js` → `node_modules/.bin/gen-context` → system `PATH`
  - Enables use in Java, Rust, Go and other non-Node projects with `gen-context` installed globally via Volta/nvm/npm
- **VS Code prerelease versioning** — workflow previously failed publishing because semver-suffixed versions (e.g. `3.1.0-alpha.1`) are rejected by VSCE; fixed by splitting into separate `npm_version` and `vscode_version` outputs

### Technical
- `resolveRunner()` returns `{ type: 'script' | 'command', path }` allowing extension to run either `node "path/gen-context.js"` or `"~/.volta/bin/gen-context"` without modification to the terminal command

### How to release (tag triggers automatic publish)
```bash
git tag v3.1.0
git push origin v3.1.0
# npm-publish.yml auto-triggers and publishes to all 5 platforms
```

---

## [3.0.0] — 2026-04-06 — Platform: Multi-Adapter Architecture

### Added
- **Multi-adapter platform** — `packages/adapters/` with 6 output adapters: `copilot`, `claude`, `cursor`, `windsurf`, `openai`, `gemini`
- **`--adapter <name>` CLI flag** — generate output for a specific adapter only (e.g. `node gen-context.js --adapter openai`)
- **`adapt()` in packages/core** — programmatic API: `const { adapt } = require('sigmap'); adapt(context, 'openai')`
- **New config key `adapters`** — replaces `outputs`; old `outputs` key is silently mapped for full backward compatibility
- **OpenAI adapter** — formats context as an OpenAI system prompt, writes `.github/openai-context.md`
- **Gemini adapter** — formats context as a Gemini system instruction, writes `.github/gemini-context.md`
- **API stability guarantee** — `packages/core` API is now semver-stable; breaking changes require v4.0
- **20 new integration tests** in `test/integration/adapters.test.js`

### Changed
- `packages/core/index.js` — adds `adapt()` export alongside existing `extract`, `rank`, `scan`, `score`, `buildSigIndex`
- `writeOutputs()` in `gen-context.js` — now routes `openai`, `gemini` through adapter pipeline

### Backward compat
- `outputs: ["copilot","claude"]` config still works — automatically mirrored to `adapters`
- All existing CLI flags unchanged

---

## [2.10.0] — 2026-04-06 · [#25](https://github.com/manojmallick/sigmap/issues/25)

### Planned additions
- **Report charts** — add chart-ready output for token reduction, signatures per file, and budget utilization trends.
- **Advanced metrics** — extend evaluation output with precision@K, recall@K, MRR, and query-level diagnostics.
- **CLI reporting mode** — introduce richer report surfaces for both human-readable tables and structured JSON artifacts.
- **Benchmark visibility** — include comparative metrics across runs to track regressions and improvements over time.
- **Docs refresh** — align roadmap and docs site references to the v2.10 milestone.

### Go / No-go criteria
- Full test suite passes (extractor + integration).
- Report output includes chart-friendly numeric series and summary stats.
- Benchmark metrics remain stable or improve versus v2.9 baseline.
- Generated docs and release metadata are version-synced to `2.10.0`.

---

## [2.9.1] — 2026-04-06 · JetBrains Marketplace Publishing

### Added
- **JetBrains Marketplace publishing** — automated publishing job in GitHub Actions workflow
- **Gradle wrapper** — gradlew, gradlew.bat for consistent JetBrains plugin builds
- **Publishing guide** — comprehensive [docs/JETBRAINS_PUBLISH.md](docs/JETBRAINS_PUBLISH.md)
- **JetBrains Marketplace badge** — added to README.md
- **One-time token setup** — documented in publishing guide

### Details
- GitHub Actions workflow now includes `publish-jetbrains` job
- Publishes to JetBrains Marketplace alongside npm, GitHub Packages, VS Code, and Open VSX
- Requires `JETBRAINS_PUBLISH_TOKEN` secret for automated publishing
- Full publishing guide with manual instructions and troubleshooting

---

## [2.9.0] — 2026-04-05 · IDE Expansion: JetBrains Plugin

### Added
- **JetBrains plugin** — native support for all JetBrains IDEs (IntelliJ IDEA, WebStorm, PyCharm, GoLand, RubyMine, etc.)
- **Plugin descriptor** — `jetbrains-plugin/src/main/resources/META-INF/plugin.xml` with 3 actions + status bar widget
- **Kotlin sources** — 5 action implementations (RegenerateAction, OpenContextFileAction, ViewRoadmapAction, HealthStatusBar, Factory)
- **Toolbar actions** — "Regenerate Context" (Ctrl+Alt+G), "Open Context File", "View Roadmap"
- **Status bar widget** — shows health grade (A-F) and time since last regeneration; updates every 60s
- **Gradle build** — `jetbrains-plugin/build.gradle.kts` with IntelliJ Platform 2024.1+ compatibility
- **Setup documentation** — [docs/JETBRAINS_SETUP.md](docs/JETBRAINS_SETUP.md) with installation guide, features, troubleshooting
- **Integration tests** — `test/integration/jetbrains.test.js` with 11 structure validation tests

### Details
- Compatible with IntelliJ IDEA 2024.1 - 2024.3 (Community & Ultimate)
- One-click context regeneration from IDE toolbar
- Automatic status bar updates every 60 seconds
- Full Kotlin/Gradle plugin with proper plugin.xml structure

---

## [2.8.0] — upcoming · [#21](https://github.com/manojmallick/sigmap/issues/21) · branch: `feat/v2.8-snippet-retrieval`

### Planned additions
- **Snippet extraction** — `src/retrieval/snippets.js`: extract relevant code blocks (functions, classes, methods) from ranked files
- **Hybrid scoring** — combine file-level relevance with snippet-level relevance; snippets inherit file score + get their own local score
- **`--query --snippets` CLI flag** — return top-k snippets (not full file sigs), with line numbers and context
- **`query_context` MCP enhancement** — add `snippets: true` option; response includes snippet text + line ranges
- **Smart context window** — include 2-3 lines before/after snippet for context
- **Configuration** — `retrieval.snippets: { enabled: true, minLines: 3, maxSnippets: 5 }`
- **`test/integration/snippets.test.js`** — 12 tests: snippet extraction, scoring, line number accuracy, context window

### Go / No-go criteria
- All tests green (21 extractor + all integration)
- `--query "extract signatures" --snippets` returns 3-5 relevant snippets with correct line numbers
- MCP `query_context` with `snippets: true` returns snippet text
- Snippet relevance improves precision@3 by ≥10% over full-file retrieval
- Performance: <150ms for 1000-file repos with snippets enabled

---

## [2.7.0] — 2026-04-05 · [#19](https://github.com/manojmallick/sigmap/issues/19)

### Planned additions
- **Fine-tuned ranking weights** — optimize `exactToken`, `symbolMatch`, `prefixMatch`, `pathMatch`, and `recencyBoost` weights in `src/retrieval/ranker.js` based on benchmark-driven evaluation
- **TF-IDF scoring option** — add TF-IDF (term frequency-inverse document frequency) as an alternative scoring method for better semantic relevance in large codebases
- **Configurable weight presets** — `precision`, `balanced`, `recall` presets for different use cases; configurable via `retrieval.preset` in config
- **`formatRankTable` and `formatRankJSON` improvements** — better output formatting for ranked results with score breakdown and relevance explanation
- **Performance optimization** — optimize ranking algorithm for large codebases (10K+ files), target <100ms for --query on 1000-file repos
- **Regression tests** — ensure hit@5 maintains ≥ 0.80 (no regression from v2.6)
- **Precision improvement** — target precision@5 improvement of ≥ 5% over v2.6

### Config additions
```json
{
  "retrieval": {
    "topK": 10,
    "recencyBoost": 1.5,
    "preset": "balanced",
    "weights": {
      "exactToken": 1.0,
      "symbolMatch": 0.5,
      "prefixMatch": 0.3,
      "pathMatch": 0.8
    }
  }
}
```

### Go / No-go criteria
- All tests green (21 extractor + all integration suites)
- Benchmark hit@5 ≥ 0.80 (no regression from v2.6)
- Precision@5 improves by ≥ 5%
- `--query` performance <100ms for 1000-file repos

---

## [2.6.0] — 2026-04-05 · [#16](https://github.com/manojmallick/sigmap/issues/16)

### Planned additions
- **`benchmarks/repos/`** — register 5 real open-source repos (express, flask, gin, spring-petclinic, rails) as git submodules or clone targets for evaluation
- **`benchmarks/tasks/retrieval-real.jsonl`** — 50 real evaluation tasks across all 5 repos; structured JSONL format compatible with the v2.1 benchmark runner
- **`--benchmark --repo <path>` CLI flag** — run benchmark against external repository; supports any git-cloned project
- **`--report --paper` CLI flag** — generates `benchmarks/reports/paper-metrics.md`: token reduction table (baseline vs SigMap per repo), hit@5 and MRR per repo, latency table (p50, p95, p99 in ms), LaTeX-ready table block for copy-paste into academic papers
- **`src/eval/paper.js`** — formats paper-ready markdown + LaTeX tables; zero dependencies
- **`test/integration/paper.test.js`** — 8 tests: `--report --paper` creates the report file, report contains all required sections, LaTeX table block present and syntactically valid, `--benchmark --repo <missing>` fails gracefully

### Go / No-go criteria
- All tests green (21 extractor + all integration suites)
- `--report --paper` generates a valid markdown file
- LaTeX table block present in report
- Overall hit@5 across all repos ≥ 0.75
- `--benchmark --repo .` completes in < 30 s on SigMap repo

---

## [2.5.0] — 2026-04-05

### Added
- **Impact analysis layer** — `src/graph/impact.js` provides dependency impact analysis: `getImpact(changedFile, graph)` → `{ changed, direct, transitive, tests, routes }`. Uses reverse dependency graph (BFS traversal) to find all files affected by a change.
- **`--impact <file>` CLI flag** — prints all files impacted by changing `<file>`, with their signatures. Supports `--impact --json` (machine-readable output) and `--impact --depth <n>` (BFS depth limit).
- **`get_impact` MCP tool** — 9th MCP tool; accepts `{ file: string, depth?: number }` and returns list of impacted files + signatures, usable live in any MCP session.
- **Dependency graph builder** — `src/graph/builder.js` enhanced: `build(files, cwd)` now returns `{ forward, reverse }` maps; reverse map powers impact analysis.
- **Impact config** — `config.impact.depth` (default: unlimited) and `config.impact.includeSigs` (default: true) added to `src/config/defaults.js`.
- **`test/integration/impact.test.js`** — 20 integration tests: direct deps, transitive deps, circular dependency handling (no infinite loop), depth limit, unknown file returns empty, JSON output shape, MCP tool contract, formatImpact output.

### Changed
- `src/mcp/server.js` version bumped to `2.5.0`.
- `src/mcp/tools.js` now includes `get_impact` tool definition (9th tool).
- `test/integration/mcp-server.test.js` updated to assert 9 tools.

### Validation gate
- 21/21 extractor unit tests passed
- 22/22 integration suites passed (0 failures, including new `impact.test.js`)
- `--impact src/graph/impact.js` returns correct transitive dependencies
- MCP `tools/list` returns 9 tools
- No infinite loops on circular dependencies

---

## [2.4.0] — 2026-04-05

### Added
- **`packages/core/`** — new `sigmap-core` package exposing a stable programmatic API: `{ extract, rank, buildSigIndex, scan, score }`. Third-party tools can now `require('sigmap')` and use all extraction/retrieval/security/health APIs without spawning a CLI process.
- **`packages/cli/`** — new `sigmap-cli` thin wrapper that exposes `{ CLI_ENTRY, run }` for programmatic CLI invocation and forward-compat with the v3.0 adapter architecture.
- **`packages/core/README.md`** — full programmatic API reference with usage examples for all five exported functions.
- **`exports` field in `package.json`** — `require('sigmap')` resolves to `packages/core/index.js`; `require('sigmap/cli')` resolves to `packages/cli/index.js`.
- **`test/integration/core-api.test.js`** — 15 integration tests covering: all exports present, `extract` for JS/TS/Python, file-path extension detection, unknown language returns `[]`, never throws on bad input, `rank` with empty map, `rank` sorted shape, `scan` clean/redact, `score` shape, `buildSigIndex` returns Map, CLI `--version` backward compat, CLI `--help` no crash.

### Changed
- `package.json` `"version"` bumped to `2.4.0`.
- `package.json` `"files"` — added `"packages/"` so `sigmap-core` and `sigmap-cli` are published with the root package.
- `gen-context.js` `VERSION` constant bumped to `2.4.0`.
- `src/mcp/server.js` `SERVER_INFO.version` bumped to `2.4.0`.

### Validation gate
- 21/21 extractor unit tests passed
- 21/21 integration suites passed (0 failures, including new `core-api.test.js`)
- `node gen-context.js --version` → `2.4.0`
- `node -e "const { extract } = require('.'); console.log(extract('function hello(){}', 'javascript').length > 0 ? 'OK' : 'FAIL')"` → `OK`
- `require('sigmap')` works from any directory

---

## [2.3.0] — 2026-04-07

### Added
- **Query-aware retrieval** — `src/retrieval/tokenizer.js` and `src/retrieval/ranker.js`: zero-dependency relevance ranker that scores every file against a free-text query by exact token, symbol, prefix, path, and recency signals.
- **`--query "<text>"` CLI flag** — ranks all context files by relevance and prints a scored table (Rank | File | Score | Sigs | Tokens) plus the top-3 signature blocks; `--query "<text>" --json` for machine-readable output; `--query "<text>" --top <n>` to limit result set.
- **`query_context` MCP tool** — 8th MCP tool; accepts `{ query: string, topK?: number }` and returns the same ranked table as the `--query` CLI flag; live within any running MCP session.
- **Retrieval config** — `config.retrieval.topK` (default 10) and `config.retrieval.recencyBoost` (default 1.5×) added to `src/config/defaults.js`.
- **`test/integration/retrieval.test.js`** — 23 integration tests covering tokenizer unit tests, ranker sorting/scoring/topK/empty-query, `formatRankTable`, `formatRankJSON`, CLI `--query` flags, and MCP `query_context`.

### Changed
- `src/mcp/server.js` version bumped to `2.3.0`.
- `test/integration/mcp-server.test.js` and `mcp-v14.test.js` updated to assert 8 tools.
- `test/integration/analyze.test.js` version assertion updated to `2.3.0`.

### Validation gate
- 21/21 extractor unit tests passed
- 20/20 integration suites passed (0 failures)
- `node gen-context.js --version` → `2.3.0`
- `node gen-context.js --query "python extractor"` → `src/extractors/python.js` in top-3
- `node gen-context.js --query "fix secret scanning" --json` → valid JSON
- MCP `tools/list` → 8 tools including `query_context`

---

## [2.2.0] — 2026-04-06

### Added
- **Diagnostics & analyze command** — `src/eval/analyzer.js`: per-file breakdown of signature count, token cost, extractor used, and test coverage status.
- **`--analyze` CLI flag** — prints a per-file table (File | Extractor | Sigs | Tokens | Covered) across all srcDirs; respects `exclude` config.
- **`--analyze --json` flag** — outputs the same breakdown as structured JSON (`{ files, totalSigs, totalTokens, slowFiles, fileCount }`).
- **`--analyze --slow` flag** — re-times each extractor and flags any file whose extraction takes >50ms in the table.
- **`--diagnose-extractors` CLI flag** — runs all 21 language extractors against `test/fixtures/` and compares output to `test/expected/`; exits non-zero if any extractor diverges, shows first diff line per failure.
- **`test/integration/analyze.test.js`** — 14 integration tests covering `analyzeFiles`, `formatAnalysisTable`, `formatAnalysisJSON`, and all four CLI flags.

### Validation gate
- 21/21 extractor tests passed
- All integration suites passed (19 suites, 19 passed, 0 failed — includes 14 new analyze tests)
- `node gen-context.js --version` → `2.2.0`
- `node gen-context.js --analyze` runs without error on SigMap repo
- `node gen-context.js --analyze --json` → valid JSON with required keys
- `node gen-context.js --diagnose-extractors` → exits 0 on SigMap repo

---

## [2.1.0] — 2026-04-05

### Added
- **Benchmark & evaluation system** — `src/eval/runner.js` and `src/eval/scorer.js`: zero-dependency retrieval quality measurement pipeline. Computes hit@5, MRR, and precision@5 against a JSONL task file.
- **`benchmarks/` directory structure** — `benchmarks/tasks/retrieval.jsonl` (20 tasks against SigMap's own codebase), `benchmarks/results/` (gitignored run output), `benchmarks/reports/` (human-readable summaries).
- **`--benchmark` CLI flag** — runs retrieval through all tasks in `benchmarks/tasks/retrieval.jsonl`, prints a markdown table (Task | Query | hit@5 | RR | Tokens) plus aggregate metrics; `--benchmark --json` for machine-readable output.
- **`--eval` CLI flag** — alias for `--benchmark`.
- **`src/eval/scorer.js`** — pure metric functions: `hitAtK(ranked, expected, k)`, `reciprocalRank(ranked, expected)`, `precisionAtK(ranked, expected, k)`, `aggregate(results)`. Never throws.
- **`src/eval/runner.js`** — task loader (`loadTasks`), sig-index builder (`buildSigIndex`), keyword ranker (`rank`, `tokenize`), and main `run(tasksFile, cwd)` entry point. Reads generated context file from disk; no in-memory state.
- **`test/integration/benchmark.test.js`** — 10 integration tests covering scorer unit tests, tokenizer, task loading, empty-file edge case, metrics shape, and `--benchmark --json` CLI output.

### Validation gate
- 21/21 extractor tests passed
- All integration suites passed (includes 10 new benchmark tests)
- `node gen-context.js --version` → `2.1.0`
- `node gen-context.js --benchmark` runs without error on SigMap repo
- `node gen-context.js --benchmark --json` → valid JSON with `metrics.hitAt5`, `metrics.mrr`, `tasks` array
- `node gen-context.js --eval --json` → same output as `--benchmark --json`

---

## [2.0.0] — 2026-04-04

### Added
- **v2 output enrichment pipeline** — compact `deps`, `todos`, `changes` sections auto-generated in context output.
- **Structural diff mode** — `--diff <base-ref>` writes a signature-level diff section comparing current signatures against a base branch.
- **Test coverage markers** — opt-in per-function `✓`/`✗` hints by scanning test directories (`testCoverage: true`).
- **Impact radius hints** — opt-in reverse dependency annotations (`impactRadius: true`).
- **New helper extractors**:
  - `src/extractors/deps.js` — Python and TS/JS dependency extraction + reverse dep map.
  - `src/extractors/todos.js` — TODO/FIXME/HACK/XXX harvesting (max 20 entries).
  - `src/extractors/coverage.js` — lightweight function/test correlation.
  - `src/extractors/prdiff.js` — signature-level base-ref diffs.
- **New config keys**: `enrichSignatures`, `depMap`, `schemaFields`, `todos`, `changes`, `changesCommits`, `testCoverage`, `testDirs`, `impactRadius`.
- `test/integration/v2plus.test.js` — 3 integration tests for todos, coverage markers, and structural diff.
- `test/integration/all.js` — unified integration runner and `test:integration:all` npm script.

### Changed
- **Enriched multi-language extractors** — return-type hints (`→ Type`) and richer signatures across C++, C#, Dart, Go, Java, JavaScript, Kotlin, PHP, Python, Ruby, Rust, Scala, Svelte, Swift, TypeScript, and Vue.
- **Python extractor** — dataclass/BaseModel field collapse, top-level docstring hints, fixed field bleed across class boundaries.
- **TypeScript extractor** — interface property types, class method return hints, compact hook return shapes for `export function useX()`, union type truncation extended to 35 chars.
- Removed stale development files: `TIMELINE.md`, `scripts/bundle.js`, `scripts/make-icon.py`, `scripts/inject-search.py`, `scripts/backfill-npm.sh`, `examples/slack-context-bot.js`, `examples/copilot-prompts.code-snippets`.

### Fixed
- Python `tryExtractBaseModelFields` no longer bleeds fields into subsequent classes.
- TypeScript interface member type previews preserve longer union strings (20 → 35 chars).
- TypeScript function-style hooks (`export function useX`) now include compact return object shapes.

### Validation gate
- 21/21 extractor tests passed
- 17/17 integration suites passed (262 individual tests)
- `node gen-context.js --report` → ~93.5% reduction


## [1.5.0] — 2026-04-04

### Added
- **VS Code extension** (`vscode-extension/`) — zero-dependency extension for VS Code / VS Code-compatible editors:
  - **Status bar item** — shows health grade (A/B/C/D) and time since last regeneration; refreshes every 60 s and immediately on file-system change to `copilot-instructions.md`.
  - **`SigMap: Regenerate Context`** command — runs `node gen-context.js` in an integrated terminal from the workspace root.
  - **`SigMap: Open Context File`** command — opens `.github/copilot-instructions.md` in the editor.
  - **Stale context notification** — warns when `copilot-instructions.md` is > 24 h old; offers one-click regeneration or "Don't show again" suppression per workspace.
  - **`contextforge.scriptPath` setting** — override the path to `gen-context.js` when it is not at the project root.
  - `onStartupFinished` activation — loads within 3 s of VS Code opening, does not block startup.
- **Docs site search** — lightweight client-side keyword search added to all 6 HTML docs pages (`index.html`, `quick-start.html`, `strategies.html`, `languages.html`, `roadmap.html`, `repomix.html`):
  - Press `/` anywhere to open the search overlay; `Escape` or click outside to close.
  - Searches all headings, paragraphs, and list items in the current page.
  - Up to 12 results shown with snippet preview; matching text highlighted in amber.
  - Click a result to scroll to the exact section with a 2-second amber outline highlight.
  - Zero external dependencies — ~60 lines of inline JS per page. Theme-aware (dark/light).
- **`.npmignore`** — excludes `test/`, `docs/`, `scripts/`, `examples/`, `.claude/`, `vscode-extension/`, `.github/workflows/` and planning docs from npm publish. Published package contains only the runtime files listed in `package.json#files`.
- **`test/integration/v1.5.test.js`** — 58 integration tests covering all v1.5 features:
  - npm package integrity (name, bin, engines, zero deps, .npmignore exclusions)
  - shebang line presence and correctness
  - extension manifest structure (commands, configuration, activation)
  - extension.js API coverage (status bar, notification, commands, scriptPath)
  - search injection verified in all 6 docs pages (overlay, input, keyboard handlers, highlights)

### Notes
- The VS Code extension requires the `vscode` peer dependency at runtime (provided by the editor). It has no npm runtime dependencies of its own.

### Validation gate
- `node gen-context.js --version` → `1.5.0` ✔  *(note: version bumped separately if desired)*
- `node test/integration/v1.5.test.js` → 58/58 pass ✔
- `node test/run.js` → 21/21 extractor tests pass ✔
- `npm pack --dry-run` → no `test/`, `docs/`, or `vscode-extension/` in artifact ✔
- All 6 docs pages: press `/` → search overlay opens; type "python" → result appears ✔

---

## [1.4.0] — 2026-04-04

### Added
- **`explain_file` MCP tool** — deep-dive tool for a single file. Given a relative path, returns three sections: `## Signatures` (from the indexed context file), `## Imports` (resolved relative dependencies from the live source file), and `## Callers` (reverse import lookup across all indexed files). Gracefully returns partial output if the file is not on disk.
- **`list_modules` MCP tool** — returns a markdown table listing all top-level module directories found in the context file, sorted by token count descending, with columns: `Module | Files | Tokens`. Helps agents pick the right `module` arg for `read_context`.
- **Strategy-aware health scorer** — `src/health/scorer.js` and `--health` display now read `gen-context.config.json` and adjust the low-reduction penalty threshold by strategy:
  - `full` (default): 60% reduction threshold — unchanged behaviour.
  - `hot-cold` / `per-module`: reduction penalty disabled — intentionally small hot outputs are not penalised.
  - `hot-cold` only: adds a `context-cold.md` freshness check (`strategyFreshnessDays`). If the cold context file is >1 day stale, up to 10 pts are deducted.
- **New `--health` output fields** — `strategy:` line always visible; `cold freshness:` line shown for `hot-cold` strategy.
- **`test/integration/mcp-v14.test.js`** — 13 integration tests covering `explain_file` and `list_modules`:
  - 7-tool count verification
  - Signature extraction from index
  - Imports and Callers sections (file on disk)
  - Graceful error for unknown path, missing arg, no context file
  - Token count and table structure in `list_modules`
  - Multi-call session combining both new tools
- **`test/integration/observability.test.js`** — 12 new unit tests for strategy-aware scorer:
  - `strategy` field in all return objects
  - No reduction penalty for `hot-cold` and `per-module`
  - Reduction penalty still applied for `full`
  - `strategyFreshnessDays` null/populated correctly
  - Grade A for a fresh, untracked project

### Fixed
- Health scorer: projects with **zero tracking history** (brand-new or never run with `--track`) are no longer penalised for "0% reduction". `tokenReductionPct` is only set when `totalRuns > 0`.

### Changed
- MCP server now exposes **7 tools** (was 5 before v1.3, 5 in v1.3). `tools/list` assertion updated in `mcp-server.test.js`.
- `gen-context.js` VERSION bumped to `1.4.0`
- MCP server `SERVER_INFO.version` bumped to `1.4.0`
- `package.json` version bumped to `1.4.0`

### Validation gate
- `node gen-context.js --version` → `1.4.0` ✔
- `echo '{"jsonrpc":"2.0","method":"tools/list","id":1}' | node gen-context.js --mcp` → 7 tools ✔
- `node test/integration/mcp-v14.test.js` → 13/13 pass ✔
- `node test/integration/observability.test.js` → 35/35 pass ✔
- `node test/integration/mcp-server.test.js` → 16/16 pass ✔
- `node test/run.js` → 21/21 extractor tests pass ✔

---



### Added
- **`--diff` CLI flag** — generates context only for files changed in the current git working tree (`git diff HEAD --name-only`). Useful in CI and pre-review workflows where you only want signatures for files you've touched.
- **`--diff --staged` variant** — restricts context to files in the git staging area only (`git diff --cached --name-only`). Ideal as a pre-commit check.
- **Smart fallback** — both `--diff` modes automatically fall back to a full `runGenerate` when: outside a git repo, no changed files, or all changed files are outside tracked `srcDirs`. No silent failures.
- **`--diff --report`** — when both flags are used together, prints a side-by-side comparison of diff-mode vs full-mode token counts and savings.
- **`watchDebounce` config key** — new key in `gen-context.config.json` (default: `300`) controls the debounce delay (ms) between file-system events and regeneration in watch mode. Configurable per project.
- **`test/integration/diff.test.js`** — 6 integration tests covering all diff-mode scenarios:
  - Diff-only output excludes unchanged files
  - `--staged` excludes unstaged modifications
  - Empty diff fallback to full generate
  - Non-git-repo fallback
  - Changed files outside srcDirs fallback
  - Multiple changed files all appear in output

### Changed
- Watch mode debounce reduced from **500 ms → 300 ms** (default). Now reads `config.watchDebounce || 300` — fully configurable.
- `gen-context.js` VERSION bumped to `1.3.0`
- MCP server version bumped to `1.3.0`
- `package.json` version bumped to `1.3.0`
- `src/config/defaults.js` — added `watchDebounce: 300` key

### Validation gate
- `node gen-context.js --version` → `1.3.0` ✔
- `node gen-context.js --diff` on a repo with changes → output contains only changed-file sigs ✔
- `node gen-context.js --diff --staged` → output contains only staged-file sigs ✔
- `node test/integration/diff.test.js` → 6/6 pass ✔
- `node test/run.js` → 21/21 extractor tests pass ✔

---

## [1.2.0] — 2026-04-02

### Added
- **`--init` now scaffolds `.contextignore`** alongside `gen-context.config.json`. Running `node gen-context.js --init` on a fresh project creates both files. `.contextignore` is pre-populated with sensible defaults (`node_modules/`, `dist/`, `build/`, `*.generated.*`, etc.). Safe to re-run — existing files are never overwritten.
- **`test/integration/strategy.test.js`** — 9 integration tests covering `per-module` and `hot-cold` strategies:
  - `per-module`: asserts one `context-<module>.md` per `srcDir`, overview file references all modules, cross-module signature isolation
  - `hot-cold`: asserts `context-cold.md` is created, primary output contains only hot files, `hotCommits` config controls the boundary
  - Both strategies: fallback behaviour when `srcDir` is missing or repo has no git history
- **`sigmap` npm binary alias** — `package.json` `bin` now exposes both `gen-context` (existing) and `sigmap` (new alias), making `npx sigmap` work ahead of full npm publish in v1.5
- **`--diff` and `--diff --staged` listed in `--help`** — help text documents the upcoming flags so tooling auto-complete picks them up

### Changed
- `package.json` version bumped to `1.1.0` (syncs with already-shipped v1.1 strategy features)
- `gen-context.js` `VERSION` constant bumped to `1.1.0`
- `src/mcp/server.js` `SERVER_INFO.version` bumped to `1.1.0`
- `--init` no longer exits early when config already exists — it still skips writing config but continues to check / write `.contextignore`
- `keywords` in `package.json` expanded: added `token-reduction`, `code-signatures`

### Validation gate
- `node gen-context.js --version` → `1.1.0` ✔
- `cat package.json | grep version` → `"version": "1.1.0"` ✔
- `node gen-context.js --init` on a fresh dir → both `gen-context.config.json` and `.contextignore` created ✔
- `node test/integration/strategy.test.js` → all 9 tests pass ✔
- `node test/run.js` → 21/21 extractor tests pass ✔

---

## [1.1.0] — 2026-04-01

### Added
- **Context strategies** — new `"strategy"` config key with three options:
  - `"full"` (default) — existing behaviour, single output file, all signatures
  - `"per-module"` — one `.github/context-<module>.md` per top-level `srcDir` plus a
    thin always-injected overview table (~100–300 tokens); ~70% fewer injected tokens
    per question with zero context loss; no MCP required
  - `"hot-cold"` — recently committed files auto-injected as usual; all other files
    written to `.github/context-cold.md` for MCP on-demand retrieval; ~90% fewer
    always-injected tokens; best with Claude Code / Cursor MCP enabled
- **`"hotCommits"`** config key — controls how many recent git commits count as "hot"
  for the `hot-cold` strategy (default: 10)
- **`docs/CONTEXT_STRATEGIES.md`** — comprehensive strategy guide: decision tree,
  four worked-scenario comparisons (fix-a-bug, cross-module question, daily dev,
  onboarding), full configuration reference, migration guide, and feature-compatibility
  matrix
- README: new "Context strategies" section with inline examples linking to full guide
- `gen-context.config.json.example`: `strategy` and `hotCommits` keys with comments

### Changed
- `gen-context.js` version remains `1.0.0`; `runGenerate` now dispatches to
  `runPerModuleStrategy` or `runHotColdStrategy` based on `config.strategy`
- `getRecentlyCommittedFiles(cwd, count)` now accepts a count parameter so
  `hotCommits` is respected
- `--help` text updated with strategy descriptions

### Validation gate
- `strategy: per-module` on arbi-platform: `3 modules, overview ~117 tokens, total ~4,058 tokens`
- `strategy: hot-cold` on arbi-platform: `79 hot files ~3,700 tokens, 1 cold ~363 tokens`
- `strategy: full` unchanged: `80 files, ~3,980 tokens, 94.9% reduction`
- All 21 checks pass post-deployment

---

## [1.0.0] — 2026-04-01

### Added
- **Self-healing CI** — `examples/self-healing-github-action.yml`: weekly cron workflow that queries the GitHub Enterprise Copilot API for acceptance rate; automatically opens a PR with regenerated context when rate drops below threshold (default 30%) or context file is stale (> 7 days); falls back to staleness check when no API token is configured
- **`scripts/ci-update.sh`** — CI helper script: `--fail-over-budget` (exits 1 if output tokens exceed budget), `--track`, `--format cache`; designed for required CI pipeline steps
- **`--suggest-tool "<task>"`** — recommends a model tier (fast / balanced / powerful) from a free-text task description using keyword matching against `src/routing/hints.js` TIERS; `--json` variant returns machine-readable `{ tier, label, models, costHint }` for IDE integrations
- **`--health`** — composite 0-100 health score derived from: context staleness (days since last regeneration), average token reduction %, and over-budget run rate; letter grade A–D; `--json` variant for dashboards and CI
- **`src/health/scorer.js`** — zero-dependency health scoring module: `score(cwd)` reads usage log + context file mtime; never throws
- Integration test: `test/integration/system.test.js` — 15 tests covering suggest-tool (all three tiers, `--json` shape, missing-description guard) and health (`--json` field presence, score range, grade values, run counters)

### Changed
- `gen-context.js` version bumped to `1.0.0`; help text expanded with `--suggest-tool`, `--health`
- `package.json` version bumped to `1.0.0`
- `src/mcp/server.js` version bumped to `1.0.0`
- README updated: v1.0 features section, new CLI reference entries, updated project structure tree

### Validation gate
- 177/177 tests pass (21 extractor + 156 integration)
- `node gen-context.js --suggest-tool "security audit" ` → tier: powerful
- `node gen-context.js --health --json` → `{ score, grade, tokenReductionPct, daysSinceRegen, ... }`
- Self-healing CI workflow validates via `node gen-context.js --health --json` in check job

---

## [0.9.0] — 2026-04-01

### Added
- **Enhanced `--report --json`** — structured JSON report now includes `version`, `timestamp`, `overBudget`, and `budgetLimit` fields alongside existing token stats; exits with code `1` when output exceeds `maxTokens` so CI pipelines can fail automatically
- **`--track` CLI flag** — appends one NDJSON record per run to `.context/usage.ndjson`; also enabled by `"tracking": true` in config
- **`src/tracking/logger.js`** — zero-dependency append-only log module; exports `logRun(entry, cwd)`, `readLog(cwd)`, and `summarize(entries)`; uses NDJSON (one JSON object per line) compatible with standard Unix tools
- **`--report --history`** — prints aggregate summary from `.context/usage.ndjson` (total runs, avg reduction %, avg tokens, over-budget count, first/last run timestamps); add `--json` for machine-readable output
- **`docs/ENTERPRISE_SETUP.md`** — comprehensive enterprise guide: GitHub Enterprise REST API acceptance rate tracking, CI token reporting with Prometheus/Grafana dashboard integration, self-hosted runner configuration, usage log analysis examples
- `tracking: false` default added to `src/config/defaults.js`
- Integration test: `test/integration/observability.test.js` — 23 tests covering `logRun`, `readLog`, `summarize`, CLI `--report --json`, `--track`, config-driven tracking, and `--report --history`

### Changed
- `gen-context.js` version bumped to `0.9.0`
- `package.json` version bumped to `0.9.0`
- `src/mcp/server.js` version bumped to `0.9.0`
- `--report` human output now includes `version` and `budget limit` lines
- README updated: `--track` / `--report --history` in CLI reference, new Observability section, updated project structure tree

### Validation gate
- 162/162 tests pass (21 extractor + 141 integration)
- `node gen-context.js --report --json` outputs JSON with `version`, `timestamp`, `overBudget`
- `node gen-context.js --track` writes `.context/usage.ndjson`
- `node gen-context.js --report --history` prints usage summary
- `node gen-context.js --report --history --json` outputs valid JSON

---

## [0.8.0] — 2026-03-31

### Added
- **`--format cache` CLI flag** — alongside the standard markdown output, writes `.github/copilot-instructions.cache.json`, a single Anthropic content block with `cache_control: { type: "ephemeral" }` ready for direct use in Anthropic API calls
- **`src/format/cache.js`** — zero-dependency formatter; exports `formatCache(content) → JSON string` (single content block) and `formatCachePayload(content, model) → JSON string` (full messages API payload with system array)
- **`format: 'default'` config key** — set `"format": "cache"` in `gen-context.config.json` to always write the cache JSON file on every run; default is `'default'` (markdown only)
- **`docs/REPOMIX_CACHE.md`** — full prompt cache strategy: two-layer design (Repomix as stable cached prefix + SigMap as dynamic segment), cost calculations (~60% reduction), API call examples, CI integration, cache warm-up strategy
- Integration test: `test/integration/cache.test.js` — 20 tests covering `formatCache()`, `formatCachePayload()`, CLI `--format cache` flag, config-driven mode, and absence of cache file when flag is not set

### Changed
- `gen-context.js` version bumped to `0.8.0`
- `package.json` version bumped to `0.8.0`
- README updated: `--format cache` entry in CLI reference, new Prompt Caching section, updated project structure tree

### Validation gate
- 139/139 tests pass (21 extractor + 118 integration)
- `node gen-context.js --format cache` writes `.github/copilot-instructions.cache.json`
- Cache JSON has `type: "text"` and `cache_control: { type: "ephemeral" }`
- `node gen-context.js` without `--format cache` does NOT write cache file

---

## [0.7.0] — 2026-03-31

### Added
- **Model routing hints** — classifies every indexed file into `fast`, `balanced`, or `powerful` tier based on path conventions and signature count, then appends a `## Model routing hints` section to the context output
- **`--routing` CLI flag** — `node gen-context.js --routing` appends routing hints in one pass; set `"routing": true` in config to always include them
- **`src/routing/classifier.js`** — zero-dependency heuristic classifier (path patterns, sig count, indented method count)
- **`src/routing/hints.js`** — tier definitions (`TIERS`) and `formatRoutingSection()` formatter
- **`get_routing` MCP tool** (5th tool) — returns routing hints for the current project on demand; reads context file, classifies files, returns formatted markdown
- **`docs/MODEL_ROUTING.md`** — full routing guide: tier criteria, task-to-tier decision flow, VS Code / Claude Code / CI integration, cost calculation reference
- Integration test: `test/integration/routing.test.js` — 25 tests covering classifier unit tests, classifyAll grouping, formatRoutingSection, CLI flag, config flag, and MCP tool
- `routing: false` default added to `src/config/defaults.js`
- `src/mcp/server.js` version bumped to `0.7.0`

### Changed
- `tools/list` now returns 5 tools (previously 4) — adds `get_routing`

### Validation gate
- 119/119 tests pass (21 extractor + 98 integration)
- `node gen-context.js --routing` produces `## Model routing hints` in output
- `tools/list` returns 5 tools including `get_routing`
- `get_routing` MCP call returns tier classification for current project

---

## [0.6.0] — 2026-03-31

### Added
- **`create_checkpoint` MCP tool** — returns a markdown session snapshot: active branch, last 5 commits, context token count, modules indexed, and route table summary (when `PROJECT_MAP.md` is present)
- **`examples/copilot-prompts.code-snippets`** — 20 VS Code code snippets with `cf-` prefix covering the full session lifecycle (`cf-start`, `cf-checkpoint`, `cf-end`, `cf-pr`, `cf-debug`, `cf-test`, `cf-search`, `cf-map-*`, and more)
- **`examples/slack-context-bot.js`** — zero-dependency Node.js script that posts daily context-freshness reminders to a Slack channel via an Incoming Webhook URL; includes branch, recent commit, token count, and a session checklist
- **`docs/SESSION_DISCIPLINE.md`** — complete session discipline guide: session lifecycle, 30-minute checkpoint cadence, token hygiene table, multi-session workflow, git hook integration, MCP tool reference, and VS Code snippet install instructions
- `src/mcp/server.js` version bumped to `0.6.0`
- Integration tests: 5 new tests for `create_checkpoint` in `test/integration/mcp-server.test.js`

### Changed
- `tools/list` now returns 4 tools (previously 3) — `read_context`, `search_signatures`, `get_map`, `create_checkpoint`

### Validation gate
- 94/94 tests pass (21 extractor + 73 integration)
- `create_checkpoint` MCP tool returns JSON with `# SigMap Checkpoint` header
- `create_checkpoint` with `note` param includes note in output
- `tools/list` returns 4 tools including `create_checkpoint`
- VS Code snippets file has JSON-valid syntax; `cf-` prefix on all 20 snippets

---

## [0.5.0] — 2026-03-31

### Added
- `--monorepo` CLI flag — auto-detects packages under `packages/`, `apps/`, `services/`, `libs/` and writes one `CLAUDE.md` per package
- Manifest detection covers `package.json`, `Cargo.toml`, `go.mod`, `pyproject.toml`, `pom.xml`, `build.gradle`
- `config.monorepo: true` triggers monorepo mode without the CLI flag
- **Git-diff priority output ordering** — recently committed files now appear first in the generated output (not just protected from token-budget drops)
- `examples/github-action.yml` — ready-to-use 4-job CI workflow: SigMap, gen-project-map, Repomix, test suite (Node 18/20/22 matrix)
- `docs/CI_GUIDE.md` — full CI setup guide, monorepo config, `.contextignore` patterns, token report in CI
- Integration test: `test/integration/monorepo.test.js` — 8 tests (packages/, apps/, services/, multi-manifest, 5-package smoke)
- Integration test: `test/integration/contextignore.test.js` — 7 tests (patterns, wildcards, comments, union of both ignore files)

### Validation gate
- 89/89 tests pass (21 extractor + 68 integration)
- `node gen-context.js --monorepo` writes `CLAUDE.md` per detected package
- `node gen-context.js --report` confirms git-diff files appear first in output

---

## [0.4.0] — 2026-03-31

### Added
- `gen-project-map.js` — standalone zero-dependency CLI; generates `PROJECT_MAP.md`
- `src/map/import-graph.js` — static import/require analysis for JS, TS, Python; DFS cycle detection with `⚠` warnings
- `src/map/class-hierarchy.js` — extracts `extends`/`implements` relationships across TypeScript, JavaScript, Python, Java, Kotlin, C#
- `src/map/route-table.js` — HTTP route extraction for Express, Fastify, NestJS, Flask, FastAPI, Go (Gin/stdlib), Spring
- Output: `PROJECT_MAP.md` with `### Import graph`, `### Class hierarchy`, `### Route table` sections (MCP-compatible headers)
- `gen-project-map.js --version` and `--help` flags
- Integration test: `test/integration/project-map.test.js` — 12 tests covering all frameworks, circular detection, MCP section extraction
- `package.json` updated to `v0.4.0`; `gen-project-map` added to `bin`

### Validation gate
- 74/74 tests pass (21 extractor + 53 integration)
- `node gen-project-map.js` writes `PROJECT_MAP.md` with all three sections
- MCP `get_map` tool correctly extracts each section by `### ` header

---

## [0.3.0] — 2026-03-31

### Added
- `src/mcp/server.js` — stdio JSON-RPC 2.0 MCP server (zero npm dependencies); handles `initialize`, `tools/list`, `tools/call`
- `src/mcp/tools.js` — 3 tool definitions: `read_context`, `search_signatures`, `get_map`
- `src/mcp/handlers.js` — tool implementations; reads context files from disk on every call (no in-memory state)
- `--mcp` CLI flag — starts MCP server on stdio
- MCP auto-registration in `.claude/settings.json` and `.cursor/mcp.json` via `--setup`
- `examples/claude-code-settings.json` — pre-configured entry for both SigMap and Repomix MCP servers
- `docs/MCP_SETUP.md` — full MCP setup guide with both Claude Code and Cursor examples
- Integration test: `test/integration/mcp-server.test.js` — 11 tests

### Tools
| Tool | Input | Output |
|------|-------|--------|
| `read_context` | `{ module?: string }` | All signatures or module-scoped subset |
| `search_signatures` | `{ query: string }` | Matching signatures with file paths |
| `get_map` | `{ type: "imports" \| "classes" \| "routes" }` | Section from `PROJECT_MAP.md` |

### Validation gate
- 62/62 tests pass (21 extractor + 41 integration)
- `echo '{"jsonrpc":"2.0","method":"tools/list","id":1}' | node gen-context.js --mcp` returns 3 tools

---

## [0.2.0] — 2026-03-31

### Added
- `src/security/patterns.js` — 10 secret detection patterns (AWS, GCP, GitHub, JWT, DB URLs, SSH, Stripe, Twilio, generic key=value)
- `src/security/scanner.js` — `scan(sigs, filePath) → { safe, redacted }`; never throws; redacts per-file only
- `src/config/loader.js` — reads and deep-merges `gen-context.config.json` with defaults; warns on unknown keys
- `src/config/defaults.js` — all config keys documented with defaults
- Token budget drop order: generated → test → config → least-recently-changed
- Multi-agent output targets: `copilot`, `claude`, `cursor`, `windsurf`
- `CLAUDE.md` append strategy — appends below `## Auto-generated signatures` marker; never overwrites human content above
- `docs/REPOMIX_INTEGRATION.md` — companion tool integration guide
- Integration tests: `secret-scan.test.js` (12), `config-loader.test.js` (6), `token-budget.test.js` (5), `multi-output.test.js` (7)

### Validation gate
- 51/51 tests pass (21 extractor + 30 integration)
- Secret in fixture → `[REDACTED — AWS Access Key detected]` in output
- Output ≤ 6000 tokens on any project over 200 files

---

## [0.1.0] — 2026-03-31

### Added
- `gen-context.js` — single-file zero-dependency CLI entry point
- 21 language extractors: TypeScript, JavaScript, Python, Java, Kotlin, Go, Rust, C#, C/C++, Ruby, PHP, Swift, Dart, Scala, Vue, Svelte, HTML, CSS/SCSS, YAML, Shell, Dockerfile
- CLI flags: `--generate`, `--watch`, `--setup`, `--report`, `--report --json`, `--init`, `--help`, `--version`
- `.contextignore` support (gitignore syntax), also reads `.repomixignore`
- `fs.watch` auto-update with 500ms debounce
- `post-commit` git hook installer via `--setup`
- Token budget enforcement with priority drop order
- `test/run.js` zero-dependency test runner
- 21 fixture files and expected outputs
- `gen-context.config.json.example` and `.contextignore.example`

### Validation gate
- 21/21 extractor tests pass
- Runs on a Node 18 machine with zero npm install
- Output written to `.github/copilot-instructions.md`
