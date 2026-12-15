'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const Engine = require('./game/engine');
const D = require('./public/data.js');

const PORT = Number(process.env.PORT) || 8787;
const HOST = process.env.HOST || '0.0.0.0';
const PUBLIC_DIR = path.join(__dirname, 'public');
const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MAX_PLAYERS = 6;
const NAME_LIMIT = 12;

const SEAT_PROFILES = D.PLAYER_ICONS;

function maxPlayersFor(room) {
  const preset = D.BOARD_PRESETS[room.settings.boardSize] || D.BOARD_PRESETS.large;
  return preset.maxPlayers;
}

function firstFreeIcon(room) {
  const used = new Set(room.players.map((p) => p.iconId));
  return SEAT_PROFILES.find((icon) => !used.has(icon.id)) || SEAT_PROFILES[0];
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2'
};

/** @type {Map<string, Room>} */
const rooms = new Map();

function rng() {
  return crypto.randomInt(0, 4294967296) / 4294967296;
}

function randomId(prefix) {
  return `${prefix}_${crypto.randomBytes(8).toString('hex')}`;
}

function randomToken() {
  return crypto.randomBytes(24).toString('hex');
}

function cleanName(raw, fallback) {
  const text = String(raw == null ? '' : raw)
    .replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e]/g, '')
    .trim();
  const chars = Array.from(text).slice(0, NAME_LIMIT).join('');
  return chars || fallback;
}

