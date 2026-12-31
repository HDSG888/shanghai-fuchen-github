'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const Engine = require('./game/engine');
const BotAI = require('./game/ai');
const D = require('./public/data.js');
const { sendStatic } = require('./static-cache');

const PORT = Number(process.env.PORT) || 8787;
const HOST = process.env.HOST || '0.0.0.0';
// 房间数量上限：房主本机默认 500；云端托管实例通过 MAX_ROOMS 设为 10。
const MAX_ROOMS = Number(process.env.MAX_ROOMS) || 500;
const PUBLIC_DIR = path.join(__dirname, 'public');
// 云端部署时可选：对外访问地址（例如 https://game.example.com），用于生成邀请链接。
const PUBLIC_URL = String(process.env.PUBLIC_URL || '').trim().replace(/\/+$/, '');
// 房主端可选：云端中转站地址（例如 https://game.example.com）。
// 配置后，本机创建的房间会自动注册到中转站，远端玩家通过中转站加入；
// 游戏引擎、AI、计时器仍然只在本机运行。
const RELAY_URL = String(process.env.RELAY_URL || '').trim().replace(/\/+$/, '');
const VERSION = require('./package.json').version;
const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MAX_PLAYERS = 6;
const NAME_LIMIT = 12;
const AI_TAKEOVER_SUFFIX = ' AI托管中';
const AI_DIFFICULTY_VALUES = ['easy', 'standard'];
// 未解锁全人机权限的房间，若整局所有未破产玩家都由 AI 控制，最多保留 5 分钟。
const ALL_BOT_ROOM_TTL_MS = Math.max(500, Number(process.env.ALL_BOT_ROOM_TTL_MS) || 5 * 60 * 1000);

/** 房主端云端中转桥（仅在有 RELAY_URL 且作为主程序启动时创建）。 */
let relayBridge = null;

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

function activeRoomPlayers(room) {
  return room && Array.isArray(room.players) ? room.players.filter((p) => !p.isSpectator) : [];
}

function roomSpectators(room) {
  return room && Array.isArray(room.players) ? room.players.filter((p) => p.isSpectator) : [];
}

function cleanAiDifficulty(value) {
  const difficulty = String(value || 'standard');
  if (difficulty === 'simple') return 'easy';
  if (difficulty === 'hard' || difficulty === 'normal') return 'standard';
  return AI_DIFFICULTY_VALUES.includes(difficulty) ? difficulty : 'standard';
}

function nextBotName(room) {
  const used = new Set(room.players.map((player) => player.name));
  let index = 1;
  while (used.has(`人机${index}`)) index += 1;
  return `人机${index}`;
}

function makeBotPlayer(room) {
  const seat = nextSeat(room);
  const profile = firstFreeIcon(room);
  const name = nextBotName(room);
  return {
    id: randomId('b'),
    token: randomToken(),
    name,
    baseName: name,
    seat,
    iconId: profile.id,
    color: profile.color,
    emoji: profile.emoji,
    device: 'desktop',
    embedded: false,
    ready: true,
    online: true,
    isBot: true,
    isSpectator: false,
    aiManaged: false,
    aiManual: false,
    spectating: false,
    joinedAt: Date.now(),
    lastSeen: Date.now()
  };
}

function ensureBaseName(player) {
  if (player && !player.baseName) player.baseName = player.name;
  return player ? player.baseName : '';
}

function setPlayerName(room, player, name) {
  if (!player) return;
  ensureBaseName(player);
  player.name = name;
  if (room.game) {
    const gamePlayer = room.game.players.find((item) => item.id === player.id);
    if (gamePlayer) gamePlayer.name = name;
  }
}

function applyTakeoverName(room, player) {
  if (!player || player.isBot) return;
  ensureBaseName(player);
  setPlayerName(room, player, `${player.baseName}${AI_TAKEOVER_SUFFIX}`);
}

function restorePlayerName(room, player) {
  if (!player) return;
  ensureBaseName(player);
  setPlayerName(room, player, player.baseName);
}

function restoreHumanControl(room, player) {
  if (!room || !player || player.isBot || player.isSpectator || player.spectating) return false;
  if (!player.aiManaged || player.aiManual) return false;
  player.aiManaged = false;
  restorePlayerName(room, player);
  room.updatedAt = Date.now();
  return true;
}

