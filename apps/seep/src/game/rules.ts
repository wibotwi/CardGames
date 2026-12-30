import { Card, HandSortMode, Rank, Suit } from '@card-games/core';
import {
  FloorHouse,
  HouseValue,
  LooseFloorCard,
  Seat,
  SeepGameFormat,
  SeepMove,
  SeepSettings,
  SeepState,
  SeepTeam,
  TurnDirection,
} from './types';

export const DEFAULT_SEEP_SETTINGS: SeepSettings = {
  gameFormat: 'teams2v2',
  turnDirection: 'counterClockwise',
  tapToAdvanceAi: true,
  baaziTarget: 100,
  maxHouses: 'unlimited',
  firstPlaySeepPoints: 25,
  showFloorHints: false,
  aiDifficulty: 'medium',
  aiSeatDifficulties: {
    1: 'medium',
    2: 'medium',
    3: 'medium',
  },
  aiSpeed: 'normal',
  animationSpeed: 'normal',
  handSortMode: 'value',
  cardFaceStyle: 'classic',
  cardBackStyle: 'crimson',
  language: 'en',
  clubsNaming: 'trefy',
  vibrationEnabled: true,
};

export const HOUSE_VALUES: HouseValue[] = [9, 10, 11, 12, 13];

export const CAPTURE_VALUE: Record<Rank, number> = {
  A: 1,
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
};

export function getCaptureValue(rank: Rank): number {
  return CAPTURE_VALUE[rank];
}

export function isHouseValue(value: number): value is HouseValue {
  return value >= 9 && value <= 13;
}

/**
 * Classic Northern Indian 100-point Seep scoring:
 * - All 13 Spades: capture value (A♠︎=1 .. K♠︎=13) -> 91 pts
 * - Other 3 Aces (A♣︎, A♥︎, A♦︎): 1 pt each -> 3 pts
 * - Ten of Diamonds (10♦︎): 6 pts
 * Total across 52-card deck = 100 points.
 */
export function getCardPointValue(card: Card): number {
  if (card.suit === 'spades') {
    return getCaptureValue(card.rank);
  }
  if (card.rank === 'A') {
    return 1;
  }
  if (card.suit === 'diamonds' && card.rank === '10') {
    return 6;
  }
  return 0;
}

export function sumCardPoints(cards: readonly Card[]): number {
  let total = 0;
  for (const c of cards) {
    total += getCardPointValue(c);
  }
  return total;
}

/**
 * Seats in configured turn order:
 * - 2v2 counterClockwise (classic Indian Seep): 0 (South) -> 3 (East) -> 2 (North) -> 1 (West)
 * - 2v2 clockwise: 0 (South) -> 1 (West) -> 2 (North) -> 3 (East)
 * - 1v1: 0 (South) -> 2 (North)
 */
export function getSeatsForFormat(
  format: SeepGameFormat,
  direction: TurnDirection = 'counterClockwise'
): Seat[] {
  if (format === 'duel1v1') return [0, 2];
  return direction === 'clockwise' ? [0, 1, 2, 3] : [0, 3, 2, 1];
}

export function getNextSeat(
  seat: Seat,
  format: SeepGameFormat,
  direction: TurnDirection = 'counterClockwise'
): Seat {
  const order = getSeatsForFormat(format, direction);
  const idx = order.indexOf(seat);
  return order[(idx + 1) % order.length];
}

export function getTeamForSeat(seat: Seat, format: SeepGameFormat): SeepTeam {
  if (format === 'duel1v1') {
    return seat === 0 ? 'A' : 'B';
  }
  return seat === 0 || seat === 2 ? 'A' : 'B';
}

export function getPartnerSeat(seat: Seat, format: SeepGameFormat): Seat | null {
  if (format === 'duel1v1') return null;
  return ((seat + 2) % 4) as Seat;
}

export function areTeammates(
  a: Seat,
  b: Seat,
  format: SeepGameFormat
): boolean {
  return getTeamForSeat(a, format) === getTeamForSeat(b, format);
}

