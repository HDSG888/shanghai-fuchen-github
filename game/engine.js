'use strict';

const D = require('../public/data.js');

const {
  BOARD,
  BOARDS,
  BOARD_PRESETS,
  GROUPS,
  STATION_RENTS,
  UTILITY_MULTIPLIERS,
  RENT_MULTIPLIERS,
  LEVEL_NAMES,
  MAX_LEVEL,
  JAIL_BAIL,
  GO_BONUS,
  AUCTION_MIN,
  AUCTION_STEP,
  UTILITY_INCOME,
  FREE_PARKING_BASE,
  BANK_RESERVE_MIN,
  BANK_RESERVE_MAX,
  BANK_RESERVE_STEP,
  BANK_MAX_LOAN,
  BANK_MIN_LOAN,
  BANK_STEP,
  CHANCE_CARDS,
  FATE_CARDS,
  getGroupTiles,
  getBuildCost,
  getMortgageValue,
  getRedeemCost
} = D;

class GameError extends Error {
  constructor(message, code) {
    super(message);
    this.name = 'GameError';
    this.code = code || 'BAD_ACTION';
  }
}

const fail = (message, code) => {
  throw new GameError(message, code);
};

const DEFAULT_SETTINGS = Object.freeze({
  startingCash: 15000,
  winMode: 'survival',
  roundLimit: 30,
  turnSeconds: 0,
  boardSize: 'large',
  buildRule: 'landing',
  jailRounds: 1,
  bankReserve: 250000,
  aiSpeed: 'standard',
  rentFreeEnabled: true
});

function normalizeSettings(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const startingCash = [12000, 15000, 20000, 30000].includes(Number(src.startingCash))
    ? Number(src.startingCash)
    : DEFAULT_SETTINGS.startingCash;
  const winMode = src.winMode === 'rounds' ? 'rounds' : 'survival';
  const roundLimit = [20, 30, 50, 80].includes(Number(src.roundLimit))
    ? Number(src.roundLimit)
    : DEFAULT_SETTINGS.roundLimit;
  const turnSeconds = [0, 45, 60, 90].includes(Number(src.turnSeconds))
    ? Number(src.turnSeconds)
    : DEFAULT_SETTINGS.turnSeconds;
  const boardSize = ['small', 'medium', 'large'].includes(src.boardSize)
    ? src.boardSize
    : DEFAULT_SETTINGS.boardSize;
  const buildRule = ['balanced', 'landing'].includes(src.buildRule)
    ? src.buildRule
    : DEFAULT_SETTINGS.buildRule;
  const jailRounds = [1, 2, 3].includes(Number(src.jailRounds))
    ? Number(src.jailRounds)
    : DEFAULT_SETTINGS.jailRounds;
  const aiSpeed = ['fast', 'standard', 'realistic'].includes(src.aiSpeed) ? src.aiSpeed : DEFAULT_SETTINGS.aiSpeed;
  const rentFreeEnabled = src.rentFreeEnabled !== false && src.rentFreeEnabled !== 'off' && src.rentFreeEnabled !== 'false';
  const preset = BOARD_PRESETS[boardSize];
  const rawBank = Number(src.bankReserve);
  const bankReserve = Math.min(
    BANK_RESERVE_MAX,
    Math.max(
      BANK_RESERVE_MIN,
      Math.round((Number.isFinite(rawBank) ? rawBank : preset.bankReserve) / BANK_RESERVE_STEP) * BANK_RESERVE_STEP
    )
  );
  return { startingCash, winMode, roundLimit, turnSeconds, boardSize, buildRule, jailRounds, bankReserve, aiSpeed, rentFreeEnabled };
}

function activePlayers(game) {
  return game.players.filter((p) => !p.bankrupt).sort((a, b) => a.seat - b.seat);
}

function playerById(game, id) {
  return game.players.find((p) => p.id === id) || null;
}

function currentPlayer(game) {
  return playerById(game, game.turn.playerId);
}

function createGame(options, rng) {
  const random = typeof rng === 'function' ? rng : Math.random;
  const players = (options.players || []).map((p, index) => ({
    id: p.id,
    name: String(p.name || `玩家${index + 1}`).slice(0, 16),
    seat: Number.isInteger(p.seat) ? p.seat : index,
    iconId: p.iconId || null,
    color: p.color || '#c8a45d',
    emoji: p.emoji || '●',
    cash: 0,
    deposit: 0,
    loan: 0,
    relief: 0,
    arrears: 0,
    arrearsBase: 0,
    reliefUsed: false,
    position: 0,
    inJail: false,
    jailTurns: 0,
    skipNextRoll: false,
    getOutCards: 0,
    outCardDecks: [],
    bankrupt: false,
    eliminatedAt: null,
    stats: {
      rentPaid: 0,
      rentEarned: 0,
      bought: 0,
      built: 0,
      trades: 0,
      utilityIncome: 0,
      depositInterest: 0,
      loanInterest: 0,
      auctionsWon: 0,
      maxRentEarned: 0,
      maxRentPaid: 0,
      loansTaken: 0,
      reliefTaken: 0,
      peakDebt: 0
    }
  }));

  const settings = normalizeSettings(options.settings);
  const preset = BOARD_PRESETS[settings.boardSize];
  if (players.length < 2 || players.length > preset.maxPlayers) {
    fail(`${preset.name}需要 2 到 ${preset.maxPlayers} 名玩家。`, 'PLAYER_COUNT');
  }
  const board = BOARDS[settings.boardSize] || BOARD;
  players.forEach((p) => {
    p.cash = settings.startingCash;
  });

  const properties = {};
  board.forEach((tile) => {
    if (tile.type === 'property' || tile.type === 'station' || tile.type === 'utility') {
      properties[tile.i] = { ownerId: null, level: 0, mortgaged: false, bankOwned: false };
    }
  });

  const game = {
    players,
    board,
    properties,
    settings,
    phase: 'awaitRoll',
    round: 1,
    turnCount: 0,
    freeParkingPot: FREE_PARKING_BASE,
    bank: { reserve: settings.bankReserve },
    turn: {
      playerId: players[0].id,
      dice: [0, 0],
      doubleCount: 0,
      hasRolled: false,
      extraRoll: false,
      skipRoll: false,
      landingUpgradeOffered: false,
      manualBuildUsed: false,
      startedAt: Date.now()
    },
    lastDice: [0, 0],
    lastRollSeq: 0,
    log: [],
    logSeq: 0,
    pending: null,
    auction: null,
    trades: [],
    tradeSeq: 0,
    rentFree: {},
   
    winnerId: null,
    bankWon: false,
    ranking: [],
    endReason: null,
    chanceDeck: shuffle(CHANCE_CARDS.slice(), random),
    fateDeck: shuffle(FATE_CARDS.slice(), random),
    startedAt: Date.now(),
    endedAt: null
  };

  addLog(game, 'system', `游戏开始，${BOARD_PRESETS[settings.boardSize].name}（${board.length} 格 / ${BOARD_PRESETS[settings.boardSize].cityCount} 处地产），共 ${players.length} 位玩家，每人初始资金 ¥${settings.startingCash.toLocaleString('zh-CN')}，银行准备金 ¥${settings.bankReserve.toLocaleString('zh-CN')}。`);
  addLog(game, 'turn', `第 1 轮开始，由 ${players[0].name} 先行。`);
  return game;
}

