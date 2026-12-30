'use strict';

/**
 * Failures SigMap carries on past are visible on request (#1113, #1151).
 *
 * - No `catch` in src/config, src/verify, src/retrieval or src/mcp is empty or holds only a comment:
 *   each one handles the failure or hands it to `swallow` (src/util/swallow.js).
 * - Without SIGMAP_DEBUG nothing is printed, so output is unchanged.
 * - With SIGMAP_DEBUG=1 a forced failure names the module and function it happened in, on stderr only.
 * - MCP stdout carries valid JSON-RPC protocol messages only even with SIGMAP_DEBUG=1.
 *
 * Run: node test/integration/swallow.test.js
 */

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '../..');
const CHECKED = ['src/config', 'src/verify', 'src/retrieval', 'src/mcp'];

let pass = 0, fail = 0;
function test(name, fn) {
  try { fn(); console.log(`  PASS  ${name}`); pass++; }
  catch (e) { console.log(`  FAIL  ${name}\n        ${e.message}`); fail++; }
}

const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  const p = path.join(dir, e.name);
  return e.isDirectory() ? walk(p) : e.name.endsWith('.js') ? [p] : [];
});

// A catch whose body is nothing, or comments and nothing else.
const SILENT_CATCH = /catch\s*(\(\s*[\w$]*\s*\))?\s*\{(?:\s*(?:\/\*[\s\S]*?\*\/|\/\/[^\n]*))*\s*\}/g;

function silentCatches(src) {
  const out = [];
  for (const m of src.matchAll(SILENT_CATCH)) out.push(src.slice(0, m.index).split('\n').length);
  return out;
}

test('the pattern finds an empty catch, a comment-only catch and an optional-binding one, and nothing else', () => {
  const sample = [
    'try { a(); } catch (_) {}',
    'try { a(); } catch (e) { /* reason */ }',
    'try { a(); } catch { // reason\n}',
    'try { a(); } catch (e) { swallow(e, "x"); }',
    'try { a(); } catch (e) { /* reason */ swallow(e, "x"); }',
  ].join('\n');
  assert.deepStrictEqual(silentCatches(sample), [1, 2, 3]);
});

test('no catch in src/config, src/verify, src/retrieval or src/mcp is empty or comment-only', () => {
  const found = [];
  for (const dir of CHECKED) {
    for (const file of walk(path.join(ROOT, dir))) {
      for (const line of silentCatches(fs.readFileSync(file, 'utf8'))) found.push(`${path.relative(ROOT, file)}:${line}`);
    }
  }
  assert.deepStrictEqual(found, [], `silent catch blocks: ${found.join(', ')}`);
});

test('every swallow call names its module and function, in the file it sits in', () => {
  const wrong = [];
  for (const dir of CHECKED) {
    for (const file of walk(path.join(ROOT, dir))) {
      const mod = path.relative(path.join(ROOT, 'src'), file).replace(/\\/g, '/').replace(/\.js$/, '');
      for (const m of fs.readFileSync(file, 'utf8').matchAll(/swallow\(\s*[\w$]+\s*,\s*'([^']*)'\s*\)/g)) {
        if (!m[1].startsWith(`${mod} `) || m[1].length <= mod.length + 1) wrong.push(`${path.relative(ROOT, file)}: '${m[1]}'`);
      }
    }
  }
  assert.deepStrictEqual(wrong, []);
});

// A forced failure: a corrupt full index, which readFullIndexMeta fails to parse and falls back from (an empty index).
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sigmap-swallow-'));
fs.mkdirSync(path.join(dir, '.context'), { recursive: true });
fs.writeFileSync(path.join(dir, '.context', 'sig-index.json'), '{ this is not json');
const script = `const r = require(${JSON.stringify(path.join(ROOT, 'src/retrieval/sig-index-store.js'))}).readFullIndexMeta(${JSON.stringify(dir)}); process.stdout.write(String(r.index.size));`;
const run = (debug) => {
  const env = { ...process.env };
  delete env.SIGMAP_DEBUG;
  if (debug) env.SIGMAP_DEBUG = '1';
  return spawnSync(process.execPath, ['-e', script], { encoding: 'utf8', env });
};

test('without SIGMAP_DEBUG a forced failure prints nothing and the fallback stands', () => {
  const r = run(false);
  assert.strictEqual(r.status, 0, r.stderr);
  assert.strictEqual(r.stdout, '0', 'the empty index is the fallback');
  assert.strictEqual(r.stderr, '');
});

test('with SIGMAP_DEBUG=1 the same failure names where it happened, on stderr only', () => {
  const r = run(true);
  assert.strictEqual(r.status, 0, r.stderr);
  assert.strictEqual(r.stdout, '0', 'stdout is unchanged: it can carry protocol or JSON');
  assert.match(r.stderr, /^\[sigmap debug\] retrieval\/sig-index-store readFullIndexMeta: .+\n$/);
});