function roomCode() {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    let code = '';
    for (let i = 0; i < 6; i += 1) {
      code += ROOM_CODE_ALPHABET[crypto.randomInt(0, ROOM_CODE_ALPHABET.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return `R${Date.now().toString(36).slice(-5).toUpperCase()}`;
}

function nextSeat(room) {
  const used = new Set(room.players.map((p) => p.seat));
  for (let i = 0; i < MAX_PLAYERS; i += 1) {
    if (!used.has(i)) return i;
  }
  return -1;
}

function clientMeta(body) {
  const source = body && typeof body === 'object' ? body : {};
  return {
    device: source.device === 'mobile' ? 'mobile' : 'desktop',
    embedded: source.embedded === true
  };
}

function createRoom(hostName, client) {
  const code = roomCode();
  const profile = SEAT_PROFILES[0];
  const meta = clientMeta(client);
  const host = {
    id: randomId('p'),
    token: randomToken(),
    name: cleanName(hostName, '房主'),
    seat: 0,
    iconId: profile.id,
    color: profile.color,
    emoji: profile.emoji,
    device: meta.device,
    embedded: meta.embedded,
    ready: false,
    online: false,
    joinedAt: Date.now(),
    lastSeen: Date.now()
  };
  const room = {
    code,
    hostId: host.id,
    phase: 'lobby',
    settings: { ...Engine.DEFAULT_SETTINGS },
    players: [host],
    game: null,
    nudgeAt: new Map(),
    chat: [],
    chatSeq: 0,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    clients: new Set(),
    connectionCounts: new Map(),
    offlineTimers: new Map()
  };
  rooms.set(code, room);
  return { room, player: host };
}

function getRoom(code) {
  return rooms.get(String(code || '').trim().toUpperCase()) || null;
}

function getPlayer(room, token) {
  if (!room || !token) return null;
  return room.players.find((p) => p.token === token) || null;
}

function markOnline(room, player) {
  if (!player) return;
  const timer = room.offlineTimers.get(player.id);
  if (timer) {
    clearTimeout(timer);
    room.offlineTimers.delete(player.id);
  }
  if (!player.online) {
    player.online = true;
    player.lastSeen = Date.now();
    room.updatedAt = Date.now();
    broadcast(room);
  }
}

function scheduleOffline(room, playerId) {
  if (!room || !rooms.has(room.code)) return;
  const existing = room.offlineTimers.get(playerId);
  if (existing) clearTimeout(existing);
  const timer = setTimeout(() => {
    room.offlineTimers.delete(playerId);
    const count = room.connectionCounts.get(playerId) || 0;
    if (count > 0) return;
    const player = room.players.find((p) => p.id === playerId);
    if (!player || !player.online) return;
    player.online = false;
    player.lastSeen = Date.now();
    room.updatedAt = Date.now();
    broadcast(room);
  }, 4500);
  if (timer.unref) timer.unref();
  room.offlineTimers.set(playerId, timer);
}

function removePlayerFromRoom(room, playerId) {
  const idx = room.players.findIndex((p) => p.id === playerId);
  if (idx < 0) return null;
  const [removed] = room.players.splice(idx, 1);
  if (room.hostId === playerId) {
    const nextHost = room.players.find((p) => p.online) || room.players[0];
    room.hostId = nextHost ? nextHost.id : null;
  }
  if (!room.players.length) {
    rooms.delete(room.code);
  }
  return removed;
}

function publicLobbyPlayers(room) {
  return room.players
    .slice()
    .sort((a, b) => a.seat - b.seat)
    .map((p) => ({
      id: p.id,
      name: p.name,
      seat: p.seat,
      iconId: p.iconId,
      color: p.color,
      emoji: p.emoji,
      device: p.device || 'desktop',
      embedded: Boolean(p.embedded),
      ready: Boolean(p.ready),
      online: Boolean(p.online),
      isHost: p.id === room.hostId
    }));
}

function buildPublicState(room) {
  if (!room) return null;
  let players;
  let game = null;
  if (room.game) {
    game = Engine.toPublic(room.game);
    const enginePlayers = game.players;
    delete game.players;
    players = enginePlayers.map((p) => {
      const lobbyPlayer = room.players.find((rp) => rp.id === p.id);
      return {
        ...p,
        online: Boolean(lobbyPlayer && lobbyPlayer.online),
        device: lobbyPlayer ? (lobbyPlayer.device || 'desktop') : 'desktop',
        embedded: Boolean(lobbyPlayer && lobbyPlayer.embedded),
        isHost: p.id === room.hostId
      };
    });
  } else {
    players = publicLobbyPlayers(room);
  }
  return {
    code: room.code,
    hostId: room.hostId,
    phase: room.phase,
    settings: room.settings,
    players,
    game,
    chat: room.chat || [],
    serverTime: Date.now(),
    canStart:
      room.phase === 'lobby' &&
      room.players.length >= 2 &&
      room.players.every((p) => p.online && p.ready)
  };
}

function sendEvent(res, event, payload) {
  try {
    res.write(`event: ${event}\n`);
    res.write(`data: ${JSON.stringify(payload)}\n\n`);
  } catch (err) {
    // 连接可能已断开，close 回调会负责清理。
  }
}

function broadcast(room) {
  if (!room || !room.clients || !room.clients.size) return;
  const state = buildPublicState(room);
  room.clients.forEach((client) => {
    sendEvent(client.res, 'state', state);
  });
}

function autoAct(room) {
  const game = room.game;
  if (!game || game.phase === 'ended') return false;
  const player = game.players.find((p) => p.id === game.turn.playerId && !p.bankrupt);
  if (!player) return false;
  const run = (action, payload) => Engine.perform(game, player.id, action, payload || {}, rng);
  try {
    if (game.phase === 'purchase') run('decline');
    else if (game.phase === 'upgrade') run('skipUpgrade');
    else if (game.phase === 'card') run('cardAck');
    else if (game.phase === 'auction') {
      if (!game.auction) return false;
      Engine.perform(game, game.auction.turnId, 'passBid', {}, rng);
    } else if (game.phase === 'debt') run('bankrupt');
    else if (game.phase === 'awaitRoll') {
      if (player.inJail) {
        if (player.cash >= D.JAIL_BAIL) run('payJail');
        else run('roll');
      }
      if (game.phase !== 'ended') run('endTurn');
    } else if (game.phase === 'awaitEnd') run('endTurn');
    else return false;
    if (game.phase !== 'ended') game.turn.startedAt = Date.now();
    room.updatedAt = Date.now();
    syncRoomPhase(room);
    broadcast(room);
    return true;
  } catch (err) {
    // A timeout that cannot be auto-resolved should not crash the room loop.
    return false;
  }
}

function closeRoom(room, message) {
  if (!room) return;
  Array.from(room.clients || []).forEach((client) => {
    sendEvent(client.res, 'closed', { message });
    try {
      client.res.end();
    } catch (err) {
      void err;
    }
  });
  if (room.clients) room.clients.clear();
  rooms.delete(room.code);
}

function kickConnections(room, playerId, message) {
  if (!room || !room.clients) return;
  Array.from(room.clients).forEach((client) => {
    if (client.playerId !== playerId) return;
    sendEvent(client.res, 'kicked', { message });
    try {
      client.res.end();
    } catch (err) {
      void err;
    }
    room.clients.delete(client);
  });
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > 128 * 1024) {
        reject(new HttpError(413, '请求体过大。'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (!chunks.length) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch (err) {
        reject(new HttpError(400, '请求格式不正确。'));
      }
    });
    req.on('error', reject);
  });
}

class HttpError extends Error {
  constructor(status, message, code) {
    super(message);
    this.status = status;
    this.code = code || 'HTTP_ERROR';
  }
}

function json(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff'
  });
  res.end(body);
}

