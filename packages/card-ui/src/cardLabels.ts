import {
  AnimationSpeed,
  CardBackStyle,
  CardFaceStyle,
  ClubsNaming,
  HandSortMode,
  Language,
  ValueSortTrumpPlacement,
} from '@card-games/core';

export interface CardStyleStrings {
  settingCardFace: string;
  settingCardBack: string;
  cardFaceLabels: Record<CardFaceStyle, string>;
  cardFaceDescs: Record<CardFaceStyle, string>;
  cardBackLabels: Record<CardBackStyle, string>;
}

export interface AnimationSpeedStrings {
  label: string;
  hint: string;
  options: Record<AnimationSpeed, string>;
}

export interface HandSortStrings {
  label: string;
  options: Record<HandSortMode, string>;
  trumpPlacementLabel: string;
  trumpPlacementOptions: Record<ValueSortTrumpPlacement, string>;
  trumpPlacementHint: Record<ValueSortTrumpPlacement, string>;
}

export const CLUBS_NAMING_STRINGS = {
  label: 'Название масти ♣\uFE0E',
  options: {
    trefy: 'Трефы ♣\uFE0E',
    kresti: 'Крести ♣\uFE0E',
  } as Record<ClubsNaming, string>,
};

export const VIBRATION_STRINGS: Record<
  Language,
  { label: string; on: string; off: string }
> = {
  ru: {
    label: 'Вибрация',
    on: 'Вкл.',
    off: 'Выкл.',
  },
  en: {
    label: 'Vibration',
    on: 'On',
    off: 'Off',
  },
};

export const SETTINGS_SUBMENU_STRINGS: Record<
  Language,
  {
    gameRules: string;
    gameRulesSub: string;
    advanced: string;
    advancedSub: string;
  }
> = {
  ru: {
    gameRules: 'Правила игры',
    gameRulesSub: 'Счёт, 120:0, 60:60, 4 Дамы, пересдача и вскрытие',
    advanced: 'Дополнительно',
    advancedSub: 'Кочерга/Шаха, Трефы/Крести, анимации',
  },
  en: {
    gameRules: 'Game Rules',
    gameRulesSub: 'Scoring, shutout, 60:60, 4 Queens, redeals & reveal',
    advanced: 'Advanced',
    advancedSub: 'Top trump, animations & display options',
  },
};

export const ANIMATION_SPEED_STRINGS: Record<Language, AnimationSpeedStrings> = {
  ru: {
    label: 'Скорость анимаций',
    hint: '«Мгновенно» отключает анимации карт.',
    options: {
      slow: 'Медленно',
      normal: 'Обычно',
      fast: 'Быстро',
      fastest: 'Мгновенно',
    },
  },
  en: {
    label: 'Animation Speed',
    hint: 'Fastest disables card animations.',
    options: {
      slow: 'Slow',
      normal: 'Normal',
      fast: 'Fast',
      fastest: 'Fastest',
    },
  },
};

export const HAND_SORT_STRINGS: Record<Language, HandSortStrings> = {
  ru: {
    label: 'Сортировка карт',
    options: {
      suit: 'По масти',
      value: 'По достоинству',
    },
    trumpPlacementLabel: 'Козырная масть',
    trumpPlacementOptions: {
      left: 'Отдельно слева',
      mixed: 'Вместе со всеми',
    },
    trumpPlacementHint: {
      left: 'Козырная масть собрана слева, остальные карты — по достоинству.',
      mixed: 'Карты козырной масти перемешаны с остальными по достоинству.',
    },
  },
  en: {
    label: 'Card Sorting',
    options: {
      suit: 'By Suit',
      value: 'By Value',
    },
    trumpPlacementLabel: 'Trump Suit Cards',
    trumpPlacementOptions: {
      left: 'Separate Left',
      mixed: 'Mixed In',
    },
    trumpPlacementHint: {
      left: 'Trump suit cards stay grouped on the left; other cards are sorted by value.',
      mixed: 'Trump suit cards are mixed in with other suits by value.',
    },
  },
};

export function formatStatsPillSummary(
  language: Language,
  wins: number,
  losses: number,
  winRatePct: number
): string {
  return language === 'ru'
    ? `${wins}В · ${losses}П (${winRatePct}%)`
    : `${wins}W · ${losses}L (${winRatePct}%)`;
}

export const CARD_STYLE_STRINGS: Record<Language, CardStyleStrings> = {
  ru: {
    settingCardFace: 'Стиль карт',
    settingCardBack: 'Рубашка карт',
    cardFaceLabels: {
      classic: 'Классика',
      russian: 'Атласная',
      minimal: 'Современная (4 цвета)',
      jumbo: 'Крупная',
    },
    cardFaceDescs: {
      classic: 'Европейские гравированные портреты и классические масти',
      russian: 'Русская «Атласная» колода на тёплой бумаге с золотой рамкой',
      minimal: 'Ар-деко гербы и 4 ярких цвета мастей (♥\uFE0E ♦\uFE0E ♣\uFE0E ♠\uFE0E)',
      jumbo: 'Крупные индексы сверху и полноразмерные портреты без нижнего угла',
    },
    cardBackLabels: {
      crimson: 'Бордо Дамаск',
      navy: 'Сапфир',
      emerald: 'Изумруд',
      obsidian: 'Ар-Деко Ночь',
      tartan: 'Шотландка',
      moroccan: 'Мозаика',
      argyle: 'Ромбы',
      gzhel: 'Гжель',
    },
  },
  en: {
    settingCardFace: 'Card Deck Style',
    settingCardBack: 'Card Back',
    cardFaceLabels: {
      classic: 'Classic',
      russian: 'Russian Atlas',
      minimal: 'Modern (4-Color)',
      jumbo: 'Jumbo',
    },
    cardFaceDescs: {
      classic: 'Engraved European court portraits & classic pips',
      russian: 'Traditional Russian Atlas deck on warm ivory with gold frame',
      minimal: 'Art-Deco crests & 4-color suits (♥\uFE0E ♦\uFE0E ♣\uFE0E ♠\uFE0E)',
      jumbo: 'Large top indices & full-bleed artwork with no bottom corner',
    },
    cardBackLabels: {
      crimson: 'Crimson Damask',
      navy: 'Sapphire',
      emerald: 'Emerald',
      obsidian: 'Art-Deco Night',
      tartan: 'Tartan Plaid',
      moroccan: 'Moroccan Tile',
      argyle: 'Argyle',
      gzhel: 'Gzhel Porcelain',
    },
  },
};