export function getHouseRankForValue(value: HouseValue): Rank {
  switch (value) {
    case 9:
      return '9';
    case 10:
      return '10';
    case 11:
      return 'J';
    case 12:
      return 'Q';
    case 13:
      return 'K';
  }
}

export function getLegalBids(hand: readonly Card[]): HouseValue[] {
  const found = new Set<HouseValue>();
  for (const card of hand) {
    const val = getCaptureValue(card.rank);
    if (isHouseValue(val)) {
      found.add(val);
    }
  }
  return HOUSE_VALUES.filter((v) => found.has(v));
}

const SUIT_SORT_ORDER: Record<Suit, number> = {
  spades: 0,
  diamonds: 1,
  hearts: 2,
  clubs: 3,
};

export function sortSeepHand(
  cards: readonly Card[],
  mode: HandSortMode = 'value'
): Card[] {
  return [...cards].sort((a, b) => {
    if (mode === 'suit') {
      const suitDiff = SUIT_SORT_ORDER[a.suit] - SUIT_SORT_ORDER[b.suit];
      if (suitDiff !== 0) return suitDiff;
      return getCaptureValue(a.rank) - getCaptureValue(b.rank);
    }
    const valDiff = getCaptureValue(a.rank) - getCaptureValue(b.rank);
    if (valDiff !== 0) return valDiff;
    return SUIT_SORT_ORDER[a.suit] - SUIT_SORT_ORDER[b.suit];
  });
}

/**
 * Returns the values of all houses currently on the floor owned by `seat`.
 */
export function getOwnedHouseValues(
  houses: readonly FloorHouse[],
  seat: Seat
): Set<HouseValue> {
  const owned = new Set<HouseValue>();
  for (const h of houses) {
    if (h.owners.includes(seat)) {
      owned.add(h.value);
    }
  }
  return owned;
}

/**
 * Checks whether `seat` has at least one card of `value` left in `hand`
 * after removing `excludedCardId`.
 */
function hasCardOfValueExcept(
  hand: readonly Card[],
  value: number,
  excludedCardId: string
): boolean {
  for (const c of hand) {
    if (c.id !== excludedCardId && getCaptureValue(c.rank) === value) {
      return true;
    }
  }
  return false;
}

/**
 * Checks whether playing `card` violates ownership retention of any house owned by `seat`,
 * given an optional `capturedHouseValue` (which is being picked up by this move)
 * and an optional `newlyOwnedValue` (a house value `seat` will own after this move).
 */
function satisfiesOwnershipConstraint(
  hand: readonly Card[],
  houses: readonly FloorHouse[],
  seat: Seat,
  playedCard: Card,
  capturedHouseValue: HouseValue | null,
  newlyOwnedValue: HouseValue | null
): boolean {
  const owned = getOwnedHouseValues(houses, seat);
  for (const hv of owned) {
    if (hv === capturedHouseValue) continue;
    if (!hasCardOfValueExcept(hand, hv, playedCard.id)) {
      return false;
    }
  }
  if (newlyOwnedValue !== null) {
    if (!hasCardOfValueExcept(hand, newlyOwnedValue, playedCard.id)) {
      return false;
    }
  }
  return true;
}

/**
 * Returns whether a specific card in hand is locked to capturing an owned house
 * (i.e., it is the player's only remaining card matching a house they own).
 */
export function getLockedHouseValueForCard(
  state: SeepState,
  seat: Seat,
  card: Card
): HouseValue | null {
  const val = getCaptureValue(card.rank);
  if (!isHouseValue(val)) return null;
  const ownsIt = state.floorHouses.some(
    (h) => h.value === val && h.owners.includes(seat)
  );
  if (!ownsIt) return null;
  const hasAnother = hasCardOfValueExcept(state.hands[seat], val, card.id);
  return hasAnother ? null : val;
}

export interface SubsetPartition {
  cardIds: string[];
  sets: string[][];
}

