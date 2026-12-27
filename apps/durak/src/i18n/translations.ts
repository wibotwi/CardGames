import { AiDifficulty, Language } from '@card-games/core';
import { DurakGameFormat, DurakMode, Seat } from '../game/types';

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
  yourThrowIn: string;
  yourThrowInAfterTake: string;
  yourDefense: string;
  selectTargetHint: string;
  waitingFor: (name: string) => string;
  boutBeatenBanner: string;
  boutTakenBanner: (name: string) => string;
  deckCountLabel: (n: number) => string;
  discardLabel: (n: number) => string;

  btnBito: string;
  btnLetTake: string;
  btnTake: string;
  btnTransfer: string;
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
  boutsPlayed: (n: number) => string;

  // New game setup
  setupTitle: string;
  setupFormat: string;
  setupMode: string;
  setupPlayers: string;
  setupDeck: string;
  setupFirstBoutLimit: string;
  setupAiLevels: string;
  setupStartBtn: string;
  playersCount: (n: number) => string;
  cardsCount: (n: number) => string;
  fiveCardsLabel: string;
  sixCardsLabel: string;

  // Settings
  settingsTitle: string;
  settingsSectionAppearance: string;
  settingsSectionRules: string;
  settingsSectionGameplay: string;
  settingFormat: string;
  settingMode: string;
  settingDeckSize: string;
  settingFirstBoutLimit: string;
  settingFirstBoutLimitDesc: string;
  settingThrowInScope: string;
  settingThrowInNeighbors: string;
  settingThrowInAll: string;
  settingAiDifficulty: string;
  settingAiSpeed: string;
  speedFast: string;
  speedNormal: string;
  speedRelaxed: string;
  settingLanguage: string;
  settingNewGameNote: string;

  // Stats
  statsTitle: string;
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
    yourThrowIn: 'Подкиньте карту или «Бито»',
    yourThrowInAfterTake: 'Соперник берёт — подкиньте или «Отпустить»',
    yourDefense: 'Отбивайтесь или «Взять»',
    selectTargetHint: 'Выберите карту для отбоя',
    waitingFor: (name) => `Ходит ${name}…`,
    boutBeatenBanner: 'Бито!',
    boutTakenBanner: (name) => `${name} забирает карты`,
    deckCountLabel: (n) => `Колода: ${n}`,
    discardLabel: (n) => `Бито: ${n}`,

    btnBito: 'Бито',
    btnLetTake: 'Отпустить',
    btnTake: 'Взять',
    btnTransfer: 'Перевести',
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
    boutsPlayed: (n) => `Конов: ${n}`,

    setupTitle: 'Новая игра',
    setupFormat: 'Формат игры',
    setupMode: 'Режим игры',
    setupPlayers: 'Количество игроков',
    setupDeck: 'Колода',
    setupFirstBoutLimit: 'До первого «Бито»',
    setupAiLevels: 'Сложность ИИ',
    setupStartBtn: 'Начать игру',
    playersCount: (n) => `${n} игр.`,
    cardsCount: (n) => `${n} карт`,
    fiveCardsLabel: '5 карт',
    sixCardsLabel: '6 карт',

    settingsTitle: 'Настройки',
    settingsSectionAppearance: 'Внешний вид карт',
    settingsSectionRules: 'Правила игры',
    settingsSectionGameplay: 'ИИ и язык',
    settingFormat: 'Формат (новая игра)',
    settingMode: 'Режим («Подкидной» / «Переводной»)',
    settingDeckSize: 'Размер колоды (новая игра)',
    settingFirstBoutLimit: 'Карт до первого «Бито»',
    settingFirstBoutLimitDesc: 'Сколько карт можно подкинуть до первого успешного отбоя (далее всегда 6)',
    settingThrowInScope: 'Кто подкидывает (3–5 игроков)',
    settingThrowInNeighbors: 'Соседи',
    settingThrowInAll: 'Все игроки',
    settingAiDifficulty: 'Сложность ИИ',
    settingAiSpeed: 'Скорость ботов',
    speedFast: 'Быстро',
    speedNormal: 'Обычно',
    speedRelaxed: 'Спокойно',
    settingLanguage: 'Язык / Language',
    settingNewGameNote: 'Формат и размер колоды применяются со следующей новой игры.',

    statsTitle: 'Статистика',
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
    yourThrowIn: 'Throw in or tap “Done”',
    yourThrowInAfterTake: 'Defender takes — throw in or “Finish”',
    yourDefense: 'Beat the attack or “Take”',
    selectTargetHint: 'Tap an attack card to cover it',
    waitingFor: (name) => `${name} is thinking…`,
    boutBeatenBanner: 'Beaten (Бито)!',
    boutTakenBanner: (name) => `${name} takes the cards`,
    deckCountLabel: (n) => `Deck: ${n}`,
    discardLabel: (n) => `Discard: ${n}`,

    btnBito: 'Done (Бито)',
    btnLetTake: 'Finish',
    btnTake: 'Take',
    btnTransfer: 'Transfer',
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
    boutsPlayed: (n) => `Bouts: ${n}`,

    setupTitle: 'New Game',
    setupFormat: 'Game Format',
    setupMode: 'Game Mode',
    setupPlayers: 'Players',
    setupDeck: 'Deck Size',
    setupFirstBoutLimit: 'Before First Discard',
    setupAiLevels: 'AI Difficulty',
    setupStartBtn: 'Start Game',
    playersCount: (n) => `${n}P`,
    cardsCount: (n) => `${n} cards`,
    fiveCardsLabel: '5 cards',
    sixCardsLabel: '6 cards',

    settingsTitle: 'Settings',
    settingsSectionAppearance: 'Card Appearance',
    settingsSectionRules: 'Game Rules',
    settingsSectionGameplay: 'AI & Language',
    settingFormat: 'Format (Next Game)',
    settingMode: 'Mode (Podkidnoy / Perevodnoy)',
    settingDeckSize: 'Deck Size (Next Game)',
    settingFirstBoutLimit: 'Max Cards Before First Discard',
    settingFirstBoutLimitDesc: 'Limit before the first successful discard (6 cards afterward)',
    settingThrowInScope: 'Throw-in Scope (3–5 Players)',
    settingThrowInNeighbors: 'Neighbors',
    settingThrowInAll: 'All Players',
    settingAiDifficulty: 'AI Difficulty',
    settingAiSpeed: 'Bot Speed',
    speedFast: 'Fast',
    speedNormal: 'Normal',
    speedRelaxed: 'Relaxed',
    settingLanguage: 'Language / Язык',
    settingNewGameNote: 'Format and deck size apply on the next new game.',

    statsTitle: 'Statistics',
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