function handPlayerToAi(room, player) {
  if (!room || !player || player.isBot || player.isSpectator || player.spectating) return false;
  if (!room.game || room.game.phase === 'ended') return false;
  if (!room.game.players.some((item) => item.id === player.id)) return false;
  if (player.aiManaged) return false;
  player.aiManaged = true;
  applyTakeoverName(room, player);
  room.updatedAt = Date.now();
  return true;
}

function aiControlled(room, playerId) {
  const player = room && room.players ? room.players.find((item) => item.id === playerId) : null;
  return Boolean(player && (player.isBot || player.aiManaged));
}

function aiDifficultyFor(room, playerId) {
  const player = room && room.players ? room.players.find((item) => item.id === playerId) : null;
  if (!player) return 'standard';
  if (player.isBot) return cleanAiDifficulty(room.aiDifficulty);
  if (player.aiManaged && player.spectating) return cleanAiDifficulty(room.aiDifficulty);
  return 'standard';
}

function activeGameActor(game) {
  if (!game || game.phase === 'ended') return null;
  if (game.phase === 'auction' && game.auction) return game.auction.turnId;
  if (game.pending) {
    if (game.pending.type === 'debt') return game.pending.debtorId || null;
    if (game.pending.playerId) return game.pending.playerId;
  }
  return game.turn ? game.turn.playerId : null;
}

function clientMeta(body) {
  const source = body && typeof body === 'object' ? body : {};
  return {
    device: source.device === 'mobile' ? 'mobile' : 'desktop',
    embedded: source.embedded === true
  };
}

function hashRoomPassword(password, salt) {
  return crypto.scryptSync(String(password), salt, 32).toString('hex');
}

function setRoomPassword(room, password) {
  const raw = String(password == null ? '' : password);
  if (!raw) {
    room.passwordSalt = null;
    room.passwordHash = null;
    return;
  }
  if (raw.length > 64) throw new HttpError(400, '房间密码过长（最多 64 位）。', 'PASSWORD_TOO_LONG');
  room.passwordSalt = crypto.randomBytes(16).toString('hex');
  room.passwordHash = hashRoomPassword(raw, room.passwordSalt);
}

function roomPasswordMatches(room, password) {
  if (!room || !room.passwordHash) return true;
  const raw = password == null ? '' : String(password);
  if (!raw) return false;
  const salt = room.passwordSalt || '';
  const expected = Buffer.from(room.passwordHash, 'hex');
  const actual = Buffer.from(hashRoomPassword(raw, salt), 'hex');
  return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
}

function createRoom(hostName, client, options) {
  const code = roomCode();
  const profile = SEAT_PROFILES[0];
  const meta = clientMeta(client);
  const host = {
    id: randomId('p'),
    token: randomToken(),
    name: cleanName(hostName, '房主'),
    baseName: cleanName(hostName, '房主'),
    seat: 0,
    iconId: profile.id,
    color: profile.color,
    emoji: profile.emoji,
    device: meta.device,
    embedded: meta.embedded,
    ready: false,
    online: false,
    isBot: false,
    isSpectator: false,
    aiManaged: false,
    aiManual: false,
    spectating: false,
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
    aiDifficulty: 'standard',
    allowAllBots: false,
    allBotsMode: false,
    allBotSince: 0,
    isPublic: true,
    passwordSalt: null,
    passwordHash: null,
    botTradeAttempts: new Map(),
    createdAt: Date.now(),
    updatedAt: Date.now(),
    clients: new Set(),
    connectionCounts: new Map(),
    offlineTimers: new Map()
  };
  if (options && options.password) setRoomPassword(room, options.password);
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
  let changed = restoreHumanControl(room, player);
  if (!player.online) {
    player.online = true;
    player.lastSeen = Date.now();
    room.updatedAt = Date.now();
    changed = true;
  }
  if (changed) broadcast(room);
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
    handPlayerToAi(room, player);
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
    const active = activeRoomPlayers(room);
    const nextHost = active.find((p) => p.online) || active[0];
    room.hostId = nextHost ? nextHost.id : null;
  }
  if (!room.players.length) {
    dropRoomRecord(room);
  }
  return removed;
}