/**
 * Finds all non-empty subsets of `cards` whose capture values sum to `target`.
 */
export function findSubsetsSummingTo(
  cards: readonly Card[],
  target: number,
  maxSubsets = 64
): Card[][] {
  if (target <= 0 || cards.length === 0) return [];
  const results: Card[][] = [];
  const eligible = cards.filter((c) => getCaptureValue(c.rank) <= target);

  const chosen: Card[] = [];
  const dfs = (startIdx: number, remaining: number) => {
    if (results.length >= maxSubsets) return;
    if (remaining === 0) {
      if (chosen.length > 0) {
        results.push([...chosen]);
      }
      return;
    }
    for (let i = startIdx; i < eligible.length; i++) {
      const val = getCaptureValue(eligible[i].rank);
      if (val > remaining) continue;
      chosen.push(eligible[i]);
      dfs(i + 1, remaining - val);
      chosen.pop();
    }
  };

  dfs(0, target);
  return results;
}

/**
 * Finds all MAXIMAL collections of pairwise-disjoint non-empty subsets of `looseCards`
 * where each subset sums to `target`.
 * Deduplicated by the exact union of captured card IDs.
 */
export function findMaximalPartitionsSummingTo(
  looseCards: readonly Card[],
  target: number,
  maxPartitions = 16
): SubsetPartition[] {
  if (target <= 0 || looseCards.length === 0) return [];

  // Single cards matching target are always part of every maximal partition.
  const exactMatches: Card[] = [];
  const smallerCards: Card[] = [];
  for (const c of looseCards) {
    const v = getCaptureValue(c.rank);
    if (v === target) {
      exactMatches.push(c);
    } else if (v < target) {
      smallerCards.push(c);
    }
  }

  const baseIds = exactMatches.map((c) => c.id);
  const baseSets = exactMatches.map((c) => [c.id]);

  // Enumerate all subsets of smallerCards (size >= 2) summing to target using bitmasks
  const n = smallerCards.length;
  interface MaskSubset {
    mask: number;
    ids: string[];
  }
  const subsets: MaskSubset[] = [];
  const dfsSub = (idx: number, rem: number, mask: number, ids: string[]) => {
    if (subsets.length >= 128) return;
    if (rem === 0) {
      if (ids.length >= 2) {
        subsets.push({ mask, ids: [...ids] });
      }
      return;
    }
    for (let i = idx; i < n; i++) {
      const v = getCaptureValue(smallerCards[i].rank);
      if (v > rem) continue;
      ids.push(smallerCards[i].id);
      dfsSub(i + 1, rem - v, mask | (1 << i), ids);
      ids.pop();
    }
  };
  dfsSub(0, target, 0, []);

  if (subsets.length === 0) {
    if (exactMatches.length === 0) return [];
    return [{ cardIds: baseIds, sets: baseSets }];
  }

  const seenUnions = new Set<string>();
  const partitions: SubsetPartition[] = [];

  const chosenSets: string[][] = [];
  const search = (startIdx: number, usedMask: number) => {
    if (partitions.length >= maxPartitions) return;

    let extended = false;
    for (let i = startIdx; i < subsets.length; i++) {
      const sub = subsets[i];
      if ((usedMask & sub.mask) !== 0) continue;
      extended = true;
      chosenSets.push(sub.ids);
      search(i + 1, usedMask | sub.mask);
      chosenSets.pop();
    }

    if (!extended) {
      // Verify true maximality against ALL subsets (including indices < startIdx)
      for (let i = 0; i < subsets.length; i++) {
        if ((usedMask & subsets[i].mask) === 0) {
          return;
        }
      }
      const allIds = [...baseIds, ...chosenSets.flat()];
      const key = [...allIds].sort().join('|');
      if (!seenUnions.has(key)) {
        seenUnions.add(key);
        partitions.push({
          cardIds: allIds,
          sets: [...baseSets, ...chosenSets],
        });
      }
    }
  };

  search(0, 0);
  return partitions;
}