function shuffle(items, rng) {
  const arr = items.slice();
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function addLog(game, type, text, meta) {
  const cats = new Set();
  if (meta && Array.isArray(meta.cats)) meta.cats.forEach((cat) => cats.add(cat));
  if (meta && meta.cat) cats.add(meta.cat);
  if (game.logContext) cats.add(game.logContext);
  if (type) cats.add(type);
  game.logSeq += 1;
  const entry = {
    id: game.logSeq,
    ts: Date.now(),
    type: type || 'info',
    text,
    cats: Array.from(cats)
  };
  if (meta && Number.isInteger(meta.tileIndex)) entry.tileIndex = meta.tileIndex;
  if (meta && meta.playerId) entry.playerId = meta.playerId;
  if (meta && meta.fx) entry.fx = meta.fx;
  game.log.push(entry);
  if (game.log.length > 180) game.log.splice(0, game.log.length - 180);
}

function formatMoney(value) {
  return `¥${Math.round(value).toLocaleString('zh-CN')}`;
}

function totalAssets(game, player) {
  let total = player.cash + (player.deposit || 0) - (player.loan || 0) - (player.relief || 0) - (player.arrears || 0);
  Object.keys(game.properties).forEach((key) => {
    const prop = game.properties[key];
    if (prop.ownerId !== player.id) return;
    const tile = game.board[Number(key)];
    if (prop.mortgaged) total += getMortgageValue(tile);
    else total += tile.price + prop.level * getBuildCost(tile);
  });
  return total;
}

function bankLiquidity(game) {
  const deposits = game.players.reduce((sum, p) => sum + (p.deposit || 0), 0);
  const loans = game.players.reduce((sum, p) => sum + (p.loan || 0) + (p.relief || 0), 0);
  return Math.max(0, game.bank.reserve + deposits - loans);
}

const LOAN_TIERS = [
  { limit: 20000, rate: 0.02 },
  { limit: 50000, rate: 0.03 },
  { limit: Infinity, rate: 0.045 }
];
const LOAN_OVERDUE_RATE = 0.05;
const RELIEF_RATE = 0.02;
const RELIEF_MAX = 30000;

function loanInterestFor(balance, overdue) {
  if (!balance || balance <= 0) return 0;
  if (overdue) return roundUp(balance * LOAN_OVERDUE_RATE);
  let remaining = balance;
  let prev = 0;
  let fee = 0;
  for (const tier of LOAN_TIERS) {
    const width = tier.limit === Infinity ? remaining : Math.max(0, Math.min(remaining, tier.limit - prev));
    fee += width * tier.rate;
    remaining -= width;
    prev = tier.limit;
    if (remaining <= 0) break;
  }
  return roundUp(fee);
}

function loanRateFor(balance, overdue) {
  if (!balance || balance <= 0) return 0;
  if (overdue) return LOAN_OVERDUE_RATE;
  return loanInterestFor(balance, false) / balance;
}

function loanCeiling(game) {
  const bankCap = Math.floor((game.bank.reserve * 0.4) / BANK_STEP) * BANK_STEP;
  return Math.max(0, Math.min(BANK_MAX_LOAN, bankCap));
}

function loanCapacity(game, player) {
  if (!player || player.bankrupt || (player.arrears || 0) > 0) return 0;
  const base = Math.max(0, totalAssets(game, player));
  const assetCap = Math.max(60000, Math.floor((base * 0.75) / BANK_STEP) * BANK_STEP);
  const maxLoan = Math.min(loanCeiling(game), assetCap);
  return Math.max(0, maxLoan - (player.loan || 0));
}

function availableBorrow(game, player) {
  return Math.min(loanCapacity(game, player), Math.floor(bankLiquidity(game) / BANK_STEP) * BANK_STEP);
}

function roundQuarter(value) {
  return Math.round(value * 400) / 400;
}

function reliefEligible(game, player) {
  if (!player || player.bankrupt || player.reliefUsed || (player.arrears || 0) > 0) return false;
  const active = activePlayers(game);
  if (active.length <= 1) return false;
  const values = active.map((p) => totalAssets(game, p));
  const lowest = Math.min(...values);
  return totalAssets(game, player) === lowest && values.filter((v) => v === lowest).length === 1;
}

function reliefCapacity(game, player) {
  if (!reliefEligible(game, player)) return 0;
  return Math.max(0, Math.min(RELIEF_MAX, game.bank.reserve));
}

function bankRates(game) {
  const deposits = game.players.reduce((sum, p) => sum + (p.deposit || 0), 0);
  const loans = game.players.reduce((sum, p) => sum + (p.loan || 0), 0);
  const supply = deposits + game.bank.reserve * 0.15;
  const utilization = supply > 0 ? loans / supply : 0;
  const depositRelief = Math.min(1, deposits / 40000);
  let depositRate = 0.02 - 0.0125 * depositRelief;
  depositRate = Math.min(0.02, Math.max(0.0075, roundQuarter(depositRate)));
  const loanRate = LOAN_TIERS[2].rate;
  let note = '贷款按阶梯计息：2 万以内 2%，2–5 万 3%，5 万以上 4.5%；欠息按 5% 单利计罚。';
  if (deposits < 10000) note = '存款偏少，银行提高存款利率吸储；贷款按 2% / 3% / 4.5% 阶梯计息。';
  else if (deposits >= 40000) note = '存款充裕，银行下调存款利率；贷款按 2% / 3% / 4.5% 阶梯计息。';
  else if (deposits >= 20000) note = '存款稳步增长，存款利率温和下调；贷款按阶梯计息。';
  return {
    depositRate,
    loanRate,
    loanLabel: '2–4.5%',
    loanTiers: LOAN_TIERS,
    overdueRate: LOAN_OVERDUE_RATE,
    reliefRate: RELIEF_RATE,
    maxLoan: BANK_MAX_LOAN,
    deposits,
    loans,
    supply,
    utilization,
    liquidity: bankLiquidity(game),
    note
  };
}

function formatRate(rate) {
  return `${(rate * 100).toFixed(2).replace(/\.?0+$/, '')}%`;
}

function canBuildProperty(game, player, tile) {
  if (!tile || tile.type !== 'property') return { ok: false, reason: '这里不能建造。' };
  const prop = game.properties[tile.i];
  if (!prop || prop.ownerId !== player.id) return { ok: false, reason: '这不是你的地产。' };
  if (prop.mortgaged) return { ok: false, reason: '抵押中的地产不能建造。' };
  if (tradePropertyActive(game, tile.i)) return { ok: false, reason: '这块地正在交易邀请中，暂时不能建造。' };
  if (prop.level >= MAX_LEVEL) return { ok: false, reason: '已经达到最高等级。' };
  const ownedGroup = game.board.filter((t) => t.group === tile.group)
    .map((t) => game.properties[t.i])
    .filter((p) => p.ownerId === player.id);
  const minOwnedLevel = Math.min(...ownedGroup.map((p) => p.level));
  if (game.settings.buildRule !== 'landing' && ownedGroup.length > 1 && prop.level > minOwnedLevel) {
    return { ok: false, reason: '同组已拥有地产需要均衡建造，请先升级等级较低的地产。' };
  }
  const cost = getBuildCost(tile);
  if (player.cash < cost) return { ok: false, reason: `建造需要 ${formatMoney(cost)}。` };
  return { ok: true, cost };
}

function ownsFullGroup(game, ownerId, groupKey) {
  const tiles = getGroupTiles(groupKey, game.board);
  if (!tiles.length) return false;
  return tiles.every((tile) => {
    const prop = game.properties[tile.i];
    return prop && prop.ownerId === ownerId;
  });
}

function groupAllUnmortgaged(game, groupKey) {
  return getGroupTiles(groupKey, game.board).every((tile) => !game.properties[tile.i].mortgaged);
}

function groupLevels(game, groupKey) {
  return getGroupTiles(groupKey, game.board).map((tile) => game.properties[tile.i].level);
}

function ownedTilesOfType(game, ownerId, type) {
  return game.board.filter((tile) => {
    if (tile.type !== type) return false;
    const prop = game.properties[tile.i];
    return prop && prop.ownerId === ownerId;
  });
}

function calcRent(game, tile, owner, options) {
  const prop = game.properties[tile.i];
  if (!prop || prop.mortgaged) return 0;
  const doubleCardRent = Boolean(options && options.rentMultiplier && options.rentMultiplier > 1);
  const mult = doubleCardRent ? options.rentMultiplier : 1;

  if (tile.type === 'station') {
    const count = ownedTilesOfType(game, owner.id, 'station').length;
    return STATION_RENTS[Math.max(0, Math.min(STATION_RENTS.length - 1, count - 1))] * mult;
  }
  if (tile.type === 'utility') {
    const count = ownedTilesOfType(game, owner.id, 'utility').length;
    const diceTotal = (game.turn.dice[0] || 0) + (game.turn.dice[1] || 0) || 7;
    const factor = count >= 2 ? UTILITY_MULTIPLIERS.both : UTILITY_MULTIPLIERS.one;
    return diceTotal * factor * mult;
  }

  const base = tile.rent;
  if (prop.level > 0) {
    return base * RENT_MULTIPLIERS[Math.min(prop.level, RENT_MULTIPLIERS.length - 1)];
  }
  const full =
    ownsFullGroup(game, owner.id, tile.group) &&
    groupAllUnmortgaged(game, tile.group);
  return base * (full ? 2 : 1) * mult;
}

function rentTable(tile, level, fullSet) {
  if (!tile || tile.type !== 'property') return [];
  return RENT_MULTIPLIERS.map((multiplier, index) => {
    const base = tile.rent * (index === 0 && fullSet ? 2 : 1);
    return { level: index, name: LEVEL_NAMES[index], rent: base * multiplier };
  });
}

function requirePlayer(game, playerId) {
  const player = playerById(game, playerId);
  if (!player) fail('玩家不存在。', 'NO_PLAYER');
  return player;
}

function requireCurrent(game, playerId) {
  const player = requirePlayer(game, playerId);
  if (game.phase === 'ended') fail('游戏已经结束。', 'GAME_OVER');
  if (game.turn.playerId !== playerId) fail('现在不是你的回合。', 'NOT_YOUR_TURN');
  if (player.bankrupt) fail('你已经被淘汰。', 'BANKRUPT');
  return player;
}

function requireNoDecision(game) {
  if (game.pending) fail('请先处理当前事项。', 'PENDING_ACTION');
  if (game.auction) fail('拍卖正在进行。', 'AUCTION_ACTIVE');
}

function movePlayer(game, player, steps) {
  const old = player.position;
  const raw = old + steps;
  const passedGo = steps > 0 && raw >= game.board.length;
  player.position = ((raw % game.board.length) + game.board.length) % game.board.length;
  if (passedGo) {
    player.cash += GO_BONUS;
    addLog(game, 'money', `${player.name} 经过起点，领取 ${formatMoney(GO_BONUS)}。`);
  }
  return { passedGo, from: old, to: player.position };
}

function moveTo(game, player, target, collectGo) {
  const normalized = ((target % game.board.length) + game.board.length) % game.board.length;
  const old = player.position;
  if (collectGo && normalized <= old && old !== normalized) {
    player.cash += GO_BONUS;
    addLog(game, 'money', `${player.name} 经过起点，领取 ${formatMoney(GO_BONUS)}。`);
  }
  player.position = normalized;
  return { passedGo: collectGo && normalized <= old && old !== normalized, from: old, to: normalized };
}

function sendToJail(game, player, reason) {
  const jail = game.board.find((tile) => tile.type === 'jail');
  player.position = jail ? jail.i : 0;
  player.inJail = true;
  player.jailTurns = 0;
  game.turn.extraRoll = false;
  game.turn.doubleCount = 0;
  game.phase = 'awaitEnd';
  addLog(game, 'jail', `${player.name} ${reason || '被送进监狱'}。`);
}

function chargePlayer(game, player, amount, creditorId, reason, options) {
  const opts = options || {};
  const value = Math.max(0, Math.round(amount));
  if (value === 0) return 'paid';
  const creditor = creditorId ? playerById(game, creditorId) : null;
  if (player.cash >= value) {
    player.cash -= value;
    player.stats.rentPaid = (player.stats.rentPaid || 0) + value;
    player.stats.maxRentPaid = Math.max(player.stats.maxRentPaid || 0, value);
    if (creditor) {
      creditor.cash += value;
      creditor.stats.rentEarned = (creditor.stats.rentEarned || 0) + value;
      creditor.stats.maxRentEarned = Math.max(creditor.stats.maxRentEarned || 0, value);
      if (!opts.silent) addLog(game, 'rent', `${player.name} 向 ${creditor.name} 支付 ${formatMoney(value)}${reason ? `（${reason}）` : ''}。`);
    } else if (!opts.silent) {
      addLog(game, 'money', `${player.name} 支付 ${formatMoney(value)}${reason ? `（${reason}）` : ''}。`);
    }
    if (opts.pot) {
      game.freeParkingPot += value;
      addLog(game, 'pot', `${formatMoney(value)} 进入免费停车奖池，当前奖池 ${formatMoney(game.freeParkingPot)}。`);
    }
    return 'paid';
  }

  game.pending = {
    type: 'debt',
    debtorId: player.id,
    creditorId: creditor ? creditor.id : null,
    amount: value,
    reason: reason || '应付款项',
    pot: Boolean(opts.pot)
  };
  game.phase = 'debt';
  addLog(
    game,
    'danger',
    `${player.name} 现金不足，需要支付 ${formatMoney(value)}${creditor ? ` 给 ${creditor.name}` : ''}，请变卖资产或宣布破产。`
  );
  return 'debt';
}

function grantMoney(game, player, amount, reason) {
  player.cash += amount;
  addLog(game, 'money', `${player.name} 获得 ${formatMoney(amount)}${reason ? `（${reason}）` : ''}。`);
}

function drawCard(game, player, deckName) {
  const deck = deckName === 'chance' ? game.chanceDeck : game.fateDeck;
  if (!deck.length) {
    deck.push(...shuffle((deckName === 'chance' ? CHANCE_CARDS : FATE_CARDS).slice(), Math.random));
  }
  const card = deck.shift();
  game.pending = {
    type: 'card',
    playerId: player.id,
    card,
    deck: deckName,
    revealed: false
  };
  game.phase = 'card';
  game.logContext = 'card';
  addLog(game, 'card', `${player.name} 抽到一张${deckName === 'chance' ? '机会' : '命运'}卡。`);
}

function resolveLanding(game, player, options) {
  const opts = options || {};
  const tile = game.board[player.position];

  if (tile.type === 'property' || tile.type === 'station' || tile.type === 'utility') {
    const prop = game.properties[tile.i];
    if (!prop.ownerId) {
      game.pending = {
        type: 'purchase',
        playerId: player.id,
        tileIndex: tile.i,
        price: tile.price,
        canBuy: player.cash >= tile.price
      };
      game.phase = 'purchase';
      return;
    }
    if (prop.ownerId === player.id) {
      if (tile.type === 'property' && !prop.mortgaged && prop.level < MAX_LEVEL) {
        if (game.settings.buildRule === 'landing') {
          if (game.turn.landingUpgradeOffered) {
            addLog(game, 'info', `${player.name} 本回合已经使用过落地升级，再次回到「${tile.name}」。`);
            return;
          }
          const check = canBuildProperty(game, player, tile);
          if (check.ok) {
            const affordable = Math.floor(player.cash / check.cost);
            const levelsAvailable = Math.min(2, MAX_LEVEL - prop.level, affordable);
            if (levelsAvailable > 0) {
              game.pending = {
                type: 'upgrade',
                playerId: player.id,
                tileIndex: tile.i,
                cost: check.cost,
                nextLevel: prop.level + 1,
                levelsAvailable,
                landing: true
              };
              game.phase = 'upgrade';
              game.turn.landingUpgradeOffered = true;
              addLog(game, 'build', `${player.name} 回到自己的「${tile.name}」，可以升 1–${levelsAvailable} 级。`);
              return;
            }
          }
          addLog(game, 'info', `${player.name} 回到「${tile.name}」，当前无法升级。`);
          return;
        }
        const check = canBuildProperty(game, player, tile);
        if (check.ok) {
          game.pending = {
            type: 'upgrade',
            playerId: player.id,
            tileIndex: tile.i,
            cost: check.cost,
            nextLevel: prop.level + 1
          };
          game.phase = 'upgrade';
          addLog(game, 'build', `${player.name} 回到自己的「${tile.name}」，可以加盖${LEVEL_NAMES[prop.level + 1]}。`);
          return;
        }
        addLog(game, 'info', `${player.name} 回到「${tile.name}」；${check.reason}`);
        return;
      }
      addLog(game, 'info', `${player.name} 回到了自己的「${tile.name}」。`);
      return;
    }
    const owner = playerById(game, prop.ownerId);
    if (!owner || owner.bankrupt) return;
    if (prop.mortgaged) {
      addLog(game, 'info', `「${tile.name}」已抵押，本次免租。`);
      return;
    }
    const rent = calcRent(game, tile, owner, opts);
    if (rent <= 0) return;
    if (game.settings.rentFreeEnabled !== false && game.players.length >= 3 && rentFreeIncludes(game, owner.id, player.id)) {
      addLog(game, 'rentfree', `${player.name} 落在 ${owner.name} 的「${tile.name}」，${owner.name} 对 ${player.name} 免租，免付 ${formatMoney(rent)}。`, {
        cat: 'rent',
        playerId: owner.id,
        tileIndex: tile.i
      });
      return;
    }
    game.pending = {
      type: 'rent',
      playerId: player.id,
      creditorId: owner.id,
      amount: rent,
      tileIndex: tile.i,
      reason: `「${tile.name}」租金`
    };
    game.phase = 'rent';
    return;
  }

  if (tile.type === 'tax') {
    const rate = Number(tile.taxRate) > 0 ? Number(tile.taxRate) : 0.05;
    const taxable = Math.max(0, totalAssets(game, player));
    const tax = Math.round(taxable * rate);
    addLog(game, 'tax', `${player.name} 按总资产 ${Math.round(rate * 100)}% 缴纳${tile.name} ${formatMoney(tax)}（当前总资产 ${formatMoney(taxable)}）。`);
    chargePlayer(game, player, tax, null, tile.name, { pot: true });
    return;
  }

  if (tile.type === 'chance') {
    drawCard(game, player, 'chance');
    return;
  }

  if (tile.type === 'fate') {
    drawCard(game, player, 'fate');
    return;
  }

  if (tile.type === 'free') {
    player.skipNextRoll = true;
    const pot = Math.max(FREE_PARKING_BASE, game.freeParkingPot);
    game.freeParkingPot = FREE_PARKING_BASE;
    grantMoney(game, player, pot, '免费停车奖池');
    addLog(game, 'pot', `${player.name} 领取免费停车奖池 ${formatMoney(pot)}，底池重置为 ${formatMoney(FREE_PARKING_BASE)}。`);
    return;
  }

  if (tile.type === 'gotojail') {
    sendToJail(game, player, '踩到「入狱」格');
    return;
  }

  if (tile.type === 'jail') {
    addLog(game, 'info', `${player.name} 路过监狱探监。`);
    return;
  }

  if (tile.type === 'go') {
    addLog(game, 'info', `${player.name} 停在起点。`);
  }
}

function finishAction(game) {
  if (game.phase === 'ended') return;
  if (game.pending || game.auction) return;
  const player = currentPlayer(game);
  if (!player) return;
  game.phase = game.turn.extraRoll && !player.inJail ? 'awaitRoll' : 'awaitEnd';
}

function checkActive(game) {
  if (game.phase === 'ended') return true;
  const active = activePlayers(game);
  if (active.length <= 1) {
    endGame(game, 'sole', active[0] || null);
    return true;
  }
  return false;
}

function endGame(game, reason, preferredWinner) {
  if (game.phase === 'ended') return;
  game.phase = 'ended';
  game.pending = null;
  game.auction = null;
  game.trades = [];
  game.turn.extraRoll = false;
  game.endedAt = Date.now();

  const active = activePlayers(game);
  let winner = preferredWinner || null;
  if (!winner) {
    if (active.length === 1) winner = active[0];
    else if (active.length > 1) {
      winner = active.slice().sort((a, b) => {
        const diff = totalAssets(game, b) - totalAssets(game, a);
        return diff !== 0 ? diff : b.cash - a.cash;
      })[0];
    } else {
      winner = game.players[0] || null;
    }
  }

  const bankWon = Boolean(winner && totalAssets(game, winner) < 0);
  game.bankWon = bankWon;
  game.winnerId = bankWon ? null : (winner ? winner.id : null);
  game.endReason = reason;
  const ranking = game.players.slice().sort((a, b) => {
    if (a.id === game.winnerId) return -1;
    if (b.id === game.winnerId) return 1;
    if (a.bankrupt !== b.bankrupt) return a.bankrupt ? 1 : -1;
    if (a.bankrupt && b.bankrupt) {
      return (b.eliminatedAt || 0) - (a.eliminatedAt || 0);
    }
    const diff = totalAssets(game, b) - totalAssets(game, a);
    return diff !== 0 ? diff : b.cash - a.cash;
  });
  game.ranking = ranking.map((p) => p.id);
  if (bankWon) {
    addLog(game, 'win', `银行接管本局：${winner.name} 终局净资产为 ${formatMoney(totalAssets(game, winner))}，资不抵债。`);
    addLog(game, 'bank', '银行完成终局结算，成为本局最终赢家。');
  } else if (winner) {
    addLog(game, 'win', `${winner.name} 赢得了本局「商海浮沉」！`);
  } else {
    addLog(game, 'win', '游戏结束。');
  }
}

function roundDown(value) {
  return Math.floor(value / 10) * 10;
}

function roundUp(value) {
  return Math.ceil(value / 10) * 10;
}

function processRoundStartEconomy(game) {
  const active = activePlayers(game);
  const rates = bankRates(game);
  addLog(
    game,
    'bank',
    `本轮银行利率：存款 ${formatRate(rates.depositRate)}、贷款 ${formatRate(rates.loanRate)}（存款池 ${formatMoney(rates.deposits)}）。`
  );
  active.forEach((player) => {
    if (player.deposit > 0) {
      const interest = roundDown(player.deposit * rates.depositRate);
      if (interest > 0) {
        player.deposit += interest;
        player.stats.depositInterest += interest;
        game.bank.reserve -= interest;
        addLog(game, 'bank', `${player.name} 的存款产生利息 ${formatMoney(interest)}，存款增至 ${formatMoney(player.deposit)}。`);
      }
    }
    const utilities = ownedTilesOfType(game, player.id, 'utility')
      .filter((tile) => !game.properties[tile.i].mortgaged);
    if (utilities.length) {
      const income = utilities.length * UTILITY_INCOME;
      player.cash += income;
      player.stats.utilityIncome += income;
      addLog(
        game,
        'utility',
        `${player.name} 的 ${utilities.length} 处公用事业本轮收益 ${formatMoney(income)}（每处 ${formatMoney(UTILITY_INCOME)}）。`
      );
    }
  });
}

function addArrears(player, amount) {
  const value = Math.max(0, Math.round(amount));
  if (!value) return;
  player.arrears = (player.arrears || 0) + value;
  player.arrearsBase = (player.arrearsBase || 0) + value;
}

function endTurnDue(player) {
  if (!player || player.bankrupt) return 0;
  const arrearsPenalty = (player.arrears || 0) > 0
    ? roundUp((player.arrearsBase || player.arrears || 0) * LOAN_OVERDUE_RATE)
    : 0;
  const loanInterest = loanInterestFor(player.loan || 0, false);
  const reliefInterest = roundUp((player.relief || 0) * RELIEF_RATE);
  return arrearsPenalty + loanInterest + reliefInterest;
}

function processPlayerDebtSettlement(game, player) {
  if (!player || player.bankrupt) return;
  if ((player.arrears || 0) > 0) {
    const base = Math.max(0, player.arrearsBase || 0) || player.arrears;
    const penalty = roundUp(base * LOAN_OVERDUE_RATE);
    if (penalty > 0) {
      player.arrears += penalty;
      player.stats.loanInterest += penalty;
      addLog(game, 'danger', `${player.name} 的欠息按 5% 单利计罚 ${formatMoney(penalty)}，欠息增至 ${formatMoney(player.arrears)}。`);
    }
  }
  const normalInterest = loanInterestFor(player.loan, false);
  const reliefInterest = roundUp((player.relief || 0) * RELIEF_RATE);
  const interest = normalInterest + reliefInterest;
  if (interest > 0) {
    let left = interest;
    const cashPaid = Math.min(player.cash, left);
    player.cash -= cashPaid;
    left -= cashPaid;
    let depositPaid = 0;
    if (left > 0) {
      depositPaid = Math.min(player.deposit, left);
      player.deposit -= depositPaid;
      left -= depositPaid;
    }
    if (left > 0) {
      addArrears(player, left);
      addLog(game, 'danger', `${player.name} 的贷款/救济贷利息 ${formatMoney(interest)}，现金与存款不足，新增欠息 ${formatMoney(left)}。`);
    } else {
      addLog(game, 'bank', `${player.name} 支付贷款利息 ${formatMoney(interest)}（现金 ${formatMoney(cashPaid)} · 存款 ${formatMoney(depositPaid)}）${reliefInterest ? `，其中救济贷 2% 利息 ${formatMoney(reliefInterest)}` : ''}。`);
    }
    game.bank.reserve += interest - left;
    player.stats.loanInterest += interest - left;
  }
  player.stats.peakDebt = Math.max(player.stats.peakDebt || 0, player.loan + (player.relief || 0) + (player.arrears || 0));
}

function advanceTurn(game) {
  if (game.phase === 'ended') return;
  const active = activePlayers(game);
  if (active.length <= 1) {
    endGame(game, 'sole', active[0] || null);
    return;
  }
  const current = currentPlayer(game);
  const currentSeat = current ? current.seat : -1;
  const nextActive =
    active.find((p) => p.seat > currentSeat) ||
    active[0];
  const wrapped = !active.some((p) => p.seat > currentSeat);

  if (wrapped) {
    game.round += 1;
    if (game.settings.winMode === 'rounds' && game.round > game.settings.roundLimit) {
      endGame(game, 'rounds');
      return;
    }
    addLog(game, 'turn', `第 ${game.round} 轮开始。`);
    processRoundStartEconomy(game);
  }

  game.turnCount += 1;
  const expiredTrades = (game.trades || []).filter((trade) => game.turnCount > trade.expiresTurn);
  if (expiredTrades.length) {
    expiredTrades.forEach(() => addLog(game, 'trade', '交易邀请已超过有效期，自动失效。'));
    game.trades = (game.trades || []).filter((trade) => game.turnCount <= trade.expiresTurn);
  }
  game.turn = {
    playerId: nextActive.id,
    dice: [0, 0],
    doubleCount: 0,
    hasRolled: false,
    extraRoll: false,
    skipRoll: false,
    landingUpgradeOffered: false,
    manualBuildUsed: false,
    startedAt: Date.now()
  };
  game.pending = null;
  game.phase = 'awaitRoll';
  game.lastDice = game.lastDice || [0, 0];
  if (nextActive.skipNextRoll) {
    nextActive.skipNextRoll = false;
    if (!nextActive.inJail) {
      game.turn.skipRoll = true;
      game.turn.hasRolled = true;
      game.phase = 'awaitEnd';
      addLog(game, 'turn', `${nextActive.name} 在免费停车场休息，本回合不能投骰子。`);
    }
  }
  // 跳过已破产玩家后，如果只剩一人，立即结算。
  checkActive(game);
}

function rollDie(rng) {
  const value = Math.floor(rng() * 6) + 1;
  return Math.max(1, Math.min(6, value || 1));
}

function rollDiceAction(game, playerId, rng) {
  const player = requireCurrent(game, playerId);
  if (game.phase !== 'awaitRoll') fail('现在还不能掷骰子。', 'BAD_PHASE');
  requireNoDecision(game);
  if (game.turn.hasRolled && !game.turn.extraRoll) fail('本回合已经掷过骰子。', 'ALREADY_ROLLED');
  if (player.inJail) return rollInJail(game, player, rng);

  const d1 = rollDie(rng);
  const d2 = rollDie(rng);
  const isDouble = d1 === d2;
  const total = d1 + d2;
  game.turn.dice = [d1, d2];
  game.lastDice = [d1, d2];
  game.turn.hasRolled = true;
  game.lastRollSeq += 1;
  if (isDouble) game.turn.doubleCount += 1;
  else game.turn.doubleCount = 0;

  addLog(
    game,
    'roll',
    `${player.name} 掷出 ${d1} + ${d2} = ${total}${isDouble ? '，双骰！' : ''}`
  );

  if (isDouble && game.turn.doubleCount >= 3) {
    addLog(game, 'jail', `${player.name} 连续三次掷出双骰，被送进监狱。`);
    sendToJail(game, player, '连续三次双骰');
    return;
  }

  game.turn.extraRoll = isDouble;
  movePlayer(game, player, total);
  addLog(game, 'move', `${player.name} 到达「${game.board[player.position].name}」。`);
  resolveLanding(game, player, {});
  if (!game.pending && !game.auction && game.phase !== 'ended') finishAction(game);
}

function rollInJail(game, player, rng) {
  const d1 = rollDie(rng);
  const d2 = rollDie(rng);
  const isDouble = d1 === d2;
  const total = d1 + d2;
  game.turn.dice = [d1, d2];
  game.lastDice = [d1, d2];
  game.turn.hasRolled = true;
  game.lastRollSeq += 1;

  addLog(game, 'roll', `${player.name} 在狱中掷出 ${d1} + ${d2} = ${total}${isDouble ? '，双骰！' : ''}`);

  if (isDouble) {
    player.inJail = false;
    player.jailTurns = 0;
    game.turn.doubleCount = 0;
    game.turn.extraRoll = false;
    addLog(game, 'jail', `${player.name} 掷出双骰，成功出狱！`);
    movePlayer(game, player, total);
    addLog(game, 'move', `${player.name} 到达「${game.board[player.position].name}」。`);
    resolveLanding(game, player, {});
    if (!game.pending && !game.auction && game.phase !== 'ended') finishAction(game);
    return;
  }

  const jailRounds = Math.max(1, Number(game.settings.jailRounds) || 1);
  player.jailTurns += 1;
  if (player.jailTurns >= jailRounds) {
    addLog(game, 'jail', `${player.name} 服满 ${jailRounds} 回合刑期，免费出狱，本回合在监狱结束。`);
    player.inJail = false;
    player.jailTurns = 0;
    game.turn.extraRoll = false;
    game.phase = 'awaitEnd';
    return;
  }

  addLog(game, 'jail', `未能掷出双骰，${player.name} 还需在监狱中等待（${player.jailTurns}/${jailRounds}）。`);
  game.phase = 'awaitEnd';
}

function payJailAction(game, playerId) {
  const player = requireCurrent(game, playerId);
  if (game.phase !== 'awaitRoll' || !player.inJail) fail('你现在不需要保释。', 'BAD_PHASE');
  if (player.cash < JAIL_BAIL) fail(`现金不足，缴纳保释金需要 ${formatMoney(JAIL_BAIL)}。`, 'NO_MONEY');
  player.cash -= JAIL_BAIL;
  player.inJail = false;
  player.jailTurns = 0;
  addLog(game, 'jail', `${player.name} 支付 ${formatMoney(JAIL_BAIL)} 提前保释，重获自由。`);
  game.phase = 'awaitRoll';
}

function useJailCardAction(game, playerId) {
  const player = requireCurrent(game, playerId);
  if (game.phase !== 'awaitRoll' || !player.inJail) fail('你现在不需要使用出狱卡。', 'BAD_PHASE');
  if (player.getOutCards <= 0) fail('你没有免费出狱卡。', 'NO_CARD');
  const deckName = player.outCardDecks.pop() || 'chance';
  player.getOutCards -= 1;
  player.inJail = false;
  player.jailTurns = 0;
  const original = (deckName === 'chance' ? CHANCE_CARDS : FATE_CARDS).find((card) => card.effect.type === 'outCard');
  if (original) (deckName === 'chance' ? game.chanceDeck : game.fateDeck).push({ ...original });
  addLog(game, 'jail', `${player.name} 使用免费出狱卡离开监狱。`);
  game.phase = 'awaitRoll';
}

function purchaseFundingPlan(game, player, tile, funding) {
  const mode = ['cash', 'deposit', 'loan', 'mixed'].includes(funding) ? funding : 'cash';
  const shortfall = Math.max(0, tile.price - player.cash);
  if (shortfall <= 0) {
    return { mode: 'cash', depositUse: 0, loanAmount: 0 };
  }
  if (mode === 'cash') fail('现金不足，无法购买。', 'NO_MONEY');

  if (mode === 'deposit') {
    if (player.deposit < shortfall) fail('存款不足，无法补足购买。', 'NO_DEPOSIT');
    const liquidity = bankLiquidity(game);
    if (shortfall > liquidity) {
      fail(`银行当前可兑付资金只有 ${formatMoney(liquidity)}，请等待其他玩家还贷。`, 'BANK_LIQUIDITY');
    }
    return { mode, depositUse: shortfall, loanAmount: 0 };
  }

  if (mode === 'loan') {
    if ((player.arrears || 0) > 0) fail('有欠息时不能新增贷款，请先还清欠息。', 'ARREARS_LOCK');
    const loanAmount = Math.max(BANK_MIN_LOAN, Math.ceil(shortfall / BANK_STEP) * BANK_STEP);
    const available = availableBorrow(game, player);
    if (loanAmount > available) {
      fail(`当前最多可借 ${formatMoney(available)}（受资产与银行资金池限制）。`, 'LOAN_LIMIT');
    }
    return { mode, depositUse: 0, loanAmount };
  }

  // mixed: use the player's own savings first, then borrow the remaining shortfall.
  const liquidity = bankLiquidity(game);
  const depositUse = Math.min(player.deposit, shortfall, liquidity);
  const remaining = shortfall - depositUse;
  if (remaining <= 0) return { mode: 'deposit', depositUse, loanAmount: 0 };
  if ((player.arrears || 0) > 0) fail('有欠息时不能新增贷款，请先还清欠息。', 'ARREARS_LOCK');
  const loanAmount = Math.max(BANK_MIN_LOAN, Math.ceil(remaining / BANK_STEP) * BANK_STEP);
  const available = Math.min(
    loanCapacity(game, player),
    Math.floor(Math.max(0, liquidity - depositUse) / BANK_STEP) * BANK_STEP
  );
  if (loanAmount > available) {
    fail(`当前最多可借 ${formatMoney(available)}（受资产与银行资金池限制）。`, 'LOAN_LIMIT');
  }
  return { mode: 'mixed', depositUse, loanAmount };
}

function buyPropertyAction(game, playerId, payload) {
  const player = requireCurrent(game, playerId);
  if (!game.pending || game.pending.type !== 'purchase') fail('现在没有可购买的地产。', 'NO_PURCHASE');
  if (game.pending.playerId !== playerId) fail('这笔购买不属于你。', 'NOT_YOUR_PURCHASE');
  const tile = game.board[game.pending.tileIndex];
  const plan = purchaseFundingPlan(game, player, tile, payload && payload.funding);
  if (plan.depositUse > 0) {
    player.deposit -= plan.depositUse;
    player.cash += plan.depositUse;
  }
  if (plan.loanAmount > 0) {
    player.loan += plan.loanAmount;
    player.cash += plan.loanAmount;
    player.stats.loansTaken = (player.stats.loansTaken || 0) + plan.loanAmount;
    player.stats.peakDebt = Math.max(player.stats.peakDebt || 0, player.loan + (player.relief || 0) + (player.arrears || 0));
  }
  player.cash -= tile.price;
  game.bank.reserve += tile.price;
  game.properties[tile.i].ownerId = player.id;
  game.properties[tile.i].level = 0;
  game.properties[tile.i].mortgaged = false;
  game.properties[tile.i].bankOwned = false;
  player.stats.bought += 1;
  game.pending = null;
  const fundingNote = plan.depositUse > 0 || plan.loanAmount > 0
    ? `（存款 ${formatMoney(plan.depositUse)}，借款 ${formatMoney(plan.loanAmount)}）`
    : '';
  addLog(game, 'buy', `${player.name} 以 ${formatMoney(tile.price)} 买下「${tile.name}」${fundingNote}。`, {
    tileIndex: tile.i,
    playerId: player.id,
    fx: 'buy'
  });
  finishAction(game);
  checkActive(game);
}

function declinePropertyAction(game, playerId, rng) {
  const player = requireCurrent(game, playerId);
  if (!game.pending || game.pending.type !== 'purchase') fail('现在没有可放弃的地产。', 'NO_PURCHASE');
  if (game.pending.playerId !== playerId) fail('这笔购买不属于你。', 'NOT_YOUR_PURCHASE');
  const tileIndex = game.pending.tileIndex;
  game.pending = null;
  startAuction(game, tileIndex, player, rng);
  if (!game.auction && game.phase !== 'ended') finishAction(game);
}

function startAuction(game, tileIndex, lander, rng) {
  const eligible = activePlayers(game).slice();
  if (eligible.length <= 1) {
    addLog(game, 'auction', '没有其他玩家参与竞拍，地产流拍。');
    game.phase = 'awaitEnd';
    return;
  }
  const ordered = eligible
    .slice()
    .sort((a, b) => {
      const da = (a.seat - lander.seat + 4) % 4;
      const db = (b.seat - lander.seat + 4) % 4;
      return da - db;
    });
  const first = ordered.find((p) => p.id !== lander.id) || ordered[0];
  void rng;
  const tile = game.board[tileIndex];
  const reserve = Math.max(
    AUCTION_MIN,
    Math.ceil((Number(tile.price) * 0.5) / AUCTION_STEP) * AUCTION_STEP
  );
  game.auction = {
    tileIndex,
    initiatorId: lander.id,
    eligibleIds: ordered.map((p) => p.id),
    turnId: first.id,
    highestBid: 0,
    highestBidderId: null,
    reserve,
    passedIds: [],
    bids: [],
    startedAt: Date.now()
  };
  game.phase = 'auction';
  addLog(game, 'auction', `「${tile.name}」进入拍卖，底价 ${formatMoney(reserve)}，由 ${first.name} 先出价。`);
}

function minimumBid(auction) {
  return auction.highestBid > 0 ? auction.highestBid + AUCTION_STEP : (auction.reserve || AUCTION_MIN);
}

function advanceAuction(game) {
  const auction = game.auction;
  if (!auction) return;
  const active = auction.eligibleIds.filter((id) => !auction.passedIds.includes(id));
  if (!active.length) {
    finishAuction(game, auction.highestBidderId);
    return;
  }
  if (active.length === 1 && auction.highestBidderId && active[0] === auction.highestBidderId) {
    finishAuction(game, auction.highestBidderId);
    return;
  }
  const currentIndex = auction.eligibleIds.indexOf(auction.turnId);
  for (let step = 1; step <= auction.eligibleIds.length; step += 1) {
    const candidateId = auction.eligibleIds[(currentIndex + step) % auction.eligibleIds.length];
    if (!auction.passedIds.includes(candidateId)) {
      auction.turnId = candidateId;
      return;
    }
  }
  finishAuction(game, auction.highestBidderId);
}

function bidAction(game, playerId, payload) {
  if (!game.auction) fail('当前没有进行中的拍卖。', 'NO_AUCTION');
  if (game.auction.turnId !== playerId) fail('还没轮到你出价。', 'NOT_YOUR_BID');
  const player = requirePlayer(game, playerId);
  if (player.bankrupt) fail('淘汰玩家不能参与拍卖。', 'BANKRUPT');
  const amount = Math.round(Number(payload && payload.amount));
  const min = minimumBid(game.auction);
  if (!Number.isFinite(amount)) fail('请输入有效的出价。', 'BAD_BID');
  if (amount < min) fail(`最低出价为 ${formatMoney(min)}。`, 'BAD_BID');
  if (amount % AUCTION_STEP !== 0) fail(`出价必须是 ${formatMoney(AUCTION_STEP)} 的整数倍。`, 'BAD_BID');
  if (amount > player.cash) fail('出价不能超过你的现金。', 'NO_MONEY');

  game.auction.highestBid = amount;
  game.auction.highestBidderId = playerId;
  game.auction.bids.push({ playerId, amount, at: Date.now() });
  addLog(game, 'auction', `${player.name} 出价 ${formatMoney(amount)}。`);
  advanceAuction(game);
}

function passBidAction(game, playerId) {
  if (!game.auction) fail('当前没有进行中的拍卖。', 'NO_AUCTION');
  if (game.auction.turnId !== playerId) fail('还没轮到你。', 'NOT_YOUR_BID');
  if (game.auction.highestBidderId === playerId && game.auction.highestBid > 0) {
    fail('你是当前最高出价者，不能放弃。', 'HIGHEST_BIDDER');
  }
  const player = requirePlayer(game, playerId);
  if (!game.auction.passedIds.includes(playerId)) game.auction.passedIds.push(playerId);
  addLog(game, 'auction', `${player.name} 放弃竞拍。`);
  advanceAuction(game);
}

function finishAuction(game, winnerId) {
  const auction = game.auction;
  if (!auction) return;
  const tile = game.board[auction.tileIndex];
  const winner = winnerId ? playerById(game, winnerId) : null;
  const price = auction.highestBid;
  game.auction = null;
  if (!winner || !price) {
    addLog(game, 'auction', `「${tile.name}」流拍，仍由银行持有。`);
    finishAction(game);
    return;
  }
  if (winner.cash < price) {
    addLog(game, 'danger', `${winner.name} 现金不足，拍卖作废。`);
    finishAction(game);
    return;
  }
  winner.cash -= price;
  game.bank.reserve += price;
  game.properties[tile.i] = { ownerId: winner.id, level: 0, mortgaged: false, bankOwned: false };
  winner.stats.bought += 1;
  winner.stats.auctionsWon = (winner.stats.auctionsWon || 0) + 1;
  addLog(game, 'auction', `${winner.name} 以 ${formatMoney(price)} 竞得「${tile.name}」。`, {
    tileIndex: tile.i,
    playerId: winner.id,
    fx: 'buy'
  });
  finishAction(game);
  checkActive(game);
}

function cardRevealAction(game, playerId) {
  const player = requireCurrent(game, playerId);
  if (!game.pending || game.pending.type !== 'card') fail('现在没有需要翻开的卡牌。', 'NO_CARD');
  if (game.pending.playerId !== playerId) fail('这张卡不属于你。', 'NOT_YOUR_CARD');
  if (!game.pending.revealed) {
    game.pending.revealed = true;
    addLog(game, 'card', `${player.name} 翻开了「${game.pending.card.title}」。`);
  }
}

function cardAckAction(game, playerId) {
  const player = requireCurrent(game, playerId);
  if (!game.pending || game.pending.type !== 'card') fail('现在没有需要处理的卡牌。', 'NO_CARD');
  if (game.pending.playerId !== playerId) fail('这张卡不属于你。', 'NOT_YOUR_CARD');
  const pending = game.pending;
  const card = pending.card;
  const deckName = pending.deck;
  game.pending = null;
  game.phase = 'awaitRoll';
  game.logContext = 'card';

  if (card.effect.type === 'outCard') {
    player.getOutCards += 1;
    player.outCardDecks.push(deckName);
    addLog(game, 'card', `${player.name} 获得一张免费出狱卡。`);
    game.logContext = null;
    finishAction(game);
    return;
  }

  const deck = deckName === 'chance' ? game.chanceDeck : game.fateDeck;
  const source = (deckName === 'chance' ? CHANCE_CARDS : FATE_CARDS).find((c) => c.id === card.id);
  if (source) deck.push({ ...source });

  addLog(game, 'card', `${player.name} 翻开「${card.title}」：${card.text}`);
  applyCard(game, player, card, pending.deck);
  game.logContext = null;
  if (!game.pending && !game.auction && game.phase !== 'ended') finishAction(game);
}

function applyCard(game, player, card, deckName) {
  const effect = card.effect;
  if (effect.type === 'gain') {
    grantMoney(game, player, effect.amount, card.title);
    return;
  }
  if (effect.type === 'pay') {
    chargePlayer(game, player, effect.amount, null, card.title, { pot: Boolean(effect.pot) });
    return;
  }
  if (effect.type === 'allGain') {
    const recipients = activePlayers(game);
    recipients.forEach((p) => {
      p.cash += effect.amount;
    });
    addLog(game, 'money', `所有玩家各获得 ${formatMoney(effect.amount)}（${card.title}）。`);
    return;
  }
  if (effect.type === 'repair') {
    let levels = 0;
    Object.keys(game.properties).forEach((key) => {
      if (game.properties[key].ownerId === player.id) levels += game.properties[key].level;
    });
    const amount = levels * effect.perLevel;
    if (amount <= 0) {
      addLog(game, 'card', `${player.name} 名下没有建筑，无需支付检修费。`);
      return;
    }
    addLog(game, 'card', `${player.name} 名下共有 ${levels} 级建筑，需支付 ${formatMoney(amount)} 检修费。`);
    chargePlayer(game, player, amount, null, '建筑检修');
    return;
  }
  if (effect.type === 'moveTo') {
    let target = effect.target;
    if (effect.targetType) {
      const tile = game.board.find((item) => item.type === effect.targetType);
      target = tile ? tile.i : 0;
    }
    moveTo(game, player, target, Boolean(effect.collectGo));
    addLog(game, 'move', `${player.name} 到达「${game.board[player.position].name}」。`);
    resolveLanding(game, player, {});
    return;
  }
  if (effect.type === 'moveBack') {
    movePlayer(game, player, -effect.steps);
    addLog(game, 'move', `${player.name} 后退 ${effect.steps} 格，到达「${game.board[player.position].name}」。`);
    resolveLanding(game, player, {});
    return;
  }
  if (effect.type === 'nearest') {
    const wanted = effect.kind;
    let target = -1;
    for (let step = 1; step <= game.board.length; step += 1) {
      const idx = (player.position + step) % game.board.length;
      if (game.board[idx].type === wanted) {
        target = idx;
        break;
      }
    }
    if (target >= 0) {
      const steps = (target - player.position + game.board.length) % game.board.length || game.board.length;
      movePlayer(game, player, steps);
      addLog(game, 'move', `${player.name} 前往最近的${wanted === 'station' ? '车站' : '公用事业'}「${game.board[target].name}」。`);
      resolveLanding(game, player, { rentMultiplier: effect.doubleRent ? 2 : 1 });
    }
    return;
  }
  if (effect.type === 'jail') {
    sendToJail(game, player, '被命运捉弄');
    return;
  }
  if (effect.type === 'outCard') {
    player.getOutCards += 1;
    player.outCardDecks.push(deckName);
    addLog(game, 'card', `${player.name} 获得免费出狱卡。`);
  }
}

function payRentAction(game, playerId) {
  const player = requireCurrent(game, playerId);
  if (!game.pending || game.pending.type !== 'rent') fail('当前没有待支付的租金。', 'NO_RENT');
  if (game.pending.playerId !== playerId) fail('这笔租金不属于你。', 'NOT_YOUR_RENT');
  const pending = game.pending;
  game.pending = null;
  const result = chargePlayer(game, player, pending.amount, pending.creditorId, pending.reason, { silent: true });
  if (result === 'paid') {
    const creditor = pending.creditorId ? playerById(game, pending.creditorId) : null;
    addLog(game, 'rent', `${player.name} 向 ${creditor ? creditor.name : '银行'} 支付租金 ${formatMoney(pending.amount)}（${pending.reason}）。`);
    finishAction(game);
    checkActive(game);
  }
}

function payDebtAction(game, playerId) {
  const player = requireCurrent(game, playerId);
  if (!game.pending || game.pending.type !== 'debt') fail('当前没有待支付款项。', 'NO_DEBT');
  if (game.pending.debtorId !== playerId) fail('这笔欠款不属于你。', 'NOT_YOUR_DEBT');
  const pending = game.pending;
  if (player.cash < pending.amount) fail('现金仍然不足，请继续变卖资产。', 'NO_MONEY');
  player.cash -= pending.amount;
  const creditor = pending.creditorId ? playerById(game, pending.creditorId) : null;
  if (creditor) {
    creditor.cash += pending.amount;
    addLog(game, 'rent', `${player.name} 向 ${creditor.name} 支付租金 ${formatMoney(pending.amount)}（${pending.reason}）。`);
  } else {
    addLog(game, 'money', `${player.name} 支付 ${formatMoney(pending.amount)}（${pending.reason}）。`);
  }
  if (pending.pot) {
    game.freeParkingPot += pending.amount;
    addLog(game, 'pot', `${formatMoney(pending.amount)} 进入免费停车奖池。`);
  }
  game.pending = null;
  finishAction(game);
  checkActive(game);
}

function bankruptAction(game, playerId) {
  const player = requirePlayer(game, playerId);
  if (game.phase === 'ended') fail('游戏已经结束。', 'GAME_OVER');
  if (game.turn.playerId !== playerId) fail('只有当前回合的玩家可以宣布破产。', 'NOT_YOUR_TURN');
  if (!game.pending || game.pending.type !== 'debt') fail('当前没有需要处理的债务。', 'NO_DEBT');
  if (game.pending.debtorId !== playerId) fail('这笔欠款不属于你。', 'NOT_YOUR_DEBT');
  declareBankruptcy(game, player, game.pending);
}

function returnAssetsToBank(game, player) {
  const cash = player.cash;
  const deposit = player.deposit || 0;
  const loan = player.loan || 0;
  const arrears = player.arrears || 0;
  game.bank.reserve += cash + deposit;
  player.cash = 0;
  player.deposit = 0;
  player.loan = 0;
  player.relief = 0;
  player.arrears = 0;
  player.arrearsBase = 0;
  player.reliefUsed = false;

  const owned = game.board.filter((tile) => {
    const prop = game.properties[tile.i];
    return prop && prop.ownerId === player.id;
  });
  owned.forEach((tile) => {
    const prop = game.properties[tile.i];
    prop.ownerId = null;
    prop.level = 0;
    prop.mortgaged = false;
    prop.bankOwned = true;
  });

  player.getOutCards = 0;
  player.outCardDecks = [];
  player.bankrupt = true;
  player.eliminatedAt = game.turnCount;
  if (game.pending && (game.pending.playerId === player.id || game.pending.debtorId === player.id)) {
    game.pending = null;
  }
  game.trades = (game.trades || []).filter((trade) => trade.fromId !== player.id && trade.toId !== player.id);
  if (game.rentFree && typeof game.rentFree === 'object') {
    delete game.rentFree[player.id];
    Object.keys(game.rentFree).forEach((protectorId) => {
      const next = (game.rentFree[protectorId] || []).filter((targetId) => targetId !== player.id);
      if (next.length) game.rentFree[protectorId] = next;
      else delete game.rentFree[protectorId];
    });
  }
  return { owned, cash, deposit, loan };
}

function declareBankruptcy(game, player, debt) {
  const amount = debt.amount;
  const creditor = debt.creditorId ? playerById(game, debt.creditorId) : null;
  let guaranteed = 0;
  if (creditor && amount > 0) {
    guaranteed = Math.min(amount, Math.max(0, game.bank.reserve));
    if (guaranteed > 0) {
      game.bank.reserve -= guaranteed;
      creditor.cash += guaranteed;
      addLog(
        game,
        'bank',
        `银行先行垫付 ${formatMoney(guaranteed)} 给 ${creditor.name}${guaranteed < amount ? `（银行资金不足，欠款差额 ${formatMoney(amount - guaranteed)} 无法垫付）` : ''}。`
      );
    } else {
      addLog(game, 'bank', `银行资金不足，无法为 ${player.name} 的欠款垫付。`);
    }
  }
  const assets = returnAssetsToBank(game, player);
  addLog(
    game,
    'danger',
    `${player.name} 无力偿还 ${formatMoney(amount)}，宣布破产，现金、存款与地产全部收归银行。`
  );
  if (assets.owned.length) {
    addLog(game, 'system', `${assets.owned.length} 处地产被银行收回，恢复为空地，下一位玩家可购买并重新加盖。`);
  }
  if (assets.cash || assets.deposit) {
    addLog(game, 'bank', `${player.name} 的现金与存款 ${formatMoney(assets.cash + assets.deposit)} 收归银行。`);
  }
  if (assets.loan) {
    addLog(game, 'bank', `${player.name} 的银行贷款 ${formatMoney(assets.loan)} 随破产核销。`);
  }
  const active = activePlayers(game);
  if (active.length <= 1) {
    endGame(game, 'sole', active[0] || null);
    return;
  }
  advanceTurn(game);
}

function surrenderAction(game, playerId) {
  const player = requirePlayer(game, playerId);
  if (game.phase === 'ended') fail('游戏已经结束。', 'GAME_OVER');
  if (player.bankrupt) fail('你已经破产。', 'BANKRUPT');
  if (game.auction) fail('拍卖进行中，暂时不能认输。', 'AUCTION_ACTIVE');
  const wasCurrent = game.turn.playerId === playerId;
  const assets = returnAssetsToBank(game, player);
  addLog(game, 'danger', `${player.name} 宣布认输，现金、存款与地产全部收归银行。`);
  if (assets.owned.length) {
    addLog(game, 'system', `${assets.owned.length} 处地产回到银行，其他玩家落地后可购买并重新加盖。`);
  }
  const active = activePlayers(game);
  if (active.length <= 1) {
    endGame(game, 'sole', active[0] || null);
    return;
  }
  if (wasCurrent) advanceTurn(game);
}

function endTurnAction(game, playerId) {
  const player = requireCurrent(game, playerId);
  requireNoDecision(game);
  if (game.phase !== 'awaitEnd' && game.phase !== 'awaitRoll') fail('现在不能结束回合。', 'BAD_PHASE');
  if (!game.turn.hasRolled && game.phase === 'awaitRoll' && player.inJail) {
    fail('在监狱中必须尝试出狱。', 'IN_JAIL');
  }
  if (!game.turn.hasRolled && game.phase === 'awaitRoll') {
    // 允许主动跳过（也用于房主跳过离线玩家）。
    addLog(game, 'turn', `${player.name} 跳过了本回合。`);
  } else if (game.turn.extraRoll && game.phase === 'awaitRoll') {
    addLog(game, 'turn', `${player.name} 放弃了双骰奖励。`);
  }
  processPlayerDebtSettlement(game, player);
  advanceTurn(game);
}

function buildAction(game, playerId, index) {
  const player = requireCurrent(game, playerId);
  const landingMode = game.settings.buildRule === 'landing';
  if (landingMode) {
    if (game.phase !== 'awaitEnd' || !game.turn.hasRolled || game.turn.extraRoll) {
      fail('落地建造规则下，必须在掷骰并完成移动后才能手动升级。', 'BAD_PHASE');
    }
    if (game.turn.landingUpgradeOffered) {
      fail('本回合已经触发落地升级，不能在其他地产手动升级。', 'LANDING_BUILD_USED');
    }
    if (game.turn.manualBuildUsed) {
      fail('本回合已经手动升级过一次。', 'MANUAL_BUILD_USED');
    }
  } else if (!['awaitRoll', 'awaitEnd'].includes(game.phase)) {
    fail('当前无法建造。', 'BAD_PHASE');
  }
  requireNoDecision(game);
  const tile = game.board[index];
  const check = canBuildProperty(game, player, tile);
  if (!check.ok) fail(check.reason, 'BUILD_DENIED');
  const prop = game.properties[index];
  player.cash -= check.cost;
  game.bank.reserve += check.cost;
  prop.level += 1;
  player.stats.built += 1;
  if (landingMode) game.turn.manualBuildUsed = true;
  addLog(game, 'build', `${player.name} 在「${tile.name}」建造${LEVEL_NAMES[prop.level]}，花费 ${formatMoney(check.cost)}。`, {
    tileIndex: tile.i,
    playerId: player.id,
    fx: 'build'
  });
}

function upgradeAction(game, playerId, payload) {
  const player = requireCurrent(game, playerId);
  if (!game.pending || game.pending.type !== 'upgrade') fail('当前没有可加盖的地产。', 'NO_UPGRADE');
  if (game.pending.playerId !== playerId) fail('这次加盖不属于你。', 'NOT_YOUR_UPGRADE');
  const tile = game.board[game.pending.tileIndex];
  const check = canBuildProperty(game, player, tile);
  if (!check.ok) fail(check.reason, 'BUILD_DENIED');
  const prop = game.properties[tile.i];
  const isLanding = game.pending.landing === true;
  const levelsAvailable = isLanding ? Math.max(1, game.pending.levelsAvailable || 1) : 1;
  const requested = Number(payload && payload.levels) === 2 ? 2 : 1;
  const levels = Math.max(1, Math.min(levelsAvailable, requested, MAX_LEVEL - prop.level, Math.floor(player.cash / check.cost)));
  const total = check.cost * levels;
  if (total <= 0 || player.cash < total) fail('现金不足，无法升级。', 'NO_MONEY');
  player.cash -= total;
  game.bank.reserve += total;
  prop.level += levels;
  player.stats.built += levels;
  if (isLanding) {
    game.turn.landingUpgradeOffered = true;
    game.turn.manualBuildUsed = true;
  }
  game.pending = null;
  addLog(game, 'build', `${player.name} 在「${tile.name}」加盖${levels}级至${LEVEL_NAMES[prop.level]}，花费 ${formatMoney(total)}，当前租金 ${formatMoney(calcRent(game, tile, player, {}))}。`, {
    tileIndex: tile.i,
    playerId: player.id,
    fx: 'build'
  });
  finishAction(game);
  checkActive(game);
}

function skipUpgradeAction(game, playerId) {
  const player = requireCurrent(game, playerId);
  if (!game.pending || game.pending.type !== 'upgrade') fail('当前没有可加盖的地产。', 'NO_UPGRADE');
  if (game.pending.playerId !== playerId) fail('这次加盖不属于你。', 'NOT_YOUR_UPGRADE');
  const tile = game.board[game.pending.tileIndex];
  const wasLanding = game.pending.landing === true;
  game.pending = null;
  if (wasLanding) game.turn.manualBuildUsed = true;
  addLog(game, 'info', `${player.name} 暂不开发「${tile.name}」。`);
  finishAction(game);
}

function sellHouseAction(game, playerId, index) {
  const player = requireCurrent(game, playerId);
  if (!['awaitRoll', 'awaitEnd', 'debt'].includes(game.phase)) fail('当前无法出售建筑。', 'BAD_PHASE');
  const tile = game.board[index];
  if (!tile || tile.type !== 'property') fail('这里没有建筑。', 'NOT_PROPERTY');
  const prop = game.properties[index];
  if (!prop || prop.ownerId !== playerId) fail('这不是你的地产。', 'NOT_OWNER');
  if (prop.level <= 0) fail('这里没有可出售的建筑。', 'NO_BUILDING');
  if (tradePropertyActive(game, index)) fail('这块地正在交易邀请中，暂时不能出售建筑。', 'TRADE_ACTIVE');
  const refund = Math.floor(getBuildCost(tile) / 2);
  prop.level -= 1;
  player.cash += refund;
  addLog(game, 'build', `${player.name} 出售「${tile.name}」的一级建筑，收回 ${formatMoney(refund)}。`);
}

function mortgageAction(game, playerId, index) {
  const player = requireCurrent(game, playerId);
  if (!['awaitRoll', 'awaitEnd', 'debt'].includes(game.phase)) fail('当前无法抵押。', 'BAD_PHASE');
  const tile = game.board[index];
  if (!tile || !['property', 'station', 'utility'].includes(tile.type)) fail('这里不能抵押。', 'NOT_PROPERTY');
  const prop = game.properties[index];
  if (!prop || prop.ownerId !== playerId) fail('这不是你的地产。', 'NOT_OWNER');
  if (prop.mortgaged) fail('该地产已经抵押。', 'ALREADY_MORTGAGED');
  if (tile.type === 'property' && prop.level > 0) {
    fail('请先出售这块地的建筑，再抵押地产。', 'HAS_BUILDINGS');
  }
  if (tradePropertyActive(game, index)) fail('这块地正在交易邀请中，暂时不能抵押。', 'TRADE_ACTIVE');
  const value = getMortgageValue(tile);
  prop.mortgaged = true;
  player.cash += value;
  game.bank.reserve -= value;
  addLog(game, 'mortgage', `${player.name} 抵押「${tile.name}」，获得 ${formatMoney(value)}。`);
}

function redeemAction(game, playerId, index) {
  const player = requireCurrent(game, playerId);
  if (!['awaitRoll', 'awaitEnd'].includes(game.phase)) fail('当前无法赎回。', 'BAD_PHASE');
  requireNoDecision(game);
  const tile = game.board[index];
  if (!tile || !['property', 'station', 'utility'].includes(tile.type)) fail('这里不能赎回。', 'NOT_PROPERTY');
  const prop = game.properties[index];
  if (!prop || prop.ownerId !== playerId) fail('这不是你的地产。', 'NOT_OWNER');
  if (!prop.mortgaged) fail('该地产没有抵押。', 'NOT_MORTGAGED');
  const cost = getRedeemCost(tile);
  if (player.cash < cost) fail(`赎回需要 ${formatMoney(cost)}。`, 'NO_MONEY');
  player.cash -= cost;
  game.bank.reserve += cost;
  prop.mortgaged = false;
  addLog(game, 'mortgage', `${player.name} 支付 ${formatMoney(cost)} 赎回「${tile.name}」。`);
}

function requireBankAccess(game, playerId, options) {
  const opts = options || {};
  const player = requirePlayer(game, playerId);
  if (game.phase === 'ended') fail('游戏已经结束。', 'GAME_OVER');
  if (player.bankrupt) fail('已淘汰玩家不能办理银行业务。', 'BANKRUPT');
  const normal = ['awaitRoll', 'awaitEnd'].includes(game.phase) && !game.pending && !game.auction;
  if (normal) return player;
  if (
    game.pending &&
    game.pending.playerId !== playerId &&
    game.pending.debtorId !== playerId
  ) {
    return player;
  }
  if (opts.auctionAllowed && game.phase === 'auction' && game.auction) return player;
  if (
    opts.debtAllowed &&
    game.phase === 'debt' &&
    game.pending &&
    game.pending.type === 'debt' &&
    game.pending.debtorId === playerId
  ) {
    return player;
  }
  if (
    opts.paymentAllowed &&
    ['rent', 'debt'].includes(game.phase) &&
    game.pending &&
    (game.pending.playerId === playerId || game.pending.debtorId === playerId)
  ) {
    return player;
  }
  fail('当前阶段无法办理银行业务。', 'BAD_PHASE');
}

function bankAmount(raw, min, step) {
  const amount = Math.round(Number(raw));
  if (!Number.isFinite(amount)) fail('请输入有效的金额。', 'BAD_AMOUNT');
  if (amount < min) fail(`最低金额为 ${formatMoney(min)}。`, 'BAD_AMOUNT');
  if (step && amount % step !== 0) fail(`金额必须是 ${formatMoney(step)} 的整数倍。`, 'BAD_AMOUNT');
  return amount;
}

function bankDepositAction(game, playerId, payload) {
  const player = requireBankAccess(game, playerId);
  const amount = bankAmount(payload && payload.amount, 100, BANK_STEP);
  if (amount > player.cash) fail('存款不能超过持有现金。', 'NO_MONEY');
  player.cash -= amount;
  player.deposit += amount;
  addLog(game, 'bank', `${player.name} 向银行存入 ${formatMoney(amount)}，当前存款 ${formatMoney(player.deposit)}。`);
}

function bankWithdrawAction(game, playerId, payload) {
  const player = requireBankAccess(game, playerId, { debtAllowed: true, auctionAllowed: true, paymentAllowed: true });
  const amount = Math.round(Number(payload && payload.amount));
  if (!Number.isFinite(amount) || amount <= 0) fail('请输入有效的取款金额。', 'BAD_AMOUNT');
  if (amount > player.deposit) fail('取款金额不能超过存款余额。', 'NO_DEPOSIT');
  const liquidity = bankLiquidity(game);
  if (amount > liquidity) {
    fail(`银行当前可兑付资金只有 ${formatMoney(liquidity)}，请等待其他玩家还贷。`, 'BANK_LIQUIDITY');
  }
  player.deposit -= amount;
  player.cash += amount;
  addLog(game, 'bank', `${player.name} 从银行取出 ${formatMoney(amount)}，剩余存款 ${formatMoney(player.deposit)}。`);
}

function bankBorrowAction(game, playerId, payload) {
  const player = requireBankAccess(game, playerId, { debtAllowed: true, auctionAllowed: true, paymentAllowed: true });
  if (player.arrears > 0) fail('有欠息时不能新增贷款，请先还清欠息。', 'ARREARS_LOCK');
  const amount = bankAmount(payload && payload.amount, BANK_MIN_LOAN, BANK_STEP);
  const available = availableBorrow(game, player);
  if (amount > available) {
    fail(`当前最多可借 ${formatMoney(available)}（受资产与银行资金池限制）。`, 'LOAN_LIMIT');
  }
  player.loan += amount;
  player.cash += amount;
  player.stats.loansTaken = (player.stats.loansTaken || 0) + amount;
  player.stats.peakDebt = Math.max(player.stats.peakDebt || 0, player.loan + (player.relief || 0) + (player.arrears || 0));
  addLog(
    game,
    'bank',
    `${player.name} 向银行借款 ${formatMoney(amount)}，当前本金 ${formatMoney(player.loan)}，本轮按阶梯利率 ${formatRate(loanRateFor(player.loan, false))} 计息。`
  );
}

function bankReliefAction(game, playerId, payload) {
  const player = requireBankAccess(game, playerId, { debtAllowed: true, auctionAllowed: true });
  if (!reliefEligible(game, player)) {
    fail('救济贷只提供给当前净资产最低、无欠息且未使用过救济贷的玩家。', 'RELIEF_INELIGIBLE');
  }
  const capacity = reliefCapacity(game, player);
  if (capacity <= 0) fail('银行当前没有可用的救济贷额度。', 'NO_LIQUIDITY');
  const amount = bankAmount(payload && payload.amount, 1000, 1000);
  if (amount > capacity) fail(`救济贷最高 ${formatMoney(capacity)}。`, 'RELIEF_LIMIT');
  player.relief += amount;
  player.cash += amount;
  player.reliefUsed = true;
  player.stats.reliefTaken = (player.stats.reliefTaken || 0) + amount;
  player.stats.peakDebt = Math.max(player.stats.peakDebt || 0, player.loan + player.relief + (player.arrears || 0));
  addLog(game, 'bank', `${player.name} 获得 2% 救济贷 ${formatMoney(amount)}，当前救济贷 ${formatMoney(player.relief)}。`);
}

function bankTopUpPaymentAction(game, playerId) {
  const player = requireCurrent(game, playerId);
  if (!['rent', 'debt'].includes(game.phase) || !game.pending) {
    fail('当前没有需要补足的付款。', 'BAD_PHASE');
  }
  const due = Math.max(0, Math.round(Number(game.pending.amount) || 0));
  if (due <= 0) fail('当前没有需要补足的付款。', 'BAD_PHASE');
  const need = due - player.cash;
  if (need <= 0) fail('现金已经足够支付。', 'NO_NEED');
  const liquidity = bankLiquidity(game);
  const depositUse = Math.min(player.deposit || 0, need, liquidity);
  const remaining = need - depositUse;
  let borrow = 0;
  if (remaining > 0) {
    if ((player.arrears || 0) > 0) {
      fail('有欠息时不能新增贷款，请先还清欠息。', 'ARREARS_LOCK');
    }
    const available = Math.min(
      availableBorrow(game, player),
      Math.floor(Math.max(0, liquidity - depositUse) / BANK_STEP) * BANK_STEP
    );
    borrow = Math.max(BANK_MIN_LOAN, Math.ceil(remaining / BANK_STEP) * BANK_STEP);
    if (borrow > available) {
      fail(`当前最多可补足 ${formatMoney(available)}，仍不足以支付缺口 ${formatMoney(need)}。`, 'LOAN_LIMIT');
    }
  }
  player.deposit -= depositUse;
  player.cash += depositUse;
  if (borrow > 0) {
    player.loan += borrow;
    player.cash += borrow;
    player.stats.loansTaken = (player.stats.loansTaken || 0) + borrow;
    player.stats.peakDebt = Math.max(player.stats.peakDebt || 0, player.loan + (player.relief || 0) + (player.arrears || 0));
  }
  addLog(
    game,
    'bank',
    `${player.name} 一键补足付款缺口 ${formatMoney(need)}（取款 ${formatMoney(depositUse)}${borrow ? `、借款 ${formatMoney(borrow)}` : ''}）。`
  );
}

function bankPayArrearsAction(game, playerId) {
  const player = requireBankAccess(game, playerId);
  const due = Math.max(0, Math.round(player.arrears || 0));
  if (due <= 0) fail('当前没有欠息需要偿还。', 'NO_ARREARS');
  const fromCash = Math.min(player.cash, due);
  const fromDeposit = due - fromCash;
  if (fromDeposit > (player.deposit || 0)) fail('现金与存款不足，无法还清欠息。', 'NO_MONEY');
  player.cash -= fromCash;
  player.deposit -= fromDeposit;
  player.arrears = 0;
  player.arrearsBase = 0;
  addLog(
    game,
    'bank',
    `${player.name} 一键还清欠息 ${formatMoney(due)}（现金 ${formatMoney(fromCash)}、存款 ${formatMoney(fromDeposit)}）。`
  );
}

function bankRepayAction(game, playerId, payload) {
  const player = requireBankAccess(game, playerId);
  const amount = bankAmount(payload && payload.amount, 1, 1);
  const total = player.loan + (player.relief || 0) + (player.arrears || 0);
  if (total <= 0) fail('当前没有贷款、救济贷或欠息需要偿还。', 'NO_LOAN');
  if (amount > player.cash) fail('还款金额不能超过持有现金。', 'NO_MONEY');
  if (amount > total) fail('还款金额不能超过本金、救济贷与欠息合计。', 'LOAN_LIMIT');
  player.cash -= amount;
  const toArrears = Math.min(player.arrears || 0, amount);
  player.arrears -= toArrears;
  player.arrearsBase = Math.max(0, (player.arrearsBase || 0) - Math.min(player.arrearsBase || 0, toArrears));
  const afterArrears = amount - toArrears;
  const toRelief = Math.min(player.relief || 0, afterArrears);
  player.relief -= toRelief;
  const toLoan = afterArrears - toRelief;
  player.loan -= toLoan;
  addLog(
    game,
    'bank',
    `${player.name} 偿还 ${formatMoney(amount)}（欠息 ${formatMoney(toArrears)}、救济贷 ${formatMoney(toRelief)}、本金 ${formatMoney(toLoan)}），剩余本金 ${formatMoney(player.loan)}，救济贷 ${formatMoney(player.relief)}，欠息 ${formatMoney(player.arrears)}。`
  );
}

function sanitizeIndexList(game, ownerId, values) {
  if (values == null) return [];
  if (!Array.isArray(values)) fail('地产列表格式不正确。', 'BAD_TRADE');
  const seen = new Set();
  return values.map((raw) => {
    const index = Number(raw);
    if (!Number.isInteger(index) || !game.board[index]) fail('地产不存在。', 'BAD_TRADE');
    if (seen.has(index)) fail('同一地产不能重复选择。', 'BAD_TRADE');
    seen.add(index);
    const tile = game.board[index];
    if (!['property', 'station', 'utility'].includes(tile.type)) fail('该格子不能交易。', 'BAD_TRADE');
    const prop = game.properties[index];
    if (!prop || prop.ownerId !== ownerId) fail(`「${tile.name}」不属于交易方。`, 'BAD_TRADE');
    return index;
  });
}

function tradeAssetValue(game, indices, cash) {
  let total = Math.max(0, Number(cash) || 0);
  indices.forEach((index) => {
    const tile = game.board[index];
    const prop = game.properties[index];
    if (!tile || !prop) return;
    if (prop.mortgaged) total += getMortgageValue(tile);
    else total += tile.price + (prop.level || 0) * getBuildCost(tile);
  });
  return total;
}

function validateTradeValue(game, from, to, fromGiveProps, fromCash, fromWantProps, wantCash) {
  if (!fromGiveProps.length && !fromWantProps.length && !fromCash && !wantCash) return;
  const fromGives = tradeAssetValue(game, fromGiveProps, fromCash);
  const fromGets = tradeAssetValue(game, fromWantProps, wantCash);
  if (fromGives > 0 && fromGets < fromGives * 0.6) {
    fail('交易监管：收到资产不得低于给出资产的 60%。', 'TRADE_VALUE');
  }
  if (fromGets > 0 && fromGives < fromGets * 0.6) {
    fail('交易监管：对方收到资产不得低于给出资产的 60%。', 'TRADE_VALUE');
  }
  validateTradeDebt(game, from, fromGiveProps, fromCash, fromWantProps, wantCash);
  validateTradeDebt(game, to, fromWantProps, wantCash, fromGiveProps, fromCash);
}

function validateTradeDebt(game, player, giveProps, giveCash, wantProps, wantCash) {
  if (!player || player.bankrupt) return;
  const bankDebt = (player.loan || 0) + (player.relief || 0) + (player.arrears || 0);
  if (bankDebt <= 0) return;
  const gives = tradeAssetValue(game, giveProps, giveCash);
  const gets = tradeAssetValue(game, wantProps, wantCash);
  if (gives > gets) {
    fail(`${player.name} 有未清银行债务，交易不能净转出资产；请调整为等价或净转入。`, 'TRADE_DEBT_OUT');
  }
}

function activeTradePropertySet(game, exceptId) {
  const set = new Set();
  const trades = Array.isArray(game.trades) ? game.trades : [];
  trades.forEach((trade) => {
    if (exceptId && trade.id === exceptId) return;
    (trade.giveProps || []).forEach((index) => set.add(index));
    (trade.wantProps || []).forEach((index) => set.add(index));
  });
  return set;
}

function tradePropertyActive(game, index, exceptId) {
  return activeTradePropertySet(game, exceptId).has(index);
}

function playerHasMandatoryDecision(game, playerId) {
  if (game.pending) {
    const p = game.pending;
    if (p.playerId === playerId || p.debtorId === playerId) return true;
  }
  if (game.auction && game.auction.turnId === playerId) return true;
  return false;
}

function resolveTrade(game, playerId, rawId, side) {
  const trades = Array.isArray(game.trades) ? game.trades : [];
  const id = rawId ? String(rawId) : '';
  if (id) {
    const found = trades.find((trade) => trade.id === id);
    if (!found) fail('交易邀请已失效。', 'NO_TRADE');
    if (side === 'incoming' && found.toId !== playerId) fail('这笔交易不是发给你的。', 'NOT_YOUR_TRADE');
    if (side === 'outgoing' && found.fromId !== playerId) fail('只有发起者可以取消交易。', 'NOT_YOUR_TRADE');
    return found;
  }
  const candidates = trades.filter((trade) => (side === 'incoming' ? trade.toId === playerId : trade.fromId === playerId));
  if (!candidates.length) fail('交易邀请已失效。', 'NO_TRADE');
  if (candidates.length > 1) fail('请指定要处理的交易邀请。', 'TRADE_ID_REQUIRED');
  return candidates[0];
}

function rentFreeIncludes(game, protectorId, targetId) {
  const list = game && game.rentFree ? game.rentFree[protectorId] : null;
  return Array.isArray(list) && list.includes(targetId);
}

function rentFreeAction(game, playerId, payload) {
  const player = requirePlayer(game, playerId);
  if (game.settings.rentFreeEnabled === false) fail('本局已关闭免租功能。', 'RENT_FREE_DISABLED');
  if (game.players.length < 3) fail('免租只适用于三人及以上棋局。', 'RENT_FREE_PLAYERS');
  if (game.phase === 'ended') fail('游戏已经结束。', 'GAME_OVER');
  if (player.bankrupt) fail('已淘汰玩家不能设置免租。', 'BANKRUPT');
  const data = payload || {};
  const targetId = String(data.targetId || '');
  const target = playerById(game, targetId);
  if (!target || target.id === playerId) fail('请选择其他玩家作为免租对象。', 'BAD_RENT_FREE');
  const enabled = data.enabled !== false;
  game.rentFree = game.rentFree && typeof game.rentFree === 'object' ? game.rentFree : {};
  const current = Array.isArray(game.rentFree[player.id]) ? game.rentFree[player.id] : [];
  const has = current.includes(target.id);
  if (enabled && has) return;
  if (!enabled && !has) return;
  if (enabled && target.bankrupt) fail('不能对已出局玩家免租。', 'BAD_RENT_FREE');
  const next = enabled ? current.concat(target.id) : current.filter((id) => id !== target.id);
  if (next.length) game.rentFree[player.id] = next;
  else delete game.rentFree[player.id];
  if (enabled) {
    addLog(game, 'rentfree', `${player.name} 对 ${target.name} 实施免租。`, { cat: 'rent', playerId: player.id });
  } else {
    addLog(game, 'rentfree', `${player.name} 取消对 ${target.name} 的免租。`, { cat: 'rent', playerId: player.id });
  }
}

function proposeTradeAction(game, playerId, payload) {
  const player = requirePlayer(game, playerId);
  if (player.bankrupt) fail('已淘汰玩家不能发起交易。', 'BANKRUPT');
  const data = payload || {};
  const target = requirePlayer(game, data.toId);
  if (target.bankrupt) fail('不能与已淘汰玩家交易。', 'BANKRUPT');
  if (target.id === playerId) fail('不能与自己交易。', 'BAD_TRADE');
  const giveProps = sanitizeIndexList(game, playerId, data.giveProps);
  const wantProps = sanitizeIndexList(game, target.id, data.wantProps);
  const giveCash = Math.max(0, Math.round(Number(data.giveCash) || 0));
  const wantCash = Math.max(0, Math.round(Number(data.wantCash) || 0));
  if (giveCash > player.cash) fail('你提供的现金超过了持有现金。', 'NO_MONEY');
  if (wantCash > target.cash) fail('对方没有那么多现金。', 'NO_MONEY');
  const locked = activeTradePropertySet(game);
  if ([...giveProps, ...wantProps].some((index) => locked.has(index))) {
    fail('这块地产已在一笔待处理交易中，不能同时用于两笔交易。', 'TRADE_ACTIVE');
  }
  validateTradeValue(game, player, target, giveProps, giveCash, wantProps, wantCash);
  if (!giveProps.length && !wantProps.length && !giveCash && !wantCash) {
    fail('交易内容不能为空。', 'EMPTY_TRADE');
  }
  const message = String(data.message || '').trim().slice(0, 80);
  game.trades = Array.isArray(game.trades) ? game.trades : [];
  game.tradeSeq += 1;
  game.trades.push({
    id: `T${game.tradeSeq}`,
    fromId: playerId,
    toId: target.id,
    giveProps,
    wantProps,
    giveCash,
    wantCash,
    message,
    createdAt: Date.now(),
    round: game.round,
    expiresTurn: game.turnCount + activePlayers(game).length * 2
  });
  addLog(game, 'trade', `${player.name} 向 ${target.name} 发起了一笔交易邀请。`);
}

function counterTradeAction(game, playerId, payload) {
  const data = payload || {};
  const original = resolveTrade(game, playerId, data.id, 'incoming');
  const tradesBefore = game.trades.slice();
  const seqBefore = game.tradeSeq;
  const logBefore = game.log.length;
  const logSeqBefore = game.logSeq;
  game.trades = tradesBefore.filter((trade) => trade.id !== original.id);
  try {
    proposeTradeAction(game, playerId, { ...data, toId: original.fromId });
  } catch (err) {
    game.trades = tradesBefore;
    game.tradeSeq = seqBefore;
    game.log.length = logBefore;
    game.logSeq = logSeqBefore;
    throw err;
  }
}

function tradeAcceptAction(game, playerId, payload) {
  const trade = resolveTrade(game, playerId, payload && payload.id, 'incoming');
  if (playerHasMandatoryDecision(game, playerId)) {
    fail('接收方当前有购买、付款、卡牌或拍卖事项待处理，暂不能接受交易。', 'BAD_PHASE');
  }
  const from = playerById(game, trade.fromId);
  const to = playerById(game, trade.toId);
  if (!from || !to || from.bankrupt || to.bankrupt) fail('交易方状态已变化。', 'BAD_TRADE');
  const giveProps = sanitizeIndexList(game, from.id, trade.giveProps);
  const wantProps = sanitizeIndexList(game, to.id, trade.wantProps);
  const locked = activeTradePropertySet(game, trade.id);
  if ([...giveProps, ...wantProps].some((index) => locked.has(index))) {
    fail('交易中的地产已被另一笔交易占用。', 'TRADE_ACTIVE');
  }
  if (trade.giveCash > from.cash) fail(`${from.name} 的现金已不足。`, 'NO_MONEY');
  if (trade.wantCash > to.cash) fail('你的现金已不足。', 'NO_MONEY');
  validateTradeValue(game, from, to, giveProps, trade.giveCash, wantProps, trade.wantCash);

  giveProps.forEach((index) => {
    game.properties[index].ownerId = to.id;
  });
  wantProps.forEach((index) => {
    game.properties[index].ownerId = from.id;
  });
  from.cash -= trade.giveCash;
  to.cash += trade.giveCash;
  to.cash -= trade.wantCash;
  from.cash += trade.wantCash;
  from.stats.trades += 1;
  to.stats.trades += 1;
  game.trades = (game.trades || []).filter((item) => item.id !== trade.id);

  const fromGets = [];
  const toGets = [];
  if (trade.giveProps.length) toGets.push(trade.giveProps.map((i) => game.board[i].name).join('、'));
  if (trade.giveCash) toGets.push(formatMoney(trade.giveCash));
  if (trade.wantProps.length) fromGets.push(trade.wantProps.map((i) => game.board[i].name).join('、'));
  if (trade.wantCash) fromGets.push(formatMoney(trade.wantCash));
  addLog(
    game,
    'trade',
    `交易达成：${from.name} 得到 ${fromGets.join(' + ') || '无'}；${to.name} 得到 ${toGets.join(' + ') || '无'}。`
  );
  checkActive(game);
}

function tradeRejectAction(game, playerId, payload) {
  const trade = resolveTrade(game, playerId, payload && payload.id, 'incoming');
  const from = playerById(game, trade.fromId);
  addLog(game, 'trade', `${playerIdName(game, playerId)} 拒绝了 ${from ? from.name : '对方'} 的交易邀请。`);
  game.trades = (game.trades || []).filter((item) => item.id !== trade.id);
}

function tradeCancelAction(game, playerId, payload) {
  const trade = resolveTrade(game, playerId, payload && payload.id, 'outgoing');
  addLog(game, 'trade', `${playerIdName(game, playerId)} 取消了交易邀请。`);
  game.trades = (game.trades || []).filter((item) => item.id !== trade.id);
}

function playerIdName(game, playerId) {
  const p = playerById(game, playerId);
  return p ? p.name : '玩家';
}

function forceEndTurn(game, playerId) {
  if (game.phase === 'ended') return;
  if (!['awaitRoll', 'awaitEnd'].includes(game.phase)) fail('当前阶段不能跳过。', 'BAD_PHASE');
  const player = requirePlayer(game, playerId);
  addLog(game, 'system', `房主跳过了 ${player.name} 的回合。`);
  processPlayerDebtSettlement(game, player);
  advanceTurn(game);
}

function perform(game, playerId, action, payload, rng) {
  if (!game || game.phase === 'ended') {
    if (action !== 'noop') fail('游戏已经结束。', 'GAME_OVER');
  }
  const random = typeof rng === 'function' ? rng : Math.random;
  const data = payload && typeof payload === 'object' ? payload : {};
  switch (action) {
    case 'roll':
      return rollDiceAction(game, playerId, random);
    case 'payJail':
      return payJailAction(game, playerId);
    case 'useJailCard':
      return useJailCardAction(game, playerId);
    case 'buy':
      return buyPropertyAction(game, playerId, data);
    case 'decline':
      return declinePropertyAction(game, playerId, random);
    case 'bid':
      return bidAction(game, playerId, data);
    case 'passBid':
      return passBidAction(game, playerId);
    case 'cardReveal':
      return cardRevealAction(game, playerId);
    case 'cardAck':
      return cardAckAction(game, playerId);
    case 'payRent':
      return payRentAction(game, playerId);
    case 'payDebt':
      return payDebtAction(game, playerId);
    case 'bankrupt':
      return bankruptAction(game, playerId);
    case 'surrender':
      return surrenderAction(game, playerId);
    case 'endTurn':
      return endTurnAction(game, playerId);
    case 'build':
      return buildAction(game, playerId, Number(data.index));
    case 'sellHouse':
      return sellHouseAction(game, playerId, Number(data.index));
    case 'mortgage':
      return mortgageAction(game, playerId, Number(data.index));
    case 'redeem':
      return redeemAction(game, playerId, Number(data.index));
    case 'upgrade':
      return upgradeAction(game, playerId, data);
    case 'skipUpgrade':
      return skipUpgradeAction(game, playerId);
    case 'bankDeposit':
      return bankDepositAction(game, playerId, data);
    case 'bankWithdraw':
      return bankWithdrawAction(game, playerId, data);
    case 'bankBorrow':
      return bankBorrowAction(game, playerId, data);
    case 'bankRelief':
      return bankReliefAction(game, playerId, data);
    case 'bankRepay':
      return bankRepayAction(game, playerId, data);
    case 'bankPayArrears':
      return bankPayArrearsAction(game, playerId);
    case 'bankTopUpPayment':
      return bankTopUpPaymentAction(game, playerId);
    case 'tradePropose':
      return proposeTradeAction(game, playerId, data);
    case 'tradeCounter':
      return counterTradeAction(game, playerId, data);
    case 'rentFree':
      return rentFreeAction(game, playerId, data);
    case 'tradeAccept':
      return tradeAcceptAction(game, playerId, data);
    case 'tradeReject':
      return tradeRejectAction(game, playerId, data);
    case 'tradeCancel':
      return tradeCancelAction(game, playerId, data);
    default:
      fail('未知操作。', 'UNKNOWN_ACTION');
  }
}

function toPublic(game) {
  if (!game) return null;
  const players = game.players.map((p) => ({
    id: p.id,
    name: p.name,
    seat: p.seat,
    iconId: p.iconId,
    color: p.color,
    emoji: p.emoji,
    cash: p.cash,
    deposit: p.deposit,
    loan: p.loan,
    relief: p.relief || 0,
    reliefUsed: Boolean(p.reliefUsed),
    reliefEligible: reliefEligible(game, p),
    arrears: p.arrears || 0,
    loanRate: loanRateFor(p.loan, false),
    loanOverdue: (p.arrears || 0) > 0,
    endTurnDue: endTurnDue(p),
    borrowable: availableBorrow(game, p),
    position: p.position,
    inJail: p.inJail,
    jailTurns: p.jailTurns,
    getOutCards: p.getOutCards,
    skipNextRoll: Boolean(p.skipNextRoll),
    bankrupt: p.bankrupt,
    eliminatedAt: p.eliminatedAt,
    netWorth: totalAssets(game, p),
    stats: p.stats
  }));
  const rates = bankRates(game);
  return {
    phase: game.phase,
    players,
    properties: game.properties,
    settings: game.settings,
    boardSize: game.settings.boardSize,
    boardLength: game.board.length,
    round: game.round,
    turnCount: game.turnCount,
    freeParkingPot: game.freeParkingPot,
    bank: {
      reserve: game.bank.reserve,
      liquidity: rates.liquidity,
      depositRate: rates.depositRate,
      loanRate: rates.loanRate,
      deposits: rates.deposits,
      loans: rates.loans,
      utilization: rates.utilization,
      note: rates.note,
      maxLoan: loanCeiling(game),
      minLoan: BANK_MIN_LOAN,
      step: BANK_STEP,
      loanLabel: rates.loanLabel,
      loanTiers: rates.loanTiers,
      overdueRate: rates.overdueRate,
      reliefRate: RELIEF_RATE,
      reliefMax: RELIEF_MAX
    },
    utilityIncome: UTILITY_INCOME,
    turn: game.turn,
    lastDice: game.lastDice,
    lastRollSeq: game.lastRollSeq,
    log: game.log,
    pending: game.pending,
    auction: game.auction,
    trades: game.trades || [],
    rentFree: game.rentFree || {},
    winnerId: game.winnerId,
    bankWon: Boolean(game.bankWon),
    ranking: game.ranking,
    endReason: game.endReason,
    startedAt: game.startedAt,
    endedAt: game.endedAt
  };
}

module.exports = {
  GameError,
  DEFAULT_SETTINGS,
  normalizeSettings,
  createGame,
  perform,
  toPublic,
  totalAssets,
  bankLiquidity,
  bankRates,
  loanRateFor,
  loanInterestFor,
  loanCapacity,
  availableBorrow,
  canBuildProperty,
  activePlayers,
  playerById,
  calcRent,
  rentTable,
  ownsFullGroup,
  groupLevels,
  getBuildCost,
  getMortgageValue,
  getRedeemCost,
  forceEndTurn,
  addLog
};