function publicLobbyPlayers(room) {
  return activeRoomPlayers(room)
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
      isBot: Boolean(p.isBot),
      aiManaged: Boolean(p.aiManaged),
      spectating: Boolean(p.spectating),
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
        isBot: Boolean(lobbyPlayer && lobbyPlayer.isBot),
        aiManaged: Boolean(lobbyPlayer && lobbyPlayer.aiManaged),
        spectating: Boolean(lobbyPlayer && lobbyPlayer.spectating),
        isHost: p.id === room.hostId
      };
    });
  } else {
    players = publicLobbyPlayers(room);
  }
  const activePlayers = activeRoomPlayers(room);
  return {
    code: room.code,
    hostId: room.hostId,
    phase: room.phase,
    settings: room.settings,
    players,
    spectators: roomSpectators(room).map((spectator) => ({
      id: spectator.id,
      name: spectator.name,
      online: Boolean(spectator.online),
      isSpectator: true
    })),
    game,
    chat: room.chat || [],
    aiDifficulty: cleanAiDifficulty(room.aiDifficulty),
    allowAllBots: Boolean(room.allowAllBots),
    allBotsMode: Boolean(room.allBotsMode),
    isPublic: room.isPublic !== false,
    hasPassword: Boolean(room.passwordHash),
    serverTime: Date.now(),
    canStart:
      room.phase === 'lobby' &&
      activePlayers.length >= 2 &&
      activePlayers.every((p) => p.online && p.ready),
    canStartAllBots:
      room.phase === 'lobby' &&
      Boolean(room.allowAllBots) &&
      activePlayers.length >= 2 &&
      activePlayers.some((p) => p.isBot)
  };
}

/**
 * Public room summary for the online room list. Never includes tokens,
 * player ids or anything that is not already visible at the table.
 */
function publicRoomSummary(room) {
  if (!room) return null;
  const active = activeRoomPlayers(room);
  const limit = Math.min(MAX_PLAYERS, maxPlayersFor(room));
  const preset = D.BOARD_PRESETS[room.settings.boardSize] || D.BOARD_PRESETS.large;
  const host = room.players.find((p) => p.id === room.hostId) || null;
  return {
    code: room.code,
    hostName: host ? host.name : '',
    phase: room.phase,
    players: active.length,
    maxPlayers: limit,
    onlinePlayers: active.filter((p) => p.isBot || p.online).length,
    botPlayers: active.filter((p) => p.isBot).length,
    spectators: roomSpectators(room).filter((s) => s.online).length,
    boardSize: room.settings.boardSize,
    boardName: preset.name,
    tiles: preset.tiles,
    hasPassword: Boolean(room.passwordHash),
    round: room.game && Number(room.game.round) ? Number(room.game.round) : 0,
    turnSeconds: room.settings.turnSeconds || 0,
    winMode: room.settings.winMode,
    joinable: room.phase === 'lobby' && active.length < limit,
    spectatable: true,
    isPublic: room.isPublic !== false,
    createdAt: room.createdAt,
    updatedAt: room.updatedAt
  };
}

