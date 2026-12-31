'use strict';

(function () {
  const D = window.MG_DATA;
  let BOARD = D.BOARD;
  const BOARD_PRESETS = D.BOARD_PRESETS;
  const PLAYER_ICONS = D.PLAYER_ICONS;
  const GROUPS = D.GROUPS;
  const GROUP_ORDER = D.GROUP_ORDER;
  const RENT_MULTIPLIERS = D.RENT_MULTIPLIERS;
  const STATION_RENTS = D.STATION_RENTS;
  const LEVEL_NAMES = D.LEVEL_NAMES;
  const JAIL_BAIL = D.JAIL_BAIL;
  const GO_BONUS = D.GO_BONUS;
  const AUCTION_MIN = D.AUCTION_MIN;
  const AUCTION_STEP = D.AUCTION_STEP;
  const UTILITY_INCOME = D.UTILITY_INCOME;
  const FREE_PARKING_BASE = D.FREE_PARKING_BASE;
  const BANK_MIN_LOAN = D.BANK_MIN_LOAN;
  const BANK_STEP = D.BANK_STEP;
  const BANK_RESERVE_MIN = D.BANK_RESERVE_MIN;
  const BANK_RESERVE_MAX = D.BANK_RESERVE_MAX;
  const LOG_CATEGORIES = [
    { id: 'tax', label: '税务' },
    { id: 'jail', label: '监狱' },
    { id: 'card', label: '机会/命运' },
    { id: 'bank', label: '银行' },
    { id: 'rent', label: '租金' },
    { id: 'trade', label: '交易' },
    { id: 'build', label: '建造' },
    { id: 'auction', label: '拍卖' },
    { id: 'move', label: '移动' }
  ];
  const BANK_RESERVE_STEP = D.BANK_RESERVE_STEP;
  const SESSION_KEY = 'shanghai_fuchen.session.v1';
  const NAME_KEY = 'shanghai_fuchen.name.v1';
  const SOUND_KEY = 'shanghai_fuchen.sound.v1';
  const THEME_KEY = 'shanghai_fuchen.theme.v1';
  const CONTRAST_KEY = 'shanghai_fuchen.contrast.v1';
  const THEMES = [
    { id: 'daylight', name: '雾白石墨', en: 'DAYLIGHT', desc: '冷雾白 · 石墨棋框 · 苹果浅色', colors: ['#eef2f7', '#1b2025', '#c39a55', '#f8f5ee'] },
    { id: 'midnight', name: '午夜蓝金', en: 'MIDNIGHT', desc: '深海蓝 · 烟熏玻璃 · 香槟金', colors: ['#07131f', '#0e2233', '#d6b46a', '#f6eedb'] },
    { id: 'atelier', name: '暖沙石墨', en: 'ATELIER', desc: '炭黑 · 暖沙玻璃 · 铜金', colors: ['#171512', '#2b241c', '#c08a56', '#f3e8d6'] },
    { id: 'paper', name: '东方纸本', en: 'PAPER', desc: '宣纸米白 · 墨黑 · 朱砂', colors: ['#f4efe5', '#1c1e1b', '#b45f49', '#fbf7ec'] },
    { id: 'pine', name: '松烟墨金', en: 'PINE NOIR', desc: '松黑 · 墨绿玻璃 · 鎏金', colors: ['#0b1713', '#17342a', '#d4b06a', '#f3ead8'] }
  ];

  const $ = (selector, root) => (root || document).querySelector(selector);
  const $$ = (selector, root) => Array.from((root || document).querySelectorAll(selector));

  const ui = {
    state: null,
    meId: null,
    session: null,
    connected: false,
    hadConnection: false,
    busy: false,
    clickOrigin: null,
    busyButton: null,
    tab: 'log',
    chatDraft: '',
    chatFocused: false,
    chatSeenId: null,
    chatRoom: null,
    helpSection: null,
    manualModal: null,
    modalSig: '',
    rolling: false,
    rollingTimer: null,
    rollInterval: null,
    rollFaces: [1, 1],
    gameoverDismissed: false,
    lastTradeId: 0,
    forceModal: false,
    sound: true,
    tradeTargetId: null,
    bankruptConfirm: false,
    reconnectTimer: null,
    shareBase: window.location.origin,
    focus: false,
    boardScale: 1,
    bankMode: 'deposit',
    lastLogId: 0,
    theme: 'daylight',
    themeOpen: false,
    lobbyAdvanced: false,
    roomList: [],
    roomListTotal: 0,
    roomListSig: '',
    roomListLoaded: false,
    roomListLoading: false,
    roomListError: '',
    entryAccess: 'public',
    roomsOpen: false,
    relayMode: false,
    pwdJoin: null,
    activeScreen: null,
    auctionPeek: false,
    focusOwnerId: null,
    focusPreviewId: null,
    tradePrefill: null,
    sidebarPointerDown: false,
    sidebarPointerGrace: false,
    sidebarGraceTimer: null,
    sidebarRenderQueued: false,
    sidebarRenderedTab: null,
    gameHeaderSig: '',
    boardTilesSig: '',
    boardCenterSig: '',
    logJumpSeenId: 0,
    chatJumpSeenId: 0,
    smallBoardClicks: 0,
    smallBoardClickAt: 0,
    smallBoardRoom: null,
    nudgeUntil: 0,
    highContrast: false,
    clockOffset: 0,
    logFilter: [],
    logFilterCats: [],
    logFilterOpen: false,
    lastPositions: null,
    motionLock: false,
    motionActive: false,
    motionPlayerId: null,
    motionFrom: null,
    motionTimer: null,
    motionLayer: null,
    hiddenTokens: new Set(),
    cardRevealId: null,
    cardPendingId: null,
    sliderGeo: {}
  };

  let eventSource = null;
  let audioContext = null;

  /* 前端错误上报：云端入口写入结构化日志，本机服务只打到控制台。 */
  const clientErrorState = { count: 0, windowStart: Date.now(), lastKey: '', lastAt: 0 };
  function reportClientError(raw) {
    try {
      const message = String((raw && raw.message) || 'Unknown error').slice(0, 400);
      const source = String((raw && raw.source) || '').slice(0, 300);
      const stack = String((raw && raw.stack) || '').slice(0, 1400);
      const room = (ui && ui.state && ui.state.code) || '';
      const key = `${message}|${source}`;
      const now = Date.now();
      if (key === clientErrorState.lastKey && now - clientErrorState.lastAt < 5000) return;
      if (now - clientErrorState.windowStart > 60000) {
        clientErrorState.windowStart = now;
        clientErrorState.count = 0;
      }
      if (clientErrorState.count >= 12) return;
      clientErrorState.count += 1;
      clientErrorState.lastKey = key;
      clientErrorState.lastAt = now;
      fetch('/api/client-error', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message,
          source,
          stack,
          line: Number(raw && raw.line) || 0,
          col: Number(raw && raw.col) || 0,
          room,
          page: location.pathname
        }),
        keepalive: true
      }).catch(() => {});
    } catch (err) {
      /* 上报失败不能影响游戏 */
    }
  }
  window.addEventListener('error', (event) => {
    reportClientError({
      message: (event && (event.message || (event.error && event.error.message))) || 'error',
      source: event && event.filename,
      line: event && event.lineno,
      col: event && event.colno,
      stack: event && event.error && event.error.stack
    });
  });
  window.addEventListener('unhandledrejection', (event) => {
    const reason = event && event.reason;
    reportClientError({
      message: (reason && reason.message) || String(reason),
      stack: reason && reason.stack
    });
  });

  /* ------------------------------------------------------------------ */
  /* 基础工具                                                           */
  /* ------------------------------------------------------------------ */

  function clientMeta() {
    const device = document.documentElement.dataset.device === 'mobile' ? 'mobile' : 'desktop';
    const ua = navigator.userAgent || '';
    const embedded = /MicroMessenger|QQ\/|MQQBrowser|Weibo/i.test(ua);
    return { device, embedded };
  }

  function deviceBadge(p) {
    const mobile = p && p.device === 'mobile';
    const label = mobile
      ? (p.embedded ? '手机 · 内置浏览器' : '手机')
      : '电脑';
    const icon = mobile
      ? '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="2.5" width="10" height="19" rx="2"></rect><path d="M10.5 18.5h3"></path></svg>'
      : '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="4" width="19" height="13" rx="2"></rect><path d="M8 21h8M12 17v4"></path></svg>';
    return `<span class="device-badge ${mobile ? 'mobile' : 'desktop'}${p && p.embedded ? ' embedded' : ''}" title="${label}" aria-label="${label}">${icon}</span>`;
  }

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, (ch) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[ch]));
  }

  function money(value) {
    const n = Math.round(Number(value) || 0);
    return `¥${n.toLocaleString('zh-CN')}`;
  }

  function compactMoney(value) {
    const n = Math.round(Number(value) || 0);
    if (n >= 100000) return `¥${(n / 10000).toFixed(1)}万`;
    return `¥${n.toLocaleString('zh-CN')}`;
  }

  function pct(value) {
    const n = Number(value) || 0;
    return `${(n * 100).toFixed(2).replace(/\.?0+$/, '')}%`;
  }

  function timeText(ts) {
    try {
      return new Date(ts).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
    } catch (err) {
      return '';
    }
  }

  function loadJSON(key) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (err) {
      return null;
    }
  }

  function saveJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (err) {
      /* 隐私模式忽略 */
    }
  }

  function removeKey(key) {
    try {
      localStorage.removeItem(key);
    } catch (err) {
      /* ignore */
    }
  }

  function getState() {
    return ui.state;
  }

  function me() {
    if (!ui.state) return null;
    return ui.state.players.find((p) => p.id === ui.meId) || null;
  }

  function playerById(id) {
    if (!ui.state) return null;
    return ui.state.players.find((p) => p.id === id) || null;
  }

  function currentPlayer() {
    const s = ui.state;
    if (!s || !s.game) return null;
    return playerById(s.game.turn.playerId);
  }

  function playerBankDebt(p) {
    return p ? (p.loan || 0) + (p.relief || 0) + (p.arrears || 0) : 0;
  }

  function roundUpMoney(value) {
    return Math.ceil((Number(value) || 0) / 10) * 10;
  }

  function projectedSettlement(p, overrides) {
    const g = ui.state && ui.state.game;
    const bank = (g && g.bank) || {};
    const opts = overrides || {};
    const tiers = Array.isArray(bank.loanTiers) && bank.loanTiers.length
      ? bank.loanTiers
      : [{ limit: 20000, rate: 0.02 }, { limit: 50000, rate: 0.03 }, { limit: null, rate: 0.045 }];
    const loan = Math.max(0, opts.loan !== undefined ? Number(opts.loan) || 0 : Number(p.loan) || 0);
    const relief = Math.max(0, opts.relief !== undefined ? Number(opts.relief) || 0 : Number(p.relief) || 0);
    const arrears = Math.max(0, opts.arrears !== undefined ? Number(opts.arrears) || 0 : Number(p.arrears) || 0);
    const arrearsBaseRaw = opts.arrearsBase !== undefined ? Number(opts.arrearsBase) || 0 : Number(p.arrearsBase) || 0;
    const cash = Math.max(0, opts.cash !== undefined ? Number(opts.cash) || 0 : Number(p.cash) || 0);
    const deposit = Math.max(0, opts.deposit !== undefined ? Number(opts.deposit) || 0 : Number(p.deposit) || 0);
    let remaining = loan;
    let prev = 0;
    let fee = 0;
    for (const tier of tiers) {
      const rawLimit = tier.limit;
      const limit = rawLimit === null || rawLimit === undefined || !Number.isFinite(Number(rawLimit))
        ? Infinity
        : Number(rawLimit);
      const width = limit === Infinity ? remaining : Math.max(0, Math.min(remaining, limit - prev));
      fee += width * (Number(tier.rate) || 0);
      remaining -= width;
      prev = limit;
      if (remaining <= 0) break;
    }
    const loanInterest = roundUpMoney(fee);
    const reliefInterest = roundUpMoney(relief * (Number(bank.reliefRate) || 0.02));
    const arrearsPenalty = arrears > 0
      ? roundUpMoney((arrearsBaseRaw > 0 ? arrearsBaseRaw : arrears) * (Number(bank.overdueRate) || 0.05))
      : 0;
    const due = loanInterest + reliefInterest + arrearsPenalty;
    const available = cash + deposit;
    return {
      due,
      interest: loanInterest + reliefInterest,
      penalty: arrearsPenalty,
      available,
      newArrears: Math.max(0, due - available)
    };
  }

  function paymentAfterState(p, amount) {
    let cash = p.cash;
    let deposit = p.deposit || 0;
    let need = Math.max(0, Number(amount) || 0);
    const fromCash = Math.min(cash, need);
    cash -= fromCash;
    need -= fromCash;
    const fromDeposit = Math.min(deposit, need);
    deposit -= fromDeposit;
    need -= fromDeposit;
    return { cash, deposit, loan: p.loan, relief: p.relief, arrears: p.arrears, arrearsBase: p.arrearsBase, shortfall: need };
  }

  function settlementPreviewHTML(p, after, label) {
    if (!p) return '';
    const premise = projectedSettlement(p, after);
    return `<div class="settlement-preview">
      <div class="settlement-preview-title">
        <span>${esc(label || '本次付款后')}</span>
        ${after && after.shortfall > 0 ? `<em>仍缺 ${money(after.shortfall)}</em>` : ''}
      </div>
      <div class="settlement-preview-grid">
        <div><span>可用现金+存款</span><b>${money(premise.available)}</b></div>
        <div><span>回合末利息/罚息</span><b>${money(premise.due)}</b></div>
        <div><span>预计新增欠息</span><b class="${premise.newArrears > 0 ? 'danger' : ''}">${money(premise.newArrears)}</b></div>
      </div>
    </div>`;
  }

  function topUpInfo(p, pending) {
    const g = ui.state.game;
    const bank = g.bank || {};
    const liquidity = Math.max(0, Number(bank.liquidity) || 0);
    const need = Math.max(0, pending.amount - p.cash);
    const depositUse = Math.min(p.deposit || 0, need, liquidity);
    const remaining = need - depositUse;
    let borrow = 0;
    let can = true;
    if (remaining > 0) {
      if ((p.arrears || 0) > 0) {
        can = false;
      } else {
        const available = Math.min(
          p.borrowable || 0,
          Math.floor(Math.max(0, liquidity - depositUse) / BANK_STEP) * BANK_STEP
        );
        borrow = Math.max(BANK_MIN_LOAN, Math.ceil(remaining / BANK_STEP) * BANK_STEP);
        if (borrow > available) can = false;
      }
    }
    return { need, depositUse, borrow, can, remaining };
  }

  function paymentBankControlsHTML(p, pending) {
    const g = ui.state.game;
    const bank = g.bank || {};
    const deposit = Math.max(0, Number(p.deposit) || 0);
    const liquidity = Math.max(0, Number(bank.liquidity) || 0);
    const withdrawMax = Math.min(deposit, liquidity);
    const info = topUpInfo(p, pending);
    const canTopUp = info.need > 0 && info.can;
    if (!withdrawMax && !canTopUp) return '';
    return `<div class="payment-bank">
      <div class="payment-bank-head">
        <b>资金周转</b>
        <span>存款 ${money(deposit)} · 可借 ${money(p.borrowable || 0)}${canTopUp ? ` · 一键补足 ${money(info.need)}` : ''}</span>
      </div>
      <div class="payment-bank-row">
        <input id="paymentWithdraw" type="number" min="1" step="1" max="${withdrawMax}" placeholder="取款金额" ${withdrawMax > 0 ? '' : 'disabled'}>
        <button class="btn btn-ghost btn-sm" type="button" data-act="paymentWithdraw" ${withdrawMax > 0 ? '' : 'disabled'}>取款</button>
        <button class="btn btn-dark btn-sm" type="button" data-act="paymentTopUp" ${canTopUp ? '' : 'disabled'}>${info.need > 0 ? `一键补足缺口 ${money(info.need)}` : '无需补足'}</button>
      </div>
      <p class="trade-note">取款按输入金额从存款转入现金；一键补足会先用存款、不足部分再按规则借款，之后仍需点击支付。取款受银行可兑付资金限制。</p>
    </div>`;
  }

  function isSpectating() {
    const p = me();
    return Boolean(p && p.spectating);
  }

  function isTrueSpectator() {
    const s = ui.state;
    return Boolean(s && Array.isArray(s.spectators) && s.spectators.some((v) => v.id === ui.meId));
  }

  function isSelfAiManaged() {
    const p = me();
    return Boolean(p && p.aiManaged && !p.isBot && !p.spectating);
  }

  function isPassiveSelf() {
    return isSpectating() || isTrueSpectator() || isSelfAiManaged();
  }

  function isAllBotsTestHost() {
    const s = ui.state;
    const p = me();
    return Boolean(s && s.allBotsMode && s.hostId === ui.meId && p && p.aiManaged && p.spectating && !p.isBot);
  }

  function applyOwnerFocus() {
    const s = ui.state;
    const g = s && s.game;
    const board = $('#board');
    const legend = $('#boardLegend');
    const previewPlayer = ui.focusPreviewId && g ? playerById(ui.focusPreviewId) : null;
    const previewValid = Boolean(previewPlayer && ownedProps(previewPlayer.id).length);
    let activeId = previewValid ? ui.focusPreviewId : (ui.focusOwnerId || null);
    const player = activeId && g ? playerById(activeId) : null;
    const count = player ? ownedProps(player.id).length : 0;
    if (!player || !count) activeId = null;
    if (board) {
      board.classList.toggle('owner-focus-active', Boolean(activeId));
      $$('#board .tile').forEach((el) => {
        const index = Number(el.dataset.index);
        const prop = g && g.properties[index];
        const target = Boolean(activeId && prop && prop.ownerId === activeId);
        el.classList.toggle('owner-focus-target', target);
        el.classList.toggle('owner-focus-dim', Boolean(activeId) && !target);
      });
    }
    if (legend) {
      legend.classList.toggle('owner-focus-legend', Boolean(activeId));
      if (activeId) {
        const preview = previewValid && ui.focusPreviewId === activeId;
        const showExit = Boolean(ui.focusOwnerId && !preview);
        legend.innerHTML = `<i class="legend-owner legend-focus"></i>${preview ? '预览' : '正在高亮'}：${esc(player.emoji)} ${esc(player.name)} · ${count} 处地产${showExit ? ' <button class="foot-link" type="button" data-act="clearOwnerFocus">退出高亮</button>' : ''}`;
      } else {
        legend.innerHTML = '<i class="legend-token"></i> 头像 = 玩家位置 <i class="legend-owner"></i> 左上色角 + 外框 = 业主';
      }
    }
  }

  function pinOwnerFocus(playerId) {
    const hasProps = Boolean(ui.state && ui.state.game && ownedProps(playerId).length);
    if (!hasProps) ui.focusOwnerId = null;
    else ui.focusOwnerId = playerId;
    ui.focusPreviewId = null;
    applyOwnerFocus();
    renderGameHeader();
  }

  function clearOwnerFocus() {
    ui.focusOwnerId = null;
    ui.focusPreviewId = null;
    applyOwnerFocus();
    renderGameHeader();
  }

  function isMyTurn() {
    return Boolean(ui.state && ui.state.game && ui.state.game.phase !== 'ended' && ui.state.game.turn.playerId === ui.meId && !isPassiveSelf());
  }

  function aiDifficultyLabel(value) {
    return { easy: '简单', standard: '普通' }[value] || '普通';
  }

  function setActiveBoard(size) {
    BOARD = D.BOARDS[size] || D.BOARD;
  }

  function tileAt(index) {
    return BOARD[index] || null;
  }

  function groupFor(tile) {
    if (!tile || !tile.group) return null;
    if (tile.type === 'station') return { name: '车站', color: '#56616b' };
    if (tile.type === 'utility') return { name: '公用事业', color: '#697f86' };
    return GROUPS[tile.group] || null;
  }

  function ownedProps(playerId) {
    const s = ui.state;
    if (!s || !s.game) return [];
    return BOARD.filter((tile) => {
      if (!['property', 'station', 'utility'].includes(tile.type)) return false;
      const prop = s.game.properties[tile.i];
      return prop && prop.ownerId === playerId;
    });
  }

  function buildingLevels(playerId) {
    const s = ui.state;
    if (!s || !s.game) return 0;
    return Object.keys(s.game.properties).reduce((sum, key) => {
      const prop = s.game.properties[key];
      if (prop.ownerId !== playerId) return sum;
      return sum + (prop.level || 0);
    }, 0);
  }

  function formatGroupName(tile) {
    if (!tile) return '';
    if (tile.type === 'station') return '交通枢纽';
    if (tile.type === 'utility') return '公用事业';
    return GROUPS[tile.group] ? GROUPS[tile.group].name : '';
  }

  function currentTurnLabel() {
    const s = ui.state;
    if (!s || !s.game) return '';
    const p = currentPlayer();
    return p ? p.name : '';
  }

  function isNormalPhase(game) {
    return game && (game.phase === 'awaitRoll' || game.phase === 'awaitEnd') && !game.pending && !game.auction;
  }

  function bankAccessForMe(game) {
    const normal = isNormalPhase(game);
    const pendingActor = game && game.pending
      ? (game.pending.debtorId || game.pending.playerId || null)
      : null;
    const otherPending = Boolean(game && game.pending && pendingActor !== ui.meId);
    return {
      normal,
      otherPending,
      auction: Boolean(game && game.phase === 'auction'),
      all: normal || otherPending
    };
  }

  function phaseLabel(game) {
    if (!game) return '';
    if (game.phase === 'ended') return '已结束';
    if (game.phase === 'purchase') return '购买决策';
    if (game.phase === 'upgrade') return '地产加盖';
    if (game.phase === 'card') return '抽取卡牌';
    if (game.phase === 'rent') return '支付租金';
    if (game.phase === 'debt') return '债务处理';
    if (game.phase === 'auction') return '拍卖中';
    if (game.phase === 'awaitRoll') return game.turn.hasRolled ? '可再行动' : '等待掷骰';
    if (game.phase === 'awaitEnd' && game.turn && game.turn.skipRoll) return '免费停车休息';
    if (game.phase === 'awaitEnd') return '等待结束回合';
    return game.phase;
  }

  function saveSession(code, token, playerId) {
    ui.session = { code, token, playerId };
    saveJSON(SESSION_KEY, ui.session);
  }

  function clearSession() {
    ui.session = null;
    removeKey(SESSION_KEY);
    if (eventSource) {
      eventSource.close();
      eventSource = null;
    }
    ui.connected = false;
  }

  function cleanRoomCode(value) {
    return String(value || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  }

  function toast(message, type, ms) {
    const host = $('#toastHost');
    if (!host) return;
    const node = document.createElement('div');
    node.className = `toast ${type || ''}`;
    const icon = type === 'error' ? '!' : type === 'success' ? '✓' : '·';
    node.innerHTML = `<span class="toast-icon">${icon}</span><span>${esc(message)}</span>`;
    host.appendChild(node);
    setTimeout(() => {
      node.style.opacity = '0';
      node.style.transform = 'translateY(6px)';
      node.style.transition = 'opacity .2s, transform .2s';
      setTimeout(() => node.remove(), 220);
    }, ms || 3200);
  }

  function setLandingError(message) {
    const node = $('#landingError');
    if (node) node.textContent = message || '';
  }

  let confirmTimer = null;
  let activeConfirm = null;

  function closeConfirm() {
    if (confirmTimer) {
      clearInterval(confirmTimer);
      confirmTimer = null;
    }
    activeConfirm = null;
    const root = $('#confirmRoot');
    if (root) root.innerHTML = '';
  }

  function openConfirm(config) {
    closeConfirm();
    activeConfirm = config;
    const root = $('#confirmRoot');
    if (!root) return;
    root.innerHTML = `
      <div class="confirm-backdrop">
        <div class="confirm-card ${config.tone === 'danger' ? 'danger' : ''}" role="dialog" aria-modal="true" aria-label="${esc(config.title)}">
          <p class="confirm-eyebrow">${esc(config.eyebrow || 'PLEASE CONFIRM')}</p>
          <h3>${esc(config.title)}</h3>
          <p class="confirm-message">${esc(config.message)}</p>
          <div class="confirm-actions">
            <button class="btn btn-ghost" type="button" data-confirm-cancel>取消</button>
            <button class="btn btn-danger" type="button" data-confirm-ok disabled></button>
          </div>
          <p class="confirm-hint">确认按钮将在 2 秒后可用</p>
        </div>
      </div>`;
    const ok = root.querySelector('[data-confirm-ok]');
    const cancel = root.querySelector('[data-confirm-cancel]');
    const backdrop = root.querySelector('.confirm-backdrop');
    const label = config.label || '确认';
    const deadline = Date.now() + 2000;
    const tick = () => {
      const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      ok.disabled = left > 0;
      ok.textContent = left > 0 ? `${label} (${left}s)` : label;
      if (left <= 0 && confirmTimer) {
        clearInterval(confirmTimer);
        confirmTimer = null;
      }
    };
    tick();
    confirmTimer = setInterval(tick, 100);
    cancel.addEventListener('click', closeConfirm);
    backdrop.addEventListener('click', (event) => {
      if (event.target === backdrop) closeConfirm();
    });
    ok.addEventListener('click', () => {
      if (ok.disabled || !activeConfirm) return;
      const action = activeConfirm.onConfirm;
      closeConfirm();
      action();
    });
  }

  function applyTheme(themeId, persist) {
    const valid = THEMES.some((theme) => theme.id === themeId) ? themeId : 'daylight';
    ui.theme = valid;
    document.documentElement.dataset.theme = valid;
    document.documentElement.style.colorScheme = ['midnight', 'atelier', 'pine'].includes(valid) ? 'dark' : 'light';
    if (persist) saveJSON(THEME_KEY, valid);
    renderThemePanel();
  }

  function applyContrast(enabled, persist) {
    ui.highContrast = Boolean(enabled);
    document.documentElement.dataset.contrast = ui.highContrast ? 'high' : 'normal';
    if (persist) saveJSON(CONTRAST_KEY, ui.highContrast);
    renderThemePanel();
  }

  function renderThemePanel() {
    const panel = $('#themePanel');
    if (!panel) return;
    panel.hidden = !ui.themeOpen;
    if (!ui.themeOpen) return;
    panel.innerHTML = `
      <div class="theme-panel-head">
        <div><b>界面主题</b><small>只改变你的屏幕，不影响其他玩家</small></div>
        <button class="theme-close" type="button" data-act="closeTheme" aria-label="关闭主题面板">×</button>
      </div>
      <div class="theme-grid">
        ${THEMES.map((theme) => `
          <button class="theme-card ${theme.special ? 'special' : ''} ${ui.theme === theme.id ? 'active' : ''}" type="button" data-act="themeChoice" data-theme="${theme.id}" style="--p1:${theme.colors[0]};--p2:${theme.colors[1]};--p3:${theme.colors[2]};--p4:${theme.colors[3]}">
            <span class="theme-preview"><i></i><i></i><i></i></span>
            <span class="theme-card-copy"><b>${theme.name}</b><small>${theme.en}${theme.special ? ' · SPECIAL' : ''}</small><em>${theme.desc}</em></span>
          </button>`).join('')}
      </div>
      <button class="contrast-toggle ${ui.highContrast ? 'on' : ''}" type="button" data-act="contrast">高对比模式：${ui.highContrast ? '开' : '关'}</button>
      <p class="theme-panel-note">主题保存在本机浏览器中，刷新后仍然保留。当前玩家：<b>${esc(me() ? me().name : '未入座')}</b></p>`;
  }

  function showScreen(name) {
    const landing = $('#landing');
    const lobby = $('#lobby');
    const game = $('#game');
    landing.hidden = name !== 'landing';
    lobby.hidden = name !== 'lobby';
    game.hidden = name !== 'game';
    if (ui.activeScreen !== name) {
      const active = name === 'landing' ? landing : name === 'lobby' ? lobby : game;
      active.classList.remove('screen-enter');
      void active.offsetWidth;
      active.classList.add('screen-enter');
      setTimeout(() => active.classList.remove('screen-enter'), 620);
      ui.activeScreen = name;
    }
  }

  /* ------------------------------------------------------------------ */
  /* 音效                                                               */
  /* ------------------------------------------------------------------ */

  function ensureAudio() {
    if (!ui.sound) return null;
    if (!audioContext) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      try {
        audioContext = new Ctx();
      } catch (err) {
        return null;
      }
    }
    if (audioContext.state === 'suspended') audioContext.resume().catch(() => {});
    return audioContext;
  }

  function tone(freq, duration, type, volume, delay, endFreq) {
    const ctx = ensureAudio();
    if (!ctx) return;
    const start = ctx.currentTime + (delay || 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, start);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), start + duration);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume || 0.03, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.03);
  }

  function noise(duration, volume, delay, filterType, frequency) {
    const ctx = ensureAudio();
    if (!ctx) return;
    const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      const envelope = 1 - i / length;
      data[i] = (Math.random() * 2 - 1) * envelope * envelope;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType || 'lowpass';
    filter.frequency.setValueAtTime(frequency || 1000, ctx.currentTime);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume || 0.018, ctx.currentTime);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(ctx.currentTime + (delay || 0));
  }

  function sfx(name) {
    if (!ui.sound) return;
    if (name === 'click') {
      tone(620, 0.04, 'triangle', 0.012);
      tone(880, 0.035, 'sine', 0.007, 0.018);
    } else if (name === 'dice') {
      noise(0.22, 0.022, 0, 'bandpass', 850);
      tone(250, 0.04, 'square', 0.018, 0.02);
      tone(320, 0.04, 'square', 0.016, 0.09);
      tone(210, 0.05, 'square', 0.018, 0.17);
    } else if (name === 'diceLand') {
      noise(0.09, 0.026, 0, 'bandpass', 620);
      tone(145, 0.055, 'triangle', 0.02);
      tone(92, 0.07, 'sine', 0.016, 0.02);
    } else if (name === 'step') {
      tone(520, 0.022, 'sine', 0.006);
      tone(780, 0.018, 'triangle', 0.003, 0.008);
    } else if (name === 'coin' || name === 'rent') {
      tone(1046, 0.06, 'sine', 0.02);
      tone(1568, 0.09, 'sine', 0.016, 0.045);
      tone(2093, 0.08, 'sine', 0.008, 0.09);
    } else if (name === 'tax') {
      tone(740, 0.08, 'triangle', 0.018);
      tone(520, 0.1, 'triangle', 0.016, 0.06);
    } else if (name === 'buy') {
      noise(0.08, 0.012, 0, 'highpass', 1600);
      tone(1174, 0.07, 'sine', 0.019);
      tone(1760, 0.1, 'sine', 0.014, 0.06);
      tone(880, 0.08, 'triangle', 0.012, 0.13);
    } else if (name === 'build') {
      noise(0.12, 0.028, 0, 'lowpass', 520);
      tone(130, 0.09, 'sine', 0.03, 0.02, 82);
      noise(0.09, 0.02, 0.11, 'bandpass', 900);
      tone(196, 0.08, 'triangle', 0.018, 0.13);
    } else if (name === 'gavel') {
      noise(0.1, 0.03, 0, 'lowpass', 360);
      tone(82, 0.16, 'sine', 0.035, 0.01, 54);
      tone(160, 0.07, 'square', 0.01, 0.02);
    } else if (name === 'card') {
      noise(0.2, 0.014, 0, 'highpass', 1200);
      tone(520, 0.1, 'triangle', 0.017);
      tone(780, 0.12, 'triangle', 0.014, 0.07);
    } else if (name === 'trade') {
      tone(392, 0.1, 'triangle', 0.018);
      tone(523, 0.12, 'triangle', 0.018, 0.11);
      tone(784, 0.1, 'sine', 0.012, 0.21);
    } else if (name === 'bank') {
      tone(880, 0.07, 'sine', 0.018);
      tone(1174, 0.07, 'sine', 0.017, 0.07);
      tone(1568, 0.12, 'sine', 0.014, 0.14);
    } else if (name === 'jail') {
      noise(0.18, 0.018, 0, 'bandpass', 1600);
      tone(110, 0.24, 'square', 0.02, 0.02, 78);
      tone(70, 0.22, 'sawtooth', 0.012, 0.14);
    } else if (name === 'utility') {
      tone(88, 0.35, 'sawtooth', 0.01);
      tone(176, 0.3, 'sine', 0.008, 0.02);
      tone(352, 0.2, 'sine', 0.006, 0.06);
    } else if (name === 'turn') {
      tone(523, 0.1, 'sine', 0.017);
      tone(659, 0.12, 'sine', 0.015, 0.09);
      tone(784, 0.16, 'sine', 0.012, 0.18);
    } else if (name === 'win') {
      [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.3, 'triangle', 0.026, i * 0.12));
      noise(0.5, 0.012, 0.1, 'highpass', 2500);
    } else if (name === 'nudge') {
      tone(880, 0.1, 'sine', 0.03);
      tone(1320, 0.12, 'sine', 0.022, 0.11);
      tone(880, 0.1, 'sine', 0.03, 0.25);
      tone(1320, 0.16, 'sine', 0.022, 0.36);
    } else if (name === 'error') {
      tone(190, 0.16, 'sawtooth', 0.022);
      tone(135, 0.2, 'sawtooth', 0.02, 0.11);
    }
  }

  const LOG_SOUNDS = {
    buy: 'buy',
    rent: 'rent',
    tax: 'tax',
    pot: 'coin',
    money: 'coin',
    build: 'build',
    auction: 'gavel',
    trade: 'trade',
    bank: 'bank',
    jail: 'jail',
    utility: 'utility',
    card: 'card',
    mortgage: 'coin',
    win: 'win',
    danger: 'error'
  };

  /* ------------------------------------------------------------------ */
  /* 网络                                                               */
  /* ------------------------------------------------------------------ */

  async function api(path, payload) {
    const res = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload || {})
    });
    let data = {};
    try {
      data = await res.json();
    } catch (err) {
      data = {};
    }
    if (!res.ok || data.ok === false) {
      const error = new Error(data.error || `请求失败（${res.status}）`);
      error.code = data.code || 'HTTP';
      error.status = res.status;
      throw error;
    }
    return data;
  }

  function connectStream() {
    if (!ui.session) return;
    if (eventSource) eventSource.close();
    ui.connected = false;
    const url = `/api/stream?code=${encodeURIComponent(ui.session.code)}&token=${encodeURIComponent(ui.session.token)}`;
    eventSource = new EventSource(url);
    eventSource.addEventListener('open', () => {
      ui.connected = true;
      ui.hadConnection = true;
      $('#connectionBanner').hidden = true;
      if (ui.state) render();
    });
    eventSource.addEventListener('hello', () => {});
    eventSource.addEventListener('state', (event) => {
      try {
        const state = JSON.parse(event.data);
        applyState(state, 'stream');
      } catch (err) {
        /* ignore malformed */
      }
    });
    eventSource.addEventListener('nudge', (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data && data.targetId === ui.meId) sfx('nudge');
      } catch (err) {
        /* ignore malformed */
      }
    });
    eventSource.addEventListener('kicked', (event) => {
      let message = '你已被移出房间。';
      try {
        const data = JSON.parse(event.data);
        if (data && data.message) message = data.message;
      } catch (err) {
        /* ignore */
      }
      leaveLocal(message);
    });
    eventSource.addEventListener('closed', (event) => {
      let message = '房主关闭了房间。';
      try {
        const data = JSON.parse(event.data);
        if (data && data.message) message = data.message;
      } catch (err) {
        /* ignore */
      }
      leaveLocal(message);
    });
    eventSource.addEventListener('error', () => {
      ui.connected = false;
      if (ui.hadConnection && ui.state) {
        clearTimeout(ui.reconnectTimer);
        ui.reconnectTimer = setTimeout(() => {
          if (!ui.connected) {
            $('#connectionBanner').hidden = false;
            render();
          }
        }, 1600);
      }
    });
  }

  function playStateSounds(prev, next) {
    if (!next.game) {
      ui.lastLogId = 0;
      return;
    }
    const logs = next.game.log || [];
    const isNewGame = !prev || !prev.game || prev.code !== next.code || prev.game.startedAt !== next.game.startedAt;
    if (isNewGame) {
      ui.lastLogId = logs.length ? logs[logs.length - 1].id : 0;
    } else {
      const fresh = logs.filter((entry) => entry.id > ui.lastLogId);
      if (fresh.length) {
        ui.lastLogId = fresh[fresh.length - 1].id;
        const sounds = [];
        fresh.forEach((entry) => {
          const sound = LOG_SOUNDS[entry.type];
          if (sound && !sounds.includes(sound)) sounds.push(sound);
        });
        sounds.slice(-3).forEach((sound, index) => {
          setTimeout(() => sfx(sound), index * 95);
        });
      }
    }
    if (
      prev &&
      prev.game &&
      prev.game.turn &&
      next.game.turn &&
      prev.game.turn.playerId !== next.game.turn.playerId &&
      next.game.phase !== 'ended'
    ) {
      setTimeout(() => sfx('turn'), 110);
    }
  }

  function snapshotPositions(state) {
    const map = {};
    if (state && state.game && state.players) {
      state.players.forEach((p) => {
        if (!p.bankrupt) map[p.id] = p.position;
      });
    }
    return map;
  }

  function samePositions(a, b) {
    if (!a || !b) return false;
    const keys = Object.keys(a);
    if (keys.length !== Object.keys(b).length) return false;
    return keys.every((key) => a[key] === b[key]);
  }

  function planMovement(prev, next) {
    if (!prev || !prev.game || !next || !next.game) return null;
    const fromMap = ui.lastPositions || snapshotPositions(prev);
    const candidates = next.players.filter((p) => (
      !p.bankrupt &&
      fromMap[p.id] != null &&
      fromMap[p.id] !== p.position
    ));
    if (!candidates.length) return null;
    const player = candidates.find((p) => p.id === next.game.turn.playerId) || candidates[0];
    const from = fromMap[player.id];
    const to = player.position;
    const total = next.boardLength || BOARD.length;
    const steps = (to - from + total) % total;
    if (!steps) return null;
    const dice = next.game.lastDice || [0, 0];
    const diceSum = (Number(dice[0]) || 0) + (Number(dice[1]) || 0);
    const walk = steps <= 12 && diceSum === steps && !player.inJail;
    return {
      playerId: player.id,
      from,
      to,
      steps,
      walk,
      color: player.color,
      emoji: player.emoji,
      name: player.name
    };
  }

  function tileCenter(index, board, boardRect) {
    const el = board.querySelector(`[data-index="${index}"]`);
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    return {
      x: rect.left - boardRect.left + rect.width / 2,
      y: rect.top - boardRect.top + rect.height / 2,
      w: rect.width,
      h: rect.height
    };
  }

  function finishMotion() {
    if (ui.motionTimer) {
      clearTimeout(ui.motionTimer);
      ui.motionTimer = null;
    }
    if (ui.motionLayer) {
      ui.motionLayer.remove();
      ui.motionLayer = null;
    }
    ui.hiddenTokens.clear();
    ui.motionLock = false;
    ui.motionActive = false;
    ui.motionPlayerId = null;
    ui.motionFrom = null;
    if (ui.state && ui.state.game && ui.state.phase !== 'lobby') {
      renderBoardArea();
      renderModals();
    }
  }

  function completeMotion(move) {
    if (ui.motionLayer) {
      ui.motionLayer.remove();
      ui.motionLayer = null;
    }
    clearTimeout(ui.motionTimer);
    ui.hiddenTokens.clear();
    renderBoardArea();
    showArrivalRing(move.to);
    const landedTile = $(`#board .tile[data-index="${move.to}"]`);
    if (landedTile) {
      landedTile.classList.remove('fx-land');
      void landedTile.offsetWidth;
      landedTile.classList.add('fx-land');
      setTimeout(() => landedTile.classList.remove('fx-land'), 820);
    }
    ui.motionTimer = setTimeout(() => {
      ui.motionLock = false;
      ui.motionActive = false;
      ui.motionPlayerId = null;
      ui.motionFrom = null;
      if (ui.state && ui.state.phase !== 'lobby') {
        renderBoardArea();
        renderModals();
      }
    }, 820);
  }

  function showArrivalRing(index) {
    const board = $('#board');
    if (!board) return;
    const boardRect = board.getBoundingClientRect();
    const center = tileCenter(index, board, boardRect);
    if (!center) return;
    const outer = document.createElement('div');
    outer.className = 'arrival-ring outer';
    outer.style.left = `${center.x}px`;
    outer.style.top = `${center.y}px`;
    outer.style.width = `${Math.max(28, center.w * 2.35)}px`;
    outer.style.height = `${Math.max(28, center.h * 2.35)}px`;
    const inner = document.createElement('div');
    inner.className = 'arrival-ring inner';
    inner.style.left = `${center.x}px`;
    inner.style.top = `${center.y}px`;
    inner.style.width = `${Math.max(20, center.w * 1.35)}px`;
    inner.style.height = `${Math.max(20, center.h * 1.35)}px`;
    board.appendChild(outer);
    board.appendChild(inner);
    setTimeout(() => {
      outer.remove();
      inner.remove();
    }, 900);
  }

  function playTileFx(entries) {
    if (!entries || !entries.length) return;
    requestAnimationFrame(() => {
      const board = $('#board');
      if (!board) return;
      entries.forEach((entry) => {
        const tileEl = board.querySelector(`.tile[data-index="${entry.tileIndex}"]`);
        if (!tileEl) return;
        const cls = entry.fx === 'build' ? 'fx-build' : entry.fx === 'buy' ? 'fx-buy' : '';
        if (!cls) return;
        tileEl.classList.remove(cls);
        void tileEl.offsetWidth;
        tileEl.classList.add(cls);
        setTimeout(() => tileEl.classList.remove(cls), 980);
      });
    });
  }

  function triggerTurnSwitch() {
    const game = $('#game');
    if (!game) return;
    game.classList.remove('turn-switch');
    void game.offsetWidth;
    game.classList.add('turn-switch');
    setTimeout(() => game.classList.remove('turn-switch'), 900);
  }

  function prefersReducedMotion() {
    return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function gameBoardCenter() {
    const board = $('#board');
    if (!board) return null;
    const rect = board.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    return { x: rect.left + rect.width * 0.5, y: rect.top + rect.height * 0.5, rect };
  }

  function playerRowPoint(playerId) {
    const row = document.querySelector(`.player-row[data-id="${playerId}"]`);
    if (!row) return null;
    const rect = row.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  }

  function showTurnHandoff(player) {
    if (!player || prefersReducedMotion()) return;
    const layer = $('#fxLayer');
    const center = gameBoardCenter();
    if (!layer || !center) return;
    const el = document.createElement('div');
    el.className = 'fx-turn-handoff';
    el.style.left = `${center.x}px`;
    el.style.top = `${center.rect.top + center.rect.height * 0.28}px`;
    el.style.setProperty('--player-color', player.color || '#d2b06a');
    el.innerHTML = `<span class="fx-turn-kicker">TURN</span><b>${esc(player.emoji)} ${esc(player.name)}</b>`;
    layer.appendChild(el);
    setTimeout(() => el.remove(), 1150);
  }

  function playRentFx(entry, state) {
    if (!entry || prefersReducedMotion()) return;
    const layer = $('#fxLayer');
    const g = state && state.game;
    if (!layer || !g) return;
    const players = state.players || [];
    const sorted = players.slice().sort((a, b) => String(b.name).length - String(a.name).length);
    const payer = sorted.find((p) => entry.text.startsWith(`${p.name} 向 `));
    const creditor = sorted.find((p) => entry.text.includes(`向 ${p.name} 支付`));
    const central = gameBoardCenter();
    if (!central) return;
    const bankTarget = document.querySelector('#game .center-economy');
    let bankPoint = null;
    if (bankTarget) {
      const b = bankTarget.getBoundingClientRect();
      if (b.width && b.height) bankPoint = { x: b.left + b.width / 2, y: b.top + b.height / 2 };
    }
    const from = (payer && playerRowPoint(payer.id)) || { x: central.x, y: central.rect.top + central.rect.height * 0.36 };
    const to = (creditor && playerRowPoint(creditor.id)) || bankPoint || { x: central.x, y: central.rect.top + central.rect.height * 0.5 };
    if (payer) {
      const row = document.querySelector(`.player-row[data-id="${payer.id}"]`);
      if (row) {
        row.classList.remove('fx-money-out');
        void row.offsetWidth;
        row.classList.add('fx-money-out');
        setTimeout(() => row.classList.remove('fx-money-out'), 900);
      }
    }
    if (creditor) {
      const row = document.querySelector(`.player-row[data-id="${creditor.id}"]`);
      if (row) {
        row.classList.remove('fx-money-in');
        void row.offsetWidth;
        row.classList.add('fx-money-in');
        setTimeout(() => row.classList.remove('fx-money-in'), 900);
      }
    }
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    for (let i = 0; i < 6; i += 1) {
      const coin = document.createElement('span');
      coin.className = 'fx-coin';
      coin.textContent = '¥';
      const spread = i - 2.5;
      const startX = from.x + spread * 4;
      const startY = from.y + spread * 2;
      coin.style.left = `${startX}px`;
      coin.style.top = `${startY}px`;
      layer.appendChild(coin);
      const anim = coin.animate([
        { transform: 'translate(-50%, -50%) scale(.55)', opacity: 0 },
        { transform: 'translate(-50%, -50%) scale(1)', opacity: 1, offset: 0.18 },
        { transform: `translate(calc(-50% + ${dx + spread * 3}px), calc(-50% + ${dy - spread * 2}px)) scale(1)`, opacity: 1, offset: 0.88 },
        { transform: `translate(calc(-50% + ${dx + spread * 3}px), calc(-50% + ${dy - spread * 2}px)) scale(.7)`, opacity: 0 }
      ], {
        duration: 760 + i * 45,
        delay: i * 35,
        easing: 'cubic-bezier(.2, .72, .2, 1)',
        fill: 'both'
      });
      const removeCoin = () => coin.remove();
      anim.onfinish = removeCoin;
      anim.oncancel = removeCoin;
    }
  }

  function showTradeSeal() {
    if (prefersReducedMotion()) return;
    const layer = $('#fxLayer');
    const center = gameBoardCenter();
    if (!layer || !center) return;
    const seal = document.createElement('div');
    seal.className = 'fx-trade-seal';
    seal.style.left = `${center.x}px`;
    seal.style.top = `${center.y}px`;
    seal.innerHTML = '<small>TRADE CLOSED</small><b>交易成交</b>';
    layer.appendChild(seal);
    setTimeout(() => seal.remove(), 1450);
  }

  function playEventFx(entries, state) {
    if (!entries || !entries.length) return;
    entries.forEach((entry) => {
      if (entry.type === 'rent' && entry.text.includes('支付租金')) playRentFx(entry, state);
      if (entry.type === 'trade' && entry.text.startsWith('交易达成：')) showTradeSeal();
    });
  }

  function runMovement(move) {
    if (!ui.state || !ui.state.game || !ui.motionLock) {
      finishMotion();
      return;
    }
    const board = $('#board');
    if (!board) {
      finishMotion();
      return;
    }
    ui.motionActive = true;
    ui.hiddenTokens.add(move.playerId);
    renderBoardArea();
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const total = ui.state.boardLength || BOARD.length;
    const points = [];
    for (let i = 0; i <= move.steps; i += 1) {
      const point = tileCenter((move.from + i) % total, board, board.getBoundingClientRect());
      if (point) points.push(point);
    }
    if (reduced || points.length < move.steps + 1 || !move.walk) {
      completeMotion(move);
      return;
    }

    const boardRect = board.getBoundingClientRect();
    const layer = document.createElement('div');
    layer.className = 'moving-layer';
    const group = document.createElement('div');
    group.className = 'moving-group';
    const frame = document.createElement('div');
    frame.className = 'moving-frame';
    frame.style.width = `${points[0].w}px`;
    frame.style.height = `${points[0].h}px`;
    const token = document.createElement('div');
    token.className = 'moving-token';
    token.style.setProperty('--token-color', move.color);
    token.textContent = move.emoji;
    group.appendChild(frame);
    group.appendChild(token);
    layer.appendChild(group);
    board.appendChild(layer);
    ui.motionLayer = layer;

    const per = move.steps <= 4 ? 210 : move.steps <= 7 ? 175 : 135;
    const totalTime = per * move.steps;
    const started = performance.now();
    let lastSegment = -1;
    const place = (point) => {
      group.style.transform = `translate3d(${point.x}px, ${point.y}px, 0)`;
    };
    place(points[0]);
    const tick = (now) => {
      if (!ui.motionLock || !ui.motionLayer) return;
      const elapsed = now - started;
      if (elapsed >= totalTime) {
        const last = points[points.length - 1];
        place(last);
        completeMotion(move);
        return;
      }
      const segment = Math.min(move.steps - 1, Math.floor(elapsed / per));
      const rawLocal = (elapsed - segment * per) / per;
      const local = rawLocal < 0.5
        ? 4 * rawLocal * rawLocal * rawLocal
        : 1 - Math.pow(-2 * rawLocal + 2, 3) / 2;
      const a = points[segment];
      const b = points[segment + 1];
      if (!a || !b) {
        completeMotion(move);
        return;
      }
      const hop = Math.sin(rawLocal * Math.PI) * Math.min(4, (points[0].h || 20) * 0.12);
      place({ x: a.x + (b.x - a.x) * local, y: a.y + (b.y - a.y) * local - hop });
      if (segment !== lastSegment) {
        lastSegment = segment;
        sfx('step');
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  function chatLatestId(chat) {
    const list = Array.isArray(chat) ? chat : [];
    return list.length ? Number(list[list.length - 1].id) || 0 : 0;
  }

  function latestLogId() {
    const logs = ui.state && ui.state.game && Array.isArray(ui.state.game.log) ? ui.state.game.log : [];
    return logs.length ? Number(logs[logs.length - 1].id) || 0 : 0;
  }

  function updateSideJumpButton() {
    const btn = $('#sideJump');
    if (!btn) return;
    const s = ui.state;
    const body = ui.tab === 'chat' ? document.querySelector('#sidebar .chat-list') : $('[data-log-body]');
    if (!s || !s.game || !body || !['log', 'chat'].includes(ui.tab)) {
      btn.hidden = true;
      return;
    }
    const atBottom = body.scrollHeight - body.scrollTop - body.clientHeight < 30;
    if (atBottom) {
      btn.hidden = true;
      if (ui.tab === 'log') ui.logJumpSeenId = latestLogId();
      else ui.chatJumpSeenId = chatLatestId(s.chat);
      return;
    }
    const count = ui.tab === 'log'
      ? (s.game.log || []).filter((entry) => entry.id > (ui.logJumpSeenId || 0)).length
      : (s.chat || []).filter((message) => message.id > (ui.chatJumpSeenId || 0) && message.fromId !== ui.meId).length;
    btn.hidden = false;
    btn.textContent = count > 0 ? `↓ ${count} 条新${ui.tab === 'chat' ? '消息' : '动态'}` : '↓ 回到底部';
  }

  function chatUnreadCount() {
    if (!ui.state) return 0;
    if (ui.chatSeenId === null || ui.chatSeenId === undefined) return 0;
    const chat = ui.state.chat || [];
    return chat.filter((message) => message.id > ui.chatSeenId && message.fromId !== ui.meId).length;
  }

  function markChatSeen() {
    if (!ui.state) return;
    ui.chatSeenId = chatLatestId(ui.state.chat);
  }

  function applyState(next, source) {
    if (!next) return;
    // 已经主动离开/被移出（会话被清空）后，忽略迟到的房间状态，
    // 避免“离开后必须刷新才能回到首页”的竞态。
    if (!ui.session) return;
    if (
      next.players &&
      ui.meId &&
      !next.players.some((p) => p.id === ui.meId) &&
      !(next.spectators || []).some((v) => v.id === ui.meId)
    ) {
      leaveLocal('你已不在该房间中。');
      return;
    }
    const prev = ui.state;
    const stateFingerprint = (state) => {
      if (!state) return '';
      const copy = { ...state };
      delete copy.serverTime;
      return JSON.stringify(copy);
    };
    if (prev && stateFingerprint(prev) === stateFingerprint(next)) {
      ui.state = next;
      if (next.serverTime) ui.clockOffset = next.serverTime - Date.now();
      return;
    }
    if (ui.motionLock) {
      const nextPositions = snapshotPositions(next);
      const sameRoll = prev && prev.game && next.game &&
        prev.game.lastRollSeq === next.game.lastRollSeq;
      if (sameRoll && samePositions(ui.lastPositions, nextPositions)) {
        // The action response and the SSE broadcast carry the same state;
        // keep the movement running instead of snapping on the duplicate.
        ui.state = next;
        return;
      }
      finishMotion();
    }
    const sameRoom = Boolean(prev && next && prev.code === next.code);
    const plannedMotion = ui.lastPositions && sameRoom ? planMovement(prev, next) : null;
    const fxLogs = [];
    const newLogs = [];
    let turnChanged = Boolean(next.game && next.phase === 'playing' && (!prev || !prev.game));
    if (prev && prev.game && next.game && prev.code === next.code) {
      const prevLogs = prev.game.log || [];
      const prevLastId = prevLogs.length ? prevLogs[prevLogs.length - 1].id : 0;
      (next.game.log || []).forEach((entry) => {
        if (entry.id <= prevLastId) return;
        newLogs.push(entry);
        if (entry.fx && Number.isInteger(entry.tileIndex)) fxLogs.push(entry);
      });
      turnChanged = Boolean(prev.game.turn && next.game.turn && prev.game.turn.playerId !== next.game.turn.playerId);
    }
    if (!sameRoom) {
      ui.lastPositions = null;
      ui.sidebarRenderedTab = null;
    }
    ui.state = next;
    if (!next.game) {
      ui.focusOwnerId = null;
      ui.focusPreviewId = null;
    }
    const chatLatest = chatLatestId(next.chat);
    if (!prev || ui.chatRoom !== next.code || ui.chatSeenId === null || ui.chatSeenId === undefined) {
      ui.chatRoom = next.code;
      ui.chatSeenId = chatLatest;
    } else if (
      (ui.tab === 'chat' && next.game) ||
      (ui.manualModal && ui.manualModal.type === 'chat')
    ) {
      ui.chatSeenId = chatLatest;
    }
    ui.lastPositions = snapshotPositions(next);
    const pendingCard = next.game && next.game.pending && next.game.pending.type === 'card'
      ? next.game.pending.card.id
      : null;
    if (pendingCard !== ui.cardPendingId) {
      ui.cardPendingId = pendingCard;
      ui.cardRevealId = null;
    }
    if (plannedMotion) {
      ui.motionLock = true;
      ui.motionActive = false;
      ui.motionPlayerId = plannedMotion.playerId;
      ui.motionFrom = plannedMotion.from;
      ui.hiddenTokens.delete(plannedMotion.playerId);
      const modalRoot = $('#modalRoot');
      if (modalRoot) {
        modalRoot.innerHTML = '';
        modalRoot.dataset.sig = '';
        ui.modalSig = '';
      }
    }

    if (next.phase === 'playing' && (!prev || prev.phase === 'lobby')) {
      ui.tab = 'log';
      ui.manualModal = null;
      ui.tradeTargetId = null;
      ui.gameoverDismissed = false;
      toast('牌局开始，祝你好运。', 'success');
      sfx('turn');
    }

    if (next.game && next.game.lastRollSeq !== (prev && prev.game ? prev.game.lastRollSeq : 0)) {
      ui.rolling = true;
      ui.rollFaces = [1 + Math.floor(Math.random() * 6), 1 + Math.floor(Math.random() * 6)];
      clearTimeout(ui.rollingTimer);
      clearInterval(ui.rollInterval);
      ui.rollInterval = null;
      ui.rollingTimer = setTimeout(() => {
        ui.rolling = false;
        if (ui.state) {
          $$('#board .center-dice .die').forEach((die) => {
            die.classList.remove('rolling');
            die.classList.add('landed');
          });
        }
        sfx('diceLand');
      }, 620);
      sfx('dice');
    }

    const trades = next.game && Array.isArray(next.game.trades) ? next.game.trades : [];
    if (!prev || !prev.game || !next.game || prev.game.startedAt !== next.game.startedAt) {
      ui.lastTradeId = 0;
    }
    const latestTradeNo = trades.reduce((max, trade) => Math.max(max, Number(String(trade.id).replace(/\D/g, '')) || 0), 0);
    if (latestTradeNo > (ui.lastTradeId || 0)) {
      const freshIncoming = trades.filter((trade) => (Number(String(trade.id).replace(/\D/g, '')) || 0) > (ui.lastTradeId || 0) && trade.toId === ui.meId);
      ui.lastTradeId = latestTradeNo;
      if (freshIncoming.length && !isPassiveSelf()) {
        ui.tab = 'trade';
        const latest = freshIncoming[freshIncoming.length - 1];
        toast(`${playerById(latest.fromId)?.name || '对手'} 发来了${freshIncoming.length > 1 ? ` ${freshIncoming.length} 笔` : '一笔'}交易邀请，可在「交易」页回应。`);
      }
    }

    if (next.game && next.game.phase === 'ended' && (!prev || !prev.game || prev.game.phase !== 'ended')) {
      ui.gameoverDismissed = false;
      ui.manualModal = null;
    }
    if (!next.game || !next.game.pending || next.game.pending.type !== 'debt') {
      ui.bankruptConfirm = false;
    }
    if (next.phase === 'lobby' && prev && prev.phase === 'ended') {
      ui.gameoverDismissed = false;
      ui.manualModal = null;
      ui.tradeTargetId = null;
      ui.tab = 'log';
      ui.bankruptConfirm = false;
    }
    if (!next.game || !next.game.auction || next.game.phase !== 'auction') ui.auctionPeek = false;
    playStateSounds(prev, next);
    render();
    playTileFx(fxLogs);
    playEventFx(newLogs, next);
    if (turnChanged) {
      triggerTurnSwitch();
      if (next.game && next.game.phase !== 'ended') {
        showTurnHandoff(playerById(next.game.turn.playerId));
      }
    }
    if (plannedMotion) {
      clearTimeout(ui.motionTimer);
      ui.motionTimer = setTimeout(() => {
        try {
          runMovement(plannedMotion);
        } catch (err) {
          console.error(err);
          finishMotion();
        }
      }, ui.rolling ? 880 : 40);
    }
  }

  function busyButtonStart() {
    const origin = ui.clickOrigin;
    if (!origin || !origin.el || Date.now() - origin.at > 1200) return;
    if (!origin.el.isConnected) return;
    ui.busyButton = origin.el;
    origin.el.classList.add('is-loading');
    origin.el.setAttribute('aria-busy', 'true');
  }

  function busyButtonStop() {
    if (ui.busyButton) {
      ui.busyButton.classList.remove('is-loading');
      ui.busyButton.removeAttribute('aria-busy');
      ui.busyButton = null;
    }
  }

  async function sendAction(action, payload) {
    if (!ui.session) return { ok: false };
    if (isPassiveSelf() && action.startsWith('game.')) {
      toast('观战中不能操作。', 'error');
      return { ok: false };
    }
    if (ui.busy) return { ok: false };
    ui.busy = true;
    busyButtonStart();
    try {
      const data = await api('/api/action', {
        code: ui.session.code,
        token: ui.session.token,
        action,
        payload: payload || {}
      });
      ui.busy = false;
      if (data.state) {
        applyState(data.state, 'action');
      } else {
        // 离开房间等没有后续状态的操作。
        leaveLocal();
      }
      return data;
    } catch (err) {
      ui.busy = false;
      if (err.code === 'AUTH' || err.code === 'NO_ROOM') {
        leaveLocal(err.message);
        return { ok: false, error: err };
      }
      sfx('error');
      toast(err.message || '操作失败。', 'error');
      return { ok: false, error: err };
    } finally {
      busyButtonStop();
    }
  }

  function leaveLocal(message) {
    if (eventSource) {
      try { eventSource.close(); } catch (err) { void err; }
      eventSource = null;
    }
    clearSession();
    if (ui.motionLock) finishMotion();
    ui.state = null;
    ui.meId = null;
    ui.lastPositions = null;
    ui.motionLock = false;
    ui.motionPlayerId = null;
    ui.hiddenTokens.clear();
    ui.manualModal = null;
    ui.modalSig = '';
    ui.gameoverDismissed = false;
    $('#modalRoot').innerHTML = '';
    $('#connectionBanner').hidden = true;
    const url = new URL(window.location.href);
    url.searchParams.delete('token');
    url.searchParams.delete('room');
    window.history.replaceState({}, '', url);
    if (message) setLandingError(message);
    render();
    setRoomsOpen(false);
  }

  async function resumeSession(code, token, playerId) {
    try {
      const data = await api('/api/resume', { code, token });
      ui.session = { code: data.code, token, playerId: data.playerId || playerId };
      ui.meId = data.playerId || playerId;
      saveJSON(SESSION_KEY, ui.session);
      ui.state = data.state;
      connectStream();
      render();
      return true;
    } catch (err) {
      clearSession();
      setLandingError(err.message || '上次的房间已失效，请重新加入。');
      return false;
    }
  }

  /* ------------------------------------------------------------------ */
  /* 大厅入口                                                           */
  /* ------------------------------------------------------------------ */

  async function onCreate() {
    if (ui.busy) return;
    if (ui.relayMode) {
      setLandingError('云端只提供房间目录与数据中转，请在房主电脑上运行游戏开房并上线。');
      return;
    }
    const name = $('#createName').value.trim();
    const wantsPassword = ui.entryAccess === 'password';
    const password = wantsPassword ? $('#createPassword').value : '';
    if (wantsPassword && !password) {
      setLandingError('请输入房间密码。');
      const input = $('#createPassword');
      if (input) input.focus();
      return;
    }
    setLandingError('');
    ui.busy = true;
    setEntryBusy(true);
    try {
      const data = await api('/api/create', {
        name,
        access: wantsPassword ? 'password' : 'public',
        password,
        ...clientMeta()
      });
      ui.meId = data.playerId;
      saveSession(data.code, data.token, data.playerId);
      if (name) saveJSON(NAME_KEY, name);
      ui.state = data.state;
      updateURLRoom(data.code);
      connectStream();
      render();
      setRoomsOpen(false);
      sfx('coin');
    } catch (err) {
      sfx('error');
      setLandingError(err.message || '创建房间失败。');
    } finally {
      ui.busy = false;
      setEntryBusy(false);
    }
  }

  async function onJoin(spectate = false, password = '') {
    if (ui.busy) return;
    const code = cleanRoomCode($('#joinCode').value);
    const name = ($('#joinName').value || $('#createName').value).trim();
    if (code.length !== 6) {
      setLandingError('请输入 6 位房间号。');
      return;
    }
    setLandingError('');
    ui.busy = true;
    setEntryBusy(true);
    try {
      const data = await api('/api/join', { code, name, spectate: Boolean(spectate), password: password || '', ...clientMeta() });
      closePasswordPrompt();
      ui.meId = data.playerId;
      saveSession(data.code, data.token, data.playerId);
      if (name) saveJSON(NAME_KEY, name);
      ui.state = data.state;
      updateURLRoom(data.code);
      connectStream();
      render();
      setRoomsOpen(false);
      if (data.role === 'spectator') toast('已作为观战者加入房间。', 'success');
      sfx('coin');
    } catch (err) {
      sfx('error');
      if (err.code === 'PASSWORD_REQUIRED' || err.code === 'WRONG_PASSWORD') {
        openPasswordPrompt(code, spectate, err.code === 'WRONG_PASSWORD' ? '密码不正确，请重试。' : '');
      } else {
        setLandingError(err.message || '加入房间失败。');
      }
    } finally {
      ui.busy = false;
      setEntryBusy(false);
    }
  }

  function setEntryBusy(busy) {
    ['#btnCreate', '#btnJoin', '#btnSpectate', '#pwdConfirm'].forEach((selector) => {
      const btn = $(selector);
      if (btn) btn.disabled = busy;
    });
  }

  function setEntryAccess(mode) {
    ui.entryAccess = mode === 'password' ? 'password' : 'public';
    $$('[data-entry-access]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.entryAccess === ui.entryAccess);
    });
    const field = $('#entryPassword');
    if (field) {
      const open = ui.entryAccess === 'password';
      field.classList.toggle('is-open', open);
      field.setAttribute('aria-hidden', open ? 'false' : 'true');
    }
    requestAnimationFrame(() => syncCapsuleSliders());
    if (ui.entryAccess === 'password') {
      setTimeout(() => {
        const input = $('#createPassword');
        if (input) input.focus();
      }, 260);
    }
  }

  function openPasswordPrompt(code, spectate, message) {
    ui.pwdJoin = { code, spectate: Boolean(spectate) };
    const layer = $('#joinPassword');
    if (!layer) return;
    const desc = $('#pwdDesc');
    if (desc) desc.textContent = `房间 ${code}`;
    const input = $('#pwdInput');
    if (input) input.value = '';
    const err = $('#pwdError');
    if (err) err.textContent = message || '';
    layer.hidden = false;
    setLandingError('');
    setTimeout(() => {
      if (input) input.focus();
    }, 80);
  }

  function closePasswordPrompt() {
    ui.pwdJoin = null;
    const layer = $('#joinPassword');
    if (layer) layer.hidden = true;
    const err = $('#pwdError');
    if (err) err.textContent = '';
  }

  function submitPasswordJoin() {
    if (!ui.pwdJoin) return;
    const input = $('#pwdInput');
    const password = input ? input.value : '';
    if (!password) {
      const err = $('#pwdError');
      if (err) err.textContent = '请输入房间密码。';
      if (input) input.focus();
      return;
    }
    const job = ui.pwdJoin;
    $('#joinCode').value = job.code;
    onJoin(job.spectate, password);
  }

  function updateURLRoom(code) {
    const url = new URL(window.location.href);
    url.searchParams.set('room', code);
    url.searchParams.delete('token');
    window.history.replaceState({}, '', url);
  }

  function inviteURL(code) {
    return `${ui.shareBase}/?room=${encodeURIComponent(code)}`;
  }

  async function loadLanInfo() {
    try {
      const res = await fetch('/api/health', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      ui.relayMode = data.mode === 'relay';
      document.documentElement.dataset.relay = ui.relayMode ? '1' : '0';
      if (data.publicUrl) {
        ui.shareBase = String(data.publicUrl).replace(/\/+$/, '');
        return;
      }
      const host = window.location.hostname;
      const localHost = ['localhost', '127.0.0.1', '::1', '[::1]'].includes(host);
      if (localHost && Array.isArray(data.lan) && data.lan.length && data.lan[0].url) {
        ui.shareBase = data.lan[0].url;
      }
    } catch (err) {
      /* 离线打开时仍使用当前地址 */
    }
  }

  /* 在线房间一览：点击「查询在线房间」后按需拉取并动画展开，不做后台轮询。 */
  function roomCardHTML(room, index) {
    const waiting = room.phase === 'lobby';
    const full = Number(room.players) >= Number(room.maxPlayers);
    const canJoin = waiting && !full;
    const joinBtn = canJoin
      ? `<button class="btn btn-primary btn-sm room-card-action" type="button" data-act="roomEnter" data-code="${esc(room.code)}" data-mode="join">加入</button>`
      : '';
    const watchBtn = `<button class="btn btn-ghost btn-sm room-card-action" type="button" data-act="roomEnter" data-code="${esc(room.code)}" data-mode="spectate">观战</button>`;
    const status = waiting ? '等待中' : '进行中';
    const round = !waiting && Number(room.round) > 0 ? `<i>·</i><span>第 ${Number(room.round)} 轮</span>` : '';
    const lock = room.hasPassword ? '<span class="room-card-lock">需密码</span>' : '';
    return `
      <article class="room-card ${waiting ? 'is-waiting' : 'is-playing'}" style="--i:${Number(index) || 0}">
        <div class="room-card-top">
          <span class="room-card-status">${status}</span>
          <span class="room-card-top-tags">${lock}<span class="room-card-code">${esc(room.code)}</span></span>
        </div>
        <div class="room-card-main">
          <p class="room-card-host"><span>房主</span><b>${esc(room.hostName || '—')}</b></p>
          <p class="room-card-meta">
            <span>${esc(room.boardName || '')}</span><i>·</i><span>${Number(room.tiles) || 0} 格</span><i>·</i><span>${Number(room.players) || 0} / ${Number(room.maxPlayers) || 0} 人</span>${round}
          </p>
        </div>
        <div class="room-card-actions">${joinBtn}${watchBtn}</div>
      </article>`;
  }

  function renderRoomList() {
    const listEl = $('#roomList');
    const emptyEl = $('#roomListEmpty');
    const errEl = $('#roomListError');
    const countEl = $('#roomsCount');
    if (!listEl) return;
    if (errEl) {
      errEl.hidden = !ui.roomListError;
      if (ui.roomListError) errEl.textContent = ui.roomListError;
    }
    const rooms = Array.isArray(ui.roomList) ? ui.roomList : [];
    if (!ui.roomListLoaded) {
      listEl.innerHTML = '';
      if (emptyEl) {
        emptyEl.hidden = false;
        emptyEl.textContent = '正在查询在线房间…';
      }
      if (countEl) countEl.textContent = '';
      return;
    }
    if (!rooms.length) {
      listEl.innerHTML = '';
      if (emptyEl) {
        emptyEl.hidden = false;
        emptyEl.textContent = ui.roomListError ? '' : '暂时没有公开房间，在房主电脑上开一桌并上线到云端吧。';
      }
      if (countEl) countEl.textContent = '';
      return;
    }
    if (emptyEl) emptyEl.hidden = true;
    if (countEl) countEl.textContent = `在线 ${ui.roomListTotal || rooms.length}`;
    listEl.innerHTML = rooms.map(roomCardHTML).join('');
  }

  async function loadRoomList(force = false) {
    if (ui.state) return;
    if (ui.roomListLoading) return;
    ui.roomListLoading = true;
    try {
      const res = await fetch('/api/rooms', { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (!data || !Array.isArray(data.rooms)) throw new Error('bad payload');
      const rooms = data.rooms.slice(0, 80);
      const sig = JSON.stringify(rooms);
      ui.roomListError = '';
      ui.roomListLoaded = true;
      ui.roomListTotal = Number(data.total) || rooms.length;
      if (sig !== ui.roomListSig || force) {
        ui.roomListSig = sig;
        ui.roomList = rooms;
        renderRoomList();
      } else if (ui.roomListTotal) {
        const countEl = $('#roomsCount');
        if (countEl) countEl.textContent = `在线 ${ui.roomListTotal}`;
      }
    } catch (err) {
      ui.roomListError = '房间列表加载失败，请稍后重试。';
      ui.roomListLoaded = true;
      renderRoomList();
    } finally {
      ui.roomListLoading = false;
    }
  }

  function setRoomsOpen(open) {
    const next = Boolean(open);
    ui.roomsOpen = next;
    const drawer = $('#roomsDrawer');
    const trigger = $('#btnQueryRooms');
    if (drawer) {
      drawer.classList.toggle('is-open', next);
      drawer.setAttribute('aria-hidden', next ? 'false' : 'true');
    }
    if (trigger) {
      trigger.classList.toggle('is-open', next);
      trigger.setAttribute('aria-expanded', next ? 'true' : 'false');
      const label = trigger.querySelector('.rooms-query-label');
      if (label) label.textContent = next ? '收起在线房间' : '查询在线房间';
    }
    if (next) {
      if (!ui.roomListLoaded) renderRoomList();
      loadRoomList(true);
      requestAnimationFrame(() => {
        if (!drawer) return;
        try { drawer.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (err) { void err; }
      });
    }
  }

  function prefillFromURL() {
    const params = new URLSearchParams(window.location.search);
    const room = cleanRoomCode(params.get('room'));
    if (room) {
      $('#joinCode').value = room;
      $('#joinName').focus();
    }
    const storedName = loadJSON(NAME_KEY);
    if (storedName) {
      $('#createName').value = storedName;
      $('#joinName').value = storedName;
    }
  }

  /* ------------------------------------------------------------------ */
  /* 主渲染                                                             */
  /* ------------------------------------------------------------------ */

  function render() {
    const s = ui.state;
    if (s && s.serverTime) ui.clockOffset = s.serverTime - Date.now();
    if (s && s.game) setActiveBoard(s.game.settings.boardSize);
    else if (s && s.settings) setActiveBoard(s.settings.boardSize);
    if (!s) {
      showScreen('landing');
      syncCapsuleSliders();
      if (ui.manualModal && ui.manualModal.type === 'help') {
        renderModals();
      } else {
        $('#modalRoot').innerHTML = '';
        ui.modalSig = '';
      }
      document.title = window.DSH_I18N ? window.DSH_I18N.translate('商海浮沉 · 联机大富翁') : '商海浮沉 · 联机大富翁';
      $('#connectionBanner').hidden = true;
      renderThemePanel();
      return;
    }
    if (s.phase === 'lobby') {
      ui.focus = false;
      showScreen('lobby');
      renderLobbyTopbar();
      renderLobby();
    } else {
      showScreen('game');
      $('#game').classList.toggle('focus-board', Boolean(ui.focus));
      $('#game').classList.toggle('auction-peek', Boolean(ui.auctionPeek && s.game && s.game.phase === 'auction' && s.game.auction));
      $('#game').style.setProperty('--board-scale', String(ui.boardScale || 1));
      renderGameHeader();
      updateTurnCountdown();
      renderFocusBar();
      renderBoardArea();
      renderSidebar();
    }
    document.title = window.DSH_I18N
      ? window.DSH_I18N.translate(`房间 ${s.code} · 商海浮沉`)
      : `房间 ${s.code} · 商海浮沉`;
    renderModals();
    renderThemePanel();
    if (!ui.connected) {
      if (ui.hadConnection) $('#connectionBanner').hidden = false;
    } else {
      $('#connectionBanner').hidden = true;
    }
  }

  function syncCapsuleSliders() {
    $$('[data-slider]').forEach((container) => {
      const key = container.dataset.sliderKey;
      if (!key) return;
      const buttons = Array.from(container.children).filter((child) => child.matches('button'));
      const active = buttons.find((button) => button.classList.contains('active'));
      const thumb = container.querySelector('.capsule-thumb');
      if (!active || !thumb) return;
      const containerWidth = Math.max(1, container.clientWidth);
      const containerHeight = Math.max(1, container.clientHeight);
      const cRect = container.getBoundingClientRect();
      const bRect = active.getBoundingClientRect();
      const target = {
        left: bRect.left - cRect.left - container.clientLeft,
        top: bRect.top - cRect.top - container.clientTop,
        width: bRect.width,
        height: bRect.height,
        leftRatio: (bRect.left - cRect.left - container.clientLeft) / containerWidth,
        topRatio: (bRect.top - cRect.top - container.clientTop) / containerHeight,
        widthRatio: bRect.width / containerWidth,
        heightRatio: bRect.height / containerHeight,
        active: active.dataset.tab || active.dataset.value || active.textContent.trim()
      };
      const prev = ui.sliderGeo[key];
      const apply = (left, top, width, height) => {
        thumb.style.transform = `translate3d(${Math.round(left)}px, ${Math.round(top)}px, 0)`;
        thumb.style.width = `${Math.round(width)}px`;
        thumb.style.height = `${Math.round(height)}px`;
      };
      if (prev && prev.active !== target.active) {
        thumb.style.transition = 'none';
        apply(prev.leftRatio * containerWidth, prev.topRatio * containerHeight, prev.widthRatio * containerWidth, prev.heightRatio * containerHeight);
        void thumb.offsetWidth;
        thumb.style.transition = '';
        requestAnimationFrame(() => apply(target.left, target.top, target.width, target.height));
      } else {
        thumb.style.transition = 'none';
        apply(target.left, target.top, target.width, target.height);
        void thumb.offsetWidth;
        thumb.style.transition = '';
      }
      ui.sliderGeo[key] = {
        leftRatio: target.leftRatio,
        topRatio: target.topRatio,
        widthRatio: target.widthRatio,
        heightRatio: target.heightRatio,
        active: target.active
      };
    });
  }

  function renderBoardArea() {
    if (!ui.state || ui.state.phase === 'lobby') return;
    renderBoard();
    applyBoardScale();
  }

  function updateTurnCountdown() {
    updateNudgeButtons();
    const el = $('#turnCountdown');
    if (!el) return;
    const s = ui.state;
    if (!s || !s.game || s.game.phase === 'ended' || !s.game.settings.turnSeconds) {
      el.hidden = true;
      return;
    }
    const g = s.game;
    const seconds = Number(g.settings.turnSeconds) || 0;
    const startedAt = Number(g.turn.startedAt) || 0;
    const left = Math.max(0, Math.ceil((startedAt + seconds * 1000 - (Date.now() + ui.clockOffset)) / 1000));
    el.hidden = false;
    const text = el.querySelector('.turn-countdown-text');
    if (text) text.textContent = `${left}s`;
    else el.textContent = `${left}s`;
    el.style.setProperty('--p', String(seconds > 0 ? Math.min(1, left / seconds) : 0));
    el.classList.toggle('danger', left <= 5);
    el.title = left <= 5 ? '回合即将超时' : '本回合剩余时间';
  }

  function applyBoardScale() {
    const board = $('#board');
    if (!board) return;
    if (!ui.focus || !ui.boardScale || ui.boardScale <= 1) {
      board.style.removeProperty('width');
      return;
    }
    const vh = (window.visualViewport && window.visualViewport.height) || window.innerHeight;
    const vw = (window.visualViewport && window.visualViewport.width) || window.innerWidth;
    const mobile = document.documentElement.dataset.device === 'mobile';
    const ratio = BOARD.length === 58 ? 17 / 14 : 1;
    const base = mobile
      ? Math.min((vh - 62) * ratio, vw * 0.94)
      : Math.min((vh - 58) * ratio, 1240, vw * 0.96);
    board.style.width = `${Math.round(base * ui.boardScale)}px`;
  }

  /* ------------------------------------------------------------------ */
  /* 大厅渲染                                                           */
  /* ------------------------------------------------------------------ */

  function connPill() {
    return `<span class="top-meta"><i class="conn-dot ${ui.connected ? '' : 'off'}"></i>${ui.connected ? '在线' : '连接中'}</span>`;
  }

  function eyeIconHTML() {
    return '<svg class="eye-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M2.5 12S6 5.8 12 5.8 21.5 12 21.5 12 18 18.2 12 18.2 2.5 12 2.5 12Z"></path><circle cx="12" cy="12" r="3.2"></circle></svg>';
  }

  function roomChip() {
    return `<div class="room-chip"><span>房间</span><strong>${esc(ui.state.code)}</strong><button type="button" data-act="copyInvite">复制邀请</button></div>`;
  }

  function nudgeTarget(game) {
    if (!game || game.phase === 'ended') return null;
    if (game.phase === 'auction' && game.auction) return playerById(game.auction.turnId);
    return playerById(game.turn.playerId);
  }

  function nudgeButtonHTML() {
    const s = ui.state;
    const g = s && s.game;
    if (!g) return '';
    const target = nudgeTarget(g);
    if (!target || target.id === ui.meId || !target.online) return '';
    if (isPassiveSelf() || target.isBot || target.aiManaged) return '';
    const remain = Math.max(0, Math.ceil((ui.nudgeUntil - Date.now()) / 1000));
    return `<button class="nudge-btn${remain ? ' cooling' : ''}" type="button" data-act="nudge" data-id="${esc(target.id)}" ${remain ? 'disabled' : ''} title="催促 ${esc(target.name)}" aria-label="催促 ${esc(target.name)}">
      <span class="nudge-bell">🔔</span><span class="nudge-label">催一下</span><b class="nudge-cool">${remain ? `${remain}s` : ''}</b>
    </button>`;
  }

  function updateNudgeButtons() {
    const remain = Math.max(0, Math.ceil((ui.nudgeUntil - Date.now()) / 1000));
    $$('.nudge-btn').forEach((button) => {
      button.disabled = remain > 0;
      button.classList.toggle('cooling', remain > 0);
      const cool = button.querySelector('.nudge-cool');
      if (cool) cool.textContent = remain ? `${remain}s` : '';
    });
  }

  function languageChip() {
    const i18n = window.DSH_I18N;
    const label = i18n ? i18n.label() : '中文';
    return `<button class="theme-launch lang-launch" type="button" data-act="language" title="切换语言"><span class="lang-glyph">文</span><span class="lang-label">${esc(label)}</span></button>`;
  }

  function renderLobbyTopbar() {
    const s = ui.state;
    const host = s.players.find((p) => p.id === s.hostId);
    const meP = me();
    const chatUnread = chatUnreadCount();
    $('#lobbyTopbar').innerHTML = `
      <div class="topbar-left">
        <div class="brand compact"><span class="brand-mark">商</span><span class="brand-word"><strong>商海浮沉</strong><small>LOBBY</small></span></div>
        <span class="top-meta round-meta">房主 ${esc(host ? host.name : '—')}</span>
      </div>
      <div class="topbar-center">${roomChip()}</div>
      <div class="topbar-right">
        <button class="btn btn-ghost btn-sm leave-room-btn" type="button" data-act="leave" title="离开房间">离开房间</button>
        <button class="icon-btn theme-trigger" type="button" data-act="theme" title="切换界面主题" aria-label="切换界面主题"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"></circle><path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor" stroke="none"></path></svg></button>
        ${languageChip()}
        <button class="icon-btn chat-launch" type="button" data-act="openChat" title="聊天" aria-label="聊天">💬${chatUnread ? `<span class="tab-badge chat-icon-badge">${chatUnread}</span>` : ''}</button>
        <button class="icon-btn help-btn" type="button" data-act="help" title="游戏规则" aria-label="游戏规则"><b>?</b></button>
        ${connPill()}
        <details class="topbar-more">
          <summary class="icon-btn" title="更多" aria-label="更多">⋯</summary>
          <div class="more-menu">
            ${meP && s.players.length > 1 ? '<button class="more-item" type="button" data-act="spectateLobby">转为观战</button>' : ''}
            ${s.hostId === ui.meId ? '<button class="more-item danger" type="button" data-act="closeRoom">关闭房间</button>' : ''}
            <button class="more-item" type="button" data-act="leave">离开</button>
          </div>
        </details>
      </div>`;
  }

  function renderLobby() {
    const s = ui.state;
    const meP = me();
    const trueSpectator = isTrueSpectator();
    const isHost = meP && meP.id === s.hostId;
    const players = s.players.slice().sort((a, b) => a.seat - b.seat);
    const seatCards = [];
    for (let seat = 0; seat < 6; seat += 1) {
      const p = players.find((item) => item.seat === seat);
      if (p) {
        seatCards.push(`
          <div class="seat-card filled ${p.id === s.hostId ? 'host' : ''} ${p.online ? '' : 'offline'} ${p.ready ? 'ready' : ''}">
            <span class="seat-avatar" style="--seat:${esc(p.color)}">${esc(p.emoji)}</span>
            <div class="seat-info">
              <span class="seat-name">${esc(p.name)}${p.id === ui.meId ? '（你）' : ''}${p.isBot ? '' : deviceBadge(p)}</span>
              <span class="seat-tags">
                ${p.id === s.hostId ? '<span class="mini-tag gold">房主</span>' : ''}
                ${p.isBot ? `<span class="mini-tag gold">人机·${aiDifficultyLabel(s.aiDifficulty)}</span>` : ''}
                ${p.ready ? '<span class="mini-tag green">已准备</span>' : '<span class="mini-tag">未准备</span>'}
                ${p.online ? '' : '<span class="mini-tag red">离线</span>'}
              </span>
            </div>
            ${isHost && p.id !== ui.meId ? `<button class="kick-btn" type="button" title="移出房间" data-act="kick" data-id="${esc(p.id)}">×</button>` : ''}
          </div>`);
      } else {
        seatCards.push(`
          <div class="seat-card">
            <span class="seat-avatar empty">+</span>
            <div class="seat-info"><span class="seat-empty">等待入座</span><span class="seat-tags"><span class="mini-tag">空位</span></span></div>
          </div>`);
      }
    }

    const iconPicker = `
      <div class="icon-picker">
        <div class="icon-picker-head"><b>我的图标</b><small>7 选 1 · 同一房间内先到先得</small></div>
        <div class="icon-picker-grid" data-slider data-slider-key="lobby:icon">
          <span class="capsule-thumb" aria-hidden="true"></span>
          ${PLAYER_ICONS.map((icon) => {
            const owner = s.players.find((p) => p.iconId === icon.id);
            const mine = Boolean(owner && meP && owner.id === meP.id);
            return `<button class="lobby-icon ${mine ? 'active' : ''} ${owner && !mine ? 'taken' : ''}" type="button"
              data-act="lobbyIcon" data-icon="${icon.id}" ${owner && !mine ? 'disabled' : ''}
              title="${owner && !mine ? `已被 ${esc(owner.name)} 选择` : icon.label}" style="--icon-color:${icon.color}">
              <span>${icon.emoji}</span>
              <em>${owner ? (mine ? '我的' : esc(owner.name)) : '可选'}</em>
            </button>`;
          }).join('')}
        </div>
      </div>`;

    const settings = s.settings;
    const settingOptions = (key, options, current, labels, disabled) => `
      <div class="seg ${options.length === 3 ? 'triple' : options.length === 4 ? 'quad' : ''}" data-slider data-slider-key="setting:${esc(key)}">
        <span class="capsule-thumb" aria-hidden="true"></span>
        ${options.map((value, i) => `
          <button type="button" class="${String(current) === String(value) ? 'active' : ''}" ${disabled ? 'disabled' : ''}
            data-act="setting" data-key="${esc(key)}" data-value="${esc(value)}">${esc(labels[i])}</button>`).join('')}
      </div>`;

    const readyCount = s.players.filter((p) => p.ready).length;
    const onlineCount = s.players.filter((p) => p.online).length;
    const canStart = s.players.length >= 2 && s.players.every((p) => p.online && p.ready);
    const activePreset = BOARD_PRESETS[settings.boardSize] || BOARD_PRESETS.large;
    const bankValue = Number(settings.bankReserve) || activePreset.bankReserve;
    const botCount = s.players.filter((p) => p.isBot).length;
    const aiSetting = `
      <div class="settings-row ai-setting">
        <label>人机强度 <span class="setting-range">开房后锁定</span></label>
        ${settingOptions('aiDifficulty', ['easy', 'standard'], s.aiDifficulty || 'standard', ['简单', '普通'], !isHost)}
        <p class="setting-hint">简单会主动凑齐街区；普通会贷款补现金、优先还欠息，并分散收购地产。</p>
      </div>`;
    const botRow = `
      <div class="lobby-bot-row">
        <div><b>人机玩家</b><span>${botCount} 名${isHost ? '' : ' · 由房主添加'}</span></div>
        ${isHost ? `<button class="btn btn-ghost btn-sm" type="button" data-act="addBot" ${s.players.length >= activePreset.maxPlayers ? 'disabled' : ''}>添加人机</button>` : ''}
      </div>`;
    const boardCards = `
      <div class="board-size-grid" data-slider data-slider-key="setting:boardSize">
        <span class="capsule-thumb" aria-hidden="true"></span>
        ${Object.values(BOARD_PRESETS).map((preset) => `
          <button class="board-size-card ${settings.boardSize === preset.id ? 'active' : ''} ${s.players.length > preset.maxPlayers ? 'unavailable' : ''}" type="button"
            data-act="setting" data-key="boardSize" data-value="${preset.id}" ${isHost && (s.players.length <= preset.maxPlayers || preset.id === 'small') ? '' : 'disabled'}
            title="${s.players.length > preset.maxPlayers ? `当前已有 ${s.players.length} 人，不能切到最多 ${preset.maxPlayers} 人的棋盘` : ''}">
            <b>${preset.name}</b>
            <span>${preset.tiles} 格 · ${preset.cityCount} 城</span>
            <em>机会 ${preset.chanceCount} / 命运 ${preset.fateCount}</em>
            <small>最多 ${preset.maxPlayers} 人 · 建议 ${preset.recommended}</small>
          </button>`).join('')}
      </div>`;
    const bankRow = `
      <div class="settings-row bank-setting">
        <label>银行初始准备金 <span class="setting-range">最低 5 万 · 最高 200 万</span></label>
        ${isHost ? `
          <div class="bank-reserve-row">
            <input class="bank-reserve-input" type="number" inputmode="numeric"
              min="${BANK_RESERVE_MIN}" max="${BANK_RESERVE_MAX}" step="${BANK_RESERVE_STEP}"
              value="${bankValue}" data-setting-input="bankReserve">
            <button class="bank-suggest" type="button" data-act="bankSuggested">用建议 ${money(activePreset.bankReserve)}</button>
          </div>
          <p class="setting-hint">按 ${activePreset.cityCount} 处城市地产建议；修改棋盘尺寸会自动带入建议值，也可自行调整。${activePreset.name}最多 ${activePreset.maxPlayers} 人，建议 ${activePreset.recommended}。</p>`
        : `<div class="lobby-static">${money(bankValue)}</div>`}
      </div>`;
    const basicSettings = isHost
      ? `
        <div class="settings-row">
          <label>棋盘尺寸 <span class="setting-range">城市与机会/命运数量随尺寸变化</span></label>
          ${boardCards}
        </div>
        <div class="settings-row">
          <label>初始资金</label>
          ${settingOptions('startingCash', [12000, 15000, 20000, 30000], settings.startingCash, ['1.2 万', '1.5 万', '2 万', '3 万'], false)}
        </div>
        <div class="settings-row">
          <label>建造规则 <span class="setting-range">落地建造为推荐规则</span></label>
          ${settingOptions('buildRule', ['landing', 'balanced'], settings.buildRule, ['落地建造（推荐）', '均衡建造'], false)}
          <p class="setting-hint">落地建造：踩中自己的可升级地产可升 1–2 级；本回合没踩中时，回合末可手动升任意一处 1 级；不要求同组均衡。</p>
        </div>
        ${bankRow}
      `
      : `
        <div class="settings-row"><label>棋盘尺寸</label><div class="lobby-static">${activePreset.name} · ${activePreset.tiles} 格 · ${activePreset.cityCount} 城 · 机会 ${activePreset.chanceCount} / 命运 ${activePreset.fateCount} · 最多 ${activePreset.maxPlayers} 人（建议 ${activePreset.recommended}）</div></div>
        <div class="settings-row"><label>初始资金</label><div class="lobby-static">${money(settings.startingCash)}</div></div>
        <div class="settings-row"><label>建造规则</label><div class="lobby-static">${settings.buildRule === 'balanced' ? '均衡建造' : '落地建造（推荐）'}</div></div>
        ${bankRow}
      `;
    const advancedSettings = isHost
      ? `
        <div class="settings-row">
          <label>每回合限时</label>
          ${settingOptions('turnSeconds', [0, 45, 60, 90], settings.turnSeconds, ['不限时', '45 秒', '60 秒', '90 秒'], false)}
        </div>
        <div class="settings-row">
          <label>入狱停留回合 <span class="setting-range">双骰或服满刑期免费出狱；提前保释 ¥1,000</span></label>
          ${settingOptions('jailRounds', [1, 2, 3], settings.jailRounds, ['1 回合（推荐）', '2 回合', '3 回合'], false)}
          <p class="setting-hint">入狱当回合结束；之后每个自己的回合可选择提前保释，或掷骰尝试双骰 / 服满刑期免费出狱。</p>
        </div>
        <div class="settings-row">
          <label>胜利条件</label>
          ${settingOptions('winMode', ['survival', 'rounds'], settings.winMode, ['最后存活', '限定轮次'], false)}
        </div>
        <div class="settings-row">
          <label>AI 行动节奏 <span class="setting-range">默认标准；只影响 AI 步进间隔，开局后锁定</span></label>
          ${settingOptions('aiSpeed', ['fast', 'standard', 'realistic'], settings.aiSpeed || 'standard', ['最快 0.8s', '标准 1.4s', '拟真 2.1s'], false)}
        </div>
        <div class="settings-row">
          <label>免租功能 <span class="setting-range">仅 3 人及以上棋局生效；默认开启；开局后锁定</span></label>
          ${settingOptions('rentFreeEnabled', ['on', 'off'], settings.rentFreeEnabled === false ? 'off' : 'on', ['开启', '关闭'], false)}
        </div>
        <div class="settings-row">
          <label>房间可见性 <span class="setting-range">公开后出现在在线房间一览中；仅凭房间号则只能通过链接或房间号加入</span></label>
          ${settingOptions('roomVisible', ['public', 'code'], s.isPublic === false ? 'code' : 'public', ['公开', '仅凭房间号'], false)}
        </div>
        ${settings.winMode === 'rounds' ? `
        <div class="settings-row">
          <label>轮次上限（每人行动一次为一轮）</label>
          ${settingOptions('roundLimit', [20, 30, 50, 80], settings.roundLimit, ['20 轮', '30 轮', '50 轮', '80 轮'], false)}
        </div>` : ''}
      `
      : `
        <div class="settings-row"><label>每回合限时</label><div class="lobby-static">${settings.turnSeconds ? `${settings.turnSeconds} 秒` : '不限时'}</div></div>
        <div class="settings-row"><label>入狱停留回合</label><div class="lobby-static">${settings.jailRounds || 1} 回合</div></div>
        <div class="settings-row"><label>胜利条件</label><div class="lobby-static">${settings.winMode === 'rounds' ? `限定 ${settings.roundLimit} 轮，资产最高者胜` : '最后未破产者获胜'}</div></div>
        <div class="settings-row"><label>AI 行动节奏</label><div class="lobby-static">${settings.aiSpeed === 'fast' ? '最快 0.8 秒' : settings.aiSpeed === 'realistic' ? '拟真 2.1 秒' : '标准 1.4 秒'}</div></div>
        <div class="settings-row"><label>免租功能</label><div class="lobby-static">${settings.rentFreeEnabled === false ? '关闭' : '开启（仅 3 人及以上）'}</div></div>
        <div class="settings-row"><label>房间可见性</label><div class="lobby-static">${s.isPublic === false ? '仅凭房间号' : '公开'}</div></div>
      `;
    const settingsPanel = `
      <div class="settings-basic">${basicSettings}${aiSetting}</div>
      <div class="lobby-advanced-head">
        <button class="lobby-advanced-toggle" type="button" data-act="lobbyAdvanced" aria-expanded="${ui.lobbyAdvanced ? 'true' : 'false'}" aria-controls="lobbyAdvancedRows">
          <span class="lobby-advanced-label"><b>高级设置</b><small><span>每回合限时</span><i>·</i><span>入狱停留回合</span><i>·</i><span>胜利条件</span><i>·</i><span>AI 节奏</span><i>·</i><span>免租</span></small></span>
          <span class="lobby-advanced-action">${ui.lobbyAdvanced ? '收起' : '展开'}</span>
        </button>
      </div>
      <div id="lobbyAdvancedRows" class="settings-advanced" ${ui.lobbyAdvanced ? '' : 'hidden'}>${advancedSettings}</div>
    `;

    $('#lobbyRoot').innerHTML = `
      <div class="lobby-main">
        <section class="invite-panel">
          <p class="lobby-eyebrow">PRIVATE TABLE · ${esc(s.code)}</p>
          <p class="lobby-access-chip ${s.hasPassword ? 'is-locked' : ''}">${s.hasPassword ? '需要密码' : '公开'}</p>
          <h2 class="invite-title">等朋友入座，<br>再让这座城市沸腾。</h2>
          <p class="invite-desc">把房间号或邀请链接发给朋友，同一 Wi-Fi 或任何能访问本服务器的人都可以加入。最多 6 人；小 / 中棋盘最多 5 人。所有人准备后由房主开局。</p>
          <div class="invite-code-wrap">
            <div class="invite-code">${esc(s.code)}<small>ROOM CODE</small></div>
          </div>
          <div class="copy-row">
            <button class="btn btn-primary btn-sm" type="button" data-act="copyInvite">复制邀请链接</button>
            <button class="btn btn-ghost btn-sm" type="button" data-act="copyCode">复制房间号</button>
            <button class="btn btn-ghost btn-sm" type="button" data-act="qr">二维码邀请</button>
            <span class="copy-link">${esc(inviteURL(s.code))}</span>
          </div>
          <div class="seat-grid">${seatCards.join('')}</div>
          ${trueSpectator ? '' : iconPicker}
        </section>

        <aside class="lobby-side">
          <section class="lobby-card">
            <h3>牌桌规则</h3>
            <p class="card-sub">房主可调整开局设置，开局后锁定。</p>
            ${settingsPanel}
            <p class="host-hint">${isHost ? '你是房主，全部玩家连接并准备后即可开始。' : '等待房主调整设置并开始游戏。'}</p>
          </section>

          <section class="lobby-card ready-panel">
            <div class="ready-row">
              <div class="ready-status">
                <b>${readyCount} / ${s.players.length} 已准备</b>
                ${onlineCount === s.players.length ? '全员在线，牌桌就绪。' : '有玩家尚未建立连接。'}
              </div>
              <span class="mini-tag ${settings.winMode === 'rounds' ? 'gold' : 'green'}">${settings.winMode === 'rounds' ? `${settings.roundLimit} 轮资产赛` : '生存赛'}</span>
            </div>
            ${botRow}
            <div class="lobby-actions">
              <button class="btn ${meP && meP.ready ? 'btn-ghost' : 'btn-primary'} btn-block" type="button" data-act="ready" ${!meP ? 'disabled' : ''}>
                ${meP && meP.ready ? '取消准备' : '我准备好了'}
              </button>
              ${isHost ? `
                <button class="btn btn-dark btn-block" type="button" data-act="start" ${canStart && !ui.busy ? '' : 'disabled'}>开始游戏</button>
                <p class="host-hint" style="text-align:center">${s.players.length < 2 ? '至少需要 2 名玩家。' : canStart ? '全员准备完毕，可以开局。' : '等待所有玩家准备。'}</p>
                ${s.allowAllBots ? `
                  <button class="btn btn-ghost btn-block" type="button" data-act="startAllBots" ${s.canStartAllBots ? '' : 'disabled'} title="所有真人座位交给 AI，你只负责观战">全人机观战</button>
                  <p class="host-hint" style="text-align:center">全人机观战：所有真人座位交给 AI，你只观看。至少添加一名人机后可用。</p>
                ` : ''}
                <button class="host-close-room" type="button" data-act="closeRoom">关闭房间</button>
              ` : '<p class="host-hint" style="text-align:center">等待房主开局…</p>'}
            </div>
          </section>
          ${(s.spectators || []).length ? `
          <section class="lobby-card spectator-card">
            <h3>观战</h3>
            <p class="card-sub">${(s.spectators || []).length} 人正在观战，不占玩家座位。</p>
            <div class="lobby-spectator-list">
              ${(s.spectators || []).map((v) => `<span ${v.online ? '' : 'class="offline"'}>${esc(v.name)}</span>`).join('')}
            </div>
          </section>` : ''}
        </aside>
      </div>`;
    syncCapsuleSliders();
  }

  /* ------------------------------------------------------------------ */
  /* 游戏顶栏                                                           */
  /* ------------------------------------------------------------------ */

  function renderFocusBar() {
    const bar = $('#focusBar');
    if (!bar) return;
    if (!ui.focus || !ui.state || ui.state.phase === 'lobby') {
      bar.hidden = true;
      bar.innerHTML = '';
      return;
    }
    const g = ui.state.game;
    const cp = currentPlayer();
    const fullscreen = Boolean(document.fullscreenElement);
    bar.hidden = false;
    bar.innerHTML = `
      <div class="focus-brand">商海浮沉 <span>房间 ${esc(ui.state.code)} · 第 ${g.round} 轮</span></div>
      <div class="focus-turn"><i class="focus-dot" style="--player-color:${esc(cp ? cp.color : '#c95347')}"></i>${g.phase === 'ended' ? '终局' : `轮到 ${esc(cp ? cp.name : '—')}`}</div>
      <div class="focus-actions">
        <div class="focus-zoom"><button type="button" data-act="zoomOut" title="缩小棋盘">−</button><b>${Math.round(ui.boardScale * 100)}%</b><button type="button" data-act="zoomIn" title="放大棋盘">+</button></div>
        <button class="btn btn-ghost btn-sm" type="button" data-act="fullscreen">${fullscreen ? '退出全屏' : '全屏'}</button>
        <button class="btn btn-ghost btn-sm" type="button" data-act="help">规则</button>
        <button class="btn btn-primary btn-sm" type="button" data-act="focus">退出专注</button>
      </div>`;
  }

  function renderGameHeader() {
    const s = ui.state;
    const g = s.game;
    const cp = currentPlayer();
    const spectating = isSpectating() || isTrueSpectator();
    const selfManaged = isSelfAiManaged();
    const spectatorCount = (s.spectators || []).filter((v) => v.online).length;
    const roundText = g.settings.winMode === 'rounds'
      ? `第 ${g.round} / ${g.settings.roundLimit} 轮`
      : `第 ${g.round} 轮`;
    const boardPreset = BOARD_PRESETS[g.settings.boardSize] || BOARD_PRESETS.large;
    const ended = g.phase === 'ended';
    const bank = g.bank || { depositRate: 0.02, loanRate: 0.05 };
    const headerHTML = `
      <div class="topbar-left">
        <div class="brand compact"><span class="brand-mark">商</span><span class="brand-word"><strong>商海浮沉</strong><small>TABLE</small></span></div>
        <span class="top-meta round-meta">${boardPreset.name} · ${roundText}</span>
        <span id="turnCountdown" class="turn-countdown" hidden><span class="turn-countdown-ring" aria-hidden="true"></span><b class="turn-countdown-text"></b></span>
        ${me() && me().arrears ? `<button class="arrears-chip" type="button" data-act="tab" data-tab="bank">欠息 ${money(me().arrears)}</button>` : ''}
        <button class="rate-chip" type="button" data-act="tab" data-tab="bank" title="银行动态利率，点击查看">
          <span>存 <b>${pct(bank.depositRate)}</b></span><i></i><span>贷 <b>${bank.loanLabel || '2–4.5%'}</b></span>
        </button>
      </div>
      <div class="topbar-center">
        ${roomChip()}
        <span class="top-meta round-meta">${spectating ? '观战中' : selfManaged ? 'AI托管中' : (ended ? '牌局结束' : `轮到 ${esc(cp ? cp.name : '—')}`)}</span>
        ${nudgeButtonHTML()}
      </div>
      <div class="topbar-right">
        ${(isTrueSpectator() || ended) ? '<button class="btn btn-ghost btn-sm leave-room-btn" type="button" data-act="leave" title="离开房间">离开房间</button>' : ''}
        <button class="icon-btn theme-trigger" type="button" data-act="theme" title="切换界面主题" aria-label="切换界面主题"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"></circle><path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor" stroke="none"></path></svg></button>
        ${languageChip()}
        <button class="icon-btn help-btn" type="button" data-act="help" title="游戏规则" aria-label="游戏规则"><b>?</b></button>
        ${spectatorCount > 0 ? `<span class="spectator-chip" title="当前观战人数" aria-label="当前观战人数 ${spectatorCount}">${eyeIconHTML()}<b>${spectatorCount}</b></span>` : ''}
        ${connPill()}
        ${ended ? '<button class="btn btn-primary btn-sm" type="button" data-act="showResult">结果</button>' : ''}
        <details class="topbar-more">
          <summary class="icon-btn" title="更多" aria-label="更多">⋯</summary>
          <div class="more-menu">
            <button class="more-item ${ui.focus ? 'active' : ''}" type="button" data-act="focus">${ui.focus ? '退出专注' : '专注棋盘'}</button>
            <button class="more-item ${ui.sound ? 'active' : ''}" type="button" data-act="sound">${ui.sound ? '关闭音效' : '开启音效'}</button>
            ${ui.focusOwnerId ? '<button class="more-item" type="button" data-act="clearOwnerFocus">取消地产高亮</button>' : ''}
            ${me() && !isSpectating() && !isTrueSpectator() && !ended && !me().bankrupt ? (
              selfManaged
                ? '<button class="more-item" type="button" data-act="resumeControl">收回操作</button>'
                : '<button class="more-item" type="button" data-act="takeoverSelf">交给 AI 托管</button>'
            ) : ''}
            ${s.hostId === ui.meId ? '<button class="more-item danger" type="button" data-act="closeRoom">关闭房间</button>' : ''}
          </div>
        </details>
      </div>`;
    if (headerHTML !== ui.gameHeaderSig) {
      $('#gameHeader').innerHTML = headerHTML;
      ui.gameHeaderSig = headerHTML;
    }
  }

  /* ------------------------------------------------------------------ */
  /* 棋盘                                                               */
  /* ------------------------------------------------------------------ */

  function visualPosition(p) {
    if (ui.motionLock && !ui.motionActive && p.id === ui.motionPlayerId && ui.motionFrom != null) {
      return ui.motionFrom;
    }
    return p.position;
  }

  function boardDims() {
    if (BOARD.length === 58) return { cols: 17, rows: 14, corners: [0, 16, 29, 45] };
    const side = BOARD.length / 4;
    const size = side + 1;
    const corners = [0, side, side * 2, side * 3];
    return { cols: size, rows: size, corners };
  }

  function gridPos(index) {
    const { cols, rows } = boardDims();
    if (BOARD.length === 58) {
      if (index <= 16) return { row: rows, col: cols - index, edge: 'bottom' };
      if (index <= 29) return { row: rows - (index - 16), col: 1, edge: 'left' };
      if (index <= 45) return { row: 1, col: index - 29 + 1, edge: 'top' };
      return { row: index - 45 + 1, col: cols, edge: 'right' };
    }
    const side = BOARD.length / 4;
    const size = side + 1;
    if (index <= side) return { row: size, col: size - index, edge: 'bottom' };
    if (index <= side * 2) return { row: size - (index - side), col: 1, edge: 'left' };
    if (index <= side * 3) return { row: 1, col: index - side * 2 + 1, edge: 'top' };
    return { row: index - side * 3 + 1, col: size, edge: 'right' };
  }

  function renderBoard() {
    const s = ui.state;
    const g = s.game;
    const current = currentPlayer();
    const board = $('#board');
    const dims = boardDims();
    board.style.setProperty('--board-cols', String(dims.cols));
    board.style.setProperty('--board-rows', String(dims.rows));
    board.classList.remove('board--small', 'board--medium', 'board--large');
    board.classList.add(`board--${g.settings.boardSize || 'large'}`);
    const auctionTile = g.phase === 'auction' && g.auction ? g.auction.tileIndex : null;
    board.classList.toggle('board--auction', auctionTile !== null);
    const tiles = BOARD.map((tile) => {
      const pos = gridPos(tile.i);
      const prop = g.properties[tile.i];
      const owner = prop && prop.ownerId ? playerById(prop.ownerId) : null;
      const playersHere = s.players.filter((p) => visualPosition(p) === tile.i && !p.bankrupt);
      const isCorner = dims.corners.includes(tile.i);
      const isCurrent = current && visualPosition(current) === tile.i && g.phase !== 'ended' && !ui.motionActive;
      const classes = [
        'tile',
        isCorner ? 'corner' : '',
        `edge-${pos.edge}`,
        owner ? 'tile-owned' : '',
        prop && prop.mortgaged ? 'tile-mortgaged' : '',
        isCurrent ? 'tile-current' : '',
        tile.i === auctionTile ? 'auction-target' : '',
        ['chance', 'fate'].includes(tile.type) ? `tile-event ${tile.type}` : '',
        tile.type === 'tax' ? 'tile-tax' : ''
      ].filter(Boolean).join(' ');
      const ownerColor = owner ? owner.color : 'transparent';
      const band = ['property', 'station', 'utility'].includes(tile.type)
        ? '<i class="tile-band"></i>'
        : '';
      const ownerFlag = owner && ['property', 'station', 'utility'].includes(tile.type)
        ? '<span class="owner-flag" aria-hidden="true"></span>'
        : '';
      const houses = renderHouses(prop, tile);
      const mortgage = prop && prop.mortgaged ? '<span class="mortgage-tag">押</span>' : '';
      const visibleHere = playersHere.filter((p) => !ui.hiddenTokens.has(p.id));
      const tokens = visibleHere.length
        ? `<span class="token-row">${visibleHere.map((p) => `<i class="board-token ${p.id === g.turn.playerId && g.phase !== 'ended' ? 'active' : ''}" style="--token-color:${esc(p.color)}" title="${esc(p.name)} · 位于「${esc(tile.name)}」">${esc(p.emoji)}</i>`).join('')}</span>`
        : '';
      return `
        <div class="${classes}" style="grid-row:${pos.row};grid-column:${pos.col};--tile-color:${esc(tile.color || '#8a5a3b')};--owner-color:${esc(ownerColor)}"
          role="button" tabindex="0" data-act="tile" data-index="${tile.i}" aria-label="${esc(tileAria(tile, prop, owner))}">
          ${band}
          ${ownerFlag}
          ${tileContent(tile, prop, owner)}
          ${mortgage}${houses}${tokens}
          ${tile.i === auctionTile ? '<span class="auction-flag">拍卖中</span>' : ''}
        </div>`;
    }).join('');

    const tilesSig = JSON.stringify({
      size: g.settings.boardSize,
      board: BOARD.length,
      turn: g.turn.playerId,
      current: current ? current.id : null,
      phaseEnded: g.phase === 'ended',
      auctionTile,
      motionActive: Boolean(ui.motionActive),
      hiddenTokens: Array.from(ui.hiddenTokens).sort(),
      players: s.players.map((p) => ({
        id: p.id,
        pos: visualPosition(p),
        name: p.name,
        color: p.color,
        emoji: p.emoji,
        bankrupt: Boolean(p.bankrupt)
      })),
      properties: Object.values(g.properties).map((prop) => [prop.ownerId, prop.level, Boolean(prop.mortgaged)])
    });
    let tilesHost = board.querySelector('#boardTiles');
    let centerHost = board.querySelector('#boardCenterHost');
    if (!tilesHost || !centerHost) {
      board.innerHTML = '<div id="boardTiles" class="board-layer"></div><div id="boardCenterHost" class="board-layer"></div>';
      tilesHost = board.querySelector('#boardTiles');
      centerHost = board.querySelector('#boardCenterHost');
      ui.boardTilesSig = '';
      ui.boardCenterSig = '';
    }
    if (tilesSig !== ui.boardTilesSig) {
      tilesHost.innerHTML = tiles;
      ui.boardTilesSig = tilesSig;
    }
    const center = centerHTML();
    if (center !== ui.boardCenterSig) {
      centerHost.innerHTML = center;
      ui.boardCenterSig = center;
    }
    applyOwnerFocus();
  }

  function tileAria(tile, prop, owner) {
    const typeText = {
      property: '地产',
      station: '车站',
      utility: '公用事业',
      chance: '机会',
      fate: '命运',
      tax: '税务',
      go: '起点',
      jail: '监狱',
      free: '免费停车',
      gotojail: '入狱'
    }[tile.type] || '格子';
    const ownerText = owner ? `，业主 ${owner.name}` : '';
    return `${tile.name}，${typeText}${ownerText}`;
  }

  function tileContent(tile, prop, owner) {
    if (tile.type === 'property' || tile.type === 'station' || tile.type === 'utility') {
      const icon = tile.type === 'station' ? '站' : tile.type === 'utility' ? (tile.name.includes('电') ? '电' : '水') : '';
      const longName = Array.from(tile.name).length >= 4 ? ' long' : '';
      return `
        <div class="tile-body">
          ${icon ? `<span class="tile-icon">${icon}</span>` : ''}
          <span class="tile-name${longName}">${esc(tile.name)}</span>
          <span class="tile-price">${money(tile.price)}</span>
        </div>`;
    }
    if (tile.type === 'go') {
      return '<div class="tile-body"><span class="tile-icon">起</span><span class="tile-name">起点</span><span class="tile-sub">GO</span><span class="tile-price">经过 +¥2,000</span></div>';
    }
    if (tile.type === 'jail') {
      return '<div class="tile-body"><span class="tile-icon">狱</span><span class="tile-name">监狱</span><span class="tile-sub">探监</span></div>';
    }
    if (tile.type === 'free') {
      return '<div class="tile-body"><span class="tile-icon">停</span><span class="tile-name">免费停车</span><span class="tile-sub">保底 ¥500</span></div>';
    }
    if (tile.type === 'gotojail') {
      return '<div class="tile-body"><span class="tile-icon">捕</span><span class="tile-name">入狱</span><span class="tile-sub">GO TO JAIL</span></div>';
    }
    if (tile.type === 'chance' || tile.type === 'fate') {
      return `
        <div class="tile-body">
          <span class="tile-icon">${tile.type === 'chance' ? '?' : '命'}</span>
          <span class="tile-name">${esc(tile.name)}</span>
          <span class="tile-sub">${tile.type === 'chance' ? 'CHANCE' : 'FATE'}</span>
        </div>`;
    }
    if (tile.type === 'tax') {
      return `
        <div class="tile-body">
          <span class="tile-icon">税</span>
          <span class="tile-name">${esc(tile.name)}</span>
          <span class="tile-price">${tile.taxRate ? `${Math.round(Number(tile.taxRate) * 100)}% 资产` : money(tile.amount)}</span>
        </div>`;
    }
    return `<div class="tile-body"><span class="tile-name">${esc(tile.name)}</span></div>`;
  }

  function renderHouses(prop, tile) {
    if (!prop || !prop.level || tile.type !== 'property') return '';
    if (prop.level >= 4) return '<span class="house-row"><i class="house mansion"></i></span>';
    return `<span class="house-row">${Array.from({ length: prop.level }).map(() => '<i class="house"></i>').join('')}</span>`;
  }

  function pips(value) {
    const map = {
      1: [5],
      2: [1, 9],
      3: [1, 5, 9],
      4: [1, 3, 7, 9],
      5: [1, 3, 5, 7, 9],
      6: [1, 3, 4, 6, 7, 9]
    };
    const active = map[value] || [];
    return Array.from({ length: 9 }).map((_, i) => `<i class="pip" style="${active.includes(i + 1) ? '' : 'visibility:hidden'}"></i>`).join('');
  }

  function dieOrientation(value) {
    const map = {
      1: { rx: 0, ry: 0, rot: -3 },
      2: { rx: -90, ry: 0, rot: -1 },
      3: { rx: 0, ry: -90, rot: 2 },
      4: { rx: 0, ry: 90, rot: -2 },
      5: { rx: 90, ry: 0, rot: 1 },
      6: { rx: 0, ry: 180, rot: 3 }
    };
    return map[value] || { rx: 0, ry: 0, rot: 0 };
  }

  function dieHTML(value) {
    const faces = [
      ['front', 1], ['back', 6], ['right', 3], ['left', 4], ['top', 2], ['bottom', 5]
    ];
    const ori = dieOrientation(value);
    const cube = value
      ? `<span class="die-cube">${faces.map(([side, faceValue]) => `<span class="die-face die-face-${side} ${faceValue === value ? 'die-face-current' : ''}" data-value="${faceValue}">${pips(faceValue)}</span>`).join('')}</span>`
      : '<span class="die-cube"></span>';
    return `<span class="die ${value ? '' : 'die-empty'} ${ui.rolling ? 'rolling' : ''}" style="--rx:${ori.rx}deg;--ry:${ori.ry}deg;--rot:${ori.rot}deg" aria-label="${value || ''}">${cube}</span>`;
  }

  function centerHTML() {
    const s = ui.state;
    const g = s.game;
    const myTurn = isMyTurn();
    const cp = currentPlayer();
    const winner = g.winnerId ? playerById(g.winnerId) : null;
    const displayPlayer = g.phase === 'ended' ? (winner || cp) : cp;
    const dice = g.turn.hasRolled ? g.turn.dice : [0, 0];
    const last = g.log[g.log.length - 1];
    const chips = `
      <div class="center-chips">
        <span class="center-chip">第 <b>${g.round}</b> 轮${g.settings.winMode === 'rounds' ? ` / ${g.settings.roundLimit}` : ''}</span>
        <span class="center-chip">${g.settings.winMode === 'rounds' ? '资产赛' : '生存赛'}</span>
        <span class="center-chip pot">奖池 <b>${money(g.freeParkingPot)}</b></span>
      </div>`;

    let actionKicker = 'CURRENT TURN';
    let actionText = '';
    let buttons = [];
    const note = g.phase === 'ended' ? '牌局已经结束' : '';

    if (g.phase === 'ended') {
      actionKicker = g.bankWon ? 'BANK WINS' : 'GAME OVER';
      actionText = g.bankWon
        ? '终局结算后资不抵债，<strong>银行</strong>接管本局。'
        : winner ? `<strong>${esc(winner.name)}</strong> 成为最后的赢家。` : '本局结束。';
      buttons.push('<button class="btn btn-primary" type="button" data-act="showResult">查看战绩</button>');
    } else if (myTurn) {
      if (g.phase === 'purchase' && g.pending) {
        const tile = BOARD[g.pending.tileIndex];
        const funding = purchaseFundingInfo(tile, me(), g);
        actionKicker = 'MAKE A DEAL';
        actionText = `是否买下 <strong>${esc(tile.name)}</strong>？地价 ${money(tile.price)}，当前现金 ${money(me().cash)}。`;
        if (funding.options.length) {
          buttons.push(`<button class="btn btn-primary" type="button" data-act="buy" data-funding="${funding.options[0].mode}">${funding.options[0].label} <b>${funding.options[0].amountText}</b></button>`);
        } else {
          buttons.push(`<button class="btn btn-primary" type="button" data-act="buy" disabled>购买 ${money(tile.price)}</button>`);
        }
        buttons.push('<button class="btn btn-ghost" type="button" data-act="decline">放弃并拍卖</button>');
      } else if (g.phase === 'upgrade' && g.pending) {
        const tile = BOARD[g.pending.tileIndex];
        const levelsAvailable = g.pending.levelsAvailable || 1;
        const nextRent = tile.rent * RENT_MULTIPLIERS[g.pending.nextLevel];
        actionKicker = 'DEVELOP YOUR BLOCK';
        actionText = levelsAvailable > 1
          ? `你回到自己的「<strong>${esc(tile.name)}</strong>」，本回合可升 1–${levelsAvailable} 级；每级 ${money(g.pending.cost)}。`
          : `你回到自己的「<strong>${esc(tile.name)}</strong>」，可以花费 ${money(g.pending.cost)} 加盖${LEVEL_NAMES[g.pending.nextLevel]}，租金将升至 ${money(nextRent)}。`;
        const oneCost = g.pending.cost;
        const twoCost = g.pending.cost * 2;
        buttons.push(`<button class="btn btn-primary" type="button" data-act="upgrade" data-levels="1" ${me().cash < oneCost ? 'disabled' : ''}>升 1 级 ${money(oneCost)}</button>`);
        if (levelsAvailable > 1) {
          buttons.push(`<button class="btn btn-primary" type="button" data-act="upgrade" data-levels="2" ${me().cash < twoCost ? 'disabled' : ''}>升 2 级 ${money(twoCost)}</button>`);
        }
        buttons.push('<button class="btn btn-ghost" type="button" data-act="skipUpgrade">暂不开发</button>');
      } else if (g.phase === 'card' && g.pending) {
        actionKicker = 'DRAW A CARD';
        const cardOpen = Boolean(g.pending.revealed) || ui.cardRevealId === g.pending.card.id;
        actionText = cardOpen
          ? `你已翻开「<strong>${esc(g.pending.card.title)}</strong>」，确认后执行。`
          : '你抽到了一张机会/命运卡，翻开看看。';
        buttons.push(`<button class="btn btn-primary" type="button" data-act="${cardOpen ? 'cardAck' : 'cardFlip'}">${cardOpen ? '收下并执行' : '翻开卡牌'}</button>`);
      } else if (g.phase === 'rent' && g.pending) {
        const rentOwner = playerById(g.pending.creditorId);
        actionKicker = 'PAY RENT';
        actionText = `你到达了 <strong>${esc(rentOwner ? rentOwner.name : '玩家')}</strong> 的「${esc(BOARD[g.pending.tileIndex].name)}」，需要支付 <strong>${money(g.pending.amount)}</strong>。`;
        buttons.push(`<button class="btn btn-primary" type="button" data-act="payRent">向 ${esc(rentOwner ? rentOwner.name : '房东')} 支付 ${money(g.pending.amount)}</button>`);
      } else if (g.phase === 'debt' && g.pending) {
        actionKicker = 'SETTLE DEBT';
        actionText = `你需要支付 <strong>${money(g.pending.amount)}</strong>，现金 ${money(me().cash)}。可抵押或出售资产。`;
        buttons.push(`<button class="btn btn-primary" type="button" data-act="payDebt" ${me().cash < g.pending.amount ? 'disabled' : ''}>支付欠款</button>`);
      } else if (g.phase === 'auction') {
        actionKicker = 'AUCTION';
        const currentBidder = g.auction ? playerById(g.auction.turnId) : null;
        actionText = g.auction
          ? `「<strong>${esc(BOARD[g.auction.tileIndex].name)}</strong>」正在拍卖，最高价 ${money(g.auction.highestBid)}。${currentBidder ? `当前由 ${esc(currentBidder.name)} 出价。` : ''}`
          : '拍卖进行中。';
      } else if (g.phase === 'awaitRoll') {
        if (cp.inJail) {
          const jailRounds = Math.max(1, Number(g.settings.jailRounds) || 1);
          actionKicker = 'IN JAIL';
          actionText = `你在监狱中（已服 ${Math.min(cp.jailTurns || 0, jailRounds)}/${jailRounds} 回合）。掷出双骰或服满刑期可以免费出狱；想现在离开可支付 ${money(JAIL_BAIL)} 提前保释。${cp.getOutCards ? `你还有 ${cp.getOutCards} 张出狱卡。` : ''}`;
          buttons.push('<button class="btn btn-primary" type="button" data-act="roll">掷骰出狱</button>');
          buttons.push(`<button class="btn btn-ghost" type="button" data-act="payJail" ${cp.cash < JAIL_BAIL ? 'disabled' : ''}>提前保释 ${money(JAIL_BAIL)}</button>`);
          if (cp.getOutCards > 0) buttons.push('<button class="btn btn-ghost" type="button" data-act="useJailCard">使用出狱卡</button>');
        } else if (g.turn.hasRolled) {
          actionKicker = 'DOUBLE BONUS';
          actionText = `双骰奖励！再掷一次，或结束本回合。`;
          buttons.push('<button class="btn btn-primary" type="button" data-act="roll">再掷一次</button>');
          buttons.push('<button class="btn btn-ghost" type="button" data-act="endTurn">结束回合</button>');
          if ((g.trades || []).length) buttons.push('<button class="btn btn-ghost" type="button" data-act="tab" data-tab="trade">查看交易</button>');
          else buttons.push('<button class="btn btn-ghost" type="button" data-act="openTrade">发起交易</button>');
        } else {
          actionKicker = 'YOUR TURN';
          actionText = '掷出两枚骰子，沿着城市版图前进。掷出双骰可以再行动一次。';
          buttons.push('<button class="btn btn-primary" type="button" data-act="roll">掷骰子</button>');
          if ((g.trades || []).length) buttons.push('<button class="btn btn-ghost" type="button" data-act="tab" data-tab="trade">查看交易</button>');
          else buttons.push('<button class="btn btn-ghost" type="button" data-act="openTrade">发起交易</button>');
        }
      } else if (g.phase === 'awaitEnd') {
        actionKicker = 'END TURN';
        const canManualBuild = g.settings.buildRule === 'landing' &&
          g.turn.hasRolled &&
          !g.turn.extraRoll &&
          !g.turn.landingUpgradeOffered &&
          !g.turn.manualBuildUsed;
        actionText = g.turn.skipRoll
          ? (canManualBuild
            ? '你在免费停车场休息，本回合不能投骰子；可以手动升级一处地产后结束回合。'
            : '你在免费停车场休息，本回合不能投骰子；可以管理资产后结束回合。')
          : g.turn.extraRoll
            ? '你还有一次双骰奖励，也可以结束回合。'
            : canManualBuild
              ? '本回合没有触发落地升级，可以手动任选一处地产升 1 级。'
              : '本回合行动结束。可以整理资产或发起交易，然后结束回合。';
        if (g.turn.extraRoll) buttons.push('<button class="btn btn-ghost" type="button" data-act="roll">再掷一次</button>');
        if (canManualBuild) buttons.push('<button class="btn btn-ghost" type="button" data-act="tab" data-tab="assets">选择地产升级</button>');
        buttons.push('<button class="btn btn-primary" type="button" data-act="endTurn">结束回合</button>');
        if ((g.trades || []).length) buttons.push('<button class="btn btn-ghost" type="button" data-act="tab" data-tab="trade">查看交易</button>');
        else buttons.push('<button class="btn btn-ghost" type="button" data-act="openTrade">发起交易</button>');
      }
    } else {
      actionKicker = g.phase === 'ended' ? 'GAME OVER' : 'WAITING';
      if (g.pending && g.pending.type === 'purchase') {
        actionText = `等待 <strong>${esc(cp ? cp.name : '玩家')}</strong> 决定是否购买「${esc(BOARD[g.pending.tileIndex].name)}」。`;
      } else if (g.pending && g.pending.type === 'upgrade') {
        actionText = `等待 <strong>${esc(cp ? cp.name : '玩家')}</strong> 决定是否给「${esc(BOARD[g.pending.tileIndex].name)}」加盖。`;
      } else if (g.pending && g.pending.type === 'card') {
        actionText = g.pending.revealed
          ? `等待 <strong>${esc(cp ? cp.name : '玩家')}</strong> 执行「${esc(g.pending.card.title)}」。`
          : `等待 <strong>${esc(cp ? cp.name : '玩家')}</strong> 翻开卡牌。`;
      } else if (g.pending && g.pending.type === 'rent') {
        const owner = playerById(g.pending.creditorId);
        actionText = `等待 <strong>${esc(cp ? cp.name : '玩家')}</strong> 向 ${esc(owner ? owner.name : '房东')} 支付租金 ${money(g.pending.amount)}。`;
      } else if (g.pending && g.pending.type === 'debt') {
        actionText = `等待 <strong>${esc(cp ? cp.name : '玩家')}</strong> 筹措 ${money(g.pending.amount)}。`;
      } else if (g.phase === 'auction' && g.auction) {
        const bidder = playerById(g.auction.turnId);
        actionText = `「${esc(BOARD[g.auction.tileIndex].name)}」拍卖中，最高价 ${money(g.auction.highestBid)}。等待 <strong>${esc(bidder ? bidder.name : '玩家')}</strong> 出价。`;
      } else if (cp) {
        const waitingAction = g.phase === 'awaitEnd'
          ? '结束回合'
          : g.phase === 'awaitRoll'
            ? (cp.inJail ? '尝试出狱' : '掷骰行动')
            : '完成行动';
        actionText = `等待 <strong>${esc(cp.name)}</strong> ${waitingAction}${cp.online ? '…' : '（当前离线）'}`;
      } else {
        actionText = '等待下一步行动。';
      }
      if (s.hostId === ui.meId && cp && !cp.online && !isPassiveSelf() && (g.phase === 'awaitRoll' || g.phase === 'awaitEnd')) {
        buttons.push('<button class="btn btn-ghost" type="button" data-act="hostSkip">跳过离线玩家</button>');
      }
    }

    if (!buttons.length && g.phase !== 'ended' && !isPassiveSelf()) {
      if (g.phase === 'auction') buttons.push('<button class="btn btn-ghost" type="button" data-act="showAuction">查看拍卖</button>');
    }

    const bankInfo = g.bank || { depositRate: 0.02, loanRate: 0.05, liquidity: 0 };
    const standings = s.players
      .slice()
      .sort((a, b) => (b.netWorth || 0) - (a.netWorth || 0))
      .map((p, index) => `
        <span class="standing ${p.id === g.turn.playerId && g.phase !== 'ended' ? 'current' : ''} ${p.bankrupt ? 'bankrupt' : ''}">
          <em>${index + 1}</em>
          <i style="--player-color:${esc(p.color)}">${esc(p.emoji)}</i>
          <span class="standing-name">${esc(p.name)}</span>
          <b>${compactMoney(p.netWorth)}</b>
        </span>`).join('');
    const centerAvatar = displayPlayer ? displayPlayer.emoji : '?';
    const centerColor = displayPlayer ? displayPlayer.color : '#c95347';
    const turnName = g.phase === 'ended'
      ? (winner ? winner.name : '游戏结束')
      : (cp ? cp.name : '—');
    const turnCash = g.phase === 'ended'
      ? (winner ? `总资产 ${compactMoney(winner.netWorth)}` : '')
      : (cp ? `现金 ${money(cp.cash)}` : '');
    const turnLocation = g.phase === 'ended' || !cp
      ? ''
      : cp.inJail
        ? '当前在监狱中'
        : `当前在「${BOARD[cp.position] ? BOARD[cp.position].name : '起点'}」`;

    return `
      <div class="board-center">
        <div class="center-skyline" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>
        <div class="center-seal" aria-hidden="true">商</div>
        <div class="center-motto" aria-hidden="true">地段决定价值 · 谈判决定命运</div>
        <div class="center-inner">
          <div class="center-top">
            <div>
              <div class="center-brand">商海浮沉</div>
              <div class="center-brand-sub">MERCHANT TYCOON · LAN EDITION</div>
            </div>
          </div>
          ${chips}
          <div class="turn-block">
            <span class="center-avatar" style="--player-color:${esc(centerColor)}">${esc(centerAvatar)}</span>
            <div class="turn-copy">
              <div class="turn-kicker">${g.phase === 'ended' ? 'WINNER' : (myTurn ? 'YOUR MOVE' : 'NOW PLAYING')}</div>
              <div class="turn-name">${esc(turnName)}${myTurn && g.phase !== 'ended' ? '（你）' : ''}</div>
              <div class="turn-cash">${esc(turnCash)}</div>
              ${turnLocation ? `<div class="turn-location">${esc(turnLocation)}</div>` : ''}
            </div>
          </div>
          <div class="center-dice">
            ${dieHTML(dice[0])}
            ${dieHTML(dice[1])}
          </div>
          <div class="center-action">
            <div class="action-kicker">${actionKicker}</div>
            <div class="action-text">${actionText}</div>
            ${buttons.length ? `<div class="center-actions">${buttons.join('')}</div>` : ''}
            ${note ? `<div class="center-note">${esc(note)}</div>` : ''}
          </div>
          <div class="center-standings" aria-label="资产排行">${standings}</div>
          <div class="center-economy">
            <span><i>银</i>银行池 <b>${money(bankInfo.liquidity)}</b></span>
            <span>存 <b>${pct(bankInfo.depositRate)}</b></span>
            <span>贷 <b>${bankInfo.loanLabel || '2–4.5%'}</b></span>
            <span><i>电</i>公用事业 <b>+${money(UTILITY_INCOME)}</b>/处</span>
          </div>
          <div class="center-last" title="${esc(last ? last.text : '')}">${last ? `<b>最新</b> ${esc(last.text)}` : '牌局即将开始'}</div>
        </div>
      </div>`;
  }

  /* ------------------------------------------------------------------ */
  /* 侧栏                                                               */
  /* ------------------------------------------------------------------ */

  function logIcon(type) {
    return {
      roll: '⚄',
      move: '→',
      money: '¥',
      rent: '⌂',
      buy: '契',
      card: '✦',
      jail: '锁',
      trade: '⇄',
      rentfree: '免',
      auction: '锤',
      build: '筑',
      mortgage: '押',
      tax: '税',
      pot: 'P',
      win: '★',
      turn: '◷',
      bank: '银',
      utility: '电',
      system: '·',
      info: '·'
    }[type] || '·';
  }

  function renderSidebar() {
    if (ui.sidebarPointerDown || ui.sidebarPointerGrace) {
      ui.sidebarRenderQueued = true;
      return;
    }
    ui.sidebarRenderQueued = false;
    const s = ui.state;
    const g = s.game;
    const chatWasFocused = Boolean(document.activeElement && document.activeElement.matches && document.activeElement.matches('[data-chat-input]'));
    const cp = currentPlayer();
    const meP = me();
    const jailRounds = Math.max(1, Number(g.settings.jailRounds) || 1);
    const oldLog = $('[data-log-body]');
    const oldTabScrollTop = oldLog ? oldLog.scrollTop : 0;
    const oldChatList = ui.tab === 'chat' ? document.querySelector('#sidebar .chat-list') : null;
    const oldChatScrollTop = oldChatList ? oldChatList.scrollTop : 0;
    const sameSidebarTab = ui.sidebarRenderedTab === ui.tab;
    const logAtBottom = sameSidebarTab && ui.tab === 'log' && oldLog
      ? oldLog.scrollHeight - oldLog.scrollTop - oldLog.clientHeight < 40
      : true;
    const chatAtBottom = sameSidebarTab && ui.tab === 'chat' && oldChatList
      ? oldChatList.scrollHeight - oldChatList.scrollTop - oldChatList.clientHeight < 40
      : true;
    const trueSpectator = isTrueSpectator();
    if (trueSpectator && !['log', 'chat'].includes(ui.tab)) ui.tab = 'log';
    const incomingTrades = (g.trades || []).filter((trade) => trade.toId === ui.meId);
    const tradeBadge = incomingTrades.length ? `<span class="tab-badge">${incomingTrades.length}</span>` : '';
    const chatBadgeCount = chatUnreadCount();
    const chatBadge = chatBadgeCount ? `<span class="tab-badge">${chatBadgeCount}</span>` : '';
    const spectatorList = (s.spectators || []).filter((v) => v.online);
    const spectatorPanel = spectatorList.length ? `
      <div class="side-observers">
        <span class="side-observers-title">${eyeIconHTML()}<span>观战 ${spectatorList.length}</span></span>
        <div class="side-observers-names">${spectatorList.map((v) => `<span>${esc(v.name)}</span>`).join('')}</div>
      </div>` : '';
    const players = s.players.slice().sort((a, b) => a.seat - b.seat);
    const rentFreeTargets = new Set(g.settings.rentFreeEnabled === false ? [] : ((g.rentFree || {})[ui.meId] || []));
    const playerRows = players.map((p) => {
      const props = ownedProps(p.id).length;
      const levels = buildingLevels(p.id);
      const online = p.online ? '' : 'off';
      const posTile = BOARD[p.position];
      const location = p.bankrupt
        ? '已出局'
        : p.inJail
          ? `在监狱中 ${Math.min(p.jailTurns || 0, jailRounds)}/${jailRounds}`
          : `在「${posTile ? posTile.name : '起点'}」`;
      const tagBits = [];
      if (p.id === s.hostId) tagBits.push('<span class="player-you">房主</span>');
      if (p.isBot) tagBits.push(`<span class="player-you">人机·${aiDifficultyLabel(g.aiDifficulty || s.aiDifficulty)}</span>`);
      if (p.skipNextRoll) tagBits.push('<span class="parking-tag">下回合休息</span>');
      if (p.loan) tagBits.push(`<span class="loan-tag">贷${compactMoney(p.loan)}</span>`);
      if (p.relief) tagBits.push(`<span class="loan-tag relief-tag">救济${compactMoney(p.relief)}</span>`);
      if (p.arrears) tagBits.push(`<span class="loan-tag arrears-tag">欠息${compactMoney(p.arrears)}</span>`);
      if (p.getOutCards) tagBits.push(`<span>出狱卡×${p.getOutCards}</span>`);
      if (!p.online) tagBits.push('<span>离线</span>');
      const tagLine = tagBits.length ? `<div class="player-tag-line">${tagBits.join('')}</div>` : '';
      const remain = Math.max(0, Math.ceil((ui.nudgeUntil - Date.now()) / 1000));
      const canNudge = p.online && p.id !== ui.meId && !p.bankrupt && !p.isBot && !p.aiManaged && !isPassiveSelf();
      const nudgeBell = canNudge
        ? `<button class="nudge-btn player-nudge${remain ? ' cooling' : ''}" type="button" data-act="nudge" data-id="${esc(p.id)}" ${remain ? 'disabled' : ''} title="催一下" aria-label="催一下 ${esc(p.name)}"><span class="nudge-bell">🔔</span><b class="nudge-cool">${remain ? `${remain}s` : ''}</b></button>`
        : '';
      return `
        <div class="player-row ${p.id === g.turn.playerId && g.phase !== 'ended' ? 'current' : ''} ${p.bankrupt ? 'bankrupt' : ''} ${canNudge ? 'has-nudge' : ''}"
          style="--row-color:${esc(p.color)}"
          data-act="showPlayer" data-id="${esc(p.id)}" role="button" tabindex="0" title="查看 ${esc(p.name)} 的资产与位置">
          <span class="player-avatar ${rentFreeTargets.has(p.id) ? 'rent-free-mark' : ''}" style="--player-color:${esc(p.color)}">${esc(p.emoji)}<i class="tiny-dot ${online}"></i></span>
          <div class="player-main">
            <div class="player-name-line">
              <span class="player-name">${esc(p.name)}</span>${p.isBot ? '' : deviceBadge(p)}
              ${p.id === ui.meId ? '<span class="player-you">你</span>' : ''}
              ${p.bankrupt ? '<span class="player-you" style="background:rgba(201,83,71,.14);color:#a44a3e">破产</span>' : ''}
              ${p.endTurnDue > 0 ? `<span class="player-due" title="本回合结束预计支付贷款利息与欠息罚息">回合末 ${money(p.endTurnDue)}</span>` : ''}
            </div>
            <div class="player-sub">
              <span class="player-loc">${esc(location)}</span>
              <span class="player-props">${props} 处地产${levels ? ` · ${levels} 级` : ''}</span>
            </div>
            ${tagLine}
          </div>
          <div class="player-money">
            <div class="player-cash">${compactMoney(p.cash)}</div>
            <div class="player-assets">资产 ${compactMoney(p.netWorth)}</div>
          </div>
          ${nudgeBell}
        </div>`;
    }).join('');
    const totalDue = players.reduce((sum, p) => sum + (p.endTurnDue || 0), 0);
    const myDue = meP ? (meP.endTurnDue || 0) : 0;
    const myCover = meP ? meP.cash + (meP.deposit || 0) : 0;
    const dueTone = myDue <= 0 ? 'clear' : myCover >= myDue ? 'safe' : meP.cash >= myDue ? 'warn' : 'danger';
    const myArrearsRisk = Boolean(meP) && ((meP.arrears || 0) > 0 || (myDue > 0 && myCover < myDue));
    const dueCapsule = `
      <button class="due-capsule ${dueTone} ${myArrearsRisk ? 'danger-pulse' : ''}" type="button" data-act="dueBreakdown" title="查看所有玩家回合末待付明细">
        <span class="due-capsule-icon">¥</span>
        <span class="due-capsule-main">
          <span>回合末待付</span>
          <b>${myDue > 0 ? money(myDue) : '无待付'}</b>
        </span>
        <span class="due-capsule-side">
          <span>全桌</span>
          <b>${money(totalDue)}</b>
        </span>
      </button>`;

    let tabContent = '';
    if (ui.tab === 'trade') tabContent = renderTradeTab();
    else if (ui.tab === 'assets') tabContent = renderAssetsTab();
    else if (ui.tab === 'bank') tabContent = renderBankTab();
    else if (ui.tab === 'chat') tabContent = renderChatTab();
    else tabContent = renderLogTab();

    const playersHTML = `
      <div class="side-head"><span class="side-title">牌桌</span><span class="side-sub">${g.phase === 'ended' ? 'FINAL' : `ROUND ${g.round}`}</span></div>
      <div class="player-list">${playerRows}</div>
      ${spectatorPanel}`;
    const tabsHeadHTML = `
      <span class="capsule-thumb" aria-hidden="true"></span>
      <button class="tab-btn ${ui.tab === 'log' ? 'active' : ''}" type="button" data-act="tab" data-tab="log">动态</button>
      ${trueSpectator ? '' : `<button class="tab-btn ${ui.tab === 'trade' ? 'active' : ''}" type="button" data-act="tab" data-tab="trade">交易${tradeBadge}</button>`}
      ${trueSpectator ? '' : `<button class="tab-btn ${ui.tab === 'assets' ? 'active' : ''}" type="button" data-act="tab" data-tab="assets">资产</button>`}
      ${trueSpectator ? '' : `<button class="tab-btn ${ui.tab === 'bank' ? 'active' : ''}" type="button" data-act="tab" data-tab="bank">银行</button>`}
      <button class="tab-btn ${ui.tab === 'chat' ? 'active' : ''}" type="button" data-act="tab" data-tab="chat">聊天${chatBadge}</button>`;
    const footerHTML = `<span>房间 ${esc(s.code)}</span><span>${phaseLabel(g)}</span>${s.hostId === ui.meId ? '<button class="side-rule-btn danger" type="button" data-act="closeRoom">关闭房间</button>' : ''}<button class="side-rule-btn" type="button" data-act="theme">主题</button><button class="side-rule-btn" type="button" data-act="help">规则</button>`;
    const sidebar = $('#sidebar');
    if (!sidebar.querySelector('[data-side="players"]')) {
      sidebar.innerHTML = `
        <section class="panel side-players" data-side="players"></section>
        <div data-side="due"></div>
        <section class="panel side-tabs">
          <div class="tabs-head" data-slider data-slider-key="sidebar-tabs" data-side="tabs-head"></div>
          <div class="tab-body" data-log-body data-side="tab-body"></div>
          <button class="side-jump" type="button" data-act="sideJump" id="sideJump" hidden></button>
        </section>
        <div class="side-footer" data-side="footer"></div>`;
    }
    const patchSidebarPart = (part, html) => {
      const el = sidebar.querySelector(`[data-side="${part}"]`);
      if (!el) return;
      if (el._lastSidebarHtml === html) return;
      el.innerHTML = html;
      el._lastSidebarHtml = html;
    };
    patchSidebarPart('players', playersHTML);
    const dueSlot = sidebar.querySelector('[data-side="due"]');
    if (dueSlot) {
      dueSlot.hidden = trueSpectator;
      if (!trueSpectator) patchSidebarPart('due', dueCapsule);
      else {
        dueSlot.innerHTML = '';
        dueSlot._lastSidebarHtml = '';
      }
    }
    const tabsHeadEl = sidebar.querySelector('[data-side="tabs-head"]');
    if (tabsHeadEl) {
      tabsHeadEl.classList.toggle('tabs-head--spectator', trueSpectator);
      patchSidebarPart('tabs-head', tabsHeadHTML);
    }
    const tabBodyEl = sidebar.querySelector('[data-side="tab-body"]');
    if (tabBodyEl) {
      tabBodyEl.classList.toggle('chat-mode', ui.tab === 'chat');
      patchSidebarPart('tab-body', tabContent);
    }
    patchSidebarPart('footer', footerHTML);

    const newTabBody = $('[data-log-body]');
    if (newTabBody) {
      if (ui.tab === 'log') {
        newTabBody.scrollTop = sameSidebarTab && !logAtBottom ? oldTabScrollTop : newTabBody.scrollHeight;
        if (!sameSidebarTab || logAtBottom) ui.logJumpSeenId = latestLogId();
      } else if (ui.tab !== 'chat' && sameSidebarTab) {
        newTabBody.scrollTop = oldTabScrollTop;
      }
    }
    const newChatList = ui.tab === 'chat' ? document.querySelector('#sidebar .chat-list') : null;
    if (newChatList) {
      if (!sameSidebarTab || chatAtBottom) {
        ui.chatJumpSeenId = chatLatestId(s.chat);
      } else {
        newChatList.scrollTop = oldChatScrollTop;
      }
    }
    ui.sidebarRenderedTab = ui.tab;
    if (ui.tab === 'chat') {
      if (chatWasFocused) ui.chatFocused = true;
      if (!sameSidebarTab || chatAtBottom) {
        requestAnimationFrame(() => {
          scrollChatToBottom();
          restoreChatFocus();
          updateSideJumpButton();
        });
      } else {
        requestAnimationFrame(restoreChatFocus);
      }
    }
    updateSideJumpButton();
    void meP;
    void cp;
    syncCapsuleSliders();
  }

  function renderLogTab() {
    const s = ui.state;
    const g = s.game;
    const allLogs = g.log.slice(-70);
    const filterNames = s.players.filter((p) => ui.logFilter.includes(p.id)).map((p) => p.name);
    const filterCats = ui.logFilterCats;
    const logs = allLogs.filter((entry) => {
      if (filterNames.length && !filterNames.some((name) => entry.text.includes(name))) return false;
      if (filterCats.length) {
        const cats = Array.isArray(entry.cats) ? entry.cats : [entry.type];
        if (!filterCats.some((cat) => cats.includes(cat))) return false;
      }
      return true;
    });
    const activeCount = filterNames.length + filterCats.length;
    const filterBlock = `
      <details class="log-filter" ${ui.logFilterOpen ? 'open' : ''} data-log-filter>
        <summary>筛选日志${activeCount ? ` · ${activeCount}` : ''}</summary>
        <div class="log-filter-section-title">玩家</div>
        <div class="log-filter-grid">
          ${s.players.map((p) => `<label><input type="checkbox" data-log-player="${esc(p.id)}" ${ui.logFilter.includes(p.id) ? 'checked' : ''}>${esc(p.name)}</label>`).join('')}
        </div>
        <div class="log-filter-section-title">类别</div>
        <div class="log-filter-cats">
          ${LOG_CATEGORIES.map((cat) => `<button type="button" data-log-cat="${cat.id}" class="${filterCats.includes(cat.id) ? 'active' : ''}">${cat.label}</button>`).join('')}
        </div>
        <div class="log-filter-actions">
          <button type="button" data-act="logFilterAll">全部</button>
          <button type="button" data-act="logFilterClear">清空</button>
        </div>
      </details>`;
    if (!logs.length) return `${filterBlock}<div class="empty-note"><b>${activeCount ? '没有符合筛选的日志' : '牌局尚未开始'}</b>${activeCount ? '换一个玩家或类别试试。' : '投掷骰子，开启你的商业版图。'}</div>`;
    return `${filterBlock}<div class="log-list">${logs.map((entry) => `
      <div class="log-item ${esc(entry.type)}">
        <span class="log-ico">${esc(logIcon(entry.type))}</span>
        <span class="log-txt">${esc(entry.text)}</span>
        <span class="log-time">${timeText(entry.ts)}</span>
      </div>`).join('')}</div>`;
  }

  function renderBankTab() {
    const s = ui.state;
    const g = s.game;
    const p = me();
    const bank = g.bank || { liquidity: 0, depositRate: 0.02, loanRate: 0.05, deposits: 0, loans: 0, utilization: 0 };
    const bankAccess = bankAccessForMe(g);
    const normalBank = bankAccess.all;
    const auctionBank = g.phase === 'auction';
    const canBank = normalBank || auctionBank;
    const bankAssets = BOARD.filter((tile) => g.properties[tile.i] && g.properties[tile.i].bankOwned);
    return `
      <div class="bank-tab">
        <div class="bank-pool">
          <div>
            <span>银行可贷资金池</span>
            <b>${money(bank.liquidity)}</b>
          </div>
          <div class="bank-pool-mark">BANK</div>
        </div>
        <div class="bank-rate-panel">
          <div class="bank-rate-cell deposit">
            <span>存款利率</span>
            <b>${pct(bank.depositRate)}</b>
            <small>每轮 · 动态</small>
          </div>
          <div class="bank-rate-cell loan">
            <span>贷款利率</span>
            <b>${bank.loanLabel || '2–4.5%'}</b>
            <small>阶梯 · 欠息 ${pct(bank.overdueRate || 0.05)}</small>
          </div>
        </div>
        <div class="bank-dynamic">
          <span>存款总量 <b>${money(bank.deposits || 0)}</b></span>
          <span>资金利用率 <b>${Math.round((bank.utilization || 0) * 100)}%</b></span>
        </div>
        <p class="bank-note">${esc(bank.note || '利率随银行吸收的存款动态浮动。')}</p>
        <div class="bank-stats">
          <div><span>我的现金</span><b>${money(p.cash)}</b></div>
          <div><span>我的存款</span><b class="green">${money(p.deposit)}</b></div>
          <div><span>贷款本金</span><b class="${p.loan ? 'red' : ''}">${money(p.loan)}</b></div>
          <div><span>救济贷（2%）</span><b class="${p.relief ? 'red' : ''}">${money(p.relief || 0)}</b></div>
          <div><span>欠息</span><b class="${p.arrears ? 'red' : ''}">${money(p.arrears || 0)}</b></div>
          <div><span>可借额度</span><b>${money(p.borrowable)}</b></div>
          <div><span>我的贷款利率</span><b class="${p.loanOverdue ? 'red' : ''}">${p.loan > 0 ? pct(p.loanRate) : '—'}${p.loanOverdue ? ' · 欠息' : ''}</b></div>
        </div>
        <div class="bank-actions">
          <button class="btn btn-primary btn-sm" type="button" data-act="openBank" data-mode="deposit" ${normalBank ? '' : 'disabled'}>存款</button>
          <button class="btn btn-ghost btn-sm" type="button" data-act="openBank" data-mode="withdraw" ${canBank ? '' : 'disabled'}>取款</button>
          <button class="btn btn-dark btn-sm" type="button" data-act="openBank" data-mode="borrow" ${canBank ? '' : 'disabled'}>贷款</button>
          ${normalBank && p.reliefEligible ? '<button class="btn btn-ghost btn-sm" type="button" data-act="openBank" data-mode="relief">救济贷 2%</button>' : ''}
          <button class="btn btn-ghost btn-sm" type="button" data-act="openBank" data-mode="repay" ${normalBank ? '' : 'disabled'}>还款</button>
        </div>
        ${p && !p.bankrupt && g.phase !== 'ended' ? `<button class="surrender-btn" type="button" data-act="surrender" ${g.auction ? 'disabled' : ''}>认输 · 宣布破产</button>` : ''}
        <p class="trade-note">贷款按余额阶梯计息：2 万以内 2%，2–5 万 3%，5 万以上 4.5%。利息在回合结束时先扣现金、再扣存款；不足部分记为欠息，欠息按 5% 计罚，本金不再滚利息。</p>
        ${bankAssets.length ? `
          <div class="bank-assets">
            <div class="bank-assets-head"><b>银行待售资产</b><span>${bankAssets.length} 处 · 落地可购买</span></div>
            ${bankAssets.map((tile) => `
              <button class="bank-asset-row" type="button" data-act="tile" data-index="${tile.i}">
                <span><i style="--group-color:${esc(tile.color || '#7aaacb')}"></i>${esc(tile.name)}</span>
                <b>${money(tile.price)}</b>
              </button>`).join('')}
          </div>` : ''}
      </div>`;
  }

  function tradeSideItems(props, cash) {
    const items = props.map((tile) => `<span class="trade-chip">${esc(tile.name)}</span>`);
    if (cash) items.push(`<span class="trade-chip">${money(cash)}</span>`);
    return items.length ? items.join('') : '<span class="trade-chip">无</span>';
  }

  function chatTime(ts) {
    const d = new Date(Number(ts) || Date.now());
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }

  function chatMessagesHTML() {
    const chat = ui.state && Array.isArray(ui.state.chat) ? ui.state.chat : [];
    if (!chat.length) {
      return '<div class="empty-note chat-empty">还没有消息，说点什么吧。</div>';
    }
    return chat.map((message) => {
      const author = playerById(message.fromId);
      const mine = message.fromId === ui.meId;
      const color = author ? author.color : '#7b8c82';
      const emoji = author ? author.emoji : '';
      return `<div class="chat-msg ${mine ? 'mine' : ''}">
        ${author
          ? `<span class="chat-avatar" style="--player-color:${esc(color)}">${esc(emoji)}</span>`
          : '<span class="chat-avatar chat-avatar-none" aria-hidden="true"></span>'}
        <div class="chat-bubble">
          <div class="chat-meta"><b>${esc(message.name || (author ? author.name : '玩家'))}</b><time>${chatTime(message.at)}</time></div>
          <p>${esc(message.text || '')}</p>
        </div>
      </div>`;
    }).join('');
  }

  function chatComposerHTML() {
    return `<div class="chat-composer">
      <input id="chatInput" data-chat-input type="text" maxlength="200" autocomplete="off"
        placeholder="输入消息…" value="${esc(ui.chatDraft || '')}" aria-label="聊天消息">
      <button class="btn btn-primary btn-sm" type="button" data-act="chatSend">发送</button>
    </div>`;
  }

  function renderChatTab() {
    return `<div class="chat-tab">
      <div class="chat-list">${chatMessagesHTML()}</div>
      ${chatComposerHTML()}
    </div>`;
  }

  function chatModal() {
    const s = ui.state;
    if (!s) return '';
    return modalShell({
      eyebrow: 'ROOM CHAT',
      title: '房间聊天',
      sub: `房间 ${s.code}`,
      dismissible: true,
      narrow: true,
      body: renderChatTab(),
      foot: '<button class="btn btn-ghost" type="button" data-act="closeModal">关闭</button>'
    });
  }

  function restoreChatFocus() {
    if (!ui.chatFocused) return;
    const input = document.querySelector('[data-chat-input]');
    if (!input) return;
    if (document.activeElement !== input) input.focus();
    try {
      input.setSelectionRange(input.value.length, input.value.length);
    } catch (err) {
      /* ignore */
    }
  }

  function scrollChatToBottom() {
    const list = document.querySelector('#sidebar .chat-list, #modalRoot .chat-list');
    if (list) list.scrollTop = list.scrollHeight;
  }

  async function sendChatText() {
    const input = document.querySelector('[data-chat-input]');
    const text = String(input ? input.value : (ui.chatDraft || '')).trim();
    if (!text || !ui.session) return;
    ui.chatDraft = '';
    if (input) input.value = '';
    try {
      const data = await api('/api/action', {
        code: ui.session.code,
        token: ui.session.token,
        action: 'chat.send',
        payload: { text }
      });
      if (data && data.state) applyState(data.state, 'action');
      ui.chatFocused = true;
      requestAnimationFrame(() => {
        scrollChatToBottom();
        restoreChatFocus();
      });
    } catch (err) {
      ui.chatDraft = text;
      toast(err.message || '消息发送失败。', 'error');
      requestAnimationFrame(restoreChatFocus);
    }
  }

  function renderTradeTab() {
    const s = ui.state;
    const g = s.game;
    const p = me();
    const trades = Array.isArray(g.trades) ? g.trades : [];
    const anotherPlayer = s.players.some((item) => !item.bankrupt && item.id !== ui.meId);
    const canStart = Boolean(p && !p.bankrupt && anotherPlayer && g.phase !== 'ended' && !isPassiveSelf());
    const busy = Boolean(
      (g.pending && (g.pending.playerId === ui.meId || g.pending.debtorId === ui.meId)) ||
      (g.auction && g.auction.turnId === ui.meId)
    );
    const tradeCards = trades.map((trade) => {
      const from = playerById(trade.fromId);
      const to = playerById(trade.toId);
      const fromProps = trade.giveProps.map((i) => BOARD[i]);
      const toProps = trade.wantProps.map((i) => BOARD[i]);
      const incoming = trade.toId === ui.meId;
      const outgoing = trade.fromId === ui.meId;
      let actions = '';
      if (!isPassiveSelf()) {
        if (incoming) {
          actions = `
            <button class="btn btn-primary btn-sm" type="button" data-act="tradeAccept" data-id="${esc(trade.id)}" ${busy ? 'disabled' : ''}>接受交易</button>
            <button class="btn btn-dark btn-sm" type="button" data-act="tradeCounter" data-id="${esc(trade.id)}" ${busy ? 'disabled' : ''}>还价</button>
            <button class="btn btn-ghost btn-sm" type="button" data-act="tradeReject" data-id="${esc(trade.id)}">拒绝</button>`;
        } else if (outgoing) {
          actions = `<button class="btn btn-ghost btn-sm" type="button" data-act="tradeCancel" data-id="${esc(trade.id)}">取消邀请</button>`;
        }
      }
      return `<div class="trade-offer ${incoming ? 'incoming' : outgoing ? 'outgoing' : 'watching'}">
        <div class="trade-privacy">${incoming ? '发给你的邀请' : outgoing ? '你发出的邀请' : '其他玩家的交易'}</div>
        <div class="trade-parties"><span>${esc(from ? from.name : '—')}</span><span class="trade-arrow">⇄</span><span>${esc(to ? to.name : '—')}</span></div>
        <div class="trade-items">
          <div class="trade-side"><b>${esc(from ? from.name : '')} 提供</b>${tradeSideItems(fromProps, trade.giveCash)}</div>
          <div class="trade-side"><b>${esc(to ? to.name : '')} 提供</b>${tradeSideItems(toProps, trade.wantCash)}</div>
        </div>
        <div class="trade-bank-row">
          <span>${esc(from ? from.name : '')} 银行债务 <b>${money(playerBankDebt(from))}</b></span>
          <span>${esc(to ? to.name : '')} 银行债务 <b>${money(playerBankDebt(to))}</b></span>
        </div>
        ${trade.message ? `<p class="trade-message">“${esc(trade.message)}”</p>` : ''}
        ${actions ? `<div class="trade-actions">${actions}</div>` : '<p class="trade-note">等待交易双方回应。</p>'}
      </div>`;
    }).join('');

    return `<div class="trade-tab">
      <button class="btn btn-primary btn-block" type="button" data-act="openTrade" ${canStart ? '' : 'disabled'}>发起新交易</button>
      ${trades.length
        ? `${tradeCards}<p class="trade-note">可同时存在多笔待处理交易；同一块地产只能出现在一笔交易中。邀请有效期约 2 轮。</p>`
        : '<div class="empty-note" style="padding:18px 10px 8px"><b>谈判桌上见</b>任何玩家都可以在任意回合发起交易，用现金和地产交换你需要的街区。可同时保留多笔待回应邀请。</div>'
      }
      ${trades.length && busy && !isPassiveSelf() ? '<p class="trade-note">你当前有待处理的购买、付款、卡牌或拍卖事项，处理完毕后才能接受交易。</p>' : ''}
      ${isPassiveSelf() ? '<p class="trade-note">当前由 AI 托管或正在观战：交易由 AI 处理。</p>' : ''}
    </div>`;
  }

  function renderAssetsTab() {
    const s = ui.state;
    const mine = ownedProps(ui.meId);
    const meP = me();
    if (!mine.length) {
      return `
        <div class="empty-note"><b>还没有地产</b>落在无主地产上时可以选择买下，或等拍卖时捡漏。</div>
        <div class="trade-note">现金 ${money(meP ? meP.cash : 0)} · 存款 ${money(meP ? meP.deposit : 0)} · 总资产 ${money(meP ? meP.netWorth : 0)}</div>`;
    }
    const groups = new Map();
    mine.forEach((tile) => {
      const key = tile.type === 'property' ? tile.group : tile.type;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(tile);
    });
    const blocks = [];
    groups.forEach((tiles, key) => {
      const meta = key === 'station' ? { name: '车站', color: '#56616b' } : key === 'utility' ? { name: '公用事业', color: '#697f86' } : GROUPS[key];
      if (!meta) return;
      const full = tiles.every((tile) => {
        const groupTiles = tile.type === 'property' ? BOARD.filter((x) => x.group === tile.group) : [tile];
        return groupTiles.every((x) => s.game.properties[x.i].ownerId === ui.meId);
      });
      blocks.push(`
        <div class="asset-group">
          <div class="asset-group-head"><span class="asset-swatch" style="--group-color:${meta.color}"></span><span class="asset-group-name">${esc(meta.name)}</span><span class="asset-group-count">${tiles.length} 处${full && key !== 'station' && key !== 'utility' ? ' · 成套' : ''}</span></div>
          ${tiles.map((tile) => {
            const prop = s.game.properties[tile.i];
            const lv = tile.type === 'property' ? LEVEL_NAMES[prop.level] : (tile.type === 'station' ? '车站' : '公用');
            return `<button class="asset-row ${prop.mortgaged ? 'mortgaged' : ''}" type="button" data-act="tile" data-index="${tile.i}">
              <span class="asset-dot" style="--group-color:${meta.color}"></span>
              <span class="asset-name">${esc(tile.name)}</span>
              <span class="asset-lv">${prop.mortgaged ? '已抵押' : lv}</span>
            </button>`;
          }).join('')}
        </div>`);
    });
    return `
      <div class="asset-group" style="margin-bottom:8px">
        <div class="trade-note" style="margin:0 0 4px">现金 <b style="color:#2f624d">${money(meP.cash)}</b> · 存款 <b style="color:#2f624d">${money(meP.deposit)}</b> · 负债 <b style="color:#a44738">${money(meP.loan)}</b> · 总资产 <b style="color:#2f624d">${money(meP.netWorth)}</b></div>
      </div>
      ${blocks.join('')}
      <p class="trade-note">点击地产可以查看地契、建造、抵押或赎回。</p>`;
  }

  /* ------------------------------------------------------------------ */
  /* 弹窗系统                                                           */
  /* ------------------------------------------------------------------ */

  function modalHeader(config) {
    return `
      <div class="modal-head">
        <div>
          ${config.eyebrow ? `<p class="modal-eyebrow">${esc(config.eyebrow)}</p>` : ''}
          <h2 class="modal-title">${config.title || ''}</h2>
          ${config.sub ? `<p class="modal-sub">${config.sub}</p>` : ''}
        </div>
        ${config.dismissible ? '<button class="modal-close" type="button" data-act="closeModal" aria-label="关闭">×</button>' : ''}
      </div>`;
  }

  function modalShell(config) {
    return `
      <div class="modal-backdrop" data-act="closeModal" data-backdrop="1">
        <div class="modal-card ${config.wide ? 'wide' : ''} ${config.narrow ? 'narrow' : ''}" role="dialog" aria-modal="true" aria-label="${esc(config.title || '对话框')}">
          ${modalHeader(config)}
          <div class="modal-body">${config.body || ''}</div>
          ${config.foot ? `<div class="modal-foot">${config.foot}</div>` : ''}
        </div>
      </div>`;
  }

  function decisionForState() {
    const s = ui.state;
    if (!s || !s.game) return null;
    const g = s.game;
    if (g.phase === 'ended') {
      if (ui.gameoverDismissed) return null;
      return { type: 'gameover', key: `gameover:${g.winnerId}:${g.endReason}:${g.bankWon ? 'bank' : 'player'}` };
    }
    if (isPassiveSelf() && !isAllBotsTestHost()) return null;
    if (g.pending && g.pending.type === 'card') {
      return { type: 'card', key: `card:${g.pending.card.id}:${g.pending.playerId}:${g.pending.revealed ? '1' : '0'}` };
    }
    if (g.pending && g.pending.type === 'rent' && g.pending.playerId === ui.meId) {
      return { type: 'rent', key: `rent:${g.pending.tileIndex}:${g.pending.playerId}:${g.pending.amount}` };
    }
    if (g.pending && g.pending.type === 'purchase' && g.pending.playerId === ui.meId) {
      return { type: 'purchase', key: `purchase:${g.pending.tileIndex}:${me().cash}` };
    }
    if (g.pending && g.pending.type === 'upgrade' && g.pending.playerId === ui.meId) {
      return { type: 'upgrade', key: `upgrade:${g.pending.tileIndex}:${g.pending.cost}:${me().cash}` };
    }
    if (g.pending && g.pending.type === 'debt' && g.pending.debtorId === ui.meId) {
      return { type: 'debt', key: `debt:${g.pending.amount}:${me().cash}:${me().deposit}:${me().loan}` };
    }
    if (g.auction) {
      return { type: 'auction', key: `auction:${g.auction.turnId}:${g.auction.highestBid}:${g.auction.passedIds.join(',')}` };
    }
    return null;
  }

  function renderModals() {
    if (ui.motionLock) return;
    const chatWasFocused = Boolean(document.activeElement && document.activeElement.matches && document.activeElement.matches('[data-chat-input]'));
    const root = $('#modalRoot');
    const oldModalBody = root.querySelector('.modal-body');
    const oldModalScrollTop = oldModalBody ? oldModalBody.scrollTop : 0;
    const oldManualType = ui.manualModal ? ui.manualModal.type : null;
    if (!ui.state) {
      if (ui.manualModal && ui.manualModal.type === 'help') {
        root.innerHTML = helpModal();
        root.dataset.sig = 'help';
        ui.modalSig = 'help';
        setupHelpTabs();
        return;
      }
      if (ui.manualModal && ui.manualModal.type === 'language') {
        root.innerHTML = languageModal();
        root.dataset.sig = 'language';
        ui.modalSig = 'language';
        return;
      }
      root.innerHTML = '';
      ui.modalSig = '';
      return;
    }
    const decision = decisionForState();
    const previewDecision = Boolean(decision && decision.type !== 'gameover' && isAllBotsTestHost());
    if (decision && decision.type === 'auction' && ui.auctionPeek && !ui.manualModal && !previewDecision) {
      const sig = 'auction-peek';
      if (!ui.forceModal && root.dataset.sig === sig && root.firstElementChild) return;
      root.dataset.sig = sig;
      ui.modalSig = sig;
      ui.forceModal = false;
      root.innerHTML = auctionPeekBar();
      return;
    }
    if (decision && (decision.type === 'gameover' || !(ui.manualModal && ['bank', 'player', 'due'].includes(ui.manualModal.type)))) {
      if (ui.manualModal) ui.manualModal = null;
      if (
        decision.type === 'card' &&
        ui.state.game.pending &&
        ui.cardRevealId === ui.state.game.pending.card.id &&
        root.firstElementChild &&
        !ui.forceModal
      ) {
        return;
      }
      const sig = `${decision.key}:${ui.state.serverTime || ''}`;
      // 拍卖每次状态更新都需要刷新；其他决策只在关键值变化时刷新。
      const stableSig = `${decision.key}${previewDecision ? ':ai-preview' : ''}`;
      if (!ui.forceModal && root.dataset.sig === stableSig && root.firstElementChild) return;
      root.dataset.sig = stableSig;
      ui.modalSig = stableSig;
      ui.forceModal = false;
      root.innerHTML = modalFor(decision.type);
      if (previewDecision) {
        root.querySelectorAll('button[data-act]').forEach((button) => {
          button.disabled = true;
          button.setAttribute('aria-disabled', 'true');
          button.title = '全人机测试：AI 正在自动操作';
        });
        const note = document.createElement('div');
        note.className = 'ai-preview-note';
        note.textContent = '全人机测试 · AI 正在自动操作';
        root.appendChild(note);
      }
      if (decision.type === 'help') setupHelpTabs();
      return;
    }

    if (!ui.manualModal) {
      root.innerHTML = '';
      root.dataset.sig = '';
      ui.modalSig = '';
      return;
    }

    const manual = ui.manualModal;
    if ((manual.type === 'tradeCreate' || manual.type === 'bank') && root.firstElementChild && !ui.forceModal) return;
    const sig = manualSignature(manual);
    if (root.dataset.sig === sig && root.firstElementChild && !ui.forceModal) return;
    root.dataset.sig = sig;
    ui.modalSig = sig;
    ui.forceModal = false;
    root.innerHTML = modalFor(manual.type, manual.payload);
    if (oldManualType === manual.type && manual.type !== 'chat') {
      const newModalBody = root.querySelector('.modal-body');
      if (newModalBody) newModalBody.scrollTop = oldModalScrollTop;
    }
    if (manual.type === 'help') setupHelpTabs();
    if (manual.type === 'chat') {
      if (chatWasFocused) ui.chatFocused = true;
      requestAnimationFrame(() => {
        scrollChatToBottom();
        restoreChatFocus();
      });
    }
    if (root.querySelector('#tradeReview')) requestAnimationFrame(updateTradeReview);
  }

  function applyHelpSection() {
    const card = $('#modalRoot .modal-card');
    if (!card) return;
    const sections = $$('.help-section', card);
    if (!sections.length) return;
    if (!sections.some((section) => section.dataset.helpKey === ui.helpSection)) {
      ui.helpSection = sections[0].dataset.helpKey;
    }
    sections.forEach((section) => {
      const active = section.dataset.helpKey === ui.helpSection;
      section.hidden = !active;
      section.classList.toggle('active', active);
    });
    $$('.help-nav-item', card).forEach((item) => {
      const active = item.dataset.section === ui.helpSection;
      item.classList.toggle('active', active);
      item.setAttribute('aria-current', active ? 'true' : 'false');
    });
    const body = card.querySelector('.modal-body');
    if (body) body.scrollTop = 0;
  }

  function setupHelpTabs() {
    const card = $('#modalRoot .modal-card');
    if (!card) return;
    let sectionsRoot = card.querySelector('.help-sections');
    if (!sectionsRoot) return;
    const sections = $$('.help-section', sectionsRoot);
    if (!sections.length) return;
    let layout = card.querySelector('.help-layout');
    if (!layout) {
      layout = document.createElement('div');
      layout.className = 'help-layout';
      sectionsRoot.parentNode.insertBefore(layout, sectionsRoot);
      const nav = document.createElement('nav');
      nav.className = 'help-nav';
      nav.setAttribute('aria-label', '规则目录');
      layout.appendChild(nav);
      layout.appendChild(sectionsRoot);
      sectionsRoot.classList.add('help-sections-panel');
    }
    sections.forEach((section, index) => {
      if (!section.dataset.helpKey) {
        const num = section.querySelector('h4 i');
        section.dataset.helpKey = num
          ? num.textContent.trim().padStart(2, '0')
          : String(index + 1).padStart(2, '0');
      }
    });
    const nav = layout.querySelector('.help-nav');
    if (nav && !nav.children.length) {
      sections.forEach((section) => {
        const h4 = section.querySelector('h4');
        const num = section.querySelector('h4 i');
        const title = h4
          ? h4.textContent.replace(num ? num.textContent.trim() : '', '').trim()
          : section.dataset.helpKey;
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'help-nav-item';
        button.dataset.act = 'helpSection';
        button.dataset.section = section.dataset.helpKey;
        const badge = document.createElement('i');
        badge.textContent = section.dataset.helpKey;
        const label = document.createElement('span');
        label.textContent = title;
        button.append(badge, label);
        nav.appendChild(button);
      });
    }
    applyHelpSection();
  }

  function manualSignature(manual) {
    const s = ui.state;
    const g = s.game;
    if (!manual) return '';
    if (manual.type === 'tile') {
      const index = manual.payload.index;
      const prop = g.properties[index];
      return `tile:${index}:${prop ? `${prop.ownerId}:${prop.level}:${prop.mortgaged}` : ''}:${me().cash}:${g.phase}:${g.turn.playerId}`;
    }
    if (manual.type === 'tradeCreate') {
      return `tradeCreate:${ui.tradeTargetId}:${me().cash}:${g.turn.playerId}:${JSON.stringify(ui.tradePrefill || null)}:${ui.forceModal ? Math.random() : ''}`;
    }
    if (manual.type === 'bank') {
      return `bank:${ui.bankMode}:${me().cash}:${me().deposit}:${me().loan}:${me().arrears || 0}:${g.bank ? g.bank.liquidity : 0}`;
    }
    if (manual.type === 'player') return `player:${manual.payload.id}:${g.turn.playerId}:${JSON.stringify(g.rentFree || {})}`;
    if (manual.type === 'due') return `due:${g.turnCount}:${s.players.map((p) => p.endTurnDue || 0).join(',')}`;
    if (manual.type === 'chat') {
      const chat = s.chat || [];
      return `chat:${chat.length}:${chat.length ? chat[chat.length - 1].id : 0}`;
    }
    if (manual.type === 'largeBoardWarning') return `largeBoard:${manual.payload.size}`;
    if (manual.type === 'help') return 'help';
    return manual.type;
  }

  function modalFor(type, payload) {
    if (type === 'purchase') return purchaseModal();
    if (type === 'upgrade') return upgradeModal();
    if (type === 'card') return cardModal();
    if (type === 'rent') return rentModal();
    if (type === 'debt') return debtModal();
    if (type === 'auction') return auctionModal();
    if (type === 'gameover') return gameoverModal();
    if (type === 'tile') return tileModal(payload.index);
    if (type === 'tradeCreate') return tradeCreateModal();
    if (type === 'bank') return bankModal();
    if (type === 'player') return playerModal(payload.id);
    if (type === 'due') return dueBreakdownModal();
    if (type === 'largeBoardWarning') return largeBoardWarningModal(payload.size);
    if (type === 'help') return helpModal();
    if (type === 'qr') return qrInviteModal();
    if (type === 'chat') return chatModal();
    if (type === 'language') return languageModal();
    return '';
  }

  function deedBanner(tile, prop, owner, compact) {
    const meta = groupFor(tile);
    const color = meta ? meta.color : '#8a5a3b';
    const currentRent = prop && owner ? rentFor(tile, prop, owner) : (tile.rent || 0);
    return `
      <div class="deed-banner" style="--deed-color:${color}">
        <div class="deed-color"></div>
        <div class="deed-top">
          <div>
            <h3 class="deed-name">${esc(tile.name)}</h3>
            <p class="deed-group">${esc(formatGroupName(tile))}${tile.type === 'property' ? ' · PROPERTY DEED' : tile.type === 'station' ? ' · TRANSIT' : ' · UTILITY'}</p>
          </div>
          <div class="deed-price">${money(tile.price)}<small>地价</small></div>
        </div>
        ${compact ? '' : `
        <div class="deed-stats">
          <div class="deed-stat"><span>当前租金</span><b>${money(currentRent)}</b></div>
          <div class="deed-stat"><span>${tile.type === 'property' ? '建造费用' : '抵押价值'}</span><b>${tile.type === 'property' ? money(D.getBuildCost(tile)) : money(D.getMortgageValue(tile))}</b></div>
          <div class="deed-stat"><span>状态</span><b>${prop && prop.mortgaged ? '已抵押' : prop && prop.ownerId ? '持有中' : '无主'}</b></div>
        </div>`}
      </div>`;
  }

  function rentFor(tile, prop, owner) {
    const s = ui.state;
    const g = s.game;
    if (tile.type === 'station') {
      const count = ownedProps(owner.id).filter((t) => t.type === 'station').length;
      return STATION_RENTS[Math.max(0, Math.min(3, count - 1))] || 0;
    }
    if (tile.type === 'utility') {
      const count = ownedProps(owner.id).filter((t) => t.type === 'utility').length;
      return count >= 2 ? 20 * 7 : 8 * 7;
    }
    if (prop.mortgaged) return 0;
    if (prop.level > 0) return tile.rent * RENT_MULTIPLIERS[prop.level];
    const groupTiles = BOARD.filter((t) => t.group === tile.group);
    const full = groupTiles.every((t) => {
      const p = g.properties[t.i];
      return p.ownerId === owner.id && !p.mortgaged;
    });
    return tile.rent * (full ? 2 : 1);
  }

  function rentRows(tile, prop, owner) {
    const s = ui.state;
    const g = s.game;
    if (tile.type === 'station') {
      return STATION_RENTS.map((rent, i) => `
        <div class="rent-row ${owner && ownedProps(owner.id).filter((t) => t.type === 'station').length === i + 1 ? 'active' : ''}">
          <span>拥有 ${i + 1} 座车站</span><span></span><span>${money(rent)}</span>
        </div>`).join('');
    }
    if (tile.type === 'utility') {
      return `
        <div class="rent-row ${owner && ownedProps(owner.id).filter((t) => t.type === 'utility').length === 1 ? 'active' : ''}"><span>拥有 1 家公用事业</span><span>骰子 × 8</span><span>${money(8 * 7)} 起</span></div>
        <div class="rent-row ${owner && ownedProps(owner.id).filter((t) => t.type === 'utility').length >= 2 ? 'active' : ''}"><span>拥有 2 家公用事业</span><span>骰子 × 20</span><span>${money(20 * 7)} 起</span></div>`;
    }
    const groupTiles = BOARD.filter((t) => t.group === tile.group);
    const full = owner && groupTiles.every((t) => {
      const p = g.properties[t.i];
      return p.ownerId === owner.id && !p.mortgaged;
    });
    return RENT_MULTIPLIERS.map((multiplier, level) => {
      const base = tile.rent * (level === 0 && full ? 2 : 1);
      return `
        <div class="rent-row ${prop && prop.level === level ? 'active' : ''}">
          <span>${LEVEL_NAMES[level]}${level === 0 && full ? '（成套 ×2）' : ''}</span>
          <span>${level === 0 ? '基础' : `×${multiplier}`}</span>
          <span>${money(base * multiplier)}</span>
        </div>`;
    }).join('');
  }

  function purchaseFundingInfo(tile, p, g) {
    const cash = p ? p.cash : 0;
    const deposit = p ? (p.deposit || 0) : 0;
    const loan = p ? (p.loan || 0) : 0;
    const shortfall = Math.max(0, tile.price - cash);
    const info = { shortfall, options: [] };
    if (shortfall <= 0) {
      info.options.push({
        mode: 'cash',
        label: '购买',
        amountText: money(tile.price),
        detail: '',
        cashAfter: cash - tile.price,
        depositAfter: deposit,
        loanAfter: loan
      });
      return info;
    }
    const liquidity = Math.max(0, Number(g.bank && g.bank.liquidity) || 0);
    const loanAmount = Math.max(BANK_MIN_LOAN, Math.ceil(shortfall / BANK_STEP) * BANK_STEP);
    if (deposit >= shortfall && liquidity >= shortfall) {
      info.options.push({
        mode: 'deposit',
        label: '从存款补足并买下',
        amountText: money(shortfall),
        detail: `取款 ${money(shortfall)} · 存款余额 ${money(deposit - shortfall)}`,
        cashAfter: 0,
        depositAfter: deposit - shortfall,
        loanAfter: loan
      });
    }
    if ((p.arrears || 0) === 0 && (p.borrowable || 0) >= loanAmount) {
      info.options.push({
        mode: 'loan',
        label: '借款补足并买下',
        amountText: money(loanAmount),
        detail: `借款 ${money(loanAmount)}`,
        cashAfter: cash + loanAmount - tile.price,
        depositAfter: deposit,
        loanAfter: loan + loanAmount
      });
    }
    if (deposit > 0 && !info.options.some((option) => option.mode === 'deposit')) {
      const depositUse = Math.min(deposit, shortfall, liquidity);
      const remaining = shortfall - depositUse;
      const available = Math.min(
        p.borrowable || 0,
        Math.floor(Math.max(0, liquidity - depositUse) / BANK_STEP) * BANK_STEP
      );
      const mixedLoan = Math.max(BANK_MIN_LOAN, Math.ceil(remaining / BANK_STEP) * BANK_STEP);
      if (depositUse > 0 && remaining > 0 && (p.arrears || 0) === 0 && mixedLoan <= available) {
        info.options.push({
          mode: 'mixed',
          label: '存款+贷款补足并买下',
          amountText: money(shortfall),
          detail: `取款 ${money(depositUse)} · 借款 ${money(mixedLoan)}`,
          cashAfter: cash + depositUse + mixedLoan - tile.price,
          depositAfter: deposit - depositUse,
          loanAfter: loan + mixedLoan
        });
      }
    }
    return info;
  }

  function purchaseModal() {
    const s = ui.state;
    const g = s.game;
    const pending = g.pending;
    const tile = BOARD[pending.tileIndex];
    const p = me();
    const cash = p.cash;
    const canBuy = cash >= tile.price;
    const funding = purchaseFundingInfo(tile, p, g);
    const fundingRows = funding.options.map((option) => {
      const preview = option.cashAfter !== undefined
        ? projectedSettlement(p, {
          cash: option.cashAfter,
          deposit: option.depositAfter,
          loan: option.loanAfter
        })
        : null;
      return `<div class="purchase-funding-row">
        <b>${option.label}</b>
        <span class="purchase-funding-terms"><em>${option.amountText}</em>${option.detail ? ` · <span>${option.detail}</span>` : ''}</span>
        ${preview ? `<div class="purchase-funding-preview">付款后可用 ${money(preview.available)} · 回合末利息/罚息 ${money(preview.due)} · 预计新增欠息 <b class="${preview.newArrears > 0 ? 'danger' : ''}">${money(preview.newArrears)}</b></div>` : ''}
      </div>`;
    }).join('');
    return modalShell({
      eyebrow: 'LANDED · MAKE A DEAL',
      title: '买下这块地吗？',
      sub: `落在「${esc(tile.name)}」· ${esc(formatGroupName(tile))}`,
      dismissible: false,
      body: `
        ${deedBanner(tile, g.properties[tile.i], null, false)}
        <div class="money-row" style="margin-top:14px">
          <div><div class="label">你的现金</div><div class="value ${canBuy ? '' : 'danger'}">${money(cash)}</div></div>
          <div style="text-align:right"><div class="label">${canBuy ? '成交后余额' : '还差现金'}</div><div class="value ${canBuy ? '' : 'danger'}">${money(canBuy ? cash - tile.price : funding.shortfall)}</div></div>
        </div>
        ${canBuy
          ? `${settlementPreviewHTML(p, { cash: cash - tile.price, deposit: p.deposit, loan: p.loan }, '本次付款后')}<p class="modal-note">买下后，其他玩家落在该格需要支付租金；再次回到这里即可加盖，集齐同色街区后空地租金翻倍。</p>`
          : funding.options.length
            ? `<p class="modal-note">现金不足，可以用以下方式补足并买下；需要你明确选择一种方式。</p><div class="purchase-funding-list">${fundingRows}</div>`
            : '<p class="modal-note" style="color:#a44738">现金、存款与可用贷款额度都不足以补足。放弃后该地产将进入拍卖，所有玩家均可竞拍。</p>'}
      `,
      foot: canBuy
        ? `<button class="btn btn-primary" type="button" data-act="buy" data-funding="cash">购买 ${money(tile.price)}</button>
           <button class="btn btn-ghost" type="button" data-act="decline">放弃并拍卖</button>`
        : `${funding.options.map((option) => `<button class="btn ${option.mode === 'loan' ? 'btn-ghost' : 'btn-primary'}" type="button" data-act="buy" data-funding="${option.mode}">${option.label} <b>${option.amountText}</b></button>`).join('')}
           ${funding.options.length ? '' : '<button class="btn btn-primary" type="button" disabled>现金不足</button>'}
           <button class="btn btn-ghost" type="button" data-act="decline">放弃并拍卖</button>`
    });
  }

  function upgradeModal() {
    const s = ui.state;
    const g = s.game;
    const pending = g.pending;
    const tile = BOARD[pending.tileIndex];
    const prop = g.properties[tile.i];
    const owner = playerById(prop.ownerId);
    const currentRent = owner ? rentFor(tile, prop, owner) : 0;
    const levelsAvailable = pending.levelsAvailable || 1;
    const nextRent = tile.rent * RENT_MULTIPLIERS[pending.nextLevel];
    const maxNextLevel = Math.min(4, prop.level + levelsAvailable);
    const maxRent = tile.rent * RENT_MULTIPLIERS[maxNextLevel];
    const canPay = me().cash >= pending.cost;
    const canPay2 = levelsAvailable > 1 && me().cash >= pending.cost * 2;
    return modalShell({
      eyebrow: 'DEVELOPMENT',
      title: '回到自己的街区',
      sub: `「${esc(tile.name)}」· ${esc(LEVEL_NAMES[prop.level])} → ${esc(LEVEL_NAMES[maxNextLevel])}`,
      dismissible: false,
      body: `
        ${deedBanner(tile, prop, owner, true)}
        <div class="upgrade-visual">
          <div class="upgrade-step">
            <span>当前</span>
            <b>${esc(LEVEL_NAMES[prop.level])}</b>
            <small>租金 ${money(currentRent)}</small>
          </div>
          <div class="upgrade-arrow">→</div>
          <div class="upgrade-step next">
            <span>${levelsAvailable > 1 ? '最高可到' : '加盖后'}</span>
            <b>${esc(LEVEL_NAMES[maxNextLevel])}</b>
            <small>租金 ${money(maxRent)}</small>
          </div>
        </div>
        <div class="money-row">
          <div><div class="label">每级费用</div><div class="value">${money(pending.cost)}</div></div>
          <div style="text-align:right"><div class="label">你的现金</div><div class="value ${canPay ? '' : 'danger'}">${money(me().cash)}</div></div>
        </div>
        <p class="modal-note">${pending.landing ? `落地建造规则下，本回合可升 1–${levelsAvailable} 级；` : ''}升级后其他玩家经过这里要支付更高租金。</p>
      `,
      foot: `
        <button class="btn btn-primary" type="button" data-act="upgrade" data-levels="1" ${canPay ? '' : 'disabled'}>${pending.landing ? '升 1 级' : '加盖'} ${money(pending.cost)}</button>
        ${levelsAvailable > 1 ? `<button class="btn btn-primary" type="button" data-act="upgrade" data-levels="2" ${canPay2 ? '' : 'disabled'}>升 2 级 ${money(pending.cost * 2)}</button>` : ''}
        <button class="btn btn-ghost" type="button" data-act="skipUpgrade">暂不开发</button>`
    });
  }

  function largeBoardWarningModal(size) {
    const url = location.href;
    return modalShell({
      eyebrow: 'LARGE BOARD',
      title: '大棋盘需要横屏',
      sub: '建议使用手机系统浏览器打开；微信、QQ 等内置浏览器可能无法旋转屏幕。',
      dismissible: true,
      body: `
        <div class="large-board-warning">
          <p>大棋盘采用 17 × 14 的宽屏布局。电脑可直接游玩；手机请横屏，并尽量使用系统浏览器。</p>
          <div class="large-board-link">
            <input id="largeBoardLink" type="text" readonly value="${esc(url)}" aria-label="当前房间链接">
            <button class="btn btn-ghost btn-sm" type="button" data-act="copyRoomLink">复制链接</button>
          </div>
          <p class="large-board-hint">如果你确定使用当前浏览器，也可以继续选择大棋盘。</p>
        </div>`,
      foot: `
        <button class="btn btn-ghost" type="button" data-act="largeBoardCancel">取消</button>
        <button class="btn btn-primary" type="button" data-act="largeBoardAck" data-size="${esc(size)}">我已知悉，继续</button>`
    });
  }

  function rentModal() {
    const g = ui.state.game;
    const pending = g.pending;
    const tile = BOARD[pending.tileIndex];
    const owner = playerById(pending.creditorId);
    const p = me();
    const short = p.cash < pending.amount;
    const previewAfter = paymentAfterState(p, pending.amount);
    return modalShell({
      eyebrow: 'LANDED ON A PROPERTY',
      title: `抵达「${esc(tile ? tile.name : '地产')}」`,
      sub: `这里是 ${esc(owner ? owner.name : '房东')} 的地盘`,
      dismissible: false,
      narrow: true,
      body: `
        ${deedBanner(tile, g.properties[pending.tileIndex], owner, true)}
        <div class="rent-receipt">
          <div class="rent-row"><span>业主</span><b>${esc(owner ? owner.emoji : '')} ${esc(owner ? owner.name : '银行')}</b></div>
          <div class="rent-row"><span>地皮</span><b>${esc(tile ? tile.name : '')}</b></div>
          <div class="rent-row"><span>应付租金</span><b class="red">${money(pending.amount)}</b></div>
          <div class="rent-row"><span>你的现金</span><b>${money(p.cash)}</b></div>
          ${short ? '<p class="rent-warning">现金不足。支付后将进入债务处理，需要变卖资产或融资。</p>' : ''}
        </div>
        ${settlementPreviewHTML(p, previewAfter, '本次付款后')}
        ${short ? paymentBankControlsHTML(p, pending) : ''}`,
      foot: `<button class="btn btn-primary" type="button" data-act="payRent">向 ${esc(owner ? owner.name : '房东')} 支付 ${money(pending.amount)}</button>`
    });
  }

  function cardModal() {
    const s = ui.state;
    const g = s.game;
    const pending = g.pending;
    const card = pending.card;
    const isMine = pending.playerId === ui.meId;
    const p = playerById(pending.playerId);
    const chance = pending.deck === 'chance';
    const localizedCard = window.DSH_I18N ? window.DSH_I18N.card(card.id) : null;
    const cardTitle = localizedCard ? localizedCard.title : card.title;
    const cardText = localizedCard ? localizedCard.text : card.text;
    const revealed = Boolean(pending.revealed) || ui.cardRevealId === card.id;
    const foot = isMine
      ? (revealed
        ? '<button class="btn btn-primary card-action" type="button" data-act="cardAck">收下并执行</button>'
        : '<button class="btn btn-primary card-action" type="button" data-act="cardFlip">翻开卡牌</button>')
      : `<button class="btn btn-ghost card-action" type="button" disabled>${revealed ? '等待对方执行' : '等待对方翻开'}</button>`;
    return `
      <div class="card-overlay ${chance ? 'chance' : 'fate'}" role="dialog" aria-modal="true" aria-label="${chance ? '机会卡' : '命运卡'}">
        <div class="card-scene">
          <div class="single-card ${revealed ? 'revealed' : ''}">
            <div class="single-face single-front">
              <span class="single-deck">${chance ? 'CHANCE' : 'FATE'} · ${esc(card.id.toUpperCase())}</span>
              <span class="single-symbol">${chance ? '?' : '命'}</span>
              <div class="single-copy">
                <div class="single-title">${esc(cardTitle)}</div>
                <p class="single-text">${esc(cardText)}</p>
              </div>
              <span class="single-wait">${isMine ? '翻开后立即执行' : '等待对方执行'}</span>
            </div>
            <div class="single-face single-back">
              <span>${chance ? 'CHANCE' : 'FATE'}</span>
              <b>${chance ? '?' : '命'}</b>
              <small>${chance ? '机会' : '命运'}</small>
            </div>
          </div>
        </div>
        <div class="card-overlay-foot">${foot}</div>
      </div>`;
  }

  function debtModal() {
    const s = ui.state;
    const g = s.game;
    const debt = g.pending;
    const p = me();
    const creditor = debt.creditorId ? playerById(debt.creditorId) : null;
    const cash = p.cash;
    const shortfall = Math.max(0, debt.amount - cash);
    const progress = Math.min(100, Math.round((cash / Math.max(1, debt.amount)) * 100));
    const owned = ownedProps(ui.meId);
    const borrowNeed = Math.min(
      p.borrowable,
      Math.max(BANK_MIN_LOAN, Math.ceil(shortfall / BANK_STEP) * BANK_STEP)
    );
    const canBorrow = p.borrowable >= BANK_MIN_LOAN && borrowNeed >= BANK_MIN_LOAN;
    const previewAfter = paymentAfterState(p, debt.amount);
    const rows = owned.map((tile) => {
      const prop = g.properties[tile.i];
      if (prop.level > 0) {
        const canSell = true;
        const refund = Math.floor(D.getBuildCost(tile) / 2);
        return `
          <div class="asset-sell-row">
            <span class="asset-dot" style="--group-color:${esc(groupFor(tile)?.color || '#8a5a3b')}"></span>
            <div class="asset-sell-info"><div class="asset-sell-name">${esc(tile.name)}</div><div class="asset-sell-meta">${esc(LEVEL_NAMES[prop.level])} · 出售一级 +${money(refund)}</div></div>
            <button class="btn btn-ghost btn-sm" type="button" data-act="sellHouse" data-index="${tile.i}" ${canSell ? '' : 'disabled'}>卖 1 级</button>
          </div>`;
      }
      if (prop.mortgaged) {
        return `
          <div class="asset-sell-row">
            <span class="asset-dot" style="--group-color:${esc(groupFor(tile)?.color || '#8a5a3b')}"></span>
            <div class="asset-sell-info"><div class="asset-sell-name">${esc(tile.name)}</div><div class="asset-sell-meta">已抵押 · 不可再次抵押</div></div>
            <button class="btn btn-ghost btn-sm" type="button" disabled>已抵押</button>
          </div>`;
      }
      let canMortgage = prop.level === 0;
      const inTrade = (g.trades || []).some((trade) =>
        [...(trade.giveProps || []), ...(trade.wantProps || [])].includes(tile.i)
      );
      if (inTrade) canMortgage = false;
      return `
        <div class="asset-sell-row">
          <span class="asset-dot" style="--group-color:${esc(groupFor(tile)?.color || '#8a5a3b')}"></span>
          <div class="asset-sell-info"><div class="asset-sell-name">${esc(tile.name)}</div><div class="asset-sell-meta">抵押 +${money(D.getMortgageValue(tile))}</div></div>
          <button class="btn btn-ghost btn-sm" type="button" data-act="mortgage" data-index="${tile.i}" ${canMortgage ? '' : 'disabled'}>抵押</button>
        </div>`;
    }).join('');

    return modalShell({
      eyebrow: 'DEBT · SETTLEMENT',
      title: '需要筹措资金',
      sub: `应支付 ${esc(creditor ? creditor.name : '银行')} · ${esc(debt.reason)}`,
      dismissible: false,
      body: `
        <div class="decision-hero">
          <span class="decision-icon">¥</span>
          <div>
            <p class="decision-title">还差 ${money(shortfall)}</p>
            <p class="decision-text">现金不足以支付欠款。请抵押地产或出售建筑筹钱；如果无论如何都无法偿还，只能宣布破产。</p>
          </div>
        </div>
        <div class="money-row">
          <div><div class="label">应付总额</div><div class="value danger">${money(debt.amount)}</div></div>
          <div style="text-align:right"><div class="label">当前现金</div><div class="value">${money(cash)}</div></div>
        </div>
        <div class="pay-progress"><i style="width:${progress}%"></i></div>
        ${settlementPreviewHTML(p, previewAfter, '本次付款后')}
        ${paymentBankControlsHTML(p, debt)}
        <div class="asset-sell-list">${rows || '<div class="empty-note" style="padding:14px">名下没有可变卖的资产。</div>'}</div>
        ${ui.bankruptConfirm ? `
          <div class="money-row" style="margin-top:12px;background:rgba(201,83,71,.1);border:1px solid rgba(201,83,71,.24)">
            <div><div class="label">确认破产</div><div class="value danger">所有资产将${creditor ? `移交给 ${esc(creditor.name)}` : '被银行收回'}，你将退出本局。</div></div>
          </div>` : ''}
      `,
      foot: `
        ${cash >= debt.amount ? '<button class="btn btn-primary" type="button" data-act="payDebt">支付并继续</button>' : '<button class="btn btn-primary" type="button" disabled>现金仍不足</button>'}
        <button class="btn btn-danger" type="button" data-act="bankrupt">${ui.bankruptConfirm ? '确认破产' : '宣布破产'}</button>
        ${ui.bankruptConfirm ? '<button class="btn btn-ghost" type="button" data-act="cancelBankrupt">返回</button>' : ''}
      `
    });
  }

  function auctionModal() {
    const s = ui.state;
    const g = s.game;
    const a = g.auction;
    if (!a) return '';
    const tile = BOARD[a.tileIndex];
    const prop = g.properties[a.tileIndex];
    const owner = prop.ownerId ? playerById(prop.ownerId) : null;
    const bidder = playerById(a.turnId);
    const min = a.highestBid ? a.highestBid + AUCTION_STEP : (a.reserve || AUCTION_MIN);
    const myBidTurn = a.turnId === ui.meId;
    const mine = me();
    const passed = (id) => a.passedIds.includes(id);
    const rows = a.eligibleIds.map((id) => {
      const p = playerById(id);
      if (!p) return '';
      const isPassed = passed(id);
      const isCurrent = id === a.turnId;
      const bid = a.highestBidderId === id ? money(a.highestBid) : '';
      return `
        <div class="bidder-row ${isCurrent ? 'current' : ''} ${isPassed ? 'passed' : ''}">
          <span class="avatar" style="--player-color:${esc(p.color)}">${esc(p.emoji)}</span>
          <span class="name">${esc(p.name)}${id === ui.meId ? '（你）' : ''}</span>
          <span class="status">${isPassed ? '已放弃' : isCurrent ? '出价中' : '等待'}</span>
          <span class="bid">${bid}</span>
        </div>`;
    }).join('');
    const history = a.bids.slice(-8).map((bid) => {
      const p = playerById(bid.playerId);
      return `<span class="bid-history">${esc(p ? p.name : '?')} ${money(bid.amount)}</span>`;
    }).join('');
    return modalShell({
      eyebrow: 'AUCTION · LIVE',
      title: `竞拍「${esc(tile.name)}」`,
      sub: `银行清算拍卖 · 底价 ${money(a.reserve || AUCTION_MIN)} · 每次加价至少 ${money(AUCTION_STEP)}`,
      dismissible: false,
      body: `
        ${deedBanner(tile, prop, owner, true)}
        <div class="auction-head" style="margin-top:14px">
          <div><div class="auction-price">${money(a.highestBid || 0)}<small> 当前最高</small></div></div>
          <div class="auction-min">${a.highestBidderId ? `领先：${esc(playerById(a.highestBidderId)?.name || '')}` : '尚无出价'}<br>最低下一口 ${money(min)}</div>
        </div>
        <div class="bidder-list">${rows}</div>
        <div class="auction-roster">
          <span class="auction-roster-label">查看资产</span>
          ${a.eligibleIds.map((id) => {
            const p = playerById(id);
            if (!p) return '';
            return `<button class="auction-roster-player ${id === a.turnId ? 'current' : ''} ${id === ui.meId ? 'me' : ''} ${passed(id) ? 'passed' : ''}" type="button" data-act="auctionPlayer" data-id="${esc(id)}" title="查看资产概览">
              <span class="avatar" style="--player-color:${esc(p.color)}">${esc(p.emoji)}</span>
              <small>${esc(p.name)}</small>
            </button>`;
          }).join('')}
        </div>
        ${history ? `<div class="auction-log">${history}</div>` : ''}
        <div class="auction-bank-actions">
          <button class="btn btn-ghost btn-sm" type="button" data-act="openBank" data-mode="withdraw" ${mine.deposit > 0 ? '' : 'disabled'}>取存款</button>
          <button class="btn btn-ghost btn-sm" type="button" data-act="openBank" data-mode="borrow" ${mine.borrowable > 0 ? '' : 'disabled'}>贷款</button>
        </div>
        ${myBidTurn ? `
          <div class="bid-controls">
            <input id="bidAmount" type="number" min="${min}" step="${AUCTION_STEP}" value="${min}" ${mine.cash < min ? 'disabled' : ''}>
            <button class="btn btn-primary btn-sm" type="button" data-act="bid" ${mine.cash < min ? 'disabled' : ''}>出价</button>
            <button class="btn btn-ghost btn-sm bid-quick" type="button" data-act="bidQuick" data-add="100" ${mine.cash < min + 100 ? 'disabled' : ''} title="在当前输入金额上加 100 并出价">加 100</button>
            <button class="btn btn-ghost btn-sm bid-quick" type="button" data-act="bidQuick" data-add="500" ${mine.cash < min + 500 ? 'disabled' : ''} title="在当前输入金额上加 500 并出价">加 500</button>
            <button class="btn btn-ghost btn-sm" type="button" data-act="passBid" ${a.highestBidderId === ui.meId ? 'disabled' : ''}>放弃</button>
          </div>
          <p class="auction-wait">${mine.cash < min ? `现金不足 ${money(min)}；可以先取存款或申请贷款。` : `你当前现金 ${money(mine.cash)}；出价不可超过现金。`}</p>
        ` : `
          <p class="auction-wait">正在等待 <b>${esc(bidder ? bidder.name : '玩家')}</b> 出价或放弃。${bidder && !bidder.online ? ' 对方当前离线。' : ''}</p>
        `}
      `,
      foot: `<p class="modal-note" style="margin-right:auto">拍卖所得归银行。出价最高者获得地契，其他人不承担费用。</p><button class="btn btn-ghost" type="button" data-act="auctionPeek">查看地块位置</button>`
    });
  }

  function auctionPeekBar() {
    const g = ui.state && ui.state.game;
    if (!g || !g.auction) return '';
    const tile = BOARD[g.auction.tileIndex];
    return `<div class="auction-peek-bar" role="status">
      <span class="auction-peek-label"><i>🔨</i><span>拍卖地块</span> <b>${esc(tile ? tile.name : '')}</b></span>
      <button class="btn btn-primary btn-sm" type="button" data-act="showAuction">返回拍卖</button>
    </div>`;
  }

  function gameoverModal() {
    const s = ui.state;
    const g = s.game;
    const winner = playerById(g.winnerId);
    const bankWon = Boolean(g.bankWon);
    const ranking = (g.ranking || []).map((id) => playerById(id)).filter(Boolean);
    const isHost = s.hostId === ui.meId;
    const reasonText = bankWon
      ? '终局结算后资不抵债，银行接管本局。'
      : g.endReason === 'rounds'
        ? `已完成 ${g.settings.roundLimit} 轮，总资产最高者获胜。`
        : g.endReason === 'sole'
          ? '其他玩家全部破产，最后存活者接管整座城市。'
          : '牌局结束。';
    const confetti = Array.from({ length: 24 }).map((_, i) => {
      const colors = ['#d2b06a', '#c95347', '#3d8a60', '#356aa8', '#f0d69a'];
      return `<i style="left:${(i * 37) % 100}%;--c:${colors[i % colors.length]};--dur:${2.2 + (i % 5) * .4}s;--delay:${(i % 8) * .16}s"></i>`;
    }).join('');
    return modalShell({
      eyebrow: 'GAME OVER · FINAL STANDINGS',
      title: '终局',
      sub: reasonText,
      dismissible: true,
      body: `
        <div class="winner-hero ${bankWon ? 'bank-winner' : ''}">
          <div class="confetti">${confetti}</div>
          <div class="winner-crown">${bankWon ? '🏦' : '♛'}</div>
          <p class="winner-kicker">${bankWon ? 'BANK WINS' : 'WINNER'}</p>
          <h3 class="winner-name">${bankWon ? '银行' : esc(winner ? winner.name : '无人胜出')}</h3>
          <p class="winner-sub">${bankWon ? '笑到最后的不是玩家，是银行。' : `总资产 ${money(winner ? winner.netWorth : 0)} · 现金 ${money(winner ? winner.cash : 0)} ${winner && winner.getOutCards ? `· 出狱卡 ×${winner.getOutCards}` : ''}`}</p>
        </div>
        <div class="podium">
          ${ranking.map((p, index) => `
            <div class="podium-row ${index === 0 && !bankWon ? 'first' : ''}">
              <span class="podium-rank">${index + 1}</span>
              <span class="podium-avatar" style="--player-color:${esc(p.color)}">${esc(p.emoji)}</span>
              <div><span class="podium-name">${esc(p.name)}</span><span class="podium-tag">${p.bankrupt ? '破产淘汰' : p.id === ui.meId ? '你' : '存活'}</span></div>
              <div class="podium-value"><b>${money(p.netWorth)}</b><span>现金 ${money(p.cash)}${p.deposit ? ` · 存 ${money(p.deposit)}` : ''}${p.loan ? ` · 贷 ${money(p.loan)}` : ''}</span></div>
            </div>`).join('')}
        </div>
        <div class="final-stats">
          <div class="final-stats-head"><b>本局数据</b><span>按结算排名</span></div>
          <div class="final-stats-scroll">
            <table>
              <thead><tr><th>玩家</th><th>最高租金</th><th>总收租</th><th>建造</th><th>拍卖</th><th>贷款/救济</th><th>利息</th><th>最高负债</th></tr></thead>
              <tbody>${ranking.map((p) => `<tr>
                <td>${esc(p.name)}</td>
                <td>${money(p.stats?.maxRentEarned || 0)}</td>
                <td>${money(p.stats?.rentEarned || 0)}</td>
                <td>${p.stats?.built || 0}</td>
                <td>${p.stats?.auctionsWon || 0}</td>
                <td>${money(p.stats?.loansTaken || 0)} / ${money(p.stats?.reliefTaken || 0)}</td>
                <td>${money(p.stats?.loanInterest || 0)}</td>
                <td>${money(p.stats?.peakDebt || 0)}</td>
              </tr>`).join('')}</tbody>
            </table>
          </div>
        </div>`,
      foot: isHost
        ? '<button class="btn btn-ghost" type="button" data-act="closeModal">查看棋盘</button><button class="btn btn-ghost btn-leave-result" type="button" data-act="leave">离开房间</button><button class="btn btn-primary" type="button" data-act="again">再来一局</button>'
        : '<button class="btn btn-ghost" type="button" data-act="closeModal">查看棋盘</button><button class="btn btn-ghost btn-leave-result" type="button" data-act="leave">离开房间</button>'
    });
  }

  function tileModal(index) {
    const s = ui.state;
    const g = s.game;
    const tile = BOARD[index];
    if (!tile) return '';
    const prop = g.properties[index];
    const owner = prop && prop.ownerId ? playerById(prop.ownerId) : null;
    const meta = groupFor(tile);
    const ownerColor = owner ? owner.color : 'transparent';
    const isMine = owner && owner.id === ui.meId;
    const canManage = isMine && !isPassiveSelf() && g.turn.playerId === ui.meId && ['awaitRoll', 'awaitEnd', 'debt'].includes(g.phase);
    const tradeCandidates = s.players.filter((p) => !p.bankrupt && p.id !== ui.meId);
    const tileInTrade = (g.trades || []).some((trade) => [...(trade.giveProps || []), ...(trade.wantProps || [])].includes(tile.i));
    const landingBuild = g.settings.buildRule === 'landing';
    const manualBuildOpen = !landingBuild || (
      g.phase === 'awaitEnd' &&
      g.turn.hasRolled &&
      !g.turn.landingUpgradeOffered &&
      !g.turn.manualBuildUsed
    );
    const canActHere = ['awaitRoll', 'awaitEnd'].includes(g.phase) && !g.pending && !g.auction;
    const canBuildHere = manualBuildOpen && !g.pending && !g.auction;
    let actions = '';
    let rentSection = '';

    if (['property', 'station', 'utility'].includes(tile.type)) {
      rentSection = `
        <div class="rent-table">${rentRows(tile, prop, owner)}</div>
        <div class="owner-line">
          <span>业主</span>
          ${owner
            ? `<span class="owner-chip"><i style="--owner-color:${esc(ownerColor)}">${esc(owner.emoji)}</i>${esc(owner.name)}</span>`
            : '<span class="owner-chip" style="padding-left:8px">银行 · 无主</span>'}
          ${prop.mortgaged ? '<span class="mini-tag red">已抵押</span>' : ''}
        </div>
        ${tile.type === 'utility' && owner ? `
          <div class="utility-income">
            <span>每轮经营收益</span>
            <b>${money(ownedProps(owner.id).filter((t) => t.type === 'utility' && !g.properties[t.i].mortgaged).length * UTILITY_INCOME)}</b>
            <small>每处未抵押公用事业每轮 +${money(UTILITY_INCOME)}</small>
          </div>` : ''}`;

      if (canManage) {
        if (tile.type === 'property') {
          const groupTiles = BOARD.filter((t) => t.group === tile.group);
          const ownedGroup = groupTiles.filter((t) => g.properties[t.i].ownerId === ui.meId);
          const levels = groupTiles.map((t) => g.properties[t.i].level);
          const ownedLevels = ownedGroup.map((t) => g.properties[t.i].level);
          const minOwned = ownedLevels.length ? Math.min(...ownedLevels) : 0;
          const cost = D.getBuildCost(tile);
          const evenOk = landingBuild || ownedGroup.length <= 1 || prop.level <= minOwned;
          const canBuild = canBuildHere && !prop.mortgaged && prop.level < 4 && evenOk && me().cash >= cost;
          const canSell = prop.level > 0;
          const buildLabel = prop.level >= 4 ? '已达最高等级' : `加盖${LEVEL_NAMES[prop.level + 1]} ${money(cost)}`;
          actions += `<button class="btn btn-primary btn-sm" type="button" data-act="build" data-index="${tile.i}" ${canBuild ? '' : 'disabled'}>${buildLabel}</button>`;
          if (prop.level > 0) {
            const refund = Math.floor(D.getBuildCost(tile) / 2);
            actions += `<button class="btn btn-ghost btn-sm" type="button" data-act="sellHouse" data-index="${tile.i}" ${canSell ? '' : 'disabled'}>拆除一级建筑 +${money(refund)}</button>`;
          }
          if (!prop.mortgaged) {
            const inTrade = (g.trades || []).some((trade) => [...(trade.giveProps || []), ...(trade.wantProps || [])].includes(tile.i));
            const canMortgageHere = ['awaitRoll', 'awaitEnd', 'debt'].includes(g.phase) && !g.auction && !inTrade;
            const canMortgageThis = prop.level === 0 && canMortgageHere;
            actions += `<button class="btn btn-ghost btn-sm" type="button" data-act="mortgage" data-index="${tile.i}" ${canMortgageThis ? '' : 'disabled'}>抵押 +${money(D.getMortgageValue(tile))}</button>`;
            if (prop.level > 0) actions += '<p class="modal-note" style="width:100%;margin-top:3px">这块地还有建筑，请先拆除建筑再抵押。</p>';
            else if (inTrade) actions += '<p class="modal-note" style="width:100%;margin-top:3px">这块地正在交易邀请中，暂时不能抵押。</p>';
            else if (!canMortgageHere) actions += '<p class="modal-note" style="width:100%;margin-top:3px">当前阶段不能抵押；只能在正常行动或债务处理时操作。</p>';
          }
          if (!canBuild && prop.level < 4) {
            const reason = prop.mortgaged
              ? '抵押中的地产不能加盖。'
              : !evenOk
                ? '同组已拥有地产需要均衡加盖，请先升级等级较低的地产。'
                : me().cash < cost
                  ? `现金不足，加盖需要 ${money(cost)}。`
                  : landingBuild && g.turn.landingUpgradeOffered
                    ? '本回合已经触发落地升级，不能在其他地产手动升级。'
                    : landingBuild && g.turn.manualBuildUsed
                      ? '本回合已经手动升级过一次。'
                      : landingBuild && (!g.turn.hasRolled || g.phase !== 'awaitEnd')
                        ? '落地建造规则下，完成本回合移动后才能手动升级。'
                        : '当前阶段无法加盖。';
            actions += `<p class="modal-note" style="width:100%;margin-top:3px">${esc(reason)}</p>`;
          }
        } else if (!prop.mortgaged) {
          const canMortgageHere = ['awaitRoll', 'awaitEnd', 'debt'].includes(g.phase) && !g.auction;
          actions += `<button class="btn btn-ghost btn-sm" type="button" data-act="mortgage" data-index="${tile.i}" ${canMortgageHere ? '' : 'disabled'}>抵押 +${money(D.getMortgageValue(tile))}</button>`;
          if (!canMortgageHere) actions += '<p class="modal-note" style="width:100%;margin-top:3px">当前阶段不能抵押；只能在正常行动或债务处理时操作。</p>';
        }
        if (prop.mortgaged) {
          const redeem = D.getRedeemCost(tile);
          actions += `<button class="btn btn-primary btn-sm" type="button" data-act="redeem" data-index="${tile.i}" ${canActHere && me().cash >= redeem ? '' : 'disabled'}>赎回 ${money(redeem)}</button>`;
        }
        if (!actions) actions = '<p class="modal-note">当前没有可执行的操作。</p>';
        else actions = `<div class="property-actions">${actions}</div>`;
      } else if (isMine) {
        const pendingButtons = [];
        if (tile.type === 'property' && prop.level > 0) {
          pendingButtons.push('<button class="btn btn-ghost btn-sm" type="button" disabled>拆除一级建筑</button>');
        }
        if (!prop.mortgaged) {
          pendingButtons.push(`<button class="btn btn-ghost btn-sm" type="button" disabled>抵押 +${money(D.getMortgageValue(tile))}</button>`);
        }
        actions = `${pendingButtons.length ? `<div class="property-actions">${pendingButtons.join('')}</div>` : ''}<p class="modal-note">只有在你的回合（或处理债务时）才能管理这处地产。</p>`;
      }
    } else {
      rentSection = `<p class="modal-note" style="margin-top:12px">${esc(tile.desc || '这是一格特殊区域，落在上面会触发对应效果。')}</p>`;
    }

    let tradeAction = '';
    if (
      ['property', 'station', 'utility'].includes(tile.type) &&
      owner && !owner.bankrupt &&
      tradeCandidates.length &&
      !isPassiveSelf() &&
      g.phase !== 'ended'
    ) {
      const label = isMine ? '以这块地发起交易' : '发起交易';
      tradeAction = `<div class="property-actions property-trade-actions">
        <button class="btn btn-primary btn-sm" type="button" data-act="tradeFromTile" data-index="${tile.i}" data-owner="${esc(owner.id)}" ${tileInTrade ? 'disabled' : ''}>${label}</button>
        ${tileInTrade ? '<p class="modal-note" style="width:100%;margin-top:3px">这块地正在交易邀请中，暂时不能再发起交易。</p>' : ''}
      </div>`;
    }

    const title = ['property', 'station', 'utility'].includes(tile.type) ? '地契' : '格子详情';
    return modalShell({
      eyebrow: meta ? `${meta.name} · DEED` : 'BOARD SPACE',
      title,
      sub: `${esc(tile.name)} · 第 ${tile.i} 格`,
      dismissible: true,
      body: `
        ${deedBanner(tile, prop, owner, false)}
        ${rentSection}
        ${actions}
        ${tradeAction}
      `,
      foot: '<button class="btn btn-ghost" type="button" data-act="closeModal">关闭</button>'
    });
  }

  function bankMaxFor(mode) {
    const s = ui.state;
    const g = s.game;
    const p = me();
    const bank = g.bank || { liquidity: 0 };
    if (mode === 'deposit') return p.cash;
    if (mode === 'withdraw') return Math.min(p.deposit, bank.liquidity);
    if (mode === 'borrow') return p.borrowable;
    if (mode === 'relief') return p.reliefEligible ? Math.min(bank.reliefMax || 30000, bank.reserve) : 0;
    if (mode === 'repay') return Math.min(p.cash, p.loan + (p.relief || 0) + (p.arrears || 0));
    return 0;
  }

  function bankModal() {
    const s = ui.state;
    const g = s.game;
    const p = me();
    const bank = g.bank || { liquidity: 0, depositRate: 0.02, loanRate: 0.05, deposits: 0, loans: 0, utilization: 0 };
    const mode = ui.bankMode || 'deposit';
    const modeMeta = {
      deposit: { title: '存入现金', hint: `存款每轮按当前 ${pct(bank.depositRate)} 利率生息，资金进入银行可贷资金池。`, action: 'bankDeposit', min: 100, step: BANK_STEP },
      withdraw: { title: '取回存款', hint: '取款会减少银行可贷资金；若资金已被贷出，可能暂时无法取出。', action: 'bankWithdraw', min: 1, step: 1 },
      borrow: { title: '申请贷款', hint: '贷款按余额阶梯计息：2 万以内 2%，2–5 万 3%，5 万以上 4.5%。利息在回合结束时从现金/存款扣；不足记欠息，按 5% 单利计罚。', action: 'bankBorrow', min: BANK_MIN_LOAN, step: BANK_STEP },
      relief: { title: '申请救济贷', hint: '仅限当前净资产最低、无欠息且未使用过救济贷的玩家；2% / 轮，最高 ¥30,000，每局一次。', action: 'bankRelief', min: 1000, step: 1000 },
      repay: { title: '偿还贷款', hint: '还款优先冲抵欠息，再冲抵本金；本金可以继续欠着，不会被强制平账。欠息按 5% 计罚。', action: 'bankRepay', min: 1, step: 1 }
    }[mode] || {};
    const max = Math.max(0, Math.floor(bankMaxFor(mode)));
    const access = bankAccessForMe(g);
    const auctionBank = g.phase === 'auction' && ['withdraw', 'borrow'].includes(mode);
    const bankNormal = access.all;
    const disabled = max < modeMeta.min || (!bankNormal && !auctionBank);
    const arrearsQuick = (p.arrears || 0) > 0
      ? `<div class="bank-arrears-quick">
          <button class="btn btn-ghost btn-sm" type="button" data-act="bankPayArrears" ${bankNormal && p.cash + (p.deposit || 0) >= p.arrears ? '' : 'disabled'}>一键还清欠息 <b>${money(p.arrears)}</b></button>
          ${!bankNormal ? '<span>当前无法办理还款。</span>' : p.cash + (p.deposit || 0) < p.arrears ? '<span>现金与存款不足，请先变卖资产。</span>' : ''}
        </div>`
      : '';
    return modalShell({
      eyebrow: 'CITY BANK',
      title: '城市银行',
      sub: `资金池 ${money(bank.liquidity)} · 存款池 ${money(bank.deposits || 0)} · 阶梯贷款利率`,
      dismissible: true,
      wide: true,
      body: `
        <div class="bank-live-rates">
          <div><span>存款利率</span><b>${pct(bank.depositRate)}</b><small>每轮</small></div>
          <div><span>贷款利率</span><b>${bank.loanLabel || '2–4.5%'}</b><small>阶梯 · 欠息 ${pct(bank.overdueRate || 0.05)}</small></div>
          <p>${esc(bank.note || '利率随银行存款动态浮动。')}</p>
        </div>
        <div class="bank-modal-grid">
          <div class="bank-stat"><span>现金</span><b>${money(p.cash)}</b></div>
          <div class="bank-stat"><span>存款</span><b class="green">${money(p.deposit)}</b></div>
          <div class="bank-stat"><span>贷款本金</span><b class="${p.loan ? 'red' : ''}">${money(p.loan)}</b></div>
          <div class="bank-stat"><span>救济贷（2%）</span><b class="${p.relief ? 'red' : ''}">${money(p.relief || 0)}</b></div>
          <div class="bank-stat"><span>欠息（5% 计罚）</span><b class="${p.arrears ? 'red' : ''}">${money(p.arrears || 0)}</b></div>
          <div class="bank-stat"><span>可借额度</span><b>${money(p.borrowable)}</b></div>
        </div>
        ${arrearsQuick}
        <div class="bank-mode-pills">
          ${(g.phase === 'auction' ? ['withdraw', 'borrow'] : (p.reliefEligible ? ['deposit', 'withdraw', 'borrow', 'relief', 'repay'] : ['deposit', 'withdraw', 'borrow', 'repay'])).map((key) => `<button type="button" class="target-pill ${mode === key ? 'active' : ''}" data-act="bankMode" data-mode="${key}">${key === 'deposit' ? '存款' : key === 'withdraw' ? '取款' : key === 'borrow' ? '贷款' : key === 'relief' ? '救济贷' : '还款'}</button>`).join('')}
        </div>
        <div class="bank-form">
          <div class="field">
            <span>${modeMeta.title} · 可用上限 ${money(max)}</span>
            <input id="bankAmount" type="number" min="${modeMeta.min}" step="${modeMeta.step}" max="${max}" placeholder="输入金额" ${disabled ? 'disabled' : ''}>
          </div>
          <div class="bank-quick">
            <button type="button" class="btn btn-ghost btn-sm" data-act="bankQuick" data-frac="0.25">25%</button>
            <button type="button" class="btn btn-ghost btn-sm" data-act="bankQuick" data-frac="0.5">50%</button>
            <button type="button" class="btn btn-ghost btn-sm" data-act="bankQuick" data-frac="1">全部</button>
          </div>
        </div>
        <p class="modal-note">${modeMeta.hint}</p>
        ${mode === 'borrow' ? `<div class="bank-warning">信用额度为净资产的 75%（不足 ¥60,000 按 ¥60,000 计），同时受银行准备金 40% 与最高 ${money(bank.maxLoan || 100000)} 限制。阶梯利率 2% / 3% / 4.5%，利息在回合结束时从现金/存款扣，不足记欠息并按 5% 单利计罚。有贷款或欠息时仍可交易，但不能通过交易净转出资产。</div>` : ''}
        ${mode === 'deposit' ? '<div class="bank-warning">存款利息每轮结算一次；存款会计入总资产，但不会立即产生现金。</div>' : ''}
      `,
      foot: `
        <button class="btn btn-ghost" type="button" data-act="closeModal">取消</button>
        <button class="btn btn-primary" type="button" data-act="bankSubmit" ${disabled ? 'disabled' : ''}>${modeMeta.title}</button>`
    });
  }

  function tradeReviewValue(indices, cash) {
    const g = ui.state.game;
    return indices.reduce((sum, index) => {
      const tile = BOARD[index];
      const prop = g.properties[index];
      if (!tile || !prop) return sum;
      return sum + (prop.mortgaged ? D.getMortgageValue(tile) : tile.price + (prop.level || 0) * D.getBuildCost(tile));
    }, Math.max(0, Number(cash) || 0));
  }

  function updateTradeReview() {
    const box = $('#tradeReview');
    if (!box || !ui.state || !ui.state.game) return;
    const g = ui.state.game;
    const meP = me();
    const targetP = playerById(ui.tradeTargetId);
    if (!meP || !targetP) return;
    const selected = (name) => $$(`input[name="${name}"]:checked`, box.closest('.modal-card')).map((el) => Number(el.value));
    const giveProps = selected('giveProps');
    const wantProps = selected('wantProps');
    const giveCash = Number(($('#tradeGiveCash') || {}).value || 0);
    const wantCash = Number(($('#tradeWantCash') || {}).value || 0);
    const mineOut = tradeReviewValue(giveProps, giveCash);
    const mineIn = tradeReviewValue(wantProps, wantCash);
    const theirOut = mineIn;
    const theirIn = mineOut;
    const mineDebt = playerBankDebt(meP);
    const theirDebt = playerBankDebt(targetP);
    const mineBlocked = (mineDebt > 0 && mineOut > mineIn) || (mineOut > 0 && mineIn < mineOut * 0.6);
    const theirBlocked = (theirDebt > 0 && theirOut > theirIn) || (theirOut > 0 && theirIn < theirOut * 0.6);
    const reason = (blocked, debt, out, income) => {
      if (debt > 0 && out > income) return '银行审查：拒绝 · 有债务时不能净转出';
      if (out > 0 && income < out * 0.6) return '银行审查：拒绝 · 低于 60% 对价';
      return '银行审查：通过';
    };
    const row = (name, debt, out, income, blocked) => `
      <div class="trade-review-row ${blocked ? 'blocked' : ''}">
        <span>${esc(name)}</span>
        <span>给出 ${money(out)} · 收到 ${money(income)}</span>
        <b class="${income >= out ? 'up' : 'down'}">${income >= out ? '+' : ''}${money(income - out)}</b>
        <em>${reason(blocked, debt, out, income)}</em>
      </div>`;
    box.innerHTML = `<div class="trade-review-head">交易后资产变化 / 银行审查</div>
      ${row('你', mineDebt, mineOut, mineIn, mineBlocked)}
      ${row(targetP.name, theirDebt, theirOut, theirIn, theirBlocked)}`;
    const send = $('[data-act="tradeSend"]', box.closest('.modal-card'));
    if (send) send.disabled = mineBlocked || theirBlocked || (!giveProps.length && !wantProps.length && !giveCash && !wantCash);
  }

  function tradeCreateModal() {
    const s = ui.state;
    const g = s.game;
    const otherPlayers = s.players.filter((p) => !p.bankrupt && p.id !== ui.meId);
    if (!otherPlayers.length) {
      return modalShell({
        eyebrow: 'TRADE',
        title: '暂无可交易对象',
        dismissible: true,
        body: '<p class="modal-note">其他玩家都已经破产。</p>',
        foot: '<button class="btn btn-ghost" type="button" data-act="closeModal">关闭</button>'
      });
    }
    if (!ui.tradeTargetId || !otherPlayers.some((p) => p.id === ui.tradeTargetId)) {
      ui.tradeTargetId = otherPlayers[0].id;
    }
    const target = playerById(ui.tradeTargetId);
    const myProps = ownedProps(ui.meId);
    const theirProps = ownedProps(ui.tradeTargetId);
    const activeTradeProps = new Set();
    (g.trades || []).forEach((trade) => {
      (trade.giveProps || []).concat(trade.wantProps || []).forEach((index) => activeTradeProps.add(index));
    });
    const prefill = ui.tradePrefill || {};
    const prefillGive = new Set(prefill.giveProps || []);
    const prefillWant = new Set(prefill.wantProps || []);
    const countering = Boolean(prefill.counterId);
    const prefillGiveCash = Math.max(0, Number(prefill.giveCash) || 0);
    const prefillWantCash = Math.max(0, Number(prefill.wantCash) || 0);
    const propPicker = (props, name, checked) => {
      if (!props.length) return '<p class="modal-note" style="padding:4px 2px">没有可用于交易的地产。</p>';
      return `<div class="prop-picker">${props.map((tile) => {
        const prop = g.properties[tile.i];
        const locked = activeTradeProps.has(tile.i);
        return `<label class="prop-check ${locked ? 'locked' : ''}">
          <input type="checkbox" name="${name}" value="${tile.i}" ${locked ? 'disabled' : ''} ${checked.has(tile.i) ? 'checked' : ''}>
          <span class="swatch" style="--group-color:${esc(groupFor(tile)?.color || '#8a5a3b')}"></span>
          <span>${esc(tile.name)}</span>
          <span class="meta">${locked ? '交易中' : prop.level > 0 ? `${prop.level} 级建筑` : money(tile.price)}</span>
        </label>`;
      }).join('')}</div>`;
    };
    const meP = me();
    const targetP = playerById(ui.tradeTargetId);
    return modalShell({
      eyebrow: 'NEGOTIATION · TRADE',
      title: countering ? '交易还价' : '发起交易',
      sub: countering ? '还价会替换原交易邀请；对方接受后立即交割。' : '现金 + 地产自由组合，对方接受后立即交割；可同时保留多笔待处理邀请。',
      dismissible: true,
      wide: true,
      body: `
        <div class="trade-bank-row">
          <span>你的银行债务 <b>${money(playerBankDebt(meP))}</b></span>
          <span>${esc(targetP.name)} 的银行债务 <b>${money(playerBankDebt(targetP))}</b></span>
        </div>
        <div class="trade-form">
          <div class="trade-col">
            <div class="trade-col-title"><span class="dot" style="--player-color:${esc(meP.color)}"></span>${esc(meP.name)} 提供</div>
            ${propPicker(myProps, 'giveProps', prefillGive)}
            <div class="field"><span>现金 ${money(meP.cash)} 可用</span><input id="tradeGiveCash" type="number" min="0" step="100" value="${prefillGiveCash}" placeholder="0"></div>
            <div class="trade-total">你提供的地产与现金将交给对方。</div>
          </div>
          <div class="trade-vs">⇄</div>
          <div class="trade-col">
            <div class="trade-col-title"><span class="dot" style="--player-color:${esc(targetP.color)}"></span>${esc(targetP.name)} 提供</div>
            ${propPicker(theirProps, 'wantProps', prefillWant)}
            <div class="field"><span>现金 ${money(targetP.cash)} 可用</span><input id="tradeWantCash" type="number" min="0" step="100" value="${prefillWantCash}" placeholder="0"></div>
            <div class="trade-total">对方提供的地产与现金将交给你。</div>
          </div>
        </div>
        <div style="margin-top:14px">
          <div class="trade-col-title">${countering ? '还价对象' : '交易对象'}</div>
          ${countering
            ? `<div class="trade-target trade-target-fixed"><span class="target-pill active">${esc(targetP.emoji)} ${esc(targetP.name)}</span><span class="trade-counter-note">还价提交后会替换原邀请，不能在这里更换对象。</span></div>`
            : `<div class="trade-target">
              ${otherPlayers.map((p) => `<button type="button" class="target-pill ${p.id === ui.tradeTargetId ? 'active' : ''}" data-act="tradeTarget" data-id="${esc(p.id)}">${esc(p.emoji)} ${esc(p.name)}${p.online ? '' : ' · 离线'}</button>`).join('')}
            </div>`}
          <div class="field" style="margin-top:10px"><span>附言（可选，最多 80 字）</span>
            <textarea id="tradeMessage" maxlength="80" placeholder="例如：这条街对你没用，换点现金如何？">${esc(prefill.message || '')}</textarea>
          </div>
        </div>
        <div id="tradeReview" class="trade-review"></div>
        <p class="trade-note">带建筑的地产可以连同建筑一起交易；抵押中的地产会连同抵押状态一起交割。正在其他交易中的地产暂时不能重复选择。银行监管：收到资产不得低于给出资产的 <b>60%</b>；有贷款或欠息的一方不能净转出资产，必须等价或净转入。</p>
      `,
      foot: `
        <button class="btn btn-ghost" type="button" data-act="closeModal">取消</button>
        <button class="btn btn-primary" type="button" data-act="tradeSend">${countering ? '发出还价' : '发出邀请'}</button>`
    });
  }

  function dueBreakdownModal() {
    const s = ui.state;
    const g = s.game;
    const players = s.players.slice().sort((a, b) => a.seat - b.seat);
    const total = players.reduce((sum, p) => sum + (p.endTurnDue || 0), 0);
    const rows = players.map((p) => {
      const due = p.endTurnDue || 0;
      const cash = p.cash + (p.deposit || 0);
      const state = p.bankrupt ? '已出局' : due <= 0 ? '无待付' : cash >= due ? '可支付' : p.cash >= due ? '需取存款' : '不足';
      return `
        <div class="due-row ${p.id === ui.meId ? 'me' : ''}">
          <span class="due-row-player"><i style="--player-color:${esc(p.color)}">${esc(p.emoji)}</i>${esc(p.name)}${p.id === ui.meId ? '（你）' : ''}</span>
          <span class="due-row-parts">贷款 ${money(p.loan || 0)} · 救济 ${money(p.relief || 0)} · 欠息 ${money(p.arrears || 0)}</span>
          <b>${money(due)}</b>
          <em class="${state === '不足' ? 'danger' : state === '需取存款' ? 'warn' : ''}">${state}</em>
        </div>`;
    }).join('');
    return modalShell({
      eyebrow: 'END-OF-TURN SETTLEMENT',
      title: '回合末待付',
      sub: `全桌下次结算合计 ${money(total)}；利息在各自回合结束时扣除，不是整轮一次性扣。`,
      body: `<div class="due-breakdown">${rows || '<div class="empty-note">暂无玩家。</div>'}</div>
        <p class="modal-note">“可支付”指现金加存款足够覆盖本次预计利息与欠息罚息；“不足”时会在结算后新增欠息。</p>`,
      foot: '<button class="btn btn-ghost" type="button" data-act="closeModal">关闭</button>'
    });
  }

  function playerModal(id) {
    const p = playerById(id);
    if (!p) return '';
    const g = ui.state.game;
    const meP = me();
    const rentFreeActive = ((g.rentFree || {})[ui.meId] || []).includes(p.id);
    const canSetRentFree = g.settings.rentFreeEnabled !== false && ui.state.players.length >= 3 && g.phase !== 'ended' && meP && !meP.bankrupt && !isPassiveSelf() && p.id !== ui.meId && !p.bankrupt;
    const props = ownedProps(id);
    const typeCounts = {
      property: props.filter((t) => t.type === 'property').length,
      station: props.filter((t) => t.type === 'station').length,
      utility: props.filter((t) => t.type === 'utility').length
    };
    const levelCounts = [0, 0, 0, 0, 0];
    let mortgagedCount = 0;
    props.forEach((tile) => {
      const prop = ui.state.game.properties[tile.i];
      if (prop.mortgaged) mortgagedCount += 1;
      if (tile.type === 'property') levelCounts[prop.level] += 1;
    });
    const groups = new Map();
    props.forEach((tile) => {
      const key = tile.type === 'property' ? tile.group : tile.type;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(tile);
    });
    const blocks = Array.from(groups.entries()).map(([key, tiles]) => {
      const meta = groupFor(tiles[0]) || { name: '资产', color: '#8a5a3b' };
      return `
        <div class="asset-group">
          <div class="asset-group-head"><span class="asset-swatch" style="--group-color:${meta.color}"></span><span class="asset-group-name">${esc(meta.name)}</span><span class="asset-group-count">${tiles.length} 处</span></div>
          ${tiles.map((tile) => {
            const prop = ui.state.game.properties[tile.i];
            return `<div class="asset-row"><span class="asset-dot" style="--group-color:${meta.color}"></span><span class="asset-name">${esc(tile.name)}</span><span class="asset-lv">${prop.mortgaged ? '已抵押' : (tile.type === 'property' ? LEVEL_NAMES[prop.level] : '')}</span></div>`;
          }).join('')}
        </div>`;
    }).join('');
    return modalShell({
      eyebrow: 'PLAYER PROFILE',
      title: `${esc(p.emoji)} ${esc(p.name)}`,
      sub: `${p.id === ui.meId ? '这是你' : '牌桌对手'} · ${p.bankrupt ? '已破产' : '存活中'}`,
      dismissible: true,
      body: `
        <div class="deed-stats">
          <div class="deed-stat"><span>现金</span><b>${money(p.cash)}</b></div>
          <div class="deed-stat"><span>总资产</span><b>${money(p.netWorth)}</b></div>
          <div class="deed-stat"><span>银行存款</span><b>${money(p.deposit)}</b></div>
          <div class="deed-stat"><span>贷款本金</span><b>${money(p.loan)}</b></div>
          <div class="deed-stat"><span>救济贷（2%）</span><b>${money(p.relief || 0)}</b></div>
          <div class="deed-stat"><span>欠息</span><b class="${p.arrears ? 'red' : ''}">${money(p.arrears || 0)}</b></div>
          <div class="deed-stat"><span>回合末预计支付</span><b class="${p.endTurnDue ? 'red' : ''}">${money(p.endTurnDue || 0)}</b></div>
          <div class="deed-stat"><span>出狱卡</span><b>${p.getOutCards || 0} 张</b></div>
          <div class="deed-stat"><span>地产 / 车站 / 公用</span><b>${typeCounts.property} / ${typeCounts.station} / ${typeCounts.utility}</b></div>
          <div class="deed-stat"><span>建筑等级</span><b>L1×${levelCounts[1]} · L2×${levelCounts[2]} · L3×${levelCounts[3]} · L4×${levelCounts[4]}</b></div>
          <div class="deed-stat"><span>抵押中</span><b>${mortgagedCount} 处</b></div>
          <div class="deed-stat"><span>当前位置</span><b>${p.inJail ? '监狱' : esc(BOARD[p.position] ? BOARD[p.position].name : '起点')}</b></div>
        </div>
        ${ui.state.game.phase === 'auction' ? '<p class="modal-note" style="margin-top:10px">拍卖计时仍在继续。</p>' : ''}
        ${canSetRentFree ? `
          <div class="player-rentfree">
            <label class="rentfree-toggle">
              <input type="checkbox" data-act="rentFree" data-id="${esc(p.id)}" ${rentFreeActive ? 'checked' : ''}>
              <span>对 ${esc(p.name)} 免租</span>
            </label>
            <p class="modal-note">勾选后，${esc(p.name)} 落在你的地产上不付租。你可以同时免租多人，也可随时取消；绿色脉冲只有你能看到，其他人在动态日志中看到绿色记录。</p>
          </div>` : ''}
        <div style="margin-top:14px">${blocks || '<div class="empty-note"><b>没有地产</b>尚未买下任何资产。</div>'}</div>
      `,
      foot: '<button class="btn btn-ghost" type="button" data-act="closeModal">关闭</button>'
    });
  }

  function languageModal() {
    const i18n = window.DSH_I18N;
    const current = i18n ? i18n.state.lang : 'zh';
    const meta = i18n ? i18n.meta : { zh: { label: '中文' }, en: { label: 'English' }, ru: { label: 'Русский (β)' } };
    const tr = (text) => i18n ? i18n.translate(text) : text;
    return modalShell({
      eyebrow: 'LANGUAGE',
      title: tr('选择语言'),
      sub: tr('切换语言'),
      dismissible: true,
      narrow: true,
      body: `
        <div class="language-options">
          ${['zh', 'en', 'ru'].map((lang) => `
            <button class="language-option ${current === lang ? 'active' : ''}" type="button" data-act="languagePick" data-lang="${lang}">
              <span>${esc(meta[lang].label)}</span>
              <small>${lang === 'zh' ? '简体中文' : lang === 'en' ? 'English' : 'Русский · beta'}</small>
              ${current === lang ? '<b>✓</b>' : ''}
            </button>`).join('')}
        </div>
        <label class="language-stress">
          <input type="checkbox" data-act="languageStress" ${i18n && i18n.state.stress ? 'checked' : ''}>
          <span>${esc(tr('显示俄语重音'))}</span>
        </label>
        <p class="modal-note">${esc(tr('棋盘中的城市名称保留中文，以尊重当地文化。'))}</p>
      `,
      foot: `<button class="btn btn-ghost" type="button" data-act="closeModal">${esc(tr('关闭'))}</button>`
    });
  }

  function openLanguageConfirm(lang) {
    const i18n = window.DSH_I18N;
    if (!i18n) return;
    const meta = i18n.meta[lang];
    if (!meta || lang === i18n.state.lang) {
      ui.manualModal = null;
      renderModals();
      return;
    }
    const root = $('#confirmRoot');
    root.innerHTML = `
      <div class="confirm-backdrop" data-act="languageCancel">
        <div class="confirm-card" role="dialog" aria-modal="true" aria-label="${esc(meta.title)}">
          <p class="confirm-eyebrow">LANGUAGE</p>
          <h3 class="confirm-title">${esc(meta.title)}</h3>
          <p class="confirm-message">${esc(meta.body)}</p>
          <div class="confirm-actions">
            <button class="btn btn-ghost" type="button" data-act="languageCancel">${esc(meta.cancel)}</button>
            <button class="btn btn-primary" type="button" data-act="languageConfirm" data-lang="${lang}">${esc(meta.confirm)}</button>
          </div>
        </div>
      </div>`;
  }

  function closeLanguageConfirm() {
    $('#confirmRoot').innerHTML = '';
  }

  function qrInviteModal() {
    const s = ui.state;
    if (!s) return '';
    const url = inviteURL(s.code);
    let svg = '';
    try {
      if (typeof qrcode !== 'function') throw new Error('QR library unavailable');
      const qr = qrcode(0, 'M');
      qr.addData(url);
      qr.make();
      svg = qr.createSvgTag({ cellSize: 7, margin: 2, scalable: true });
    } catch (err) {
      svg = '';
    }
    return modalShell({
      eyebrow: 'ROOM INVITE',
      title: '扫码加入',
      sub: `房间 ${s.code}`,
      dismissible: true,
      narrow: true,
      body: `
        <div class="qr-invite">
          ${svg
            ? `<div class="qr-code-box" aria-label="房间邀请二维码">${svg}</div>`
            : '<div class="qr-error">二维码生成失败，请改用复制邀请链接。</div>'}
          <p class="qr-url-label">当前邀请地址</p>
          <code class="qr-url">${esc(url)}</code>
      <p class="modal-note">用手机扫码，或把邀请链接发给朋友。</p>
        </div>`,
      foot: `
        <button class="btn btn-ghost" type="button" data-act="closeModal">关闭</button>
        <button class="btn btn-primary" type="button" data-act="copyInvite">复制邀请链接</button>`
    });
  }

  function helpModalEn() {
    return modalShell({
      eyebrow: 'HOW TO PLAY',
      title: 'Merchant Tycoon · Rules',
      sub: 'From dice to banking, from building to bankruptcy.',
      dismissible: true,
      wide: true,
      body: `
        <div class="help-sections">
          <section class="help-section"><h4><i>01</i> Turns & movement</h4>
            <p>Roll two dice on the host's 40 / 48 / 58 tile board. Doubles grant another action; three doubles send you to jail. Passing or landing on Start pays <b>¥2,000</b>.</p>
            <p>In jail, the host's sentence is 1 / 2 / 3 turns (recommended 1). Each jail turn you may pay <b>¥1,000</b> for early release, use a release card, or roll doubles to leave free; serving the full sentence also releases you free, with no bail. The host can set a 45 / 60 / 90 second turn timer; timeouts skip the turn or use the default choice.</p>
          </section>
          <section class="help-section"><h4><i>02</i> Property & rent</h4>
            <p>Land on an unowned property to buy it, or decline to trigger a public auction. If cash is short, you can top up from savings or borrow the shortfall (chosen explicitly) to complete the purchase. Build by landing on your own property again or from its deed. The four levels are Cabin → House → Villa → Manor.</p>
            <p>The host chooses the build rule before the game. <b>Landing build (recommended):</b> landing on your upgradable property lets you raise it by 1–2 levels; if no landing upgrade was triggered this turn, you may manually raise any one property by 1 level at the end of the turn, with no group-even requirement. <b>Balanced build:</b> manual building is allowed, but a group must be built from its lowest level. A complete, unmortgaged color group doubles vacant-land rent.</p>
            <ul><li>Rent rises with every building level.</li><li>Mortgage for 50% of land value; redeem for 10% interest; mortgaged property collects no rent and cannot be built on.</li><li>Selling a building refunds half its cost regardless of other properties' levels in the group; the mortgaged property itself must have no buildings.</li></ul>
            <p><b>Why mortgage is sometimes unavailable:</b> it must be your property, station or utility; it must not already be mortgaged; the mortgaged property itself must have no buildings; and you must be in a normal action phase or debt settlement. Auctions, purchases, cards and pending rent block it. A property in a pending trade also cannot be mortgaged. Buildings on other properties in the same group do not block it.</p>
          </section>
          <section class="help-section"><h4><i>03</i> Auction & trade</h4>
            <p>After a declined purchase, all active players bid in turn. The reserve is <b>50% of land price</b> (rounded up to ¥100), with a minimum increment of ¥100. You may withdraw savings or take a normal-rate bank loan during bidding. If the reserve is not met, the property stays with the bank.</p>
            <p>Any player can propose a trade in a normal phase: cash plus property, with up to 80 characters of message. Built property can be sold together with its buildings; mortgaged property transfers with its mortgage. Bank rule: received assets must be at least <b>60%</b> of given assets; a player with a loan or arrears cannot net-transfer assets out, only equal or net-in.</p>
          </section>
          <section class="help-section"><h4><i>04</i> City Bank</h4>
            <p>Deposit rates float with total deposits. Loan rates are tiered by outstanding principal: <b>2% up to 20k, 3% for 20–50k, 4.5% above 50k</b> per round. Interest is settled at the end of the turn from cash, then savings; any shortfall becomes arrears and is charged 5% simple interest. Principal is never force-settled and interest is not added to principal.</p>
            <p>Borrowing is capped by 75% of net worth (minimum ¥60,000), 40% of the bank reserve, and ¥100,000; with the recommended reserves the ceilings are about ¥70,000 / ¥80,000 / ¥100,000 for small / medium / large boards. A loan or arrears does not block trading, but you cannot net-transfer assets out. Mortgage payouts come from the bank reserve, and redemption returns 110% to it. The bank-owned assets list shows recovered properties; land on one to buy it and rebuild. If you have arrears, the bank screen offers a one-click button to pay them off; it uses cash first and draws the remainder from savings.</p>
          </section>
          <section class="help-section"><h4><i>05</i> Chance, Fate & special tiles</h4>
            <p>There are 28 Chance and 28 Fate cards, including cash, movement, repairs, dividends, release cards and jail. City and luxury taxes, plus some fine/fee cards, feed the Free Parking pot; repair fees do not. The base pot is guaranteed at ¥500 and resets to ¥500 after collection. Landing on Free Parking collects the pot, but you cannot roll on your next turn (you can still manage assets and end the turn). Card moves to Free Parking also trigger the rest. Utilities also pay their owner <b>¥300 per property per round</b>.</p>
          </section>
          <section class="help-section"><h4><i>06</i> Debt, bankruptcy & victory</h4>
            <p>If cash is short, mortgage, sell buildings, withdraw savings or borrow. If you still cannot pay, declare bankruptcy. The bank first covers the creditor's unpaid amount up to its available reserve, then takes the bankrupt player's cash, savings and property; loans are written off.</p>
            <p><b>Survival:</b> last non-bankrupt player wins. <b>Round limit:</b> after 20 / 30 / 50 / 80 rounds, highest net worth wins. Net worth = cash + savings + property + buildings − principal − arrears. If the winner's net worth is negative after settlement, <b>the bank wins</b>.</p>
          </section>
        </div>
        <div class="help-facts"><span>Start +¥2,000</span><span>Early bail ¥1,000</span><span>Turns 45 / 60 / 90s</span><span>Bank 50k–2M</span><span>Surrender / close 2s confirm</span><span>High contrast</span></div>
        <p class="trade-note" style="margin-top:12px">Board city names remain in Chinese to respect local culture. Server logs and error messages remain in Chinese. Your language choice is local to this browser.</p>`,
      foot: '<button class="btn btn-primary" type="button" data-act="closeModal">Start playing</button>'
    });
  }

  function helpModalRu() {
    return modalShell({
      eyebrow: 'КАК ИГРАТЬ',
      title: 'Правила игры',
      sub: 'От кубиков до банка, от стройки до банкротства.',
      dismissible: true,
      wide: true,
      body: `
        <div class="help-sections">
          <section class="help-section"><h4><i>01</i> Ходы и движение</h4>
            <p>Бросайте два кубика на доске хозяина на 40 / 48 / 58 клеток. Дубль даёт дополнительный ход; три дубля отправляют в тюрьму. Проход или остановка на Старте приносит <b>¥2,000</b>.</p>
            <p>Срок в тюрьме задаёт хозяин: 1 / 2 / 3 хода (рекомендуется 1). В каждый свой тюремный ход можно заплатить <b>¥1,000</b> за досрочное освобождение, использовать карту освобождения или выбросить дубль и выйти бесплатно; полный срок также освобождает бесплатно. Хозяин может задать лимит хода 45 / 60 / 90 секунд; по таймауту ход пропускается или выбирается вариант по умолчанию.</p>
          </section>
          <section class="help-section"><h4><i>02</i> Недвижимость и аренда</h4>
            <p>Остановитесь на свободном объекте, чтобы купить его, или откажитесь — тогда начнётся аукцион. Если наличных не хватает, можно явно выбрать доплату из вклада или кредит на недостающую сумму. Стройте, снова попадая на свою недвижимость, или через документ. Уровни: хижина → дом → вилла → поместье.</p>
            <p>Правило стройки выбирает хозяин. <b>Стройка по остановке (рекомендуется):</b> на своей улучшаемой недвижимости можно поднять 1–2 уровня; если за ход такая остановка не сработала, в конце хода можно вручную поднять один объект на 1 уровень без требования равномерности. <b>Равномерная стройка:</b> ручная стройка разрешена, но группа строится с низшего уровня. Полная группа без залога удваивает аренду пустой земли.</p>
            <ul><li>Аренда растёт с каждым уровнем.</li><li>Залог даёт 50% стоимости земли; выкуп — с 10% процентом; заложенный объект не приносит аренду и не застраивается.</li><li>Продажа постройки возвращает половину стоимости независимо от уровней других объектов группы; у закладываемого объекта не должно быть построек.</li></ul>
            <p><b>Почему залог иногда недоступен:</b> объект должен принадлежать вам, не быть заложенным, у него самого не должно быть построек, и должен идти обычный ход или стадия долга. Аукцион, покупка, карта и ожидание аренды блокируют залог. Объект в ожидающей сделке тоже нельзя заложить. Постройки на других объектах группы не мешают.</p>
          </section>
          <section class="help-section"><h4><i>03</i> Аукцион и сделки</h4>
            <p>После отказа все активные игроки торгуются по очереди. Резерв — <b>50% цены земли</b> (с округлением вверх до ¥100), шаг — ¥100. Во время торгов можно снять вклад или взять обычный кредит. Если резерв не достигнут, объект остаётся у банка.</p>
            <p>Любой игрок может предложить сделку в обычной фазе: деньги плюс недвижимость, сообщение до 80 символов. Застроенный объект продаётся вместе с постройками; заложенный — вместе с залогом. Правило банка: полученные активы не менее <b>60%</b> отданных; игрок с кредитом или задолженностью не может выводить активы — только эквивалент или чистый приход.</p>
          </section>
          <section class="help-section"><h4><i>04</i> Городской банк</h4>
            <p>Ставка по вкладам зависит от суммы вкладов. Кредит считается ступенями: <b>2% до 20 тыс., 3% на 20–50 тыс., 4,5% свыше 50 тыс.</b> за раунд. Проценты списываются в конце хода с наличных, затем с вклада; недостаток становится задолженностью с 5% простых. Основной долг не взыскивается принудительно, проценты не добавляются к нему.</p>
            <p>Кредит ограничен 75% капитала (минимум ¥60,000), 40% резерва банка и ¥100,000; при рекомендуемом резерве пределы — около ¥70,000 / ¥80,000 / ¥100,000 для малой / средней / большой доски. Кредит или задолженность не блокируют сделки, но активы нельзя выводить с чистым убытком. Залог выплачивается из резерва банка, а выкуп возвращает в него 110%. В списке активов банка видны изъятые объекты; остановитесь на них, чтобы купить и застроить заново. При наличии задолженности в банке есть кнопка погашения всех процентов одним нажатием: сначала используются наличные, остаток списывается со вклада.</p>
          </section>
          <section class="help-section"><h4><i>05</i> Шанс, Судьба и особые клетки</h4>
            <p>В колоде 28 карт Шанса и 28 карт Судьбы: деньги, перемещение, ремонт, дивиденды, освобождение и тюрьма. Городской налог, налог на роскошь и часть штрафов/сборов пополняют банк Бесплатной парковки; ремонтные сборы — нет. Базовый банк гарантированно не меньше ¥500 и после получения сбрасывается до ¥500. Остановка на Бесплатной парковке забирает банк, но в следующий свой ход вы не бросаете кубики (активами управлять можно, затем завершите ход). Перемещение картой на Бесплатную парковку также запускает отдых. Коммунальные предприятия приносят владельцу <b>¥300 за объект за раунд</b>.</p>
          </section>
          <section class="help-section"><h4><i>06</i> Долги, банкротство и победа</h4>
            <p>Если денег не хватает, заложите недвижимость, продайте постройки, снимите вклад или возьмите кредит. Если оплатить невозможно — объявите банкротство. Банк сначала покрывает долг кредитору в пределах резерва, затем забирает наличные, вклады и недвижимость банкрота; кредиты списываются.</p>
            <p><b>Выживание:</b> побеждает последний небанкрот. <b>Лимит раундов:</b> после 20 / 30 / 50 / 80 раундов побеждает наибольший капитал. Капитал = наличные + вклады + недвижимость + постройки − основной долг − задолженность. Если после расчёта капитал победителя отрицателен, <b>побеждает банк</b>.</p>
          </section>
        </div>
        <div class="help-facts"><span>Старт +¥2,000</span><span>Досрочный залог ¥1,000</span><span>Ход 45 / 60 / 90с</span><span>Банк 50 тыс.–2 млн</span><span>Сдаться / закрыть — 2с</span><span>Высокий контраст</span></div>
        <p class="trade-note" style="margin-top:12px">Названия городов на доске остаются на китайском в знак уважения к культуре. Журнал сервера и ошибки остаются на китайском. Выбор языка хранится только в этом браузере.</p>`,
      foot: '<button class="btn btn-primary" type="button" data-act="closeModal">Начать игру</button>'
    });
  }

  function helpModal() {
    const lang = window.DSH_I18N ? window.DSH_I18N.state.lang : 'zh';
    if (lang === 'en') return helpModalEn();
    if (lang === 'ru') return helpModalRu();
    return modalShell({
      eyebrow: 'HOW TO PLAY',
      title: '商海浮沉 · 规则手册',
      sub: '从掷骰到银行，从加盖到破产，一页看懂。',
      dismissible: true,
      wide: true,
      body: `
        <div class="help-intro">
          <div class="help-intro-mark">商</div>
          <div><b>目标</b><p>在 2–6 人的牌桌上扩张地产、收取租金、谈判交易，成为最后未破产的人，或在限定轮次结束时拥有最高总资产。</p></div>
        </div>
        <div class="help-sections">
          <section class="help-section">
            <h4><i>01</i> 回合与移动</h4>
            <p>每回合掷两枚骰子沿房主选择的 40 / 48 / 58 格棋盘前进。双骰可再行动一次；连续三次双骰直接入狱。经过或停留起点领取 <b>¥2,000</b>，经过车站/公用事业不触发购买。</p>
            <p>监狱刑期由房主开局前选择 <b>1 / 2 / 3 回合</b>（推荐 1 回合）。入狱当回合结束；之后每个自己的回合可以支付 <b>¥1,000</b> 提前保释、使用出狱卡，或掷出双骰免费出狱；服满刑期同样免费出狱，不再强制缴纳保释金。房主可设置每回合 <b>45 / 60 / 90 秒</b>限时或“不限时”；超时会自动跳过回合或执行默认选择，避免联机卡桌。</p>
          </section>
          <section class="help-section">
            <h4><i>02</i> 地产、加盖与租金</h4>
            <p>棋盘分三档：小棋盘 40 格 / 28 城 / 机会与命运各 1（最多 5 人），中棋盘 48 格 / 32 城 / 各 2（最多 5 人），大棋盘 58 格 / 40 城 / 各 3（最多 6 人）。大棋盘包含「江南」「西域」「岭南」「中原」「西南」全部城市组。落在无主地产上可以购买，或放弃并触发公开拍卖。</p>
            <p>购买时如果现金不足，可以明确选择从存款补足或向银行借款补足；两种资金方式都不会自动扣取。购买后，<b>再次落到自己的地产</b>会弹出加盖选项；也可以点击地契手动加盖。每处地产最高四级：木屋 → 洋房 → 别墅 → 庄园。购买土地、拍卖成交和建造费用都会进入银行资金池。</p>
            <p>建造规则由房主开局前选择：<b>落地建造（推荐）</b>为踩中自己的可升级地产时升 1–2 级；本回合没有触发落地升级时，回合末可手动任选一处升 1 级；不要求同组均衡。<b>均衡建造</b>允许手动升级，但同组必须从等级最低的一处开始。集齐同色街区且全部未抵押时，空地租金翻倍。</p>
            <ul>
              <li>租金随建筑等级提升，庄园的租金最高。</li>
              <li>抵押得地价 50% 现金，赎回支付 10% 利息；抵押期间不收租、不能加盖。</li>
              <li>出售建筑返还一半建造费，且不受同组其他地产等级限制；被抵押的这块地本身不能有建筑。</li>
            </ul>
            <p><b>为什么有时不能抵押：</b>只有自己的地产/车站/公用事业、尚未抵押、且这块地本身没有建筑时才能抵押；只能在正常行动阶段或债务处理阶段操作，拍卖、购买、卡牌、租金等待处理时不能抵押。正在交易邀请中的地产也不能抵押。同组其他地产有没有建筑不影响。</p>
          </section>
          <section class="help-section">
            <h4><i>03</i> 拍卖与交易</h4>
            <p>放弃购买后，所有未破产玩家依次竞拍；底价为地价的 <b>50%</b>（向上取整到 ¥100），每次加价至少 <b>¥100</b>。竞价中可以取回存款或向银行申请正常利率贷款。最高出价者获得地契，未达底价则流拍，仍归银行。</p>
            <p><b>任何玩家</b>都可以在正常阶段发起交易：现金 + 地产自由组合，附言最多 80 字。带有建筑的地产可以连同建筑一起转卖；抵押中的地产会连同抵押状态一起交割。交易受银行监管：收到资产不得低于给出资产的 <b>60%</b>；有贷款或欠息的一方不能净转出资产，必须等价或净转入。对方可在「交易」页接受或拒绝；邀请约 2 轮内有效。</p>
          </section>
          <section class="help-section">
            <h4><i>04</i> 城市银行</h4>
            <p>银行提供存款、取款、贷款和还款。存款利率随存款总量浮动：存款越少，银行越愿意提高利率吸储。贷款按余额阶梯计息：<b>2 万以内 2%，2–5 万 3%，5 万以上 4.5%</b>。利息在回合结束时先扣现金、再扣存款；不足部分记为<b>欠息</b>，欠息按 <b>5%</b> 单利计罚，且不能再借新贷款。本金不会强制平账，也不会把利息滚入本金。</p>
            <p>贷款额度为净资产的 75%（不足 ¥60,000 按 ¥60,000 计），同时受银行准备金 40% 与最高 ¥100,000 限制；按推荐准备金，小 / 中 / 大棋盘贷款上限约为 <b>¥70,000 / ¥80,000 / ¥100,000</b>（开局受净资产保底约束，通常可借 ¥60,000）。有贷款或欠息时仍可交易，但不能通过交易净转出资产，防止“套现后认输”。房主可在开局前把银行准备金设为 <b>¥50,000–¥2,000,000</b>；系统会按棋盘城市数量给出建议：小棋盘 17.5 万、中棋盘 20 万、大棋盘 25 万。购买土地、拍卖与建造费用进入银行。抵押取得的现金从银行准备金支出，赎回时支付 110% 并回流银行准备金。债务处理时可以向银行取款或借款自救。当前净资产最低、无欠息且未使用过救济贷的玩家，可申请一次 <b>2% / 轮、最高 ¥30,000</b> 的救济贷。若存在欠息，银行界面会提供一键还清欠息按钮，优先使用现金，差额自动从存款补足。</p>
          </section>
          <section class="help-section">
            <h4><i>05</i> 机会、命运与特殊格</h4>
            <p>机会 / 命运各 28 张，包含现金奖励、罚款、移动、修缮、全员分红、出狱卡与牢狱之灾。不同尺寸的棋盘会放置不同数量的机会 / 命运格；城市税、奢侈税按当前总资产的 5% 计税，并与部分罚单/税费卡牌一起进入「免费停车」奖池，建筑修缮费不会进入奖池。免费停车场底池保底 ¥500，领取后重置为 ¥500；落在免费停车格可领取全部奖池，但下一次自己的回合不能投骰子（仍可管理资产后结束回合）。通过卡牌进入免费停车场也会触发休息。</p>
            <p>公用事业（电力公司、自来水厂）除正常租金外，每轮还会为业主带来 <b>每处 ¥300</b> 的经营收益；拥有两处可叠加。</p>
          </section>
          <section class="help-section">
            <h4><i>06</i> 债务、破产与胜利</h4>
            <p>现金不足时先抵押、卖房、取存款或贷款筹钱；仍无法偿债则破产。也可以在侧栏主动认输。债务破产时，银行会先向债主垫付未偿欠款（以银行当前资金为限，银行没钱则只能垫付一部分）；随后破产者的现金、存款与全部地产收归银行，地产恢复为空地、建筑清零，贷款核销。其他玩家落地后可购买并重新加盖。</p>
            <p>认输与房主「关闭房间」都会弹出二级确认窗口，确认按钮需要等待 2 秒倒计时。银行「待售资产」会列出被收回的地产，落地后可购买并重新加盖。动态日志可以按玩家多选筛选；终局会统计最高租金、收租、建造、拍卖、贷款、利息与最高负债。</p>
            <p><b>生存赛</b>：最后未破产者获胜。<b>限定轮次</b>：20 / 30 / 50 / 80 轮后，总资产（现金 + 存款 + 地产 + 建筑 − 贷款本金 − 欠息）最高者获胜。终局结算后如果赢家净资产为负，则判定 <b>银行胜利</b>。</p>
          </section>
        </div>
        <div class="help-facts">
          <span>起点 +¥2,000</span><span>提前保释 ¥1,000</span><span>回合 45 / 60 / 90 秒</span><span>银行 5 万–200 万</span><span>认输 / 关房 2 秒确认</span><span>高对比模式</span>
        </div>
        <p class="trade-note" style="margin-top:12px">点击棋盘任意格子查看地契与租金表；点击玩家行查看其资产和当前位置。顶栏「更多」菜单中的<b>专注棋盘</b>可进入聚焦模式；<b>◐</b> 可切换雾白石墨 / 午夜蓝金 / 暖沙石墨 / 东方纸本 / 松烟墨金五套主题；主题只保存在你的浏览器，不影响其他玩家。</p>`,
      foot: '<button class="btn btn-primary" type="button" data-act="closeModal">开始经营</button>'
    });
  }

  /* ------------------------------------------------------------------ */
  /* 交互事件                                                           */
  /* ------------------------------------------------------------------ */

  function openManualModal(type, payload) {
    if (decisionForState()) return;
    ui.manualModal = { type, payload: payload || {} };
    ui.forceModal = true;
    renderModals();
  }

  function closeModalAnimated() {
    const backdrop = $('#modalRoot .modal-backdrop');
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const canAnimate = Boolean(ui.manualModal) || !decisionForState();
    if (backdrop && canAnimate && !reduce && !backdrop.classList.contains('modal-closing')) {
      backdrop.classList.add('modal-closing');
      setTimeout(closeManualModal, 160);
      return;
    }
    closeManualModal();
  }

  function closeManualModal() {
    if (decisionForState()) {
      if (ui.state && ui.state.game && ui.state.game.phase === 'ended') {
        ui.gameoverDismissed = true;
        ui.manualModal = null;
        renderModals();
        return;
      }
      // Close the bank/help overlay and return to the pending auction/decision.
      ui.manualModal = null;
      ui.forceModal = true;
      renderModals();
      return;
    }
    ui.manualModal = null;
    ui.forceModal = false;
    renderModals();
  }

  function toggleFeedback(force) {
    const pop = $('#feedbackPop');
    const button = $('.feedback-capsule');
    if (!pop || !button) return;
    const open = typeof force === 'boolean' ? force : pop.hidden;
    pop.hidden = !open;
    pop.classList.toggle('open', open);
    button.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  function landingDeedPreview(index) {
    const tile = D.BOARD[index];
    if (!tile) return;
    const group = tile.group ? D.GROUPS[tile.group] : null;
    const rents = Array.isArray(tile.rent) ? tile.rent : null;
    const typeLabel = tile.type === 'property' ? '城市地产' : tile.type === 'station' ? '车站' : '公用事业';
    const root = $('#modalRoot');
    if (!root) return;
    root.innerHTML = modalShell({
      eyebrow: '城市地契',
      title: tile.name,
      sub: `${group ? group.name + ' · ' : ''}<span>${typeLabel}</span>`,
      dismissible: true,
      body: `
        <div class="landing-deed-preview" style="--deed-color:${tile.color || group?.color || '#8a5a3b'}">
          <div class="landing-deed-band"></div>
          <div class="landing-deed-price">${money(tile.price)}</div>
          <p>${group ? `集齐「${group.name}」同组地产且全部未抵押时，空地租金翻倍。` : '车站按持有数量收租；公用事业按骰子点数与持有数量收租。'}</p>
          ${rents ? `<div class="landing-deed-rents">${rents.map((rent, i) => `<span><b>${['空地','木屋','洋房','别墅','庄园'][i]}</b>${money(rent)}</span>`).join('')}</div>` : ''}
          <div class="landing-deed-facts">
            <span>地价 <b>${money(tile.price)}</b></span>
            <span>建造 <b>${tile.type === 'property' ? money(D.getBuildCost(tile)) : '不可建造'}</b></span>
            <span>抵押 <b>${money(D.getMortgageValue(tile))}</b></span>
          </div>
        </div>`,
      foot: '<button class="btn btn-primary" type="button" data-act="closeModal">知道了</button>'
    });
  }

  function copyText(text, message) {
    const done = () => {
      toast(message || '已复制到剪贴板。', 'success');
      sfx('click');
    };
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
    } else {
      fallbackCopy(text, done);
    }
  }

  function fallbackCopy(text, done) {
    try {
      const input = document.createElement('textarea');
      input.value = text;
      input.style.position = 'fixed';
      input.style.opacity = '0';
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      input.remove();
      done();
    } catch (err) {
      toast('复制失败，请手动选择房间号。', 'error');
    }
  }

  async function handleClick(event) {
    if (!event.target.closest('.feedback-dock')) toggleFeedback(false);
    const el = event.target.closest('[data-act]');
    if (!el) return;
    ui.clickOrigin = { el, at: Date.now() };
    const act = el.dataset.act;
    if (act === 'feedback') {
      toggleFeedback();
      return;
    }
    if (act === 'copyEmail') {
      copyText('by.hd@foxmail.com', '邮箱已复制。');
      return;
    }
    if (act === 'landingDeed' || act === 'deedPreview') {
      landingDeedPreview(Number(el.dataset.tile));
      return;
    }
    if (act === 'toggleRooms') {
      sfx('click');
      setRoomsOpen(!ui.roomsOpen);
      return;
    }
    if (act === 'pwdCancel') {
      closePasswordPrompt();
      return;
    }
    if (act === 'pwdConfirm') {
      submitPasswordJoin();
      return;
    }
    if (act === 'roomEnter') {
      const code = cleanRoomCode(el.dataset.code);
      if (code.length !== 6) return;
      $('#joinCode').value = code;
      onJoin(el.dataset.mode === 'spectate');
      return;
    }
    if (act === 'refreshRooms') {
      sfx('click');
      loadRoomList(true);
      return;
    }
    if (act === 'closeModal') {
      if (el.dataset.backdrop === '1' && event.target.closest('.modal-card')) return;
      closeModalAnimated();
      return;
    }
    if (ui.motionLock && !['theme', 'themeChoice', 'closeTheme', 'contrast', 'language', 'languagePick', 'languageStress', 'languageConfirm', 'languageCancel', 'help', 'closeModal', 'chatSend', 'sideJump'].includes(act)) return;
    if (ui.busy && !['copyInvite', 'copyCode', 'sound', 'tab', 'tradeTarget', 'help', 'showResult', 'theme', 'themeChoice', 'closeTheme', 'contrast', 'language', 'languagePick', 'languageStress', 'languageConfirm', 'languageCancel', 'chatSend', 'sideJump'].includes(act)) return;

    if (act === 'theme') {
      ui.themeOpen = !ui.themeOpen;
      renderThemePanel();
      sfx('click');
      return;
    }
    if (act === 'closeTheme') {
      ui.themeOpen = false;
      renderThemePanel();
      return;
    }
    if (act === 'themeChoice') {
      const nextTheme = el.dataset.theme;
      const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (document.startViewTransition && !reduce) {
        document.startViewTransition(() => {
          applyTheme(nextTheme, true);
          renderThemePanel();
        });
      } else {
        applyTheme(nextTheme, true);
        renderThemePanel();
      }
      sfx('click');
      return;
    }
    if (act === 'contrast') {
      applyContrast(!ui.highContrast, true);
      sfx('click');
      return;
    }
    if (act === 'tab') {
      ui.tab = el.dataset.tab || 'log';
      ui.chatFocused = ui.tab === 'chat';
      if (ui.chatFocused) markChatSeen();
      renderSidebar();
      sfx('click');
      return;
    }
    if (act === 'copyInvite' || act === 'copyCode') {
      if (!ui.state) return;
      const url = inviteURL(ui.state.code);
      copyText(act === 'copyCode' ? ui.state.code : url, act === 'copyCode' ? '房间号已复制。' : '邀请链接已复制。');
      return;
    }
    if (act === 'sound') {
      ui.sound = !ui.sound;
      saveJSON(SOUND_KEY, ui.sound);
      if (ui.sound) sfx('click');
      toast(ui.sound ? '音效已开启。' : '音效已静音。', ui.sound ? 'success' : '');
      render();
      return;
    }
    if (act === 'takeoverSelf') {
      sfx('click');
      sendAction('ai.takeover');
      return;
    }
    if (act === 'resumeControl') {
      sfx('click');
      sendAction('ai.resume');
      return;
    }
    if (act === 'clearOwnerFocus') {
      clearOwnerFocus();
      return;
    }
    if (act === 'sideJump') {
      const body = ui.tab === 'chat' ? document.querySelector('#sidebar .chat-list') : $('[data-log-body]');
      if (body) {
        body.scrollTop = body.scrollHeight;
        if (ui.tab === 'log') ui.logJumpSeenId = latestLogId();
        else if (ui.tab === 'chat') {
          ui.chatJumpSeenId = chatLatestId(ui.state.chat);
          markChatSeen();
        }
        updateSideJumpButton();
      }
      sfx('click');
      return;
    }
    if (act === 'spectateLobby') {
      sfx('click');
      sendAction('lobby.spectate');
      return;
    }
    if (act === 'focus') {
      ui.focus = !ui.focus;
      if (ui.focus) ui.boardScale = 1;
      if (!ui.focus && document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
      render();
      sfx('click');
      return;
    }
    if (act === 'zoomIn' || act === 'zoomOut') {
      const next = ui.boardScale + (act === 'zoomIn' ? 0.15 : -0.15);
      ui.boardScale = Math.min(1.75, Math.max(1, Math.round(next * 100) / 100));
      const gameEl = $('#game');
      if (gameEl) gameEl.style.setProperty('--board-scale', String(ui.boardScale));
      applyBoardScale();
      renderFocusBar();
      sfx('click');
      return;
    }
    if (act === 'fullscreen') {
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      } else if (document.documentElement.requestFullscreen) {
        document.documentElement.requestFullscreen().catch(() => {
          toast('浏览器未允许全屏，可继续使用专注棋盘。', 'error');
        });
      }
      return;
    }
    if (act === 'help') {
      openManualModal('help');
      return;
    }
    if (act === 'language') {
      ui.themeOpen = false;
      renderThemePanel();
      ui.manualModal = { type: 'language' };
      ui.forceModal = true;
      renderModals();
      sfx('click');
      return;
    }
    if (act === 'languagePick') {
      openLanguageConfirm(el.dataset.lang);
      sfx('click');
      return;
    }
    if (act === 'languageStress') {
      const i18n = window.DSH_I18N;
      if (i18n) i18n.setStress(Boolean(el.checked));
      sfx('click');
      return;
    }
    if (act === 'languageConfirm') {
      const i18n = window.DSH_I18N;
      if (i18n) i18n.setLanguage(el.dataset.lang, undefined, true);
      closeLanguageConfirm();
      ui.manualModal = null;
      ui.forceModal = false;
      renderModals();
      sfx('click');
      return;
    }
    if (act === 'languageCancel') {
      closeLanguageConfirm();
      if (ui.manualModal && ui.manualModal.type === 'language') {
        ui.forceModal = true;
        renderModals();
      }
      return;
    }
    if (act === 'auctionPlayer') {
      ui.manualModal = { type: 'player', payload: { id: el.dataset.id } };
      ui.forceModal = true;
      renderModals();
      sfx('click');
      return;
    }
    if (act === 'logFilterAll') {
      ui.logFilter = [];
      ui.logFilterCats = [];
      ui.logFilterOpen = true;
      renderSidebar();
      return;
    }
    if (act === 'logFilterClear') {
      ui.logFilter = [];
      ui.logFilterCats = [];
      ui.logFilterOpen = false;
      renderSidebar();
      return;
    }
    if (act === 'dueBreakdown') {
      ui.manualModal = { type: 'due' };
      ui.forceModal = true;
      renderModals();
      sfx('click');
      return;
    }
    if (act === 'showResult') {
      ui.gameoverDismissed = false;
      ui.manualModal = null;
      renderModals();
      sfx('click');
      return;
    }
    if (act === 'showAuction') {
      ui.manualModal = null;
      ui.auctionPeek = false;
      const gameEl = $('#game');
      if (gameEl) gameEl.classList.remove('auction-peek');
      ui.forceModal = true;
      renderModals();
      return;
    }
    if (act === 'auctionPeek') {
      if (!ui.state || !ui.state.game || !ui.state.game.auction) return;
      ui.auctionPeek = true;
      ui.manualModal = null;
      const gameEl = $('#game');
      if (gameEl) gameEl.classList.add('auction-peek');
      ui.forceModal = true;
      renderModals();
      sfx('click');
      return;
    }
    if (act === 'ready') {
      const p = me();
      if (!p) return;
      sfx('click');
      sendAction('lobby.ready', { ready: !p.ready });
      return;
    }
    if (act === 'setting') {
      const key = el.dataset.key;
      let value = el.dataset.value;
      if (['startingCash', 'roundLimit', 'turnSeconds', 'jailRounds'].includes(key)) value = Number(value);
      const s = ui.state;
      if (!s) return;
      if (key === 'aiDifficulty') {
        sfx('click');
        sendAction('lobby.aiDifficulty', { difficulty: value });
        return;
      }
      if (key === 'roomVisible') {
        sfx('click');
        const isPublic = value === 'public';
        sendAction('lobby.public', { public: isPublic }).then((result) => {
          if (result && result.ok) toast(isPublic ? '房间已设为公开。' : '房间已设为仅凭房间号加入。', 'success');
        });
        return;
      }
      if (key === 'boardSize' && value === 'large' && s.settings.boardSize !== 'large') {
        ui.manualModal = { type: 'largeBoardWarning', payload: { size: 'large' } };
        ui.forceModal = true;
        renderModals();
        return;
      }
      sfx('click');
      const host = s.hostId === ui.meId;
      const smallBoardClick = key === 'boardSize' && value === 'small' && host;
      if (smallBoardClick) {
        if (ui.smallBoardRoom !== s.code) {
          ui.smallBoardRoom = s.code;
          ui.smallBoardClicks = 0;
          ui.smallBoardClickAt = 0;
        }
        const now = Date.now();
        if (now - (ui.smallBoardClickAt || 0) > 3000) ui.smallBoardClicks = 0;
        ui.smallBoardClickAt = now;
        ui.smallBoardClicks += 1;
      } else {
        ui.smallBoardClicks = 0;
        ui.smallBoardClickAt = 0;
      }
      const unlockAllBotsNow = smallBoardClick && ui.smallBoardClicks >= 10 && !s.allowAllBots;
      if (unlockAllBotsNow) {
        ui.smallBoardClicks = 0;
        ui.smallBoardClickAt = 0;
      }
      const next = { ...s.settings, [key]: value };
      if (key === 'boardSize' && BOARD_PRESETS[value]) next.bankReserve = BOARD_PRESETS[value].bankReserve;
      const smallFits = s.players.length <= (BOARD_PRESETS.small && BOARD_PRESETS.small.maxPlayers || 5);
      if (smallBoardClick && (s.settings.boardSize === 'small' || !smallFits)) {
        if (unlockAllBotsNow) {
          const unlocked = await sendAction('lobby.unlockAllBots', {});
          if (unlocked.ok) toast('已解锁：现在允许全人机无真人观战。', 'success');
        }
        return;
      }
      const result = await sendAction('lobby.settings', { settings: next });
      if (unlockAllBotsNow && result.ok) {
        const unlocked = await sendAction('lobby.unlockAllBots', {});
        if (unlocked.ok) toast('已解锁：现在允许全人机无真人观战。', 'success');
      }
      return;
    }
    if (act === 'largeBoardCancel') {
      ui.manualModal = null;
      ui.forceModal = true;
      renderModals();
      return;
    }
    if (act === 'largeBoardAck') {
      const s = ui.state;
      if (!s) return;
      const size = 'large';
      const next = { ...s.settings, boardSize: size, bankReserve: BOARD_PRESETS[size].bankReserve };
      ui.manualModal = null;
      ui.forceModal = true;
      sfx('click');
      sendAction('lobby.settings', { settings: next });
      return;
    }
    if (act === 'copyRoomLink') {
      const text = location.href;
      const done = () => toast('房间链接已复制。', 'success');
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done).catch(() => toast('复制失败，请手动复制链接。', 'error'));
      } else {
        const input = $('#largeBoardLink');
        if (input) {
          input.focus();
          input.select();
          try { document.execCommand('copy'); done(); } catch (err) { toast('复制失败，请手动复制链接。', 'error'); }
        }
      }
      return;
    }
    if (act === 'bankSuggested') {
      const s = ui.state;
      if (!s) return;
      const preset = BOARD_PRESETS[s.settings.boardSize] || BOARD_PRESETS.large;
      sfx('click');
      sendAction('lobby.settings', { settings: { ...s.settings, bankReserve: preset.bankReserve } });
      return;
    }
    if (act === 'lobbyIcon') {
      sfx('click');
      sendAction('lobby.icon', { iconId: el.dataset.icon });
      return;
    }
    if (act === 'surrender') {
      const s = ui.state;
      if (!s || !s.game || s.game.phase === 'ended') return;
      sfx('click');
      openConfirm({
        eyebrow: 'SURRENDER · 认输',
        title: '确认认输并破产？',
        message: '你的现金、存款与全部地产将立即收归银行，地产恢复为空地，其他玩家落地后可以购买并重新加盖。此操作不可撤销。',
        label: '确认认输',
        tone: 'danger',
        onConfirm: () => sendAction('game.surrender')
      });
      return;
    }
    if (act === 'closeRoom') {
      const s = ui.state;
      if (!s) return;
      if (s.hostId !== ui.meId) return;
      sfx('click');
      openConfirm({
        eyebrow: 'CLOSE ROOM · 关闭房间',
        title: '确认关闭整个房间？',
        message: '所有玩家都会被移出房间，当前牌局立即结束且无法恢复。',
        label: '确认关闭房间',
        tone: 'danger',
        onConfirm: () => sendAction('room.close')
      });
      return;
    }
    if (act === 'addBot') {
      sfx('click');
      sendAction('lobby.addBot');
      return;
    }
    if (act === 'start') {
      sendAction('lobby.start');
      return;
    }
    if (act === 'startAllBots') {
      if (!ui.state || !ui.state.canStartAllBots) return;
      if (!window.confirm('全人机观战：所有真人座位将由 AI 操作，你只负责观战。确定开始吗？')) return;
      sendAction('lobby.startAllBots');
      return;
    }
    if (act === 'kick') {
      const id = el.dataset.id;
      const p = playerById(id);
      if (!p) return;
      if (!window.confirm(`确定将 ${p.name} 移出房间吗？`)) return;
      sendAction('lobby.kick', { playerId: id });
      return;
    }
    if (act === 'leave') {
      const endedNow = Boolean(ui.state && ui.state.game && ui.state.game.phase === 'ended');
      const inGame = ui.state && ui.state.phase !== 'lobby' && !endedNow;
      const message = endedNow
        ? '离开房间？本局已结束，离开后回到首页。'
        : inGame ? '离开房间？你将退出观战。' : '离开房间？大厅中的位置将被释放。';
      if (!window.confirm(message)) return;
      if (!ui.session) {
        leaveLocal();
        return;
      }
      if (ui.busy) return;
      const session = ui.session;
      ui.busy = true;
      busyButtonStart();
      try {
        // 直接调用接口而不经过 applyState：离开后服务端可能仍返回房间状态
        // （其他玩家还在房里），这里必须忽略它并立即回到首页。
        await api('/api/action', {
          code: session.code,
          token: session.token,
          action: 'lobby.leave',
          payload: {}
        });
      } catch (err) {
        // 只有服务端明确拒绝（例如对局中不允许离开）才留下并提示；
        // 身份失效、房间不存在或网络失败都直接回到首页，避免卡住。
        if (err && err.status && err.code !== 'AUTH' && err.code !== 'NO_ROOM') {
          ui.busy = false;
          busyButtonStop();
          sfx('error');
          toast(err.message || '离开房间失败。', 'error');
          return;
        }
      }
      ui.busy = false;
      busyButtonStop();
      leaveLocal();
      return;
    }
    if (act === 'again') {
      const result = await sendAction('lobby.again');
      if (!result.ok && result.error) toast(result.error.message, 'error');
      return;
    }
    if (act === 'roll') {
      if (!isMyTurn()) return;
      ui.rolling = true;
      renderBoardArea();
      const result = await sendAction('game.roll');
      if (!result.ok) {
        ui.rolling = false;
        renderBoardArea();
      }
      return;
    }
    if (act === 'endTurn') {
      sfx('click');
      sendAction('game.endTurn');
      return;
    }
    if (act === 'buy') {
      sendAction('game.buy', { funding: el.dataset.funding || 'cash' });
      return;
    }
    if (act === 'decline') {
      sfx('click');
      sendAction('game.decline');
      return;
    }
    if (act === 'upgrade') {
      sendAction('game.upgrade', { levels: Number(el.dataset.levels) === 2 ? 2 : 1 });
      return;
    }
    if (act === 'skipUpgrade') {
      sfx('click');
      sendAction('game.skipUpgrade');
      return;
    }
    if (act === 'cardFlip') {
      const pending = ui.state && ui.state.game ? ui.state.game.pending : null;
      if (!pending || pending.type !== 'card') return;
      ui.cardRevealId = pending.card.id;
      const card = $('.single-card');
      if (card) card.classList.add('revealed');
      sfx('card');
      sendAction('game.cardReveal');
      setTimeout(() => {
        const foot = $('.card-overlay-foot [data-act="cardFlip"]');
        if (foot) {
          foot.dataset.act = 'cardAck';
          foot.textContent = '收下并执行';
        }
        const center = $('.center-action [data-act="cardFlip"]');
        if (center) {
          center.dataset.act = 'cardAck';
          center.textContent = '收下并执行';
        }
        const actionCopy = $('.center-action .action-text');
        if (actionCopy) actionCopy.textContent = `你已翻开「${pending.card.title}」，确认后执行。`;
      }, 820);
      return;
    }
    if (act === 'cardAck') {
      sendAction('game.cardAck');
      return;
    }
    if (act === 'payRent') {
      sendAction('game.payRent');
      return;
    }
    if (act === 'payDebt') {
      sendAction('game.payDebt');
      return;
    }
    if (act === 'bankrupt') {
      if (!ui.bankruptConfirm) {
        ui.bankruptConfirm = true;
        ui.forceModal = true;
        renderModals();
        return;
      }
      ui.bankruptConfirm = false;
      sfx('error');
      sendAction('game.bankrupt');
      return;
    }
    if (act === 'cancelBankrupt') {
      ui.bankruptConfirm = false;
      ui.forceModal = true;
      renderModals();
      return;
    }
    if (act === 'bid') {
      const input = $('#bidAmount');
      const amount = Number(input ? input.value : 0);
      sendAction('game.bid', { amount });
      return;
    }
    if (act === 'bidQuick') {
      const input = $('#bidAmount');
      if (!input) return;
      const add = Number(el.dataset.add) || 0;
      const min = Number(input.getAttribute('min')) || 0;
      const amount = Math.max(min, Number(input.value) || 0) + add;
      const meP = me();
      if (meP && amount > meP.cash) {
        toast(`现金不足，最多出价 ${money(meP.cash)}。`, 'error');
        return;
      }
      input.value = String(amount);
      sendAction('game.bid', { amount });
      return;
    }
    if (act === 'passBid') {
      sfx('click');
      sendAction('game.passBid');
      return;
    }
    if (act === 'payJail') {
      sendAction('game.payJail');
      return;
    }
    if (act === 'useJailCard') {
      sendAction('game.useJailCard');
      return;
    }
    if (act === 'hostSkip') {
      if (!window.confirm('跳过当前离线玩家的回合？')) return;
      sendAction('game.hostSkip');
      return;
    }
    if (act === 'build' || act === 'sellHouse' || act === 'mortgage' || act === 'redeem') {
      const index = Number(el.dataset.index);
      const actionName = {
        build: 'game.build',
        sellHouse: 'game.sellHouse',
        mortgage: 'game.mortgage',
        redeem: 'game.redeem'
      }[act];
      sfx('click');
      await sendAction(actionName, { index });
      ui.forceModal = true;
      renderModals();
      return;
    }
    if (act === 'openBank') {
      const g = ui.state.game;
      const requested = el.dataset.mode || 'deposit';
      const auctionBank = g.phase === 'auction' && ['withdraw', 'borrow'].includes(requested);
      const access = bankAccessForMe(g);
      if (!access.all && !auctionBank) {
        toast('请先处理完当前事项，再前往银行。', 'error');
        return;
      }
      ui.bankMode = requested;
      if (auctionBank) {
        ui.manualModal = { type: 'bank' };
        ui.forceModal = true;
        renderModals();
      } else {
        openManualModal('bank');
      }
      sfx('click');
      return;
    }
    if (act === 'lobbyAdvanced') {
      ui.lobbyAdvanced = !ui.lobbyAdvanced;
      renderLobby();
      return;
    }
    if (act === 'helpSection') {
      ui.helpSection = el.dataset.section || null;
      applyHelpSection();
      return;
    }
    if (act === 'qr') {
      openManualModal('qr');
      sfx('click');
      return;
    }
    if (act === 'openChat') {
      ui.chatFocused = true;
      markChatSeen();
      openManualModal('chat');
      if (ui.state && !ui.state.game) renderLobbyTopbar();
      sfx('click');
      return;
    }
    if (act === 'chatSend') {
      sendChatText();
      return;
    }
    if (act === 'nudge') {
      const targetId = el.dataset.id;
      const now = Date.now();
      if (!targetId || now < ui.nudgeUntil) return;
      ui.nudgeUntil = now + 5000;
      updateNudgeButtons();
      const result = await sendAction('nudge', { targetId });
      if (!result.ok) {
        ui.nudgeUntil = 0;
        updateNudgeButtons();
      }
      return;
    }
    if (act === 'bankMode') {
      ui.bankMode = el.dataset.mode || 'deposit';
      ui.forceModal = true;
      renderModals();
      return;
    }
    if (act === 'bankQuick') {
      const input = $('#bankAmount');
      if (!input) return;
      const max = Number(input.max) || 0;
      const frac = Number(el.dataset.frac) || 0;
      const step = Number(input.step) || 1;
      const raw = Math.floor((max * frac) / step) * step;
      input.value = String(Math.max(0, raw));
      input.focus();
      return;
    }
    if (act === 'bankPayArrears') {
      const p = me();
      const amount = Number(p && p.arrears) || 0;
      if (!amount) return;
      const result = await sendAction('game.bankPayArrears', {});
      if (result.ok) {
        ui.forceModal = true;
        renderModals();
      }
      return;
    }
    if (act === 'bankSubmit') {
      const amount = Number(($('#bankAmount') || {}).value || 0);
      const actionMap = {
        deposit: 'game.bankDeposit',
        withdraw: 'game.bankWithdraw',
        borrow: 'game.bankBorrow',
        relief: 'game.bankRelief',
        repay: 'game.bankRepay'
      };
      const actionName = actionMap[ui.bankMode];
      if (!actionName) return;
      const result = await sendAction(actionName, { amount });
      if (result.ok) {
        ui.forceModal = true;
        renderModals();
      }
      return;
    }
    if (act === 'paymentWithdraw') {
      const input = $('#paymentWithdraw');
      const amount = Math.round(Number(input && input.value));
      if (!Number.isFinite(amount) || amount <= 0) {
        toast('请输入有效的取款金额。', 'error');
        return;
      }
      const result = await sendAction('game.bankWithdraw', { amount });
      if (result.ok) {
        ui.forceModal = true;
        renderModals();
      }
      return;
    }
    if (act === 'paymentTopUp') {
      const result = await sendAction('game.bankTopUpPayment', {});
      if (result.ok) {
        ui.forceModal = true;
        renderModals();
      }
      return;
    }
    if (act === 'debtBankWithdraw') {
      const p = me();
      if (!p || p.deposit <= 0) return;
      const result = await sendAction('game.bankWithdraw', { amount: p.deposit });
      if (result.ok) ui.forceModal = true;
      return;
    }
    if (act === 'debtBankBorrow') {
      const p = me();
      if (!p) return;
      const pending = ui.state.game.pending;
      const need = Math.max(0, pending.amount - p.cash);
      const amount = Math.min(
        p.borrowable,
        Math.max(BANK_MIN_LOAN, Math.ceil(need / BANK_STEP) * BANK_STEP)
      );
      if (amount < BANK_MIN_LOAN) return;
      const result = await sendAction('game.bankBorrow', { amount });
      if (result.ok) ui.forceModal = true;
      return;
    }
    if (act === 'tile') {
      if (isTrueSpectator()) return;
      if (decisionForState()) return;
      const index = Number(el.dataset.index);
      openManualModal('tile', { index });
      sfx('click');
      return;
    }
    if (act === 'showPlayer') {
      if (decisionForState()) return;
      pinOwnerFocus(el.dataset.id);
      openManualModal('player', { id: el.dataset.id });
      sfx('click');
      return;
    }
    if (act === 'openTrade') {
      const other = ui.state.players.find((p) => !p.bankrupt && p.id !== ui.meId);
      if (!other) {
        toast('暂无可交易对象。', 'error');
        return;
      }
      ui.tradeTargetId = other.id;
      ui.tradePrefill = null;
      openManualModal('tradeCreate');
      sfx('click');
      return;
    }
    if (act === 'tradeFromTile') {
      const g = ui.state && ui.state.game;
      const index = Number(el.dataset.index);
      const ownerId = el.dataset.owner || '';
      if (!g || !playerById(ownerId)) return;
      const otherPlayers = ui.state.players.filter((p) => !p.bankrupt && p.id !== ui.meId);
      if (!otherPlayers.length) {
        toast('暂无可交易对象。', 'error');
        return;
      }
      if (ownerId !== ui.meId) {
        ui.tradeTargetId = ownerId;
        ui.tradePrefill = { wantProps: [index], giveProps: [] };
      } else {
        ui.tradeTargetId = otherPlayers[0].id;
        ui.tradePrefill = { giveProps: [index], wantProps: [] };
      }
      openManualModal('tradeCreate');
      sfx('click');
      return;
    }
    if (act === 'tradeTarget') {
      const nextTargetId = el.dataset.id;
      if (ui.tradePrefill && Array.isArray(ui.tradePrefill.wantProps)) {
        ui.tradePrefill = {
          ...ui.tradePrefill,
          wantProps: ui.tradePrefill.wantProps.filter((index) => {
            const prop = ui.state.game && ui.state.game.properties[index];
            return prop && prop.ownerId === nextTargetId;
          })
        };
      }
      ui.tradeTargetId = nextTargetId;
      ui.forceModal = true;
      renderModals();
      return;
    }
    if (act === 'tradeSend') {
      const form = $('#modalRoot');
      const giveProps = $$('input[name="giveProps"]:checked', form).map((input) => Number(input.value));
      const wantProps = $$('input[name="wantProps"]:checked', form).map((input) => Number(input.value));
      const giveCash = Number(($('#tradeGiveCash') || {}).value || 0);
      const wantCash = Number(($('#tradeWantCash') || {}).value || 0);
      const message = ($('#tradeMessage') || {}).value || '';
      if (!giveProps.length && !wantProps.length && !giveCash && !wantCash) {
        toast('请至少选择一项交易内容。', 'error');
        return;
      }
      if (!ui.tradeTargetId) {
        toast('请选择交易对象。', 'error');
        return;
      }
      const counterId = ui.tradePrefill && ui.tradePrefill.counterId;
      const tradeAction = counterId ? 'game.tradeCounter' : 'game.tradePropose';
      const tradePayload = {
        toId: ui.tradeTargetId,
        giveProps,
        wantProps,
        giveCash,
        wantCash,
        message
      };
      if (counterId) tradePayload.id = counterId;
      const result = await sendAction(tradeAction, tradePayload);
      if (result.ok) {
        ui.manualModal = null;
        ui.tradePrefill = null;
        ui.forceModal = false;
        renderModals();
      }
      return;
    }
    if (act === 'tradeCounter') {
      const trade = ((ui.state && ui.state.game && ui.state.game.trades) || []).find((item) => item.id === el.dataset.id);
      if (!trade || trade.toId !== ui.meId) return;
      ui.tradeTargetId = trade.fromId;
      ui.tradePrefill = {
        counterId: trade.id,
        giveProps: (trade.wantProps || []).slice(),
        wantProps: (trade.giveProps || []).slice(),
        giveCash: Number(trade.wantCash) || 0,
        wantCash: Number(trade.giveCash) || 0,
        message: ''
      };
      openManualModal('tradeCreate');
      sfx('click');
      return;
    }
    if (act === 'tradeAccept') {
      await sendAction('game.tradeAccept', { id: el.dataset.id });
      return;
    }
    if (act === 'tradeReject') {
      sendAction('game.tradeReject', { id: el.dataset.id });
      return;
    }
    if (act === 'tradeCancel') {
      sendAction('game.tradeCancel', { id: el.dataset.id });
      return;
    }
    if (act === 'rentFree') {
      const targetId = el.dataset.id;
      const current = ((ui.state.game.rentFree || {})[ui.meId] || []).includes(targetId);
      const result = await sendAction('game.rentFree', { targetId, enabled: !current });
      if (!result.ok) el.checked = current;
      sfx('click');
      return;
    }
  }

  function handleKeydown(event) {
    if (event.key === 'Escape') {
      if (activeConfirm) {
        closeConfirm();
        return;
      }
      if (ui.themeOpen) {
        ui.themeOpen = false;
        renderThemePanel();
        return;
      }
      if ($('#modalRoot').firstElementChild) {
        closeModalAnimated();
        return;
      }
    }
    if ((event.key === 'Enter' || event.key === ' ') && event.target.classList && event.target.classList.contains('tile')) {
      event.preventDefault();
      event.target.click();
    }
  }

  function bindEvents() {
    document.addEventListener('click', (event) => {
      handleClick(event).catch((err) => {
        console.error(err);
        toast('操作时发生错误。', 'error');
      });
    });
    document.addEventListener('click', (event) => {
      const logCat = event.target.closest('[data-log-cat]');
      if (logCat) {
        const id = logCat.dataset.logCat;
        ui.logFilterCats = ui.logFilterCats.includes(id)
          ? ui.logFilterCats.filter((x) => x !== id)
          : Array.from(new Set([...ui.logFilterCats, id]));
        ui.logFilterOpen = true;
        renderSidebar();
        return;
      }
      if (!ui.themeOpen) return;
      if (event.target.closest('#themePanel') || event.target.closest('[data-act="theme"]')) return;
      ui.themeOpen = false;
      renderThemePanel();
    });
    document.addEventListener('input', (event) => {
      if (event.target && event.target.matches && event.target.matches('[data-chat-input]')) {
        ui.chatDraft = event.target.value;
        return;
      }
      if (event.target.closest('.modal-card') && $('#tradeReview')) updateTradeReview();
    });
    document.addEventListener('focusin', (event) => {
      if (event.target && event.target.matches && event.target.matches('[data-chat-input]')) ui.chatFocused = true;
    });
    document.addEventListener('focusout', (event) => {
      if (event.target && event.target.matches && event.target.matches('[data-chat-input]') && event.target.isConnected) {
        ui.chatFocused = false;
      }
    });
    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' || event.shiftKey) return;
      if (event.target && event.target.matches && event.target.matches('[data-chat-input]')) {
        event.preventDefault();
        sendChatText();
      }
    });
    document.addEventListener('change', (event) => {
      if (event.target.closest('.modal-card') && $('#tradeReview')) {
        updateTradeReview();
        return;
      }
      const logPlayer = event.target.closest('[data-log-player]');
      if (logPlayer) {
        const id = logPlayer.dataset.logPlayer;
        ui.logFilter = logPlayer.checked
          ? Array.from(new Set([...ui.logFilter, id]))
          : ui.logFilter.filter((x) => x !== id);
        ui.logFilterOpen = true;
        renderSidebar();
        return;
      }
      const logCat = event.target.closest('[data-log-cat]');
      if (logCat) {
        const id = logCat.dataset.logCat;
        ui.logFilterCats = ui.logFilterCats.includes(id)
          ? ui.logFilterCats.filter((x) => x !== id)
          : Array.from(new Set([...ui.logFilterCats, id]));
        ui.logFilterOpen = true;
        renderSidebar();
        return;
      }
      const input = event.target.closest('[data-setting-input]');
      if (!input) return;
      const s = ui.state;
      if (!s || s.phase !== 'lobby') return;
      const host = s.players.find((p) => p.id === s.hostId);
      if (!host || host.id !== ui.meId) return;
      const key = input.dataset.settingInput;
      let value = Number(input.value);
      if (!Number.isFinite(value)) return;
      if (key === 'bankReserve') {
        value = Math.min(BANK_RESERVE_MAX, Math.max(BANK_RESERVE_MIN, Math.round(value / BANK_RESERVE_STEP) * BANK_RESERVE_STEP));
      }
      sendAction('lobby.settings', { settings: { ...s.settings, [key]: value } });
    });
    document.addEventListener('click', (event) => {
    $$('details.topbar-more[open]').forEach((menu) => {
      if (!menu.contains(event.target)) menu.open = false;
    });
  });
  document.addEventListener('keydown', handleKeydown);
    document.addEventListener('pointerdown', (event) => {
      const target = event.target && event.target.closest ? event.target : null;
      if (!target) return;
      if (!target.closest('#sidebar [data-log-body]')) return;
      if (ui.tab === 'chat') return;
      ui.sidebarPointerDown = true;
      ui.sidebarPointerGrace = false;
      if (ui.sidebarGraceTimer) {
        clearTimeout(ui.sidebarGraceTimer);
        ui.sidebarGraceTimer = null;
      }
    });
    const releaseSidebarPointer = () => {
      if (!ui.sidebarPointerDown) return;
      ui.sidebarPointerDown = false;
      ui.sidebarPointerGrace = true;
      if (ui.sidebarGraceTimer) clearTimeout(ui.sidebarGraceTimer);
      ui.sidebarGraceTimer = setTimeout(() => {
        ui.sidebarGraceTimer = null;
        ui.sidebarPointerGrace = false;
        if (ui.sidebarRenderQueued && ui.state && ui.state.game) renderSidebar();
      }, 180);
    };
    window.addEventListener('pointerup', releaseSidebarPointer);
    window.addEventListener('pointercancel', releaseSidebarPointer);
    window.addEventListener('blur', releaseSidebarPointer);
    document.addEventListener('click', () => {
      if (!ui.sidebarPointerGrace) return;
      ui.sidebarPointerGrace = false;
      if (ui.sidebarGraceTimer) {
        clearTimeout(ui.sidebarGraceTimer);
        ui.sidebarGraceTimer = null;
      }
      if (ui.sidebarRenderQueued) {
        setTimeout(() => {
          if (ui.sidebarRenderQueued && ui.state && ui.state.game) renderSidebar();
        }, 0);
      }
    }, true);
    document.addEventListener('scroll', (event) => {
      const target = event.target;
      if (target && target.matches && (target.matches('#sidebar [data-log-body]') || target.matches('#sidebar .chat-list'))) updateSideJumpButton();
    }, true);
    document.addEventListener('pointerover', (event) => {
      if (event.pointerType === 'touch' || event.pointerType === 'pen') return;
      if (!ui.state || !ui.state.game) return;
      const row = event.target && event.target.closest ? event.target.closest('.player-row') : null;
      if (!row) return;
      if (ui.focusOwnerId === row.dataset.id) return;
      if (ui.focusPreviewId === row.dataset.id) return;
      ui.focusPreviewId = row.dataset.id;
      applyOwnerFocus();
    });
    document.addEventListener('pointerout', (event) => {
      if (event.pointerType === 'touch' || event.pointerType === 'pen') return;
      const row = event.target && event.target.closest ? event.target.closest('.player-row') : null;
      if (!row) return;
      if (event.relatedTarget && row.contains(event.relatedTarget)) return;
      if (ui.focusPreviewId !== row.dataset.id) return;
      ui.focusPreviewId = null;
      applyOwnerFocus();
    });
    setInterval(updateTurnCountdown, 500);
    window.addEventListener('resize', () => {
      if (ui.state && ui.state.phase !== 'lobby') applyBoardScale();
    });
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', () => {
        if (ui.state && ui.state.phase !== 'lobby') applyBoardScale();
      });
    }
    document.addEventListener('visibilitychange', () => {
      document.documentElement.classList.toggle('motion-paused', document.hidden);
    });
    document.addEventListener('fullscreenchange', () => {
      if (ui.state && ui.state.phase !== 'lobby') {
        renderFocusBar();
        applyBoardScale();
      }
    });
    window.addEventListener('resize', () => {
      if (ui.focus) applyBoardScale();
    });

    $('#btnCreate').addEventListener('click', onCreate);
    $('#btnJoin').addEventListener('click', () => onJoin(false));
    $('#btnSpectate').addEventListener('click', () => onJoin(true));
    ['#createName', '#joinName', '#joinCode'].forEach((selector) => {
      const input = $(selector);
      input.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') {
          if (selector === '#joinCode' || selector === '#joinName') onJoin();
          else onCreate();
        }
      });
    });
    $('#joinCode').addEventListener('input', () => {
      $('#joinCode').value = cleanRoomCode($('#joinCode').value);
    });
    $$('[data-entry-access]').forEach((btn) => {
      btn.addEventListener('click', () => setEntryAccess(btn.dataset.entryAccess));
    });
    const createPasswordInput = $('#createPassword');
    if (createPasswordInput) {
      createPasswordInput.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') onCreate();
      });
    }
    const pwdInput = $('#pwdInput');
    if (pwdInput) {
      pwdInput.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') {
          event.preventDefault();
          submitPasswordJoin();
        }
      });
    }
  }

  /* ------------------------------------------------------------------ */
  /* 启动                                                               */
  /* ------------------------------------------------------------------ */

  async function init() {
    ui.sound = loadJSON(SOUND_KEY);
    if (ui.sound === null) ui.sound = true;
    const savedTheme = loadJSON(THEME_KEY);
    applyTheme(savedTheme || document.documentElement.dataset.theme || 'daylight', false);
    applyContrast(loadJSON(CONTRAST_KEY) === true, false);
    bindEvents();
    prefillFromURL();
    await loadLanInfo();
    const urlParams = new URLSearchParams(window.location.search);
    const urlToken = urlParams.get('token');
    const urlCode = cleanRoomCode(urlParams.get('room'));
    const saved = loadJSON(SESSION_KEY);
    let session = null;
    if (urlToken && urlCode) {
      session = { code: urlCode, token: urlToken, playerId: null };
      saveJSON(SESSION_KEY, session);
    } else if (saved && saved.code && saved.token) {
      // 点击了新房间的邀请链接时，不要自动回到旧房间。
      if (!urlCode || urlCode === saved.code) session = saved;
    }
    if (session) {
      setLandingError('正在恢复上次牌局…');
      const ok = await resumeSession(session.code, session.token, session.playerId);
      if (ok) {
        setLandingError('');
        const clean = new URL(window.location.href);
        clean.searchParams.delete('token');
        clean.searchParams.set('room', session.code);
        window.history.replaceState({}, '', clean);
      }
    }
    render();
  }

  init();
})();
