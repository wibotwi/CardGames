import {
  AnimationSpeed,
  CardBackStyle,
  CardFaceStyle,
  ClubsNaming,
  Language,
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

export const CLUBS_NAMING_STRINGS = {
  label: 'Название масти ♣\uFE0E',
  options: {
    trefy: 'Трефы ♣\uFE0E',
    kresti: 'Крести ♣\uFE0E',
  } as Record<ClubsNaming, string>,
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
    },
    cardFaceDescs: {
      classic: 'Европейские гравированные портреты и классические масти',
      russian: 'Русская «Атласная» колода на тёплой бумаге с золотой рамкой',
      minimal: 'Ар-деко гербы и 4 ярких цвета мастей (♥︎ ♦︎ ♣︎ ♠︎)',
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
    },
    cardFaceDescs: {
      classic: 'Engraved European court portraits & classic pips',
      russian: 'Traditional Russian Atlas deck on warm ivory with gold frame',
      minimal: 'Art-Deco crests & 4-color suits (♥︎ ♦︎ ♣︎ ♠︎)',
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