function validateRoomAction(room, token) {
  const player = getPlayer(room, token);
  if (!player) throw new HttpError(403, '房间或身份已失效，请重新加入。', 'AUTH');
  player.lastSeen = Date.now();
  player.online = true;
  return player;
}

function requireHost(room, player) {
  if (room.hostId !== player.id) throw new HttpError(403, '只有房主可以执行该操作。', 'NOT_HOST');
}

function handleChat(room, player, payload) {
  const text = String(payload && payload.text || '').replace(/\s+/g, ' ').trim().slice(0, 200);
  if (!text) throw new HttpError(400, '消息不能为空。', 'EMPTY_CHAT');
  room.chat = Array.isArray(room.chat) ? room.chat : [];
  room.chatSeq = (room.chatSeq || 0) + 1;
  room.chat.push({
    id: room.chatSeq,
    fromId: player.id,
    name: player.name,
    text,
    at: Date.now()
  });
  if (room.chat.length > 100) room.chat.splice(0, room.chat.length - 100);
  room.updatedAt = Date.now();
}

function handleNudge(room, player, payload) {
  if (!room.game || room.game.phase === 'ended') {
    throw new HttpError(400, '牌局当前不能催促。', 'NUDGE_UNAVAILABLE');
  }
  const targetId = String(payload && payload.targetId || '');
  if (!targetId || targetId === player.id) {
    throw new HttpError(400, '请选择其他玩家。', 'NUDGE_TARGET');
  }
  const target = room.players.find((p) => p.id === targetId);
  if (!target) throw new HttpError(404, '找不到要催促的玩家。', 'NUDGE_TARGET');
  if (!room.game.players.some((p) => p.id === targetId && !p.bankrupt)) {
    throw new HttpError(400, '该玩家已经出局。', 'NUDGE_TARGET');
  }
  if (!target.online) throw new HttpError(400, '对方当前不在线。', 'NUDGE_OFFLINE');
  const now = Date.now();
  const last = room.nudgeAt.get(player.id) || 0;
  if (now - last < 5000) {
    throw new HttpError(429, '每 5 秒只能催促一次。', 'NUDGE_COOLDOWN');
  }
  room.nudgeAt.set(player.id, now);
  const event = { fromId: player.id, fromName: player.name, targetId, at: now };
  Array.from(room.clients || []).forEach((client) => {
    if (client.playerId === targetId) sendEvent(client.res, 'nudge', event);
  });
  return event;
}

function syncRoomPhase(room) {
  if (room.game && room.game.phase === 'ended') {
    if (room.phase !== 'ended') room.phase = 'ended';
  } else if (room.game) {
    room.phase = 'playing';
  }
}

function startGame(room) {
  if (room.phase !== 'lobby') throw new HttpError(400, '游戏已经开始。');
  if (room.players.length < 2) throw new HttpError(400, '至少需要 2 名玩家才能开始。');
  const limit = Math.min(MAX_PLAYERS, maxPlayersFor(room));
  if (room.players.length > limit) throw new HttpError(400, `当前棋盘最多 ${limit} 名玩家。`);
  const offline = room.players.filter((p) => !p.online);
  if (offline.length) throw new HttpError(400, `${offline.map((p) => p.name).join('、')} 尚未连接。`);
  const notReady = room.players.filter((p) => !p.ready);
  if (notReady.length) throw new HttpError(400, `${notReady.map((p) => p.name).join('、')} 还未准备。`);

  room.game = Engine.createGame(
    {
      players: room.players
        .slice()
        .sort((a, b) => a.seat - b.seat)
        .map((p) => ({
          id: p.id,
          name: p.name,
          seat: p.seat,
          iconId: p.iconId,
          color: p.color,
          emoji: p.emoji
        })),
      settings: room.settings
    },
    rng
  );
  room.phase = 'playing';
  room.updatedAt = Date.now();
}

