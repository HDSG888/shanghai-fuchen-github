'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Engine = require('../game/engine');
const BotAI = require('../game/ai');
const D = require('../public/data');

function makeGame(count, settings) {
  const names = ['甲', '乙', '丙', '丁'];
  const colors = ['#c95347', '#356aa8', '#3d8a60', '#b8862f'];
  const players = Array.from({ length: count || 2 }).map((_, i) => ({
    id: String.fromCharCode(97 + i),
    name: names[i],
    seat: i,
    color: colors[i],
    emoji: '●'
  }));
  return Engine.createGame({ players, settings: { buildRule: 'balanced', ...(settings || {}) } }, () => 0.5);
}

function dice(values) {
  let index = 0;
  return () => {
    const value = values[index] ?? 1;
    index += 1;
    return (value - 0.5) / 6;
  };
}

function perform(game, playerId, action, payload, values) {
  Engine.perform(game, playerId, action, payload || {}, dice(values || []));
}

function player(game, id) {
  return game.players.find((p) => p.id === id);
}

test('初始化 58 格棋盘与 2 位玩家', () => {
  const game = makeGame(2);
  assert.equal(game.players.length, 2);
  assert.equal(D.BOARD.length, 58);
  assert.equal(Object.keys(game.properties).length, 46);
  assert.equal(D.BOARD.filter((tile) => tile.type === 'property').length, 40);
  assert.equal(D.JAIL_INDEX, 16);
  assert.equal(D.FREE_PARKING_INDEX, 29);
  assert.equal(D.BOARD.filter((tile) => tile.group === 'jiangnan').length, 4);
  assert.equal(D.BOARD.filter((tile) => tile.group === 'xibei').length, 4);
  assert.equal(D.BOARD.filter((tile) => tile.group === 'lingnan').length, 4);
  assert.equal(D.BOARD.filter((tile) => tile.group === 'zhongyuan').length, 3);
  assert.equal(D.BOARD.filter((tile) => tile.group === 'xinan').length, 3);
  assert.equal(D.BOARD.filter((tile) => tile.type === 'chance').length, 3);
  assert.equal(D.BOARD.filter((tile) => tile.type === 'fate').length, 3);
  assert.equal(D.BANK_RESERVE, 250000);
  assert.equal(game.freeParkingPot, D.FREE_PARKING_BASE);
  assert.equal(D.CHANCE_CARDS.find((c) => c.id === 'c10').effect.targetType, 'free');
  assert.equal(D.FATE_CARDS.find((c) => c.id === 'f12').effect.targetType, 'jail');
  game.players.forEach((p) => {
    assert.equal(p.cash, 15000);
    assert.equal(p.position, 0);
    assert.equal(p.bankrupt, false);
  });
  assert.equal(game.phase, 'awaitRoll');
  assert.equal(game.turn.playerId, 'a');
});

test('回合计时可设为不限时或 45/60/90 秒', () => {
  assert.equal(makeGame(2).settings.turnSeconds, 0);
  assert.equal(makeGame(2, { turnSeconds: 60 }).settings.turnSeconds, 60);
  assert.equal(makeGame(2, { turnSeconds: 15 }).settings.turnSeconds, 0);
});

test('AI 行动节奏默认标准并接受三档设置', () => {
  assert.equal(makeGame(2).settings.aiSpeed, 'standard');
  assert.equal(makeGame(2, { aiSpeed: 'fast' }).settings.aiSpeed, 'fast');
  assert.equal(makeGame(2, { aiSpeed: 'realistic' }).settings.aiSpeed, 'realistic');
  assert.equal(makeGame(2, { aiSpeed: 'unknown' }).settings.aiSpeed, 'standard');
});

test('三种棋盘尺寸与对应银行准备金', () => {
  for (const [size, preset] of Object.entries(D.BOARD_PRESETS)) {
    const game = makeGame(2, { boardSize: size, bankReserve: preset.bankReserve });
    assert.equal(game.board.length, preset.tiles);
    assert.equal(game.board.filter((tile) => tile.type === 'property').length, preset.cityCount);
    assert.equal(game.board.filter((tile) => tile.type === 'chance').length, preset.chanceCount);
    assert.equal(game.board.filter((tile) => tile.type === 'fate').length, preset.fateCount);
    assert.equal(game.bank.reserve, preset.bankReserve);
    assert.equal(game.settings.boardSize, size);
    assert.equal(game.board.find((tile) => tile.type === 'jail').i, size === 'large' ? 16 : preset.side);
    assert.equal(game.board.find((tile) => tile.type === 'free').i, size === 'large' ? 29 : preset.side * 2);
  }
  assert.equal(D.BOARD_PRESETS.small.bankReserve, 175000);
  assert.equal(D.BOARD_PRESETS.medium.bankReserve, 200000);
  assert.equal(D.BOARD_PRESETS.large.bankReserve, 250000);
});

test('棋盘人数上限：小/中 5 人，大 6 人', () => {
  const large = makeGame(6, { boardSize: 'large' });
  assert.equal(large.players.length, 6);
  const medium = makeGame(5, { boardSize: 'medium' });
  assert.equal(medium.players.length, 5);
  assert.throws(() => makeGame(6, { boardSize: 'small' }), /2 到 5/);
  assert.throws(() => makeGame(6, { boardSize: 'medium' }), /2 到 5/);
  assert.equal(D.PLAYER_ICONS.length, 6);
  assert.equal(new Set(D.PLAYER_ICONS.map((icon) => icon.id)).size, 6);
});

test('银行准备金限制在 5 万到 200 万', () => {
  const low = makeGame(2, { bankReserve: 1 });
  const high = makeGame(2, { bankReserve: 99999999 });
  const rounded = makeGame(2, { bankReserve: 123456 });
  assert.equal(low.bank.reserve, D.BANK_RESERVE_MIN);
  assert.equal(high.bank.reserve, D.BANK_RESERVE_MAX);
  assert.equal(rounded.bank.reserve, 125000);
});

test('掷骰、买地与结束回合', () => {
  const game = makeGame(2);
  perform(game, 'a', 'roll', {}, [1, 2]);
  assert.equal(player(game, 'a').position, 3);
  assert.equal(game.pending.type, 'purchase');
  assert.equal(game.pending.tileIndex, 3);
  perform(game, 'a', 'buy');
  assert.equal(game.properties[3].ownerId, 'a');
  assert.equal(player(game, 'a').cash, 15000 - 700);
  assert.equal(game.phase, 'awaitEnd');
  perform(game, 'a', 'endTurn');
  assert.equal(game.turn.playerId, 'b');
});

test('买地现金不足时可以从存款补足', () => {
  const game = makeGame(2);
  player(game, 'a').cash = 100;
  player(game, 'a').deposit = 5000;
  perform(game, 'a', 'roll', {}, [1, 2]);
  assert.equal(game.pending.type, 'purchase');
  assert.equal(game.pending.tileIndex, 3);
  perform(game, 'a', 'buy', { funding: 'deposit' });
  assert.equal(game.properties[3].ownerId, 'a');
  assert.equal(player(game, 'a').cash, 0);
  assert.equal(player(game, 'a').deposit, 4400);
  assert.equal(player(game, 'a').loan, 0);
});

