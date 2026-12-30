import { AiDifficulty, Language } from '@card-games/core';
import { HouseValue, Seat, SeepGameFormat } from '../game/types';

export interface SeepTranslations {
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
  teamALabel: string;
  teamBLabel: string;
  youLabel: string;
  oppShortLabel: string;

  formatLabels: Record<SeepGameFormat, string>;
  formatShortLabels: Record<SeepGameFormat, string>;
  aiDifficultyLabels: Record<AiDifficulty, string>;

  // Bidding & play statuses
  dealBadge: (dealNum: number) => string;
  halfBadge: (half: 1 | 2) => string;
  baaziLeadYou: (diff: number, target: number) => string;
  baaziLeadOpp: (diff: number, target: number) => string;
  baaziTied: (target: number) => string;
  baazisWonShort: (a: number, b: number) => string;

  bidPromptTitle: string;
  bidPromptHint: string;
  bidOptionLabel: (val: HouseValue) => string;
  bidAnnouncedBadge: (val: HouseValue) => string;
  waitingForBid: (name: string) => string;
  waitingForTurn: (name: string) => string;
  yourBidPlayPrompt: (val: HouseValue) => string;
  yourTurnPrompt: string;
  selectCardHint: string;
  tapAgainOrPickHint: string;
  floorHiddenHint: string;
  floorEmptyHint: string;
  housesSectionLabel: string;
  looseSectionLabel: string;

  // House labels & inspection
  housePukka: string;
  houseKacha: string;
  houseOwnerYou: string;
  houseOwnerPartner: string;
  houseOwnerOpp: string;
  houseOwnerBoth: string;
  houseInspectTitle: (val: HouseValue, cemented: boolean) => string;
  houseInspectPts: (pts: number) => string;
  houseLockedHint: (val: HouseValue) => string;
  lastCaptureTitle: string;

  // Move action labels
  moveCapture: (detail: string) => string;
  moveCaptureHouse: (val: HouseValue, extra: string) => string;
  moveBuildHouse: (val: HouseValue, cemented: boolean, cardsText: string) => string;
  moveCementHouse: (val: HouseValue, cardsText: string) => string;
  moveBreakHouse: (fromVal: HouseValue, toVal: HouseValue, cemented: boolean) => string;
  moveThrow: (cardLabel: string) => string;
  moveSeepTag: (pts: number) => string;
  movePointsTag: (pts: number) => string;
  cancelSelection: string;

  // Live action narrations & callouts
  actionBid: (name: string, val: HouseValue) => string;
  actionCapture: (name: string, cardLabel: string, count: number, pts: number) => string;
  actionSeep: (name: string, pts: number) => string;
  actionBuildHouse: (name: string, val: HouseValue) => string;
  actionCementHouse: (name: string, val: HouseValue) => string;
  actionBreakHouse: (name: string, val: HouseValue) => string;
  actionThrow: (name: string, cardLabel: string) => string;
  seatCalloutBid: (val: HouseValue) => string;
  seatCalloutSeep: (pts: number) => string;
  seatCalloutHouse: (val: HouseValue) => string;
  seatCalloutCapture: (count: number) => string;
  seatCalloutThrow: string;

  // Deal & Baazi summary modal
  dealCompleteTitle: (dealNum: number) => string;
  baaziWonTitle: string;
  baaziLostTitle: string;
  underNineYouLost: string;
  underNineOppLost: string;
  summaryCardPoints: string;
  summarySeepBonus: string;
  summaryDealTotal: string;
  summaryDealMargin: string;
  summaryBaaziStanding: string;
  summaryRemainingFloor: (count: number, teamLabel: string) => string;
  summaryScoringCards: string;
  btnNextDeal: string;
  btnNextBaazi: string;
  btnBackToMenu: string;

  // Setup modal
  setupTitle: string;
  setupFormat: string;
  setupTurnDirection: string;
  turnDirectionCCW: string;
  turnDirectionCW: string;
  setupBaaziTarget: string;
  setupBaazi100: string;
  setupBaazi50: string;
  setupMaxHouses: string;
  setupMaxHousesUnlimited: string;
  setupMaxHousesTwo: string;
  setupFirstSeep: string;
  setupFirstSeep25: string;
  setupFirstSeep50: string;
  setupAiLevels: string;
  setupStartBtn: string;