function removeRoomIfEmpty(room) {
  if (room && !room.players.length) {
    rooms.delete(room.code);
  }
}

async function handleLobbyAction(room, player, action, payload) {
  if (action === 'lobby.ready') {
    if (room.phase !== 'lobby') throw new HttpError(400, '游戏已经开始。');
    player.ready = Boolean(payload && payload.ready);
    room.updatedAt = Date.now();
    return;
  }

  if (action === 'lobby.settings') {
    if (room.phase !== 'lobby') throw new HttpError(400, '游戏已经开始。');
    requireHost(room, player);
    const next = Engine.normalizeSettings(payload && payload.settings);
    const preset = D.BOARD_PRESETS[next.boardSize];
    if (room.players.length > preset.maxPlayers) {
      throw new HttpError(400, `${preset.name}最多 ${preset.maxPlayers} 人，请先移除多余玩家。`, 'TOO_MANY_PLAYERS');
    }
    room.settings = next;
    room.updatedAt = Date.now();
    return;
  }

  if (action === 'lobby.icon') {
    if (room.phase !== 'lobby') throw new HttpError(400, '游戏已经开始。');
    const iconId = String((payload && payload.iconId) || '');
    const icon = SEAT_PROFILES.find((item) => item.id === iconId);
    if (!icon) throw new HttpError(400, '图标不存在。', 'BAD_ICON');
    const holder = room.players.find((p) => p.id !== player.id && p.iconId === iconId);
    if (holder) throw new HttpError(400, `该图标已被 ${holder.name} 选择。`, 'ICON_TAKEN');
    player.iconId = icon.id;
    player.color = icon.color;
    player.emoji = icon.emoji;
    room.updatedAt = Date.now();
    return;
  }

  if (action === 'lobby.start') {
    requireHost(room, player);
    startGame(room);
    return;
  }

  if (action === 'lobby.kick') {
    if (room.phase !== 'lobby') throw new HttpError(400, '游戏已经开始。');
    requireHost(room, player);
    const targetId = String((payload && payload.playerId) || '');
    if (targetId === player.id) throw new HttpError(400, '不能移除自己。');
    const target = room.players.find((p) => p.id === targetId);
    if (!target) throw new HttpError(404, '玩家不存在。');
    removePlayerFromRoom(room, targetId);
    kickConnections(room, targetId, '你已被房主移出房间。');
    room.updatedAt = Date.now();
    removeRoomIfEmpty(room);
    return;
  }

  if (action === 'lobby.leave') {
    if (room.phase !== 'lobby') throw new HttpError(400, '游戏中不能直接离开，请完成本局。');
    removePlayerFromRoom(room, player.id);
    kickConnections(room, player.id, '你已离开房间。');
    room.updatedAt = Date.now();
    removeRoomIfEmpty(room);
    return;
  }

  if (action === 'lobby.again') {
    requireHost(room, player);
    if (room.phase !== 'ended') throw new HttpError(400, '本局尚未结束。');
    room.game = null;
    room.phase = 'lobby';
    room.players.forEach((p) => {
      p.ready = false;
      p.online = room.connectionCounts.get(p.id) > 0;
    });
    room.updatedAt = Date.now();
    return;
  }

  throw new HttpError(400, '未知的大厅操作。', 'UNKNOWN_ACTION');
}

