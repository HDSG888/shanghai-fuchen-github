/*
 * 商海浮沉 · 共享静态数据
 * 同时供 Node 服务端（require）与浏览器（window.MG_DATA）使用。
 */
(function (root, factory) {
  const data = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = data;
  if (typeof window !== 'undefined') window.MG_DATA = data;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const GROUPS = {
    brown: { name: '古城', color: '#8a5a3b', light: '#e4c9ae', text: '#4a2d1c' },
    sky: { name: '山水', color: '#49a9bd', light: '#c8edf1', text: '#1d5d68' },
    rose: { name: '烟雨', color: '#d46c8d', light: '#f7d2dd', text: '#76263c' },
    orange: { name: '港湾', color: '#e78334', light: '#f9d8b6', text: '#71370c' },
    red: { name: '江湖', color: '#c7443e', light: '#f4c4bf', text: '#6b1714' },
    amber: { name: '中原', color: '#d3a52f', light: '#f6e4ac', text: '#6e5109' },
    green: { name: '关东', color: '#378963', light: '#c2e7d4', text: '#124c35' },
    blue: { name: '都会', color: '#36529d', light: '#c3cee9', text: '#172d61' },
    jiangnan: { name: '江南', color: '#7758a3', light: '#d9cee9', text: '#3b2358' },
    xibei: { name: '西域', color: '#a56348', light: '#edd2c1', text: '#5b2d1e' },
    lingnan: { name: '岭南', color: '#b25f6f', light: '#f0cfd4', text: '#5e2632' },
    zhongyuan: { name: '中原', color: '#6f8350', light: '#dbe5cf', text: '#2f4527' },
    xinan: { name: '西南', color: '#4f8a8b', light: '#cfe3e1', text: '#234b4b' }
  };

  const GROUP_ORDER = ['brown', 'sky', 'rose', 'orange', 'red', 'amber', 'green', 'blue', 'jiangnan', 'xibei', 'lingnan', 'zhongyuan', 'xinan'];

  const PLAYER_ICONS = [
    { id: 'fox', emoji: '🦊', color: '#c95347', label: '赤狐' },
    { id: 'whale', emoji: '🐳', color: '#356aa8', label: '蓝鲸' },
    { id: 'frog', emoji: '🐸', color: '#3d8a60', label: '青蛤' },
    { id: 'panda', emoji: '🐼', color: '#6d737c', label: '墨竹' },
    { id: 'owl', emoji: '🦉', color: '#8a6848', label: '夜枭' },
    { id: 'rabbit', emoji: '🐰', color: '#b46882', label: '粉兔' }
  ];

  const LARGE_BOARD_BASE = [
    { i: 0, type: 'go', name: '起点', sub: 'GO', desc: '经过或停留领取 ¥2000' },
    { i: 1, type: 'property', name: '大理巷', group: 'brown', price: 600, rent: 60 },
    { i: 2, type: 'property', name: '开封汴梁', group: 'zhongyuan', price: 2200, rent: 220 },
    { i: 3, type: 'property', name: '丽江路', group: 'brown', price: 700, rent: 70 },
    { i: 4, type: 'tax', name: '城市税', amount: 2000, taxRate: 0.05, desc: '按当前总资产的 5% 计税，税款进入免费停车奖池' },
    { i: 5, type: 'station', name: '北站', group: 'station', price: 2000 },
    { i: 6, type: 'property', name: '桂林街', group: 'sky', price: 1000, rent: 100 },
    { i: 7, type: 'chance', name: '机会', sub: 'CHANCE' },
    { i: 8, type: 'property', name: '阳朔湾', group: 'sky', price: 1100, rent: 110 },
    { i: 9, type: 'property', name: '漓江畔', group: 'sky', price: 1200, rent: 120 },
    { i: 10, type: 'utility', name: '电力公司', group: 'utility', price: 1500 },
    { i: 11, type: 'property', name: '凤凰城', group: 'rose', price: 1400, rent: 140 },
    { i: 12, type: 'property', name: '张家界', group: 'rose', price: 1600, rent: 160 },
    { i: 13, type: 'property', name: '芙蓉镇', group: 'rose', price: 1500, rent: 150 },
    { i: 14, type: 'jail', name: '监狱', sub: '探监', desc: '路过探监，不收取费用' },
    { i: 15, type: 'station', name: '西站', group: 'station', price: 2000 },
    { i: 16, type: 'property', name: '青岛湾', group: 'orange', price: 1800, rent: 180 },
    { i: 17, type: 'fate', name: '命运', sub: 'FATE' },
    { i: 18, type: 'property', name: '厦门港', group: 'orange', price: 1900, rent: 190 },
    { i: 19, type: 'property', name: '鼓浪屿', group: 'orange', price: 2000, rent: 200 },
    { i: 20, type: 'property', name: '南昌里', group: 'red', price: 2400, rent: 240 },
    { i: 21, type: 'property', name: '长沙街', group: 'red', price: 2200, rent: 220 },
    { i: 22, type: 'property', name: '太原晋祠', group: 'zhongyuan', price: 2300, rent: 230 },
    { i: 23, type: 'property', name: '武汉大道', group: 'red', price: 2300, rent: 230 },
    { i: 24, type: 'utility', name: '自来水厂', group: 'utility', price: 1500 },
    { i: 25, type: 'station', name: '南站', group: 'station', price: 2000 },
    { i: 26, type: 'property', name: '郑州路', group: 'amber', price: 2600, rent: 260 },
    { i: 27, type: 'property', name: '洛阳街', group: 'amber', price: 2700, rent: 270 },
    { i: 28, type: 'free', name: '免费停车', sub: 'FREE', desc: '领取奖池中的全部游戏币' },
    { i: 29, type: 'property', name: '西安府', group: 'amber', price: 2800, rent: 280 },
    { i: 30, type: 'chance', name: '机会', sub: 'CHANCE' },
    { i: 31, type: 'property', name: '天津卫', group: 'green', price: 3000, rent: 300 },
    { i: 32, type: 'property', name: '沈阳路', group: 'green', price: 3100, rent: 310 },
    { i: 33, type: 'fate', name: '命运', sub: 'FATE' },
    { i: 34, type: 'property', name: '大连湾', group: 'green', price: 3300, rent: 330 },
    { i: 35, type: 'station', name: '东站', group: 'station', price: 2000 },
    { i: 36, type: 'property', name: '乌镇水乡', group: 'jiangnan', price: 2600, rent: 260 },
    { i: 37, type: 'property', name: '上海滩', group: 'blue', price: 3800, rent: 380 },
    { i: 38, type: 'tax', name: '奢侈税', amount: 3000, taxRate: 0.05, desc: '按当前总资产的 5% 计税，税款进入免费停车奖池' },
    { i: 39, type: 'property', name: '北京王府', group: 'blue', price: 4200, rent: 420 },
    { i: 40, type: 'property', name: '苏州园林', group: 'jiangnan', price: 2400, rent: 240 },
    { i: 41, type: 'property', name: '杭州西湖', group: 'jiangnan', price: 2500, rent: 250 },
    { i: 42, type: 'gotojail', name: '入狱', sub: 'GO TO JAIL', desc: '直接进入监狱，不经过起点' },
    { i: 43, type: 'property', name: '南京秦淮', group: 'jiangnan', price: 2700, rent: 270 },
    { i: 44, type: 'property', name: '敦煌莫高窟', group: 'xibei', price: 3000, rent: 300 },
    { i: 45, type: 'property', name: '拉萨布达拉', group: 'xibei', price: 3100, rent: 310 },
    { i: 46, type: 'property', name: '乌鲁木齐', group: 'xibei', price: 3200, rent: 320 },
    { i: 47, type: 'property', name: '喀什古城', group: 'xibei', price: 3300, rent: 330 },
    { i: 48, type: 'property', name: '广州珠江', group: 'lingnan', price: 2800, rent: 280 },
    { i: 49, type: 'property', name: '深圳前海', group: 'lingnan', price: 2900, rent: 290 },
    { i: 50, type: 'property', name: '珠海情侣路', group: 'lingnan', price: 3000, rent: 300 },
    { i: 51, type: 'property', name: '佛山祖庙', group: 'lingnan', price: 3100, rent: 310 },
    { i: 52, type: 'property', name: '安阳殷墟', group: 'zhongyuan', price: 2400, rent: 240 },
    { i: 53, type: 'property', name: '重庆山城', group: 'xinan', price: 2500, rent: 250 },
    { i: 54, type: 'property', name: '成都锦里', group: 'xinan', price: 2600, rent: 260 },
    { i: 55, type: 'property', name: '昆明滇池', group: 'xinan', price: 2700, rent: 270 }
  ];

  // Large board: 17 x 14 perimeter (58 tiles), square cells and a wider table.
  // Corners are 0 / 16 / 29 / 45. One extra Chance and Fate pair makes 58.
  const LARGE_BOARD_LAYOUT = [
    ...Array.from({ length: 14 }, (_, i) => i),
    'chance', 'fate', 14,
    ...Array.from({ length: 12 }, (_, i) => 15 + i),
    28, 27,
    ...Array.from({ length: 13 }, (_, i) => 29 + i),
    55, 42,
    ...Array.from({ length: 12 }, (_, i) => 43 + i)
  ];
  const LARGE_BOARD = LARGE_BOARD_LAYOUT.map((ref, i) => {
    if (ref === 'chance') return { i, type: 'chance', name: '机会', sub: 'CHANCE' };
    if (ref === 'fate') return { i, type: 'fate', name: '命运', sub: 'FATE' };
    return { ...LARGE_BOARD_BASE[ref], i };
  });

  const EARLY_CITY_NAMES = [
    '大理巷', '丽江路',
    '桂林街', '阳朔湾', '漓江畔',
    '凤凰城', '张家界', '芙蓉镇',
    '青岛湾', '厦门港', '鼓浪屿',
    '南昌里', '长沙街', '武汉大道',
    '郑州路', '洛阳街', '西安府',
    '天津卫', '沈阳路', '大连湾'
  ];
  const JIANGNAN_NAMES = ['乌镇水乡', '苏州园林', '杭州西湖', '南京秦淮'];
  const XIBEI_NAMES = ['敦煌莫高窟', '拉萨布达拉', '乌鲁木齐', '喀什古城'];
  const LINGNAN_NAMES = ['广州珠江', '深圳前海', '珠海情侣路', '佛山祖庙'];

  const SMALL_CITY_NAMES = [...EARLY_CITY_NAMES, ...JIANGNAN_NAMES, ...XIBEI_NAMES];
  const MEDIUM_CITY_NAMES = [...SMALL_CITY_NAMES, ...LINGNAN_NAMES];

  function sourceTile(name) {
    const tile = LARGE_BOARD.find((item) => item.name === name);
    if (!tile) throw new Error(`Unknown city tile: ${name}`);
    return tile;
  }

  function compactBoard(size, cityNames, layout) {
    const board = new Array(size);
    const put = (index, tile) => {
      board[index] = { ...tile, i: index };
    };
    const byType = (type) => LARGE_BOARD.filter((tile) => tile.type === type).sort((a, b) => a.i - b.i);

    const specials = {
      go: sourceTile('起点'),
      jail: sourceTile('监狱'),
      free: sourceTile('免费停车'),
      gotojail: sourceTile('入狱')
    };
    put(0, specials.go);
    put(size / 4, specials.jail);
    put(size / 2, specials.free);
    put((size * 3) / 4, specials.gotojail);

    const stations = byType('station');
    layout.stations.forEach((index, i) => put(index, stations[i]));
    const utilities = byType('utility');
    layout.utilities.forEach((index, i) => put(index, utilities[i]));

    const chances = byType('chance');
    layout.chance.forEach((index, i) => put(index, chances[i % chances.length]));
    const fates = byType('fate');
    layout.fate.forEach((index, i) => put(index, fates[i % fates.length]));

    if (layout.taxes) {
      const taxes = byType('tax');
      layout.taxes.forEach((index, i) => put(index, taxes[i % taxes.length]));
    }

    const cities = cityNames.map(sourceTile);
    let cityIndex = 0;
    for (let i = 0; i < size; i += 1) {
      if (board[i]) continue;
      if (cityIndex >= cities.length) throw new Error('Board layout has too few cities.');
      put(i, cities[cityIndex]);
      cityIndex += 1;
    }
    if (cityIndex !== cities.length) throw new Error('Board layout has too many cities.');
    if (board.some((tile) => !tile)) throw new Error('Board layout has empty tiles.');
    return board;
  }

  const BOARDS = {
    small: compactBoard(40, SMALL_CITY_NAMES, {
      stations: [5, 15, 25, 35],
      utilities: [7, 27],
      chance: [2],
      fate: [16]
    }),
    medium: compactBoard(48, MEDIUM_CITY_NAMES, {
      stations: [6, 18, 30, 42],
      utilities: [10, 34],
      chance: [2, 26],
      fate: [14, 38],
      taxes: [4, 40]
    }),
    large: LARGE_BOARD
  };

  Object.values(BOARDS).forEach((board) => {
    board.forEach((tile) => {
      if (tile.group && GROUPS[tile.group]) tile.color = GROUPS[tile.group].color;
      if (tile.type === 'station') tile.color = '#56616b';
      if (tile.type === 'utility') tile.color = '#697f86';
    });
  });

  const BOARD = BOARDS.large;
  const BOARD_PRESETS = {
    small: {
      id: 'small',
      name: '小棋盘',
      tiles: 40,
      side: 10,
      cols: 11,
      rows: 11,
      cityCount: 28,
      chanceCount: 1,
      fateCount: 1,
      bankReserve: 175000,
      maxPlayers: 5,
      recommended: '2–3 人',
      desc: '节奏快，最多 5 人，建议 2–3 人'
    },
    medium: {
      id: 'medium',
      name: '中棋盘',
      tiles: 48,
      side: 12,
      cols: 13,
      rows: 13,
      cityCount: 32,
      chanceCount: 2,
      fateCount: 2,
      bankReserve: 200000,
      maxPlayers: 5,
      recommended: '3–5 人',
      desc: '均衡，最多 5 人，建议 3–5 人'
    },
    large: {
      id: 'large',
      name: '大棋盘',
      tiles: 58,
      side: 14,
      cols: 17,
      rows: 14,
      cityCount: 40,
      chanceCount: 3,
      fateCount: 3,
      bankReserve: 250000,
      maxPlayers: 6,
      recommended: '4–6 人',
      desc: '完整城市版，最多 6 人，建议 4–6 人'
    }
  };

  const JAIL_INDEX = BOARD.find((tile) => tile.type === 'jail').i;
  const FREE_PARKING_INDEX = BOARD.find((tile) => tile.type === 'free').i;
  const GO_TO_JAIL_INDEX = BOARD.find((tile) => tile.type === 'gotojail').i;

  const STATION_RENTS = [250, 500, 1000, 2000];
  const UTILITY_MULTIPLIERS = { one: 8, both: 20 };
  const RENT_MULTIPLIERS = [1, 3, 6, 10, 15];
  const LEVEL_NAMES = ['空地', '木屋', '洋房', '别墅', '庄园'];
  const MAX_LEVEL = 4;
  const JAIL_BAIL = 1000;
  const GO_BONUS = 2000;
  const AUCTION_MIN = 100;
  const AUCTION_STEP = 100;
  const UTILITY_INCOME = 300;
  const FREE_PARKING_BASE = 500;
  const BANK_RESERVE = 250000;
  const BANK_MAX_LOAN = 100000;
  const BANK_MIN_LOAN = 500;
  const BANK_STEP = 100;

  const CHANCE_CARDS = [
    { id: 'c01', deck: 'chance', title: '牛市红利', text: '你持有的基金迎来大涨，领取分红 ¥3000。', effect: { type: 'gain', amount: 3000 } },
    { id: 'c02', deck: 'chance', title: '城市焕新', text: '参与城市更新，每处地产按等级支付 ¥500 维护费。', effect: { type: 'repair', perLevel: 500 } },
    { id: 'c03', deck: 'chance', title: '迟到的罚单', text: '违章停车被贴条，支付 ¥1200，罚金进入免费停车场奖池。', effect: { type: 'pay', amount: 1200, pot: true } },
    { id: 'c04', deck: 'chance', title: '幸运抽奖', text: '商场周年庆抽中头奖，获得 ¥5000。', effect: { type: 'gain', amount: 5000 } },
    { id: 'c05', deck: 'chance', title: '免费出狱卡', text: '保留此卡，可在入狱后免费出狱一次。', effect: { type: 'outCard' } },
    { id: 'c06', deck: 'chance', title: '一路顺风', text: '搭乘高铁返回起点，领取 ¥2000。', effect: { type: 'moveTo', target: 0, collectGo: true } },
    { id: 'c07', deck: 'chance', title: '税务稽查', text: '账目被抽查，补缴税款 ¥2000，税款进入免费停车场奖池。', effect: { type: 'pay', amount: 2000, pot: true } },
    { id: 'c08', deck: 'chance', title: '商会红包', text: '商会向所有玩家派发红包，每人获得 ¥600。', effect: { type: 'allGain', amount: 600 } },
    { id: 'c09', deck: 'chance', title: '走错路口', text: '导航失灵，后退 3 格。', effect: { type: 'moveBack', steps: 3 } },
    { id: 'c10', deck: 'chance', title: '顺风车', text: '搭上顺风车，直达免费停车场；下一回合不能投骰。', effect: { type: 'moveTo', targetType: 'free', collectGo: false } },
    { id: 'c11', deck: 'chance', title: '银行系统故障', text: '账户多出一笔钱，获得 ¥1500。', effect: { type: 'gain', amount: 1500 } },
    { id: 'c12', deck: 'chance', title: '慈善晚宴', text: '出席慈善晚宴并捐款 ¥2000。', effect: { type: 'pay', amount: 2000 } },
    { id: 'c13', deck: 'chance', title: '高铁贵宾', text: '前进到最近的车站；若已有主人，支付双倍租金。', effect: { type: 'nearest', kind: 'station', doubleRent: true } },
    { id: 'c14', deck: 'chance', title: '设计大奖', text: '你的作品获得城市设计大奖，奖金 ¥2500。', effect: { type: 'gain', amount: 2500 } },
    { id: 'c15', deck: 'chance', title: '牢狱之灾', text: '涉嫌违规经营，立即入狱。', effect: { type: 'jail' } },
    { id: 'c16', deck: 'chance', title: '天使投资', text: '一位投资人看中了你的项目，获得 ¥4000。', effect: { type: 'gain', amount: 4000 } },
    { id: 'c17', deck: 'chance', title: '直播带货', text: '你的直播间冲上热榜，一场直播净赚 ¥2800。', effect: { type: 'gain', amount: 2800 } },
    { id: 'c18', deck: 'chance', title: '临时封路', text: '施工封路，你不得不后退 2 格。', effect: { type: 'moveBack', steps: 2 } },
    { id: 'c19', deck: 'chance', title: '保险理赔', text: '商业保险生效，获得理赔金 ¥1800。', effect: { type: 'gain', amount: 1800 } },
    { id: 'c20', deck: 'chance', title: '商圈嘉年华', text: '商圈举办嘉年华，所有玩家各获得 ¥800。', effect: { type: 'allGain', amount: 800 } },
    { id: 'c21', deck: 'chance', title: '仓库火灾', text: '仓库意外失火，每级建筑支付 ¥300 修缮费。', effect: { type: 'repair', perLevel: 300 } },
    { id: 'c22', deck: 'chance', title: '高铁直达', text: '前进到最近的车站；若已有主人，支付双倍租金。', effect: { type: 'nearest', kind: 'station', doubleRent: true } },
    { id: 'c23', deck: 'chance', title: '投资失利', text: '一笔高风险投资血本无归，损失 ¥1800。', effect: { type: 'pay', amount: 1800 } },
    { id: 'c24', deck: 'chance', title: '城市更新中标', text: '你的公司中标旧城改造项目，获得 ¥3500。', effect: { type: 'gain', amount: 3500 } },
    { id: 'c25', deck: 'chance', title: '市政园林费', text: '缴纳市政园林费 ¥800，费用进入免费停车场奖池。', effect: { type: 'pay', amount: 800, pot: true } },
    { id: 'c26', deck: 'chance', title: '公共设施维护费', text: '缴纳公共设施维护费 ¥600，费用进入免费停车场奖池。', effect: { type: 'pay', amount: 600, pot: true } },
    { id: 'c27', deck: 'chance', title: '城市文化节', text: '参与城市文化节，获得补贴 ¥1800。', effect: { type: 'gain', amount: 1800 } },
    { id: 'c28', deck: 'chance', title: '旧城改造补贴', text: '旧城改造项目获批，获得补贴 ¥2400。', effect: { type: 'gain', amount: 2400 } }
  ];

  const FATE_CARDS = [
    { id: 'f01', deck: 'fate', title: '远方遗产', text: '继承了一笔远方亲戚的遗产，获得 ¥4000。', effect: { type: 'gain', amount: 4000 } },
    { id: 'f02', deck: 'fate', title: '医疗账单', text: '突发疾病住院，支付 ¥1500。', effect: { type: 'pay', amount: 1500 } },
    { id: 'f03', deck: 'fate', title: '特赦令', text: '保留此卡，可在入狱后免费出狱一次。', effect: { type: 'outCard' } },
    { id: 'f04', deck: 'fate', title: '股市飘红', text: '重仓股涨停，获得 ¥2500。', effect: { type: 'gain', amount: 2500 } },
    { id: 'f05', deck: 'fate', title: '股市跳水', text: '投资失利，损失 ¥2500。', effect: { type: 'pay', amount: 2500 } },
    { id: 'f06', deck: 'fate', title: '故乡召唤', text: '回到起点，领取 ¥2000。', effect: { type: 'moveTo', target: 0, collectGo: true } },
    { id: 'f07', deck: 'fate', title: '房屋检修', text: '所有地产需要检修，每级建筑支付 ¥400。', effect: { type: 'repair', perLevel: 400 } },
    { id: 'f08', deck: 'fate', title: '老友还款', text: '多年未见的老友归还借款，获得 ¥1200。', effect: { type: 'gain', amount: 1200 } },
    { id: 'f09', deck: 'fate', title: '海岛度假', text: '说走就走的旅行，花费 ¥1200。', effect: { type: 'pay', amount: 1200 } },
    { id: 'f10', deck: 'fate', title: '全城分红', text: '城市基金分红，所有玩家各获得 ¥500。', effect: { type: 'allGain', amount: 500 } },
    { id: 'f11', deck: 'fate', title: '最近的水厂', text: '前进到最近的公用事业；若已有主人，支付双倍租金。', effect: { type: 'nearest', kind: 'utility', doubleRent: true } },
    { id: 'f12', deck: 'fate', title: '探监日', text: '前往监狱探监，只是路过。', effect: { type: 'moveTo', targetType: 'jail', collectGo: false } },
    { id: 'f13', deck: 'fate', title: '创业补贴', text: '申请到创业扶持资金 ¥3000。', effect: { type: 'gain', amount: 3000 } },
    { id: 'f14', deck: 'fate', title: '电梯维修', text: '办公楼电梯大修，支付 ¥800。', effect: { type: 'pay', amount: 800 } },
    { id: 'f15', deck: 'fate', title: '生日礼物', text: '朋友们凑钱送了你一份大礼，获得 ¥1800。', effect: { type: 'gain', amount: 1800 } },
    { id: 'f16', deck: 'fate', title: '城市搬迁', text: '市政规划调整，搬到免费停车场；下一回合不能投骰。', effect: { type: 'moveTo', targetType: 'free', collectGo: false } },
    { id: 'f17', deck: 'fate', title: '意外奖金', text: '你被评为社区优秀商户，获得奖金 ¥1600。', effect: { type: 'gain', amount: 1600 } },
    { id: 'f18', deck: 'fate', title: '亲情赞助', text: '家人支持你的事业，赞助 ¥2200。', effect: { type: 'gain', amount: 2200 } },
    { id: 'f19', deck: 'fate', title: '水管爆裂', text: '名下物业水管爆裂，每级建筑支付 ¥250 维修费。', effect: { type: 'repair', perLevel: 250 } },
    { id: 'f20', deck: 'fate', title: '行业协会分红', text: '行业协会发放分红，所有玩家各获得 ¥400。', effect: { type: 'allGain', amount: 400 } },
    { id: 'f21', deck: 'fate', title: '旧友邀约', text: '老友约你去免费停车场叙旧；下一回合不能投骰。', effect: { type: 'moveTo', targetType: 'free', collectGo: false } },
    { id: 'f22', deck: 'fate', title: '海外汇款', text: '海外客户汇来一笔货款，获得 ¥3200。', effect: { type: 'gain', amount: 3200 } },
    { id: 'f23', deck: 'fate', title: '法律诉讼', text: '一场商业纠纷败诉，支付律师费 ¥2200。', effect: { type: 'pay', amount: 2200 } },
    { id: 'f24', deck: 'fate', title: '拆迁补偿', text: '老宅被纳入拆迁范围，获得补偿款 ¥4500。', effect: { type: 'gain', amount: 4500 } },
    { id: 'f25', deck: 'fate', title: '社区建设费', text: '缴纳社区建设费 ¥700，费用进入免费停车场奖池。', effect: { type: 'pay', amount: 700, pot: true } },
    { id: 'f26', deck: 'fate', title: '城市清洁费', text: '缴纳城市清洁费 ¥500，费用进入免费停车场奖池。', effect: { type: 'pay', amount: 500, pot: true } },
    { id: 'f27', deck: 'fate', title: '家族基金', text: '家族基金分红，获得 ¥2000。', effect: { type: 'gain', amount: 2000 } },
    { id: 'f28', deck: 'fate', title: '老宅租金', text: '将老宅出租，获得租金 ¥1500。', effect: { type: 'gain', amount: 1500 } }
  ];

  function getGroupTiles(groupKey, board) {
    return (board || BOARD).filter((tile) => tile.group === groupKey);
  }

  function getBuildCost(tile) {
    if (!tile || tile.type !== 'property') return 0;
    return Math.ceil((tile.price * 0.5) / 100) * 100;
  }

  function getMortgageValue(tile) {
    if (!tile || !tile.price) return 0;
    return Math.floor((tile.price * 0.5) / 10) * 10;
  }

  function getRedeemCost(tile) {
    const mortgage = getMortgageValue(tile);
    return mortgage + Math.ceil((mortgage * 0.1) / 10) * 10;
  }

  const DATA = {
    BRAND: '商海浮沉',
    BRAND_EN: 'MERCHANT TYCOON',
    GROUPS,
    GROUP_ORDER,
    PLAYER_ICONS,
    BOARD,
    BOARDS,
    BOARD_PRESETS,
    STATION_RENTS,
    JAIL_INDEX,
    FREE_PARKING_INDEX,
    GO_TO_JAIL_INDEX,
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
    BANK_RESERVE,
    BANK_RESERVE_MIN: 50000,
    BANK_RESERVE_MAX: 2000000,
    BANK_RESERVE_STEP: 5000,
    BANK_MAX_LOAN,
    BANK_MIN_LOAN,
    BANK_STEP,
    CHANCE_CARDS,
    FATE_CARDS,
    getGroupTiles,
    getBuildCost,
    getMortgageValue,
    getRedeemCost
  };

  return DATA;
});