test('买地现金不足时可以借款补足', () => {
  const game = makeGame(2);
  player(game, 'a').cash = 100;
  perform(game, 'a', 'roll', {}, [1, 2]);
  perform(game, 'a', 'buy', { funding: 'loan' });
  assert.equal(game.properties[3].ownerId, 'a');
  assert.equal(player(game, 'a').cash, 0);
  assert.equal(player(game, 'a').loan, 600);
  assert.equal(game.bank.reserve, 250000 + 700);
});

test('买地可以先用存款再借款补足；有欠息时不能新增借款', () => {
  const game = makeGame(2);
  player(game, 'a').cash = 100;
  player(game, 'a').deposit = 300;
  perform(game, 'a', 'roll', {}, [1, 2]);
  perform(game, 'a', 'buy', { funding: 'mixed' });
  assert.equal(game.properties[3].ownerId, 'a');
  assert.equal(player(game, 'a').deposit, 0);
  assert.equal(player(game, 'a').loan, 500);
  assert.equal(player(game, 'a').cash, 200);

  const blocked = makeGame(2);
  player(blocked, 'a').cash = 100;
  player(blocked, 'a').arrears = 100;
  perform(blocked, 'a', 'roll', {}, [1, 2]);
  assert.throws(() => perform(blocked, 'a', 'buy', { funding: 'loan' }), /欠息/);
});

test('经过起点领取奖金', () => {
  const game = makeGame(2);
  player(game, 'a').position = 57;
  perform(game, 'a', 'roll', {}, [1, 1]);
  assert.equal(player(game, 'a').position, 1);
  assert.equal(player(game, 'a').cash, 17000);
  assert.equal(game.pending.type, 'purchase');
  assert.equal(game.turn.extraRoll, true);
});

test('双骰奖励与连续三次双骰入狱', () => {
  const game = makeGame(2);
  perform(game, 'a', 'roll', {}, [2, 2]);
  assert.equal(game.phase, 'awaitRoll');
  assert.equal(game.turn.extraRoll, true);
  assert.equal(player(game, 'a').position, 4);
  // 初始奖池 ¥500 + 城市税 5% × 初始总资产 ¥15,000 = ¥1,250。
  assert.equal(game.freeParkingPot, 1250);
  perform(game, 'a', 'roll', {}, [1, 1]);
  assert.equal(game.pending.type, 'purchase');
  perform(game, 'a', 'buy');
  assert.equal(game.phase, 'awaitRoll');
  perform(game, 'a', 'roll', {}, [3, 3]);
  assert.equal(player(game, 'a').inJail, true);
  assert.equal(player(game, 'a').position, D.JAIL_INDEX);
  assert.equal(game.phase, 'awaitEnd');
  assert.equal(game.pending, null);
});

test('租金：成套无建筑翻倍', () => {
  const game = makeGame(2);
  game.properties[1].ownerId = 'a';
  game.properties[3].ownerId = 'a';
  player(game, 'b').position = 0;
  game.turn.playerId = 'b';
  perform(game, 'b', 'roll', {}, [1, 2]);
  assert.equal(game.pending.type, 'rent');
  perform(game, 'b', 'payRent');
  assert.equal(game.pending, null);
  assert.equal(player(game, 'b').cash, 15000 - 140);
  assert.equal(player(game, 'a').cash, 15000 + 140);
});

test('建筑升级、均衡建造与抵押限制', () => {
  const game = makeGame(2);
  game.properties[1].ownerId = 'a';
  game.properties[3].ownerId = 'a';
  perform(game, 'a', 'build', { index: 1 });
  assert.equal(game.properties[1].level, 1);
  assert.equal(player(game, 'a').cash, 15000 - 300);
  assert.throws(
    () => perform(game, 'a', 'build', { index: 1 }),
    /均衡建造/
  );
  perform(game, 'a', 'build', { index: 3 });
  assert.equal(game.properties[3].level, 1);
  assert.throws(
    () => perform(game, 'a', 'mortgage', { index: 1 }),
    /先出售/
  );
  perform(game, 'a', 'sellHouse', { index: 1 });
  perform(game, 'a', 'sellHouse', { index: 3 });
  const before = player(game, 'a').cash;
  perform(game, 'a', 'mortgage', { index: 1 });
  assert.equal(game.properties[1].mortgaged, true);
  assert.equal(player(game, 'a').cash, before + D.getMortgageValue(D.BOARD[1]));
  perform(game, 'a', 'redeem', { index: 1 });
  assert.equal(game.properties[1].mortgaged, false);
  assert.equal(player(game, 'a').cash, before + D.getMortgageValue(D.BOARD[1]) - D.getRedeemCost(D.BOARD[1]));
});

test('出售建筑不受同组其他地产等级限制', () => {
  const game = makeGame(2);
  game.properties[1].ownerId = 'a';
  game.properties[1].level = 2;
  game.properties[3].ownerId = 'a';
  game.properties[3].level = 1;
  const before = player(game, 'a').cash;
  perform(game, 'a', 'sellHouse', { index: 3 });
  assert.equal(game.properties[3].level, 0);
  assert.equal(player(game, 'a').cash, before + Math.floor(Engine.getBuildCost(D.BOARD[3]) / 2));
});

test('落地建造：踩中自己的地可以一次升两级', () => {
  const game = makeGame(2, { buildRule: 'landing' });
  game.properties[2].ownerId = 'a';
  player(game, 'a').position = 0;
  perform(game, 'a', 'roll', {}, [1, 1]);
  assert.equal(game.pending.type, 'upgrade');
  assert.equal(game.pending.levelsAvailable, 2);
  perform(game, 'a', 'upgrade', { levels: 2 });
  assert.equal(game.properties[2].level, 2);
});

test('落地建造：没踩中自己的地时每回合可手动升一级', () => {
  const game = makeGame(2, { buildRule: 'landing' });
  game.properties[1].ownerId = 'a';
  game.phase = 'awaitEnd';
  game.turn.hasRolled = true;
  game.turn.landingUpgradeOffered = false;
  perform(game, 'a', 'build', { index: 1 });
  assert.equal(game.properties[1].level, 1);
  assert.throws(() => perform(game, 'a', 'build', { index: 1 }), /手动升级/);
});

test('落地建造：放弃落地升级后不能再手动升级', () => {
  const game = makeGame(2, { buildRule: 'landing' });
  game.properties[1].ownerId = 'a';
  game.properties[2].ownerId = 'a';
  player(game, 'a').position = 0;
  perform(game, 'a', 'roll', {}, [1, 1]);
  assert.equal(game.pending.type, 'upgrade');
  game.turn.extraRoll = false;
  perform(game, 'a', 'skipUpgrade');
  assert.throws(() => perform(game, 'a', 'build', { index: 1 }), /落地升级|手动升级/);
});

test('无需集齐同色街区即可加盖，落地可触发加盖', () => {
  const game = makeGame(2);
  game.properties[1].ownerId = 'a';
  perform(game, 'a', 'build', { index: 1 });
  assert.equal(game.properties[1].level, 1);
  assert.equal(player(game, 'a').cash, 15000 - 300);

  const game2 = makeGame(2);
  game2.properties[1].ownerId = 'a';
  player(game2, 'a').position = 57;
  perform(game2, 'a', 'roll', {}, [1, 1]);
  assert.equal(player(game2, 'a').position, 1);
  assert.equal(player(game2, 'a').cash, 17000);
  assert.equal(game2.phase, 'upgrade');
  assert.equal(game2.pending.type, 'upgrade');
  perform(game2, 'a', 'upgrade');
  assert.equal(game2.properties[1].level, 1);
  assert.equal(player(game2, 'a').cash, 16700);
  assert.equal(game2.pending, null);
});

