'use strict';

/**
 * 商海浮沉 · 云端入口（新加坡）
 *
 * 这个进程是云端统一入口，负责：
 *  1. 门户页 / 下载页 / 游戏前台页面（/play）的静态资源；
 *  2. 密钥解锁（云端游玩）与 HttpOnly Cookie；
 *  3. 在需要时启动内部“云端游戏进程”（server.js，127.0.0.1:CLOUD_GAME_PORT，最多 20 间房），
 *     并把云端房的 /api/create、/api/join、/api/resume、/api/action、/api/stream 代理给它；
 *  4. 房主电脑上线的中转房（cloud-key 之外、无需密钥）：目录登记（最多 50 间活跃房）与长轮询转发；
 *  5. 合并两类房间的在线房间列表；
 *  6. 空闲降载：云端游戏进程没有活跃房间时自动停止，下次需要时懒启动；
 *  7. 结构化日志：/opt/shanghai-fuchen/logs/gateway-YYYY-MM-DD.log（JSON 行，保留 14 天）。
 *
 * 两类房间在界面上都叫“云端房”，不区分来源。
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawn } = require('child_process');
const { sendStatic } = require('./static-cache');

const VERSION = require('./package.json').version;
const PORT = Number(process.env.PORT) || 8787;
const HOST = process.env.HOST || '0.0.0.0';
const PUBLIC_URL = String(process.env.PUBLIC_URL || '').trim().replace(/\/+$/, '');
const PUBLIC_DIR = path.join(__dirname, 'public');

// 内部云端游戏进程（server.js）
const CLOUD_GAME_PORT = Number(process.env.CLOUD_GAME_PORT) || 28335;
const MAX_CLOUD_ROOMS = Number(process.env.MAX_CLOUD_ROOMS) || 20;
const MAX_RELAY_ROOMS = Number(process.env.MAX_RELAY_ROOMS) || 50;
// 临时开关：设为 0 时云端开房免密钥；密钥文件、解锁接口与 Cookie 校验逻辑仍保留。
const CLOUD_KEY_REQUIRED = !/^(0|false|off|no)$/i.test(String(process.env.CLOUD_KEY_REQUIRED ?? '1').trim());
const CLOUD_IDLE_MS = (Number(process.env.CLOUD_IDLE_MINUTES) || 10) * 60 * 1000;
const CLOUD_IDLE_CHECK_MS = Number(process.env.CLOUD_IDLE_CHECK_MS) || 30000;

// 密钥 / 日志
const KEY_FILE = process.env.CLOUD_KEY_FILE || path.join(__dirname, 'cloud-key.txt');
const LOG_DIR = process.env.CLOUD_LOG_DIR || path.join(__dirname, 'logs');
const COOKIE_NAME = 'sfc_cloud';
const COOKIE_MAX_AGE = 12 * 60 * 60;

const HOST_STALE_MS = 45000;
const POLL_TIMEOUT_MS = 20000;
const REQUEST_TIMEOUT_MS = 25000;
const CODE_RE = /^[A-Z0-9]{4,12}$/;
const KEY_RE = /^[a-f0-9]{16,128}$/;
const LOG_KEEP_DAYS = 14;
const GITHUB_REPO = process.env.GITHUB_REPO || 'HDSG888/shanghai-fuchen-github';
let downloadsCache = { at: 0, data: null };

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

/* ------------------------------------------------------------------ */
/* 结构化日志                                                          */
/* ------------------------------------------------------------------ */

try {
  fs.mkdirSync(LOG_DIR, { recursive: true });
} catch (err) {
  void err;
}

function localDateKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function log(level, event, fields) {
  const entry = { ts: new Date().toISOString(), level, event };
  if (fields && typeof fields === 'object') {
    for (const key of Object.keys(fields)) {
      const value = fields[key];
      if (value === undefined || value === null || value === '') continue;
      entry[key] = typeof value === 'string' ? value.slice(0, 600) : value;
    }
  }
  let line;
  try {
    line = JSON.stringify(entry);
  } catch (err) {
    line = JSON.stringify({ ts: entry.ts, level, event });
  }
  try {
    fs.appendFile(path.join(LOG_DIR, `gateway-${localDateKey(new Date())}.log`), `${line}\n`, () => {});
  } catch (err) {
    void err;
  }
  if (level === 'error' || level === 'warn') {
    try {
      console.log(`[${level}] ${event}${fields ? ` ${JSON.stringify(fields)}` : ''}`);
    } catch (err) {
      void err;
    }
  }
}

function cleanupLogs() {
  const cutoff = Date.now() - LOG_KEEP_DAYS * 24 * 3600 * 1000;
  try {
    for (const name of fs.readdirSync(LOG_DIR)) {
      if (!name.endsWith('.log')) continue;
      const file = path.join(LOG_DIR, name);
      try {
        if (fs.statSync(file).mtimeMs < cutoff) fs.unlinkSync(file);
      } catch (err) {
        void err;
      }
    }
  } catch (err) {
    void err;
  }
}

function compareVersions(a, b) {
  const pa = String(a).split('.').map(Number);
  const pb = String(b).split('.').map(Number);
  for (let i = 0; i < 3; i += 1) {
    const x = pa[i] || 0;
    const y = pb[i] || 0;
    if (x !== y) return x - y;
  }
  return 0;
}