/**
 * Picks the best maximal absorption of loose cards matching `houseValue`
 * (preferring most cards, then most scoring points).
 */
function pickBestAbsorption(
  remainingLoose: readonly Card[],
  houseValue: HouseValue
): string[] {
  const parts = findMaximalPartitionsSummingTo(remainingLoose, houseValue, 12);
  if (parts.length === 0) return [];
  const cardById = new Map(remainingLoose.map((c) => [c.id, c]));
  let best = parts[0];
  let bestScore = -1;
  for (const p of parts) {
    let pts = 0;
    for (const id of p.cardIds) {
      const c = cardById.get(id);
      if (c) pts += getCardPointValue(c);
    }
    const score = p.cardIds.length * 100 + pts;
    if (score > bestScore) {
      bestScore = score;
      best = p;
    }
  }
  return best.cardIds;
}

function isFinalPlayOfDeal(state: SeepState): boolean {
  return state.cardsPlayedInDeal >= 47;
}

function computeSeepBonus(state: SeepState, clearsFloor: boolean): {
  isSeep: boolean;
  seepPoints: number;
} {
  if (!clearsFloor) {
    return { isSeep: false, seepPoints: 0 };
  }
  if (isFinalPlayOfDeal(state)) {
    // Clearing the floor on the very last play of a deal scores 0 points.
    return { isSeep: false, seepPoints: 0 };
  }
  if (state.phase === 'bidPlay') {
    return { isSeep: true, seepPoints: state.settings.firstPlaySeepPoints };
  }
  return { isSeep: true, seepPoints: 50 };
}

/**
 * Generates every legal SeepMove for `seat` playing `card` from their hand.
 */