test('公用事业每轮为业主产生收益', () => {
  const game = makeGame(2);
  const utilityIndexes = D.BOARD.filter((tile) => tile.type === 'utility').map((tile) => tile.i);
  game.properties[utilityIndexes[0]].ownerId = 'a';
  game.properties[utilityIndexes[1]].ownerId = 'a';
  game.turn.playerId = 'b';
  game.phase = 'awaitEnd';
  game.turn.hasRolled = true;
  perform(game, 'b', 'endTurn');
  assert.equal(game.round, 2);
  assert.equal(player(game, 'a').cash, 15000 + D.UTILITY_INCOME * 2);
  assert.ok(game.log.some((entry) => entry.type === 'utility'));
});

test('银行：存款、贷款、还款与每轮利息', () => {
  const game = makeGame(2);
  perform(game, 'b', 'bankDeposit', { amount: 5000 });
  assert.equal(player(game, 'b').cash, 10000);
  assert.equal(player(game, 'b').deposit, 5000);
  assert.equal(game.bank.reserve, D.BANK_RESERVE);

  perform(game, 'b', 'bankBorrow', { amount: 5000 });
  assert.equal(player(game, 'b').cash, 15000);
  assert.equal(player(game, 'b').loan, 5000);
  assert.equal(Engine.bankLiquidity(game), D.BANK_RESERVE);
  assert.equal(Engine.availableBorrow(game, player(game, 'b')), 55000);

  perform(game, 'b', 'bankRepay', { amount: 1000 });
  assert.equal(player(game, 'b').loan, 4000);
  assert.equal(player(game, 'b').cash, 14000);

  const rates = Engine.bankRates(game);
  game.turn.playerId = 'b';
  game.phase = 'awaitEnd';
  game.turn.hasRolled = true;
  perform(game, 'b', 'endTurn');
  const depositInterest = Math.floor((5000 * rates.depositRate) / 10) * 10;
  const loanInterest = Engine.loanInterestFor(4000, false);
  assert.equal(player(game, 'b').deposit, 5000 + depositInterest);
  assert.equal(player(game, 'b').loan, 4000);
  assert.equal(player(game, 'b').cash, 14000 - loanInterest);
  assert.equal(player(game, 'b').arrears, 0);
  assert.equal(game.bank.reserve, D.BANK_RESERVE - depositInterest + loanInterest);
  assert.equal(
    Engine.totalAssets(game, player(game, 'b')),
    14000 - loanInterest + 5000 + depositInterest - 4000
  );
});

test('贷款上限受净资产 75% 与银行准备金 40% 限制', () => {
  const game = makeGame(2);
  assert.equal(Engine.availableBorrow(game, player(game, 'a')), 60000);
  player(game, 'a').cash = 120000;
  assert.equal(Engine.availableBorrow(game, player(game, 'a')), 90000);
  const small = makeGame(2, { boardSize: 'small', bankReserve: 700000 });
  assert.equal(Engine.availableBorrow(small, player(small, 'a')), 60000);
  const bank = makeGame(2, { boardSize: 'large', bankReserve: 500000 });
  assert.equal(Engine.availableBorrow(bank, player(bank, 'a')), 60000);
  const lowReserve = makeGame(2, { boardSize: 'large', bankReserve: 100000 });
  assert.equal(Engine.availableBorrow(lowReserve, player(lowReserve, 'a')), 40000);
});

test('一键还清欠息会先用现金再用存款', () => {
  const game = makeGame(2);
  const a = player(game, 'a');
  a.cash = 200;
  a.deposit = 1000;
  a.arrears = 800;
  a.arrearsBase = 800;
  perform(game, 'a', 'bankPayArrears');
  assert.equal(a.cash, 0);
  assert.equal(a.deposit, 400);
  assert.equal(a.arrears, 0);
  assert.equal(a.arrearsBase, 0);
});

test('银行支持小额还款（不计整数百元门槛）', () => {
  const game = makeGame(2);
  player(game, 'a').loan = 75;
  perform(game, 'a', 'bankRepay', { amount: 25 });
  assert.equal(player(game, 'a').loan, 50);
  assert.equal(player(game, 'a').cash, 15000 - 25);
});

test('有银行债务时不能通过交易净转出资产', () => {
  const game = makeGame(2);
  game.properties[3].ownerId = 'a';
  player(game, 'a').loan = 1000;
  assert.throws(() => perform(game, 'a', 'tradePropose', {
    toId: 'b',
    giveProps: [3],
    wantProps: [],
    giveCash: 0,
    wantCash: 500
  }), /净转出/);
});

test('存款越多存款利率越低，贷款利率保持阶梯', () => {
  const game = makeGame(2);
  const before = Engine.bankRates(game);
  player(game, 'a').cash -= 20000;
  player(game, 'a').deposit += 20000;
  const after = Engine.bankRates(game);
  assert.ok(after.depositRate < before.depositRate);
  assert.equal(after.loanRate, 0.045);
  assert.equal(after.loanLabel, '2–4.5%');
  assert.equal(after.deposits, 20000);
});

test('贷款阶梯利率与 5% 欠息罚息', () => {
  assert.equal(Engine.loanRateFor(15000, false), 0.02);
  assert.ok(Math.abs(Engine.loanRateFor(40000, false) - 0.025) < 0.00001);
  assert.ok(Math.abs(Engine.loanRateFor(60000, false) - 0.0291667) < 0.00001);
  assert.ok(Math.abs(Engine.loanRateFor(100000, false) - 0.0355) < 0.00001);
  assert.equal(Engine.loanRateFor(60000, true), 0.05);
  assert.equal(Engine.loanInterestFor(60000, false), 1750);
  assert.equal(Engine.loanInterestFor(60000, true), 3000);
});

test('任何正常阶段玩家都可以发起交易', () => {
  const game = makeGame(2);
  game.properties[1].ownerId = 'b';
  game.properties[3].ownerId = 'a';
  perform(game, 'b', 'tradePropose', {
    toId: 'a',
    giveProps: [1],
    wantProps: [3],
    giveCash: 500,
    wantCash: 0,
    message: '由非当前玩家发起'
  });
  assert.ok(game.trades[0]);
  perform(game, 'a', 'tradeAccept', { id: game.trades[0].id });
  assert.equal(game.properties[1].ownerId, 'a');
  assert.equal(game.properties[3].ownerId, 'b');
  assert.equal(player(game, 'a').cash, 15500);
  assert.equal(player(game, 'b').cash, 14500);
});

test('卡池已扩充到每类 28 张', () => {
  assert.equal(D.CHANCE_CARDS.length, 28);
  assert.equal(D.FATE_CARDS.length, 28);
  assert.equal(new Set(D.CHANCE_CARDS.map((c) => c.id)).size, 28);
  assert.equal(new Set(D.FATE_CARDS.map((c) => c.id)).size, 28);
});

