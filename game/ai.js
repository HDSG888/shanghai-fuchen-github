'use strict';

const Engine = require('./engine');
const D = require('../public/data');

const DIFFICULTIES = ['easy', 'standard'];

const CONFIG = {
  easy: {
    reserve: 2000,
    buildReserve: 3500,
    auctionFactor: 0.96,
    acceptRatio: 0.94,
    proposalFactor: 1.2,
    proposalInterval: 'round',
    proposalMode: 'last',
    financing: false,
    repayArrears: false
  },
  standard: {
    reserve: 2200,
    buildReserve: 3200,
    auctionFactor: 1.18,
    acceptRatio: 0.88,
    proposalFactor: 1.35,
    proposalInterval: 'turn',
    proposalMode: 'diversify',
    financing: true,
    repayArrears: true
  }
};

function normalizeDifficulty(value) {
  if (value === 'simple') return 'easy';
  if (value === 'hard' || value === 'normal') return 'standard';
  return DIFFICULTIES.includes(value) ? value : 'standard';
}

function configFor(difficulty) {
  return CONFIG[normalizeDifficulty(difficulty)];
}

function bankDebt(player) {
  return player ? (player.loan || 0) + (player.relief || 0) + (player.arrears || 0) : 0;
}

function propertyValue(game, index) {
  const tile = game.board[index];
  const prop = game.properties[index];
  if (!tile || !prop) return 0;
  if (prop.mortgaged) return D.getMortgageValue(tile);
  return tile.price + (prop.level || 0) * D.getBuildCost(tile);
}

function tradeAssetValue(game, indices, cash) {
  return (indices || []).reduce((sum, index) => sum + propertyValue(game, index), Math.max(0, Number(cash) || 0));
}

function groupTiles(game, group) {
  return game.board.filter((tile) => tile.group === group);
}

function wouldCompleteGroup(game, playerId, index) {
  const tile = game.board[index];
  if (!tile || tile.type !== 'property' || !tile.group) return false;
  const group = groupTiles(game, tile.group);
  if (group.length <= 1) return false;
  return group.every((item) => item.i === index || game.properties[item.i].ownerId === playerId);
}

function ownedProperties(game, playerId) {
  return game.board.filter((tile) => {
    if (!['property', 'station', 'utility'].includes(tile.type)) return false;
    const prop = game.properties[tile.i];
    return prop && prop.ownerId === playerId;
  });
}

function propertyInTrade(game, index) {
  return (game.trades || []).some((trade) =>
    [...(trade.giveProps || []), ...(trade.wantProps || [])].includes(index)
  );
}

function hasMandatoryDecision(game, playerId) {
  if (game.pending && (game.pending.playerId === playerId || game.pending.debtorId === playerId)) return true;
  if (game.auction && game.auction.turnId === playerId) return true;
  return false;
}

function tradeLegal(game, from, to, giveProps, giveCash, wantProps, wantCash) {
  const fromGives = tradeAssetValue(game, giveProps, giveCash);
  const fromGets = tradeAssetValue(game, wantProps, wantCash);
  if (fromGives > 0 && fromGets < fromGives * 0.6) return false;
  if (fromGets > 0 && fromGives < fromGets * 0.6) return false;
  const fromDebt = bankDebt(from);
  const toDebt = bankDebt(to);
  if (fromDebt > 0 && fromGives > fromGets) return false;
  if (toDebt > 0 && fromGets > fromGives) return false;
  return true;
}

function tradeBundleValue(game, playerId, indices, cash, opponentId) {
  let total = Math.max(0, Number(cash) || 0);
  (indices || []).forEach((index) => {
    let value = propertyValue(game, index);
    if (wouldCompleteGroup(game, playerId, index)) value *= 1.22;
    if (opponentId && wouldCompleteGroup(game, opponentId, index)) value *= 0.88;
    total += value;
  });
  return total;
}

