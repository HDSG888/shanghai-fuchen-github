/* Lightweight client-side UI localization.
   City names, player names, room codes, server logs and errors intentionally stay Chinese. */
(function () {
  'use strict';

  const LANG_KEY = 'shanghai_fuchen.lang.v1';
  const STRESS_KEY = 'shanghai_fuchen.ruStress.v1';

  const EN = {
    '现金': 'Cash',
    '存款': 'Savings',
    '贷款': 'Loan',
    '欠息': 'Arrears',
    '本金': 'Principal',
    '银行': 'Bank',
    '玩家': 'Player',
    '房间': 'Room',
    '关闭房间': 'Close room',
    '关闭': 'Close',
    '取消': 'Cancel',
    '离开': 'Leave',
    '在线': 'Online',
    '连接中': 'Connecting',
    '房主': 'Host',
    '已准备': 'Ready',
    '未准备': 'Not ready',
    '离线': 'Offline',
    '空位': 'Empty',
    '等待入座': 'Waiting for player',
    '可选': 'Available',
    '我的': 'Mine',
    '我的图标': 'My icon',
    '复制邀请': 'Copy invite',
    '复制房间号': 'Copy room code',
    '复制邀请链接': 'Copy invite link',
    '加入房间': 'Join room',
    '创建房间': 'Create room',
    '开局': 'Start',
    '规则': 'Rules',
    '主题': 'Theme',
    '切换界面主题': 'Change interface theme',
    '查看游戏规则': 'View game rules',
    '房间号': 'Room code',
    '称号': 'Name',
    '你的称号': 'Your name',
    '你的名字': 'Your name',
    '例如：沈万三': 'e.g. Shen Wansan',
    '6 位代码': '6-digit code',
    '或加入一场正在等待的牌局': 'or join a table that is waiting',
    '同一 Wi-Fi / 局域网内打开本机地址即可联机。无需注册，刷新页面会自动回到牌桌。': 'Open this address on the same Wi-Fi / LAN to play. No registration needed; refreshing returns you to the table.',
    '牌桌规则': 'Table rules',
    '房主可调整开局设置，开局后锁定。': 'The host can adjust settings before the game; they lock after start.',
    '棋盘尺寸': 'Board size',
    '初始资金': 'Starting cash',
    '银行初始准备金': 'Starting bank reserve',
    '每回合限时': 'Turn timer',
    '胜利条件': 'Win condition',
    '最后存活': 'Last standing',
    '限定轮次': 'Round limit',
    '轮次上限（每人行动一次为一轮）': 'Round limit (one action per player per round)',
    '开始游戏': 'Start game',
    '我准备好了': "I'm ready",
    '取消准备': 'Not ready',
    '至少需要 2 名玩家。': 'At least 2 players are required.',
    '全员准备完毕，可以开局。': 'Everyone is ready. The host can start.',
    '等待所有玩家准备。': 'Waiting for all players to ready up.',
    '等待房主开局…': 'Waiting for the host to start…',
    '你是房主，全部玩家连接并准备后即可开始。': 'You are the host. Start when everyone is online and ready.',
    '等待房主调整设置并开始游戏。': 'Waiting for the host to adjust settings and start.',
    '全员在线，牌桌就绪。': 'Everyone is online; the table is ready.',
    '有玩家尚未建立连接。': 'Some players are not connected.',
    '生存赛': 'Survival',
    '资产赛': 'Asset race',
    '第': 'Round',
    '轮': '',
    '奖池': 'Pot',
    '当前回合': 'CURRENT TURN',
    '等待': 'Waiting',
    '查看棋盘': 'View board',
    '退出专注': 'Exit focus',
    '全屏': 'Fullscreen',
    '退出全屏': 'Exit fullscreen',
    '缩小棋盘': 'Zoom out',
    '放大棋盘': 'Zoom in',
    '牌局已经结束': 'The game has ended',
    '本局结束。': 'Game over.',
    '查看战绩': 'View results',
    '交易': 'Trade',
    '资产': 'Assets',
    '动态': 'Log',
    '城市银行': 'City Bank',
    '资产排行': 'Net worth',
    '存款利率': 'Deposit rate',
    '贷款利率': 'Loan rate',
    '贷款本金': 'Loan principal',
    '总资产': 'Net worth',
    '资金池': 'Liquidity',
    '存款池': 'Deposits',
    '阶梯贷款利率': 'Tiered loan rates',
    '我的现金': 'My cash',
    '我的存款': 'My savings',
    '可借额度': 'Available credit',
    '我的贷款利率': 'My loan rate',
    '银行待售资产': 'Bank-owned assets',
    '落地可购买': 'Buy when landed',
    '取款': 'Withdraw',
    '还款': 'Repay',
    '存款总量': 'Total deposits',
    '资金利用率': 'Utilization',
    '输入金额': 'Enter amount',
    '全部': 'All',
    '清空': 'Clear',
    '存入现金': 'Deposit cash',
    '取回存款': 'Withdraw savings',
    '申请贷款': 'Apply for loan',
    '偿还贷款': 'Repay loan',
    '可用上限': 'Available',
    '竞拍': 'Auction',
    '当前最高': 'Current high',
    '领先': 'Leading',
    '尚无出价': 'No bids yet',
    '最低下一口': 'Next minimum',
    '出价': 'Bid',
    '放弃': 'Pass',
    '已放弃': 'Passed',
    '出价中': 'Bidding',
    '取存款': 'Withdraw savings',
    '底价': 'Reserve',
    '每次加价至少': 'Minimum increment',
    '拍卖所得归银行。出价最高者获得地契，其他人不承担费用。': 'Auction proceeds go to the bank. The highest bidder gets the deed; others pay nothing.',
    '买下': 'Buy',
    '放弃并拍卖': 'Decline & auction',
    '暂不开发': 'Skip development',
    '支付欠款': 'Pay debt',
    '宣布破产': 'Declare bankruptcy',
    '确认破产': 'Confirm bankruptcy',
    '查看地契': 'View deed',
    '地契': 'Deed',
    '租金': 'Rent',
    '抵押': 'Mortgage',
    '赎回': 'Redeem',
    '加盖': 'Build',
    '出售': 'Sell',
    '业主': 'Owner',
    '已抵押': 'Mortgaged',
    '机会': 'Chance',
    '命运': 'Fate',
    '免费停车': 'Free Parking',
    '入狱': 'Go to Jail',
    '监狱': 'Jail',
    '起点': 'Start',
    '城市税': 'City Tax',
    '奢侈税': 'Luxury Tax',
    '车站': 'Station',
    '公用事业': 'Utility',
    '游戏结束。': 'Game over.',
    '游戏已经结束。': 'The game has ended.',
    '再来一局': 'Play again',
    '返回大厅': 'Back to lobby',
    '发起交易': 'Propose trade',
    '接受交易': 'Accept trade',
    '拒绝': 'Reject',
    '取消邀请': 'Cancel offer',
    '提供': 'Offers',
    '交易报价': 'Trade offer',
    '等待对方回应': 'Waiting for response',
    '暂无可交易对象': 'No one to trade with',
    '已出局': 'Eliminated',
    '准备': 'Ready',
    '网络': 'Network',
    '语言': 'Language',
    '选择语言': 'Choose language',
    '显示俄语重音': 'Show Russian stress marks',
    '棋盘中的城市名称保留中文，以尊重当地文化。': 'City names on the board remain in Chinese to respect local culture.',
    '局域网联机 · 2–6 人': 'LAN multiplayer · 2–6 players',
    '◐ 主题': '◐ Theme',
    '? 规则': '? Rules',
    '一局商战': 'One deal',
    '见真章': 'truth revealed',
    '买下街区，收租扩张，在谈判桌上翻云覆雨。': 'Buy districts, collect rent, and outnegotiate everyone at the table.',
    '当最后一位对手破产，整座城市都是你的。': 'When the last rival goes bankrupt, the whole city is yours.',
    '40 / 48 / 58 格可选棋盘': '40 / 48 / 58 tile boards',
    '房主自定义银行准备金': 'Custom bank reserve',
    '实时联机': 'Live multiplayer',
    '入局': 'Join the table',
    '掷骰与环游': 'Dice & movement',
    '双骰奖励、连续双骰入狱、经过起点领薪。': 'Doubles grant extra moves; three doubles send you to jail; passing Start pays a salary.',
    '地产与租金': 'Property & rent',
    '集齐同色街区，均衡建造四级建筑，抵押融资。': 'Complete color groups, build four levels evenly, and mortgage for liquidity.',
    '谈判与拍卖': 'Negotiation & auction',
    '现金加地产自由报价；流拍地产现场竞拍。': 'Offer cash and property freely; declined properties go to live auction.',
    '破产与终局': 'Bankruptcy & endgame',
    '现金断裂即清算出局；最后存活者接管城市。': 'Run out of cash and you are liquidated; the last survivor takes the city.',
    '由 HDSG & deepseek-v4.1 制作': 'Made by HDSG & deepseek-v4.1',
    '点击格子查看地契 ·': 'Click a tile to view its deed ·',
    '规则说明': 'Rules',
    '头像 = 玩家位置': 'Avatar = player position',
    '左上色角 = 业主': 'Top-left color = owner',
    '连接中断，正在重新连接…': 'Connection lost, reconnecting…',
    '等朋友入座，': 'Wait for your friends,',
    '再让这座城市沸腾。': 'then let the city come alive.',
    '把房间号或邀请链接发给同一局域网内的朋友。最多 6 人；小 / 中棋盘最多 5 人。所有人准备后由房主开局。': 'Send the room code or invite link to friends on the same LAN. Up to 6 players; small / medium boards support 5. The host starts when everyone is ready.',
    '7 选 1 · 同一房间内先到先得': '7 icons · first come, first served',
    '城市与机会/命运数量随尺寸变化': 'Cities and Chance/Fate counts scale with board size',
    '小棋盘': 'Small board',
    '中棋盘': 'Medium board',
    '大棋盘': 'Large board',
    '40 格 · 28 城': '40 tiles · 28 cities',
    '48 格 · 32 城': '48 tiles · 32 cities',
    '58 格 · 40 城': '58 tiles · 40 cities',
    '机会 1 / 命运 1': 'Chance 1 / Fate 1',
    '机会 2 / 命运 2': 'Chance 2 / Fate 2',
    '最多 5 人 · 建议 2–3 人': 'Max 5 players · 2–3 recommended',
    '最多 5 人 · 建议 3–5 人': 'Max 5 players · 3–5 recommended',
    '最多 6 人 · 建议 4–6 人': 'Max 6 players · 4–6 recommended',
    '1.2 万': '12k',
    '1.5 万': '15k',
    '2 万': '20k',
    '3 万': '30k',
    '最低 5 万 · 最高 200 万': 'Min 50k · Max 2M',
    '用建议 ¥1,000,000': 'Use suggested ¥1,000,000',
    '按 40 处城市地产建议；修改棋盘尺寸会自动带入建议值，也可自行调整。大棋盘最多 6 人，建议 4–6 人。': 'Suggested for 40 city properties; changing board size loads the suggested reserve. Large board supports up to 6 players (4–6 recommended).',
    '不限时': 'No limit',
    '存': 'Dep.',
    '贷': 'Loan',
    '地段决定价值 · 谈判决定命运': 'Location creates value · negotiation decides fate',
    '经过 +¥2,000': 'Pass +¥2,000',
    '掷出两枚骰子，沿着城市版图前进。掷出双骰可以再行动一次。': 'Roll two dice and move around the city. Doubles grant another action.',
    '掷骰子': 'Roll dice',
    '银行池': 'Bank pot',
    '最新': 'Latest',
    '牌桌': 'Table',
    '你': 'You',
    '按总资产（扣除贷款）': 'By net worth (after loans)',
    '本局棋盘': 'This board',
    '城市地产': 'City properties',
    '银行准备金': 'Bank reserve',
    '机会 / 命运': 'Chance / Fate',
    '牌桌情报': 'Table intel',
    '银行资金池': 'Bank liquidity',
    '+¥300/处': '+¥300 each',
    '前往银行': 'Open bank',
    '交易谈判': 'Trade & negotiate',
    '认输 · 宣布破产': 'Surrender · bankruptcy',
    '回到自己的地产可加盖；存款利率随存款量浮动，贷款按 2% / 3% / 4.5% 阶梯计息。': 'Return to your property to build; deposit rates float with deposits, loans use 2% / 3% / 4.5% tiers.',
    '等待掷骰': 'Waiting to roll',
    '买下这块地吗？': 'Buy this property?',
    '你的现金': 'Your cash',
    '成交后余额': 'Balance after purchase',
    '购买': 'Buy',
    '买下后，其他玩家落在该格需要支付租金；再次回到这里即可加盖，集齐同色街区后空地租金翻倍。': 'Once bought, other players pay rent when landing here. Return here to build; completing the color group doubles vacant-land rent.',
    '现金不足，无法购买。放弃后该地产将进入拍卖，所有玩家均可竞拍。': 'Not enough cash. If you decline, the property goes to auction for all players.',
    '回到自己的街区': 'Back on your block',
    '当前': 'Current',
    '加盖后': 'After building',
    '租金': 'Rent',
    '加盖费用': 'Build cost',
    '加盖后，其他玩家经过这里要支付更高的租金。每处地产最高可升级至「庄园」。': 'Building raises the rent others pay here. Each property can reach Manor level.',
    '机会卡': 'Chance card',
    '命运卡': 'Fate card',
    '翻开后立即执行': 'Reveal and resolve',
    '等待对方翻开': 'Waiting for the other player',
    '收下并执行': 'Accept and resolve',
    '等待对方执行': 'Waiting for the other player',
    '需要筹措资金': 'Raise funds',
    '还差': 'Short by',
    '现金不足以支付欠款。请抵押地产或出售建筑筹钱；如果无论如何都无法偿还，只能宣布破产。': 'Cash is not enough to pay. Mortgage property or sell buildings; if you still cannot pay, declare bankruptcy.',
    '应付总额': 'Amount due',
    '当前现金': 'Current cash',
    '银行救援': 'Bank rescue',
    '取出全部存款': 'Withdraw all savings',
    '借入': 'Borrow',
    '借款会立即到账，但每轮按当前': 'The loan arrives immediately but accrues at',
    '利率计入本金；取款受银行可贷资金限制。': 'per round; withdrawals depend on bank liquidity.',
    '名下没有可变卖的资产。': 'No assets available to sell.',
    '支付并继续': 'Pay and continue',
    '现金仍不足': 'Cash still insufficient',
    '竞拍': 'Auction',
    '流拍地产公开拍卖 · 底价': 'Bank liquidation auction · reserve',
    '拍卖所得归银行。出价最高者获得地契，其他人不承担费用。': 'Auction proceeds go to the bank. The highest bidder gets the deed; others pay nothing.',
    '查看交易': 'View trade',
    '交易中': 'In trade',
    '发起一笔交易': 'Propose a trade',
    '选择交易对象': 'Choose a partner',
    '现金报价': 'Cash offer',
    '附言': 'Message',
    '确认发送': 'Send offer',
    '交易邀请': 'Trade offer',
    '接受': 'Accept',
    '这是你': 'This is you',
    '牌桌对手': 'Opponent',
    '存活中': 'Still in the game',
    '已破产': 'Bankrupt',
    '出狱卡': 'Release card',
    '张': 'cards',
    '银行存款': 'Bank savings',
    '银行贷款': 'Bank loan',
    '当前位置': 'Current location',
    '没有地产': 'No properties',
    '尚未买下任何资产。': 'No assets purchased yet.',
    '资产': 'Assets',
    '已出局': 'Eliminated',
    '准备': 'Ready',
    '交易对象': 'Trade partner',
    '木屋': 'Cabin',
    '洋房': 'House',
    '别墅': 'Villa',
    '庄园': 'Manor',
    '出售一级': 'Sell one level',
    '卖 1 级': 'Sell 1 level',
    '已抵押 · 不可再次抵押': 'Mortgaged · cannot mortgage again',
    '没有可用于交易的地产。': 'No properties available to trade.',
    '现金': 'Cash',
    '可用': 'available',
    '你提供的地产与现金将交给对方。': 'Your property and cash go to the other player.',
    '对方提供的地产与现金将交给你。': 'Their property and cash come to you.',
    '交易对象': 'Trade partner',
    '附言（可选，最多 80 字）': 'Message (optional, up to 80 chars)',
    '发出邀请': 'Send offer',
    '每轮': 'per round',
    '阶梯 · 欠息 5%': 'tiered · 5% arrears',
    '欠息（5% 计罚）': 'Arrears (5% penalty)',
    '存款偏少，银行提高存款利率吸储；贷款按 2% / 3% / 4.5% 阶梯计息。': 'Deposits are low; the bank raises deposit rates. Loans use 2% / 3% / 4.5% tiers.',
    '贷款按余额阶梯计息：2 万以内 2%，2–5 万 3%，5 万以上 4.5%。利息每轮从现金/存款扣；不足记欠息，按 5% 计罚。': 'Loans use balance tiers: 2% up to 20k, 3% for 20–50k, 4.5% above 50k. Interest is settled at the end of the turn from cash/savings; shortfalls become arrears with a 5% simple penalty.',
    '信用额度为净资产的 50%，保底 ¥60,000；同时受银行准备金 10% 与最高 ¥100,000 限制。阶梯利率 2% / 3% / 4.5%，利息从现金/存款扣，不足记欠息并按 5% 计罚。有未还贷款时不能向其他玩家转出现金。': 'Credit is 50% of net worth, at least ¥60,000, capped by 10% of bank reserve and ¥100,000. Rates are 2% / 3% / 4.5%; interest is settled at turn end, shortfalls become 5%-penalty arrears. With an outstanding loan you cannot transfer cash to other players.',
    '存款利息每轮结算一次；存款会计入总资产，但不会立即产生现金。': 'Deposit interest is settled once per round; savings count toward net worth but are not immediate cash.',
    '取款会减少银行可贷资金；若资金已被贷出，可能暂时无法取出。': 'Withdrawals reduce the bank lending pool; if funds are lent out, withdrawal may be temporarily unavailable.',
    '还款优先冲抵欠息，再冲抵本金；本金可以继续欠着，不会被强制平账。欠息按 5% 计罚。': 'Repayment clears arrears first, then principal. Principal may remain outstanding and is never force-settled. Arrears carry a 5% simple penalty.',
    '验证': 'Verify',
    '拍卖中': 'Auction',
    '领先：': 'Leading: ',
    '流拍地产公开拍卖 · 底价': 'Bank liquidation auction · reserve',
    '拍卖所得归银行。出价最高者获得地契，其他人不承担费用。': 'Proceeds go to the bank. The highest bidder gets the deed; others pay nothing.',
    '地价': 'Land price',
    '当前租金': 'Current rent',
    '建造费用': 'Build cost',
    '抵押价值': 'Mortgage value',
    '状态': 'Status',
    '持有中': 'Owned',
    '无主': 'Unowned',
    '当前': 'Current',
    '基础': 'Base',
    '每处未抵押公用事业每轮': 'Each unmortgaged utility per round',
    '拥有 1 座车站': 'Own 1 station',
    '拥有 4 座车站': 'Own 4 stations',
    '拥有 1 家公用事业': 'Own 1 utility',
    '拥有 2 家公用事业': 'Own 2 utilities',
    '救济贷': 'Relief loan',
    '救济贷（2%）': 'Relief loan (2%)',
    '申请救济贷': 'Apply for relief loan',
    '救济贷 2%': 'Relief 2%',
    '仅限当前净资产最低、无欠息且未使用过救济贷的玩家；2% / 轮，最高 ¥30,000，每局一次。': 'Only the lowest-net-worth player with no arrears and no prior relief loan; 1% per round, up to ¥30,000, once per game.',
    '筛选日志': 'Filter log',
    '没有匹配日志': 'No matching log entries',
    '换一个玩家筛选试试。': 'Try another player filter.',
    '投掷骰子，开启你的商业版图。': 'Roll the dice and start building your empire.',
    '本局数据': 'Match stats',
    '按结算排名': 'By final ranking',
    '最高租金': 'Max rent',
    '总收租': 'Rent earned',
    '建造': 'Builds',
    '拍卖': 'Auctions',
    '贷款/救济': 'Loans / relief',
    '利息': 'Interest',
    '最高负债': 'Peak debt',
    '查看资产概览': 'View asset overview',
    '拍卖计时仍在继续。': 'The auction timer continues.',
    '双骰奖励！再掷一次，或结束本回合。': 'Doubles bonus! Roll again, or end your turn.',
    '本回合行动结束。可以整理资产或发起交易，然后结束回合。': 'Your action is over. You may manage assets or propose a trade, then end your turn.',
    '你还有一次双骰奖励，也可以结束回合。': 'You have another doubles roll, or you can end your turn.',
    '再掷一次': 'Roll again',
    '结束回合': 'End turn',
    '发起交易': 'Propose trade',
    '查看交易': 'View trade',
    '掷骰子': 'Roll dice',
    '买下': 'Buy',
    '放弃并拍卖': 'Decline & auction',
    '暂不开发': 'Skip development',
    '支付欠款': 'Pay debt',
    '拍卖进行中。': 'Auction in progress.',
    '牌局已经结束': 'The game has ended',
    '本局结束。': 'Game over.',
    '终局结算后资不抵债，银行接管本局。': 'After final settlement the winner is insolvent; the bank takes over.',
    '谈判桌上见': 'Meet at the table',
    '任何玩家都可以在正常阶段发起交易：现金 + 地产自由组合，附言最多 80 字。对方可以直接接受或拒绝。': 'Any player may propose a trade in a normal phase: cash and property freely, up to 80 characters. The other side can accept or decline.',
    '发起交易邀请': 'Propose a trade',
    '同一时间只能保留一笔待回应交易，邀请有效期约 2 轮，对方接受后立即完成资产交割。': 'Only one pending trade at a time; an offer lasts about 2 rounds and settles immediately if accepted.',
    '任何玩家都可以在正常阶段发起交易：用现金和地产交换你需要的街区，对方可以直接接受或拒绝。': 'Any player may propose a trade in a normal phase: exchange cash and property for the blocks you need; the other side can accept or decline.',
    '现金 + 地产自由组合，对方接受后立即交割。': 'Combine cash and property freely; the deal settles immediately when accepted.',
    '房间内同时只能保留一笔待回应交易，邀请有效期约 2 轮。对方接受后立即完成资产交割。': 'Only one pending trade per room; an offer lasts about 2 rounds and settles immediately when accepted.',
    '/处': '/each',
    '带建筑的地产可以连同建筑一起交易；抵押中的地产会连同抵押状态一起交割。银行监管：收到资产不得低于给出资产的 60%；有贷款或欠息的一方不能净转出资产，必须等价或净转入。': 'Built property may be traded with its buildings; mortgaged property transfers with its mortgage. Bank rule: assets received must be at least 60% of assets given; a player with a loan or arrears cannot net-transfer assets out.',
    '在监狱中': 'In jail',
    '监狱中': 'In jail',
    '破产': 'Bankrupt',
    '存活': 'Alive',
    '未准备': 'Not ready',
    '准备': 'Ready',
    '起': 'GO',
    '狱': 'JAIL',
    '停': 'FREE',
    '捕': 'JAIL',
    '税': 'TAX',
    '命': 'FATE',
    '水': 'WATER',
    '电': 'POWER',
    '站': 'STATION',
    '银': 'BANK',
    '是否买下': 'Buy',
    '？地价': '? Land price',
    '，当前现金': ' · current cash',
    '你回到自己的「': 'Back on your “',
    '」，可以花费': '”; spend',
    '，租金将升至': '; rent rises to',
    '你抽到了「': 'You drew “',
    '」，翻开后立即生效。': '”; reveal and resolve now.',
    '你需要支付': 'You must pay',
    '，现金': ' · cash',
    '。可抵押或出售资产。': '. Mortgage or sell assets.',
    '正在拍卖，最高价': 'is at auction; highest bid',
    '当前由': 'currently bid by',
    '出价。': '.',
    '等待 ': 'Waiting for ',
    '决定是否购买「': 'decide whether to buy “',
    '决定是否给「': 'decide whether to build on “',
    '翻开卡牌。': 'reveal a card.',
    '筹措': 'raise',
    '查看资产': 'View assets',
    '地产 / 车站 / 公用': 'Properties / stations / utilities',
    '建筑等级': 'Building levels',
    '抵押中': 'Mortgaged',
    '确认切换': 'Confirm switch',
    '切换语言': 'Switch language',
  };

  const RU = {
    '现金': 'Наличные',
    '存款': 'Депозит',
    '贷款': 'Кредит',
    '欠息': 'Задолженность',
    '本金': 'Основной долг',
    '银行': 'Банк',
    '玩家': 'Игрок',
    '房间': 'Комната',
    '关闭房间': 'Закрыть комнату',
    '关闭': 'Закрыть',
    '取消': 'Отмена',
    '离开': 'Выйти',
    '在线': 'Онлайн',
    '连接中': 'Подключение',
    '房主': 'Хозяин',
    '已准备': 'Готов',
    '未准备': 'Не готов',
    '离线': 'Офлайн',
    '空位': 'Свободно',
    '等待入座': 'Ожидание игрока',
    '可选': 'Доступно',
    '我的': 'Моё',
    '我的图标': 'Мой значок',
    '复制邀请': 'Копировать приглашение',
    '复制房间号': 'Копировать код',
    '复制邀请链接': 'Копировать ссылку',
    '加入房间': 'Войти в комнату',
    '创建房间': 'Создать комнату',
    '开局': 'Начать',
    '规则': 'Правила',
    '主题': 'Тема',
    '切换界面主题': 'Сменить тему',
    '查看游戏规则': 'Правила игры',
    '房间号': 'Код комнаты',
    '称号': 'Имя',
    '你的称号': 'Ваше имя',
    '你的名字': 'Ваше имя',
    '例如：沈万三': 'например, Шэнь Ваньсань',
    '6 位代码': '6-значный код',
    '或加入一场正在等待的牌局': 'или присоединиться к ожидающей игре',
    '同一 Wi-Fi / 局域网内打开本机地址即可联机。无需注册，刷新页面会自动回到牌桌。': 'Откройте этот адрес в той же Wi-Fi / локальной сети. Регистрация не нужна; обновление страницы вернёт вас за стол.',
    '牌桌规则': 'Правила стола',
    '房主可调整开局设置，开局后锁定。': 'Хозяин настраивает игру до начала; после старта настройки фиксируются.',
    '棋盘尺寸': 'Размер доски',
    '初始资金': 'Стартовый капитал',
    '银行初始准备金': 'Резерв банка',
    '每回合限时': 'Лимит хода',
    '胜利条件': 'Условие победы',
    '最后存活': 'Последний выживший',
    '限定轮次': 'Лимит раундов',
    '轮次上限（每人行动一次为一轮）': 'Лимит раундов (один ход на игрока)',
    '开始游戏': 'Начать игру',
    '我准备好了': 'Я готов',
    '取消准备': 'Не готов',
    '至少需要 2 名玩家。': 'Нужно минимум 2 игрока.',
    '全员准备完毕，可以开局。': 'Все готовы. Можно начинать.',
    '等待所有玩家准备。': 'Ожидание готовности игроков.',
    '等待房主开局…': 'Ожидание старта…',
    '你是房主，全部玩家连接并准备后即可开始。': 'Вы хозяин. Начинайте, когда все онлайн и готовы.',
    '等待房主调整设置并开始游戏。': 'Ожидание настроек и старта от хозяина.',
    '全员在线，牌桌就绪。': 'Все онлайн; стол готов.',
    '有玩家尚未建立连接。': 'Не все игроки подключены.',
    '生存赛': 'Выживание',
    '资产赛': 'Гонка активов',
    '第': 'Раунд',
    '轮': '',
    '奖池': 'Банк',
    '当前回合': 'ТЕКУЩИЙ ХОД',
    '等待': 'Ожидание',
    '查看棋盘': 'Показать доску',
    '退出专注': 'Выйти из фокуса',
    '全屏': 'Полный экран',
    '退出全屏': 'Выйти из полного экрана',
    '缩小棋盘': 'Уменьшить',
    '放大棋盘': 'Увеличить',
    '牌局已经结束': 'Игра завершена',
    '本局结束。': 'Игра окончена.',
    '查看战绩': 'Результаты',
    '交易': 'Сделка',
    '资产': 'Активы',
    '动态': 'Журнал',
    '城市银行': 'Городской банк',
    '资产排行': 'Капитал',
    '存款利率': 'Ставка по вкладам',
    '贷款利率': 'Ставка по кредиту',
    '贷款本金': 'Основной долг',
    '总资产': 'Чистый капитал',
    '资金池': 'Ликвидность',
    '存款池': 'Вклады',
    '阶梯贷款利率': 'Ступенчатые ставки',
    '我的现金': 'Мои наличные',
    '我的存款': 'Мой вклад',
    '可借额度': 'Доступный кредит',
    '我的贷款利率': 'Моя ставка',
    '银行待售资产': 'Активы банка',
    '落地可购买': 'Можно купить при остановке',
    '取款': 'Снять',
    '还款': 'Погасить',
    '存款总量': 'Всего вкладов',
    '资金利用率': 'Использование',
    '输入金额': 'Введите сумму',
    '全部': 'Всё',
    '清空': 'Очистить',
    '存入现金': 'Внести наличные',
    '取回存款': 'Снять вклад',
    '申请贷款': 'Взять кредит',
    '偿还贷款': 'Погасить кредит',
    '可用上限': 'Доступно',
    '竞拍': 'Аукцион',
    '当前最高': 'Текущая ставка',
    '领先': 'Лидирует',
    '尚无出价': 'Ставок нет',
    '最低下一口': 'Следующая минимальная',
    '出价': 'Ставка',
    '放弃': 'Пас',
    '已放弃': 'Пас',
    '出价中': 'Торгуется',
    '取存款': 'Снять вклад',
    '底价': 'Резерв',
    '每次加价至少': 'Минимальный шаг',
    '拍卖所得归银行。出价最高者获得地契，其他人不承担费用。': 'Выручка идёт банку. Победитель получает документ; остальные ничего не платят.',
    '买下': 'Купить',
    '放弃并拍卖': 'Отказаться и на аукцион',
    '暂不开发': 'Пропустить',
    '支付欠款': 'Оплатить долг',
    '宣布破产': 'Объявить банкротство',
    '确认破产': 'Подтвердить банкротство',
    '查看地契': 'Документ',
    '地契': 'Документ',
    '租金': 'Аренда',
    '抵押': 'Залог',
    '赎回': 'Выкупить',
    '加盖': 'Строить',
    '出售': 'Продать',
    '业主': 'Владелец',
    '已抵押': 'В залоге',
    '机会': 'Шанс',
    '命运': 'Судьба',
    '免费停车': 'Бесплатная парковка',
    '入狱': 'В тюрьму',
    '监狱': 'Тюрьма',
    '起点': 'Старт',
    '城市税': 'Городской налог',
    '奢侈税': 'Налог на роскошь',
    '车站': 'Вокзал',
    '公用事业': 'Коммунальное предприятие',
    '游戏结束。': 'Игра окончена.',
    '游戏已经结束。': 'Игра завершена.',
    '再来一局': 'Ещё раз',
    '返回大厅': 'В лобби',
    '发起交易': 'Предложить сделку',
    '接受交易': 'Принять сделку',
    '拒绝': 'Отклонить',
    '取消邀请': 'Отменить предложение',
    '提供': 'Предлагает',
    '交易报价': 'Предложение',
    '等待对方回应': 'Ожидание ответа',
    '暂无可交易对象': 'Нет партнёров',
    '已出局': 'Выбыл',
    '准备': 'Готов',
    '网络': 'Сеть',
    '语言': 'Язык',
    '选择语言': 'Выбор языка',
    '显示俄语重音': 'Показывать ударения',
    '棋盘中的城市名称保留中文，以尊重当地文化。': 'Названия городов на доске остаются на китайском в знак уважения к культуре.',
    '局域网联机 · 2–6 人': 'Игра по локальной сети · 2–6 игроков',
    '◐ 主题': '◐ Тема',
    '? 规则': '? Правила',
    '一局商战': 'Одна сделка',
    '见真章': 'истина откроется',
    '买下街区，收租扩张，在谈判桌上翻云覆雨。': 'Покупайте районы, собирайте аренду и обыгрывайте всех за столом переговоров.',
    '当最后一位对手破产，整座城市都是你的。': 'Когда последний соперник обанкротится, весь город ваш.',
    '40 / 48 / 58 格可选棋盘': 'Доски на 40 / 48 / 58 клеток',
    '房主自定义银行准备金': 'Свой резерв банка',
    '实时联机': 'Живая игра по сети',
    '入局': 'За стол',
    '掷骰与环游': 'Кубики и движение',
    '双骰奖励、连续双骰入狱、经过起点领薪。': 'Дубль даёт дополнительный ход; три дубля отправляют в тюрьму; проход через Старт приносит зарплату.',
    '地产与租金': 'Недвижимость и аренда',
    '集齐同色街区，均衡建造四级建筑，抵押融资。': 'Соберите цветовую группу, стройте четыре уровня равномерно и берите залог.',
    '谈判与拍卖': 'Переговоры и аукцион',
    '现金加地产自由报价；流拍地产现场竞拍。': 'Предлагайте деньги и недвижимость; невыкупленные лоты идут на аукцион.',
    '破产与终局': 'Банкротство и финал',
    '现金断裂即清算出局；最后存活者接管城市。': 'Кончились деньги — вас ликвидируют; последний выживший получает город.',
    '由 HDSG & deepseek-v4.1 制作': 'Сделано HDSG & deepseek-v4.1',
    '点击格子查看地契 ·': 'Нажмите на клетку, чтобы открыть документ ·',
    '规则说明': 'Правила',
    '头像 = 玩家位置': 'Аватар = позиция игрока',
    '左上色角 = 业主': 'Цветной угол = владелец',
    '连接中断，正在重新连接…': 'Связь потеряна, переподключение…',
    '等朋友入座，': 'Дождитесь друзей,',
    '再让这座城市沸腾。': 'и город оживёт.',
    '把房间号或邀请链接发给同一局域网内的朋友。最多 6 人；小 / 中棋盘最多 5 人。所有人准备后由房主开局。': 'Отправьте код или ссылку друзьям в той же локальной сети. До 6 игроков; малая / средняя доска — до 5. Хозяин начинает, когда все готовы.',
    '7 选 1 · 同一房间内先到先得': '7 значков · кто первый, того и значок',
    '城市与机会/命运数量随尺寸变化': 'Города и Шанс/Судьба зависят от размера доски',
    '小棋盘': 'Малая доска',
    '中棋盘': 'Средняя доска',
    '大棋盘': 'Большая доска',
    '40 格 · 28 城': '40 клеток · 28 городов',
    '48 格 · 32 城': '48 клеток · 32 города',
    '58 格 · 40 城': '58 клеток · 40 городов',
    '机会 1 / 命运 1': 'Шанс 1 / Судьба 1',
    '机会 2 / 命运 2': 'Шанс 2 / Судьба 2',
    '最多 5 人 · 建议 2–3 人': 'До 5 игроков · рекомендуется 2–3',
    '最多 5 人 · 建议 3–5 人': 'До 5 игроков · рекомендуется 3–5',
    '最多 6 人 · 建议 4–6 人': 'До 6 игроков · рекомендуется 4–6',
    '1.2 万': '12 тыс.',
    '1.5 万': '15 тыс.',
    '2 万': '20 тыс.',
    '3 万': '30 тыс.',
    '最低 5 万 · 最高 200 万': 'Мин. 50 тыс. · Макс. 2 млн',
    '用建议 ¥1,000,000': 'Взять рекомендуемые ¥1,000,000',
    '按 40 处城市地产建议；修改棋盘尺寸会自动带入建议值，也可自行调整。大棋盘最多 6 人，建议 4–6 人。': 'Рекомендация для 40 городских объектов; при смене доски резерв подставится автоматически. Большая доска — до 6 игроков (4–6 рекомендуется).',
    '不限时': 'Без лимита',
    '存': 'Вкл.',
    '贷': 'Кред.',
    '地段决定价值 · 谈判决定命运': 'Место создаёт ценность · переговоры решают судьбу',
    '经过 +¥2,000': 'Проход +¥2,000',
    '掷出两枚骰子，沿着城市版图前进。掷出双骰可以再行动一次。': 'Бросьте два кубика и двигайтесь по городу. Дубль даёт дополнительный ход.',
    '掷骰子': 'Бросить кубики',
    '银行池': 'Банк',
    '最新': 'Последнее',
    '牌桌': 'Стол',
    '你': 'Вы',
    '按总资产（扣除贷款）': 'По чистому капиталу (после кредитов)',
    '本局棋盘': 'Эта доска',
    '城市地产': 'Городские объекты',
    '银行准备金': 'Резерв банка',
    '机会 / 命运': 'Шанс / Судьба',
    '牌桌情报': 'Сводка стола',
    '银行资金池': 'Ликвидность банка',
    '+¥300/处': '+¥300 за объект',
    '前往银行': 'В банк',
    '交易谈判': 'Сделки и переговоры',
    '认输 · 宣布破产': 'Сдаться · банкротство',
    '回到自己的地产可加盖；存款利率随存款量浮动，贷款按 2% / 3% / 4.5% 阶梯计息。': 'Вернитесь на свою недвижимость, чтобы строить; ставка по вкладам плавает, кредит — по ступеням 2% / 3% / 4.5%.',
    '等待掷骰': 'Ожидание броска',
    '买下这块地吗？': 'Купить этот объект?',
    '你的现金': 'Ваши наличные',
    '成交后余额': 'Остаток после покупки',
    '购买': 'Купить',
    '买下后，其他玩家落在该格需要支付租金；再次回到这里即可加盖，集齐同色街区后空地租金翻倍。': 'После покупки другие платят аренду при остановке. Вернитесь сюда, чтобы строить; полная цветовая группа удваивает аренду пустой земли.',
    '现金不足，无法购买。放弃后该地产将进入拍卖，所有玩家均可竞拍。': 'Недостаточно наличных. При отказе объект уйдёт на аукцион для всех игроков.',
    '回到自己的街区': 'Снова на своём квартале',
    '当前': 'Сейчас',
    '加盖后': 'После стройки',
    '租金': 'Аренда',
    '加盖费用': 'Стоимость стройки',
    '加盖后，其他玩家经过这里要支付更高的租金。每处地产最高可升级至「庄园」。': 'Стройка повышает аренду для других. Максимальный уровень — поместье.',
    '机会卡': 'Карта шанса',
    '命运卡': 'Карта судьбы',
    '翻开后立即执行': 'Открыть и выполнить',
    '等待对方翻开': 'Ожидание другого игрока',
    '收下并执行': 'Принять и выполнить',
    '等待对方执行': 'Ожидание другого игрока',
    '需要筹措资金': 'Нужно собрать средства',
    '还差': 'Не хватает',
    '现金不足以支付欠款。请抵押地产或出售建筑筹钱；如果无论如何都无法偿还，只能宣布破产。': 'Наличных не хватает. Заложите недвижимость или продайте постройки; если оплатить невозможно, объявите банкротство.',
    '应付总额': 'К оплате',
    '当前现金': 'Наличные',
    '银行救援': 'Помощь банка',
    '取出全部存款': 'Снять весь вклад',
    '借入': 'Занять',
    '借款会立即到账，但每轮按当前': 'Кредит приходит сразу, но начисляется по ставке',
    '利率计入本金；取款受银行可贷资金限制。': 'за раунд; снятие зависит от ликвидности банка.',
    '名下没有可变卖的资产。': 'Нет активов для продажи.',
    '支付并继续': 'Оплатить и продолжить',
    '现金仍不足': 'Наличных всё ещё мало',
    '竞拍': 'Аукцион',
    '流拍地产公开拍卖 · 底价': 'Аукцион банка · резерв',
    '拍卖所得归银行。出价最高者获得地契，其他人不承担费用。': 'Выручка идёт банку. Победитель получает документ; остальные ничего не платят.',
    '查看交易': 'Открыть сделку',
    '交易中': 'В сделке',
    '发起一笔交易': 'Предложить сделку',
    '选择交易对象': 'Выбрать партнёра',
    '现金报价': 'Предложение денег',
    '附言': 'Сообщение',
    '确认发送': 'Отправить',
    '交易邀请': 'Предложение сделки',
    '接受': 'Принять',
    '这是你': 'Это вы',
    '牌桌对手': 'Соперник',
    '存活中': 'В игре',
    '已破产': 'Банкрот',
    '出狱卡': 'Карта освобождения',
    '张': 'шт.',
    '银行存款': 'Вклад в банке',
    '银行贷款': 'Кредит банка',
    '当前位置': 'Текущая позиция',
    '没有地产': 'Нет недвижимости',
    '尚未买下任何资产。': 'Пока нет купленных активов.',
    '资产': 'Активы',
    '已出局': 'Выбыл',
    '准备': 'Готов',
    '交易对象': 'Партнёр',
    '木屋': 'Хижина',
    '洋房': 'Дом',
    '别墅': 'Вилла',
    '庄园': 'Поместье',
    '出售一级': 'Продать уровень',
    '卖 1 级': 'Продать 1 уровень',
    '已抵押 · 不可再次抵押': 'В залоге · повторный залог нельзя',
    '没有可用于交易的地产。': 'Нет объектов для сделки.',
    '现金': 'Наличные',
    '可用': 'доступно',
    '你提供的地产与现金将交给对方。': 'Ваши объекты и деньги перейдут партнёру.',
    '对方提供的地产与现金将交给你。': 'Их объекты и деньги перейдут вам.',
    '交易对象': 'Партнёр',
    '附言（可选，最多 80 字）': 'Сообщение (до 80 символов)',
    '发出邀请': 'Отправить',
    '每轮': 'за раунд',
    '阶梯 · 欠息 5%': 'ступени · 5% задолженность',
    '欠息（5% 计罚）': 'Задолженность (5%)',
    '存款偏少，银行提高存款利率吸储；贷款按 2% / 3% / 4.5% 阶梯计息。': 'Вкладов мало; банк повышает ставку. Кредит — по ступеням 2% / 3% / 4,5%.',
    '贷款按余额阶梯计息：2 万以内 2%，2–5 万 3%，5 万以上 4.5%。利息每轮从现金/存款扣；不足记欠息，按 5% 计罚。': 'Кредит по ступеням: 2% до 20 тыс., 3% на 20–50 тыс., 4,5% свыше 50 тыс. Проценты списываются в конце хода; недостаток становится задолженностью с 5% простых.',
    '信用额度为净资产的 50%，保底 ¥60,000；同时受银行准备金 10% 与最高 ¥100,000 限制。阶梯利率 2% / 3% / 4.5%，利息从现金/存款扣，不足记欠息并按 5% 计罚。有未还贷款时不能向其他玩家转出现金。': 'Кредит — 50% капитала, минимум ¥60,000, но не более 10% резерва банка и ¥100,000. Ставки 2% / 3% / 4,5%; проценты списываются в конце хода, недостаток — задолженность с 5% простых. При кредите нельзя переводить наличные другим игрокам.',
    '存款利息每轮结算一次；存款会计入总资产，但不会立即产生现金。': 'Проценты по вкладу начисляются раз в раунд; вклад входит в капитал, но не даёт сразу наличные.',
    '取款会减少银行可贷资金；若资金已被贷出，可能暂时无法取出。': 'Снятие уменьшает кредитный пул; если средства выданы, снятие может быть недоступно.',
    '还款优先冲抵欠息，再冲抵本金；本金可以继续欠着，不会被强制平账。欠息按 5% 计罚。': 'Погашение сначала закрывает задолженность, затем основной долг. Основной долг может оставаться и не взыскивается принудительно. На задолженность — 5% простых.',
    '验证': 'Проверить',
    '拍卖中': 'Аукцион',
    '领先：': 'Лидирует: ',
    '流拍地产公开拍卖 · 底价': 'Аукцион банка · резерв',
    '拍卖所得归银行。出价最高者获得地契，其他人不承担费用。': 'Выручка идёт банку. Победитель получает документ; остальные ничего не платят.',
    '地价': 'Цена земли',
    '当前租金': 'Текущая аренда',
    '建造费用': 'Стоимость стройки',
    '抵押价值': 'Залоговая стоимость',
    '状态': 'Статус',
    '持有中': 'В собственности',
    '无主': 'Без владельца',
    '当前': 'Сейчас',
    '基础': 'Базовая',
    '每处未抵押公用事业每轮': 'Каждое незаложенное предприятие за раунд',
    '拥有 1 座车站': '1 вокзал',
    '拥有 4 座车站': '4 вокзала',
    '拥有 1 家公用事业': '1 предприятие',
    '拥有 2 家公用事业': '2 предприятия',
    '救济贷': 'Льготный кредит',
    '救济贷（2%）': 'Льготный кредит (2%)',
    '申请救济贷': 'Взять льготный кредит',
    '救济贷 2%': 'Льготный 2%',
    '仅限当前净资产最低、无欠息且未使用过救济贷的玩家；2% / 轮，最高 ¥30,000，每局一次。': 'Только игроку с наименьшим капиталом, без задолженности и без прошлого льготного кредита; 1% за раунд, до ¥30,000, раз за игру.',
    '筛选日志': 'Фильтр журнала',
    '没有匹配日志': 'Нет подходящих записей',
    '换一个玩家筛选试试。': 'Попробуйте другого игрока.',
    '投掷骰子，开启你的商业版图。': 'Бросьте кубики и начните строить империю.',
    '本局数据': 'Статистика матча',
    '按结算排名': 'По итоговому рейтингу',
    '最高租金': 'Макс. аренда',
    '总收租': 'Всего аренды',
    '建造': 'Постройки',
    '拍卖': 'Аукционы',
    '贷款/救济': 'Кредиты / льготный',
    '利息': 'Проценты',
    '最高负债': 'Пиковый долг',
    '查看资产概览': 'Обзор активов',
    '拍卖计时仍在继续。': 'Таймер аукциона продолжается.',
    '双骰奖励！再掷一次，或结束本回合。': 'Дубль! Бросьте ещё раз или завершите ход.',
    '本回合行动结束。可以整理资产或发起交易，然后结束回合。': 'Ход завершён. Можно управлять активами или предложить сделку, затем завершить ход.',
    '你还有一次双骰奖励，也可以结束回合。': 'У вас есть ещё один бросок за дубль или можно завершить ход.',
    '再掷一次': 'Бросить ещё',
    '结束回合': 'Завершить ход',
    '发起交易': 'Предложить сделку',
    '查看交易': 'Открыть сделку',
    '掷骰子': 'Бросить кубики',
    '买下': 'Купить',
    '放弃并拍卖': 'Отказаться и на аукцион',
    '暂不开发': 'Пропустить',
    '支付欠款': 'Оплатить долг',
    '拍卖进行中。': 'Идёт аукцион.',
    '牌局已经结束': 'Игра завершена',
    '本局结束。': 'Игра окончена.',
    '终局结算后资不抵债，银行接管本局。': 'После финального расчёта победитель неплатёжеспособен; банк забирает игру.',
    '谈判桌上见': 'Встреча за столом',
    '任何玩家都可以在正常阶段发起交易：现金 + 地产自由组合，附言最多 80 字。对方可以直接接受或拒绝。': 'Любой игрок может предложить сделку в обычной фазе: деньги и недвижимость, сообщение до 80 символов. Другая сторона может принять или отклонить.',
    '发起交易邀请': 'Предложить сделку',
    '同一时间只能保留一笔待回应交易，邀请有效期约 2 轮，对方接受后立即完成资产交割。': 'Одновременно может быть только одна сделка; предложение живёт около 2 раундов и исполняется сразу после принятия.',
    '任何玩家都可以在正常阶段发起交易：用现金和地产交换你需要的街区，对方可以直接接受或拒绝。': 'Любой игрок может предложить сделку в обычной фазе: обмен денег и недвижимости; другая сторона может принять или отклонить.',
    '现金 + 地产自由组合，对方接受后立即交割。': 'Свободно сочетайте деньги и недвижимость; сделка исполняется сразу после принятия.',
    '房间内同时只能保留一笔待回应交易，邀请有效期约 2 轮。对方接受后立即完成资产交割。': 'В комнате может быть только одна сделка; предложение живёт около 2 раундов и исполняется сразу после принятия.',
    '/处': '/шт.',
    '带建筑的地产可以连同建筑一起交易；抵押中的地产会连同抵押状态一起交割。银行监管：收到资产不得低于给出资产的 60%；有贷款或欠息的一方不能净转出资产，必须等价或净转入。': 'Застроенный объект продаётся вместе с постройками; заложенный — вместе с залогом. Правило банка: полученные активы не менее 60% отданных; игрок с кредитом или задолженностью не может выводить активы.',
    '在监狱中': 'В тюрьме',
    '监狱中': 'В тюрьме',
    '破产': 'Банкрот',
    '存活': 'В игре',
    '未准备': 'Не готов',
    '准备': 'Готов',
    '起': 'GO',
    '狱': 'JAIL',
    '停': 'FREE',
    '捕': 'JAIL',
    '税': 'TAX',
    '命': 'FATE',
    '水': 'WATER',
    '电': 'POWER',
    '站': 'STATION',
    '银': 'BANK',
    '是否买下': 'Купить',
    '？地价': '? Цена земли',
    '，当前现金': ' · наличные',
    '你回到自己的「': 'Снова на вашем «',
    '」，可以花费': '»; можно потратить',
    '，租金将升至': '; аренда вырастет до',
    '你抽到了「': 'Вы вытянули «',
    '」，翻开后立即生效。': '»; откройте и примените.',
    '你需要支付': 'Нужно заплатить',
    '，现金': ' · наличные',
    '。可抵押或出售资产。': '. Заложите или продайте активы.',
    '正在拍卖，最高价': 'на аукционе; максимум',
    '当前由': 'сейчас ставит',
    '出价。': '.',
    '等待 ': 'Ожидание ',
    '决定是否购买「': 'решает, покупать ли «',
    '决定是否给「': 'решает, строить ли на «',
    '翻开卡牌。': 'открывает карту.',
    '筹措': 'собирает',
    '查看资产': 'Активы',
    '地产 / 车站 / 公用': 'Объекты / вокзалы / предприятия',
    '建筑等级': 'Уровни построек',
    '抵押中': 'В залоге',
    '确认切换': 'Подтвердить',
    '切换语言': 'Сменить язык'
  };

  const CARD_EN = {
    c01: { title: 'Bull Market Dividend', text: 'Your fund surged; collect a ¥3,000 dividend.' },
    c02: { title: 'Urban Renewal', text: 'Join the renewal project; pay ¥500 maintenance per building level.' },
    c03: { title: 'Late Parking Ticket', text: 'A parking ticket arrives; pay ¥1,200 into the Free Parking pot.' },
    c04: { title: 'Lucky Draw', text: 'You win the mall anniversary prize: ¥5,000.' },
    c05: { title: 'Get Out of Jail Free', text: 'Keep this card to leave jail once for free.' },
    c06: { title: 'Smooth Ride', text: 'Take the express back to Start and collect ¥2,000.' },
    c07: { title: 'Tax Audit', text: 'Your books are audited; pay ¥2,000 in back taxes into the Free Parking pot.' },
    c08: { title: 'Chamber Red Packet', text: 'The chamber gives every player ¥600.' },
    c09: { title: 'Wrong Turn', text: 'Navigation fails; move back 3 tiles.' },
    c10: { title: 'Free Ride', text: 'Hitch a ride straight to Free Parking; you cannot roll next turn.' },
    c11: { title: 'Bank Glitch', text: 'A deposit appears from nowhere: gain ¥1,500.' },
    c12: { title: 'Charity Gala', text: 'Attend the charity gala and donate ¥2,000.' },
    c13: { title: 'High-Speed VIP', text: 'Advance to the nearest station; if owned, pay double rent.' },
    c14: { title: 'Design Award', text: 'Win the city design award: ¥2,500.' },
    c15: { title: 'Jail Time', text: 'Suspected of improper business; go directly to jail.' },
    c16: { title: 'Angel Investment', text: 'An investor backs your project: gain ¥4,000.' },
    c17: { title: 'Live Commerce', text: 'Your livestream trends; earn ¥2,800.' },
    c18: { title: 'Road Closure', text: 'Construction closes the road; move back 2 tiles.' },
    c19: { title: 'Insurance Payout', text: 'Your business insurance pays out ¥1,800.' },
    c20: { title: 'District Carnival', text: 'The district carnival pays every player ¥800.' },
    c21: { title: 'Warehouse Fire', text: 'A warehouse fire costs ¥300 per building level.' },
    c22: { title: 'High-Speed Direct', text: 'Advance to the nearest station; if owned, pay double rent.' },
    c23: { title: 'Bad Investment', text: 'A risky investment fails; lose ¥1,800.' },
    c24: { title: 'Urban Renewal Bid', text: 'Your company wins the old-town contract: ¥3,500.' },
    c25: { title: 'Municipal Garden Fee', text: 'Pay a ¥800 municipal garden fee into the Free Parking pot.' },
    c26: { title: 'Public Facility Upkeep', text: 'Pay a ¥600 public-facility upkeep fee into the Free Parking pot.' },
    c27: { title: 'City Culture Festival', text: 'Join the city culture festival and receive a ¥1,800 subsidy.' },
    c28: { title: 'Old-Town Renewal Grant', text: 'Your old-town renewal project is approved; receive a ¥2,400 grant.' },
    f01: { title: 'Distant Inheritance', text: 'A distant relative leaves you ¥4,000.' },
    f02: { title: 'Medical Bill', text: 'Sudden hospital stay; pay ¥1,500.' },
    f03: { title: 'Pardon', text: 'Keep this card to leave jail once for free.' },
    f04: { title: 'Stock Rally', text: 'Your main holding hits the limit: gain ¥2,500.' },
    f05: { title: 'Stock Crash', text: 'Your investment drops; lose ¥2,500.' },
    f06: { title: 'Hometown Calling', text: 'Return to Start and collect ¥2,000.' },
    f07: { title: 'Building Inspection', text: 'Every property needs inspection; pay ¥400 per building level.' },
    f08: { title: 'Old Friend Repays', text: 'An old friend repays a loan: gain ¥1,200.' },
    f09: { title: 'Island Vacation', text: 'A spontaneous island trip costs ¥1,200.' },
    f10: { title: 'City Dividend', text: 'The city fund pays every player ¥500.' },
    f11: { title: 'Nearest Utility', text: 'Advance to the nearest utility; if owned, pay double rent.' },
    f12: { title: 'Visiting Day', text: 'Visit the jail; you are only passing through.' },
    f13: { title: 'Startup Grant', text: 'You receive a startup grant of ¥3,000.' },
    f14: { title: 'Elevator Repair', text: 'The office elevator needs major repairs; pay ¥800.' },
    f15: { title: 'Birthday Gift', text: 'Friends chip in for a gift: gain ¥1,800.' },
    f16: { title: 'City Relocation', text: 'A planning change moves you to Free Parking; you cannot roll next turn.' },
    f17: { title: 'Surprise Bonus', text: 'You are named outstanding local merchant: ¥1,600.' },
    f18: { title: 'Family Sponsor', text: 'Your family supports the business with ¥2,200.' },
    f19: { title: 'Pipe Burst', text: 'A pipe bursts in your property; pay ¥250 per building level.' },
    f20: { title: 'Trade Association Dividend', text: 'The trade association pays every player ¥400.' },
    f21: { title: "Old Friend's Invitation", text: 'An old friend invites you to Free Parking; you cannot roll next turn.' },
    f22: { title: 'Overseas Transfer', text: 'An overseas client sends ¥3,200.' },
    f23: { title: 'Lawsuit', text: 'You lose a commercial dispute; pay ¥2,200 in legal fees.' },
    f24: { title: 'Demolition Compensation', text: 'Your old house is demolished; receive ¥4,500.' },
    f25: { title: 'Community Construction Fee', text: 'Pay a ¥700 community construction fee into the Free Parking pot.' },
    f26: { title: 'City Cleaning Fee', text: 'Pay a ¥500 city cleaning fee into the Free Parking pot.' },
    f27: { title: 'Family Fund', text: 'A family fund pays a dividend of ¥2,000.' },
    f28: { title: 'Old House Rent', text: 'Rent out the old house and receive ¥1,500.' }
  };

  const CARD_RU = {
    c01: { title: 'Дивиденды бычьего рынка', text: 'Фонд вырос; получите дивиденды ¥3,000.' },
    c02: { title: 'Обновление города', text: 'Участвуйте в обновлении; заплатите ¥500 за уровень постройки.' },
    c03: { title: 'Поздний штраф', text: 'Пришёл штраф за парковку; заплатите ¥1,200 в банк Бесплатной парковки.' },
    c04: { title: 'Счастливый розыгрыш', text: 'Вы выиграли приз торгового центра: ¥5,000.' },
    c05: { title: 'Освобождение из тюрьмы', text: 'Сохраните карту, чтобы один раз бесплатно выйти из тюрьмы.' },
    c06: { title: 'Попутный ветер', text: 'Вернитесь на Старт и получите ¥2,000.' },
    c07: { title: 'Налоговая проверка', text: 'Проверка счетов; доплатите ¥2,000 в банк Бесплатной парковки.' },
    c08: { title: 'Красный конверт', text: 'Торговая палата даёт каждому игроку ¥600.' },
    c09: { title: 'Не тот поворот', text: 'Навигация подвела; отступите на 3 клетки.' },
    c10: { title: 'Бесплатная поездка', text: 'Попутка до Бесплатной парковки; в следующий ход нельзя бросать кубики.' },
    c11: { title: 'Сбой в банке', text: 'На счёте появились лишние деньги: ¥1,500.' },
    c12: { title: 'Благотворительный вечер', text: 'Примите участие и пожертвуйте ¥2,000.' },
    c13: { title: 'VIP экспресса', text: 'Перейдите к ближайшему вокзалу; если он занят — двойная аренда.' },
    c14: { title: 'Премия за дизайн', text: 'Ваш проект получил городскую премию: ¥2,500.' },
    c15: { title: 'Тюремный срок', text: 'Подозрение в незаконной деятельности; отправляйтесь в тюрьму.' },
    c16: { title: 'Ангельские инвестиции', text: 'Инвестор поддержал проект: ¥4,000.' },
    c17: { title: 'Прямой эфир', text: 'Ваш стрим попал в тренды; заработайте ¥2,800.' },
    c18: { title: 'Перекрытие дороги', text: 'Стройка перекрыла дорогу; отступите на 2 клетки.' },
    c19: { title: 'Страховая выплата', text: 'Страховка сработала: ¥1,800.' },
    c20: { title: 'Карнавал района', text: 'Карнавал приносит каждому игроку ¥800.' },
    c21: { title: 'Пожар на складе', text: 'Пожар стоит ¥300 за уровень постройки.' },
    c22: { title: 'Прямой экспресс', text: 'Перейдите к ближайшему вокзалу; если он занят — двойная аренда.' },
    c23: { title: 'Неудачная инвестиция', text: 'Риск не оправдался; потеряйте ¥1,800.' },
    c24: { title: 'Подряд на обновление', text: 'Ваша компания получила контракт: ¥3,500.' },
    c25: { title: 'Городской сбор за озеленение', text: 'Заплатите городской сбор ¥800 в банк Бесплатной парковки.' },
    c26: { title: 'Содержание общественных объектов', text: 'Заплатите сбор ¥600 на содержание объектов в банк Бесплатной парковки.' },
    c27: { title: 'Городской культурный фестиваль', text: 'Поучаствуйте в фестивале и получите субсидию ¥1,800.' },
    c28: { title: 'Субсидия на реновацию', text: 'Проект реновации одобрен; получите субсидию ¥2,400.' },
    f01: { title: 'Далёкое наследство', text: 'Дальний родственник оставил вам ¥4,000.' },
    f02: { title: 'Медицинский счёт', text: 'Внезапная госпитализация; заплатите ¥1,500.' },
    f03: { title: 'Помилование', text: 'Сохраните карту, чтобы один раз бесплатно выйти из тюрьмы.' },
    f04: { title: 'Рост акций', text: 'Основная бумага выросла: ¥2,500.' },
    f05: { title: 'Обвал акций', text: 'Инвестиция упала; потеряйте ¥2,500.' },
    f06: { title: 'Зов родины', text: 'Вернитесь на Старт и получите ¥2,000.' },
    f07: { title: 'Проверка зданий', text: 'Всем объектам нужна проверка: ¥400 за уровень.' },
    f08: { title: 'Долг старого друга', text: 'Старый друг вернул долг: ¥1,200.' },
    f09: { title: 'Отпуск на острове', text: 'Спонтанная поездка стоит ¥1,200.' },
    f10: { title: 'Городские дивиденды', text: 'Городской фонд платит каждому ¥500.' },
    f11: { title: 'Ближайшая коммунальная', text: 'Перейдите к ближайшему предприятию; если занято — двойная аренда.' },
    f12: { title: 'День посещений', text: 'Посетите тюрьму; вы только проходите мимо.' },
    f13: { title: 'Грант для стартапа', text: 'Вы получили грант ¥3,000.' },
    f14: { title: 'Ремонт лифта', text: 'Лифт офиса требует ремонта; заплатите ¥800.' },
    f15: { title: 'Подарок на день рождения', text: 'Друзья собрали подарок: ¥1,800.' },
    f16: { title: 'Переезд города', text: 'Планировка переносит вас на Бесплатную парковку; в следующий ход нельзя бросать кубики.' },
    f17: { title: 'Неожиданная премия', text: 'Вас признали лучшим местным торговцем: ¥1,600.' },
    f18: { title: 'Поддержка семьи', text: 'Семья поддержала бизнес на ¥2,200.' },
    f19: { title: 'Прорыв трубы', text: 'Труба прорвалась; заплатите ¥250 за уровень постройки.' },
    f20: { title: 'Дивиденды ассоциации', text: 'Ассоциация платит каждому игроку ¥400.' },
    f21: { title: 'Приглашение друга', text: 'Старый друг зовёт на Бесплатную парковку; в следующий ход нельзя бросать кубики.' },
    f22: { title: 'Зарубежный перевод', text: 'Зарубежный клиент прислал ¥3,200.' },
    f23: { title: 'Судебный иск', text: 'Вы проиграли спор; оплатите ¥2,200.' },
    f24: { title: 'Компенсация за снос', text: 'Старый дом снесли; получите ¥4,500.' },
    f25: { title: 'Сбор на благоустройство', text: 'Заплатите сбор ¥700 на благоустройство в банк Бесплатной парковки.' },
    f26: { title: 'Городской сбор за уборку', text: 'Заплатите сбор ¥500 за уборку в банк Бесплатной парковки.' },
    f27: { title: 'Семейный фонд', text: 'Семейный фонд выплатил дивиденды ¥2,000.' },
    f28: { title: 'Аренда старого дома', text: 'Сдайте старый дом и получите ¥1,500.' },
  };

  // Optional stress marks for common Russian UI words. More words can be added over time.
  const RU_STRESS = {
    'наличные': 'нали́чные',
    'депозит': 'депо́зит',
    'кредит': 'креди́т',
    'задолженность': 'задо́лженность',
    'основной': 'основно́й',
    'долг': 'до́лг',
    'банк': 'ба́нк',
    'игрок': 'игро́к',
    'комната': 'ко́мната',
    'закрыть': 'закры́ть',
    'отмена': 'отме́на',
    'выйти': 'вы́йти',
    'онлайн': 'онла́йн',
    'офлайн': 'офла́йн',
    'хозяин': 'хозя́ин',
    'готов': 'гото́в',
    'правила': 'пра́вила',
    'тема': 'те́ма',
    'язык': 'язы́к',
    'русский': 'ру́сский',
    'английский': 'англи́йский',
    'китайский': 'кита́йский',
    'начать': 'нача́ть',
    'игру': 'игру́',
    'игра': 'игра́',
    'сделка': 'сде́лка',
    'активы': 'акти́вы',
    'журнал': 'журна́л',
    'городской': 'городско́й',
    'капитал': 'капита́л',
    'ставка': 'ста́вка',
    'вклад': 'вкла́д',
    'ликвидность': 'ликви́дность',
    'ступенчатые': 'ступенча́тые',
    'покупка': 'поку́пка',
    'купить': 'купи́ть',
    'продать': 'прода́ть',
    'строить': 'стро́ить',
    'аренда': 'аре́нда',
    'налог': 'нало́г',
    'тюрьма': 'тюрьма́',
    'старт': 'ста́рт',
    'судьба': 'судьба́',
    'шанс': 'шанс',
    'сеть': 'сеть',
    'игроки': 'игроки́',
    'подтвердить': 'подтверди́ть',
    'ожидание': 'ожида́ние',
    'продолжить': 'продолжи́ть',
    'покупайте': 'покупа́йте',
    'собирайте': 'собира́йте',
    'обыгрывайте': 'обы́грывайте',
    'переговоров': 'перегово́ров',
    'последний': 'после́дний',
    'соперник': 'сопе́рник',
    'обанкротится': 'обанкро́тится',
    'город': 'го́род',
    'доски': 'до́ски',
    'клеток': 'кле́ток',
    'резерв': 'резе́рв',
    'живая': 'жива́я',
    'сети': 'се́ти',
    'создать': 'созда́ть',
    'комнату': 'ко́мнату',
    'начать': 'нача́ть',
    'присоединиться': 'присоедини́ться',
    'ожидающей': 'ожида́ющей',
    'игре': 'игре́',
    'комнаты': 'ко́мнаты',
    'имя': 'и́мя',
    'войти': 'войти́',
    'откройте': 'откро́йте',
    'этот': 'э́тот',
    'адрес': 'а́дрес',
    'локальной': 'лока́льной',
    'регистрация': 'регистра́ция',
    'нужна': 'нужна́',
    'обновление': 'обновле́ние',
    'страницы': 'страни́цы',
    'кубики': 'ку́бики',
    'движение': 'движе́ние',
    'дополнительный': 'дополни́тельный',
    'отправляют': 'отправля́ют',
    'тюрьму': 'тюрьму́',
    'проход': 'прохо́д',
    'через': 'че́рез',
    'приносит': 'прино́сит',
    'зарплату': 'зарпла́ту',
    'недвижимость': 'недви́жимость',
    'соберите': 'собери́те',
    'цветовую': 'цветову́ю',
    'группу': 'гру́ппу',
    'стройте': 'стро́йте',
    'четыре': 'четы́ре',
    'уровня': 'у́ровня',
    'равномерно': 'равноме́рно',
    'берите': 'бери́те',
    'залог': 'зало́г',
    'переговоры': 'перегово́ры',
    'аукцион': 'аукцио́н',
    'предлагайте': 'предлага́йте',
    'деньги': 'де́ньги',
    'невыкупленные': 'невы́купленные',
    'лоты': 'ло́ты',
    'идут': 'иду́т',
    'банкротство': 'банкро́тство',
    'финал': 'фина́л',
    'кончились': 'ко́нчились',
    'ликвидируют': 'ликвиди́руют',
    'выживший': 'вы́живший',
    'получает': 'получа́ет',
    'сделано': 'сде́лано',
    'игроков': 'игроко́в',
    'игрока': 'игрока́',
    'комнат': 'ко́мнат',
    'денег': 'де́нег',
    'вкладов': 'вкла́дов',
    'объектов': 'объе́ктов',
    'сделку': 'сде́лку',
    'предложение': 'предложе́ние',
    'отклонить': 'отклони́ть',
    'принять': 'приня́ть',
    'сообщение': 'сообще́ние',
    'отправить': 'отпра́вить',
    'ставка': 'ста́вка',
    'ставки': 'ста́вки',
    'кредиты': 'креди́ты',
    'проценты': 'проце́нты',
    'погасить': 'погаси́ть',
    'снять': 'сня́ть',
    'внести': 'внести́',
    'доступно': 'досту́пно',
    'доступный': 'досту́пный',
    'текущая': 'теку́щая',
    'лидирует': 'лиди́рует',
    'следующая': 'сле́дующая',
    'минимальная': 'минима́льная',
    'торгуется': 'торгу́ется',
    'победитель': 'победи́тель',
    'документ': 'докуме́нт',
    'выручка': 'вы́ручка',
    'остальные': 'остальны́е',
    'ничего': 'ничего́',
    'платят': 'пла́тят',
    'купить': 'купи́ть',
    'отказаться': 'отказа́ться',
    'пропустить': 'пропусти́ть',
    'оплатить': 'оплати́ть',
    'объявить': 'объяви́ть',
    'подтвердить': 'подтверди́ть',
    'владелец': 'владе́лец',
    'залог': 'зало́г',
    'выкупить': 'вы́купить',
    'продать': 'прода́ть',
    'шанс': 'шанс',
    'судьба': 'судьба́',
    'тюрьма': 'тюрьма́',
    'старт': 'ста́рт',
    'налог': 'нало́г',
    'роскошь': 'ро́скошь',
    'вокзал': 'вокза́л',
    'коммунальное': 'коммуна́льное',
    'предприятие': 'предприя́тие',
    'ещё': 'ещё',
    'раз': 'раз',
    'лобби': 'ло́бби',
    'сделку': 'сде́лку',
    'партнёров': 'партнёров',
    'выбыл': 'вы́был',
    'сеть': 'сеть',
    'выбор': 'вы́бор',
    'языка': 'языка́',
    'показывать': 'пока́зывать',
    'ударения': 'ударе́ния',
    'названия': 'назва́ния',
    'городов': 'городо́в',
    'доске': 'доске́',
    'остаются': 'остаю́тся',
    'китайском': 'кита́йском',
    'знак': 'знак',
    'уважения': 'уваже́ния',
    'культуре': 'культу́ре',
    'подтвердить': 'подтверди́ть',
    'сменить': 'смени́ть'
  };

  const META = {
    zh: {
      label: '中文',
      title: '切换到中文？',
      body: '界面将切换为中文。棋盘中的城市名称保留中文，以尊重当地文化。',
      confirm: '确认切换',
      cancel: '取消',
      language: '语言',
      stress: '显示俄语重音'
    },
    en: {
      label: 'English',
      title: 'Switch to English?',
      body: 'The interface will switch to English. City names on the board remain in Chinese to respect local culture.',
      confirm: 'Switch language',
      cancel: 'Cancel',
      language: 'Language',
      stress: 'Show Russian stress marks'
    },
    ru: {
      label: 'Русский (β)',
      title: 'Переключить на русский?',
      body: 'Интерфейс будет переключён на русский. Названия городов на доске остаются на китайском в знак уважения к культуре.',
      confirm: 'Сменить язык',
      cancel: 'Отмена',
      language: 'Язык',
      stress: 'Показывать ударения'
    }
  };

  const SKIP = [
    '.log-list',
    '.log-item',
    '.toast',
    '.tile-name',
    '.tile-sub',
    '.deed-name',
    '.asset-name',
    '.player-name',
    '.podium-name',
    '.winner-name',
    '.room-code',
    '.invite-url',
    '.brand',
    '.landing-brand',
    '#confirmRoot',
    '[data-i18n-skip]'
  ].join(',');

  const sourceMap = new WeakMap();
  let applying = false;
  let scheduled = false;

  function loadJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw == null ? fallback : JSON.parse(raw);
    } catch (e) {
      return fallback;
    }
  }

  function saveJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {}
  }

  function stripStress(text) {
    return String(text).replace(/\u0301/g, '');
  }

  Object.assign(EN, {
    "玩家同局": "Players per table",
    "最大格数": "Max tiles",
    "语言支持": "Languages",
    "无需账号": "No account",
    "落地建造 / 均衡建造": "Landing / balanced build",
    "局域网牌桌 · 即开即玩": "LAN table · ready to play",
    "反馈": "Feedback",
    "有想法，直接说。": "Tell us what you think.",
    "遇到问题、想改规则，或只是想聊聊，都可以发邮件。": "Found a bug, want to change a rule, or just want to talk? Send an email.",
    "复制邮箱": "Copy email",
    "界面主题": "Interface theme",
    "只改变你的屏幕，不影响其他玩家": "Changes your screen only; other players are unaffected",
    "关闭主题面板": "Close theme panel",
    "高对比模式：开": "High contrast: on",
    "高对比模式：关": "High contrast: off",
    "主题保存在本机浏览器中，刷新后仍然保留。当前玩家：": "Themes are saved in this browser and persist after refresh. Current player: ",
    "未入座": "Not seated",
    "不可建造": "Not buildable",
    "知道了": "Got it",
    "空地": "Vacant",
    "车站按持有数量收租；公用事业按骰子点数与持有数量收租。": "Stations collect by the number you own; utilities collect by dice value and the number you own.",
    "雾白石墨": "Mist Graphite",
    "冷雾白 · 石墨棋框 · 苹果浅色": "Cool mist · graphite frame · light",
    "午夜蓝金": "Midnight Gold",
    "深海蓝 · 烟熏玻璃 · 香槟金": "Deep sea · smoked glass · champagne gold",
    "暖沙石墨": "Warm Sand",
    "炭黑 · 暖沙玻璃 · 铜金": "Charcoal · warm sand glass · copper gold",
    "东方纸本": "Eastern Paper",
    "宣纸米白 · 墨黑 · 朱砂": "Rice paper · ink · cinnabar",
    "松烟墨金": "Pine Noir",
    "松黑 · 墨绿玻璃 · 鎏金": "Pine black · green glass · gilded",
    "邮箱已复制。": "Email copied.",
    "城市地契卡片": "City deed cards",
    "城市地契": "City deed",
  });
  Object.assign(RU, {
    "玩家同局": "Игроков за столом",
    "最大格数": "Макс. клеток",
    "语言支持": "Языки",
    "无需账号": "Без аккаунта",
    "落地建造 / 均衡建造": "Стройка по остановке / равномерная",
    "局域网牌桌 · 即开即玩": "Стол в локальной сети · сразу к игре",
    "反馈": "Обратная связь",
    "有想法，直接说。": "Есть идея? Напишите.",
    "遇到问题、想改规则，或只是想聊聊，都可以发邮件。": "Нашли проблему, хотите изменить правило или просто поговорить? Напишите.",
    "复制邮箱": "Копировать адрес",
    "界面主题": "Тема интерфейса",
    "只改变你的屏幕，不影响其他玩家": "Меняет только ваш экран; на других игроков не влияет",
    "关闭主题面板": "Закрыть панель темы",
    "高对比模式：开": "Высокий контраст: вкл.",
    "高对比模式：关": "Высокий контраст: выкл.",
    "主题保存在本机浏览器中，刷新后仍然保留。当前玩家：": "Тема хранится в этом браузере и сохраняется после обновления. Текущий игрок: ",
    "未入座": "Не за столом",
    "不可建造": "Не строится",
    "知道了": "Понятно",
    "空地": "Пустой участок",
    "车站按持有数量收租；公用事业按骰子点数与持有数量收租。": "Вокзалы приносят аренду по числу своих; коммунальные — по кубикам и числу своих.",
    "雾白石墨": "Туманный графит",
    "冷雾白 · 石墨棋框 · 苹果浅色": "Холодный туман · графитовая рамка · светлая тема",
    "午夜蓝金": "Полночный синий",
    "深海蓝 · 烟熏玻璃 · 香槟金": "Глубокий синий · дымчатое стекло · шампанское золото",
    "暖沙石墨": "Тёплый песок",
    "炭黑 · 暖沙玻璃 · 铜金": "Уголь · тёплое стекло · медь",
    "东方纸本": "Восточная бумага",
    "宣纸米白 · 墨黑 · 朱砂": "Рисовая бумага · тушь · киноварь",
    "松烟墨金": "Сосновая тушь",
    "松黑 · 墨绿玻璃 · 鎏金": "Сосновый чёрный · зелёное стекло · золото",
    "邮箱已复制。": "Адрес скопирован.",
    "城市地契卡片": "Карточки городских участков",
    "城市地契": "Городской документ",
  });

  Object.assign(EN, {
    "建造规则": "Build rule",
    "落地建造为推荐规则": "Landing build is recommended",
    "落地建造（推荐）": "Landing build (recommended)",
    "均衡建造": "Balanced build",
    "落地建造：踩中自己的可升级地产可升 1–2 级；本回合没踩中时，回合末可手动升任意一处 1 级；不要求同组均衡。": "Landing build: landing on your upgradable property raises it 1–2 levels; if you did not land on one, you may manually raise one property by 1 level at the end of the turn. No group-even requirement.",
    "你抽到了一张机会/命运卡，翻开看看。": "You drew a Chance/Fate card. Reveal it.",
    "选择地产升级": "Choose a property to upgrade",
    "本回合没有触发落地升级，可以手动任选一处地产升 1 级。": "No landing upgrade this turn. You may manually raise one property by 1 level.",
    "本回合已经触发落地升级，不能在其他地产手动升级。": "A landing upgrade was already triggered this turn; you cannot manually upgrade another property.",
    "本回合已经手动升级过一次。": "You already upgraded once this turn.",
    "落地建造规则下，完成本回合移动后才能手动升级。": "Under the landing build rule, manual upgrades unlock after movement.",
    "这块地还有建筑，请先出售建筑再抵押。": "Sell the buildings on this property before mortgaging it.",
    "这块地正在交易邀请中，暂时不能抵押。": "This property is in a pending trade and cannot be mortgaged.",
    "当前阶段不能抵押；只能在正常行动或债务处理时操作。": "Mortgage is unavailable now; use it during a normal action or debt settlement.",
    "等待对方翻开": "Waiting for the other player to reveal",
    "银行债务": "Bank debt",
    "你的银行债务": "Your bank debt",
    "交易": "Trade",
    "城市地契": "City deed",
    "交易后资产变化 / 银行审查": "Asset change / bank review",
    "银行审查：通过": "Bank review: approved",
    "银行审查：拒绝 · 有债务时不能净转出": "Bank review: rejected · no net outflow with debt",
    "银行审查：拒绝 · 低于 60% 对价": "Bank review: rejected · below 60% value",
  });
  Object.assign(RU, {
    "建造规则": "Правило стройки",
    "落地建造为推荐规则": "Стройка по остановке рекомендуется",
    "落地建造（推荐）": "Стройка по остановке (рекомендуется)",
    "均衡建造": "Равномерная стройка",
    "落地建造：踩中自己的可升级地产可升 1–2 级；本回合没踩中时，回合末可手动升任意一处 1 级；不要求同组均衡。": "Стройка по остановке: остановка на своём улучшаемом объекте поднимает его на 1–2 уровня; если остановки не было, в конце хода можно вручную поднять один объект на 1 уровень. Равномерность не требуется.",
    "你抽到了一张机会/命运卡，翻开看看。": "Вы вытянули карту Шанса/Судьбы. Откройте её.",
    "选择地产升级": "Выберите объект для улучшения",
    "本回合没有触发落地升级，可以手动任选一处地产升 1 级。": "В этом ходу не было стройки по остановке. Можно вручную поднять один объект на 1 уровень.",
    "本回合已经触发落地升级，不能在其他地产手动升级。": "В этом ходу уже была стройка по остановке; вручную улучшать другой объект нельзя.",
    "本回合已经手动升级过一次。": "В этом ходу вы уже улучшали вручную.",
    "落地建造规则下，完成本回合移动后才能手动升级。": "По правилу стройки по остановке ручное улучшение доступно после движения.",
    "这块地还有建筑，请先出售建筑再抵押。": "Сначала продайте постройки на этом объекте, затем закладывайте.",
    "这块地正在交易邀请中，暂时不能抵押。": "Объект участвует в ожидающей сделке; залог временно недоступен.",
    "当前阶段不能抵押；只能在正常行动或债务处理时操作。": "Сейчас залог недоступен; используйте обычный ход или стадию долга.",
    "等待对方翻开": "Ожидание открытия карты другим игроком",
    "银行债务": "Банковский долг",
    "你的银行债务": "Ваш банковский долг",
    "交易": "Сделка",
    "城市地契": "Городской документ",
    "交易后资产变化 / 银行审查": "Изменение активов / проверка банка",
    "银行审查：通过": "Проверка банка: одобрено",
    "银行审查：拒绝 · 有债务时不能净转出": "Проверка банка: отказ · нельзя выводить активы с долгом",
    "银行审查：拒绝 · 低于 60% 对价": "Проверка банка: отказ · ниже 60% стоимости",
  });

  Object.assign(EN, {
    "回合末待付": "Due at turn end",
    "全桌": "Whole table",
    "无待付": "Nothing due",
    "查看所有玩家回合末待付明细": "View all players' end-of-turn amounts due",
    "回合末": "End of turn",
    "本回合结束预计支付贷款利息与欠息罚息": "Estimated loan interest and arrears penalty due at the end of this turn",
    "可支付": "Covered",
    "需取存款": "Withdraw savings",
    "不足": "Short",
    "“可支付”指现金加存款足够覆盖本次预计利息与欠息罚息；“不足”时会在结算后新增欠息。": "\"Covered\" means cash plus savings can cover this settlement; \"Short\" adds arrears after settlement.",
    "入狱停留回合": "Jail stay",
    "双骰或服满刑期免费出狱；提前保释 ¥1,000": "Doubles or serving the full term releases you free; early bail is ¥1,000",
    "1 回合（推荐）": "1 turn (recommended)",
    "2 回合": "2 turns",
    "3 回合": "3 turns",
    "入狱当回合结束；之后每个自己的回合可选择提前保释，或掷骰尝试双骰 / 服满刑期免费出狱。": "Entering jail ends your turn; on later turns you can pay early bail or roll for doubles / serve out the term.",
    "掷骰出狱": "Roll to leave jail",
    "提前保释": "Early bail",
    "还差现金": "Cash shortfall",
    "从存款补足并买下": "Top up from savings and buy",
    "借款补足并买下": "Borrow the shortfall and buy",
    "存款+贷款补足并买下": "Use savings + loan and buy",
    "现金不足，可以用以下方式补足并买下；需要你明确选择一种方式。": "Not enough cash. Choose one of these funding options to complete the purchase.",
    "现金、存款与可用贷款额度都不足以补足。放弃后该地产将进入拍卖，所有玩家均可竞拍。": "Cash, savings and available loan capacity cannot cover the purchase. If you decline, the property goes to auction.",
    "现金不足": "Not enough cash",
    "存款余额": "Savings after",
    "借款": "Borrow",
    "1 回合": "1 turn",
  });
  Object.assign(RU, {
    "回合末待付": "К концу хода",
    "全桌": "Весь стол",
    "无待付": "Нет начислений",
    "查看所有玩家回合末待付明细": "Показать начисления всех игроков к концу хода",
    "回合末": "Конец хода",
    "本回合结束预计支付贷款利息与欠息罚息": "Ожидаемые проценты по кредиту и пеня к концу хода",
    "可支付": "Покрыто",
    "需取存款": "Снять вклад",
    "不足": "Не хватает",
    "“可支付”指现金加存款足够覆盖本次预计利息与欠息罚息；“不足”时会在结算后新增欠息。": "«Покрыто» — наличных и вклада хватает на расчёт; «Не хватает» — после расчёта появится задолженность.",
    "入狱停留回合": "Срок в тюрьме",
    "双骰或服满刑期免费出狱；提前保释 ¥1,000": "Дубль или полный срок освобождает бесплатно; досрочный залог ¥1,000",
    "1 回合（推荐）": "1 ход (рекомендуется)",
    "2 回合": "2 хода",
    "3 回合": "3 хода",
    "入狱当回合结束；之后每个自己的回合可选择提前保释，或掷骰尝试双骰 / 服满刑期免费出狱。": "Вход в тюрьму завершает ход; в следующие ходы можно внести досрочный залог или бросить кубики ради дубля / отбыть срок.",
    "掷骰出狱": "Бросить кубики для выхода",
    "提前保释": "Досрочный залог",
    "还差现金": "Не хватает наличных",
    "从存款补足并买下": "Дополнить из вклада и купить",
    "借款补足并买下": "Занять недостающее и купить",
    "存款+贷款补足并买下": "Вклад + кредит и купить",
    "现金不足，可以用以下方式补足并买下；需要你明确选择一种方式。": "Наличных не хватает. Выберите один из способов, чтобы завершить покупку.",
    "现金、存款与可用贷款额度都不足以补足。放弃后该地产将进入拍卖，所有玩家均可竞拍。": "Наличных, вклада и доступного кредита не хватает. При отказе объект уйдёт на аукцион.",
    "现金不足": "Недостаточно наличных",
    "存款余额": "Остаток вклада",
    "借款": "Занять",
    "1 回合": "1 ход",
  });

  Object.assign(EN, {
    "已结束": "Ended",
    "购买决策": "Purchase decision",
    "地产加盖": "Building decision",
    "抽取卡牌": "Draw a card",
    "支付租金": "Pay rent",
    "债务处理": "Debt settlement",
    "可再行动": "Roll again",
    "等待结束回合": "Waiting to end turn",
    "免费停车休息": "Free Parking rest",
    "高级设置": "Advanced settings",
    "展开": "Expand",
    "收起": "Collapse",
    "更多": "More",
    "专注棋盘": "Focus board",
    "关闭音效": "Sound off",
    "开启音效": "Sound on",
    "催一下": "Nudge",
    "聊天": "Chat",
    "房间聊天": "Room chat",
    "输入消息…": "Type a message…",
    "发送": "Send",
    "还没有消息，说点什么吧。": "No messages yet. Say something.",
    "本次付款后": "After this payment",
    "可用现金+存款": "Available cash + savings",
    "回合末利息/罚息": "End-of-turn interest/penalty",
    "预计新增欠息": "Projected new arrears",
    "仍缺": "Still short",
    "资金周转": "Funding",
    "取款": "Withdraw",
    "取款金额": "Withdrawal amount",
    "一键补足缺口": "Cover shortfall",
    "无需补足": "No top-up needed",
    "付款后可用": "Available after payment",
    "可借": "Available credit",
    "发起新交易": "New trade",
    "发给你的邀请": "Incoming offer",
    "你发出的邀请": "Your offer",
    "其他玩家的交易": "Another player's trade",
    "交易中": "In trade",
    "人机强度": "AI strength",
    "简单": "Easy",
    "标准": "Standard",
    "困难": "Hard",
    "普通": "Normal",
    "简单会主动凑齐街区；普通会贷款补现金、优先还欠息，并分散收购地产。": "Easy completes color groups; Normal borrows for purchases, prioritizes arrears and diversifies its portfolio.",
    "观战房间（不占玩家位）": "Spectate (does not use a player seat)",
    "转为观战": "Switch to spectating",
    "已作为观战者加入房间。": "Joined as a spectator.",
    "当前观战人数": "Current spectators",
    "交给 AI 托管": "Hand over to AI",
    "收回操作": "Take back control",
    "AI托管中": "AI-managed",
    "当前由 AI 托管或正在观战：交易由 AI 处理。": "AI-managed or spectating: trades are handled by AI.",
    "取消地产高亮": "Clear property highlight",
    "以这块地发起交易": "Trade this property",
    "退出高亮": "Exit highlight",
    "左上色角 + 外框 = 业主": "Top-left color corner + frame = owner",
    "预览": "Preview",
    "正在高亮": "Highlighting",
    "开房后锁定": "Locked after game starts",
    "简单只回应交易；标准会主动发起交易；困难会按局势更频繁地发起交易。": "Easy reacts to trade offers only; Standard starts trades; Hard starts trades more often based on the board.",
    "人机玩家": "AI players",
    "由房主添加": "Added by host",
    "添加人机": "Add AI",
    "全人机观战": "All-AI spectate",
    "全人机观战：所有真人座位交给 AI，你只观看。至少添加一名人机后可用。": "All-AI spectate: all human seats are played by AI; you only watch. Add at least one AI player first.",
    "观战中": "Spectating",
    "观战中不能操作。": "Spectating — actions are disabled.",
    "观战中：交易由 AI 托管处理。": "Spectating: trades are handled by AI.",
    "已解锁：现在允许全人机无真人观战。": "Unlocked: all-AI, no-human spectating is now allowed.",
    "查看地块位置": "Locate property",
    "拍卖地块": "Auction lot",
    "返回拍卖": "Back to auction",
    "二维码邀请": "QR invite",
    "扫码加入": "Scan to join",
    "当前邀请地址": "Invite address",
    "同一局域网内用手机扫码，或复制邀请链接。": "Scan with a phone on the same LAN, or copy the invite link.",
    "二维码生成失败，请改用复制邀请链接。": "QR generation failed; use the invite link instead.",
    "下回合休息": "No roll next turn",
    "你在免费停车场休息，本回合不能投骰子；可以手动升级一处地产后结束回合。": "You are resting at Free Parking: no dice roll this turn; you may manually upgrade one property, then end your turn.",
    "你在免费停车场休息，本回合不能投骰子；可以管理资产后结束回合。": "You are resting at Free Parking: no dice roll this turn; you may manage assets, then end your turn.",
    "一键还清欠息": "Pay all arrears",
    "当前无法办理还款。": "Repayment is unavailable right now.",
    "现金与存款不足，请先变卖资产。": "Cash and savings are not enough; sell some assets first.",
  });
  Object.assign(RU, {
    "已结束": "Завершено",
    "购买决策": "Решение о покупке",
    "地产加盖": "Решение о стройке",
    "抽取卡牌": "Вытягивание карты",
    "支付租金": "Оплата аренды",
    "债务处理": "Урегулирование долга",
    "可再行动": "Можно бросить ещё раз",
    "等待结束回合": "Ожидание конца хода",
    "免费停车休息": "Отдых на Бесплатной парковке",
    "高级设置": "Доп. настройки",
    "展开": "Развернуть",
    "收起": "Свернуть",
    "更多": "Ещё",
    "专注棋盘": "Режим доски",
    "关闭音效": "Выключить звук",
    "开启音效": "Включить звук",
    "催一下": "Поторопить",
    "聊天": "Чат",
    "房间聊天": "Чат комнаты",
    "输入消息…": "Введите сообщение…",
    "发送": "Отправить",
    "还没有消息，说点什么吧。": "Сообщений пока нет. Напишите что-нибудь.",
    "本次付款后": "После этого платежа",
    "可用现金+存款": "Доступные деньги и вклады",
    "回合末利息/罚息": "Проценты/штрафы в конце хода",
    "预计新增欠息": "Прогноз новых процентов",
    "仍缺": "Не хватает",
    "资金周转": "Пополнение средств",
    "取款": "Снять",
    "取款金额": "Сумма снятия",
    "一键补足缺口": "Покрыть нехватку",
    "无需补足": "Пополнение не нужно",
    "付款后可用": "Остаток после оплаты",
    "可借": "Доступно к займу",
    "发起新交易": "Новая сделка",
    "发给你的邀请": "Входящее предложение",
    "你发出的邀请": "Ваше предложение",
    "其他玩家的交易": "Чужая сделка",
    "交易中": "В сделке",
    "人机强度": "Сила ИИ",
    "简单": "Простой",
    "标准": "Обычный",
    "困难": "Сложный",
    "普通": "Обычный ИИ",
    "简单会主动凑齐街区；普通会贷款补现金、优先还欠息，并分散收购地产。": "Простой ИИ собирает цветовые группы; обычный берёт кредиты, сначала гасит пеню и диверсифицирует портфель.",
    "观战房间（不占玩家位）": "Смотреть (не занимает место игрока)",
    "转为观战": "Перейти в наблюдатели",
    "已作为观战者加入房间。": "Вы присоединились как наблюдатель.",
    "当前观战人数": "Сейчас наблюдают",
    "交给 AI 托管": "Передать ИИ",
    "收回操作": "Вернуть управление",
    "AI托管中": "Под управлением ИИ",
    "当前由 AI 托管或正在观战：交易由 AI 处理。": "Под управлением ИИ или в режиме наблюдения: сделками занимается ИИ.",
    "取消地产高亮": "Снять подсветку",
    "以这块地发起交易": "Предложить обмен этим участком",
    "退出高亮": "Выйти из подсветки",
    "左上色角 + 外框 = 业主": "Цветной угол слева сверху + рамка = владелец",
    "预览": "Предпросмотр",
    "正在高亮": "Подсвечено",
    "开房后锁定": "Блокируется после старта",
    "简单只回应交易；标准会主动发起交易；困难会按局势更频繁地发起交易。": "Лёгкий ИИ только отвечает на сделки; обычный сам предлагает сделки; сложный делает это чаще по ситуации.",
    "人机玩家": "Игроки-ИИ",
    "由房主添加": "Добавляет хост",
    "添加人机": "Добавить ИИ",
    "全人机观战": "Наблюдать за ИИ",
    "全人机观战：所有真人座位交给 AI，你只观看。至少添加一名人机后可用。": "Режим наблюдения: все места людей управляются ИИ; вы только смотрите. Сначала добавьте хотя бы одного ИИ.",
    "观战中": "Наблюдение",
    "观战中不能操作。": "Режим наблюдения — действия недоступны.",
    "观战中：交易由 AI 托管处理。": "Наблюдение: сделками управляет ИИ.",
    "已解锁：现在允许全人机无真人观战。": "Открыто: теперь доступен режим наблюдения без игроков-людей.",
    "查看地块位置": "Показать объект",
    "拍卖地块": "Лот аукциона",
    "返回拍卖": "Вернуться к торгам",
    "二维码邀请": "QR-приглашение",
    "扫码加入": "Сканировать для входа",
    "当前邀请地址": "Адрес приглашения",
    "同一局域网内用手机扫码，或复制邀请链接。": "Отсканируйте телефоном в той же локальной сети или скопируйте ссылку.",
    "二维码生成失败，请改用复制邀请链接。": "Не удалось создать QR-код; используйте ссылку-приглашение.",
    "下回合休息": "Без броска в след. ходу",
    "你在免费停车场休息，本回合不能投骰子；可以手动升级一处地产后结束回合。": "Вы отдыхаете на Бесплатной парковке: в этом ходу нельзя бросать кубики; можно вручную улучшить один объект и завершить ход.",
    "你在免费停车场休息，本回合不能投骰子；可以管理资产后结束回合。": "Вы отдыхаете на Бесплатной парковке: в этом ходу нельзя бросать кубики; можно управлять активами и завершить ход.",
    "一键还清欠息": "Погасить все проценты",
    "当前无法办理还款。": "Сейчас погашение недоступно.",
    "现金与存款不足，请先变卖资产。": "Наличных и вклада не хватает; сначала продайте часть активов.",
  });

  function addStress(text) {
    return String(text).replace(/[А-Яа-яЁё]+/g, (word) => {
      const low = word.toLowerCase();
      const stressed = RU_STRESS[low];
      if (!stressed) return word;
      if (word[0] === word[0].toUpperCase()) {
        return stressed[0].toUpperCase() + stressed.slice(1);
      }
      return stressed;
    });
  }

  function translateExact(text, lang) {
    if (lang === 'zh' || !text) return text;
    const map = lang === 'en' ? EN : RU;
    let out = map[text];
    if (out == null && lang === 'ru' && state.stress) {
      // If a phrase was not translated, leave it as-is; stress only applies to Russian output.
      out = text;
    }
    if (out == null) return text;
    if (lang === 'ru' && state.stress) out = addStress(out);
    return out;
  }

  function translatePatterns(text, lang) {
    if (lang === 'zh') return null;
    let m = text.match(/^第\s*(\d+)\s*轮$/);
    if (m) return lang === 'en' ? `Round ${m[1]}` : `Раунд ${m[1]}`;
    m = text.match(/^第\s*(\d+)\s*\/\s*(\d+)\s*轮$/);
    if (m) return lang === 'en' ? `Round ${m[1]} / ${m[2]}` : `Раунд ${m[1]} / ${m[2]}`;
    m = text.match(/^房间\s*([A-Z0-9]+)$/);
    if (m) return lang === 'en' ? `Room ${m[1]}` : `Комната ${m[1]}`;
    m = text.match(/^轮到\s*(.+)$/);
    if (m) return lang === 'en' ? `Turn: ${m[1]}` : `Ход: ${m[1]}`;
    m = text.match(/^(\d+)\s*秒$/);
    if (m) return lang === 'en' ? `${m[1]}s` : `${m[1]} сек.`;
    m = text.match(/^房主\s+(.+)$/);
    if (m) return lang === 'en' ? `Host: ${m[1]}` : `Хозяин: ${m[1]}`;
    m = text.match(/^(.+)（你）$/);
    if (m) return lang === 'en' ? `${m[1]} (you)` : `${m[1]} (вы)`;
    m = text.match(/^(\d+)\s*\/\s*(\d+)\s*已准备$/);
    if (m) return lang === 'en' ? `${m[1]} / ${m[2]} ready` : `${m[1]} / ${m[2]} готовы`;
    m = text.match(/^用建议\s*(.+)$/);
    if (m) return lang === 'en' ? `Use suggested ${m[1]}` : `Взять рекомендуемые ${m[1]}`;
    m = text.match(/^(.+?)\s*·\s*第\s*(\d+)\s*轮$/);
    if (m) return lang === 'en' ? `${translateExact(m[1], lang)} · Round ${m[2]}` : `${translateExact(m[1], lang)} · Раунд ${m[2]}`;
    m = text.match(/^现金\s*(.+?)\s*可用$/);
    if (m) return lang === 'en' ? `Cash ${m[1]} available` : `Наличные ${m[1]} доступно`;
    m = text.match(/^(.+?)\s*提供$/);
    if (m) return lang === 'en' ? `${m[1]} offers` : `${m[1]} предлагает`;
    m = text.match(/^现金\s*(.+)$/);
    if (m) return lang === 'en' ? `Cash ${m[1]}` : `Наличные ${m[1]}`;
    m = text.match(/^资产\s*(.+)$/);
    if (m) return lang === 'en' ? `Net worth ${m[1]}` : `Капитал ${m[1]}`;
    m = text.match(/^在「(.+)」$/);
    if (m) return lang === 'en' ? `At “${translateExact(m[1], lang)}”` : `Сейчас «${translateExact(m[1], lang)}»`;
    m = text.match(/^(\d+)\s*处地产(?:\s*·\s*(.+?)\s*级)?$/);
    if (m) return lang === 'en' ? `${m[1]} properties${m[2] ? ` · level ${m[2]}` : ''}` : `${m[1]} объектов${m[2] ? ` · ур. ${m[2]}` : ''}`;
    m = text.match(/^当前在「(.+)」$/);
    if (m) return lang === 'en' ? `At: “${translateExact(m[1], lang)}”` : `Сейчас: «${translateExact(m[1], lang)}»`;
    m = text.match(/^(.+?)\s*·\s*(生存赛|资产赛)\s*·\s*(不限时|\d+\s*秒)\s*·\s*初始\s*(.+)$/);
    if (m) {
      const board = translateExact(m[1], lang);
      const mode = translateExact(m[2], lang);
      const timer = m[3] === '不限时' ? (lang === 'en' ? 'no limit' : 'без лимита') : (lang === 'en' ? m[3].replace(/\s+/g, '') : m[3].replace(/\s+/g, ' '));
      return lang === 'en'
        ? `${board} · ${mode} · ${timer} · start ${m[4]}`
        : `${board} · ${mode} · ${timer} · старт ${m[4]}`;
    }
    m = text.match(/^(\d+)\s*处$/);
    if (m) return lang === 'en' ? `${m[1]} properties` : `${m[1]} объектов`;
    m = text.match(/^(\d+)\s*处地产$/);
    if (m) return lang === 'en' ? `${m[1]} properties` : `${m[1]} объектов`;
    m = text.match(/^竞拍「(.+)」$/);
    if (m) return lang === 'en' ? `Auction: “${m[1]}”` : `Аукцион: «${m[1]}»`;
    m = text.match(/^银行清算拍卖\s*·\s*底价\s*(.+?)\s*·\s*每次加价至少\s*(.+)$/);
    if (m) return lang === 'en' ? `Bank auction · reserve ${m[1]} · minimum increment ${m[2]}` : `Аукцион банка · резерв ${m[1]} · шаг ${m[2]}`;
    m = text.match(/^最低下一口\s*(.+)$/);
    if (m) return lang === 'en' ? `Next minimum ${m[1]}` : `Следующая минимальная ${m[1]}`;
    m = text.match(/^回合末\s*(.+)$/);
    if (m) return lang === 'en' ? `End of turn ${m[1]}` : `К концу хода ${m[1]}`;
    m = text.match(/^在监狱中\s*(\d+)\s*\/\s*(\d+)$/);
    if (m) return lang === 'en' ? `In jail ${m[1]}/${m[2]}` : `В тюрьме ${m[1]}/${m[2]}`;
    m = text.match(/^提前保释\s*(.+)$/);
    if (m) return lang === 'en' ? `Early bail ${m[1]}` : `Досрочный залог ${m[1]}`;
    m = text.match(/^你在监狱中（已服\s*(\d+)\s*\/\s*(\d+)\s*回合）。掷出双骰或服满刑期可以免费出狱；想现在离开可支付\s*(.+?)\s*提前保释。(.*)$/);
    if (m) return lang === 'en'
      ? `You are in jail (served ${m[1]}/${m[2]} turns). Doubles or serving the full term releases you free; pay ${m[3]} now for early bail.${m[4]}`
      : `Вы в тюрьме (отбыто ${m[1]}/${m[2]} ходов). Дубль или полный срок освобождает бесплатно; можно заплатить ${m[3]} за досрочный залог.${m[4]}`;
    m = text.match(/^全桌下次结算合计\s*(.+?)；利息在各自回合结束时扣除，不是整轮一次性扣。$/);
    if (m) return lang === 'en'
      ? `Table total for the next settlement: ${m[1]}; interest is charged at each player's turn end, not once per round.`
      : `Всего по столу к следующему расчёту: ${m[1]}; проценты списываются в конце хода каждого игрока, а не раз за раунд.`;
    m = text.match(/^贷款\s*(.+?)\s*·\s*救济\s*(.+?)\s*·\s*欠息\s*(.+)$/);
    if (m) return lang === 'en'
      ? `Loan ${m[1]} · relief ${m[2]} · arrears ${m[3]}`
      : `Кредит ${m[1]} · помощь ${m[2]} · задолженность ${m[3]}`;
    m = text.match(/^取款\s*(.+?)\s*·\s*存款余额\s*(.+)$/);
    if (m) return lang === 'en' ? `Withdraw ${m[1]} · savings after ${m[2]}` : `Снять ${m[1]} · остаток вклада ${m[2]}`;
    m = text.match(/^取款\s*(.+?)\s*·\s*借款\s*(.+)$/);
    if (m) return lang === 'en' ? `Withdraw ${m[1]} · borrow ${m[2]}` : `Снять ${m[1]} · занять ${m[2]}`;
    m = text.match(/^借款\s*(.+)$/);
    if (m) return lang === 'en' ? `Borrow ${m[1]}` : `Занять ${m[1]}`;
    m = text.match(/^机会\s*(\d+)\s*\/\s*命运\s*(\d+)$/);
    if (m) return lang === 'en' ? `Chance ${m[1]} / Fate ${m[2]}` : `Шанс ${m[1]} / Судьба ${m[2]}`;
    m = text.match(/^给出\s*(.+?)\s*·\s*收到\s*(.+)$/);
    if (m) return lang === 'en' ? `Gives ${m[1]} · receives ${m[2]}` : `Отдаёт ${m[1]} · получает ${m[2]}`;
    m = text.match(/^你已翻开「(.+)」，确认后执行。$/);
    if (m) return lang === 'en' ? `You revealed “${m[1]}”. Confirm to resolve.` : `Вы открыли «${m[1]}». Подтвердите выполнение.`;
    m = text.match(/^升 1 级\s*(.+)$/);
    if (m) return lang === 'en' ? `Raise 1 level ${m[1]}` : `Поднять на 1 уровень ${m[1]}`;
    m = text.match(/^升 2 级\s*(.+)$/);
    if (m) return lang === 'en' ? `Raise 2 levels ${m[1]}` : `Поднять на 2 уровня ${m[1]}`;
    m = text.match(/^(.+?)\s*的银行债务$/);
    if (m) return lang === 'en' ? `${m[1]} bank debt` : `Банковский долг: ${m[1]}`;
    m = text.match(/^信用额度为净资产的 75%（不足 ¥60,000 按 ¥60,000 计），同时受银行准备金 40% 与最高 (.+?) 限制。阶梯利率 2% \/ 3% \/ 4\.5%，利息在回合结束时从现金\/存款扣，不足记欠息并按 5% 单利计罚。有贷款或欠息时仍可交易，但不能通过交易净转出资产。$/);
    if (m) return lang === 'en'
      ? `Credit is 75% of net worth (minimum ¥60,000), capped by 40% of the bank reserve and ${m[1]}. Rates: 2% / 3% / 4.5%; interest is settled at turn end from cash/savings; shortfalls become arrears with a 5% simple penalty. Trades remain possible with a loan or arrears, but you cannot net-transfer assets out.`
      : `Кредит — 75% капитала (минимум ¥60,000), но не более 40% резерва банка и ${m[1]}. Ставки: 2% / 3% / 4,5%; проценты списываются в конце хода с наличных/вклада; недостаток становится задолженностью с 5% простых. С кредитом или задолженностью торговать можно, но нельзя выводить активы с чистым убытком.`;
    m = text.match(/^信用额度为净资产的 50%，同时受银行准备金 10% 与最高 (.+?) 限制。阶梯利率 2% \/ 3% \/ 4\.5%，利息在回合结束时从现金\/存款扣，不足记欠息并按 5% 单利计罚。有贷款或欠息时仍可交易，但不能通过交易净转出资产。$/);
    if (m) return lang === 'en'
      ? `Credit is 50% of net worth, capped by 10% of the bank reserve and ${m[1]}. Rates: 2% / 3% / 4.5%; interest is settled at turn end from cash/savings; shortfalls become arrears with a 5% simple penalty. Trades remain possible with a loan or arrears, but you cannot net-transfer assets out.`
      : `Кредит — 50% капитала, но не более 10% резерва банка и ${m[1]}. Ставки: 2% / 3% / 4,5%; проценты списываются в конце хода с наличных/вклада; недостаток становится задолженностью с 5% простых. С кредитом или задолженностью торговать можно, но нельзя выводить активы с чистым убытком.`;
    m = text.match(/^信用额度为净资产的 50%，保底 ¥60,000；同时受银行准备金 10% 与最高 (.+?) 限制。阶梯利率 2% \/ 3% \/ 4.5%，利息在回合结束时从现金\/存款扣，不足记欠息并按 5% 单利计罚。有贷款或欠息时仍可交易，但不能通过交易净转出资产。$/);
    if (m) return lang === 'en'
      ? `Credit is 50% of net worth, at least ¥60,000, capped by 10% of the bank reserve and ${m[1]}. Rates: 2% / 3% / 4.5%; interest is settled at turn end from cash/savings; shortfalls become arrears with a 5% simple penalty. Trades remain possible with a loan or arrears, but you cannot net-transfer assets out.`
      : `Кредит — 50% капитала, минимум ¥60,000, но не более 10% резерва банка и ${m[1]}. Ставки: 2% / 3% / 4,5%; проценты списываются в конце хода с наличных/вклада; недостаток становится задолженностью с 5% простых. С кредитом или задолженностью торговать можно, но нельзя выводить активы с чистым убытком.`;
    m = text.match(/^集齐「(.+)」同组地产且全部未抵押时，空地租金翻倍。$/);
    if (m) return lang === 'en' ? `Complete the “${m[1]}” group with no mortgages to double vacant-land rent.` : `Соберите группу «${m[1]}» без залогов, чтобы удвоить аренду пустого участка.`;
    m = text.match(/^现金不足\s*(.+?)；可以先取存款或申请贷款。$/);
    if (m) return lang === 'en' ? `Not enough cash (${m[1]}); withdraw savings or apply for a loan first.` : `Недостаточно наличных (${m[1]}); сначала снимите вклад или возьмите кредит.`;
    m = text.match(/^你当前现金\s*(.+?)，出价不可超过现金。$/);
    if (m) return lang === 'en' ? `Your cash: ${m[1]}. Bids cannot exceed cash.` : `Ваши наличные: ${m[1]}. Ставка не может превышать наличные.`;
    m = text.match(/^正在等待\s*(.+?)\s*出价或放弃。(.*)$/);
    if (m) return lang === 'en' ? `Waiting for ${m[1]} to bid or pass.${m[2]}` : `Ожидание ставки или паса от ${m[1]}.${m[2]}`;
    m = text.match(/^领先：(.+)$/);
    if (m) return lang === 'en' ? `Leading: ${m[1]}` : `Лидирует: ${m[1]}`;
    m = text.match(/^购买\s*(.+)$/);
    if (m) return lang === 'en' ? `Buy ${m[1]}` : `Купить ${m[1]}`;
    m = text.match(/^加盖\s*(.+)$/);
    if (m) return lang === 'en' ? `Build ${m[1]}` : `Строить ${m[1]}`;
    m = text.match(/^还差\s*(.+)$/);
    if (m) return lang === 'en' ? `Short by ${m[1]}` : `Не хватает ${m[1]}`;
    m = text.match(/^借入\s*(.+)$/);
    if (m) return lang === 'en' ? `Borrow ${m[1]}` : `Занять ${m[1]}`;
    m = text.match(/^取出全部存款\s*\+(.+)$/);
    if (m) return lang === 'en' ? `Withdraw all savings +${m[1]}` : `Снять весь вклад +${m[1]}`;
    m = text.match(/^落在「(.+)」·\s*(.+)$/);
    if (m) return lang === 'en' ? `On “${m[1]}” · ${m[2]}` : `На «${m[1]}» · ${m[2]}`;
    m = text.match(/^「(.+)」·\s*(.+?)\s*→\s*(.+)$/);
    if (m) return lang === 'en' ? `“${m[1]}” · ${translateExact(m[2], lang)} → ${translateExact(m[3], lang)}` : `«${m[1]}» · ${translateExact(m[2], lang)} → ${translateExact(m[3], lang)}`;
    m = text.match(/^应支付\s*(.+?)\s*·\s*(.+)$/);
    if (m) return lang === 'en' ? `Due to ${m[1]} · ${m[2]}` : `К оплате ${m[1]} · ${m[2]}`;
    m = text.match(/^资金池\s*(.+?)\s*·\s*存款池\s*(.+?)\s*·\s*阶梯贷款利率$/);
    if (m) return lang === 'en' ? `Liquidity ${m[1]} · deposits ${m[2]} · tiered loan rates` : `Ликвидность ${m[1]} · вклады ${m[2]} · ступенчатые ставки`;
    m = text.match(/^申请贷款\s*·\s*可用上限\s*(.+)$/);
    if (m) return lang === 'en' ? `Apply for loan · available ${m[1]}` : `Взять кредит · доступно ${m[1]}`;
    m = text.match(/^存款每轮按当前\s*(.+?)\s*利率生息，资金进入银行可贷资金池。$/);
    if (m) return lang === 'en' ? `Savings earn ${m[1]} per round; funds enter the bank's lending pool.` : `Вклад приносит ${m[1]} за раунд; средства идут в кредитный пул банка.`;
    m = text.match(/^(.+?)\s*·\s*(\d+)\s*格$/);
    if (m) return lang === 'en' ? `${translateExact(m[1], lang)} · ${m[2]} tiles` : `${translateExact(m[1], lang)} · ${m[2]} клеток`;
    return null;
  }

  function translateText(raw, lang) {
    const text = String(raw);
    const leading = (text.match(/^\s*/) || [''])[0];
    const trailing = (text.match(/\s*$/) || [''])[0];
    const core = text.slice(leading.length, text.length - trailing.length);
    if (!core || !/[\u4e00-\u9fff]/.test(core)) return text;
    const exact = translateExact(core, lang);
    const out = exact !== core ? exact : (translatePatterns(core, lang) || core);
    return leading + out + trailing;
  }

  function skipped(node) {
    const el = node.nodeType === 1 ? node : node.parentElement;
    return el && el.closest(SKIP);
  }

  function localizeTextNode(node) {
    if (skipped(node)) return;
    let source = sourceMap.get(node);
    if (source == null) {
      source = node.nodeValue;
      sourceMap.set(node, source);
    }
    const next = translateText(source, state.lang);
    if (node.nodeValue !== next) node.nodeValue = next;
  }

  function localizeAttributes(el) {
    if (skipped(el) || el.closest('#confirmRoot')) return;
    ['placeholder', 'title', 'aria-label'].forEach((attr) => {
      if (!el.hasAttribute(attr)) return;
      const sourceKey = `data-i18n-${attr}`;
      if (!el.hasAttribute(sourceKey)) el.setAttribute(sourceKey, el.getAttribute(attr));
      const source = el.getAttribute(sourceKey);
      const next = translateText(source, state.lang);
      if (el.getAttribute(attr) !== next) el.setAttribute(attr, next);
    });
  }

  function localize(root) {
    if (!root || applying) return;
    applying = true;
    try {
      if (root.nodeType === 3) localizeTextNode(root);
      else if (root.nodeType === 1) {
        localizeAttributes(root);
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
          acceptNode(node) {
            if (node.nodeType === 3) return skipped(node) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
            if (node.nodeType === 1) {
              if (skipped(node)) return NodeFilter.FILTER_REJECT;
              localizeAttributes(node);
            }
            return NodeFilter.FILTER_ACCEPT;
          }
        });
        while (walker.nextNode()) {
          const node = walker.currentNode;
          if (node.nodeType === 3) localizeTextNode(node);
        }
      }
    } finally {
      applying = false;
    }
  }

  function scheduleLocalize(root) {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      localize(root || document.body);
    });
  }

  function updateLabels() {
    document.querySelectorAll('.lang-label').forEach((el) => {
      el.textContent = META[state.lang].label;
    });
    document.documentElement.dataset.lang = state.lang;
    document.documentElement.lang = state.lang === 'en' ? 'en' : state.lang === 'ru' ? 'ru' : 'zh-CN';
  }

  function setLanguage(lang, stress, persist) {
    state.lang = ['zh', 'en', 'ru'].includes(lang) ? lang : 'zh';
    if (typeof stress === 'boolean') state.stress = stress;
    if (persist !== false) {
      saveJSON(LANG_KEY, state.lang);
      saveJSON(STRESS_KEY, state.stress);
    }
    updateLabels();
    localize(document.body);
    scheduleLocalize(document.body);
  }

  function setStress(enabled) {
    state.stress = Boolean(enabled);
    saveJSON(STRESS_KEY, state.stress);
    localize(document.body);
    scheduleLocalize(document.body);
  }

  function t(text, lang) {
    return translateText(text, lang || state.lang);
  }

  const state = {
    lang: loadJSON(LANG_KEY, 'zh'),
    stress: loadJSON(STRESS_KEY, false)
  };
  if (!['zh', 'en', 'ru'].includes(state.lang)) state.lang = 'zh';

  window.DSH_I18N = {
    state,
    meta: META,
    translate: t,
    card(id) {
      const pack = state.lang === 'en' ? CARD_EN : state.lang === 'ru' ? CARD_RU : null;
      if (!pack || !pack[id]) return null;
      const item = pack[id];
      return {
        title: state.lang === 'ru' && state.stress ? addStress(item.title) : item.title,
        text: state.lang === 'ru' && state.stress ? addStress(item.text) : item.text
      };
    },
    localize,
    scheduleLocalize,
    setLanguage,
    setStress,
    updateLabels,
    label: () => META[state.lang].label
  };

  document.addEventListener('DOMContentLoaded', () => {
    updateLabels();
    localize(document.body);
    const observer = new MutationObserver((mutations) => {
      if (applying) return;
      for (const mutation of mutations) {
        if (mutation.type === 'childList' && mutation.addedNodes.length) {
          scheduleLocalize(document.body);
          return;
        }
        if (mutation.type === 'characterData') {
          scheduleLocalize(document.body);
          return;
        }
      }
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  });
})();