test('the bundled CLI carries the helper', () => {
  const bundle = fs.readFileSync(path.join(ROOT, 'gen-context.js'), 'utf8');
  assert.ok(bundle.includes("process.env.SIGMAP_DEBUG !== '1'"), 'gen-context.js does not bundle src/util/swallow.js');
});

test('all 21 src/mcp swallow sites emit their module and function on stderr when SIGMAP_DEBUG=1', () => {
  const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'sigmap-swallow-mcp-'));
  try {
    fs.mkdirSync(path.join(fixture, 'src'), { recursive: true });
    fs.mkdirSync(path.join(fixture, '.github'), { recursive: true });
    fs.mkdirSync(path.join(fixture, '.context'), { recursive: true });
    fs.writeFileSync(path.join(fixture, 'src', 'app.js'), 'function greet(x) { return x; }\nmodule.exports = { greet };\n');
    fs.writeFileSync(path.join(fixture, 'src', 'caller.js'), "const { greet } = require('./app');\ngreet(1);\n");
    fs.writeFileSync(path.join(fixture, 'src', 'empty.js'), '// empty\n');
    fs.writeFileSync(path.join(fixture, '.github', 'copilot-instructions.md'), '### src/app.js\n```\nfunction greet(x)  :1-1\n```\n\n### src/caller.js\n```\nconst greet  :1-1\n```\n');
    fs.writeFileSync(path.join(fixture, '.context', 'sig-index.json'), JSON.stringify({
      schema: 1,
      files: {
        'src/app.js': ['function greet(x)  :1-1'],
        'src/caller.js': ['const greet  :1-1'],
      },
      bare: [],
    }));

    const probeScript = `
      const Module = require('module');
      const fs = require('fs');
      const path = require('path');
      const cwd = ${JSON.stringify(fixture)};
      const root = ${JSON.stringify(ROOT)};
      const origLoad = Module._load;
      const origReadFileSync = fs.readFileSync;
      const origCloseSync = fs.closeSync;

      let failMap = {};
      Module._load = function (req, parent, isMain) {
        if (failMap[req]) throw new Error('forced ' + req);
        return origLoad.apply(this, arguments);
      };

      const hSession = require(path.join(root, 'src/mcp/handlers-session.js'));
      const hTools = require(path.join(root, 'src/mcp/handlers-tools.js'));
      const h = require(path.join(root, 'src/mcp/handlers.js'));
      const gitMod = require(path.join(root, 'src/util/git.js'));
      const impactMod = require(path.join(root, 'src/graph/impact.js'));
      const graphBuilderMod = require(path.join(root, 'src/graph/builder.js'));
      const origGit = gitMod.git;
      const origChanged = gitMod.changedFiles;
      const origAnalyzeImpact = impactMod.analyzeImpact;
      const origBuildRankingGraph = graphBuilderMod.buildRankingGraph;

      function capture(name, fn) {
        let err = '';
        let out = '';
        const origErr = process.stderr.write;
        const origOut = process.stdout.write;
        process.stderr.write = (chunk) => { err += String(chunk); return true; };
        process.stdout.write = (chunk) => { out += String(chunk); return true; };
        try { fn(); }
        finally {
          process.stderr.write = origErr;
          process.stdout.write = origOut;
          failMap = {};
          fs.readFileSync = origReadFileSync;
          fs.closeSync = origCloseSync;
          gitMod.git = origGit;
          gitMod.changedFiles = origChanged;
          impactMod.analyzeImpact = origAnalyzeImpact;
          graphBuilderMod.buildRankingGraph = origBuildRankingGraph;
        }
        return { name, err, out };
      }

      const results = [
        // handlers-session.js (6)
        capture('handlers-session createCheckpoint git-log', () => {
          gitMod.git = (args) => {
            if (args[0] === 'log') throw new Error('forced git log');
            return 'main';
          };
          hSession.createCheckpoint({}, cwd);
        }),
        capture('handlers-session logSessionUsage config', () => {
          failMap = { '../config/loader': true };
          hSession.logSessionUsage({ id: 's1' }, cwd);
        }),
        capture('handlers-session notifySymbolAdded ranker', () => {
          failMap = { '../retrieval/ranker': true };
          hSession.notifySymbolAdded({ file: 'src/app.js', signature: 'function added()' }, cwd);
        }),
        capture('handlers-session notifyFileDeleted ranker', () => {
          failMap = { '../retrieval/ranker': true };
          hSession.notifyFileDeleted({ path: 'src/missing.js' }, cwd);
        }),
        capture('handlers-session getDiffContext impact', () => {
          gitMod.changedFiles = () => ['src/app.js'];
          impactMod.analyzeImpact = () => { throw new Error('forced impact'); };
          hSession.getDiffContext({}, cwd);
        }),
        capture('handlers-session getDiffContext read', () => {
          gitMod.changedFiles = () => ['src/missing-diff.js'];
          hSession.getDiffContext({}, cwd);
        }),
        // handlers-tools.js (7)
        capture('handlers-tools getLines scanner', () => {
          failMap = { '../security/scanner': true };
          hTools.getLines({ file: 'src/app.js', start: 1, end: 2 }, cwd);
        }),
        capture('handlers-tools readMemory session', () => {
          failMap = { '../session/memory': true };
          hTools.readMemory({}, cwd);
        }),
        capture('handlers-tools getBudget config', () => {
          failMap = { '../config/loader': true };
          hTools.getBudget({}, cwd);
        }),
        capture('handlers-tools getCalleeSignatures freshen', () => {
          failMap = { '../cache/freshen': true };
          hTools.getCalleeSignatures({ symbols: ['greet'] }, cwd);
        }),
        capture('handlers-tools verifySuggestion config', () => {
          failMap = { '../config/loader': true };
          hTools.verifySuggestion({ code: 'greet(1);' }, cwd);
        }),
        capture('handlers-tools squeezeOutput config', () => {
          failMap = { '../config/loader': true };
          hTools.squeezeOutput({ content: 'ok' }, cwd);
        }),
        capture('handlers-tools squeezeOutput ranker', () => {
          failMap = { '../retrieval/ranker': true };
          hTools.squeezeOutput({ content: 'ok' }, cwd);
        }),
        // handlers.js (8)
        capture('handlers _stalenessBanner config', () => {
          failMap = { '../config/loader': true };
          h.readContext({}, cwd);
        }),
        capture('handlers searchSignatures freshen', () => {
          failMap = { '../cache/freshen': true };
          h.searchSignatures({ query: 'greet' }, cwd);
        }),
        capture('handlers getRouting config', () => {
          failMap = { '../config/loader': true };
          h.getRouting({}, cwd);
        }),
        capture('handlers _generatedNote close', () => {
          const emptyAbs = path.resolve(cwd, 'src/empty.js');
          const origOpenSync = fs.openSync;
          let targetFd;
          fs.openSync = function (p) {
            const fd = origOpenSync.apply(this, arguments);
            if (path.resolve(String(p)) === emptyAbs) targetFd = fd;
            return fd;
          };
          fs.closeSync = function (fd) {
            if (fd === targetFd) {
              origCloseSync.apply(this, arguments);
              throw new Error('forced close');
            }
            return origCloseSync.apply(this, arguments);
          };
          try {
            h.explainFile({ path: 'src/empty.js' }, cwd);
          } finally {
            fs.openSync = origOpenSync;
          }
        }),
        capture('handlers explainFile meta', () => {
          failMap = { '../retrieval/sig-index-store': true };
          h.explainFile({ path: 'src/empty.js' }, cwd);
        }),
        capture('handlers explainFile caller-read', () => {
          const callerAbs = path.resolve(cwd, 'src/caller.js');
          fs.readFileSync = function (p) {
            if (path.resolve(String(p)) === callerAbs) throw new Error('forced caller read');
            return origReadFileSync.apply(this, arguments);
          };
          h.explainFile({ path: 'src/app.js' }, cwd);
        }),
        capture('handlers queryContext graph', () => {
          graphBuilderMod.buildRankingGraph = () => { throw new Error('forced ranking graph'); };
          h.queryContext({ query: 'greet' }, cwd);
        }),
        capture('handlers queryContext config', () => {
          failMap = { '../config/loader': true };
          h.queryContext({ query: 'greet' }, cwd);
        }),
      ];
      process.stdout.write(JSON.stringify(results));
    `;

    const env = { ...process.env, SIGMAP_DEBUG: '1' };
    const r = spawnSync(process.execPath, ['-e', probeScript], { encoding: 'utf8', env });
    assert.strictEqual(r.status, 0, r.stderr);
    const results = JSON.parse(r.stdout);
    const expected = [
      ['handlers-session createCheckpoint git-log', '[sigmap debug] mcp/handlers-session createCheckpoint:'],
      ['handlers-session logSessionUsage config', '[sigmap debug] mcp/handlers-session logSessionUsage:'],
      ['handlers-session notifySymbolAdded ranker', '[sigmap debug] mcp/handlers-session notifySymbolAdded:'],
      ['handlers-session notifyFileDeleted ranker', '[sigmap debug] mcp/handlers-session notifyFileDeleted:'],
      ['handlers-session getDiffContext impact', '[sigmap debug] mcp/handlers-session getDiffContext:'],
      ['handlers-session getDiffContext read', '[sigmap debug] mcp/handlers-session getDiffContext:'],
      ['handlers-tools getLines scanner', '[sigmap debug] mcp/handlers-tools getLines:'],
      ['handlers-tools readMemory session', '[sigmap debug] mcp/handlers-tools readMemory:'],
      ['handlers-tools getBudget config', '[sigmap debug] mcp/handlers-tools getBudget:'],
      ['handlers-tools getCalleeSignatures freshen', '[sigmap debug] mcp/handlers-tools getCalleeSignatures:'],
      ['handlers-tools verifySuggestion config', '[sigmap debug] mcp/handlers-tools verifySuggestion:'],
      ['handlers-tools squeezeOutput config', '[sigmap debug] mcp/handlers-tools squeezeOutput:'],
      ['handlers-tools squeezeOutput ranker', '[sigmap debug] mcp/handlers-tools squeezeOutput:'],
      ['handlers _stalenessBanner config', '[sigmap debug] mcp/handlers _stalenessBanner:'],
      ['handlers searchSignatures freshen', '[sigmap debug] mcp/handlers searchSignatures:'],
      ['handlers getRouting config', '[sigmap debug] mcp/handlers getRouting:'],
      ['handlers _generatedNote close', '[sigmap debug] mcp/handlers _generatedNote:'],
      ['handlers explainFile meta', '[sigmap debug] mcp/handlers explainFile:'],
      ['handlers explainFile caller-read', '[sigmap debug] mcp/handlers explainFile:'],
      ['handlers queryContext graph', '[sigmap debug] mcp/handlers queryContext:'],
      ['handlers queryContext config', '[sigmap debug] mcp/handlers queryContext:'],
    ];
    assert.strictEqual(results.length, expected.length);
    for (let i = 0; i < expected.length; i++) {
      assert.strictEqual(results[i].name, expected[i][0]);
      assert.strictEqual(results[i].out, '', `${expected[i][0]} must not write to stdout`);
      assert.ok(results[i].err.includes(expected[i][1]), `${expected[i][0]} missing "${expected[i][1]}" in stderr: ${results[i].err}`);
    }
  } finally {
    fs.rmSync(fixture, { recursive: true, force: true });
  }
});