function financingPlan(game, player, tile) {
  if (player.cash >= tile.price) return null;
  const shortfall = tile.price - player.cash;
  const deposit = player.deposit || 0;
  const liquidity = Engine.bankLiquidity(game);
  if ((player.arrears || 0) > 0) {
    if (deposit >= shortfall && liquidity >= shortfall) {
      return { mode: 'deposit', depositUse: shortfall, loanAmount: 0, cashAfter: 0 };
    }
    return null;
  }
  const depositUse = Math.min(deposit, shortfall, liquidity);
  const remaining = shortfall - depositUse;
  if (remaining <= 0) {
    return { mode: 'deposit', depositUse, loanAmount: 0, cashAfter: 0 };
  }
  const loanAmount = Math.max(D.BANK_MIN_LOAN, Math.ceil(remaining / D.BANK_STEP) * D.BANK_STEP);
  const capacity = Engine.loanCapacity(game, player);
  const available = Math.min(
    capacity,
    Math.floor(Math.max(0, liquidity - depositUse) / D.BANK_STEP) * D.BANK_STEP
  );
  if (loanAmount > available) return null;
  return {
    mode: depositUse > 0 ? 'mixed' : 'loan',
    depositUse,
    loanAmount,
    cashAfter: player.cash + depositUse + loanAmount - tile.price
  };
}

function choosePurchase(game, player, cfg) {
  const pending = game.pending;
  const tile = game.board[pending.tileIndex];
  if (!tile) return null;
  const completes = wouldCompleteGroup(game, player.id, tile.i);
  if (player.cash >= tile.price) {
    const after = player.cash - tile.price;
    let buy = after >= cfg.reserve;
    if (completes) {
      buy = after >= (cfg.financing ? 500 : Math.max(500, Math.floor(cfg.reserve / 2)));
    }
    return buy
      ? { action: 'buy', payload: { funding: 'cash' } }
      : { action: 'decline', payload: {} };
  }
  if (cfg.financing) {
    const plan = financingPlan(game, player, tile);
    if (plan) return { action: 'buy', payload: { funding: plan.mode } };
    return { action: 'decline', payload: {} };
  }
  if (completes) {
    const shortfall = tile.price - player.cash;
    if ((player.deposit || 0) >= shortfall && Engine.bankLiquidity(game) >= shortfall) {
      return { action: 'buy', payload: { funding: 'deposit' } };
    }
  }
  return { action: 'decline', payload: {} };
}

function chooseUpgrade(game, player, cfg) {
  const pending = game.pending;
  const tile = game.board[pending.tileIndex];
  if (!tile) return null;
  const cost = Number(pending.cost) || 0;
  const levelsAvailable = Math.max(1, Number(pending.levelsAvailable) || 1);
  const fullGroup = tile.type === 'property' && Engine.ownsFullGroup(game, player.id, tile.group);
  const baseReserve = fullGroup ? cfg.buildReserve : cfg.buildReserve + 2000;
  if (player.cash - cost < baseReserve) return { action: 'skipUpgrade', payload: {} };
  if (levelsAvailable > 1 && player.cash - cost * 2 >= baseReserve) {
    return { action: 'upgrade', payload: { levels: 2 } };
  }
  return { action: 'upgrade', payload: { levels: 1 } };
}

function canBuildNow(game, cfg, tile) {
  if (!tile || tile.type !== 'property') return false;
  if (game.settings.buildRule === 'landing') {
    if (game.phase !== 'awaitEnd' || !game.turn.hasRolled || game.turn.extraRoll) return false;
    if (game.turn.landingUpgradeOffered || game.turn.manualBuildUsed) return false;
  } else if (!['awaitRoll', 'awaitEnd'].includes(game.phase)) {
    return false;
  }
  return true;
}

function chooseBuild(game, player, cfg) {
  const candidates = [];
  ownedProperties(game, player.id).forEach((tile) => {
    if (tile.type !== 'property') return;
    if (!canBuildNow(game, cfg, tile)) return;
    const check = Engine.canBuildProperty(game, player, tile);
    if (!check.ok) return;
    const prop = game.properties[tile.i];
    const fullGroup = Engine.ownsFullGroup(game, player.id, tile.group);
    const cashAfter = player.cash - check.cost;
    if (cashAfter < cfg.buildReserve) return;
    if (!fullGroup && cashAfter < cfg.buildReserve + 2500) return;
    const score = (fullGroup ? 1000000 : 0) + (prop.level || 0) * 100 + tile.price;
    candidates.push({ index: tile.i, score });
  });
  if (!candidates.length) return null;
  candidates.sort((a, b) => b.score - a.score);
  return { action: 'build', payload: { index: candidates[0].index } };
}

