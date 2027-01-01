import {
  AiDifficulty,
  Card,
  HandSortMode,
  STANDARD_RANK_POWER,
  Suit,
  ValueSortTrumpPlacement,
} from '@card-games/core';
import {
  BotSeat,
  DurakDeckSize,
  DurakGameFormat,
  DurakPlayerCount,
  DurakSettings,
  DurakState,
  DurakTeam,
  Seat,
  TablePair,
} from './types';

export const DEFAULT_DURAK_SETTINGS: DurakSettings = {
  gameFormat: 'freeForAll',
  mode: 'podkidnoy',
  deckSize: 36,
  playerCount: 2,
  firstBoutLimitFive: true,
  throwInScope: 'neighbors',
  partnerTalk: 'relaxed',
  partnerStrategy: 'balanced',
  aiDifficulty: 'medium',
  aiSeatDifficulties: {
    1: 'medium',
    2: 'medium',
    3: 'medium',
    4: 'medium',
  },
  aiSpeed: 'normal',
  animationSpeed: 'normal',
  handSortMode: 'suit',
  valueSortTrumps: 'left',
  cardFaceStyle: 'classic',
  cardBackStyle: 'crimson',
  language: 'ru',
  clubsNaming: 'trefy',
  vibrationEnabled: true,
};

/**
 * Clockwise seat order around the table:
 * - 2P: [0 (Bottom), 2 (Top)]
 * - 3P: [0 (Bottom), 1 (Left), 3 (Right)]
 * - 4P / 2v2: [0 (Bottom, Team A), 1 (Left, Team B), 2 (Top, Team A), 3 (Right, Team B)]
 * - 5P: [0 (Bottom), 1 (Left), 2 (Top-Left), 4 (Top-Right), 3 (Right)]
 */
export function getSeatsForConfig(
  format: DurakGameFormat,
  count: DurakPlayerCount
): Seat[] {
  if (format === 'teams2v2') return [0, 1, 2, 3];
  if (count === 2) return [0, 2];
  if (count === 3) return [0, 1, 3];
  if (count === 4) return [0, 1, 2, 3];
  return [0, 1, 2, 4, 3];
}

export function getEffectiveDeckSize(
  deckSize: DurakDeckSize,
  playerCount: DurakPlayerCount
): DurakDeckSize {
  // 5 players × 6 cards = 30 cards, so 24-card deck is impossible for 5 players
  if (playerCount === 5 && deckSize === 24) {
    return 36;
  }
  return deckSize;
}

export function getTeamForSeat(seat: Seat): DurakTeam {
  return seat === 0 || seat === 2 ? 'A' : 'B';
}