test('MCP server stdout carries JSON-RPC only when SIGMAP_DEBUG=1 writes debug lines to stderr', () => {
  const mcpFixture = fs.mkdtempSync(path.join(os.tmpdir(), 'sigmap-swallow-mcp-srv-'));
  try {
    fs.mkdirSync(path.join(mcpFixture, 'src'), { recursive: true });
    fs.mkdirSync(path.join(mcpFixture, '.github'), { recursive: true });
    fs.writeFileSync(path.join(mcpFixture, 'src', 'app.js'), 'function greet(x) { return x; }\n');
    fs.writeFileSync(path.join(mcpFixture, '.github', 'copilot-instructions.md'), '### src/app.js\n```\nfunction greet(x)  :1-1\n```\n');
    // Non-git temp dir forces git log in create_checkpoint to fail and route through swallow().
    const input = [
      { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 't', version: '1' } } },
      { jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'create_checkpoint', arguments: {} } },
      { jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'read_context', arguments: {} } },
      { jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'verify_suggestion', arguments: { code: 'greet(1);' } } },
    ].map((m) => JSON.stringify(m)).join('\n') + '\n';

    const runMcp = (debug) => {
      const env = { ...process.env };
      delete env.SIGMAP_DEBUG;
      if (debug) env.SIGMAP_DEBUG = '1';
      return spawnSync(process.execPath, [path.join(ROOT, 'gen-context.js'), '--mcp'], {
        cwd: mcpFixture,
        env,
        input,
        encoding: 'utf8',
      });
    };

    const quiet = runMcp(false);
    const loud = runMcp(true);
    assert.strictEqual(quiet.status, 0, quiet.stderr);
    assert.strictEqual(loud.status, 0, loud.stderr);
    assert.strictEqual(quiet.stderr, '');
    const stripStamp = (s) => s.replace(/\*\*Created:\*\* \d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2} UTC/g, '**Created:** <ts>');
    assert.strictEqual(stripStamp(loud.stdout), stripStamp(quiet.stdout), 'SIGMAP_DEBUG=1 must not change MCP stdout');
    const lines = loud.stdout.trim().split('\n');
    assert.strictEqual(lines.length, 4);
    for (const line of lines) {
      const msg = JSON.parse(line);
      assert.strictEqual(msg.jsonrpc, '2.0');
    }
    assert.ok(!loud.stdout.includes('[sigmap debug]'));
    assert.match(loud.stderr, /\[sigmap debug\] mcp\/handlers-session createCheckpoint:/);
  } finally {
    fs.rmSync(mcpFixture, { recursive: true, force: true });
  }
});

fs.rmSync(dir, { recursive: true, force: true });
console.log(`\n  swallow: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
