'use strict';

// End-to-end relay test: the game engine runs on the "host" server,
// while players connect through the lightweight cloud relay.
// Both servers are real HTTP servers in this process; the host bridge is
// the same module server.js uses when RELAY_URL is configured.

const test = require('node:test');
const assert = require('node:assert/strict');

process.env.HOST = '127.0.0.1';
process.env.CLOUD_LOG_DIR = require('path').join(require('os').tmpdir(), 'shanghai-fuchen-test-logs');
const hostApp = require('../server.js');
const cloudApp = require('../cloud-relay.js');
const { createRelayBridge } = require('../relay-bridge.js');

let hostBase = '';
let cloudBase = '';
let bridge = null;
const streams = [];

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitFor(check, timeout = 6000, interval = 60) {
  const started = Date.now();
  for (;;) {
    const value = await check();
    if (value) return value;
    if (Date.now() - started > timeout) throw new Error('waitFor timeout');
    await delay(interval);
  }
}

async function post(base, path, body) {
  const res = await fetch(base + path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body)
  });
  return { status: res.status, body: await res.json() };
}

async function openStream(base, code, token) {
  const controller = new AbortController();
  streams.push(controller);
  const res = await fetch(`${base}/api/stream?code=${encodeURIComponent(code)}&token=${encodeURIComponent(token)}`, { signal: controller.signal });
  return { res, controller };
}

async function readSseUntil(streamRes, needle, timeout = 5000) {
  const reader = streamRes.body.getReader();
  const decoder = new TextDecoder();
  let text = '';
  const deadline = Date.now() + timeout;
  try {
    for (;;) {
      const remaining = deadline - Date.now();
      if (remaining <= 0) throw new Error(`SSE timeout; got: ${text.slice(-200)}`);
      let timer = null;
      const chunk = await Promise.race([
        reader.read(),
        new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(`SSE read timeout; got: ${text.slice(-200)}`)), remaining); })
      ]);
      if (timer) clearTimeout(timer);
      if (chunk.done) break;
      text += decoder.decode(chunk.value, { stream: true });
      if (text.includes(needle)) break;
    }
  } finally {
    try { await reader.cancel(); } catch (err) { void err; }
  }
  return text;
}

test.before(async () => {
  await new Promise((resolve) => hostApp.server.listen(0, '127.0.0.1', resolve));
  await new Promise((resolve) => cloudApp.server.listen(0, '127.0.0.1', resolve));
  hostBase = `http://127.0.0.1:${hostApp.server.address().port}`;
  cloudBase = `http://127.0.0.1:${cloudApp.server.address().port}`;
  bridge = createRelayBridge({
    relayUrl: cloudBase,
    port: hostApp.server.address().port,
    roomInfo: hostApp.publicRoomSummary
  });
});

test.after(async () => {
  if (bridge) bridge.shutdown();
  streams.forEach((controller) => {
    try { controller.abort(); } catch (err) { void err; }
  });
  hostApp.rooms.clear();
  cloudApp.hosts.clear();
  if (hostApp.server.closeAllConnections) hostApp.server.closeAllConnections();
  if (cloudApp.server.closeAllConnections) cloudApp.server.closeAllConnections();
  await Promise.all([
    new Promise((resolve) => hostApp.server.close(resolve)),
    new Promise((resolve) => cloudApp.server.close(resolve))
  ]);
});

test('云端中转站只提供目录与转发：健康检查标记 relay，云端不能创建房间', async () => {
  const health = await (await fetch(`${cloudBase}/api/health`)).json();
  assert.equal(health.ok, true);
  assert.equal(health.mode, 'relay');
  assert.equal(health.version, require('../package.json').version);
  const blocked = await post(cloudBase, '/api/create', { name: '不可能的房主' });
  assert.equal(blocked.status, 403);
  assert.equal(blocked.body.code, 'CLOUD_KEY_REQUIRED');
  assert.equal(cloudApp.hosts.size, 0);
});

