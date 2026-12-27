import {
  AiDifficulty,
  Card,
  STANDARD_RANK_POWER,
  Suit,
} from '@card-games/core';
import {
  BotSeat,
  DurakPlayerCount,
  DurakSettings,
  DurakState,
  Seat,
  TablePair,
} from './types';

export const DEFAULT_DURAK_SETTINGS: DurakSettings = {
  mode: 'podkidnoy',
  deckSize: 36,
  playerCount: 2,
  firstBoutLimitFive: true,
  throwInScope: 'neighbors',
  aiDifficulty: 'medium',
  aiSeatDifficulties: {
    1: 'medium',
    2: 'medium',
    3: 'medium',
  },
  aiSpeed: 'normal',
  cardFaceStyle: 'classic',
  cardBackStyle: 'crimson',
  language: 'ru',
};

export function getSeatsForCount(count: DurakPlayerCount): Seat[] {
  if (count === 2) return [0, 2]; // Human bottom (0), Opponent across (2)
  if (count === 3) return [0, 1, 3]; // Human bottom (0), West (1), East (3)
  return [0, 1, 2, 3];
}

export function getAiDifficultyForSeat(
  settings: DurakSettings,
  seat: Seat
): AiDifficulty {
  if (seat === 0) return settings.aiDifficulty;
  return settings.aiSeatDifficulties[seat as BotSeat] ?? settings.aiDifficulty;
}

export function isTrumpCard(card: Card, trumpSuit: Suit): boolean {
  return card.suit === trumpSuit;
}

export function getCardRankPower(card: Card): number {
  return STANDARD_RANK_POWER[card.rank];
}

/**
 * Returns true if `defense` legally beats `attack` under Durak rules.
 */
export function canBeatCard(
  attack: Card,
  defense: Card,
  trumpSuit: Suit
): boolean {
  if (defense.suit === attack.suit) {
    return getCardRankPower(defense) > getCardRankPower(attack);
  }
  return defense.suit === trumpSuit && attack.suit !== trumpSuit;
}

/**
 * Sorts a Durak hand: plain suits grouped neatly ascending, then trumps on the right ascending.
 */
export function sortDurakHand(hand: readonly Card[], trumpSuit: Suit): Card[] {
  const suitOrder: Record<Suit, number> = {
    spades: 1,
    hearts: 2,
    clubs: 3,
    diamonds: 4,
  };
  return [...hand].sort((a, b) => {
    const aTrump = a.suit === trumpSuit;
    const bTrump = b.suit === trumpSuit;
    if (aTrump !== bTrump) return aTrump ? 1 : -1;
    if (a.suit !== b.suit) return suitOrder[a.suit] - suitOrder[b.suit];
    return getCardRankPower(a) - getCardRankPower(b);
  });
}

export function getActiveSeats(state: Pick<DurakState, 'seats' | 'hands'>): Seat[] {
  return state.seats.filter((seat) => state.hands[seat].length > 0);
}

export function getNextSeatInList(list: readonly Seat[], current: Seat): Seat {
  const idx = list.indexOf(current);
  if (idx === -1) return list[0];
  return list[(idx + 1) % list.length];
}

export function getNextActiveSeatAfter(
  seats: readonly Seat[],
  hands: Record<Seat, Card[]>,
  fromSeat: Seat
): Seat | null {
  const startIdx = seats.indexOf(fromSeat);
  if (startIdx === -1) return null;
  for (let offset = 1; offset <= seats.length; offset++) {
    const candidate = seats[(startIdx + offset) % seats.length];
    if (hands[candidate].length > 0) {
      return candidate;
    }
  }
  return null;
}

/**
 * Finds the seat holding the lowest trump card (classic Durak opening lead rule).
 * If nobody holds a trump, defaults to Seat 0.
 */
export function findLowestTrumpHolder(
  seats: readonly Seat[],
  hands: Record<Seat, Card[]>,
  trumpSuit: Suit
): Seat {
  let bestSeat: Seat = seats[0];
  let bestPower = Infinity;
  for (const seat of seats) {
    for (const card of hands[seat]) {
      if (card.suit === trumpSuit) {
        const power = getCardRankPower(card);
        if (power < bestPower) {
          bestPower = power;
          bestSeat = seat;
        }
      }
    }
  }
  return bestSeat;
}

export function getRanksOnTable(table: readonly TablePair[]): Set<Card['rank']> {
  const ranks = new Set<Card['rank']>();
  for (const pair of table) {
    ranks.add(pair.attack.rank);
    if (pair.defense) {
      ranks.add(pair.defense.rank);
    }
  }
  return ranks;
}