function chooseBankRepay(game, player, cfg) {
  const total = bankDebt(player);
  if (total <= 0) return null;
  const spare = player.cash - cfg.reserve - 3000;
  if (spare < 1000) return null;
  const amount = Math.min(total, Math.floor(spare / 100) * 100);
  if (amount < 500) return null;
  return { action: 'bankRepay', payload: { amount } };
}

function chooseArrears(game, player, cfg) {
  if (!cfg.repayArrears || (player.arrears || 0) <= 0) return null;
  const due = Math.round(player.arrears || 0);
  if (player.cash + (player.deposit || 0) >= due) {
    return { action: 'bankPayArrears', payload: {} };
  }
  const spare = player.cash - cfg.reserve;
  if (spare >= 500) {
    return { action: 'bankRepay', payload: { amount: Math.floor(spare / 100) * 100 } };
  }
  return null;
}

function chooseLiquidityLoan(game, player, cfg) {
  if (!cfg.financing || (player.arrears || 0) > 0) return null;
  if (player.cash >= cfg.reserve) return null;
  const need = cfg.reserve - player.cash;
  if (need < D.BANK_MIN_LOAN) return null;
  const available = Engine.availableBorrow(game, player);
  if (available < D.BANK_MIN_LOAN) return null;
  const amount = Math.min(available, Math.ceil(need / D.BANK_STEP) * D.BANK_STEP);
  if (amount < D.BANK_MIN_LOAN) return null;
  return { action: 'bankBorrow', payload: { amount } };
}

function chooseDebt(game, player, cfg) {
  const pending = game.pending;
  const amountDue = Math.max(0, Number(pending.amount) || 0);
  if (player.cash >= amountDue) return { action: 'payDebt', payload: {} };
  const gap = amountDue - player.cash;
  const liquidity = Engine.bankLiquidity(game);
  if ((player.deposit || 0) > 0 && liquidity > 0) {
    const amount = Math.min(player.deposit, gap, liquidity);
    if (amount > 0) return { action: 'bankWithdraw', payload: { amount: Math.round(amount) } };
  }
  const borrowable = (player.arrears || 0) <= 0 ? Engine.availableBorrow(game, player) : 0;
  if (borrowable >= D.BANK_MIN_LOAN) {
    let amount = Math.max(
      D.BANK_MIN_LOAN,
      Math.ceil(gap / D.BANK_STEP) * D.BANK_STEP
    );
    if (amount > borrowable) {
      amount = Math.floor(borrowable / D.BANK_STEP) * D.BANK_STEP;
    }
    if (amount >= D.BANK_MIN_LOAN) return { action: 'bankBorrow', payload: { amount } };
  }
  const owned = ownedProperties(game, player.id);
  const withBuildings = owned
    .filter((tile) => {
      const prop = game.properties[tile.i];
      return prop && prop.ownerId === player.id && prop.level > 0 && !propertyInTrade(game, tile.i);
    })
    .sort((a, b) => a.price - b.price);
  if (withBuildings.length) {
    return { action: 'sellHouse', payload: { index: withBuildings[0].i } };
  }
  const mortgageable = owned
    .filter((tile) => {
      const prop = game.properties[tile.i];
      return prop && prop.ownerId === player.id && prop.level === 0 && !prop.mortgaged && !propertyInTrade(game, tile.i);
    })
    .sort((a, b) => a.price - b.price);
  if (mortgageable.length) {
    return { action: 'mortgage', payload: { index: mortgageable[0].i } };
  }
  if (gap > 0) return { action: 'bankrupt', payload: {} };
  return { action: 'payDebt', payload: {} };
}

function chooseBid(game, player, cfg) {
  const auction = game.auction;
  if (!auction) return null;
  const min = auction.highestBid
    ? auction.highestBid + D.AUCTION_STEP
    : (auction.reserve || D.AUCTION_MIN);
  const tile = game.board[auction.tileIndex];
  if (!tile) return { action: 'passBid', payload: {} };
  if (player.cash < min) return { action: 'passBid', payload: {} };
  const completes = wouldCompleteGroup(game, player.id, tile.i);
  const value = Math.max(tile.price, propertyValue(game, tile.i) || tile.price);
  const cashLimit = Math.max(0, player.cash - cfg.reserve);
  const willing = value * cfg.auctionFactor * (completes ? 1.25 : 1);
  const maxBid = Math.floor(Math.min(cashLimit, willing) / D.AUCTION_STEP) * D.AUCTION_STEP;
  if (maxBid < min) return { action: 'passBid', payload: {} };
  return { action: 'bid', payload: { amount: min } };
}

