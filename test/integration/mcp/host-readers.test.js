'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const assert = require('assert');
const { test } = require('node:test');
const { installClient, verifyClient } = require('../../../src/mcp/install');

const HOSTS = [
  { client: 'claude', command: 'claude' },
  { client: 'codex', command: 'codex' },
  { client: 'opencode', command: 'opencode' },
];
const requireHosts = process.env.SIGMAP_REQUIRE_HOST_CLIS === '1';

function available(command) {
  const probe = process.platform === 'win32' ? 'where.exe' : 'which';
  const result = spawnSync(probe, [command], {
    encoding: 'utf8',
    timeout: 15000,
    windowsHide: true,
  });
  return result.status === 0;
}

for (const host of HOSTS) {
  test(`${host.client}: ${host.command} mcp list reads the generated config`, (t) => {
    if (!available(host.command)) {
      const message = `${host.command} CLI is not installed`;
      if (requireHosts) assert.fail(message);
      t.skip(message);
      return;
    }

    const cwd = fs.mkdtempSync(path.join(os.tmpdir(), `sigmap-${host.client}-reader-`));
    const home = fs.mkdtempSync(path.join(os.tmpdir(), `sigmap-${host.client}-home-`));
    try {
      const env = { ...process.env, HOME: home, USERPROFILE: home };
      if (host.client === 'codex') env.CODEX_HOME = path.join(home, '.codex');
      installClient(host.client, { cwd, home, env });
      const result = verifyClient(host.client, { cwd, env });
      assert.strictEqual(result.status, 'verified', result.reason || `${host.command} did not list SigMap`);
    } finally {
      try { fs.rmSync(cwd, { recursive: true, force: true }); } catch (_) {}
      try { fs.rmSync(home, { recursive: true, force: true }); } catch (_) {}
    }
  });
}
