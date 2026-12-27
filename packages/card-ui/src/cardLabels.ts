import { CardBackStyle, CardFaceStyle, Language } from '@card-games/core';

export interface CardStyleStrings {
  settingCardFace: string;
  settingCardBack: string;
  cardFaceLabels: Record<CardFaceStyle, string>;
  cardFaceDescs: Record<CardFaceStyle, string>;
  cardBackLabels: Record<CardBackStyle, string>;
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
