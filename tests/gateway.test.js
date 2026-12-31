'use strict';

// Cloud gateway limits & key tests (no internal cloud game spawn needed).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const http = require('node:http');
const zlib = require('node:zlib');
const { listenSafe } = require('./safe-listen');

process.env.HOST = '127.0.0.1';
process.env.CLOUD_GAME_PORT = '39771'; // nothing listens here in this test
process.env.CLOUD_LOG_DIR = path.join(os.tmpdir(), 'shanghai-fuchen-gateway-test-logs');
process.env.CLOUD_KEY_FILE = path.join(os.tmpdir(), 'shanghai-fuchen-gateway-test-key.txt');
fs.writeFileSync(process.env.CLOUD_KEY_FILE, 'TestKey-Only-9', 'utf8');
const app = require('../cloud-relay.js');

let base = '';
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function code() {
  let out = 'T';
  for (let i = 0; i < 5; i += 1) out += ALPHABET[crypto.randomInt(0, ALPHABET.length)];
  return out;
}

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
  return { status: res.status, body: await res.json(), headers: res.headers };
}

function rawGet(pathname, headers) {
  return new Promise((resolve, reject) => {
    const req = http.get(base + pathname, { headers: headers || {} }, (res) => {
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }));
    });
    req.on('error', reject);
  });
}

test('云端中转房最多同时 50 间；结束一间后可以再上线一间', async () => {
  const first = { code: code(), key: crypto.randomBytes(24).toString('hex') };
  for (let i = 0; i < 50; i += 1) {
    const item = i === 0 ? first : { code: code(), key: crypto.randomBytes(24).toString('hex') };
    const res = await post('/tunnel/register', {
      code: item.code,
      key: item.key,
      info: { hostName: '上限测试' + i, phase: 'lobby', players: 1, maxPlayers: 6 }
    });
    assert.equal(res.status, 200, `第 ${i + 1} 间应注册成功: ${JSON.stringify(res.body)}`);
  }
  assert.equal(app.hosts.size, 50);
  const extra = { code: code(), key: crypto.randomBytes(24).toString('hex') };
  const full = await post('/tunnel/register', {
    code: extra.code,
    key: extra.key,
    info: { hostName: '第51间', phase: 'lobby', players: 1, maxPlayers: 6 }
  });
  assert.equal(full.status, 503);
  assert.equal(full.body.code, 'ROOMS_FULL');
  assert.match(full.body.error, /50/);
  const list = await (await fetch(base + '/api/rooms')).json();
  assert.equal(list.total, 50);

  // 第一间结束 → 释放名额；结束房不计入活跃上限且不在公开列表
  const ended = await post('/tunnel/update', {
    code: first.code,
    key: first.key,
    info: { hostName: '上限测试0', phase: 'ended', players: 1, maxPlayers: 6 }
  });
  assert.equal(ended.status, 200);
  const listedAfterEnd = await (await fetch(base + '/api/rooms')).json();
  assert.equal(listedAfterEnd.total, 49);
  const again = await post('/tunnel/register', {
    code: extra.code,
    key: extra.key,
    info: { hostName: '第51间', phase: 'lobby', players: 1, maxPlayers: 6 }
  });
  assert.equal(again.status, 200);
});

test('云端密钥：区分大小写，验证后下发 HttpOnly Cookie', async () => {
  const wrong = await post('/api/cloud/unlock', { key: 'testkey-only-9' });
  assert.equal(wrong.status, 401);
  assert.equal(wrong.body.code, 'BAD_KEY');
  const right = await post('/api/cloud/unlock', { key: 'TestKey-Only-9' });
  assert.equal(right.status, 200);
  const setCookie = right.headers.get('set-cookie') || '';
  assert.match(setCookie, /sfc_cloud=/);
  assert.match(setCookie, /HttpOnly/i);
  const cookie = setCookie.split(';')[0];
  const status = await (await fetch(base + '/api/cloud/status', { headers: { cookie } })).json();
  assert.equal(status.unlocked, true);
  const health = await (await fetch(base + '/api/health', { headers: { cookie } })).json();
  assert.equal(health.mode, 'host');
  assert.equal(health.unlocked, true);
  assert.equal(health.cloudKeyRequired, true);
  assert.equal(health.maxCloudRooms, 20);
  assert.equal(health.maxRelayRooms, 50);
  const denied = await post('/api/create', { name: '没有密钥' });
  assert.equal(denied.status, 403);
  assert.equal(denied.body.code, 'CLOUD_KEY_REQUIRED');
});

test('更换密钥后旧 Cookie 立即失效', async () => {
  const right = await post('/api/cloud/unlock', { key: 'TestKey-Only-9' });
  const cookie = (right.headers.get('set-cookie') || '').split(';')[0];
  fs.writeFileSync(process.env.CLOUD_KEY_FILE, 'NEWKEY-2026', 'utf8');
  const status = await (await fetch(base + '/api/cloud/status', { headers: { cookie } })).json();
  assert.equal(status.unlocked, false);
  const old = await post('/api/cloud/unlock', { key: 'TestKey-Only-9' });
  assert.equal(old.status, 401);
  const fresh = await post('/api/cloud/unlock', { key: 'NEWKEY-2026' });
  assert.equal(fresh.status, 200);
  fs.writeFileSync(process.env.CLOUD_KEY_FILE, 'TestKey-Only-9', 'utf8');
});

test('云端入口静态资源 gzip/brotli 压缩与 ETag 304，keep-alive 已延长', async () => {
  const identity = await rawGet('/app.js', { 'accept-encoding': 'identity' });
  assert.equal(identity.status, 200);
  assert.equal(identity.headers['content-encoding'], undefined);
  assert.equal(identity.headers['cache-control'], 'no-cache');
  assert.ok(identity.headers.etag);

  const gz = await rawGet('/app.js', { 'accept-encoding': 'gzip' });
  assert.equal(gz.status, 200);
  assert.equal(gz.headers['content-encoding'], 'gzip');
  assert.equal(zlib.gunzipSync(gz.body).toString('utf8'), identity.body.toString('utf8'));

  const br = await rawGet('/app.js', { 'accept-encoding': 'br' });
  assert.equal(br.status, 200);
  assert.equal(br.headers['content-encoding'], 'br');
  assert.equal(zlib.brotliDecompressSync(br.body).toString('utf8'), identity.body.toString('utf8'));

  const notModified = await rawGet('/app.js', { 'accept-encoding': 'gzip', 'if-none-match': gz.headers.etag });
  assert.equal(notModified.status, 304);
  assert.equal(notModified.body.length, 0);

  assert.equal(app.server.keepAliveTimeout, 65000);
  assert.equal(app.server.headersTimeout, 70000);
});