async function handleGameAction(room, player, action, payload) {
  if (!room.game) throw new HttpError(400, '游戏尚未开始。');
  if (room.phase === 'ended' || room.game.phase === 'ended') {
    throw new HttpError(400, '本局已经结束。', 'GAME_OVER');
  }

  if (action === 'hostSkip') {
    requireHost(room, player);
    const current = room.game.players.find((p) => p.id === room.game.turn.playerId);
    if (!current) throw new HttpError(400, '找不到当前玩家。');
    const currentRoomPlayer = room.players.find((p) => p.id === current.id);
    if (!currentRoomPlayer || currentRoomPlayer.online) {
      throw new HttpError(400, '当前玩家在线，不能跳过。');
    }
    Engine.forceEndTurn(room.game, current.id);
    room.updatedAt = Date.now();
    syncRoomPhase(room);
    return;
  }

  Engine.perform(room.game, player.id, action, payload, rng);
  room.updatedAt = Date.now();
  syncRoomPhase(room);
  if (room.phase === 'ended' && !room.game.endedAt) room.game.endedAt = Date.now();
}

async function handleAction(req, res) {
  const body = await readBody(req);
  const room = getRoom(body.code);
  if (!room) throw new HttpError(404, '房间不存在或已关闭。', 'NO_ROOM');
  const player = validateRoomAction(room, body.token);
  const action = String(body.action || '');
  const payload = body.payload && typeof body.payload === 'object' ? body.payload : {};

  if (action === 'room.close') {
    requireHost(room, player);
    closeRoom(room, `房主 ${player.name} 关闭了房间。`);
    json(res, 200, { ok: true, closed: true });
    return;
  }

  if (action === 'nudge') {
    handleNudge(room, player, payload);
    const state = buildPublicState(room);
    room.updatedAt = Date.now();
    json(res, 200, { ok: true, state, playerId: player.id });
    return;
  }

  if (action === 'chat.send') {
    handleChat(room, player, payload);
    broadcast(room);
    const state = buildPublicState(room);
    json(res, 200, { ok: true, state, playerId: player.id });
    return;
  }

  if (action.startsWith('lobby.')) {
    await handleLobbyAction(room, player, action, payload);
  } else if (action.startsWith('game.')) {
    await handleGameAction(room, player, action.slice(5), payload);
  } else {
    throw new HttpError(400, '未知操作。', 'UNKNOWN_ACTION');
  }

  if (rooms.has(room.code)) {
    if (room.game && room.game.phase !== 'ended' && room.game.turn.playerId === player.id) {
      room.game.turn.startedAt = Date.now();
    }
    broadcast(room);
    const state = buildPublicState(room);
    json(res, 200, { ok: true, state, playerId: player.id });
  } else {
    json(res, 200, { ok: true, playerId: player.id });
  }
}

async function handleCreate(req, res) {
  const body = await readBody(req);
  if (rooms.size > 500) throw new HttpError(503, '服务器房间数量已达上限。');
  const { room, player } = createRoom(body.name, body);
  room.updatedAt = Date.now();
  json(res, 200, {
    ok: true,
    code: room.code,
    token: player.token,
    playerId: player.id,
    state: buildPublicState(room)
  });
}

async function handleJoin(req, res) {
  const body = await readBody(req);
  const room = getRoom(body.code);
  if (!room) throw new HttpError(404, '房间不存在，请检查房间号。', 'NO_ROOM');
  if (room.phase !== 'lobby') throw new HttpError(400, '该房间的对局已经开始，无法中途加入。', 'STARTED');
  const limit = Math.min(MAX_PLAYERS, maxPlayersFor(room));
  if (room.players.length >= limit) throw new HttpError(400, `当前棋盘最多 ${limit} 人，房间已满。`, 'FULL');
  const seat = nextSeat(room);
  if (seat < 0) throw new HttpError(400, '房间已满。', 'FULL');
  const profile = firstFreeIcon(room);
  const meta = clientMeta(body);
  const player = {
    id: randomId('p'),
    token: randomToken(),
    name: cleanName(body.name, `玩家${seat + 1}`),
    seat,
    iconId: profile.id,
    color: profile.color,
    emoji: profile.emoji,
    device: meta.device,
    embedded: meta.embedded,
    ready: false,
    online: false,
    joinedAt: Date.now(),
    lastSeen: Date.now()
  };
  room.players.push(player);
  room.updatedAt = Date.now();
  broadcast(room);
  json(res, 200, {
    ok: true,
    code: room.code,
    token: player.token,
    playerId: player.id,
    state: buildPublicState(room)
  });
}