function chooseTradeResponse(game, playerId, difficulty) {
  const cfg = configFor(difficulty);
  if (hasMandatoryDecision(game, playerId)) return null;
  const trade = (game.trades || []).find((item) => item.toId === playerId);
  if (!trade) return null;
  const from = Engine.playerById(game, trade.fromId);
  const to = Engine.playerById(game, trade.toId);
  if (!from || !to || from.bankrupt || to.bankrupt) return null;
  const reject = { action: 'tradeReject', payload: { id: trade.id } };
  if (!tradeLegal(game, from, to, trade.giveProps, trade.giveCash, trade.wantProps, trade.wantCash)) {
    return reject;
  }
  const received = tradeBundleValue(game, playerId, trade.giveProps, trade.giveCash, from.id);
  const given = tradeBundleValue(game, playerId, trade.wantProps, trade.wantCash, from.id);
  const cashAfter = (to.cash || 0) + (trade.giveCash || 0) - (trade.wantCash || 0);
  if (cashAfter < 0) return reject;
  if (received >= given * cfg.acceptRatio) {
    return { action: 'tradeAccept', payload: { id: trade.id } };
  }
  return reject;
}

function chooseTradeProposal(game, playerId, difficulty) {
  const cfg = configFor(difficulty);
  if (!cfg.proposalInterval) return null;
  const player = Engine.playerById(game, playerId);
  if (!player || player.bankrupt) return null;
  if ((game.trades || []).some((trade) => trade.fromId === playerId)) return null;
  if (hasMandatoryDecision(game, playerId)) return null;
  const owned = ownedProperties(game, playerId);
  const candidates = [];
  const addCandidate = (tile, target, priority, missingCount, reason) => {
    const prop = game.properties[tile.i];
    if (!prop || !prop.ownerId || prop.ownerId === playerId) return;
    if (propertyInTrade(game, tile.i)) return;
    if (!target || target.bankrupt) return;
    candidates.push({ tile, target, priority, missingCount, reason });
  };

  if (cfg.proposalMode === 'diversify') {
    // 普通档会为了凑齐街区出价，也会为独立资产、车站和公用事业出价，避免只有同色收集意识。
    game.board.forEach((tile) => {
      if (!['property', 'station', 'utility'].includes(tile.type)) return;
      const prop = game.properties[tile.i];
      if (!prop || !prop.ownerId || prop.ownerId === playerId) return;
      const target = Engine.playerById(game, prop.ownerId);
      const completes = tile.type === 'property' && wouldCompleteGroup(game, playerId, tile.i);
      const sameGroup = tile.type === 'property' && owned.some((item) => item.type === 'property' && item.group === tile.group);
      const priority = completes ? 0 : sameGroup ? 1 : 2;
      addCandidate(tile, target, priority, completes ? 1 : 2, completes ? 'completion' : sameGroup ? 'group' : 'diversify');
    });
  } else {
    owned.forEach((ownedTile) => {
      if (ownedTile.type !== 'property') return;
      const group = groupTiles(game, ownedTile.group);
      const missing = group.filter((tile) => game.properties[tile.i].ownerId !== playerId);
      if (!missing.length) return;
      if (cfg.proposalMode === 'last' && missing.length !== 1) return;
      missing.forEach((tile) => {
        const prop = game.properties[tile.i];
        if (!prop || !prop.ownerId || prop.ownerId === playerId) return;
        const target = Engine.playerById(game, prop.ownerId);
        if (!target || target.bankrupt) return;
        if (propertyInTrade(game, tile.i)) return;
        candidates.push({
          tile,
          target,
          priority: missing.length === 1 ? 0 : 1,
          missingCount: missing.length,
          reason: 'completion'
        });
      });
    });
  }
  if (!candidates.length) return null;
  candidates.sort((a, b) => {
    if (a.priority !== b.priority) return a.priority - b.priority;
    if (a.missingCount !== b.missingCount) return a.missingCount - b.missingCount;
    return b.tile.price - a.tile.price;
  });
  const chosen = candidates[0];
  const value = propertyValue(game, chosen.tile.i);
  const factor = chosen.reason === 'completion'
    ? cfg.proposalFactor
    : Math.max(1.1, cfg.proposalFactor - 0.15);
  let offer = Math.ceil((value * factor) / 100) * 100;
  const playerDebt = bankDebt(player);
  const targetDebt = bankDebt(chosen.target);
  if (playerDebt > 0 && targetDebt > 0) offer = Math.round(value);
  else if (playerDebt > 0) offer = Math.min(offer, Math.floor(value));
  else if (targetDebt > 0) offer = Math.max(offer, Math.ceil(value));
  const maxCash = Math.floor(player.cash - cfg.reserve);
  offer = Math.min(offer, maxCash);
  if (offer < 0) return null;
  if (offer > player.cash) return null;
  if (playerDebt > 0 && offer > value) return null;
  if (targetDebt > 0 && offer < value) return null;
  if (offer < Math.ceil(value * 0.6)) return null;
  if (offer > Math.floor(value / 0.6)) return null;
  return {
    action: 'tradePropose',
    payload: {
      toId: chosen.target.id,
      giveProps: [],
      wantProps: [chosen.tile.i],
      giveCash: offer,
      wantCash: 0,
      message: chosen.reason === 'completion'
        ? `我想凑齐「${chosen.tile.group}」街区，现金出价 ${offer}。`
        : `我想收下「${chosen.tile.name}」作为分散配置，现金出价 ${offer}。`
    }
  };
}

