'use strict';

// Temporary open-cloud mode: no key needed to enter cloud play, but the key
// unlock endpoint and cookie logic stay intact for switching back later.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { listenSafe } = require('./safe-listen');

process.env.HOST = '127.0.0.1';
process.env.CLOUD_GAME_PORT = '39772'; // nothing listens here; this test never starts the internal engine
process.env.CLOUD_LOG_DIR = path.join(os.tmpdir(), 'shanghai-fuchen-open-test-logs');
process.env.CLOUD_KEY_FILE = path.join(os.tmpdir(), 'shanghai-fuchen-open-test-key.txt');
process.env.CLOUD_KEY_REQUIRED = '0';
fs.writeFileSync(process.env.CLOUD_KEY_FILE, 'TestKey-Only-9', 'utf8');
const app = require('../cloud-relay.js');

let base = '';

test.before(async () => {
  await listenSafe(app.server);
  base = `http://127.0.0.1:${app.server.address().port}`;
});

test.after(async () => {
  app.hosts.clear();
  if (app.server.closeAllConnections) app.server.closeAllConnections();
  await new Promise((resolve) => app.server.close(resolve));
});

async function post(pathname, body) {
  const res = await fetch(base + pathname, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body)
  });
  return { status: res.status, body: await res.json() };
}

test('临时免密钥模式：无需密钥即可进入云端开房，密钥校验接口仍保留', async () => {
  const health = await (await fetch(base + '/api/health')).json();
  assert.equal(health.ok, true);
  assert.equal(health.cloudKeyRequired, false);
  assert.equal(health.unlocked, true);
  assert.equal(health.mode, 'host');
  assert.equal(health.maxCloudRooms, 20);
  assert.equal(health.maxRelayRooms, 50);

  const status = await (await fetch(base + '/api/cloud/status')).json();
  assert.equal(status.unlocked, true);
  assert.equal(status.cloudKeyRequired, false);
  assert.equal(app.isCloudUnlocked({ headers: {}, socket: {} }), true);

  const wrong = await post('/api/cloud/unlock', { key: 'wrong-key' });
  assert.equal(wrong.status, 401);
  assert.equal(wrong.body.code, 'BAD_KEY');
  const right = await post('/api/cloud/unlock', { key: 'TestKey-Only-9' });
  assert.equal(right.status, 200);
});