  // Settings modal
  settingsTitle: string;
  settingsLanguage: string;
  settingsAiSpeed: string;
  speedRelaxed: string;
  speedNormal: string;
  speedFast: string;
  settingsTapToAdvance: string;
  settingsTapToAdvanceDesc: string;
  tapToContinueHint: string;
  settingsFloorHints: string;
  settingsFloorHintsDesc: string;
  settingsOn: string;
  settingsOff: string;
  settingsInGameAi: string;
  settingsAdvanced: string;
  settingsBack: string;

  // Stats modal
  statsTitle: string;
  statsEmpty: string;
  statsBaazisPlayed: string;
  statsWinRate: string;
  statsWins: string;
  statsLosses: string;
  statsTotalSeeps: string;
  statsBestStreak: string;
  statsHistoryHeader: string;
  statsWonTag: string;
  statsLostTag: string;
  statsClearBtn: string;
  statsDealsLabel: (n: number) => string;
  statsUnderNineTag: string;

  // Menu preview
  savedPreviewDeal: (deal: number) => string;
}

export function formatHouseRank(val: HouseValue, lang: Language): string {
  if (lang === 'ru') {
    if (val === 11) return 'В (11)';
    if (val === 12) return 'Д (12)';
    if (val === 13) return 'К (13)';
    return String(val);
  }
  if (val === 11) return 'J (11)';
  if (val === 12) return 'Q (12)';
  if (val === 13) return 'K (13)';
  return String(val);
}

export function formatHouseRankShort(val: HouseValue, lang: Language): string {
  if (lang === 'ru') {
    if (val === 11) return 'В';
    if (val === 12) return 'Д';
    if (val === 13) return 'К';
    return String(val);
  }
  if (val === 11) return 'J';
  if (val === 12) return 'Q';
  if (val === 13) return 'K';
  return String(val);
}

