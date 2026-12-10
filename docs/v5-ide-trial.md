# SigMap v5 IDE trial checklist

Use this checklist to try the v5 Workbench locally in VS Code and IntelliJ IDEA before publishing either plugin. The IDE plugins use SigMap CLI 8.90.0 or later for the complete feature set.

## Build and connect the local CLI

1. Check out or build the SigMap CLI branch that contains the v5 integration contract. From the SigMap repository root, confirm `node gen-context.js --version` reports 8.90.0 or later.
2. Build the VS Code package with `npm ci`, `npm test -- --coverage`, and `npx --yes @vscode/vsce package --no-dependencies`. Install the resulting `.vsix` into a VS Code profile used for testing.
3. Build the IntelliJ plugin with `./gradlew test buildPlugin`. Install the ZIP from `build/distributions/` using **Settings → Plugins → Install Plugin from Disk** in a test IDE profile.
4. In VS Code, set `sigmap.scriptPath` to the absolute path of the local SigMap repository's `gen-context.js`. In IntelliJ, open **Settings → Tools → SigMap** and set **CLI path override** to that same file.

Keep the plugin installs in test profiles. These steps do not publish to either marketplace.

## Prepare a disposable project

Use any small project with a few source files, or create a scratch project with a `src/math.js` file containing:

```js
export function multiply(a, b) {
  return a * b;
}
```

Generate its SigMap context with the local CLI, then open the project in the IDE. Confirm the Workbench reports a compatible CLI and that the context is available.

## Workbench checks

Run the following checks in both IDEs:

- **Ask:** search for `where is multiplication implemented`. Confirm the ranked result points to `src/math.js` and previews `multiply`, not an unrelated signature. Open the result and confirm it navigates to the source file.
- **Changes:** modify a tracked file, stage one change, leave another unstaged, and add a non-ignored untracked file. Confirm **Working tree** sees all three states, **Staged only** sees only the staged change, and **Branch vs base** reviews committed changes against the chosen base ref.
- **Explore:** load the architecture view and open a listed key file.
- **Health:** inspect health and doctor checks. Try the context-file and regenerate actions, and confirm any copied MCP command is available to paste.
- **Verify:** select a Markdown plan and an AI answer. Confirm each report appears in the Workbench; where findings have source lines, confirm navigation or diagnostics point to those lines.
- **Editor actions:** try Ask about Selection, Explain Current File, Show File Impact, Verify Plan, and Verify AI Answer from the editor context menu or action search.
- **Multi-root (VS Code):** open two project folders in one workspace, choose each root in the Workbench, and confirm its operations use the selected root.

Also check empty results, a missing CLI path, and an older CLI version. The UI should show an actionable message and remain usable.

## Report a problem

Record the IDE and version, OS, CLI version, exact steps, expected and actual behavior, and relevant IDE logs. Avoid including private source code or secrets in screenshots and logs.