async function handleResume(req, res) {
  const body = await readBody(req);
  const room = getRoom(body.code);
  if (!room) throw new HttpError(404, '房间不存在或已关闭。', 'NO_ROOM');
  const player = getPlayer(room, body.token);
  if (!player) throw new HttpError(403, '身份已失效，请重新加入。', 'AUTH');
  player.lastSeen = Date.now();
  json(res, 200, {
    ok: true,
    playerId: player.id,
    code: room.code,
    state: buildPublicState(room)
  });
}

function handleStream(req, res, url) {
  const room = getRoom(url.searchParams.get('code'));
  const player = getPlayer(room, url.searchParams.get('token'));
  if (!room || !player) {
    json(res, 403, { ok: false, error: '连接身份已失效。', code: 'AUTH' });
    return;
  }

  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
    'Access-Control-Allow-Origin': '*'
  });
  res.write('retry: 2500\n\n');
  res.write(`event: hello\ndata: ${JSON.stringify({ playerId: player.id, code: room.code })}\n\n`);

  const client = { res, playerId: player.id, roomCode: room.code, heartbeat: null };
  room.clients.add(client);
  room.connectionCounts.set(player.id, (room.connectionCounts.get(player.id) || 0) + 1);
  markOnline(room, player);
  sendEvent(res, 'state', buildPublicState(room));

  client.heartbeat = setInterval(() => {
    try {
      res.write(`: heartbeat ${Date.now()}\n\n`);
    } catch (err) {
      void err;
    }
  }, 22000);
  if (client.heartbeat.unref) client.heartbeat.unref();

  req.on('close', () => {
    if (client.heartbeat) clearInterval(client.heartbeat);
    room.clients.delete(client);
    const count = Math.max(0, (room.connectionCounts.get(player.id) || 1) - 1);
    room.connectionCounts.set(player.id, count);
    if (count === 0) scheduleOffline(room, player.id);
  });
}

function serveStatic(req, res, pathname) {
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch (err) {
    json(res, 400, { ok: false, error: '路径格式不正确。' });
    return;
  }
  if (decoded === '/' || decoded === '') decoded = '/index.html';
  const relative = decoded.replace(/^\/+/, '');
  const filePath = path.resolve(PUBLIC_DIR, relative);
  const publicRoot = path.resolve(PUBLIC_DIR);
  if (filePath !== publicRoot && !filePath.startsWith(`${publicRoot}${path.sep}`)) {
    json(res, 403, { ok: false, error: '禁止访问。' });
    return;
  }
  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) {
      json(res, 404, { ok: false, error: '页面不存在。' });
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    const noCache = ['.html', '.js', '.css', '.json'].includes(ext);
    const headers = {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': noCache ? 'no-cache, no-store, must-revalidate' : 'public, max-age=300',
      'X-Content-Type-Options': 'nosniff'
    };
    res.writeHead(200, headers);
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    fs.createReadStream(filePath)
      .on('error', () => res.destroy())
      .pipe(res);
  });
}

function getLanUrls() {
  const urls = [];
  const interfaces = os.networkInterfaces();
  Object.keys(interfaces).forEach((name) => {
    (interfaces[name] || []).forEach((info) => {
      if (info.family === 'IPv4' && !info.internal) {
        urls.push({ name, address: info.address, url: `http://${info.address}:${PORT}` });
      }
    });
  });
  // 过滤掉常见的虚拟网卡，优先物理 Wi-Fi / 以太网，避免把 VPN 地址发给朋友。
  const virtualPattern = /(vEthernet|VMware|VirtualBox|Docker|WSL|Tailscale|ZeroTier|Loopback|vgate|VPN|TAP|TUN|Npcap|Hyper-V)/i;
  const physical = urls.filter((item) => !virtualPattern.test(item.name));
  const list = physical.length ? physical : urls;
  const score = (item) => {
    let value = 0;
    if (/(Wi-?Fi|WLAN|无线)/i.test(item.name)) value += 30;
    else if (/(Ethernet|以太网)/i.test(item.name)) value += 20;
    if (/^192\.168\./.test(item.address)) value += 8;
    else if (/^10\./.test(item.address)) value += 6;
    else if (/^172\.(1[6-9]|2\d|3[01])\./.test(item.address)) value += 4;
    return value;
  };
  return list.sort((a, b) => score(b) - score(a));
}