export function getLegalMovesForCard(
  state: SeepState,
  seat: Seat,
  card: Card
): SeepMove[] {
  if (state.phase !== 'bidPlay' && state.phase !== 'playing') {
    return [];
  }
  const hand = state.hands[seat];
  if (!hand.some((c) => c.id === card.id)) {
    return [];
  }

  const moves: SeepMove[] = [];
  const cardVal = getCaptureValue(card.rank);
  const looseCards = state.floorLoose.map((l) => l.card);
  const houses = state.floorHouses;
  const isBidTurn = state.phase === 'bidPlay';
  const bidValue = state.bidValue;

  // -------------------------------------------------------------------------
  // 1. CAPTURE moves
  // -------------------------------------------------------------------------
  const matchingHouse = isHouseValue(cardVal)
    ? houses.find((h) => h.value === cardVal) ?? null
    : null;
  const loosePartitions = findMaximalPartitionsSummingTo(looseCards, cardVal);
  const canCapture = matchingHouse !== null || loosePartitions.length > 0;

  if (
    canCapture &&
    (!isBidTurn || cardVal === bidValue) &&
    satisfiesOwnershipConstraint(
      hand,
      houses,
      seat,
      card,
      matchingHouse ? matchingHouse.value : null,
      null
    )
  ) {
    const remainingHousesCount = houses.length - (matchingHouse ? 1 : 0);
    if (loosePartitions.length === 0) {
      // Captures only the matching house
      const clearsFloor =
        remainingHousesCount === 0 && looseCards.length === 0;
      const seep = computeSeepBonus(state, clearsFloor);
      moves.push({
        kind: 'capture',
        card,
        targetHouseId: matchingHouse!.id,
        looseCardIds: [],
        sets: [],
        isSeep: seep.isSeep,
        seepPoints: seep.seepPoints,
      });
    } else {
      for (const part of loosePartitions) {
        const clearsFloor =
          remainingHousesCount === 0 &&
          part.cardIds.length === looseCards.length;
        const seep = computeSeepBonus(state, clearsFloor);
        moves.push({
          kind: 'capture',
          card,
          targetHouseId: matchingHouse ? matchingHouse.id : null,
          looseCardIds: part.cardIds,
          sets: part.sets,
          isSeep: seep.isSeep,
          seepPoints: seep.seepPoints,
        });
      }
    }
  }

  // -------------------------------------------------------------------------
  // 2. BUILD NEW HOUSE (value 9..13 where no house of that value exists)
  // -------------------------------------------------------------------------
  const houseLimitReached =
    state.settings.maxHouses === 'two' && houses.length >= 2;

  if (!houseLimitReached) {
    const candidateHouseValues: HouseValue[] =
      isBidTurn && bidValue ? [bidValue] : HOUSE_VALUES;

    for (const hv of candidateHouseValues) {
      if (houses.some((h) => h.value === hv)) continue;
      if (cardVal > hv) continue;

      if (
        !satisfiesOwnershipConstraint(hand, houses, seat, card, null, hv)
      ) {
        continue;
      }

      const seenBuilds = new Set<string>();

      if (cardVal < hv) {
        // Combine played card with loose cards summing to (hv - cardVal)
        const needed = hv - cardVal;
        const combos = findSubsetsSummingTo(looseCards, needed, 32);
        for (const combo of combos) {
          const comboIds = combo.map((c) => c.id);
          const comboSet = new Set(comboIds);
          const restLoose = looseCards.filter((c) => !comboSet.has(c.id));
          const absorbedIds = pickBestAbsorption(restLoose, hv);
          const totalKey = [...comboIds, ...absorbedIds].sort().join('|');
          if (seenBuilds.has(totalKey)) continue;
          seenBuilds.add(totalKey);

          moves.push({
            kind: 'buildHouse',
            card,
            houseValue: hv,
            looseCardIds: comboIds,
            absorbedLooseCardIds: absorbedIds,
            willCement: absorbedIds.length > 0,
          });
        }
      } else {
        // cardVal === hv: Direct cemented house using a matching loose card/set
        // (Player already passed ownership check -> holds a second card of hv!)
        const matchingParts = findMaximalPartitionsSummingTo(looseCards, hv, 8);
        for (const part of matchingParts) {
          const totalKey = [...part.cardIds].sort().join('|');
          if (seenBuilds.has(totalKey)) continue;
          seenBuilds.add(totalKey);

          moves.push({
            kind: 'buildHouse',
            card,
            houseValue: hv,
            looseCardIds: part.cardIds,
            absorbedLooseCardIds: [],
            willCement: true,
          });
        }
      }
    }
  }

  // -------------------------------------------------------------------------
  // 3. CEMENT / ADD TO EXISTING HOUSE (only in normal play; bidPlay has no houses)
  // -------------------------------------------------------------------------
  if (!isBidTurn) {
    for (const house of houses) {
      const hv = house.value;
      if (cardVal > hv) continue;

      const teamAlreadyOwns = house.owners.some((o) =>
        areTeammates(o, seat, state.gameFormat)
      );
      const newlyOwnedValue = teamAlreadyOwns ? null : hv;

      if (
        !satisfiesOwnershipConstraint(
          hand,
          houses,
          seat,
          card,
          null,
          newlyOwnedValue
        )
      ) {
        continue;
      }

      const seenCements = new Set<string>();

      if (cardVal === hv) {
        // Add played card directly into existing house (+ absorb any matching loose sets)
        const absorbedIds = pickBestAbsorption(looseCards, hv);
        moves.push({
          kind: 'cementHouse',
          card,
          targetHouseId: house.id,
          looseCardIds: [],
          absorbedLooseCardIds: absorbedIds,
        });
      } else {
        // Play card + loose subset summing to (hv - cardVal) into existing house
        const needed = hv - cardVal;
        const combos = findSubsetsSummingTo(looseCards, needed, 32);
        for (const combo of combos) {
          const comboIds = combo.map((c) => c.id);
          const comboSet = new Set(comboIds);
          const restLoose = looseCards.filter((c) => !comboSet.has(c.id));
          const absorbedIds = pickBestAbsorption(restLoose, hv);
          const totalKey = [...comboIds, ...absorbedIds].sort().join('|');
          if (seenCements.has(totalKey)) continue;
          seenCements.add(totalKey);

          moves.push({
            kind: 'cementHouse',
            card,
            targetHouseId: house.id,
            looseCardIds: comboIds,
            absorbedLooseCardIds: absorbedIds,
          });
        }
      }
    }

    // -----------------------------------------------------------------------
    // 4. BREAK (RAISE) AN ORDINARY HOUSE belonging to another player
    // -----------------------------------------------------------------------
    for (const house of houses) {
      // Cannot break a cemented house or your own house
      if (house.cemented) continue;
      if (house.owners.includes(seat)) continue;

      const newVal = house.value + cardVal;
      if (!isHouseValue(newVal)) continue;

      const existingTarget = houses.find((h) => h.value === newVal) ?? null;

      // Ownership check:
      // If merging into an existing house owned by seat's team, no extra card needed.
      // Otherwise seat becomes owner (or second owner) of newVal -> must hold a card of newVal.
      const teamOwnsTarget =
        existingTarget !== null &&
        existingTarget.owners.some((o) =>
          areTeammates(o, seat, state.gameFormat)
        );
      const newlyOwnedValue = teamOwnsTarget ? null : newVal;

      if (
        !satisfiesOwnershipConstraint(
          hand,
          houses,
          seat,
          card,
          null,
          newlyOwnedValue
        )
      ) {
        continue;
      }

      const absorbedIds = pickBestAbsorption(looseCards, newVal);
      moves.push({
        kind: 'breakHouse',
        card,
        sourceHouseId: house.id,
        newValue: newVal,
        mergeIntoHouseId: existingTarget ? existingTarget.id : null,
        absorbedLooseCardIds: absorbedIds,
        willCement: existingTarget !== null || absorbedIds.length > 0,
      });
    }
  }

  // -------------------------------------------------------------------------
  // 5. THROW A LOOSE CARD (only if it cannot capture anything on the floor!)
  // -------------------------------------------------------------------------
  if (
    !canCapture &&
    (!isBidTurn || cardVal === bidValue) &&
    satisfiesOwnershipConstraint(hand, houses, seat, card, null, null)
  ) {
    moves.push({
      kind: 'throw',
      card,
    });
  }

  return moves;
}

