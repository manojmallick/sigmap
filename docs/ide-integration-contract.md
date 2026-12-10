# IDE Integration Contract

This contract describes the CLI surface used by the VS Code and JetBrains SigMap Workbenches. Both plugins call the installed SigMap CLI with an argument array and consume JSON from stdout. They do not duplicate indexing, graph analysis, review, or verification logic.

The v5 Workbench requires SigMap CLI 8.90.0 or later for the complete feature set.

For local end-to-end checks in VS Code and IntelliJ IDEA, follow the [v5 IDE trial checklist](v5-ide-trial.md).

## Commands

| Workflow | Invocation | Data consumed |
|---|---|---|
| CLI detection | sigmap --version | Version text, such as SigMap v8.90.0 |
| Health | sigmap --health --json | Grade, score, token count, freshness, and coverage fields |
| Diagnostics | sigmap doctor --json | checks array with id, label, status, detail, and optional fix; summary fields ok, errors, and warnings |
| Ask | sigmap --query QUERY --json --top N | results array with rank, file, score, signatures, optional query-matched previewSignature, and token count |
| Changes: working tree | sigmap review-pr --worktree --json | Staged and unstaged tracked changes plus non-ignored untracked files |
| Changes: staged | sigmap review-pr --staged --json | Index changes only |
| Changes: branch | sigmap review-pr --base REF --json | Committed changes since the selected base ref |
| Architecture | sigmap wiki --json | name, total file count, modules with file/token counts and keyFiles |
| Explain | sigmap explain FILE --json | Machine-readable explanation for one file |
| Impact | sigmap --impact FILE --json | Changed file, direct/transitive impact, tests, and routes |
| Verify plan | sigmap verify-plan PATH --json | Machine-readable plan validation report; issues include source line and severity |
| Verify answer | sigmap verify PATH --json | Machine-readable answer grounding report; issues include source line/location and confidence |

Changes selects one explicit scope: working tree, staged files, or a branch compared with a base ref. Paths are passed as single process arguments and are resolved within the selected workspace before opening or verifying files.

## Output and failure handling

- Parse JSON from stdout. Do not scrape human-readable summaries.
- A non-zero exit code can include a valid report, especially for review and verification findings. Keep parsed JSON and display the exit code separately.
- If stdout is empty or invalid JSON, show stderr and the CLI exit status as an actionable error.
- Bound each process with a timeout and run it outside the IDE UI thread.
- Treat omitted fields and new fields as normal. Normalize only the fields rendered by the Workbench.
- The CLI ranks files; IDEs may order each result's signatures by query overlap for previews while preserving file rank and score.
- Ask queries use curated code-domain expansions, so natural terms such as `multiplication` can surface a `multiply` symbol while exact query matches keep their stronger weight. JSON includes `previewSignature` selected with those same expansions.
- For an empty Ask result, suggest code symbols or file-path terms and checking Health before suggesting context regeneration.
- Detect the CLI version and report when it is below the v5 feature minimum.
- Keep project edits explicit. Doctor findings may offer guidance, but diagnostics must not rewrite project config automatically.

## Compatibility

The CLI commands above are the shared feature interface. Plugins may add native IDE affordances, but they must use the same commands and normalize results to the same concepts: query result, doctor check, review finding, architecture module, and verification report.

Both IDEs surface verification issues against the selected plan or answer file. Use the explicit `line` field when present, otherwise parse a one-based `L<n>` location. Plan severity uses `error`, `warning`, or `info`; answer confidence maps `high` to error, `medium` to warning, and `low` to information. A clean or invalid report clears prior diagnostics for that file.

New machine-readable fields should be additive. Before removing or renaming a field consumed by an IDE, update this contract and both plugin adapters in the same release cycle.