async function route(req, res) {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const { pathname } = url;
  res.setHeader('Referrer-Policy', 'same-origin');

  if (pathname === '/api/health' && req.method === 'GET') {
    json(res, 200, {
      ok: true,
      rooms: rooms.size,
      players: Array.from(rooms.values()).reduce((sum, r) => sum + r.players.length, 0),
      lan: getLanUrls(),
      uptime: process.uptime()
    });
    return;
  }

  if (pathname === '/api/create' && req.method === 'POST') {
    await handleCreate(req, res);
    return;
  }
  if (pathname === '/api/join' && req.method === 'POST') {
    await handleJoin(req, res);
    return;
  }
  if (pathname === '/api/resume' && req.method === 'POST') {
    await handleResume(req, res);
    return;
  }
  if (pathname === '/api/action' && req.method === 'POST') {
    await handleAction(req, res);
    return;
  }
  if (pathname === '/api/stream' && req.method === 'GET') {
    handleStream(req, res, url);
    return;
  }
  if (pathname.startsWith('/api/')) {
    json(res, 404, { ok: false, error: '接口不存在。' });
    return;
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    json(res, 405, { ok: false, error: '请求方法不允许。' });
    return;
  }
  serveStatic(req, res, pathname);
}

const server = http.createServer((req, res) => {
  route(req, res).catch((err) => {
    if (res.headersSent) {
      try {
        res.end();
      } catch (e) {
        void e;
      }
      return;
    }
    if (err instanceof HttpError) {
      json(res, err.status, { ok: false, error: err.message, code: err.code });
      return;
    }
    if (err instanceof Engine.GameError) {
      json(res, 400, { ok: false, error: err.message, code: err.code });
      return;
    }
    console.error('[server]', err);
    json(res, 500, { ok: false, error: '服务器内部错误。', code: 'SERVER' });
  });
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`端口 ${PORT} 已被占用，请设置环境变量 PORT 使用其他端口。`);
  } else {
    console.error(err);
  }
  process.exit(1);
});

server.listen(PORT, HOST, () => {
  const lan = getLanUrls();
  const line = '─'.repeat(58);
  console.log(`\n${line}`);
  console.log(`  ${D.BRAND} · 局域网大富翁`);
  console.log(`${line}`);
  console.log(`  本机访问   http://localhost:${PORT}`);
  lan.forEach((item) => {
    console.log(`  局域网     ${item.url}   (${item.name})`);
  });
  if (!lan.length) console.log('  未检测到可用的局域网 IPv4 地址。');
  console.log(`${line}`);
  console.log('  按 Ctrl+C 停止服务。\n');
});

const turnTimer = setInterval(() => {
  rooms.forEach((room) => {
    const game = room.game;
    if (!game || game.phase === 'ended') return;
    const seconds = Number(game.settings.turnSeconds) || 0;
    if (!seconds) return;
    const started = Number(game.turn.startedAt) || 0;
    if (Date.now() - started >= seconds * 1000) autoAct(room);
  });
}, 1000);
if (turnTimer.unref) turnTimer.unref();

const cleanup = setInterval(() => {
  const now = Date.now();
  rooms.forEach((room, code) => {
    const anyOnline = room.players.some((p) => p.online);
    const staleHours = room.phase === 'lobby' ? 12 : 24;
    if (!anyOnline && now - room.updatedAt > staleHours * 3600 * 1000) {
      room.clients.forEach((c) => {
        try {
          c.res.end();
        } catch (err) {
          void err;
        }
      });
      rooms.delete(code);
    }
  });
}, 30 * 60 * 1000);
if (cleanup.unref) cleanup.unref();

function shutdown() {
  console.log('\n正在关闭服务…');
  rooms.forEach((room) => {
    room.clients.forEach((c) => {
      try {
        c.res.end();
      } catch (err) {
        void err;
      }
    });
  });
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 1200).unref();
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

module.exports = { server, rooms, buildPublicState };