test('放弃购买进入拍卖，最高价成交并进入银行', () => {
  const game = makeGame(2);
  const beforeBank = game.bank.reserve;
  perform(game, 'a', 'roll', {}, [1, 2]);
  perform(game, 'a', 'decline');
  assert.equal(game.phase, 'auction');
  assert.equal(game.auction.tileIndex, 3);
  assert.equal(game.auction.turnId, 'b');
  const reserve = game.auction.reserve;
  assert.equal(reserve, Math.max(D.AUCTION_MIN, Math.ceil((D.BOARD[3].price * 0.5) / D.AUCTION_STEP) * D.AUCTION_STEP));
  perform(game, 'b', 'bid', { amount: reserve });
  assert.equal(game.auction.highestBid, reserve);
  assert.equal(game.auction.turnId, 'a');
  perform(game, 'a', 'passBid');
  assert.equal(game.properties[3].ownerId, 'b');
  assert.equal(player(game, 'b').cash, 15000 - reserve);
  assert.equal(game.bank.reserve, beforeBank + reserve);
  assert.equal(game.phase, 'awaitEnd');
});

test('拍卖中可以从银行取存款并贷款', () => {
  const game = makeGame(2);
  perform(game, 'a', 'roll', {}, [1, 2]);
  perform(game, 'a', 'decline');
  assert.equal(game.phase, 'auction');
  player(game, 'b').deposit = 1000;
  perform(game, 'b', 'bankWithdraw', { amount: 1000 });
  assert.equal(player(game, 'b').cash, 16000);
  assert.equal(player(game, 'b').deposit, 0);
  perform(game, 'b', 'bankBorrow', { amount: 1000 });
  assert.equal(player(game, 'b').cash, 17000);
  assert.equal(player(game, 'b').loan, 1000);
  assert.equal(game.phase, 'auction');
});

test('购买土地与建造的费用进入银行', () => {
  const game = makeGame(2);
  const startBank = game.bank.reserve;
  perform(game, 'a', 'roll', {}, [1, 2]);
  assert.equal(game.phase, 'purchase');
  perform(game, 'a', 'buy');
  const price = D.BOARD[3].price;
  const buildCost = Engine.getBuildCost(D.BOARD[3]);
  assert.equal(game.bank.reserve, startBank + price);
  perform(game, 'a', 'build', { index: 3 });
  assert.equal(game.bank.reserve, startBank + price + buildCost);
  assert.equal(game.properties[3].level, 1);
});

test('车站与公用事业按持有数量计算租金', () => {
  const game = makeGame(2);
  game.turn.dice = [3, 4];
  const stations = D.BOARD.filter((tile) => tile.type === 'station').map((tile) => tile.i);
  const utilities = D.BOARD.filter((tile) => tile.type === 'utility').map((tile) => tile.i);
  game.properties[stations[0]].ownerId = 'a';
  assert.equal(Engine.calcRent(game, D.BOARD[stations[0]], player(game, 'a'), {}), 250);
  game.properties[stations[1]].ownerId = 'a';
  game.properties[stations[2]].ownerId = 'a';
  game.properties[stations[3]].ownerId = 'a';
  assert.equal(Engine.calcRent(game, D.BOARD[stations[0]], player(game, 'a'), {}), 2000);

  game.properties[utilities[0]].ownerId = 'b';
  assert.equal(Engine.calcRent(game, D.BOARD[utilities[0]], player(game, 'b'), {}), 8 * 7);
  game.properties[utilities[1]].ownerId = 'b';
  assert.equal(Engine.calcRent(game, D.BOARD[utilities[0]], player(game, 'b'), {}), 20 * 7);
  game.properties[utilities[0]].mortgaged = true;
  assert.equal(Engine.calcRent(game, D.BOARD[utilities[0]], player(game, 'b'), {}), 0);
});

test('抵押只看当前地产建筑，同组其他地产可同时存在建筑', () => {
  const game = makeGame(2);
  game.properties[1].ownerId = 'a';
  game.properties[1].level = 1;
  game.properties[3].ownerId = 'a';
  const before = player(game, 'a').cash;
  perform(game, 'a', 'mortgage', { index: 3 });
  assert.equal(game.properties[3].mortgaged, true);
  assert.equal(player(game, 'a').cash, before + D.getMortgageValue(D.BOARD[3]));
});

test('当前地产有建筑时不能抵押', () => {
  const game = makeGame(2);
  game.properties[3].ownerId = 'a';
  game.properties[3].level = 1;
  assert.throws(() => perform(game, 'a', 'mortgage', { index: 3 }), /出售这块地/);
});

test('抵押从银行准备金支出，赎回返还准备金', () => {
  const game = makeGame(2);
  game.properties[3].ownerId = 'a';
  const before = game.bank.reserve;
  const value = D.getMortgageValue(D.BOARD[3]);
  perform(game, 'a', 'mortgage', { index: 3 });
  assert.equal(game.bank.reserve, before - value);
  assert.equal(player(game, 'a').cash, 15000 + value);
  const cost = D.getRedeemCost(D.BOARD[3]);
  perform(game, 'a', 'redeem', { index: 3 });
  assert.equal(game.bank.reserve, before - value + cost);
  assert.equal(player(game, 'a').cash, 15000 + value - cost);
});

test('交易邀请中的地产不能抵押', () => {
  const game = makeGame(2);
  game.properties[3].ownerId = 'a';
  perform(game, 'a', 'tradePropose', {
    toId: 'b',
    giveProps: [3],
    wantProps: [],
    giveCash: 0,
    wantCash: 500
  });
  assert.ok(game.trades[0]);
  assert.throws(() => perform(game, 'a', 'mortgage', { index: 3 }), /交易邀请/);
});

test('玩家交易：地产与现金同时交割', () => {
  const game = makeGame(2);
  game.properties[1].ownerId = 'a';
  game.properties[3].ownerId = 'b';
  perform(game, 'a', 'tradePropose', {
    toId: 'b',
    giveProps: [1],
    wantProps: [3],
    giveCash: 500,
    wantCash: 0,
    message: '换一条街'
  });
  assert.ok(game.trades[0]);
  perform(game, 'b', 'tradeAccept', { id: game.trades[0].id });
  assert.equal(game.properties[1].ownerId, 'b');
  assert.equal(game.properties[3].ownerId, 'a');
  assert.equal(player(game, 'a').cash, 14500);
  assert.equal(player(game, 'b').cash, 15500);
  assert.equal(game.trades.length, 0);
});

test('有银行债务时等值交易仍可进行', () => {
  const game = makeGame(2);
  game.properties[3].ownerId = 'a';
  game.properties[1].ownerId = 'b';
  player(game, 'a').loan = 1000;
  perform(game, 'a', 'tradePropose', {
    toId: 'b',
    giveProps: [3],
    wantProps: [1],
    giveCash: 0,
    wantCash: 100
  });
  assert.ok(game.trades[0]);
});

test('现金交易也受 60% 对价与债务净转出限制', () => {
  const game = makeGame(2);
  player(game, 'a').loan = 1000;
  assert.throws(() => perform(game, 'a', 'tradePropose', {
    toId: 'b',
    giveProps: [],
    wantProps: [],
    giveCash: 500,
    wantCash: 400
  }), /净转出/);
});