/**
 * Returns the ordered list of seats eligible to throw in cards during the current bout,
 * starting with the primary attacker and continuing clockwise.
 */
export function getEligibleThrowInSeats(state: DurakState): Seat[] {
  const active = getActiveSeats(state);
  const nonDefenders = active.filter((s) => s !== state.defenderSeat);
  if (nonDefenders.length === 0) return [];

  // Re-order starting from attackerSeat clockwise
  const ordered: Seat[] = [];
  const startIdx = state.seats.indexOf(state.attackerSeat);
  for (let offset = 0; offset < state.seats.length; offset++) {
    const seat = state.seats[(startIdx + offset) % state.seats.length];
    if (seat === state.defenderSeat) continue;
    if (state.hands[seat].length === 0) continue;
    ordered.push(seat);
  }

  if (state.settings.throwInScope === 'all' || active.length <= 3) {
    return ordered;
  }

  // Neighbors only in 4-player games: left & right active neighbors of defenderSeat
  const defIdx = active.indexOf(state.defenderSeat);
  if (defIdx === -1) return ordered;
  const leftNeighbor = active[(defIdx - 1 + active.length) % active.length];
  const rightNeighbor = active[(defIdx + 1) % active.length];
  const allowed = new Set<Seat>([leftNeighbor, rightNeighbor, state.attackerSeat]);
  return ordered.filter((s) => allowed.has(s));
}

export function getMaxCardsForBout(
  hadFirstDiscard: boolean,
  firstBoutLimitFive: boolean
): number {
  return !hadFirstDiscard && firstBoutLimitFive ? 5 : 6;
}

/**
 * Returns cards from `seat`'s hand that can legally be played as an opening attack or throw-in.
 */
export function getLegalAttackCards(state: DurakState, seat: Seat): Card[] {
  const hand = state.hands[seat];
  if (hand.length === 0) return [];
  if (state.table.length === 0) {
    return seat === state.attackerSeat ? [...hand] : [];
  }
  if (state.table.length >= state.boutCardLimit) {
    return [];
  }
  const tableRanks = getRanksOnTable(state.table);
  return hand.filter((c) => tableRanks.has(c.rank));
}

/**
 * Returns cards from `defenderSeat`'s hand that can legally beat `table[targetIndex].attack`.
 */
export function getLegalDefenseCardsForPair(
  state: DurakState,
  targetIndex: number
): Card[] {
  const pair = state.table[targetIndex];
  if (!pair || pair.defense !== null) return [];
  const hand = state.hands[state.defenderSeat];
  return hand.filter((c) => canBeatCard(pair.attack, c, state.trumpSuit));
}

/**
 * Returns cards from `defenderSeat`'s hand that can legally TRANSFER the attack
 * in Perevodnoy (Переводной) mode.
 */
export function getLegalTransferCards(state: DurakState): Card[] {
  if (state.settings.mode !== 'perevodnoy') return [];
  if (state.phase !== 'defend') return [];
  if (state.table.length === 0) return [];
  // Cannot transfer once any card on the table has already been beaten
  if (state.table.some((p) => p.defense !== null)) return [];

  const nextDef = getNextActiveSeatAfter(
    state.seats,
    state.hands,
    state.defenderSeat
  );
  if (nextDef === null || nextDef === state.defenderSeat) return [];

  const maxAllowed = getMaxCardsForBout(
    state.hadFirstDiscard,
    state.settings.firstBoutLimitFive
  );
  const nextCount = state.table.length + 1;
  if (nextCount > maxAllowed) return [];
  if (state.hands[nextDef].length < nextCount) return [];

  const attackRank = state.table[0].attack.rank;
  return state.hands[state.defenderSeat].filter((c) => c.rank === attackRank);
}

/**
 * Returns all undefended pair indices on the table.
 */
export function getUndefendedIndices(table: readonly TablePair[]): number[] {
  const out: number[] = [];
  table.forEach((p, idx) => {
    if (p.defense === null) out.push(idx);
  });
  return out;
}

/**
 * Returns all cards in the defender's hand that can either beat ANY undefended attack card
 * OR legally transfer the attack.
 */
export function getAllPlayableDefenseCards(state: DurakState): Card[] {
  if (state.phase !== 'defend') return [];
  const ids = new Set<string>();
  const result: Card[] = [];

  for (const idx of getUndefendedIndices(state.table)) {
    for (const c of getLegalDefenseCardsForPair(state, idx)) {
      if (!ids.has(c.id)) {
        ids.add(c.id);
        result.push(c);
      }
    }
  }
  for (const c of getLegalTransferCards(state)) {
    if (!ids.has(c.id)) {
      ids.add(c.id);
      result.push(c);
    }
  }
  return result;
}
