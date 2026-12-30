import { AiDifficulty, Language } from '@card-games/core';
import { DurakGameFormat, DurakMode, PartnerStrategy, Seat } from '../game/types';

export interface DurakTranslations {
  appTitle: string;
  menuSubtitle: string;
  menuContinueGame: string;
  menuStartNewGame: string;
  menuStats: string;
  menuOptions: string;
  menuRules: string;
  close: string;

  seatNames: Record<Seat, string>;
  seatNamesAccusative: Record<Seat, string>;
  partnerLabel: string;
  opponentLabel: string;
  formatLabels: Record<DurakGameFormat, string>;
  formatShortLabels: Record<DurakGameFormat, string>;
  modeLabels: Record<DurakMode, string>;
  aiDifficultyLabels: Record<AiDifficulty, string>;

  // Table statuses & actions
  roleAttack: string;
  roleDefend: string;
  roleThrowIn: string;
  roleTaking: string;
  roleOut: string;
  yourAttackLead: string;
  yourAttackLeadTarget: (targetAcc: string) => string;
  attackTargetCue: (targetAcc: string) => string;
  yourThrowIn: string;
  yourThrowInTarget: (targetAcc: string) => string;
  yourThrowInAfterTake: string;
  yourThrowInAfterTakeTarget: (targetName: string) => string;
  secondChancePartner: string;
  secondChancePartnerTake: string;
  secondChanceOthers: string;
  secondChanceOthersTake: string;
  yourDefense: string;
  selectTargetHint: string;
  chooseTransferCard: string;
  waitingFor: (name: string) => string;
  boutBeatenBanner: string;
  boutTakenBanner: (name: string) => string;
  tapToContinueHint: string;
  deckCountLabel: (n: number) => string;
  discardLabel: (n: number) => string;

  // Live action narrations & per-seat callouts
  actionAttack: (name: string, cardLabel: string) => string;
  actionThrowIn: (name: string, cardLabel: string) => string;
  actionDefend: (name: string, cardLabel: string) => string;
  actionTransfer: (name: string, cardLabel: string) => string;
  actionTake: (name: string) => string;
  actionPass: (name: string) => string;
  seatActionTransfer: string;
  seatActionTake: string;
  seatActionPass: string;

  // 2v2 Partner auto-bubble signals
  partnerCanAdd: (count: number) => string;
  partnerOnlyHigh: string;
  partnerNothing: string;

  btnBito: string;
  btnLetTake: string;
  btnPassToPartner: string;
  btnPassOthers: string;
  btnTake: string;
  btnTransfer: string;
  btnCancel: string;
  btnNextGame: string;
  btnBackToMenu: string;

  // Game over
  gameOverWinTitle: string;
  gameOverTeamWinTitle: string;
  gameOverLoseTitle: string;
  gameOverTeamLoseTitle: string;
  gameOverDrawTitle: string;
  gameOverDurakSub: (name: string) => string;
  gameOverTeamWinSub: string;
  gameOverTeamLoseSub: string;
  gameOverDrawSub: string;
  sessionScoreLabel: string;
  durakBoardTitle: string;
  durakBoardPlayerCol: string;
  durakBoardCountCol: string;
  durakBoardGamesPlayed: (n: number) => string;
  durakBoardDraws: (n: number) => string;
  boutsPlayed: (n: number) => string;

  // New game setup
  setupTitle: string;
  setupFormat: string;
  setupMode: string;
  setupPlayers: string;
  setupDeck: string;
  setupFirstBoutLimit: string;
  setupThrowInScope: string;
  setupThrowInNeighbors: string;
  setupThrowInAll: string;
  setupPartnerTalk: string;
  setupPartnerTalkRelaxed: string;
  setupPartnerTalkStrict: string;
  setupPartnerTalkDesc: string;
  setupPartnerStrategy: string;
  partnerStrategyLabels: Record<PartnerStrategy, string>;
  partnerStrategyDescs: Record<PartnerStrategy, string>;
  setupAiLevels: string;
  setupStartBtn: string;
  playersCount: (n: number) => string;
  cardsCount: (n: number) => string;
  fiveCardsLabel: string;
  sixCardsLabel: string;

  // Settings
  settingsTitle: string;
  settingsSectionAppearance: string;
  settingsSectionGameplay: string;
  settingAnimationSpeed: string;
  settingAnimationSpeedHint: string;
  animSlow: string;
  animNormal: string;
  animFast: string;
  animFastest: string;
  settingAiSpeed: string;
  speedFast: string;
  speedNormal: string;
  speedRelaxed: string;
  settingLanguage: string;

