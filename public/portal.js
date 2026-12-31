/* 商海浮沉 · 云端门户交互 */
(function () {
  'use strict';

  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector) => Array.from(document.querySelectorAll(selector));

  function openModal(selector) {
    const node = $(selector);
    if (node) node.hidden = false;
  }
  function closeModal(selector) {
    const node = $(selector);
    if (node) node.hidden = true;
  }
  function closeAllModals() {
    $$('.p-modal').forEach((node) => { node.hidden = true; });
  }

  document.addEventListener('click', (event) => {
    const closer = event.target.closest('[data-close]');
    if (closer) {
      closeModal(`#${closer.dataset.close}`);
      return;
    }
    if (event.target.classList && event.target.classList.contains('p-modal')) {
      event.target.hidden = true;
    }
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeAllModals();
  });

  /* ---------------- 开始游戏：探测本机正在运行的本地游戏服务 ---------------- */
  async function detectLocalGame() {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1400);
    try {
      const res = await fetch('http://127.0.0.1:8787/api/health', {
        mode: 'cors',
        cache: 'no-store',
        signal: controller.signal
      });
      if (!res.ok) return false;
      const data = await res.json();
      return Boolean(data && data.ok === true);
    } catch (err) {
      return false;
    } finally {
      clearTimeout(timer);
    }
  }

  let checkingLocal = false;
  async function onStartGame() {
    if (checkingLocal) return;
    checkingLocal = true;
    const btn = $('#btnStart');
    const desc = btn ? btn.querySelector('.p-btn-desc') : null;
    const original = desc ? desc.textContent : '';
    if (btn) btn.classList.add('is-checking');
    if (desc) desc.textContent = '正在检测本地游戏…';
    const running = await detectLocalGame();
    checkingLocal = false;
    if (btn) btn.classList.remove('is-checking');
    if (desc) desc.textContent = original;
    if (running) {
      window.location.href = 'http://127.0.0.1:8787/';
      return;
    }
    openModal('#missingModal');
  }

  /* ---------------- 云端游玩：密钥 ---------------- */
  let cloudKeyRequired = true;

  function applyCloudMode(required) {
    cloudKeyRequired = Boolean(required);
    const kicker = $('#cloudKicker');
    if (kicker) kicker.textContent = cloudKeyRequired ? 'CLOUD PLAY · KEY REQUIRED' : 'CLOUD PLAY · OPEN';
    const desc = $('#cloudDesc');
    if (desc) desc.textContent = cloudKeyRequired ? '输入密钥，在云端直接开房，无需下载' : '当前免密钥，在云端直接开房，无需下载';
    const badge = $('#cloudKeyBadge');
    if (badge) {
      badge.hidden = !cloudKeyRequired;
      badge.style.display = cloudKeyRequired ? '' : 'none';
    }
    const aside = $('#portalAside');
    if (aside) {
      aside.textContent = cloudKeyRequired
        ? '加入房间不需要下载任何东西；想当房主？可以下载游戏在本机开房，或者用密钥在云端直接开房。'
        : '加入房间不需要下载任何东西；想当房主？可以下载游戏在本机开房，或者直接在云端开房。';
    }
    const goCloud = $('#btnGoCloud');
    if (goCloud) goCloud.textContent = cloudKeyRequired ? '云端游玩（需密钥）' : '云端游玩（免密钥）';
  }

  async function loadCloudMode() {
    try {
      const res = await fetch('/api/health', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      if (data && typeof data.cloudKeyRequired === 'boolean') applyCloudMode(data.cloudKeyRequired);
    } catch (err) {
      /* 读取失败时保持默认的密钥模式。 */
    }
  }

  async function openCloudKey() {
    if (!cloudKeyRequired) {
      closeModal('#missingModal');
      window.location.href = '/play';
      return;
    }
    try {
      const res = await fetch('/api/cloud/status', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        if (data && data.unlocked === true) {
          window.location.href = '/play';
          return;
        }
      }
    } catch (err) {
      /* 忽略：继续弹密钥框 */
    }
    closeModal('#missingModal');
    const err = $('#keyError');
    if (err) err.textContent = '';
    const input = $('#cloudKeyInput');
    if (input) input.value = '';
    openModal('#keyModal');
    setTimeout(() => { if (input) input.focus(); }, 80);
  }

  async function submitKey() {
    const input = $('#cloudKeyInput');
    const err = $('#keyError');
    const btn = $('#btnKeySubmit');
    if (!input || !err || !btn) return;
    const key = input.value;
    if (!key) {
      err.textContent = '请输入密钥。';
      input.focus();
      return;
    }
    btn.disabled = true;
    err.textContent = '';
    try {
      const res = await fetch('/api/cloud/unlock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key })
      });
      let data = {};
      try { data = await res.json(); } catch (e) { void e; }
      if (res.ok && data && data.ok) {
        window.location.href = '/play';
        return;
      }
      err.textContent = (data && data.error) || '密钥不正确。';
    } catch (e) {
      err.textContent = '网络错误，请稍后再试。';
    }
    btn.disabled = false;
    input.focus();
    input.select();
  }

  function bind() {
    const startBtn = $('#btnStart');
    if (startBtn) startBtn.addEventListener('click', onStartGame);
    const helpBtn = $('#btnHelp');
    if (helpBtn) helpBtn.addEventListener('click', () => openModal('#helpModal'));
    const downloadBtn = $('#btnDownload');
    if (downloadBtn) downloadBtn.addEventListener('click', () => { window.location.href = '/download'; });
    const cloudBtn = $('#btnCloud');
    if (cloudBtn) cloudBtn.addEventListener('click', openCloudKey);
    const goJoin = $('#btnGoJoin');
    if (goJoin) goJoin.addEventListener('click', () => { window.location.href = '/play'; });
    const openLocal = $('#btnOpenLocal');
    if (openLocal) openLocal.addEventListener('click', () => {
      window.open('http://127.0.0.1:8787/', '_blank', 'noopener');
    });
    const goCloud = $('#btnGoCloud');
    if (goCloud) goCloud.addEventListener('click', openCloudKey);
    const goDownload = $('#btnGoDownload');
    if (goDownload) goDownload.addEventListener('click', () => { window.location.href = '/download'; });
    const submitBtn = $('#btnKeySubmit');
    if (submitBtn) submitBtn.addEventListener('click', submitKey);
    const keyInput = $('#cloudKeyInput');
    if (keyInput) {
      keyInput.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') {
          event.preventDefault();
          submitKey();
        }
      });
    }
    loadCloudMode();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bind);
  } else {
    bind();
  }
})();