test('带有建筑的地产可以按不低于 60% 估值交易转卖', () => {
  const game = makeGame(2);
  game.properties[3].ownerId = 'a';
  game.properties[3].level = 2;
  const value = D.BOARD[3].price + 2 * D.getBuildCost(D.BOARD[3]);
  const cash = Math.ceil((value * 0.6) / 100) * 100;
  perform(game, 'a', 'tradePropose', {
    toId: 'b',
    giveProps: [3],
    wantProps: [],
    giveCash: 0,
    wantCash: cash,
    message: '连房子一起转卖'
  });
  assert.ok(game.trades[0]);
  perform(game, 'b', 'tradeAccept', { id: game.trades[0].id });
  assert.equal(game.properties[3].ownerId, 'b');
  assert.equal(game.properties[3].level, 2);
  assert.equal(game.trades.length, 0);
});

test('交易监管：不能以低于 60% 的资产白送地产', () => {
  const game = makeGame(2);
  game.properties[3].ownerId = 'a';
  assert.throws(() => perform(game, 'a', 'tradePropose', {
    toId: 'b',
    giveProps: [3],
    wantProps: [],
    giveCash: 0,
    wantCash: 0
  }), /60%/);
});

test('救济贷：净资产最低者 2% 利率且每局一次', () => {
  const game = makeGame(2);
  player(game, 'b').cash = 1000;
  perform(game, 'b', 'bankRelief', { amount: 10000 });
  assert.equal(player(game, 'b').relief, 10000);
  assert.equal(player(game, 'b').cash, 11000);
  assert.equal(player(game, 'b').reliefUsed, true);
  assert.throws(() => perform(game, 'a', 'bankRelief', { amount: 10000 }), /救济贷/);
});

test('救济贷按 2% 计息且不滚入本金', () => {
  const game = makeGame(2);
  player(game, 'b').cash = 1000;
  perform(game, 'b', 'bankRelief', { amount: 10000 });
  assert.equal(player(game, 'b').relief, 10000);
  game.turn.playerId = 'a';
  game.phase = 'awaitEnd';
  game.turn.hasRolled = true;
  perform(game, 'a', 'endTurn');
  game.phase = 'awaitEnd';
  game.turn.hasRolled = true;
  perform(game, 'b', 'endTurn');
  assert.equal(game.round, 2);
  assert.equal(player(game, 'b').relief, 10000);
  assert.equal(player(game, 'b').cash, 10800);
});

test('债务：抵押资产后支付', () => {
  const game = makeGame(2);
  game.properties[1].ownerId = 'b';
  game.properties[3].ownerId = 'b';
  game.properties[39].ownerId = 'a';
  player(game, 'a').cash = 100;
  player(game, 'a').position = 0;
  perform(game, 'a', 'roll', {}, [1, 2]);
  assert.equal(game.phase, 'rent');
  assert.equal(game.pending.amount, 140);
  assert.equal(player(game, 'a').cash, 100);
  perform(game, 'a', 'payRent');
  assert.equal(game.phase, 'debt');
  perform(game, 'a', 'mortgage', { index: 39 });
  assert.equal(player(game, 'a').cash, 100 + D.getMortgageValue(D.BOARD[39]));
  perform(game, 'a', 'payDebt');
  assert.equal(game.phase, 'awaitEnd');
  assert.equal(player(game, 'b').cash, 15000 + 140);
});

test('债务中可向银行取款或借款自救', () => {
  const game = makeGame(2);
  game.properties[1].ownerId = 'b';
  game.properties[3].ownerId = 'b';
  game.properties[39].ownerId = 'a';
  player(game, 'a').cash = 100;
  player(game, 'a').position = 0;
  perform(game, 'a', 'roll', {}, [1, 2]);
  assert.equal(game.phase, 'rent');
  perform(game, 'a', 'payRent');
  assert.equal(game.phase, 'debt');
  perform(game, 'a', 'bankBorrow', { amount: 1000 });
  assert.equal(player(game, 'a').cash, 1100);
  assert.equal(player(game, 'a').loan, 1000);
  assert.equal(game.phase, 'debt');
  perform(game, 'a', 'payDebt');
  assert.equal(player(game, 'a').cash, 960);
  assert.equal(game.phase, 'awaitEnd');
});

test('无力偿债：全部资产收归银行并结束对局', () => {
  const game = makeGame(2);
  game.properties[1].ownerId = 'b';
  game.properties[3].ownerId = 'b';
  game.properties[6].ownerId = 'a';
  const beforeBank = game.bank.reserve;
  player(game, 'a').cash = 100;
  player(game, 'a').position = 0;
  perform(game, 'a', 'roll', {}, [1, 2]);
  assert.equal(game.phase, 'rent');
  perform(game, 'a', 'payRent');
  assert.equal(game.phase, 'debt');
  perform(game, 'a', 'bankrupt');
  assert.equal(player(game, 'a').bankrupt, true);
  assert.equal(game.properties[6].ownerId, null);
  assert.equal(game.properties[6].level, 0);
  assert.equal(game.phase, 'ended');
  assert.equal(game.winnerId, 'b');
  assert.equal(player(game, 'b').cash, 15140);
  assert.equal(game.bank.reserve, beforeBank - 40);
});

test('破产时存款与地产收归银行，贷款核销', () => {
  const game = makeGame(2);
  game.properties[1].ownerId = 'b';
  game.properties[3].ownerId = 'b';
  game.properties[6].ownerId = 'a';
  const beforeBank = game.bank.reserve;
  player(game, 'a').cash = 100;
  player(game, 'a').deposit = 1000;
  player(game, 'a').loan = 500;
  player(game, 'a').position = 0;
  perform(game, 'a', 'roll', {}, [1, 2]);
  assert.equal(game.phase, 'rent');
  perform(game, 'a', 'payRent');
  assert.equal(game.phase, 'debt');
  perform(game, 'a', 'bankrupt');
  assert.equal(player(game, 'a').deposit, 0);
  assert.equal(player(game, 'a').loan, 0);
  assert.equal(player(game, 'b').cash, 15140);
  assert.equal(game.properties[6].ownerId, null);
  assert.equal(game.bank.reserve, beforeBank + 960);
  assert.equal(game.phase, 'ended');
});

test('认输后下一位玩家可以购买银行地产并重新加盖', () => {
  const game = makeGame(3);
  game.properties[3].ownerId = 'a';
  game.properties[3].level = 2;
  player(game, 'a').cash = 1000;
  perform(game, 'a', 'surrender');
  assert.equal(game.properties[3].ownerId, null);
  assert.equal(game.properties[3].level, 0);
  assert.equal(game.properties[3].bankOwned, true);
  assert.equal(game.turn.playerId, 'b');
  player(game, 'b').position = 1;
  const beforeBank = game.bank.reserve;
  perform(game, 'b', 'roll', {}, [1, 1]);
  assert.equal(game.phase, 'purchase');
  perform(game, 'b', 'buy');
  assert.equal(game.properties[3].ownerId, 'b');
  assert.equal(game.properties[3].bankOwned, false);
  assert.equal(game.bank.reserve, beforeBank + D.BOARD[3].price);
  perform(game, 'b', 'build', { index: 3 });
  assert.equal(game.properties[3].level, 1);
  assert.equal(game.bank.reserve, beforeBank + D.BOARD[3].price + Engine.getBuildCost(D.BOARD[3]));
});

