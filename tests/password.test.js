'use strict';

// Password-protected rooms: created on the host server only.
const test = require('node:test');
const assert = require('node:assert/strict');
const { listenSafe } = require('./safe-listen');

process.env.HOST = '127.0.0.1';
const app = require('../server.js');

let base = '';

test.before(async () => {
  await listenSafe(app.server);
  base = `http://127.0.0.1:${app.server.address().port}`;
});

test.after(async () => {
  app.rooms.clear();
  if (app.server.closeAllConnections) app.server.closeAllConnections();
  await new Promise((resolve) => app.server.close(resolve));
});

async function post(path, body) {
  const res = await fetch(base + path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body)
  });
  return { status: res.status, body: await res.json() };
}

test('开房选择需要密码但未填密码会被拒绝', async () => {
  const res = await post('/api/create', { name: '密码房主', access: 'password' });
  assert.equal(res.status, 400);
  assert.equal(res.body.code, 'NEED_PASSWORD');
  const tooLong = await post('/api/create', { name: '密码房主', access: 'password', password: 'x'.repeat(65) });
  assert.equal(tooLong.status, 400);
  assert.equal(tooLong.body.code, 'PASSWORD_TOO_LONG');
});

test('密码房创建成功：列表标记 hasPassword，响应不含密码或哈希', async () => {
  const res = await post('/api/create', { name: '密码房主', access: 'password', password: 's3cret!' });
  assert.equal(res.status, 200);
  assert.equal(res.body.state.hasPassword, true);
  const code = res.body.code;
  const raw = JSON.stringify(res.body);
  assert.equal(raw.includes('s3cret!'), false, '响应不得包含明文密码');
  assert.equal(raw.includes('passwordHash'), false, '响应不得包含密码哈希');
  const list = await (await fetch(base + '/api/rooms')).json();
  const room = list.rooms.find((item) => item.code === code);
  assert.ok(room);
  assert.equal(room.hasPassword, true);
  assert.equal(JSON.stringify(list).includes('s3cret!'), false);
});

test('加入密码房：无密码/错误密码被拒，正确密码可加入，观战同样需要密码', async () => {
  const created = await post('/api/create', { name: '密码房主', access: 'password', password: 'open-sesame' });
  const code = created.body.code;

  const missing = await post('/api/join', { code, name: '甲' });
  assert.equal(missing.status, 401);
  assert.equal(missing.body.code, 'PASSWORD_REQUIRED');

  const wrong = await post('/api/join', { code, name: '甲', password: 'nope' });
  assert.equal(wrong.status, 401);
  assert.equal(wrong.body.code, 'WRONG_PASSWORD');

  const ok = await post('/api/join', { code, name: '甲', password: 'open-sesame' });
  assert.equal(ok.status, 200);
  assert.ok(ok.body.token);
  assert.equal(ok.body.state.hasPassword, true);

  const spectatorMissing = await post('/api/join', { code, name: '看客', spectate: true });
  assert.equal(spectatorMissing.status, 401);
  assert.equal(spectatorMissing.body.code, 'PASSWORD_REQUIRED');

  const spectatorOk = await post('/api/join', { code, name: '看客', spectate: true, password: 'open-sesame' });
  assert.equal(spectatorOk.status, 200);
  assert.equal(spectatorOk.body.role, 'spectator');
});

test('公开房没有密码：列表 hasPassword=false，任何人可直接加入', async () => {
  const created = await post('/api/create', { name: '公开房主', access: 'public' });
  assert.equal(created.status, 200);
  assert.equal(created.body.state.hasPassword, false);
  const code = created.body.code;
  const list = await (await fetch(base + '/api/rooms')).json();
  assert.equal(list.rooms.find((item) => item.code === code).hasPassword, false);
  const joined = await post('/api/join', { code, name: '乙' });
  assert.equal(joined.status, 200);
  assert.ok(joined.body.token);
});