test('房主本机引擎 + 云端中转：列表、密码加入、SSE、操作、隐私与下线完整链路', async () => {
  // 1) 房主在自己电脑上开房（密码房），然后发布到云端。
  const created = await post(hostBase, '/api/create', { name: '本机房主', access: 'password', password: 'relay-pw' });
  assert.equal(created.status, 200);
  const { code, token: hostToken } = created.body;
  const room = hostApp.rooms.get(code);
  assert.ok(room, '房间必须真实存在于房主本机');
  assert.equal(hostApp.rooms.size, 1);
  bridge.publish(room);

  await waitFor(async () => {
    const list = await (await fetch(`${cloudBase}/api/rooms`)).json();
    return list.rooms.find((item) => item.code === code);
  });
  const list = await (await fetch(`${cloudBase}/api/rooms`)).json();
  const summary = list.rooms.find((item) => item.code === code);
  assert.equal(summary.phase, 'lobby');
  assert.equal(summary.hostName, '本机房主');
  assert.equal(summary.hasPassword, true);
  assert.equal(summary.joinable, true);
  assert.equal(JSON.stringify(list).includes(hostToken), false, '云端列表不得泄漏房主 token');
  // 云端进程里没有游戏引擎/房间，只有房主登记信息。
  assert.equal(cloudApp.hosts.size, 1);
  assert.equal(hostApp.rooms.size, 1);

  // 2) 房主本机打开牌桌 SSE（模拟房主浏览器）。
  const hostStream = await openStream(hostBase, code, hostToken);
  assert.equal(hostStream.res.status, 200);
  await readSseUntil(hostStream.res, 'event: state');

  // 3) 远端玩家经云端加入：无密码 / 错误密码被拒，正确密码通过。
  let joined = await post(cloudBase, '/api/join', { code, name: '远端玩家' });
  assert.equal(joined.status, 401);
  assert.equal(joined.body.code, 'PASSWORD_REQUIRED');
  joined = await post(cloudBase, '/api/join', { code, name: '远端玩家', password: 'wrong' });
  assert.equal(joined.status, 401);
  assert.equal(joined.body.code, 'WRONG_PASSWORD');
  joined = await post(cloudBase, '/api/join', { code, name: '远端玩家', password: 'relay-pw' });
  assert.equal(joined.status, 200, JSON.stringify(joined.body));
  const playerToken = joined.body.token;
  assert.ok(playerToken);
  assert.equal(joined.body.state.players.some((p) => p.name === '远端玩家'), true);

  // 4) 远端 SSE：玩家通过云端订阅，实际由房主本机推送私有牌桌状态。
  const playerStream = await openStream(cloudBase, code, playerToken);
  assert.equal(playerStream.res.status, 200);
  const playerSse = await readSseUntil(playerStream.res, 'event: state');
  assert.match(playerSse, /event: state/);

  // 5) 准备操作经云端转发到房主本机引擎。
  let action = await post(hostBase, '/api/action', { code, token: hostToken, action: 'lobby.ready', payload: { ready: true } });
  assert.equal(action.status, 200);
  action = await post(cloudBase, '/api/action', { code, token: playerToken, action: 'lobby.ready', payload: { ready: true } });
  assert.equal(action.status, 200, JSON.stringify(action.body));
  const readyPlayer = action.body.state.players.find((p) => p.id === action.body.playerId);
  assert.equal(readyPlayer.ready, true);

  // 6) 房主本机开局；云端列表随后显示进行中。
  const started = await post(hostBase, '/api/action', { code, token: hostToken, action: 'lobby.start', payload: {} });
  assert.equal(started.status, 200, JSON.stringify(started.body));
  assert.equal(started.body.state.phase, 'playing');
  assert.equal(room.phase, 'playing');
  await waitFor(async () => {
    const current = await (await fetch(`${cloudBase}/api/rooms`)).json();
    const item = current.rooms.find((entry) => entry.code === code);
    return item && item.phase === 'playing';
  });

  // 7) 断线重连接口经云端可用。
  const resumed = await post(cloudBase, '/api/resume', { code, token: playerToken });
  assert.equal(resumed.status, 200);
  assert.equal(resumed.body.state.phase, 'playing');

  // 8) 房主把房间设为仅凭房间号：云端列表隐藏；恢复公开后重新出现。
  action = await post(hostBase, '/api/action', { code, token: hostToken, action: 'lobby.public', payload: { public: false } });
  assert.equal(action.status, 200);
  await waitFor(async () => {
    const current = await (await fetch(`${cloudBase}/api/rooms`)).json();
    return !current.rooms.some((entry) => entry.code === code);
  });
  action = await post(hostBase, '/api/action', { code, token: hostToken, action: 'lobby.public', payload: { public: true } });
  assert.equal(action.status, 200);
  await waitFor(async () => {
    const current = await (await fetch(`${cloudBase}/api/rooms`)).json();
    return current.rooms.some((entry) => entry.code === code);
  });

  // 9) 房主下线（关闭房间）后，云端目录移除，旧地址不可再访问。
  bridge.unpublish(room);
  await waitFor(async () => {
    const after = await (await fetch(`${cloudBase}/api/rooms`)).json();
    return !after.rooms.some((entry) => entry.code === code);
  });
  const gone = await post(cloudBase, '/api/join', { code, name: '迟到的人', password: 'relay-pw' });
  assert.equal(gone.status, 404);
  assert.equal(gone.body.code, 'NO_ROOM');
});