export const SEEP_TRANSLATIONS: Record<Language, SeepTranslations> = {
  en: {
    appTitle: 'Seep',
    menuSubtitle: 'Classic Indian Fishing & Houses Card Game',
    menuContinueGame: 'Continue Game',
    menuStartNewGame: 'New Game',
    menuStats: 'Statistics',
    menuOptions: 'Options',
    menuRules: 'Rules',
    close: 'Close',

    seatNames: {
      0: 'You',
      1: 'Vikram',
      2: 'Asha',
      3: 'Rohan',
    },
    partnerLabel: 'Partner',
    opponentLabel: 'Opponent',
    teamALabel: 'Your Team',
    teamBLabel: 'Opponents',
    youLabel: 'You',
    oppShortLabel: 'Opp',

    formatLabels: {
      teams2v2: '2v2 Partnership',
      duel1v1: '1v1 Duel',
    },
    formatShortLabels: {
      teams2v2: '2v2',
      duel1v1: '1v1',
    },
    aiDifficultyLabels: {
      easy: 'Easy',
      medium: 'Medium',
      hard: 'Hard',
    },

    dealBadge: (n) => `Deal ${n}`,
    halfBadge: (h) => `Half ${h}/2`,
    baaziLeadYou: (diff, target) => `Lead +${diff}/${target}`,
    baaziLeadOpp: (diff, target) => `Behind -${diff}/${target}`,
    baaziTied: (target) => `Tied 0/${target}`,
    baazisWonShort: (a, b) => `Baazi ${a}:${b}`,

    bidPromptTitle: 'Place Your Opening Bid',
    bidPromptHint:
      'Choose a house value (9–K) from your 4 cards before the floor is revealed.',
    bidOptionLabel: (val) => `Bid ${formatHouseRank(val, 'en')}`,
    bidAnnouncedBadge: (val) => `Bid: ${formatHouseRankShort(val, 'en')}`,
    waitingForBid: (name) => `${name} is choosing the opening bid...`,
    waitingForTurn: (name) => `${name}'s turn...`,
    yourBidPlayPrompt: (val) =>
      `Opening play — must build, capture, or throw ${formatHouseRank(val, 'en')}`,
    yourTurnPrompt: 'Your turn — tap a card to see moves',
    selectCardHint: 'Tap a card in hand',
    tapAgainOrPickHint: 'Pick a move above (or tap card again if single move)',
    floorHiddenHint: '4 floor cards hidden until bid is placed',
    floorEmptyHint: 'Floor is empty — throw a card to start',
    housesSectionLabel: 'Houses (Ghar)',
    looseSectionLabel: 'Loose Cards',

    housePukka: 'Pukka',
    houseKacha: 'Open',
    houseOwnerYou: 'You',
    houseOwnerPartner: 'Partner',
    houseOwnerOpp: 'Opp',
    houseOwnerBoth: 'Both',
    houseInspectTitle: (val, cemented) =>
      `${formatHouseRank(val, 'en')} House · ${
        cemented
          ? 'Pukka (Cemented)'
          : val === 13
            ? 'Unbreakable (Max)'
            : 'Open (Breakable)'
      }`,
    houseInspectPts: (pts) => (pts > 0 ? `★ ${pts} card pts inside` : '0 card pts inside'),
    houseLockedHint: (val) =>
      `Reserved for your ${formatHouseRankShort(val, 'en')}-house (can only capture it)`,
    lastCaptureTitle: 'Last capture',

    moveCapture: (detail) => `Capture ${detail}`,
    moveCaptureHouse: (val, extra) =>
      extra
        ? `Capture ${formatHouseRankShort(val, 'en')}-House + ${extra}`
        : `Capture ${formatHouseRankShort(val, 'en')}-House`,
    moveBuildHouse: (val, cemented, cardsText) =>
      `${cemented ? 'Build Pukka' : 'Build'} ${formatHouseRankShort(val, 'en')}-House (${cardsText})`,
    moveCementHouse: (val, cardsText) =>
      cardsText
        ? `Cement ${formatHouseRankShort(val, 'en')}-House (+${cardsText})`
        : `Cement ${formatHouseRankShort(val, 'en')}-House`,
    moveBreakHouse: (fromVal, toVal, cemented) =>
      `Break ${formatHouseRankShort(fromVal, 'en')} → ${formatHouseRankShort(toVal, 'en')}${cemented ? ' (Pukka)' : ''}`,
    moveThrow: (cardLabel) => `Throw ${cardLabel} to floor`,
    moveSeepTag: (pts) => `✨ SEEP +${pts}!`,
    movePointsTag: (pts) => `★${pts}`,
    cancelSelection: 'Cancel',

    actionBid: (name, val) => `${name} bid ${formatHouseRank(val, 'en')}`,
    actionCapture: (name, cardLabel, count, pts) =>
      pts > 0
        ? `${name} captured ${count} cards with ${cardLabel} (★${pts} pts)`
        : `${name} captured ${count} cards with ${cardLabel}`,
    actionSeep: (name, pts) => `✨ ${name} scored a SEEP! (+${pts} pts)`,
    actionBuildHouse: (name, val) =>
      `${name} built a ${formatHouseRankShort(val, 'en')}-House`,
    actionCementHouse: (name, val) =>
      `${name} cemented the ${formatHouseRankShort(val, 'en')}-House`,
    actionBreakHouse: (name, val) =>
      `${name} raised a house to ${formatHouseRankShort(val, 'en')}`,
    actionThrow: (name, cardLabel) => `${name} threw ${cardLabel}`,
    seatCalloutBid: (val) => `Bid ${formatHouseRankShort(val, 'en')}`,
    seatCalloutSeep: (pts) => `SEEP +${pts}!`,
    seatCalloutHouse: (val) => `🏠 ${formatHouseRankShort(val, 'en')}`,
    seatCalloutCapture: (count) => `+${count} cards`,
    seatCalloutThrow: 'Throw',

    dealCompleteTitle: (n) => `Deal ${n} Complete`,
    baaziWonTitle: 'Baazi Won!',
    baaziLostTitle: 'Baazi Lost',
    underNineYouLost:
      'Under 9 card points! Instant Baazi loss (Seep bonuses cannot save under 9).',
    underNineOppLost:
      'Opponents captured under 9 card points — instant Baazi victory!',
    summaryCardPoints: 'Card Points (100 total)',
    summarySeepBonus: 'Seep Bonuses',
    summaryDealTotal: 'Deal Total',
    summaryDealMargin: 'Deal Margin',
    summaryBaaziStanding: 'Baazi Lead',
    summaryRemainingFloor: (count, teamLabel) =>
      `${count} leftover floor card${count === 1 ? '' : 's'} went to ${teamLabel}`,
    summaryScoringCards: 'Key Scoring Cards Captured',
    btnNextDeal: 'Next Deal',
    btnNextBaazi: 'Start Next Baazi',
    btnBackToMenu: 'Main Menu',

    setupTitle: 'New Seep Game',
    setupFormat: 'Game Format',
    setupTurnDirection: 'Turn Direction',
    turnDirectionCCW: '↺ Counter-clockwise',
    turnDirectionCW: '↻ Clockwise',
    setupBaaziTarget: 'Baazi Target Lead',
    setupBaazi100: '100 pts (Classic)',
    setupBaazi50: '50 pts (Quick)',
    setupMaxHouses: 'Houses on Floor',
    setupMaxHousesUnlimited: 'Unlimited (Classic)',
    setupMaxHousesTwo: 'Max 2 Houses',
    setupFirstSeep: 'Opening Play Seep',
    setupFirstSeep25: '+25 pts (Classic)',
    setupFirstSeep50: '+50 pts',
    setupAiLevels: 'AI Opponents & Partner',
    setupStartBtn: 'Deal Cards',

    settingsTitle: 'Options',
    settingsLanguage: 'Language',
    settingsAiSpeed: 'Bot Pace',
    speedRelaxed: 'Relaxed',
    speedNormal: 'Normal',
    speedFast: 'Fast',
    settingsTapToAdvance: 'Tap for Each Bot Move',
    settingsTapToAdvanceDesc:
      'Pause after every bot turn so you can see each capture and house move.',
    tapToContinueHint: 'Tap to continue',
    settingsFloorHints: 'Hand Point Hints',
    settingsFloorHintsDesc:
      'Show point numbers (♠︎, 10♦︎, A) in the corner of your hand cards.',
    settingsOn: 'On',
    settingsOff: 'Off',
    settingsInGameAi: 'Bot Difficulty',
    settingsAdvanced: 'Advanced',
    settingsBack: '← Back',

    statsTitle: 'Seep Statistics',
    statsEmpty: 'Finish your first Baazi to track wins, streaks, and Seeps.',
    statsBaazisPlayed: 'Baazis',
    statsWinRate: 'Win Rate',
    statsWins: 'Won',
    statsLosses: 'Lost',
    statsTotalSeeps: 'Total Seeps',
    statsBestStreak: 'Streak / Best',
    statsHistoryHeader: 'Recent Baazis',
    statsWonTag: 'WON',
    statsLostTag: 'LOST',
    statsClearBtn: 'Clear History',
    statsDealsLabel: (n) => `${n} deal${n === 1 ? '' : 's'}`,
    statsUnderNineTag: '<9 KO',

    savedPreviewDeal: (deal) => `Deal ${deal}`,
  },
  ru: {
    appTitle: 'Сип (Seep)',
    menuSubtitle: 'Индийская карточная игра с домами и зачисткой',
    menuContinueGame: 'Продолжить игру',
    menuStartNewGame: 'Новая игра',
    menuStats: 'Статистика',
    menuOptions: 'Настройки',
    menuRules: 'Правила',
    close: 'Закрыть',

    seatNames: {
      0: 'Вы',
      1: 'Викрам',
      2: 'Аша',
      3: 'Рохан',
    },
    partnerLabel: 'Напарник',
    opponentLabel: 'Соперник',
    teamALabel: 'Ваша команда',
    teamBLabel: 'Соперники',
    youLabel: 'Вы',
    oppShortLabel: 'Соп.',

    formatLabels: {
      teams2v2: '2 на 2 (пары)',
      duel1v1: '1 на 1 (дуэль)',
    },
    formatShortLabels: {
      teams2v2: '2×2',
      duel1v1: '1×1',
    },
    aiDifficultyLabels: {
      easy: 'Лёгкий',
      medium: 'Средний',
      hard: 'Сложный',
    },

    dealBadge: (n) => `Сдача ${n}`,
    halfBadge: (h) => `Круг ${h}/2`,
    baaziLeadYou: (diff, target) => `Впереди +${diff}/${target}`,
    baaziLeadOpp: (diff, target) => `Отстаём -${diff}/${target}`,
    baaziTied: (target) => `Ничья 0/${target}`,
    baazisWonShort: (a, b) => `Баази ${a}:${b}`,

    bidPromptTitle: 'Объявите заявку (дом)',
    bidPromptHint:
      'Выберите номинал дома (9–К) по вашим 4 картам, прежде чем откроется стол.',
    bidOptionLabel: (val) => `Заявка ${formatHouseRank(val, 'ru')}`,
    bidAnnouncedBadge: (val) => `Заявка: ${formatHouseRankShort(val, 'ru')}`,
    waitingForBid: (name) => `${name} делает заявку...`,
    waitingForTurn: (name) => `Ход: ${name}...`,
    yourBidPlayPrompt: (val) =>
      `Первый ход — постройте дом, заберите или сбросьте ${formatHouseRank(val, 'ru')}`,
    yourTurnPrompt: 'Ваш ход — выберите карту на руке',
    selectCardHint: 'Нажмите на карту в руке',
    tapAgainOrPickHint: 'Выберите действие выше (или нажмите карту повторно)',
    floorHiddenHint: '4 карты на столе откроются после заявки',
    floorEmptyHint: 'Стол пуст — сбросьте карту',
    housesSectionLabel: 'Дома (Гхар)',
    looseSectionLabel: 'Свободные карты',

    housePukka: 'Пакка',
    houseKacha: 'Открыт',
    houseOwnerYou: 'Вы',
    houseOwnerPartner: 'Партнёр',
    houseOwnerOpp: 'Соп.',
    houseOwnerBoth: 'Обе',
    houseInspectTitle: (val, cemented) =>
      `Дом ${formatHouseRank(val, 'ru')} · ${
        cemented
          ? 'Пакка (укреплён)'
          : val === 13
            ? 'Неломаемый (макс.)'
            : 'Обычный (можно сломать)'
      }`,
    houseInspectPts: (pts) => (pts > 0 ? `★ ${pts} очк. внутри` : '0 очковых карт внутри'),
    houseLockedHint: (val) =>
      `Зарезервирована под ваш дом ${formatHouseRankShort(val, 'ru')} (только взятие)`,
    lastCaptureTitle: 'Последняя взятка',

    moveCapture: (detail) => `Забрать ${detail}`,
    moveCaptureHouse: (val, extra) =>
      extra
        ? `Забрать дом ${formatHouseRankShort(val, 'ru')} + ${extra}`
        : `Забрать дом ${formatHouseRankShort(val, 'ru')}`,
    moveBuildHouse: (val, cemented, cardsText) =>
      `${cemented ? 'Укреп. дом' : 'Дом'} ${formatHouseRankShort(val, 'ru')} (${cardsText})`,
    moveCementHouse: (val, cardsText) =>
      cardsText
        ? `Укрепить дом ${formatHouseRankShort(val, 'ru')} (+${cardsText})`
        : `Укрепить дом ${formatHouseRankShort(val, 'ru')}`,
    moveBreakHouse: (fromVal, toVal, cemented) =>
      `Поднять дом ${formatHouseRankShort(fromVal, 'ru')} → ${formatHouseRankShort(toVal, 'ru')}${cemented ? ' (Пакка)' : ''}`,
    moveThrow: (cardLabel) => `Сбросить ${cardLabel} на стол`,
    moveSeepTag: (pts) => `✨ СИП +${pts}!`,
    movePointsTag: (pts) => `★${pts}`,
    cancelSelection: 'Отмена',

    actionBid: (name, val) => `${name}: заявка ${formatHouseRank(val, 'ru')}`,
    actionCapture: (name, cardLabel, count, pts) =>
      pts > 0
        ? `${name} забрал(а) ${count} карт картой ${cardLabel} (★${pts})`
        : `${name} забрал(а) ${count} карт картой ${cardLabel}`,
    actionSeep: (name, pts) => `✨ ${name} делает СИП! (+${pts} очк.)`,
    actionBuildHouse: (name, val) =>
      `${name} строит дом ${formatHouseRankShort(val, 'ru')}`,
    actionCementHouse: (name, val) =>
      `${name} укрепляет дом ${formatHouseRankShort(val, 'ru')}`,
    actionBreakHouse: (name, val) =>
      `${name} поднимает дом до ${formatHouseRankShort(val, 'ru')}`,
    actionThrow: (name, cardLabel) => `${name} сбрасывает ${cardLabel}`,
    seatCalloutBid: (val) => `Заявка ${formatHouseRankShort(val, 'ru')}`,
    seatCalloutSeep: (pts) => `СИП +${pts}!`,
    seatCalloutHouse: (val) => `🏠 ${formatHouseRankShort(val, 'ru')}`,
    seatCalloutCapture: (count) => `+${count} карт`,
    seatCalloutThrow: 'Сброс',

    dealCompleteTitle: (n) => `Сдача ${n} завершена`,
    baaziWonTitle: 'Баази выигран!',
    baaziLostTitle: 'Баази проигран',
    underNineYouLost:
      'Меньше 9 очковых карт! Мгновенное поражение в Баази (бонусы Сип не спасают).',
    underNineOppLost:
      'Соперники набрали меньше 9 очковых карт — мгновенная победа в Баази!',
    summaryCardPoints: 'Очки по картам (всего 100)',
    summarySeepBonus: 'Бонусы за Сип',
    summaryDealTotal: 'Итого за сдачу',
    summaryDealMargin: 'Разница сдачи',
    summaryBaaziStanding: 'Отрыв в Баази',
    summaryRemainingFloor: (count, teamLabel) =>
      `Оставшиеся на столе карты (${count}) отошли: ${teamLabel}`,
    summaryScoringCards: 'Взятые очковые карты',
    btnNextDeal: 'Следующая сдача',
    btnNextBaazi: 'Новый Баази',
    btnBackToMenu: 'В меню',

    setupTitle: 'Новая игра в Сип',
    setupFormat: 'Формат игры',
    setupTurnDirection: 'Направление ходов',
    turnDirectionCCW: '↺ Против часовой',
    turnDirectionCW: '↻ По часовой',
    setupBaaziTarget: 'Отрыв для победы в Баази',
    setupBaazi100: '100 очк. (Классика)',
    setupBaazi50: '50 очк. (Быстрый)',
    setupMaxHouses: 'Дома на столе',
    setupMaxHousesUnlimited: 'Без лимита (Классика)',
    setupMaxHousesTwo: 'Не более 2 домов',
    setupFirstSeep: 'Сип на первом ходе',
    setupFirstSeep25: '+25 очк. (Классика)',
    setupFirstSeep50: '+50 очк.',
    setupAiLevels: 'Уровень ботов',
    setupStartBtn: 'Раздать карты',

    settingsTitle: 'Настройки',
    settingsLanguage: 'Язык',
    settingsAiSpeed: 'Темп ходов',
    speedRelaxed: 'Спокойно',
    speedNormal: 'Обычно',
    speedFast: 'Быстро',
    settingsTapToAdvance: 'Ходы ботов по нажатию',
    settingsTapToAdvanceDesc:
      'Пауза после каждого хода бота, чтобы видеть взятия и постройку домов.',
    tapToContinueHint: 'Нажмите, чтобы продолжить',
    settingsFloorHints: 'Подсказки очков в руке',
    settingsFloorHintsDesc:
      'Показывать очки (♠︎, 10♦︎, Тузы) в углу ваших карт на руке.',
    settingsOn: 'Вкл.',
    settingsOff: 'Выкл.',
    settingsInGameAi: 'Сложность ботов',
    settingsAdvanced: 'Дополнительно',
    settingsBack: '← Назад',

    statsTitle: 'Статистика Сип',
    statsEmpty: 'Завершите первый Баази, чтобы увидеть статистику побед и Сипов.',
    statsBaazisPlayed: 'Баази',
    statsWinRate: 'Побед %',
    statsWins: 'Победы',
    statsLosses: 'Поражения',
    statsTotalSeeps: 'Всего Сипов',
    statsBestStreak: 'Серия / Лучш.',
    statsHistoryHeader: 'Последние Баази',
    statsWonTag: 'ПОБЕДА',
    statsLostTag: 'ПОРАЖЕНИЕ',
    statsClearBtn: 'Очистить историю',
    statsDealsLabel: (n) => `Сдач: ${n}`,
    statsUnderNineTag: '<9 КО',

    savedPreviewDeal: (deal) => `Сдача ${deal}`,
  },
};