/** 由服务器向 GitHub Releases 拉取下载链接（10 分钟缓存），下载本身仍走 GitHub。 */
async function handleDownloads(req, res) {
  const now = Date.now();
  if (!downloadsCache.data || now - downloadsCache.at > 10 * 60 * 1000) {
    try {
      const response = await fetchWithTimeout(`https://api.github.com/repos/${GITHUB_REPO}/releases?per_page=30`, {
        headers: { 'User-Agent': 'shanghai-fuchen-gateway', Accept: 'application/vnd.github+json' }
      }, 6000);
      if (response.ok) {
        const data = await response.json();
        if (Array.isArray(data)) downloadsCache = { at: now, data };
      } else {
        log('warn', 'downloads.fetch_failed', { status: response.status });
      }
    } catch (err) {
      log('warn', 'downloads.fetch_failed', { message: err.message });
    }
  }
  const releases = downloadsCache.data || [];
  let lan = null;
  let cloud = null;
  for (const release of releases) {
    for (const asset of (release.assets || [])) {
      const assetName = String(asset.name || '');
      if (/^shanghai-fuchen-v3\.9\.9\.zip$/i.test(assetName)) {
        lan = {
          name: assetName,
          url: asset.browser_download_url,
          size: asset.size,
          tag: release.tag_name,
          releaseUrl: release.html_url
        };
      }
      const matched = assetName.match(/^shanghai-fuchen-v(\d+\.\d+\.\d+)\.zip$/i);
      if (matched && /^4\./.test(matched[1])) {
        if (!cloud || compareVersions(matched[1], cloud.version) > 0) {
          cloud = {
            version: matched[1],
            name: assetName,
            url: asset.browser_download_url,
            size: asset.size,
            tag: release.tag_name,
            releaseUrl: release.html_url
          };
        }
      }
    }
  }
  json(res, 200, {
    ok: true,
    lan,
    cloud,
    releasesUrl: `https://github.com/${GITHUB_REPO}/releases`,
    cachedAt: downloadsCache.at || 0
  });
}

/* ------------------------------------------------------------------ */
/* 基础状态 / 工具                                                     */
/* ------------------------------------------------------------------ */

/** code -> { code, key, info, queue:[], waiter, lastSeen, registeredAt } */
const hosts = new Map();
/** request id -> { id, hostCode, res, kind:'http'|'sse', timer, done, room, path } */
const pending = new Map();
let seq = 0;

const unlockFailures = new Map();
let cloudGameChild = null;
let cloudGameStarting = null;
let cloudGameRequests = 0;
let cloudGameIdleSince = 0;
let cloudGameLastUsed = 0;

class HttpError extends Error {
  constructor(status, message, code) {
    super(message);
    this.status = status;
    this.code = code || 'HTTP_ERROR';
  }
}

function json(res, status, payload) {
  if (res.writableEnded) return;
  if (status >= 400) {
    log('warn', 'http.error', {
      status,
      method: res._logMethod,
      path: res._logPath,
      room: res._logRoom,
      code: payload && payload.code,
      error: payload && payload.error
    });
  }
  const body = JSON.stringify(payload);
  try {
    res.writeHead(status, {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Length': Buffer.byteLength(body),
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff'
    });
    res.end(body);
  } catch (err) {
    try { res.end(); } catch (e) { void e; }
  }
}

