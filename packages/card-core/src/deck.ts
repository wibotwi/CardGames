import { Card, ClubsNaming, DeckSize, Language, Rank, Suit } from './types';

export const SUITS: Suit[] = ['clubs', 'spades', 'hearts', 'diamonds'];

/** Text-presentation suit glyphs (\uFE0E) so Android respects custom suit ink colors */
export const SUIT_GLYPH: Record<Suit, string> = {
  clubs: '♣\uFE0E',
  spades: '♠\uFE0E',
  hearts: '♥\uFE0E',
  diamonds: '♦\uFE0E',
};

export const ALL_RANKS_52: Rank[] = [
  '2',
  '3',
  '4',
  '5',
  '6',
  '7',
  '8',
  '9',
  '10',
  'J',
  'Q',
  'K',
  'A',
];

export const RANKS_36: Rank[] = ['6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
export const RANKS_32: Rank[] = ['7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
export const RANKS_24: Rank[] = ['9', '10', 'J', 'Q', 'K', 'A'];

export const STANDARD_RANK_POWER: Record<Rank, number> = {
  '2': 2,
  '3': 3,
  '4': 4,
  '5': 5,
  '6': 6,
  '7': 7,
  '8': 8,
  '9': 9,
  '10': 10,
  J: 11,
  Q: 12,
  K: 13,
  A: 14,
};

export const RANK_SHORT: Record<Language, Record<Rank, string>> = {
  ru: {
    '2': '2',
    '3': '3',
    '4': '4',
    '5': '5',
    '6': '6',
    '7': '7',
    '8': '8',
    '9': '9',
    '10': '10',
    J: 'В',
    Q: 'Д',
    K: 'К',
    A: 'Т',
  },
  en: {
    '2': '2',
    '3': '3',
    '4': '4',
    '5': '5',
    '6': '6',
    '7': '7',
    '8': '8',
    '9': '9',
    '10': '10',
    J: 'J',
    Q: 'Q',
    K: 'K',
    A: 'A',
  },
};

export const SUIT_NAMES: Record<Language, Record<Suit, string>> = {
  ru: {
    clubs: 'Трефы ♣\uFE0E',
    spades: 'Пики ♠\uFE0E',
    hearts: 'Черви ♥\uFE0E',
    diamonds: 'Бубны ♦\uFE0E',
  },
  en: {
    clubs: 'Clubs ♣\uFE0E',
    spades: 'Spades ♠\uFE0E',
    hearts: 'Hearts ♥\uFE0E',
    diamonds: 'Diamonds ♦\uFE0E',
  },
};

export function getSuitName(
  suit: Suit,
  lang: Language,
  clubsNaming: ClubsNaming = 'trefy'
): string {
  if (lang === 'ru' && suit === 'clubs' && clubsNaming === 'kresti') {
    return 'Крести ♣\uFE0E';
  }
  return SUIT_NAMES[lang][suit];
}

export function getSuitNames(
  lang: Language,
  clubsNaming: ClubsNaming = 'trefy'
): Record<Suit, string> {
  return {
    clubs: getSuitName('clubs', lang, clubsNaming),
    spades: getSuitName('spades', lang, clubsNaming),
    hearts: getSuitName('hearts', lang, clubsNaming),
    diamonds: getSuitName('diamonds', lang, clubsNaming),
  };
}

export function isRedSuit(suit: Suit): boolean {
  return suit === 'hearts' || suit === 'diamonds';
}

export function createCard<R extends Rank = Rank>(suit: Suit, rank: R): Card<R> {
  return { id: `${rank}_${suit}`, suit, rank };
}

export function createDeckFromRanks<R extends Rank>(ranks: readonly R[]): Card<R>[] {
  const deck: Card<R>[] = [];
  for (const suit of SUITS) {
    for (const rank of ranks) {
      deck.push(createCard(suit, rank));
    }
  }
  return deck;
}

export function createStandardDeck(size: DeckSize = 36): Card[] {
  switch (size) {
    case 24:
      return createDeckFromRanks(RANKS_24);
    case 32:
      return createDeckFromRanks(RANKS_32);
    case 52:
      return createDeckFromRanks(ALL_RANKS_52);
    case 36:
    default:
      return createDeckFromRanks(RANKS_36);
  }
}

export function shuffleDeck<T>(
  items: readonly T[],
  rng: () => number = Math.random
): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function formatPartnerName(name: string, lang: Language): string {
  return lang === 'ru' ? `${name} (напарник)` : `${name} (partner)`;
}