export function areTeammates(
  format: DurakGameFormat,
  a: Seat,
  b: Seat
): boolean {
  if (format !== 'teams2v2') return a === b;
  return getTeamForSeat(a) === getTeamForSeat(b);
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
 * Sorts a Durak hand according to user preference:
 * - `suit`: trumps on the left ascending, then plain suits grouped neatly ascending.
 * - `value` + `left`: trumps on the left ascending, then non-trumps sorted ascending by rank.
 * - `value` + `mixed`: all cards sorted ascending by rank with trumps mixed in (trump first on rank tie).
 */
export function sortDurakHand(
  hand: readonly Card[],
  trumpSuit: Suit,
  sortMode: HandSortMode = 'suit',
  valueSortTrumps: ValueSortTrumpPlacement = 'left'
): Card[] {
  const suitOrder: Record<Suit, number> = {
    spades: 1,
    hearts: 2,
    clubs: 3,
    diamonds: 4,
  };
  return [...hand].sort((a, b) => {
    const aTrump = a.suit === trumpSuit;
    const bTrump = b.suit === trumpSuit;

    if (sortMode === 'value') {
      if (valueSortTrumps === 'left' && aTrump !== bTrump) {
        return aTrump ? -1 : 1;
      }
      const rankDiff = getCardRankPower(a) - getCardRankPower(b);
      if (rankDiff !== 0) return rankDiff;
      if (aTrump !== bTrump) return aTrump ? -1 : 1;
      return suitOrder[a.suit] - suitOrder[b.suit];
    }

    if (aTrump !== bTrump) return aTrump ? -1 : 1;
    if (a.suit !== b.suit) return suitOrder[a.suit] - suitOrder[b.suit];
    return getCardRankPower(a) - getCardRankPower(b);
  });
}

export function getActiveSeats(state: Pick<DurakState, 'seats' | 'hands'>): Seat[] {
  return state.seats.filter((seat) => state.hands[seat].length > 0);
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
 * Finds the next valid defender clockwise after `attackerSeat`.
 * In 2v2 mode, a player NEVER attacks their own teammate — always picks the next active opponent.
 */
export function getNextValidDefenderAfter(
  format: DurakGameFormat,
  seats: readonly Seat[],
  hands: Record<Seat, Card[]>,
  attackerSeat: Seat
): Seat | null {
  const startIdx = seats.indexOf(attackerSeat);
  if (startIdx === -1) return null;
  for (let offset = 1; offset < seats.length; offset++) {
    const candidate = seats[(startIdx + offset) % seats.length];
    if (hands[candidate].length === 0) continue;
    if (areTeammates(format, attackerSeat, candidate)) continue;
    return candidate;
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
 * - In 2v2: ONLY active opponents of `defenderSeat` may throw in (never defender's partner!).
 * - In FFA: respects `throwInScope` (`neighbors` vs `all`).
 *   When `neighbors` is active and players have finished (deck empty & 0 cards),
 *   the defender's left & right neighbors are dynamically reconsidered among the remaining players.
 */
export function getEligibleThrowInSeats(state: DurakState): Seat[] {
  const startIdx = state.seats.indexOf(state.attackerSeat);

  const ordered: Seat[] = [];
  for (let offset = 0; offset < state.seats.length; offset++) {
    const seat = state.seats[(startIdx + offset) % state.seats.length];
    if (seat === state.defenderSeat) continue;
    if (state.hands[seat].length === 0) continue;
    if (areTeammates(state.gameFormat, seat, state.defenderSeat)) continue;
    ordered.push(seat);
  }

  if (state.gameFormat === 'teams2v2') {
    return ordered;
  }

  if (state.settings.throwInScope === 'all') {
    return ordered;
  }

  // While the deck still has cards, nobody has finished yet — empty hands draw back up to 6.
  // Once the deck is empty, finished seats leave the ring so adjacent remaining players become neighbors.
  const tableRing =
    state.deck.length > 0
      ? state.seats
      : state.seats.filter(
          (s) =>
            s === state.defenderSeat ||
            (state.hands[s].length > 0 && !state.finishedOrder.includes(s))
        );

  if (tableRing.length <= 3) {
    return ordered;
  }

  const defIdx = tableRing.indexOf(state.defenderSeat);
  if (defIdx === -1) return ordered;
  const leftNeighbor = tableRing[(defIdx - 1 + tableRing.length) % tableRing.length];
  const rightNeighbor = tableRing[(defIdx + 1) % tableRing.length];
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
 * Returns cards from `seat`'s hand matching the bout's opening rank («заходная», `table[0].attack.rank`)
 * that an eligible non-active attacker can throw in at any time without waiting for their turn.
 */
export function getOutOfTurnOpeningThrowInCards(
  state: DurakState,
  seat: Seat
): Card[] {
  if (
    state.phase !== 'attack' &&
    state.phase !== 'defend' &&
    state.phase !== 'throwInAfterTake'
  ) {
    return [];
  }
  if (state.table.length === 0) return [];
  if (state.table.length >= state.boutCardLimit) return [];
  if (seat === state.defenderSeat) return [];

  const isOnTurnAttack =
    (state.phase === 'attack' || state.phase === 'throwInAfterTake') &&
    state.activeActorSeat === seat;
  if (isOnTurnAttack) return [];

  if (!state.defenderTaking) {
    const undefendedCount = getUndefendedIndices(state.table).length;
    if (undefendedCount >= state.hands[state.defenderSeat].length) {
      return [];
    }
  }

  if (!getEligibleThrowInSeats(state).includes(seat)) {
    return [];
  }

  const openingRank = state.table[0].attack.rank;
  return state.hands[seat].filter((c) => c.rank === openingRank);
}

/**
 * Returns cards from `seat`'s hand that the active floor owner (`throwInOwnerSeat`)
 * can immediately pile onto the attack during `phase === 'defend'` without waiting
 * for the defender's animation or turn prompt.
 */
export function getActiveAttackerDefendFollowUpCards(
  state: DurakState,
  seat: Seat
): Card[] {
  if (state.phase !== 'defend') return [];
  if (state.table.length === 0) return [];
  if (state.table.length >= state.boutCardLimit) return [];
  if (seat === state.defenderSeat) return [];
  if ((state.throwInOwnerSeat ?? state.attackerSeat) !== seat) return [];
  if (state.hands[seat].length === 0) return [];

  const undefendedCount = getUndefendedIndices(state.table).length;
  if (undefendedCount >= state.hands[state.defenderSeat].length) {
    return [];
  }
  if (!getEligibleThrowInSeats(state).includes(seat)) {
    return [];
  }

  const tableRanks = getRanksOnTable(state.table);
  return state.hands[seat].filter((c) => tableRanks.has(c.rank));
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
 * in Perevodnoy (Переводной) mode — works in BOTH FFA (2–5P) and 2v2 Teams!
 * Transfers are disallowed on the very first bout of the game (`boutNumber <= 1`).
 * In 2v2 Teams, the attack always transfers to the next active OPPONENT clockwise
 * (never onto your own partner).
 */
export function getLegalTransferCards(state: DurakState): Card[] {
  if (state.settings.mode !== 'perevodnoy') return [];
  if (state.boutNumber <= 1) return [];
  if (state.phase !== 'defend') return [];
  if (state.table.length === 0) return [];
  if (state.table.some((p) => p.defense !== null)) return [];

  const nextDef = getNextValidDefenderAfter(
    state.gameFormat,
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

export function getUndefendedIndices(table: readonly TablePair[]): number[] {
  const out: number[] = [];
  table.forEach((p, idx) => {
    if (p.defense === null) out.push(idx);
  });
  return out;
}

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

/**
 * Picks which undefended attack card on the table `card` should cover.
 * - If the player explicitly selected an undefended target (`explicitTargetIndex`)
 *   and `card` can beat it, always respect that explicit choice.
 * - Otherwise, prefer a same-suit undefended attack card before falling back
 *   to a cross-suit trump cover.
 */
export function chooseDefenseTargetIndex(
  state: DurakState,
  card: Card,
  explicitTargetIndex: number | null = null
): number | null {
  if (state.phase !== 'defend') return null;
  const undefended = getUndefendedIndices(state.table);
  if (undefended.length === 0) return null;

  if (
    explicitTargetIndex !== null &&
    undefended.includes(explicitTargetIndex) &&
    canBeatCard(state.table[explicitTargetIndex].attack, card, state.trumpSuit)
  ) {
    return explicitTargetIndex;
  }

  const sameSuitIdx = undefended.find(
    (idx) =>
      state.table[idx].attack.suit === card.suit &&
      canBeatCard(state.table[idx].attack, card, state.trumpSuit)
  );
  if (sameSuitIdx !== undefined) {
    return sameSuitIdx;
  }

  const fallbackIdx = undefended.find((idx) =>
    canBeatCard(state.table[idx].attack, card, state.trumpSuit)
  );
  return fallbackIdx ?? null;
}

/**
 * Returns true if the defender can legally undo their last defense card placement.
 * Reversion is ONLY permitted while still in the same uninterrupted `defend` phase
 * (before all cards are covered and before any attacker responds or adds a card).
 * As an extra safeguard, a defense card can never be reverted if any attack card
 * added after it depends on that defense card's rank.
 */
export function canRevertDefense(state: DurakState): boolean {
  if (state.phase !== 'defend') return false;
  const stack = state.defenseUndoStack;
  if (!stack || stack.length === 0) return false;

  const lastIdx = stack[stack.length - 1];
  const pair = state.table[lastIdx];
  if (!pair || !pair.defense) return false;
  if (pair.defendedBy !== state.defenderSeat) return false;

  const defRank = pair.defense.rank;
  const hasLaterSameRankAttack = state.table
    .slice(lastIdx + 1)
    .some((p) => p.attack.rank === defRank);
  if (hasLaterSameRankAttack) {
    const rankPresentElsewhere = state.table.some(
      (p, idx) =>
        idx <= lastIdx &&
        (p.attack.rank === defRank ||
          (idx !== lastIdx && p.defense?.rank === defRank))
    );
    if (!rankPresentElsewhere) return false;
  }

  return true;
}