function readRaw(req, limit) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) {
        reject(new HttpError(413, '请求体过大。', 'BODY_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

async function readJson(req, limit) {
  const raw = await readRaw(req, limit || 256 * 1024);
  if (!raw) return {};
  try {
    const data = JSON.parse(raw);
    return data && typeof data === 'object' ? data : {};
  } catch (err) {
    throw new HttpError(400, '请求格式不正确。');
  }
}

function toNum(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function toStr(value, max) {
  return String(value == null ? '' : value).slice(0, max || 80);
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchWithTimeout(url, options, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs || 1500);
  try {
    return await fetch(url, { ...(options || {}), signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

/* ------------------------------------------------------------------ */
/* 密钥 / Cookie / 云端游戏进程                                       */
/* ------------------------------------------------------------------ */

function currentCloudKey() {
  try {
    return fs.readFileSync(KEY_FILE, 'utf8').trim();
  } catch (err) {
    return '';
  }
}

function keyMatches(input) {
  const key = currentCloudKey();
  if (!key) return false;
  const a = Buffer.from(String(input == null ? '' : input));
  const b = Buffer.from(key);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function cloudCookieValue() {
  const key = currentCloudKey();
  if (!key) return '';
  return crypto.createHmac('sha256', key).update('shanghai-fuchen-cloud-play').digest('hex');
}

function parseCookies(req) {
  const out = {};
  const raw = req.headers.cookie || '';
  raw.split(';').forEach((part) => {
    const idx = part.indexOf('=');
    if (idx < 0) return;
    try {
      out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
    } catch (err) {
      void err;
    }
  });
  return out;
}

function isCloudUnlocked(req) {
  if (!CLOUD_KEY_REQUIRED) return true;
  const expected = cloudCookieValue();
  if (!expected) return false;
  const got = parseCookies(req)[COOKIE_NAME] || '';
  const a = Buffer.from(got);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

const CLOUD_GAME_BASE = `http://127.0.0.1:${CLOUD_GAME_PORT}`;

async function cloudGameUp() {
  try {
    const res = await fetchWithTimeout(`${CLOUD_GAME_BASE}/api/health`, { cache: 'no-store' }, 900);
    return res.ok;
  } catch (err) {
    return false;
  }
}

async function ensureCloudGame() {
  if (await cloudGameUp()) return true;
  if (!cloudGameStarting) {
    cloudGameStarting = (async () => {
      const outPath = path.join(LOG_DIR, 'cloud-game.log');
      let fd = 'ignore';
      try { fd = fs.openSync(outPath, 'a'); } catch (err) { void err; }
      let child = null;
      try {
        child = spawn(process.execPath, [path.join(__dirname, 'server.js')], {
          cwd: __dirname,
          env: {
            ...process.env,
            PORT: String(CLOUD_GAME_PORT),
            HOST: '127.0.0.1',
            MAX_ROOMS: String(MAX_CLOUD_ROOMS),
            RELAY_URL: ''
          },
          stdio: ['ignore', fd, fd],
          detached: true
        });
      } finally {
        if (typeof fd === 'number') {
          try { fs.closeSync(fd); } catch (err) { void err; }
        }
      }
      if (!child) throw new Error('spawn failed');
      child.unref();
      cloudGameChild = child;
      cloudGameIdleSince = 0;
      log('info', 'cloudgame.spawn', { pid: child.pid, port: CLOUD_GAME_PORT, maxRooms: MAX_CLOUD_ROOMS });
      child.on('error', (err) => log('error', 'cloudgame.spawn_error', { message: err.message }));
      child.on('exit', (code, signal) => {
        log(code === 0 ? 'info' : 'warn', 'cloudgame.exit', { code, signal });
        if (cloudGameChild === child) cloudGameChild = null;
      });
      const start = Date.now();
      while (Date.now() - start < 8000) {
        if (await cloudGameUp()) return true;
        await delay(150);
      }
      throw new Error('cloud game server health check timeout');
    })().catch((err) => {
      log('error', 'cloudgame.start_failed', { message: err.message });
      return false;
    }).finally(() => {
      cloudGameStarting = null;
    });
  }
  return cloudGameStarting;
}

async function idleCheck() {
  try {
    if (!(await cloudGameUp())) {
      cloudGameIdleSince = 0;
      return;
    }
    if (cloudGameRequests > 0) {
      cloudGameIdleSince = 0;
      return;
    }
    const res = await fetchWithTimeout(`${CLOUD_GAME_BASE}/api/internal/stats`, {}, 1200);
    if (!res.ok) return;
    const stats = await res.json();
    const active = Number(stats.active) || 0;
    if (active > 0) {
      cloudGameIdleSince = 0;
      return;
    }
    if (!cloudGameIdleSince) cloudGameIdleSince = Date.now();
    if (Date.now() - cloudGameIdleSince < CLOUD_IDLE_MS) return;
    log('info', 'cloudgame.idle_stop', {
      rooms: Number(stats.rooms) || 0,
      active,
      pid: stats.pid,
      idleMinutes: Math.round(CLOUD_IDLE_MS / 60000)
    });
    cloudGameIdleSince = 0;
    if (stats.pid) {
      try { process.kill(Number(stats.pid), 'SIGTERM'); } catch (err) { log('warn', 'cloudgame.idle_stop_failed', { message: err.message }); }
    }
  } catch (err) {
    void err;
  }
}

/* ------------------------------------------------------------------ */
/* 中转站（房主电脑上线的房）                                          */
/* ------------------------------------------------------------------ */

function sanitizeInfo(raw, code) {
  const info = raw && typeof raw === 'object' ? raw : {};
  return {
    code,
    hostName: toStr(info.hostName, 24),
    phase: ['lobby', 'playing', 'ended'].includes(info.phase) ? info.phase : 'lobby',
    players: Math.max(0, toNum(info.players, 0)),
    maxPlayers: Math.max(2, toNum(info.maxPlayers, 6)),
    onlinePlayers: Math.max(0, toNum(info.onlinePlayers, 0)),
    botPlayers: Math.max(0, toNum(info.botPlayers, 0)),
    spectators: Math.max(0, toNum(info.spectators, 0)),
    boardSize: toStr(info.boardSize, 12),
    boardName: toStr(info.boardName, 16),
    tiles: Math.max(0, toNum(info.tiles, 0)),
    hasPassword: Boolean(info.hasPassword),
    round: Math.max(0, toNum(info.round, 0)),
    turnSeconds: Math.max(0, toNum(info.turnSeconds, 0)),
    winMode: toStr(info.winMode, 16),
    joinable: Boolean(info.joinable),
    spectatable: true,
    isPublic: info.isPublic !== false,
    createdAt: toNum(info.createdAt, Date.now()),
    updatedAt: toNum(info.updatedAt, Date.now())
  };
}

function relayActiveCount() {
  let count = 0;
  hosts.forEach((host) => {
    if (host.info && host.info.phase !== 'ended') count += 1;
  });
  return count;
}

function publicHostList() {
  const list = [];
  hosts.forEach((host) => {
    const info = host.info || {};
    if (info.isPublic === false) return;
    if (info.phase === 'ended') return;
    list.push({ ...info, code: host.code });
  });
  return list;
}

async function mergedRoomList() {
  const list = publicHostList();
  try {
    if (await cloudGameUp()) {
      const res = await fetchWithTimeout(`${CLOUD_GAME_BASE}/api/rooms`, { cache: 'no-store' }, 1500);
      if (res.ok) {
        const data = await res.json();
        if (data && Array.isArray(data.rooms)) list.push(...data.rooms);
      }
    }
  } catch (err) {
    void err;
  }
  const rank = (item) => (item.phase === 'lobby' ? 0 : 1);
  list.sort((a, b) => rank(a) - rank(b) || (b.updatedAt || 0) - (a.updatedAt || 0));
  return list;
}

function authHost(code, key) {
  const host = hosts.get(String(code || '').trim().toUpperCase());
  if (!host || !key || host.key !== key) return null;
  host.lastSeen = Date.now();
  return host;
}

function flushHost(host) {
  const waiter = host.waiter;
  if (!waiter || !host.queue.length) return;
  host.waiter = null;
  clearTimeout(waiter.timer);
  const events = host.queue.slice(0, 40);
  try {
    waiter.res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    waiter.res.end(JSON.stringify({ ok: true, events }));
    host.queue.splice(0, events.length);
  } catch (err) {
    void err;
  }
}

function enqueue(host, event) {
  host.queue.push(event);
  flushHost(host);
}

function nextRequestId(prefix) {
  seq += 1;
  return `${prefix}${Date.now().toString(36)}_${seq}_${crypto.randomBytes(3).toString('hex')}`;
}

/** 让某个房主的所有待处理请求立刻失败（房主下线/被替换/中转关闭）。 */
function failHost(host, message) {
  if (!host) return;
  if (hosts.get(host.code) === host) hosts.delete(host.code);
  if (host.waiter) {
    const waiter = host.waiter;
    host.waiter = null;
    clearTimeout(waiter.timer);
    json(waiter.res, 200, { ok: true, events: [], unregistered: true });
  }
  host.queue.length = 0;
  let affected = 0;
  for (const [id, entry] of pending) {
    if (entry.hostCode !== host.code) continue;
    affected += 1;
    entry.done = true;
    if (entry.timer) clearTimeout(entry.timer);
    pending.delete(id);
    try {
      if (entry.kind === 'sse') {
        entry.res.write(`event: closed\ndata: ${JSON.stringify({ message })}\n\n`);
        entry.res.end();
      } else if (!entry.res.headersSent) {
        json(entry.res, 502, { ok: false, error: message, code: 'HOST_OFFLINE' });
      } else {
        entry.res.end();
      }
    } catch (err) {
      void err;
    }
  }
  log('warn', 'relay.host_offline', { room: host.code, affected, message });
}

/* ------------------------------------------------------------------ */
/* 房主隧道协议                                                        */
/* ------------------------------------------------------------------ */

async function handleRegister(req, res) {
  const body = await readJson(req);
  const code = String(body.code || '').trim().toUpperCase();
  const key = String(body.key || '');
  if (!CODE_RE.test(code) || !KEY_RE.test(key)) {
    throw new HttpError(400, '注册参数不正确。', 'BAD_REGISTER');
  }
  let host = hosts.get(code);
  if (host && host.key !== key) {
    if (Date.now() - host.lastSeen < HOST_STALE_MS) {
      log('warn', 'relay.register.code_taken', { room: code });
      throw new HttpError(409, '房间号已被其他房主占用。', 'CODE_TAKEN');
    }
    failHost(host, '房主已更换，房间已重新上线。');
    host = null;
  }
  const info = sanitizeInfo(body.info, code);
  const wasActive = Boolean(host && host.info && host.info.phase !== 'ended');
  const willActive = info.phase !== 'ended';
  if (willActive && !wasActive && relayActiveCount() >= MAX_RELAY_ROOMS) {
    log('warn', 'relay.register.full', { room: code, active: relayActiveCount(), limit: MAX_RELAY_ROOMS });
    throw new HttpError(503, `云端房已满（最多 ${MAX_RELAY_ROOMS} 间），请稍后再试。`, 'ROOMS_FULL');
  }
  if (!host) {
    host = { code, key, info: {}, queue: [], waiter: null, lastSeen: Date.now(), registeredAt: Date.now() };
    hosts.set(code, host);
  }
  host.key = key;
  host.info = info;
  host.lastSeen = Date.now();
  log('info', 'relay.register', {
    room: code,
    phase: info.phase,
    players: info.players,
    maxPlayers: info.maxPlayers,
    hasPassword: info.hasPassword,
    isPublic: info.isPublic
  });
  json(res, 200, { ok: true, code, pollTimeoutMs: POLL_TIMEOUT_MS });
}

async function handleUpdate(req, res) {
  const body = await readJson(req);
  const host = authHost(body.code, body.key);
  if (!host) throw new HttpError(404, '房主尚未注册。', 'HOST_GONE');
  const info = sanitizeInfo(body.info, host.code);
  const wasActive = Boolean(host.info && host.info.phase !== 'ended');
  const willActive = info.phase !== 'ended';
  if (willActive && !wasActive && relayActiveCount() >= MAX_RELAY_ROOMS) {
    log('warn', 'relay.update.full', { room: host.code, active: relayActiveCount(), limit: MAX_RELAY_ROOMS });
    throw new HttpError(503, `云端房已满（最多 ${MAX_RELAY_ROOMS} 间），请稍后再试。`, 'ROOMS_FULL');
  }
  const phaseChanged = host.info.phase !== info.phase;
  host.info = info;
  if (phaseChanged) log('info', 'relay.phase', { room: host.code, phase: info.phase, players: info.players });
  json(res, 200, { ok: true });
}

async function handleUnregister(req, res) {
  const body = await readJson(req);
  const host = authHost(body.code, body.key);
  if (host) {
    log('info', 'relay.unregister', { room: host.code });
    failHost(host, '房主已下线。');
  }
  json(res, 200, { ok: true });
}

function handlePoll(req, res, url) {
  const host = authHost(url.searchParams.get('code'), url.searchParams.get('key'));
  if (!host) {
    json(res, 403, { ok: false, error: '中转身份无效。', code: 'BAD_HOST' });
    return;
  }
  if (host.waiter) {
    const previous = host.waiter;
    host.waiter = null;
    clearTimeout(previous.timer);
    json(previous.res, 200, { ok: true, events: [] });
  }
  if (host.queue.length) {
    const events = host.queue.splice(0, 40);
    json(res, 200, { ok: true, events });
    return;
  }
  const waiter = { res, timer: null };
  waiter.timer = setTimeout(() => {
    if (host.waiter !== waiter) return;
    host.waiter = null;
    json(res, 200, { ok: true, events: [] });
  }, POLL_TIMEOUT_MS);
  host.waiter = waiter;
  res.on('close', () => {
    if (host.waiter === waiter) {
      host.waiter = null;
      clearTimeout(waiter.timer);
    }
  });
}

async function handleRespond(req, res) {
  const body = await readJson(req, 2 * 1024 * 1024);
  const host = authHost(body.code, body.key);
  if (!host) throw new HttpError(403, '中转身份无效。', 'BAD_HOST');
  const entry = pending.get(body.id);
  if (entry && entry.kind === 'http' && entry.hostCode === host.code) {
    entry.done = true;
    if (entry.timer) clearTimeout(entry.timer);
    pending.delete(body.id);
    const target = entry.res;
    const status = Number(body.status) || 200;
    if (status >= 400) {
      let code;
      let error;
      try {
        const parsed = JSON.parse(body.body || '{}');
        code = parsed.code;
        error = parsed.error;
      } catch (err) {
        void err;
      }
      log('warn', 'relay.http_error', {
        room: entry.room,
        path: entry.path,
        status,
        code,
        error: error ? String(error).slice(0, 200) : undefined
      });
    }
    if (!target.headersSent) {
      const contentType = String((body.headers && body.headers['content-type']) || 'application/json; charset=utf-8');
      try {
        target.writeHead(status, {
          'Content-Type': contentType,
          'Cache-Control': 'no-store',
          'X-Content-Type-Options': 'nosniff'
        });
      } catch (err) {
        void err;
      }
    }
    try {
      target.end(typeof body.body === 'string' ? body.body : '');
    } catch (err) {
      void err;
    }
  }
  json(res, 200, { ok: true });
}

async function handlePush(req, res) {
  const body = await readJson(req, 2 * 1024 * 1024);
  const host = authHost(body.code, body.key);
  if (!host) throw new HttpError(403, '中转身份无效。', 'BAD_HOST');
  const entry = pending.get(body.id);
  if (entry && entry.kind === 'sse' && entry.hostCode === host.code && !entry.done) {
    if (entry.timer) {
      clearTimeout(entry.timer);
      entry.timer = null;
    }
    try {
      entry.res.write(typeof body.chunk === 'string' ? body.chunk : '');
    } catch (err) {
      void err;
    }
  }
  json(res, 200, { ok: true });
}

async function handleEnd(req, res) {
  const body = await readJson(req);
  const host = authHost(body.code, body.key);
  if (!host) throw new HttpError(403, '中转身份无效。', 'BAD_HOST');
  const entry = pending.get(body.id);
  if (entry && entry.hostCode === host.code) {
    entry.done = true;
    if (entry.timer) clearTimeout(entry.timer);
    pending.delete(body.id);
    try {
      if (entry.kind === 'sse') entry.res.end();
      else if (!entry.res.headersSent) json(entry.res, 502, { ok: false, error: '房主端已结束请求。', code: 'HOST_CLOSED' });
      else entry.res.end();
    } catch (err) {
      void err;
    }
  }
  json(res, 200, { ok: true });
}

/* ------------------------------------------------------------------ */
/* 玩家请求 → 房主中转 / 云端游戏进程                                  */
/* ------------------------------------------------------------------ */

function forwardHttp(host, req, res, pathname, rawBody) {
  const id = nextRequestId('h');
  const entry = { id, hostCode: host.code, res, kind: 'http', timer: null, done: false, room: host.code, path: pathname };
  pending.set(id, entry);
  entry.timer = setTimeout(() => {
    if (entry.done) return;
    entry.done = true;
    pending.delete(id);
    log('warn', 'relay.timeout', { room: host.code, path: pathname });
    try {
      if (!res.headersSent) json(res, 504, { ok: false, error: '房主响应超时，请稍后重试。', code: 'RELAY_TIMEOUT' });
      else res.end();
    } catch (err) {
      void err;
    }
    enqueue(host, { type: 'cancel', id });
  }, REQUEST_TIMEOUT_MS);
  res.on('close', () => {
    if (entry.done || res.writableEnded) return;
    entry.done = true;
    if (entry.timer) clearTimeout(entry.timer);
    pending.delete(id);
    enqueue(host, { type: 'cancel', id });
  });
  enqueue(host, { type: 'http', id, method: req.method || 'POST', path: pathname, body: rawBody || '' });
}

function proxySse(req, res, url) {
  const code = String(url.searchParams.get('code') || '').trim().toUpperCase();
  const host = hosts.get(code);
  if (!host) {
    json(res, 403, { ok: false, error: '房间不存在或房主尚未上线。', code: 'NO_ROOM' });
    return;
  }
  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no'
  });
  res.write('retry: 2500\n\n');
  const id = nextRequestId('s');
  const entry = { id, hostCode: host.code, res, kind: 'sse', timer: null, done: false, room: host.code, path: '/api/stream' };
  pending.set(id, entry);
  entry.timer = setTimeout(() => {
    if (entry.done) return;
    entry.done = true;
    pending.delete(id);
    log('warn', 'relay.sse_timeout', { room: host.code });
    try { res.end(); } catch (err) { void err; }
    enqueue(host, { type: 'cancel', id });
  }, REQUEST_TIMEOUT_MS);
  res.on('close', () => {
    if (entry.done) return;
    entry.done = true;
    if (entry.timer) clearTimeout(entry.timer);
    pending.delete(id);
    enqueue(host, { type: 'cancel', id });
  });
  enqueue(host, { type: 'sse', id, path: `/api/stream?${url.searchParams.toString()}` });
}

/** 代理到内部云端游戏进程（server.js，127.0.0.1:CLOUD_GAME_PORT）。 */
function proxyToCloudGame(req, res, pathname, rawBody, meta) {
  const info = meta || {};
  cloudGameLastUsed = Date.now();
  cloudGameIdleSince = 0;
  cloudGameRequests += 1;
  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    cloudGameRequests = Math.max(0, cloudGameRequests - 1);
  };
  const headers = { ...req.headers };
  delete headers.cookie;
  delete headers['content-length'];
  delete headers.host;
  delete headers.connection;
  headers.host = `127.0.0.1:${CLOUD_GAME_PORT}`;
  if (rawBody != null) headers['content-length'] = Buffer.byteLength(rawBody);
  const isStream = pathname.startsWith('/api/stream');
  // 日志里绝不记录 /api/stream 查询串里的 token。
  const logPath = isStream ? '/api/stream' : pathname;
  const upstream = http.request({
    host: '127.0.0.1',
    port: CLOUD_GAME_PORT,
    method: req.method,
    path: pathname,
    headers
  }, (upRes) => {
    const status = upRes.statusCode || 502;
    if (isStream) {
      if (!res.headersSent) res.writeHead(status, upRes.headers);
      upRes.pipe(res);
      upRes.on('end', finish);
      upRes.on('error', finish);
      return;
    }
    const chunks = [];
    let size = 0;
    upRes.on('data', (chunk) => {
      size += chunk.length;
      if (size <= 4 * 1024 * 1024) chunks.push(chunk);
    });
    upRes.on('end', () => {
      finish();
      const bodyBuf = Buffer.concat(chunks);
      const bodyText = bodyBuf.toString('utf8');
      if (status >= 400) {
        let code;
        let error;
        try {
          const parsed = JSON.parse(bodyText || '{}');
          code = parsed.code;
          error = parsed.error;
        } catch (err) {
          void err;
        }
        log('warn', 'cloudgame.http_error', {
          room: info.room,
          path: logPath,
          status,
          code,
          action: info.action,
          error: error ? String(error).slice(0, 200) : undefined
        });
      } else if (pathname === '/api/create') {
        let roomCode;
        try {
          roomCode = JSON.parse(bodyText || '{}').code;
        } catch (err) {
          void err;
        }
        log('info', 'cloud.create.ok', { room: roomCode, ip: info.ip });
      } else if (pathname === '/api/join') {
        let roomCode;
        let role;
        try {
          const parsed = JSON.parse(bodyText || '{}');
          roomCode = parsed.code;
          role = parsed.role || 'player';
        } catch (err) {
          void err;
        }
        log('info', 'cloud.join', { room: roomCode, role });
      }
      if (!res.headersSent) {
        const respHeaders = { ...upRes.headers };
        respHeaders['content-length'] = String(bodyBuf.length);
        delete respHeaders['transfer-encoding'];
        res.writeHead(status, respHeaders);
      }
      res.end(bodyText);
    });
    upRes.on('error', (err) => {
      finish();
      log('error', 'cloudgame.proxy_response_error', { path: logPath, room: info.room, message: err.message });
      if (!res.headersSent) json(res, 502, { ok: false, error: '云端游戏服务异常，请稍后重试。', code: 'CLOUD_GAME_DOWN' });
      else { try { res.end(); } catch (e) { void e; } }
    });
  });
  upstream.on('error', (err) => {
    finish();
    log('error', 'cloudgame.proxy_failed', { path: logPath, room: info.room, message: err.message });
    if (!res.headersSent) json(res, 502, { ok: false, error: '云端游戏服务暂不可用，请稍后重试。', code: 'CLOUD_GAME_DOWN' });
    else { try { res.end(); } catch (e) { void e; } }
  });
  res.on('close', () => {
    finish();
    if (!upstream.destroyed) upstream.destroy();
  });
  if (rawBody) upstream.write(rawBody);
  upstream.end();
}

/* ------------------------------------------------------------------ */
/* 云端游玩：密钥解锁与 Cookie                                          */
/* ------------------------------------------------------------------ */

async function handleCloudUnlock(req, res) {
  const ip = req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  let failures = (unlockFailures.get(ip) || []).filter((t) => now - t < 60000);
  if (failures.length >= 12) {
    log('warn', 'cloud.unlock.rate_limited', { ip });
    throw new HttpError(429, '尝试过于频繁，请稍后再试。', 'TOO_MANY_ATTEMPTS');
  }
  const body = await readJson(req);
  if (!keyMatches(body.key)) {
    failures.push(now);
    unlockFailures.set(ip, failures);
    log('warn', 'cloud.unlock.failed', { ip });
    throw new HttpError(401, '密钥不正确。', 'BAD_KEY');
  }
  res.setHeader('Set-Cookie', `${COOKIE_NAME}=${cloudCookieValue()}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${COOKIE_MAX_AGE}`);
  log('info', 'cloud.unlock.ok', { ip });
  json(res, 200, { ok: true });
}

function handleCloudLock(req, res) {
  res.setHeader('Set-Cookie', `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
  json(res, 200, { ok: true });
}

/* ------------------------------------------------------------------ */
/* 静态文件与路由                                                      */
/* ------------------------------------------------------------------ */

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

async function route(req, res) {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const { pathname } = url;
  res.setHeader('Referrer-Policy', 'same-origin');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res._logPath = pathname;
  res._logMethod = req.method;

  if (pathname === '/api/health' && req.method === 'GET') {
    const unlocked = isCloudUnlocked(req);
    json(res, 200, {
      ok: true,
      mode: unlocked ? 'host' : 'relay',
      cloudPlay: true,
      unlocked,
      cloudKeyRequired: CLOUD_KEY_REQUIRED,
      maxCloudRooms: MAX_CLOUD_ROOMS,
      maxRelayRooms: MAX_RELAY_ROOMS,
      version: VERSION,
      rooms: publicHostList().length,
      publicUrl: PUBLIC_URL || null,
      uptime: process.uptime()
    });
    return;
  }
  if (pathname === '/api/rooms' && req.method === 'GET') {
    const list = await mergedRoomList();
    json(res, 200, { ok: true, mode: 'cloud', rooms: list, total: list.length, serverTime: Date.now() });
    return;
  }
  if (pathname === '/api/downloads' && req.method === 'GET') {
    await handleDownloads(req, res);
    return;
  }

  if (pathname === '/api/cloud/unlock' && req.method === 'POST') {
    await handleCloudUnlock(req, res);
    return;
  }
  if (pathname === '/api/cloud/status' && req.method === 'GET') {
    json(res, 200, { ok: true, unlocked: isCloudUnlocked(req), cloudKeyRequired: CLOUD_KEY_REQUIRED });
    return;
  }
  if (pathname === '/api/cloud/lock' && req.method === 'POST') {
    handleCloudLock(req, res);
    return;
  }

  if (pathname === '/api/client-error' && req.method === 'POST') {
    try {
      const body = await readJson(req, 64 * 1024);
      log('warn', 'client.error', {
        room: toStr(body.room, 12),
        page: toStr(body.page, 20),
        message: toStr(body.message, 400),
        source: toStr(body.source, 300),
        line: toNum(body.line, 0),
        col: toNum(body.col, 0),
        stack: toStr(body.stack, 1400)
      });
    } catch (err) {
      void err;
    }
    json(res, 200, { ok: true });
    return;
  }

  if (pathname === '/api/create' && req.method === 'POST') {
    if (!isCloudUnlocked(req)) {
      log('warn', 'cloud.create.denied', { reason: 'not_unlocked', ip: req.socket.remoteAddress });
      throw new HttpError(403, '云端开房需要密钥，请从门户「云端游玩」进入并输入密钥。', 'CLOUD_KEY_REQUIRED');
    }
    const raw = await readRaw(req, 256 * 1024);
    const ok = await ensureCloudGame();
    if (!ok) throw new HttpError(503, '云端游戏服务启动失败，请稍后再试。', 'CLOUD_GAME_DOWN');
    log('info', 'cloud.create.attempt', { ip: req.socket.remoteAddress });
    proxyToCloudGame(req, res, pathname, raw, { ip: req.socket.remoteAddress });
    return;
  }

  if (pathname === '/api/join' || pathname === '/api/resume' || pathname === '/api/action') {
    if (req.method !== 'POST') {
      json(res, 405, { ok: false, error: '请求方法不允许。' });
      return;
    }
    const raw = await readRaw(req, 256 * 1024);
    let body = {};
    try {
      body = raw ? JSON.parse(raw) : {};
    } catch (err) {
      throw new HttpError(400, '请求格式不正确。');
    }
    const code = String(body.code || '').trim().toUpperCase();
    res._logRoom = code;
    const host = hosts.get(code);
    if (host) {
      forwardHttp(host, req, res, pathname, raw);
      return;
    }
    if (await cloudGameUp()) {
      proxyToCloudGame(req, res, pathname, raw, { room: code, action: pathname === '/api/action' ? body.action : undefined });
      return;
    }
    throw new HttpError(404, '房间不存在或已结束。', 'NO_ROOM');
  }

  if (pathname === '/api/stream' && req.method === 'GET') {
    const code = String(url.searchParams.get('code') || '').trim().toUpperCase();
    res._logRoom = code;
    if (hosts.has(code)) {
      proxySse(req, res, url);
      return;
    }
    if (await cloudGameUp()) {
      proxyToCloudGame(req, res, `/api/stream?${url.searchParams.toString()}`, null, { room: code });
      return;
    }
    json(res, 403, { ok: false, error: '房间不存在或已结束。', code: 'NO_ROOM' });
    return;
  }

  if (pathname.startsWith('/tunnel/')) {
    if (pathname === '/tunnel/poll' && req.method === 'GET') {
      handlePoll(req, res, url);
      return;
    }
    if (req.method === 'POST') {
      if (pathname === '/tunnel/register') { await handleRegister(req, res); return; }
      if (pathname === '/tunnel/update') { await handleUpdate(req, res); return; }
      if (pathname === '/tunnel/unregister') { await handleUnregister(req, res); return; }
      if (pathname === '/tunnel/respond') { await handleRespond(req, res); return; }
      if (pathname === '/tunnel/push') { await handlePush(req, res); return; }
      if (pathname === '/tunnel/end') { await handleEnd(req, res); return; }
    }
    json(res, 404, { ok: false, error: '隧道接口不存在。' });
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

  if (pathname === '/' || pathname === '') {
    if (url.searchParams.has('room')) {
      res.writeHead(302, { Location: `/play?${url.searchParams.toString()}` });
      res.end();
      return;
    }
    serveStatic(req, res, '/portal.html');
    return;
  }
  if (pathname === '/play' || pathname === '/play/') {
    serveStatic(req, res, '/index.html');
    return;
  }
  if (pathname === '/download' || pathname === '/download/') {
    serveStatic(req, res, '/download.html');
    return;
  }
  if (pathname === '/portal' || pathname === '/portal/') {
    serveStatic(req, res, '/portal.html');
    return;
  }
  serveStatic(req, res, pathname);
}

const server = http.createServer((req, res) => {
  route(req, res).catch((err) => {
    if (res.headersSent) {
      try { res.end(); } catch (e) { void e; }
      return;
    }
    if (err instanceof HttpError) {
      json(res, err.status, { ok: false, error: err.message, code: err.code });
      return;
    }
    log('error', 'gateway.exception', {
      path: res._logPath,
      method: res._logMethod,
      message: err && err.message,
      stack: err && err.stack ? String(err.stack).slice(0, 1500) : undefined
    });
    json(res, 500, { ok: false, error: '云端入口内部错误。', code: 'SERVER' });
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
    const line = '─'.repeat(58);
    console.log(`\n${line}`);
    console.log(`  商海浮沉 · 云端入口  v${VERSION}`);
    console.log(`${line}`);
    console.log(`  本机访问   http://localhost:${PORT}`);
    if (PUBLIC_URL) console.log(`  公网访问   ${PUBLIC_URL}`);
    console.log(`  云端房上限 ${MAX_CLOUD_ROOMS} 间（内部进程 127.0.0.1:${CLOUD_GAME_PORT}，按需启动）`);
    console.log(`  中转房上限 ${MAX_RELAY_ROOMS} 间（房主本机引擎）`);
    console.log(`  云端开房   ${CLOUD_KEY_REQUIRED ? '需要密钥' : '当前免密钥（密钥系统仍保留）'}`);
    console.log(`  日志目录   ${LOG_DIR}`);
    console.log(`${line}`);
    console.log('  按 Ctrl+C 停止服务。\n');
  log('info', 'gateway.start', {
    port: PORT,
    version: VERSION,
    maxCloudRooms: MAX_CLOUD_ROOMS,
    maxRelayRooms: MAX_RELAY_ROOMS,
    cloudKeyRequired: CLOUD_KEY_REQUIRED
  });
  });
}

const cleanup = setInterval(() => {
  const now = Date.now();
  hosts.forEach((host) => {
    if (now - host.lastSeen > HOST_STALE_MS) failHost(host, '房主长时间未响应，房间已下线。');
  });
}, 10000);
if (cleanup.unref) cleanup.unref();

const idleTimer = setInterval(() => { idleCheck().catch(() => {}); }, CLOUD_IDLE_CHECK_MS);
if (idleTimer.unref) idleTimer.unref();

const logCleanupTimer = setInterval(cleanupLogs, 6 * 3600 * 1000);
if (logCleanupTimer.unref) logCleanupTimer.unref();
cleanupLogs();

function shutdown() {
  console.log('\n正在关闭云端入口…');
  log('info', 'gateway.stop', {});
  hosts.forEach((host) => failHost(host, '云端入口正在重启，请稍后重试。'));
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 1200).unref();
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
process.on('uncaughtException', (err) => {
  log('error', 'gateway.uncaught', { message: err && err.message, stack: err && err.stack ? String(err.stack).slice(0, 1500) : undefined });
});
process.on('unhandledRejection', (reason) => {
  log('error', 'gateway.unhandled_rejection', { message: reason && reason.message ? reason.message : String(reason) });
});

module.exports = {
  server,
  hosts,
  pending,
  publicHostList,
  sanitizeInfo,
  keyMatches,
  isCloudUnlocked,
  mergedRoomList
};