function publicRoomList() {
  const list = [];
  rooms.forEach((room) => {
    if (room.isPublic === false) return;
    if (room.phase === 'ended') return;
    const summary = publicRoomSummary(room);
    if (summary) list.push(summary);
  });
  const rank = (item) => (item.phase === 'lobby' ? 0 : 1);
  list.sort((a, b) => rank(a) - rank(b) || (b.updatedAt || 0) - (a.updatedAt || 0));
  return list;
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

function performBotAction(room, playerId, action, payload) {
  const game = room.game;
  if (!game || game.phase === 'ended') return false;
  try {
    Engine.perform(game, playerId, action, payload || {}, rng);
    room.updatedAt = Date.now();
    syncRoomPhase(room);
    if (room.phase === 'ended' && !game.endedAt) game.endedAt = Date.now();
    if (game.phase !== 'ended' && game.turn && game.turn.playerId === playerId) {
      game.turn.startedAt = Date.now();
    }
    broadcast(room);
    return true;
  } catch (err) {
    return false;
  }
}

function fallbackBotAction(game, playerId) {
  if (!game) return null;
  if (game.pending) {
    if (game.pending.type === 'purchase') return { action: 'decline', payload: {} };
    if (game.pending.type === 'upgrade') return { action: 'skipUpgrade', payload: {} };
    if (game.pending.type === 'card') {
      return { action: game.pending.revealed ? 'cardAck' : 'cardReveal', payload: {} };
    }
    if (game.pending.type === 'rent') return { action: 'payRent', payload: {} };
    if (game.pending.type === 'debt') return { action: 'bankrupt', payload: {} };
    return null;
  }
  if (game.phase === 'awaitRoll') return { action: 'roll', payload: {} };
  if (game.phase === 'awaitEnd') return { action: 'endTurn', payload: {} };
  return null;
}

function botTradeResponseStep(room) {
  const game = room.game;
  if (!game || game.phase === 'ended') return false;
  const candidates = game.players.filter((player) => !player.bankrupt && aiControlled(room, player.id));
  for (const player of candidates) {
    const choice = BotAI.chooseTradeResponse(game, player.id, aiDifficultyFor(room, player.id));
    if (!choice) continue;
    if (performBotAction(room, player.id, choice.action, choice.payload)) return true;
    if (choice.action === 'tradeAccept') {
      const fallback = { action: 'tradeReject', payload: { id: choice.payload.id } };
      if (performBotAction(room, player.id, fallback.action, fallback.payload)) return true;
    }
  }
  return false;
}

function botProposalStep(room) {
  const game = room.game;
  if (!game || game.phase !== 'awaitEnd' || game.pending || game.auction) return false;
  const actor = game.turn && game.turn.playerId;
  if (!actor || !aiControlled(room, actor)) return false;
  const difficulty = aiDifficultyFor(room, actor);
  const cfg = BotAI.configFor(difficulty);
  if (!cfg.proposalInterval) return false;
  const last = room.botTradeAttempts.get(actor) || {};
  if (cfg.proposalInterval === 'round' && last.round === game.round) return false;
  if (cfg.proposalInterval === 'turn' && last.turn === game.turnCount) return false;
  room.botTradeAttempts.set(actor, {
    round: game.round,
    turn: game.turnCount
  });
  const choice = BotAI.chooseTradeProposal(game, actor, difficulty);
  if (!choice) return false;
  return performBotAction(room, actor, choice.action, choice.payload);
}

function botRentFreeStep(room) {
  const game = room && room.game;
  if (!game || game.phase !== 'awaitRoll') return false;
  if (game.settings.rentFreeEnabled === false) return false;
  if (game.players.length < 3 || game.settings.winMode !== 'survival') return false;
  const actorId = activeGameActor(game);
  if (!actorId || !aiControlled(room, actorId)) return false;
  if (aiDifficultyFor(room, actorId) !== 'standard') return false;
  const actor = game.players.find((p) => p.id === actorId);
  if (!actor || actor.bankrupt) return false;
  const active = game.players.filter((p) => !p.bankrupt);
  if (active.length < 3) return false;
  const leader = active.slice().sort((a, b) => Engine.totalAssets(game, b) - Engine.totalAssets(game, a))[0];
  if (!leader) return false;
  const current = (game.rentFree && Array.isArray(game.rentFree[actorId])) ? game.rentFree[actorId] : [];
  if (current.length) {
    const targetId = current[0];
    const target = active.find((p) => p.id === targetId);
    if (target && target.id !== leader.id) return false;
    return performBotAction(room, actorId, 'rentFree', { targetId, enabled: false });
  }
  if (actor.id === leader.id) return false;
  const actorWorth = Engine.totalAssets(game, actor);
  const candidates = active
    .filter((p) => p.id !== actor.id && p.id !== leader.id && Engine.totalAssets(game, p) < actorWorth)
    .sort((a, b) => Engine.totalAssets(game, a) - Engine.totalAssets(game, b));
  if (!candidates.length) return false;
  return performBotAction(room, actorId, 'rentFree', { targetId: candidates[0].id, enabled: true });
}

function botActionStep(room) {
  const game = room.game;
  if (!game || game.phase === 'ended') return false;
  const actor = activeGameActor(game);
  if (!actor || !aiControlled(room, actor)) return false;
  const difficulty = aiDifficultyFor(room, actor);
  const choice = BotAI.chooseAction(game, actor, difficulty);
  if (choice && performBotAction(room, actor, choice.action, choice.payload)) return true;
  const fallback = fallbackBotAction(game, actor);
  if (fallback && performBotAction(room, actor, fallback.action, fallback.payload)) return true;
  return false;
}

function stepBotRoom(room) {
  if (!room || !room.game || room.phase !== 'playing' || room.game.phase === 'ended') return;
  if (!room.game.players.some((player) => !player.bankrupt && aiControlled(room, player.id))) return;
  if (botTradeResponseStep(room)) return;
  if (botProposalStep(room)) return;
  if (botRentFreeStep(room)) return;
  botActionStep(room);
}

function isAllAiBattleRoom(room) {
  if (!room || room.phase !== 'playing' || !room.game || room.game.phase === 'ended') return false;
  const alive = room.game.players.filter((player) => !player.bankrupt);
  if (!alive.length) return false;
  return alive.every((player) => aiControlled(room, player.id));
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
  dropRoomRecord(room);
}

/** 房间从本机移除时，同时通知云端中转站下线，并停掉对应轮询。 */
function dropRoomRecord(room) {
  if (!room) return;
  if (relayBridge) relayBridge.unpublish(room);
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
  restoreHumanControl(room, player);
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

function startGame(room, options) {
  if (room.phase !== 'lobby') throw new HttpError(400, '游戏已经开始。');
  const allBots = Boolean(options && options.allBots);
  const active = activeRoomPlayers(room);
  if (allBots) {
    if (!room.allowAllBots) throw new HttpError(400, '该房间尚未允许全人机观战。', 'ALL_BOTS_LOCKED');
    if (!active.some((p) => p.isBot)) {
      throw new HttpError(400, '全人机观战至少需要添加一名人机玩家。', 'NEED_BOT');
    }
  }
  if (active.length < 2) throw new HttpError(400, '至少需要 2 名玩家才能开始。');
  const limit = Math.min(MAX_PLAYERS, maxPlayersFor(room));
  if (active.length > limit) throw new HttpError(400, `当前棋盘最多 ${limit} 名玩家。`);
  if (!allBots) {
    const offline = active.filter((p) => !p.online);
    if (offline.length) throw new HttpError(400, `${offline.map((p) => p.name).join('、')} 尚未连接。`);
    const notReady = active.filter((p) => !p.ready);
    if (notReady.length) throw new HttpError(400, `${notReady.map((p) => p.name).join('、')} 还未准备。`);
  }
  active.forEach((p) => {
    if (p.isBot) {
      p.online = true;
      p.ready = true;
      p.aiManaged = false;
      p.aiManual = false;
      p.spectating = false;
      return;
    }
    if (allBots) {
      p.aiManaged = true;
      p.aiManual = true;
      p.spectating = true;
      applyTakeoverName(room, p);
    } else {
      p.aiManaged = false;
      p.aiManual = false;
      p.spectating = false;
      restorePlayerName(room, p);
    }
  });
  room.allBotsMode = allBots;
  room.allBotSince = 0;
  room.botTradeAttempts = new Map();

  room.game = Engine.createGame(
    {
      players: active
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
  room.lastBotTick = Date.now();
  room.updatedAt = Date.now();
}

function removeRoomIfEmpty(room) {
  if (room && !room.players.length) {
    dropRoomRecord(room);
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
    if (activeRoomPlayers(room).length > preset.maxPlayers) {
      throw new HttpError(400, `${preset.name}最多 ${preset.maxPlayers} 人，请先移除多余玩家。`, 'TOO_MANY_PLAYERS');
    }
    room.settings = next;
    room.updatedAt = Date.now();
    return;
  }

  if (action === 'lobby.aiDifficulty') {
    if (room.phase !== 'lobby') throw new HttpError(400, '游戏已经开始。');
    requireHost(room, player);
    room.aiDifficulty = cleanAiDifficulty(payload && payload.difficulty);
    room.updatedAt = Date.now();
    return;
  }

  if (action === 'lobby.public') {
    requireHost(room, player);
    const visible = !(payload && (payload.public === false || payload.public === 'false'));
    room.isPublic = visible;
    room.updatedAt = Date.now();
    return;
  }

  if (action === 'lobby.addBot') {
    if (room.phase !== 'lobby') throw new HttpError(400, '游戏已经开始。');
    requireHost(room, player);
    const limit = Math.min(MAX_PLAYERS, maxPlayersFor(room));
    if (activeRoomPlayers(room).length >= limit) {
      throw new HttpError(400, `当前棋盘最多 ${limit} 名玩家。`, 'FULL');
    }
    const bot = makeBotPlayer(room);
    room.players.push(bot);
    room.updatedAt = Date.now();
    return;
  }

  if (action === 'lobby.unlockAllBots') {
    if (room.phase !== 'lobby') throw new HttpError(400, '游戏已经开始。');
    requireHost(room, player);
    room.allowAllBots = true;
    room.updatedAt = Date.now();
    return;
  }

  if (action === 'lobby.startAllBots') {
    requireHost(room, player);
    startGame(room, { allBots: true });
    return;
  }

  if (action === 'lobby.icon') {
    if (room.phase !== 'lobby') throw new HttpError(400, '游戏已经开始。');
    const iconId = String((payload && payload.iconId) || '');
    const icon = SEAT_PROFILES.find((item) => item.id === iconId);
    if (!icon) throw new HttpError(400, '图标不存在。', 'BAD_ICON');
    const holder = activeRoomPlayers(room).find((p) => p.id !== player.id && p.iconId === iconId);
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

  if (action === 'lobby.spectate') {
    if (room.phase !== 'lobby') throw new HttpError(400, '游戏已经开始，不能再转为观战。');
    const active = activeRoomPlayers(room);
    if (active.length <= 1) throw new HttpError(400, '至少需要保留一名玩家。', 'NEED_PLAYER');
    if (room.hostId === player.id) {
      const nextHost = active.find((p) => p.id !== player.id && p.online) || active.find((p) => p.id !== player.id);
      if (!nextHost) throw new HttpError(400, '找不到可以接任房主的玩家。', 'NEED_HOST');
      room.hostId = nextHost.id;
    }
    player.isSpectator = true;
    player.seat = null;
    player.iconId = null;
    player.color = null;
    player.emoji = null;
    player.ready = false;
    player.aiManaged = false;
    player.aiManual = false;
    player.spectating = false;
    room.updatedAt = Date.now();
    return;
  }

  if (action === 'lobby.leave') {
    if (player.isSpectator) {
      removePlayerFromRoom(room, player.id);
      kickConnections(room, player.id, '你已离开房间。');
      room.updatedAt = Date.now();
      removeRoomIfEmpty(room);
      return;
    }
    if (room.phase !== 'lobby' && room.phase !== 'ended') throw new HttpError(400, '游戏中不能直接离开，请完成本局。');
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
    room.allBotsMode = false;
    room.botTradeAttempts = new Map();
    activeRoomPlayers(room).forEach((p) => {
      if (p.isBot) {
        p.ready = true;
        p.online = true;
        p.aiManaged = false;
        p.aiManual = false;
        p.spectating = false;
        return;
      }
      p.ready = false;
      p.online = room.connectionCounts.get(p.id) > 0;
      p.aiManaged = false;
      p.aiManual = false;
      p.spectating = false;
      restorePlayerName(room, p);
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
  if (player.isBot || player.isSpectator || player.aiManaged || player.spectating) {
    throw new HttpError(400, '当前座位由 AI 操作，或你正在观战。', 'AI_CONTROLLED');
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

  if (player.isSpectator && action !== 'chat.send' && action !== 'lobby.leave') {
    throw new HttpError(403, '观战者只能聊天和离开房间。', 'SPECTATOR_ONLY');
  }

  if (action === 'ai.takeover') {
    if (!room.game || room.game.phase === 'ended') throw new HttpError(400, '当前没有进行中的对局。');
    if (player.isBot || player.isSpectator || player.spectating) {
      throw new HttpError(403, '当前身份不能主动托管。', 'BAD_ACTOR');
    }
    const gamePlayer = room.game.players.find((p) => p.id === player.id);
    if (!gamePlayer || gamePlayer.bankrupt) throw new HttpError(400, '你已经出局，不能托管。');
    player.aiManaged = true;
    player.aiManual = true;
    applyTakeoverName(room, player);
    room.updatedAt = Date.now();
    broadcast(room);
    json(res, 200, { ok: true, state: buildPublicState(room), playerId: player.id });
    return;
  }

  if (action === 'ai.resume') {
    if (player.isBot || player.isSpectator || player.spectating) {
      throw new HttpError(403, '当前身份不能收回操作。', 'BAD_ACTOR');
    }
    if (player.aiManaged) {
      player.aiManaged = false;
      player.aiManual = false;
      restorePlayerName(room, player);
      room.updatedAt = Date.now();
      broadcast(room);
    }
    json(res, 200, { ok: true, state: buildPublicState(room), playerId: player.id });
    return;
  }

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
  if (rooms.size >= MAX_ROOMS) {
    const message = MAX_ROOMS <= 50
      ? `云端房已满（最多 ${MAX_ROOMS} 间），请稍后再试。`
      : `服务器房间数量已达上限（${MAX_ROOMS} 间）。`;
    throw new HttpError(503, message, 'ROOMS_FULL');
  }
  const wantsPassword = body.access === 'password';
  const password = wantsPassword ? String(body.password == null ? '' : body.password) : '';
  if (wantsPassword && !password) {
    throw new HttpError(400, '请输入房间密码。', 'NEED_PASSWORD');
  }
  if (wantsPassword && password.length > 64) {
    throw new HttpError(400, '房间密码过长（最多 64 位）。', 'PASSWORD_TOO_LONG');
  }
  const { room, player } = createRoom(body.name, body, { password });
  room.updatedAt = Date.now();
  json(res, 200, {
    ok: true,
    code: room.code,
    token: player.token,
    playerId: player.id,
    state: buildPublicState(room)
  });
  if (relayBridge) setImmediate(() => relayBridge.publish(room));
}

async function handleJoin(req, res) {
  const body = await readBody(req);
  const room = getRoom(body.code);
  if (!room) throw new HttpError(404, '房间不存在，请检查房间号。', 'NO_ROOM');
  if (room.passwordHash && !roomPasswordMatches(room, body.password)) {
    const empty = body.password == null || body.password === '';
    throw new HttpError(401, empty ? '该房间需要密码。' : '房间密码不正确。', empty ? 'PASSWORD_REQUIRED' : 'WRONG_PASSWORD');
  }
  const wantsSpectate = Boolean(body.spectate) || room.phase !== 'lobby';
  if (wantsSpectate) {
    const meta = clientMeta(body);
    const spectator = {
      id: randomId('v'),
      token: randomToken(),
      name: cleanName(body.name, '观战者'),
      seat: null,
      iconId: null,
      color: null,
      emoji: null,
      device: meta.device,
      embedded: meta.embedded,
      ready: false,
      online: false,
      isBot: false,
      isSpectator: true,
      aiManaged: false,
      aiManual: false,
      spectating: false,
      joinedAt: Date.now(),
      lastSeen: Date.now()
    };
    room.players.push(spectator);
    room.updatedAt = Date.now();
    broadcast(room);
    json(res, 200, {
      ok: true,
      code: room.code,
      token: spectator.token,
      playerId: spectator.id,
      role: 'spectator',
      state: buildPublicState(room)
    });
    return;
  }
  const limit = Math.min(MAX_PLAYERS, maxPlayersFor(room));
  if (activeRoomPlayers(room).length >= limit) throw new HttpError(400, `当前棋盘最多 ${limit} 人，房间已满。`, 'FULL');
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
    isBot: false,
    isSpectator: false,
    aiManaged: false,
    aiManual: false,
    spectating: false,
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
  restoreHumanControl(room, player);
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
    sendStatic(
      req,
      res,
      filePath,
      stat,
      MIME[ext] || 'application/octet-stream',
      noCache ? 'no-cache' : 'public, max-age=300'
    ).catch(() => {
      if (!res.headersSent) json(res, 500, { ok: false, error: '读取静态资源失败。' });
      else {
        try { res.destroy(); } catch (e) { void e; }
      }
    });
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

  if (pathname === '/api/health') {
    // 门户页需要从公网页面探测本机是否正在运行本地游戏服务。
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Private-Network', 'true');
    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Methods': 'GET, OPTIONS',
        'Access-Control-Allow-Headers': 'content-type',
        'Access-Control-Max-Age': '600'
      });
      res.end();
      return;
    }
    if (req.method !== 'GET') {
      json(res, 405, { ok: false, error: '请求方法不允许。' });
      return;
    }
    json(res, 200, {
      ok: true,
      mode: 'host',
      version: VERSION,
      rooms: rooms.size,
      players: Array.from(rooms.values()).reduce((sum, r) => sum + r.players.length, 0),
      lan: getLanUrls(),
      relayUrl: RELAY_URL || null,
      // 本机开了中转时，邀请链接默认指向云端入口，远端玩家才能加入。
      publicUrl: PUBLIC_URL || RELAY_URL || null,
      uptime: process.uptime()
    });
    return;
  }

  if (pathname === '/api/internal/stats' && req.method === 'GET') {
    const list = Array.from(rooms.values());
    json(res, 200, {
      ok: true,
      pid: process.pid,
      rooms: rooms.size,
      active: list.filter((room) => room.phase !== 'ended').length,
      clients: list.reduce((sum, room) => sum + (room.clients ? room.clients.size : 0), 0),
      uptime: process.uptime()
    });
    return;
  }

  if (pathname === '/api/client-error' && req.method === 'POST') {
    // 房主本机页面也接受前端错误上报，仅写本机控制台，方便排查。
    try {
      const body = await readBody(req);
      const entry = {
        at: new Date().toISOString(),
        room: String(body.room || '').slice(0, 12),
        message: String(body.message || '').slice(0, 500),
        source: String(body.source || '').slice(0, 300),
        line: Number(body.line) || 0,
        col: Number(body.col) || 0,
        stack: String(body.stack || '').slice(0, 1500)
      };
      console.error('[client-error]', JSON.stringify(entry));
    } catch (err) {
      void err;
    }
    json(res, 200, { ok: true });
    return;
  }

  if (pathname === '/api/rooms' && req.method === 'GET') {
    const list = publicRoomList();
    json(res, 200, { ok: true, rooms: list, total: list.length, serverTime: Date.now() });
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

// 回合制操作之间可能停顿超过 Node 默认 5 秒 keep-alive；
// 延长空闲连接寿命，避免下一次操作重新经历 TCP 建连（跨洋链路约多 300ms）。
server.keepAliveTimeout = 65000;
server.headersTimeout = 70000;

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`端口 ${PORT} 已被占用，请设置环境变量 PORT 使用其他端口。`);
  } else {
    console.error(err);
  }
  process.exit(1);
});

if (require.main === module) {
  server.listen(PORT, HOST, () => {
    const lan = getLanUrls();
    const line = '─'.repeat(58);
    console.log(`\n${line}`);
    console.log(`  ${D.BRAND} · 联机大富翁  v${VERSION}`);
    console.log(`${line}`);
    console.log(`  本机访问   http://localhost:${PORT}`);
    if (PUBLIC_URL) console.log(`  公网访问   ${PUBLIC_URL}`);
    if (RELAY_URL) {
      const RelayBridge = require('./relay-bridge');
      relayBridge = RelayBridge.createRelayBridge({
        relayUrl: RELAY_URL,
        port: PORT,
        roomInfo: publicRoomSummary,
        log: (message) => console.log(`  [云端中转] ${message}`)
      });
      console.log(`  云端中转   ${RELAY_URL}（开房后自动上线；游戏仍在本机运行）`);
    }
    lan.forEach((item) => {
      console.log(`  局域网     ${item.url}   (${item.name})`);
    });
    if (!lan.length) console.log('  未检测到可用的局域网 IPv4 地址。');
    console.log(`${line}`);
    console.log('  按 Ctrl+C 停止服务。\n');
  });
}

const AI_SPEED_DELAY = { fast: 800, standard: 1400, realistic: 2100 };
const botTimer = setInterval(() => {
  const now = Date.now();
  rooms.forEach((room) => {
    if (!room.game || room.phase !== 'playing' || room.game.phase === 'ended') {
      room.allBotSince = 0;
      return;
    }
    if (room.allowAllBots || !isAllAiBattleRoom(room)) {
      room.allBotSince = 0;
    } else if (!room.allBotSince) {
      room.allBotSince = now;
    } else if (now - room.allBotSince >= ALL_BOT_ROOM_TTL_MS) {
      const minutes = Math.max(1, Math.round(ALL_BOT_ROOM_TTL_MS / 60000));
      console.log(`[room] all-bot timeout code=${room.code} ttlMs=${ALL_BOT_ROOM_TTL_MS}`);
      closeRoom(room, `全人机对局无人操作超过 ${minutes} 分钟，房间已自动关闭。`);
      return;
    }
    const speed = (room.game.settings && room.game.settings.aiSpeed) || 'standard';
    const delay = AI_SPEED_DELAY[speed] || AI_SPEED_DELAY.standard;
    if (now - (room.lastBotTick || 0) < delay) return;
    room.lastBotTick = now;
    stepBotRoom(room);
  });
}, 100);
if (botTimer.unref) botTimer.unref();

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
    const anyOnline = room.players.some((p) => !p.isBot && p.online);
    const staleHours = room.phase === 'lobby' ? 12 : 24;
    if (!anyOnline && now - room.updatedAt > staleHours * 3600 * 1000) {
      room.clients.forEach((c) => {
        try {
          c.res.end();
        } catch (err) {
          void err;
        }
      });
      dropRoomRecord(room);
    }
  });
}, 30 * 60 * 1000);
if (cleanup.unref) cleanup.unref();

function shutdown() {
  console.log('\n正在关闭服务…');
  if (relayBridge) relayBridge.shutdown();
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

module.exports = { server, rooms, buildPublicState, publicRoomSummary, publicRoomList };
