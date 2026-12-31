'use strict';

// Integration tests for the online room list (cloud lobby).
// The server module only listens when run as main, so we start it on an
// ephemeral port here. SSE connections are real HTTP streams.

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const zlib = require('node:zlib');
const { listenSafe } = require('./safe-listen');

process.env.HOST = '127.0.0.1';
process.env.ALL_BOT_ROOM_TTL_MS = '1000';
const app = require('../server.js');
const ALL_BOT_TTL_MS = 1000;

let base = '';
const streams = [];
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

test.before(async () => {
  await listenSafe(app.server);
  base = `http://127.0.0.1:${app.server.address().port}`;
});

test.after(async () => {
  streams.forEach((controller) => {
    try { controller.abort(); } catch (err) { void err; }
  });
  app.rooms.clear();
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

async function getRooms() {
  const res = await fetch(base + '/api/rooms', { cache: 'no-store' });
  assert.equal(res.status, 200);
  return res.json();
}

async function openStream(code, token) {
  const controller = new AbortController();
  streams.push(controller);
  const res = await fetch(`${base}/api/stream?code=${code}&token=${token}`, { signal: controller.signal });
  assert.equal(res.status, 200);
  return res;
}

test('健康检查与在线房间接口可用，版本号随包发布', async () => {
  const health = await (await fetch(base + '/api/health')).json();
  assert.equal(health.ok, true);
  assert.equal(typeof health.version, 'string');
  assert.ok(health.version.length > 0);
  const data = await getRooms();
  assert.equal(data.ok, true);
  assert.ok(Array.isArray(data.rooms));
  assert.equal(data.rooms.length, 0);
  assert.equal(data.total, 0);
});

test('入口页包含在线房间区域与房间列表脚本', async () => {
  const html = await (await fetch(base + '/')).text();
  assert.match(html, /id="roomsDrawer"/);
  assert.match(html, /id="roomList"/);
  assert.match(html, /id="btnQueryRooms"/);
  assert.match(html, /data-act="toggleRooms"/);
  assert.match(html, /data-act="refreshRooms"/);
  const js = await (await fetch(base + '/app.js')).text();
  assert.match(js, /\/api\/rooms/);
  assert.match(js, /roomEnter/);
});

test('创建房间后出现在在线房间一览中，且不泄漏凭证', async () => {
  const created = await post('/api/create', { name: '测试房主', device: 'desktop' });
  assert.equal(created.status, 200);
  const { code, token } = created.body;
  assert.equal(created.body.state.isPublic, true);
  const data = await getRooms();
  const room = data.rooms.find((item) => item.code === code);
  assert.ok(room, '新房间应出现在列表中');
  assert.equal(room.phase, 'lobby');
  assert.equal(room.players, 1);
  assert.equal(room.maxPlayers, 6);
  assert.equal(room.joinable, true);
  assert.equal(room.spectatable, true);
  assert.equal(room.hostName, '测试房主');
  assert.equal(room.boardName, '大棋盘');
  assert.equal(room.tiles, 58);
  assert.equal(JSON.stringify(data).includes(token), false, '房间列表不得泄漏玩家 token');
});

test('切换棋盘后列表中的最大人数与格数同步变化', async () => {
  const created = await post('/api/create', { name: '小桌测试' });
  const { code, token } = created.body;
  const settings = { ...created.body.state.settings, boardSize: 'small', bankReserve: 175000 };
  const changed = await post('/api/action', { code, token, action: 'lobby.settings', payload: { settings } });
  assert.equal(changed.status, 200);
  const data = await getRooms();
  const room = data.rooms.find((item) => item.code === code);
  assert.equal(room.boardSize, 'small');
  assert.equal(room.maxPlayers, 5);
  assert.equal(room.tiles, 40);
  assert.equal(room.boardName, '小棋盘');
});

test('开局后房间显示为进行中，新访客加入会变成观战', async () => {
  const created = await post('/api/create', { name: '联机房主', device: 'desktop' });
  assert.equal(created.status, 200);
  const { code, token: hostToken } = created.body;
  await openStream(code, hostToken);

  const joined = await post('/api/join', { code, name: '联机玩家', device: 'desktop' });
  assert.equal(joined.status, 200);
  const playerToken = joined.body.token;
  await openStream(code, playerToken);

  const hostReady = await post('/api/action', { code, token: hostToken, action: 'lobby.ready', payload: { ready: true } });
  assert.equal(hostReady.status, 200);
  const playerReady = await post('/api/action', { code, token: playerToken, action: 'lobby.ready', payload: { ready: true } });
  assert.equal(playerReady.status, 200);
  const started = await post('/api/action', { code, token: hostToken, action: 'lobby.start', payload: {} });
  assert.equal(started.status, 200);
  assert.equal(started.body.state.phase, 'playing');

  const data = await getRooms();
  const room = data.rooms.find((item) => item.code === code);
  assert.ok(room);
  assert.equal(room.phase, 'playing');
  assert.equal(room.players, 2);
  assert.equal(room.joinable, false);
  assert.equal(room.round, 1);

  const late = await post('/api/join', { code, name: '路人', device: 'desktop' });
  assert.equal(late.status, 200);
  assert.equal(late.body.role, 'spectator');
});

test('房主可把房间设为仅凭房间号可见，列表隐藏但房间号仍可加入', async () => {
  const created = await post('/api/create', { name: '私密房主' });
  const { code, token } = created.body;

  const hidden = await post('/api/action', { code, token, action: 'lobby.public', payload: { public: false } });
  assert.equal(hidden.status, 200);
  assert.equal(hidden.body.state.isPublic, false);
  let data = await getRooms();
  assert.equal(data.rooms.some((item) => item.code === code), false, '私密房间不应出现在列表');

  const joined = await post('/api/join', { code, name: '知道房间号的人' });
  assert.equal(joined.status, 200);
  assert.equal(joined.body.role, undefined);

  const shown = await post('/api/action', { code, token, action: 'lobby.public', payload: { public: true } });
  assert.equal(shown.status, 200);
  assert.equal(shown.body.state.isPublic, true);
  data = await getRooms();
  assert.ok(data.rooms.some((item) => item.code === code), '恢复公开后应重新出现在列表');
});

test('等待中的房间排在已开局房间之前；已结束房间不再展示', async () => {
  const fresh = await post('/api/create', { name: '新桌房主' });
  assert.equal(fresh.status, 200);
  let data = await getRooms();
  assert.equal(data.rooms[0].code, fresh.body.code, '新开的等待房间应排在最前');
  assert.equal(data.rooms[0].phase, 'lobby');

  const playing = data.rooms.find((item) => item.phase === 'playing');
  if (playing) {
    const room = app.rooms.get(playing.code);
    room.phase = 'ended';
    data = await getRooms();
    assert.equal(data.rooms.some((item) => item.code === playing.code), false, '已结束房间不应出现在列表');
  }
});

test('牌局结束后普通玩家可以离开房间，进行中仍然不能离开', async () => {
  const created = await post('/api/create', { name: '结局房主' });
  assert.equal(created.status, 200);
  const { code, token: hostToken } = created.body;
  const joined = await post('/api/join', { code, name: '结局玩家' });
  assert.equal(joined.status, 200);
  const { playerId, token: playerToken } = joined.body;
  const room = app.rooms.get(code);
  assert.ok(room);
  assert.equal(room.players.filter((p) => !p.isSpectator).length, 2);

  const hostReady = await post('/api/action', { code, token: hostToken, action: 'lobby.ready', payload: { ready: true } });
  assert.equal(hostReady.status, 200);
  const playerReady = await post('/api/action', { code, token: playerToken, action: 'lobby.ready', payload: { ready: true } });
  assert.equal(playerReady.status, 200);
  const started = await post('/api/action', { code, token: hostToken, action: 'lobby.start', payload: {} });
  assert.equal(started.status, 200);
  assert.equal(started.body.state.phase, 'playing');

  const during = await post('/api/action', { code, token: playerToken, action: 'lobby.leave', payload: {} });
  assert.equal(during.status, 400, '对局进行中普通玩家不能离开');
  assert.equal(room.players.some((p) => p.id === playerId), true);

  room.game.phase = 'ended';
  room.phase = 'ended';
  const after = await post('/api/action', { code, token: playerToken, action: 'lobby.leave', payload: {} });
  assert.equal(after.status, 200, '牌局结束后普通玩家应能离开房间');
  assert.equal(room.players.some((p) => p.id === playerId), false, '离开的玩家应从房间中移除');
  assert.equal(room.players.some((p) => p.token === hostToken), true, '房主应留在房间内');
  assert.equal(room.hostId, room.players[0].id);
  assert.equal(app.rooms.has(code), true);
});

test('静态资源自动 gzip/brotli 压缩，并用 ETag 返回 304；keep-alive 已延长', async () => {
  const identity = await rawGet('/app.js', { 'accept-encoding': 'identity' });
  assert.equal(identity.status, 200);
  assert.equal(identity.headers['content-encoding'], undefined);
  assert.equal(identity.headers['cache-control'], 'no-cache');
  assert.ok(identity.headers.etag);

  const gz = await rawGet('/app.js', { 'accept-encoding': 'gzip' });
  assert.equal(gz.status, 200);
  assert.equal(gz.headers['content-encoding'], 'gzip');
  assert.equal(gz.headers['cache-control'], 'no-cache');
  assert.ok(gz.body.length < identity.body.length / 2, 'gzip 应显著缩小 JS');
  assert.equal(zlib.gunzipSync(gz.body).toString('utf8'), identity.body.toString('utf8'));

  const br = await rawGet('/app.js', { 'accept-encoding': 'br' });
  assert.equal(br.status, 200);
  assert.equal(br.headers['content-encoding'], 'br');
  assert.equal(zlib.brotliDecompressSync(br.body).toString('utf8'), identity.body.toString('utf8'));

  const notModified = await rawGet('/app.js', { 'accept-encoding': 'gzip', 'if-none-match': gz.headers.etag });
  assert.equal(notModified.status, 304);
  assert.equal(notModified.body.length, 0);
  assert.equal(notModified.headers.etag, gz.headers.etag);

  assert.equal(app.server.keepAliveTimeout, 65000);
  assert.equal(app.server.headersTimeout, 70000);
});

test('未解锁权限的全人机对局超时自动关闭；取回操作会重新计时', async () => {
  const created = await post('/api/create', { name: '全人机超时房主' });
  assert.equal(created.status, 200);
  const { code, token } = created.body;
  const added = await post('/api/action', { code, token, action: 'lobby.addBot', payload: {} });
  assert.equal(added.status, 200);
  const ready = await post('/api/action', { code, token, action: 'lobby.ready', payload: { ready: true } });
  assert.equal(ready.status, 200);
  const started = await post('/api/action', { code, token, action: 'lobby.start', payload: {} });
  assert.equal(started.status, 200);
  const room = app.rooms.get(code);
  assert.ok(room);
  assert.equal(room.allowAllBots, false);

  const firstTakeover = await post('/api/action', { code, token, action: 'ai.takeover', payload: {} });
  assert.equal(firstTakeover.status, 200);
  await sleep(350);
  assert.ok(room.allBotSince > 0, '所有未破产玩家交给 AI 后应开始计时');
  const resumed = await post('/api/action', { code, token, action: 'ai.resume', payload: {} });
  assert.equal(resumed.status, 200);
  await sleep(500);
  assert.ok(app.rooms.has(code), '取回操作后房间不应被关闭');
  assert.equal(room.allBotSince, 0, '取回操作后计时应清零');

  const secondTakeover = await post('/api/action', { code, token, action: 'ai.takeover', payload: {} });
  assert.equal(secondTakeover.status, 200);
  await sleep(ALL_BOT_TTL_MS + 400);
  assert.equal(app.rooms.has(code), false, '未解锁权限的全人机对局应超时关闭');
});

test('解锁全人机权限的房间不受超时回收限制', async () => {
  const created = await post('/api/create', { name: '全人机权限房主' });
  assert.equal(created.status, 200);
  const { code, token } = created.body;
  const added = await post('/api/action', { code, token, action: 'lobby.addBot', payload: {} });
  assert.equal(added.status, 200);
  const room = app.rooms.get(code);
  const unlock = await post('/api/action', { code, token, action: 'lobby.unlockAllBots', payload: {} });
  assert.equal(unlock.status, 200);
  assert.equal(room.allowAllBots, true);
  const started = await post('/api/action', { code, token, action: 'lobby.startAllBots', payload: {} });
  assert.equal(started.status, 200);
  assert.equal(room.allBotsMode, true);

  await sleep(ALL_BOT_TTL_MS + 500);
  assert.equal(app.rooms.has(code), true, '解锁过全人机权限的房间不应被超时回收');
  const closed = await post('/api/action', { code, token, action: 'room.close', payload: {} });
  assert.equal(closed.status, 200);
  assert.equal(app.rooms.has(code), false);
});