test('利息从现金/存款扣，不足部分记欠息且不滚本金', () => {
  const game = makeGame(2);
  player(game, 'a').loan = 60000;
  player(game, 'a').cash = 1000;
  game.turn.playerId = 'a';
  game.phase = 'awaitEnd';
  game.turn.hasRolled = true;
  perform(game, 'a', 'endTurn');
  game.phase = 'awaitEnd';
  game.turn.hasRolled = true;
  perform(game, 'b', 'endTurn');
  assert.equal(game.round, 2);
  assert.equal(player(game, 'a').loan, 60000);
  assert.equal(player(game, 'a').cash, 0);
  assert.equal(player(game, 'a').arrears, 750);
});

test('终局资不抵债时银行胜利', () => {
  const game = makeGame(2);
  player(game, 'b').loan = 100000;
  player(game, 'b').cash = 0;
  player(game, 'b').deposit = 0;
  perform(game, 'a', 'surrender');
  assert.equal(game.phase, 'ended');
  assert.equal(game.bankWon, true);
  assert.equal(game.winnerId, null);
  assert.ok(Engine.totalAssets(game, player(game, 'b')) < 0);
});

test('认输：资产归银行，另两位玩家继续对局', () => {
  const game = makeGame(3);
  game.properties[6].ownerId = 'c';
  game.properties[6].level = 2;
  player(game, 'c').cash = 800;
  player(game, 'c').deposit = 400;
  const beforeBank = game.bank.reserve;
  perform(game, 'c', 'surrender');
  assert.equal(player(game, 'c').bankrupt, true);
  assert.equal(player(game, 'c').cash, 0);
  assert.equal(player(game, 'c').deposit, 0);
  assert.equal(game.properties[6].ownerId, null);
  assert.equal(game.properties[6].level, 0);
  assert.equal(game.bank.reserve, beforeBank + 1200);
  assert.equal(game.phase, 'awaitRoll');
  assert.equal(game.turn.playerId, 'a');
});

test('免费出狱卡、双骰与刑满均免费出狱', () => {
  const game = makeGame(2);
  player(game, 'a').inJail = true;
  player(game, 'a').position = D.JAIL_INDEX;
  player(game, 'a').getOutCards = 1;
  player(game, 'a').outCardDecks = ['chance'];
  perform(game, 'a', 'useJailCard');
  assert.equal(player(game, 'a').inJail, false);
  assert.equal(player(game, 'a').getOutCards, 0);
  assert.equal(game.phase, 'awaitRoll');

  player(game, 'a').inJail = true;
  player(game, 'a').position = D.JAIL_INDEX;
  player(game, 'a').jailTurns = 0;
  game.phase = 'awaitRoll';
  game.turn.hasRolled = false;
  game.turn.extraRoll = false;
  perform(game, 'a', 'roll', {}, [2, 2]);
  assert.equal(player(game, 'a').inJail, false);
  assert.equal(player(game, 'a').jailTurns, 0);
  assert.equal(player(game, 'a').cash, 15000);

  const term = makeGame(2, { jailRounds: 1 });
  player(term, 'a').inJail = true;
  player(term, 'a').position = D.JAIL_INDEX;
  term.phase = 'awaitRoll';
  term.turn.hasRolled = false;
  perform(term, 'a', 'roll', {}, [2, 3]);
  assert.equal(player(term, 'a').inJail, false);
  assert.equal(player(term, 'a').jailTurns, 0);
  assert.equal(player(term, 'a').cash, 15000);
  assert.equal(term.phase, 'awaitEnd');
});

test('入狱停留回合可由房主选择，默认推荐 1 回合', () => {
  assert.equal(makeGame(2).settings.jailRounds, 1);
  assert.equal(makeGame(2, { jailRounds: 2 }).settings.jailRounds, 2);
  assert.equal(makeGame(2, { jailRounds: 3 }).settings.jailRounds, 3);
  assert.equal(makeGame(2, { jailRounds: 9 }).settings.jailRounds, 1);

  const game = makeGame(2, { jailRounds: 3 });
  player(game, 'a').inJail = true;
  player(game, 'a').position = D.JAIL_INDEX;
  for (let i = 0; i < 2; i += 1) {
    game.phase = 'awaitRoll';
    game.turn.hasRolled = false;
    perform(game, 'a', 'roll', {}, [2, 3]);
    assert.equal(player(game, 'a').inJail, true);
    assert.equal(player(game, 'a').jailTurns, i + 1);
    assert.equal(player(game, 'a').cash, 15000);
  }
  game.phase = 'awaitRoll';
  game.turn.hasRolled = false;
  perform(game, 'a', 'roll', {}, [2, 3]);
  assert.equal(player(game, 'a').inJail, false);
  assert.equal(player(game, 'a').jailTurns, 0);
  assert.equal(player(game, 'a').cash, 15000);
  assert.equal(game.phase, 'awaitEnd');
});

test('提前保释支付 ¥1,000 后可以立即掷骰行动', () => {
  const game = makeGame(2, { jailRounds: 3 });
  player(game, 'a').inJail = true;
  player(game, 'a').position = D.JAIL_INDEX;
  game.phase = 'awaitRoll';
  game.turn.hasRolled = false;
  perform(game, 'a', 'payJail');
  assert.equal(player(game, 'a').cash, 14000);
  assert.equal(player(game, 'a').inJail, false);
  assert.equal(player(game, 'a').jailTurns, 0);
  assert.equal(game.phase, 'awaitRoll');
});

test('机会卡税费进入免费停车场奖池', () => {
  const game = makeGame(2);
  const card = D.CHANCE_CARDS.find((c) => c.id === 'c25');
  game.chanceDeck.unshift({ ...card });
  const chanceIndex = D.BOARD.find((tile) => tile.type === 'chance').i;
  player(game, 'a').position = (chanceIndex - 2 + game.board.length) % game.board.length;
  assert.equal(D.BOARD[chanceIndex].type, 'chance');
  perform(game, 'a', 'roll', {}, [1, 1]);
  assert.equal(game.pending.type, 'card');
  perform(game, 'a', 'cardAck');
  assert.equal(player(game, 'a').cash, 15000 - 800);
  assert.equal(game.freeParkingPot, 1300);
});

test('进入免费停车场后下回合不能投骰子，但可管理资产', () => {
  const game = makeGame(2);
  const a = player(game, 'a');
  game.properties[1].ownerId = 'a';
  game.freeParkingPot = 500;
  a.position = (D.FREE_PARKING_INDEX - 2 + game.board.length) % game.board.length;
  perform(game, 'a', 'roll', {}, [1, 1]);
  assert.equal(a.position, D.FREE_PARKING_INDEX);
  assert.equal(a.skipNextRoll, true);
  assert.equal(game.freeParkingPot, D.FREE_PARKING_BASE);
  assert.equal(a.cash, 15500);
  perform(game, 'a', 'endTurn');
  perform(game, 'b', 'endTurn');
  assert.equal(game.turn.playerId, 'a');
  assert.equal(game.phase, 'awaitEnd');
  assert.equal(game.turn.skipRoll, true);
  assert.equal(game.turn.hasRolled, true);
  assert.equal(a.skipNextRoll, false);
  assert.throws(() => perform(game, 'a', 'roll', {}, [1, 2]), /不能掷骰|当前/);
  perform(game, 'a', 'build', { index: 1 });
  assert.equal(game.properties[1].level, 1);
  perform(game, 'a', 'endTurn');
});

