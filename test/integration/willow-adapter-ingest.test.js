'use strict';

/**
 * Willow adapter posts knowledge_ingest with full section content (#145 refresh).
 */

const assert = require('assert');
const { test } = require('node:test');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');
const willow = require(path.join(ROOT, 'packages/adapters/willow'));

const SAMPLE = `## src/app.py
\`\`\`
def hello(): pass
\`\`\`
`;

test('write() calls knowledge_ingest with content field', async () => {
  const calls = [];
  const original = global.fetch;
  global.fetch = async (url, opts) => {
    calls.push({ url, body: JSON.parse(opts.body) });
    return { ok: true, status: 200 };
  };
  try {
    await willow.write(SAMPLE, '/tmp/myproj', { mcpUrl: 'http://127.0.0.1:9999', maxRetries: 1 });
  } finally {
    global.fetch = original;
  }
  assert.strictEqual(calls.length, 1);
  assert.ok(calls[0].url.endsWith('/tools/call'));
  assert.strictEqual(calls[0].body.name, 'knowledge_ingest');
  const args = calls[0].body.arguments;
  assert.strictEqual(args.app_id, 'sigmap');
  assert.ok(args.content.includes('def hello'), 'content must include signatures');
  assert.strictEqual(args.domain, 'code');
  assert.ok(args.tags.includes('sigmap'));
});
