'use strict';

/**
 * 房主端 → 云端中转桥
 *
 * 房主电脑上的 server.js 仍是完整游戏服务器：引擎、AI、计时器都在本机运行。
 * 本模块只负责：
 *   1. 把本机房的房间摘要登记到云端中转站（在线房间一览的数据来源）；
 *   2. 长轮询接收云端转来的玩家请求，转发给 127.0.0.1 上的本机 server.js，
 *      再把 JSON 响应 / SSE 事件回传云端；
 *   3. 房主关闭房间或服务退出时通知云端下线。
 *
 * 不依赖任何 npm 包，使用 Node 内置 fetch。
 */

const crypto = require('crypto');

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function createRelayBridge(options) {
  const opts = options || {};
  const relayUrl = String(opts.relayUrl || '').trim().replace(/\/+$/, '');
  const port = Number(opts.port) || 8787;
  const localBase = `http://127.0.0.1:${port}`;
  const roomInfo = typeof opts.roomInfo === 'function' ? opts.roomInfo : () => ({});
  const log = typeof opts.log === 'function' ? opts.log : () => {};
  /** code -> { code, room, key, ready, infoSig, pollAbort, streams: Map<id, AbortController> } */
  const rooms = new Map();
  let stopped = false;

  async function cloudPost(pathname, payload) {
    const res = await fetch(`${relayUrl}${pathname}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload || {})
    });
    let data = {};
    try { data = await res.json(); } catch (err) { data = {}; }
    if (!res.ok || data.ok === false) {
      const error = new Error(data.error || `relay HTTP ${res.status}`);
      error.status = res.status;
      error.code = data.code;
      throw error;
    }
    return data;
  }

  function infoFor(state) {
    try { return roomInfo(state.room) || {}; } catch (err) { return {}; }
  }

  async function register(state) {
    const info = infoFor(state);
    await cloudPost('/tunnel/register', { code: state.code, key: state.key, info });
    state.ready = true;
    state.infoSig = JSON.stringify(info);
  }

  async function syncInfo(state, force) {
    if (!state.ready || stopped) return;
    const info = infoFor(state);
    const sig = JSON.stringify(info);
    if (!force && sig === state.infoSig) return;
    try {
      await cloudPost('/tunnel/update', { code: state.code, key: state.key, info });
      state.infoSig = sig;
    } catch (err) {
      if (err.status === 404 || err.status === 403) {
        state.ready = false;
        try {
          await register(state);
        } catch (e) {
          void e;
        }
      }
    }
  }

  function handleEvent(state, event) {
    if (!event || typeof event !== 'object') return;
    if (event.type === 'http') { handleHttp(state, event); return; }
    if (event.type === 'sse') { handleSse(state, event); return; }
    if (event.type === 'cancel') cancelStream(state, event.id);
  }

  async function handleHttp(state, event) {
    const payload = { code: state.code, key: state.key, id: event.id };
    try {
      const res = await fetch(`${localBase}${event.path}`, {
        method: event.method || 'POST',
        headers: { 'content-type': 'application/json' },
        body: event.body || ''
      });
      payload.status = res.status;
      payload.headers = { 'content-type': res.headers.get('content-type') || 'application/json; charset=utf-8' };
      payload.body = await res.text();
    } catch (err) {
      payload.status = 502;
      payload.headers = { 'content-type': 'application/json; charset=utf-8' };
      payload.body = JSON.stringify({ ok: false, error: '房主端处理失败，请稍后重试。', code: 'HOST_ERROR' });
    }
    try {
      await cloudPost('/tunnel/respond', payload);
    } catch (err) {
      void err;
    }
  }

  async function handleSse(state, event) {
    if (state.streams.has(event.id)) return;
    const controller = new AbortController();
    state.streams.set(event.id, controller);
    const base = { code: state.code, key: state.key, id: event.id };
    try {
      const res = await fetch(`${localBase}${event.path}`, { signal: controller.signal, headers: { accept: 'text/event-stream' } });
      if (!res.ok || !res.body) throw new Error(`local stream HTTP ${res.status}`);
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        if (chunk) await cloudPost('/tunnel/push', { ...base, chunk });
      }
      await cloudPost('/tunnel/end', base);
    } catch (err) {
      if (!(err && err.name === 'AbortError')) {
        try { await cloudPost('/tunnel/end', base); } catch (e) { void e; }
      }
    } finally {
      if (state.streams.get(event.id) === controller) state.streams.delete(event.id);
    }
  }

  function cancelStream(state, id) {
    const controller = state.streams.get(id);
    if (!controller) return;
    state.streams.delete(id);
    try { controller.abort(); } catch (err) { void err; }
  }

  async function pollLoop(state) {
    while (!stopped && rooms.get(state.code) === state) {
      const controller = new AbortController();
      state.pollAbort = controller;
      try {
        const res = await fetch(`${relayUrl}/tunnel/poll?code=${encodeURIComponent(state.code)}&key=${state.key}`, {
          signal: controller.signal,
          headers: { accept: 'application/json' }
        });
        if (res.status === 404 || res.status === 403) {
          // 云端重启或丢失注册信息：重新登记后继续轮询。
          state.ready = false;
          await register(state);
          continue;
        }
        if (!res.ok) throw new Error(`poll HTTP ${res.status}`);
        const data = await res.json();
        for (const event of (data.events || [])) handleEvent(state, event);
      } catch (err) {
        if (stopped || rooms.get(state.code) !== state) break;
        if (err && err.name === 'AbortError') break;
        await delay(1500);
        if (stopped || rooms.get(state.code) !== state) break;
        if (!state.ready) {
          try {
            await register(state);
          } catch (e) {
            void e;
          }
        }
      }
    }
  }

  function startState(state) {
    syncInfo(state, true).catch(() => {});
    pollLoop(state).catch(() => {});
  }

  function publish(room) {
    if (!relayUrl || stopped || !room || !room.code) return;
    if (rooms.has(room.code)) return;
    const state = {
      code: room.code,
      room,
      key: crypto.randomBytes(24).toString('hex'),
      ready: false,
      infoSig: '',
      pollAbort: null,
      streams: new Map()
    };
    rooms.set(room.code, state);
    (async () => {
      try {
        await register(state);
        log(`房间 ${room.code} 已上线，远端玩家可通过云端加入。`);
      } catch (err) {
        log(`房间 ${room.code} 上线失败：${err.message}（稍后重试）`);
        await delay(2500);
        if (rooms.get(room.code) !== state || stopped) return;
        // 云端可能暂时不可达：进入轮询，失败时自动重试注册。
        startState(state);
        return;
      }
      startState(state);
    })();
  }

  function unpublish(room) {
    if (!room || !room.code) return;
    const state = rooms.get(room.code);
    if (!state) return;
    rooms.delete(room.code);
    if (state.pollAbort) {
      try { state.pollAbort.abort(); } catch (err) { void err; }
    }
    state.streams.forEach((controller) => {
      try { controller.abort(); } catch (err) { void err; }
    });
    state.streams.clear();
    if (state.ready) {
      cloudPost('/tunnel/unregister', { code: state.code, key: state.key }).catch(() => {});
    }
  }

  function shutdown() {
    stopped = true;
    rooms.forEach((state) => {
      if (state.pollAbort) {
        try { state.pollAbort.abort(); } catch (err) { void err; }
      }
      state.streams.forEach((controller) => {
        try { controller.abort(); } catch (err) { void err; }
      });
      state.streams.clear();
    });
    rooms.clear();
  }

  const syncTimer = setInterval(() => {
    rooms.forEach((state) => { syncInfo(state).catch(() => {}); });
  }, 1000);
  if (syncTimer.unref) syncTimer.unref();

  return { publish, unpublish, shutdown, rooms };
}

module.exports = { createRelayBridge };