test('机会卡移动到起点并领取奖金', () => {
  const game = makeGame(2);
  const card = D.CHANCE_CARDS.find((c) => c.id === 'c06');
  game.chanceDeck.unshift({ ...card });
  perform(game, 'a', 'roll', {}, [3, 4]);
  assert.equal(player(game, 'a').position, 7);
  assert.equal(game.pending.type, 'card');
  perform(game, 'a', 'cardAck');
  assert.equal(player(game, 'a').position, 0);
  assert.equal(player(game, 'a').cash, 17000);
  assert.equal(game.phase, 'awaitEnd');
});

test('卡牌翻开状态由服务端共享，翻开前不产生效果', () => {
  const game = makeGame(2);
  const card = D.CHANCE_CARDS.find((item) => item.id === 'c05');
  game.chanceDeck.unshift({ ...card });
  perform(game, 'a', 'roll', {}, [3, 4]);
  assert.equal(game.pending.type, 'card');
  assert.equal(game.pending.revealed, false);
  assert.equal(player(game, 'a').getOutCards, 0);
  perform(game, 'a', 'cardReveal');
  assert.equal(game.pending.revealed, true);
  assert.equal(player(game, 'a').getOutCards, 0);
  perform(game, 'a', 'cardAck');
  assert.equal(player(game, 'a').getOutCards, 1);
});

test('机会卡免费出狱卡进入手牌', () => {
  const game = makeGame(2);
  const card = D.CHANCE_CARDS.find((c) => c.id === 'c05');
  game.chanceDeck.unshift({ ...card });
  perform(game, 'a', 'roll', {}, [3, 4]);
  perform(game, 'a', 'cardAck');
  assert.equal(player(game, 'a').getOutCards, 1);
  assert.equal(player(game, 'a').outCardDecks[0], 'chance');
  assert.equal(game.phase, 'awaitEnd');
});

test('限定轮次结束，总资产最高者获胜', () => {
  const game = makeGame(2, { winMode: 'rounds', roundLimit: 20 });
  game.round = 20;
  game.properties[39].ownerId = 'a';
  game.phase = 'awaitEnd';
  game.turn.hasRolled = true;
  game.turn.playerId = 'b';
  perform(game, 'b', 'endTurn');
  assert.equal(game.phase, 'ended');
  assert.equal(game.endReason, 'rounds');
  assert.equal(game.winnerId, 'a');
});

test('破产后仅剩一人立即获胜', () => {
  const game = makeGame(3);
  game.players[1].bankrupt = true;
  game.players[2].bankrupt = true;
  game.phase = 'awaitEnd';
  game.turn.playerId = 'a';
  game.turn.hasRolled = true;
  perform(game, 'a', 'endTurn');
  assert.equal(game.phase, 'ended');
  assert.equal(game.winnerId, 'a');
});

test('交易可同时保留多笔，且同一地产不能重复报价', () => {
  const game = makeGame(2);
  game.phase = 'purchase';
  game.pending = { type: 'purchase', playerId: 'a', tileIndex: 1 };
  perform(game, 'a', 'tradePropose', { toId: 'b', giveCash: 1000, wantCash: 1000 });
  perform(game, 'b', 'tradePropose', { toId: 'a', giveCash: 500, wantCash: 500 });
  assert.equal(game.trades.length, 2);
  assert.equal(game.trades.filter((trade) => trade.toId === 'a').length, 1);

  const second = makeGame(2);
  second.properties[1].ownerId = 'a';
  const cash = Math.ceil(second.board[1].price * 0.6);
  perform(second, 'a', 'tradePropose', { toId: 'b', giveProps: [1], wantCash: cash });
  assert.throws(
    () => perform(second, 'a', 'tradePropose', { toId: 'b', giveProps: [1], wantCash: cash }),
    /另一笔交易|待处理交易/
  );
});

test('接收方有待处理决策时不能接受交易', () => {
  const game = makeGame(2);
  perform(game, 'a', 'tradePropose', { toId: 'b', giveCash: 1000, wantCash: 1000 });
  game.phase = 'purchase';
  game.pending = { type: 'purchase', playerId: 'b', tileIndex: 1 };
  assert.throws(
    () => perform(game, 'b', 'tradeAccept', { id: game.trades[0].id }),
    /待处理/
  );
  assert.equal(game.trades.length, 1);
});

test('付款窗口可用存款+贷款一键补足缺口', () => {
  const game = makeGame(2);
  const a = player(game, 'a');
  a.cash = 100;
  a.deposit = 500;
  game.bank.reserve = 200000;
  game.phase = 'rent';
  game.pending = { type: 'rent', playerId: 'a', creditorId: 'b', amount: 1200, reason: '租金' };
  perform(game, 'a', 'bankTopUpPayment', {});
  assert.equal(a.cash, 1200);
  assert.equal(a.deposit, 0);
  assert.equal(a.loan, 600);
});

test('付款窗口可以在租金阶段自定义取款', () => {
  const game = makeGame(2);
  const a = player(game, 'a');
  a.cash = 100;
  a.deposit = 500;
  game.phase = 'rent';
  game.pending = { type: 'rent', playerId: 'a', creditorId: 'b', amount: 1200, reason: '租金' };
  perform(game, 'a', 'bankWithdraw', { amount: 200 });
  assert.equal(a.cash, 300);
  assert.equal(a.deposit, 300);
});

test('多笔交易可以按编号分别拒绝或取消', () => {
  const game = makeGame(3);
  perform(game, 'a', 'tradePropose', { toId: 'b', giveCash: 1000, wantCash: 1000 });
  perform(game, 'c', 'tradePropose', { toId: 'b', giveCash: 1000, wantCash: 1000 });
  assert.equal(game.trades.length, 2);
  const firstId = game.trades[0].id;
  perform(game, 'b', 'tradeReject', { id: firstId });
  assert.equal(game.trades.length, 1);
  const secondId = game.trades[0].id;
  perform(game, 'c', 'tradeCancel', { id: secondId });
  assert.equal(game.trades.length, 0);
});

test('两档人机的交易主动性不同', () => {
  const easyGame = makeGame(2);
  const groups = new Map();
  easyGame.board.forEach((tile) => {
    if (tile.type !== 'property') return;
    if (!groups.has(tile.group)) groups.set(tile.group, []);
    groups.get(tile.group).push(tile);
  });
  const group = [...groups.values()].find((tiles) => tiles.length >= 3);
  group.forEach((tile, index) => {
    easyGame.properties[tile.i].ownerId = index === group.length - 1 ? 'b' : 'a';
  });
  assert.ok(BotAI.chooseTradeProposal(easyGame, 'a', 'easy'));
  assert.ok(BotAI.chooseTradeProposal(easyGame, 'a', 'standard'));

  const standardGame = makeGame(2);
  const standardGroups = new Map();
  standardGame.board.forEach((tile) => {
    if (tile.type !== 'property') return;
    if (!standardGroups.has(tile.group)) standardGroups.set(tile.group, []);
    standardGroups.get(tile.group).push(tile);
  });
  const standardTiles = [...standardGroups.values()].find((tiles) => tiles.length >= 3);
  standardTiles.forEach((tile, index) => {
    standardGame.properties[tile.i].ownerId = index === 0 ? 'a' : index === 1 ? 'b' : null;
  });
  // 简单档只做「差一块就成套」的报价；普通档会主动分散收购。
  assert.equal(BotAI.chooseTradeProposal(standardGame, 'a', 'easy'), null);
  assert.ok(BotAI.chooseTradeProposal(standardGame, 'a', 'standard'));
});