  // Stats
  statsTitle: string;
  statsPillSummary: (wins: number, losses: number, winRatePct: number) => string;
  statsEmpty: string;
  statsGamesPlayed: string;
  statsWins: string;
  statsLosses: string;
  statsDraws: string;
  statsWinRate: string;
  statsStreak: string;
  statsBestStreak: string;
  statsHistoryHeader: string;
  statsWonTag: string;
  statsLostTag: string;
  statsDrawTag: string;
  statsClearBtn: string;
}

export const DURAK_TRANSLATIONS: Record<Language, DurakTranslations> = {
  ru: {
    appTitle: 'Дурак',
    menuSubtitle: 'Подкидной · Переводной · 2 на 2',
    menuContinueGame: 'Продолжить игру',
    menuStartNewGame: 'Новая игра',
    menuStats: 'Статистика',
    menuOptions: 'Настройки',
    menuRules: 'Правила',
    close: 'Закрыть',

    seatNames: {
      0: 'Вы',
      1: 'Иван',
      2: 'Борис',
      3: 'Ольга',
      4: 'Максим',
    },
    seatNamesAccusative: {
      0: 'Вас',
      1: 'Ивана',
      2: 'Бориса',
      3: 'Ольгу',
      4: 'Максима',
    },
    partnerLabel: 'Напарник',
    opponentLabel: 'Соперник',
    formatLabels: {
      freeForAll: 'Каждый за себя (2–5)',
      teams2v2: '2 на 2 (Пары)',
    },
    formatShortLabels: {
      freeForAll: 'Одиночн.',
      teams2v2: '2×2',
    },
    modeLabels: {
      podkidnoy: 'Подкидной',
      perevodnoy: 'Переводной',
    },
    aiDifficultyLabels: {
      easy: 'Лёгкий',
      medium: 'Средний',
      hard: 'Сложный',
    },

    roleAttack: 'Атака',
    roleDefend: 'Защита',
    roleThrowIn: 'Подкидывает',
    roleTaking: 'Берёт',
    roleOut: 'Вышел ✓',
    yourAttackLead: 'Ваш ход — атакуйте',
    yourAttackLeadTarget: (targetAcc) => `Ваш ход — под ${targetAcc}`,
    attackTargetCue: (targetAcc) => `Ход под ${targetAcc}`,
    yourThrowIn: 'Подкиньте карту или «Бито»',
    yourThrowInTarget: (targetAcc) => `Подкинуть под ${targetAcc} или «Бито»`,
    yourThrowInAfterTake: 'Соперник берёт — подкиньте или «Отпустить»',
    yourThrowInAfterTakeTarget: (targetName) =>
      `${targetName} берёт — подкиньте или «Отпустить»`,
    secondChancePartner: 'Напарник пас — подкиньте или «Бито»',
    secondChancePartnerTake: 'Напарник пас — подкиньте или «Отпустить»',
    secondChanceOthers: 'Остальные пас — подкиньте или «Бито»',
    secondChanceOthersTake: 'Остальные пас — подкиньте или «Отпустить»',
    yourDefense: 'Отбивайтесь или «Взять»',
    selectTargetHint: 'Выберите карту для отбоя',
    chooseTransferCard: 'Выберите карту для перевода',
    waitingFor: (name) => `Ходит ${name}…`,
    boutBeatenBanner: 'Бито!',
    boutTakenBanner: (name) =>
      name === 'Вы' ? 'Вы забираете карты' : `${name} забирает карты`,
    tapToContinueHint: 'нажмите, чтобы ускорить',
    deckCountLabel: (n) => `Колода: ${n}`,
    discardLabel: (n) => `Бито: ${n}`,

    actionAttack: (name, cardLabel) => `${name}: ход ${cardLabel}`,
    actionThrowIn: (name, cardLabel) =>
      `${name} ${name === 'Ольга' ? 'подкинула' : name === 'Вы' ? 'подкинули' : 'подкинул'} ${cardLabel}`,
    actionDefend: (name, cardLabel) =>
      `${name} ${name === 'Ольга' ? 'отбила' : name === 'Вы' ? 'отбили' : 'отбил'} ${cardLabel}`,
    actionTransfer: (name, cardLabel) =>
      `${name} ${name === 'Ольга' ? 'перевела' : name === 'Вы' ? 'перевели' : 'перевёл'} ${cardLabel}`,
    actionTake: (name) =>
      name === 'Вы' ? 'Вы берёте карты' : `${name} берёт карты`,
    actionPass: (name) => `${name}: пас`,
    seatActionTransfer: '⇄ Перевод!',
    seatActionTake: 'Берёт!',
    seatActionPass: 'Пас',

    partnerCanAdd: (count) =>
      count > 1 ? `Могу добавить (${count})` : 'Могу добавить',
    partnerOnlyHigh: 'Только крупная',
    partnerNothing: 'У меня нет',

    btnBito: 'Бито',
    btnLetTake: 'Отпустить',
    btnPassToPartner: 'Пас (к напарнику)',
    btnPassOthers: 'Пас (уступить)',
    btnTake: 'Взять',
    btnTransfer: 'Перевести',
    btnCancel: 'Отмена',
    btnNextGame: 'Сыграть ещё',
    btnBackToMenu: 'В меню',

    gameOverWinTitle: 'Победа!',
    gameOverTeamWinTitle: 'Ваша пара победила!',
    gameOverLoseTitle: 'Вы в дураках!',
    gameOverTeamLoseTitle: 'Ваша пара в дураках!',
    gameOverDrawTitle: 'Ничья!',
    gameOverDurakSub: (name) => `В дураках остался: ${name}`,
    gameOverTeamWinSub: 'Вы с напарником избавились от всех карт!',
    gameOverTeamLoseSub: 'Пара соперников вышла первой.',
    gameOverDrawSub: 'Последние игроки вышли одновременно!',
    sessionScoreLabel: 'Серия (П / Д / Н)',
    durakBoardTitle: 'Кто чаще в дураках',
    durakBoardPlayerCol: 'Игрок',
    durakBoardCountCol: 'Дурак',
    durakBoardGamesPlayed: (n) => `Партий: ${n}`,
    durakBoardDraws: (n) => `Ничьих: ${n}`,
    boutsPlayed: (n) => `Конов: ${n}`,

    setupTitle: 'Новая игра',
    setupFormat: 'Формат игры',
    setupMode: 'Режим игры',
    setupPlayers: 'Количество игроков',
    setupDeck: 'Колода',
    setupFirstBoutLimit: 'До первого «Бито»',
    setupThrowInScope: 'Кто подкидывает',
    setupThrowInNeighbors: 'Соседи',
    setupThrowInAll: 'Все игроки',
    setupPartnerTalk: 'Подсказки напарника',
    setupPartnerTalkRelaxed: 'Свободный',
    setupPartnerTalkStrict: 'Строгий',
    setupPartnerTalkDesc:
      'В свободном режиме напарник подсказывает, готов ли он подкинуть карты.',
    setupPartnerStrategy: 'Стратегия напарника',
    partnerStrategyLabels: {
      cautious: 'Осторожная',
      balanced: 'Обычная',
      aggressive: 'Агрессивная',
    },
    partnerStrategyDescs: {
      cautious:
        'Бережёт старшие карты и козыри, охотнее отдаёт ход ради сильной руки.',
      balanced:
        'Сбалансированная игра: давит дешёвыми картами, бережёт старшие и козыри.',
      aggressive:
        'Давит старшими картами и козырями, чтобы не отдавать ход (кроме сильной руки на отбой).',
    },
    setupAiLevels: 'Сложность ИИ',
    setupStartBtn: 'Начать игру',
    playersCount: (n) => `${n} игр.`,
    cardsCount: (n) => `${n} карт`,
    fiveCardsLabel: '5 карт',
    sixCardsLabel: '6 карт',

    settingsTitle: 'Настройки',
    settingsSectionAppearance: 'Внешний вид карт',
    settingsSectionGameplay: 'Скорость и язык',
    settingAnimationSpeed: 'Скорость анимаций',
    settingAnimationSpeedHint: '«Мгновенно» отключает анимации карт.',
    animSlow: 'Медленно',
    animNormal: 'Обычно',
    animFast: 'Быстро',
    animFastest: 'Мгновенно',
    settingAiSpeed: 'Скорость ботов',
    speedFast: 'Быстро',
    speedNormal: 'Обычно',
    speedRelaxed: 'Спокойно',
    settingLanguage: 'Язык / Language',

    statsTitle: 'Статистика',
    statsPillSummary: (wins, losses, winRatePct) =>
      `${wins}В · ${losses}П (${winRatePct}%)`,
    statsEmpty: 'Пока нет завершённых партий. Сыграйте первую игру в Дурака!',
    statsGamesPlayed: 'Игр сыграно',
    statsWins: 'Побед',
    statsLosses: 'В дураках',
    statsDraws: 'Ничьих',
    statsWinRate: 'Винрейт',
    statsStreak: 'Серия побед',
    statsBestStreak: 'Лучшая серия',
    statsHistoryHeader: 'История партий',
    statsWonTag: 'Победа',
    statsLostTag: 'Дурак',
    statsDrawTag: 'Ничья',
    statsClearBtn: 'Очистить статистику',
  },
  en: {
    appTitle: 'Durak',
    menuSubtitle: 'Throw-in · Transfer · 2 vs 2',
    menuContinueGame: 'Continue Game',
    menuStartNewGame: 'Start New Game',
    menuStats: 'Stats',
    menuOptions: 'Options',
    menuRules: 'Rules',
    close: 'Close',

    seatNames: {
      0: 'You',
      1: 'Ivan',
      2: 'Boris',
      3: 'Olga',
      4: 'Max',
    },
    seatNamesAccusative: {
      0: 'You',
      1: 'Ivan',
      2: 'Boris',
      3: 'Olga',
      4: 'Max',
    },
    partnerLabel: 'Partner',
    opponentLabel: 'Opponent',
    formatLabels: {
      freeForAll: 'Free-For-All (2–5)',
      teams2v2: '2 vs 2 Teams',
    },
    formatShortLabels: {
      freeForAll: 'Solo',
      teams2v2: '2v2',
    },
    modeLabels: {
      podkidnoy: 'Throw-in',
      perevodnoy: 'Transfer',
    },
    aiDifficultyLabels: {
      easy: 'Easy',
      medium: 'Medium',
      hard: 'Hard',
    },

    roleAttack: 'Attack',
    roleDefend: 'Defend',
    roleThrowIn: 'Throw-in',
    roleTaking: 'Taking',
    roleOut: 'Out ✓',
    yourAttackLead: 'Your attack — play a card',
    yourAttackLeadTarget: (targetAcc) => `Your turn — attack ${targetAcc}`,
    attackTargetCue: (targetAcc) => `Attack ${targetAcc}`,
    yourThrowIn: 'Throw in or tap “Done”',
    yourThrowInTarget: (targetAcc) => `Throw in vs ${targetAcc} or “Done”`,
    yourThrowInAfterTake: 'Defender takes — throw in or “Finish”',
    yourThrowInAfterTakeTarget: (targetName) =>
      `${targetName} takes — throw in or “Finish”`,
    secondChancePartner: 'Partner passed — throw in or “Done”',
    secondChancePartnerTake: 'Partner passed — throw in or “Finish”',
    secondChanceOthers: 'Others passed — throw in or “Done”',
    secondChanceOthersTake: 'Others passed — throw in or “Finish”',
    yourDefense: 'Beat the attack or “Take”',
    selectTargetHint: 'Tap an attack card to cover it',
    chooseTransferCard: 'Choose a card to transfer',
    waitingFor: (name) => `${name} is thinking…`,
    boutBeatenBanner: 'Beaten (Бито)!',
    boutTakenBanner: (name) =>
      name === 'You' ? 'You take the cards' : `${name} takes the cards`,
    tapToContinueHint: 'tap to continue',
    deckCountLabel: (n) => `Deck: ${n}`,
    discardLabel: (n) => `Discard: ${n}`,

    actionAttack: (name, cardLabel) =>
      `${name} ${name === 'You' ? 'lead' : 'leads'} ${cardLabel}`,
    actionThrowIn: (name, cardLabel) =>
      `${name} ${name === 'You' ? 'throw in' : 'throws in'} ${cardLabel}`,
    actionDefend: (name, cardLabel) =>
      `${name} ${name === 'You' ? 'beat' : 'beats'} with ${cardLabel}`,
    actionTransfer: (name, cardLabel) =>
      `${name} ${name === 'You' ? 'transfer' : 'transfers'} with ${cardLabel}`,
    actionTake: (name) =>
      name === 'You' ? 'You take the cards' : `${name} takes the cards`,
    actionPass: (name) => (name === 'You' ? 'You pass' : `${name} passes`),
    seatActionTransfer: '⇄ Transfer!',
    seatActionTake: 'Taking!',
    seatActionPass: 'Pass',

    partnerCanAdd: (count) => (count > 1 ? `Can add (${count})` : 'Can add'),
    partnerOnlyHigh: 'Only high / trump',
    partnerNothing: 'Nothing to add',

    btnBito: 'Done (Бито)',
    btnLetTake: 'Finish',
    btnPassToPartner: 'Let partner add',
    btnPassOthers: 'Pass (let others)',
    btnTake: 'Take',
    btnTransfer: 'Transfer',
    btnCancel: 'Cancel',
    btnNextGame: 'Play Again',
    btnBackToMenu: 'Menu',

    gameOverWinTitle: 'Victory!',
    gameOverTeamWinTitle: 'Your Team Won!',
    gameOverLoseTitle: 'You Are the Durak!',
    gameOverTeamLoseTitle: 'Your Team Lost!',
    gameOverDrawTitle: 'Draw!',
    gameOverDurakSub: (name) => `Left holding cards (Durak): ${name}`,
    gameOverTeamWinSub: 'Both you and your partner shed all cards!',
    gameOverTeamLoseSub: 'The opposing pair finished first.',
    gameOverDrawSub: 'Final players emptied their hands together!',
    sessionScoreLabel: 'Session (W / L / D)',
    durakBoardTitle: 'Durak Leaderboard',
    durakBoardPlayerCol: 'Player',
    durakBoardCountCol: 'Durak',
    durakBoardGamesPlayed: (n) => `Games: ${n}`,
    durakBoardDraws: (n) => `Draws: ${n}`,
    boutsPlayed: (n) => `Bouts: ${n}`,

    setupTitle: 'New Game',
    setupFormat: 'Game Format',
    setupMode: 'Game Mode',
    setupPlayers: 'Players',
    setupDeck: 'Deck Size',
    setupFirstBoutLimit: 'Before First Discard',
    setupThrowInScope: 'Throw-in Scope',
    setupThrowInNeighbors: 'Neighbors',
    setupThrowInAll: 'All Players',
    setupPartnerTalk: 'Partner Hints',
    setupPartnerTalkRelaxed: 'Relaxed',
    setupPartnerTalkStrict: 'Strict',
    setupPartnerTalkDesc:
      'In Relaxed mode your partner signals whether they can add cards.',
    setupPartnerStrategy: 'Partner Strategy',
    partnerStrategyLabels: {
      cautious: 'Cautious',
      balanced: 'Balanced',
      aggressive: 'Aggressive',
    },
    partnerStrategyDescs: {
      cautious:
        'Saves high cards & trumps; readily lets turns switch to keep a strong hand.',
      balanced:
        'Balanced play: presses with low/medium cards while conserving high cards & trumps.',
      aggressive:
        'Presses with higher cards or trumps to avoid switching turns (unless holding a strong hand to defend).',
    },
    setupAiLevels: 'AI Difficulty',
    setupStartBtn: 'Start Game',
    playersCount: (n) => `${n}P`,
    cardsCount: (n) => `${n} cards`,
    fiveCardsLabel: '5 cards',
    sixCardsLabel: '6 cards',

    settingsTitle: 'Settings',
    settingsSectionAppearance: 'Card Appearance',
    settingsSectionGameplay: 'Speed & Language',
    settingAnimationSpeed: 'Animation Speed',
    settingAnimationSpeedHint: 'Fastest disables card animations.',
    animSlow: 'Slow',
    animNormal: 'Normal',
    animFast: 'Fast',
    animFastest: 'Fastest',
    settingAiSpeed: 'Bot Speed',
    speedFast: 'Fast',
    speedNormal: 'Normal',
    speedRelaxed: 'Relaxed',
    settingLanguage: 'Language / Язык',

    statsTitle: 'Statistics',
    statsPillSummary: (wins, losses, winRatePct) =>
      `${wins}W · ${losses}L (${winRatePct}%)`,
    statsEmpty: 'No finished games yet. Play your first match of Durak!',
    statsGamesPlayed: 'Played',
    statsWins: 'Wins',
    statsLosses: 'Durak (Losses)',
    statsDraws: 'Draws',
    statsWinRate: 'Win Rate',
    statsStreak: 'Win Streak',
    statsBestStreak: 'Best Streak',
    statsHistoryHeader: 'Game History',
    statsWonTag: 'Won',
    statsLostTag: 'Durak',
    statsDrawTag: 'Draw',
    statsClearBtn: 'Clear Stats',
  },
};