/**
 * Generates all legal moves across every card in `seat`'s hand.
 */
export function getAllLegalMoves(state: SeepState, seat: Seat): SeepMove[] {
  const hand = state.hands[seat];
  const all: SeepMove[] = [];
  for (const card of hand) {
    all.push(...getLegalMovesForCard(state, seat, card));
  }
  return all;
}

/**
 * Computes whether a floor is currently vulnerable to an immediate Seep
 * by a single card of value 1..13 (used by AI & hints).
 */
export function getSweepValuesForFloor(
  houses: readonly FloorHouse[],
  looseCards: readonly Card[]
): number[] {
  if (houses.length > 1) return [];
  if (houses.length === 0 && looseCards.length === 0) return [];

  const sweepValues: number[] = [];

  if (houses.length === 1) {
    const hv = houses[0].value;
    if (looseCards.length === 0) {
      sweepValues.push(hv);
    } else {
      const parts = findMaximalPartitionsSummingTo(looseCards, hv, 8);
      if (parts.some((p) => p.cardIds.length === looseCards.length)) {
        sweepValues.push(hv);
      }
    }
    return sweepValues;
  }

  // 0 houses, >= 1 loose cards
  const totalSum = looseCards.reduce(
    (acc, c) => acc + getCaptureValue(c.rank),
    0
  );
  const maxVal = Math.max(...looseCards.map((c) => getCaptureValue(c.rank)));

  for (let v = maxVal; v <= 13; v++) {
    if (totalSum % v !== 0) continue;
    const parts = findMaximalPartitionsSummingTo(looseCards, v, 8);
    if (parts.some((p) => p.cardIds.length === looseCards.length)) {
      sweepValues.push(v);
    }
  }
  return sweepValues;
}