test('普通人机会用贷款补足购买并优先偿还欠息', () => {
  const game = makeGame(2);
  const tile = game.board.find((item) => item.type === 'property' && !game.properties[item.i].ownerId);
  const a = player(game, 'a');
  a.cash = 100;
  game.phase = 'purchase';
  game.turn.playerId = 'a';
  game.pending = { type: 'purchase', playerId: 'a', tileIndex: tile.i };
  const buy = BotAI.chooseAction(game, 'a', 'standard');
  assert.equal(buy.action, 'buy');
  assert.ok(['loan', 'mixed', 'deposit'].includes(buy.payload.funding));

  const debtGame = makeGame(2);
  const debtor = player(debtGame, 'a');
  debtor.cash = 1000;
  debtor.deposit = 1000;
  debtor.arrears = 700;
  debtGame.phase = 'awaitEnd';
  debtGame.turn.playerId = 'a';
  debtGame.turn.hasRolled = true;
  const pay = BotAI.chooseAction(debtGame, 'a', 'standard');
  assert.equal(pay.action, 'bankPayArrears');
});

test('人机会按估值回应交易', () => {
  const game = makeGame(2);
  const group = game.board.find((tile) => tile.type === 'property');
  game.properties[group.i].ownerId = 'b';
  const value = BotAI.propertyValue(game, group.i);
  game.trades = [{
    id: 'T1',
    fromId: 'a',
    toId: 'b',
    giveProps: [],
    wantProps: [group.i],
    giveCash: Math.ceil(value * 1.3),
    wantCash: 0,
    message: '',
    expiresTurn: 99
  }];
  const accept = BotAI.chooseTradeResponse(game, 'b', 'easy');
  assert.equal(accept.action, 'tradeAccept');

  game.trades[0].giveCash = Math.floor(value * 0.7);
  const reject = BotAI.chooseTradeResponse(game, 'b', 'easy');
  assert.equal(reject.action, 'tradeReject');
});

test('城市税按当前总资产的 5% 计税', () => {
  const game = makeGame(2);
  const a = player(game, 'a');
  a.position = 0;
  a.cash = 15000;
  a.deposit = 0;
  const before = a.cash;
  perform(game, 'a', 'roll', {}, [2, 2]);
  assert.equal(a.cash, before - 750);
  assert.ok(game.log.some((entry) => /按总资产 5% 缴纳城市税/.test(entry.text)));
});

test('其他玩家处理决策时仍可办理银行业务', () => {
  const game = makeGame(2);
  const tile = game.board.find((item) => item.type === 'property');
  game.phase = 'purchase';
  game.pending = { type: 'purchase', playerId: 'a', tileIndex: tile.i };
  const b = player(game, 'b');
  const before = b.cash;
  perform(game, 'b', 'bankDeposit', { amount: 1000 });
  assert.equal(b.cash, before - 1000);
  assert.throws(() => perform(game, 'a', 'bankDeposit', { amount: 1000 }), /当前阶段无法办理银行业务/);
});

test('交易还价会原子替换原邀请，非法还价保留原邀请', () => {
  const game = makeGame(2);
  game.properties[3].ownerId = 'b';
  perform(game, 'a', 'tradePropose', {
    toId: 'b',
    giveProps: [],
    wantProps: [3],
    giveCash: 1000,
    wantCash: 0
  });
  const originalId = game.trades[0].id;
  assert.throws(() => perform(game, 'b', 'tradeCounter', {
    id: originalId,
    toId: 'a',
    giveProps: [3],
    wantProps: [],
    giveCash: 0,
    wantCash: 999999
  }), /现金/);
  assert.equal(game.trades.length, 1);
  assert.equal(game.trades[0].id, originalId);

  perform(game, 'b', 'tradeCounter', {
    id: originalId,
    toId: 'a',
    giveProps: [3],
    wantProps: [],
    giveCash: 0,
    wantCash: 1100,
    message: '这块地我要 1100。'
  });
  assert.equal(game.trades.length, 1);
  assert.notEqual(game.trades[0].id, originalId);
  assert.equal(game.trades[0].fromId, 'b');
  assert.equal(game.trades[0].toId, 'a');
  assert.deepEqual(game.trades[0].giveProps, [3]);
  assert.equal(game.trades[0].wantCash, 1100);
});

test('三人及以上可以多人免租，免租对象落地不付租', () => {
  const game = makeGame(3);
  perform(game, 'b', 'rentFree', { targetId: 'a', enabled: true });
  perform(game, 'b', 'rentFree', { targetId: 'c', enabled: true });
  assert.deepEqual(game.rentFree.b, ['a', 'c']);
  assert.equal(game.log.some((entry) => entry.type === 'rentfree' && entry.text.includes('乙 对 甲 实施免租')), true);

  game.properties[3].ownerId = 'b';
  player(game, 'a').position = 0;
  game.turn.playerId = 'a';
  const before = player(game, 'a').cash;
  perform(game, 'a', 'roll', {}, [1, 2]);
  assert.equal(game.pending, null);
  assert.equal(player(game, 'a').cash, before);
  assert.equal(game.log.some((entry) => entry.type === 'rentfree' && entry.text.includes('乙 对 甲 免租')), true);

  perform(game, 'b', 'rentFree', { targetId: 'a', enabled: false });
  assert.deepEqual(game.rentFree.b, ['c']);
});

test('两人局不能使用免租', () => {
  const game = makeGame(2);
  assert.throws(
    () => perform(game, 'b', 'rentFree', { targetId: 'a', enabled: true }),
    /三人及以上/
  );
});

test('房主可关闭免租功能，关闭后禁止设置且不再免租', () => {
  assert.equal(makeGame(3).settings.rentFreeEnabled, true);
  assert.equal(makeGame(3, { rentFreeEnabled: 'off' }).settings.rentFreeEnabled, false);
  const game = makeGame(3, { rentFreeEnabled: false });
  assert.throws(
    () => perform(game, 'b', 'rentFree', { targetId: 'a', enabled: true }),
    /已关闭免租/
  );
  game.rentFree = { b: ['a'] };
  game.properties[3].ownerId = 'b';
  player(game, 'a').position = 0;
  game.turn.playerId = 'a';
  perform(game, 'a', 'roll', {}, [1, 2]);
  assert.equal(game.pending.type, 'rent');
});

test('非法操作被拒绝', () => {
  const game = makeGame(2);
  assert.throws(() => perform(game, 'b', 'roll', {}, [1, 1]), /不是你的回合/);
  assert.throws(() => perform(game, 'a', 'buy'), /没有可购买/);
  assert.throws(() => perform(game, 'a', 'build', { index: 1 }), /不是你的地产/);
  assert.throws(() => perform(game, 'a', 'tradePropose', { toId: 'b', giveCash: 0 }), /不能为空/);
});