function chooseRoll(game, player, cfg) {
  if (player.inJail) {
    if ((player.getOutCards || 0) > 0) return { action: 'useJailCard', payload: {} };
    if (player.cash - cfg.reserve >= D.JAIL_BAIL) {
      return { action: 'payJail', payload: {} };
    }
    return { action: 'roll', payload: {} };
  }
  if (!game.turn.hasRolled || game.turn.extraRoll) return { action: 'roll', payload: {} };
  return { action: 'endTurn', payload: {} };
}

function chooseAwaitEnd(game, player, cfg) {
  const arrears = chooseArrears(game, player, cfg);
  if (arrears) return arrears;
  const build = chooseBuild(game, player, cfg);
  if (build) return build;
  const repay = chooseBankRepay(game, player, cfg);
  if (repay) return repay;
  const liquidity = chooseLiquidityLoan(game, player, cfg);
  if (liquidity) return liquidity;
  return { action: 'endTurn', payload: {} };
}

function chooseAction(game, playerId, difficulty) {
  if (!game || game.phase === 'ended') return null;
  const player = Engine.playerById(game, playerId);
  if (!player || player.bankrupt) return null;
  if (game.phase === 'purchase' && game.pending && game.pending.playerId === playerId) {
    return choosePurchase(game, player, configFor(difficulty));
  }
  if (game.phase === 'upgrade' && game.pending && game.pending.playerId === playerId) {
    return chooseUpgrade(game, player, configFor(difficulty));
  }
  if (game.phase === 'card' && game.pending && game.pending.playerId === playerId) {
    return { action: game.pending.revealed ? 'cardAck' : 'cardReveal', payload: {} };
  }
  if (game.phase === 'rent' && game.pending && game.pending.playerId === playerId) {
    return { action: 'payRent', payload: {} };
  }
  if (game.phase === 'debt' && game.pending && game.pending.debtorId === playerId) {
    return chooseDebt(game, player, configFor(difficulty));
  }
  if (game.phase === 'auction' && game.auction && game.auction.turnId === playerId) {
    return chooseBid(game, player, configFor(difficulty));
  }
  if (!game.turn || game.turn.playerId !== playerId) return null;
  if (game.phase === 'awaitRoll') return chooseRoll(game, player, configFor(difficulty));
  if (game.phase === 'awaitEnd') return chooseAwaitEnd(game, player, configFor(difficulty));
  return null;
}

module.exports = {
  DIFFICULTIES,
  CONFIG,
  normalizeDifficulty,
  configFor,
  chooseAction,
  chooseTradeResponse,
  chooseTradeProposal,
  hasMandatoryDecision,
  propertyValue,
  tradeAssetValue,
  tradeLegal,
  wouldCompleteGroup
};
