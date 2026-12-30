import { Card } from '@card-games/core';
import {
  getAiDifficultyForSeat,
  getCardRankPower,
  getLegalAttackCards,
  getLegalDefenseCardsForPair,
  getLegalTransferCards,
  getUndefendedIndices,
  isTrumpCard,
} from './rules';
import { DurakState, Seat } from './types';

function cardValueScore(card: Card, trumpSuit: DurakState['trumpSuit']): number {
  const base = getCardRankPower(card);
  return isTrumpCard(card, trumpSuit) ? base + 20 : base;
}

/**
 * Evaluates whether a player's hand is strong enough defensively to comfortably
 * let the turn switch and beat incoming opponent attacks instead of forcing high
 * throw-ins to keep the initiative.
 */
export function hasStrongDefensiveHand(
  hand: readonly Card[],
  trumpSuit: DurakState['trumpSuit']
): boolean {
  let trumpCount = 0;
  let highTrumpCount = 0;
  let highPlainCount = 0;

  for (const card of hand) {
    const power = getCardRankPower(card);
    if (isTrumpCard(card, trumpSuit)) {
      trumpCount++;
      if (power >= 11) highTrumpCount++;
    } else if (power >= 13) {
      highPlainCount++;
    }
  }

  if (trumpCount >= 3) return true;
  if (trumpCount >= 2 && (highTrumpCount >= 1 || highPlainCount >= 2)) {
    return true;
  }
  if (trumpCount >= 1 && highTrumpCount >= 1 && hand.length <= 4) {
    return true;
  }
  return false;
}

export type AiAttackDecision =
  | { type: 'play'; cardId: string }
  | { type: 'pass' };

export type AiDefenseDecision =
  | { type: 'transfer'; cardId: string }
  | { type: 'defend'; targetIndex: number; cardId: string }
  | { type: 'take' };

/**
 * Chooses an attack or throw-in action for an AI seat.
 */
export function chooseAiAttackAction(
  state: DurakState,
  seat: Seat,
  rng: () => number = Math.random
): AiAttackDecision {
  const legal = getLegalAttackCards(state, seat);
  if (legal.length === 0) {
    return { type: 'pass' };
  }

  const difficulty = getAiDifficultyForSeat(state.settings, seat);
  const deckLeft = state.deck.length;
  const isEndgame = deckLeft === 0;
  const partnerStrategy =
    state.gameFormat === 'teams2v2' && seat === 2
      ? (state.settings.partnerStrategy ?? 'balanced')
      : null;

  // Opening lead (must play 1 card)
  if (state.table.length === 0) {
    if (difficulty === 'easy' && rng() < 0.35) {
      const pick = legal[Math.floor(rng() * legal.length)];
      return { type: 'play', cardId: pick.id };
    }

    // Medium / Hard: prefer lowest non-trump; on Hard prefer leading a pair if cheap
    const sorted = [...legal].sort(
      (a, b) => cardValueScore(a, state.trumpSuit) - cardValueScore(b, state.trumpSuit)
    );

    if (difficulty === 'hard' || partnerStrategy === 'aggressive') {
      const counts = new Map<Card['rank'], Card[]>();
      for (const c of sorted) {
        if (!isTrumpCard(c, state.trumpSuit)) {
          const list = counts.get(c.rank) ?? [];
          list.push(c);
          counts.set(c.rank, list);
        }
      }
      let bestPairCard: Card | null = null;
      let bestPairScore = Infinity;
      const maxPairPower = partnerStrategy === 'aggressive' ? 12 : 11;
      for (const cards of counts.values()) {
        if (cards.length >= 2) {
          const score = cardValueScore(cards[0], state.trumpSuit);
          if (score < bestPairScore && getCardRankPower(cards[0]) <= maxPairPower) {
            bestPairScore = score;
            bestPairCard = cards[0];
          }
        }
      }
      if (bestPairCard) {
        return { type: 'play', cardId: bestPairCard.id };
      }
    }

    return { type: 'play', cardId: sorted[0].id };
  }

  // Throw-in decision (optional!)
  const sorted = [...legal].sort(
    (a, b) => cardValueScore(a, state.trumpSuit) - cardValueScore(b, state.trumpSuit)
  );
  const cheapest = sorted[0];
  const cheapestIsTrump = isTrumpCard(cheapest, state.trumpSuit);
  const cheapestPower = getCardRankPower(cheapest);
  const hand = state.hands[seat];

  if (difficulty === 'easy' && partnerStrategy === null) {
    if (cheapestIsTrump && deckLeft > 6) return { type: 'pass' };
    return rng() < 0.7 ? { type: 'play', cardId: cheapest.id } : { type: 'pass' };
  }

  // 2v2 Partner Strategy override for Seat 2 (independent of bot difficulty!)
  if (partnerStrategy === 'aggressive') {
    const goodDefense = hasStrongDefensiveHand(hand, state.trumpSuit);
    const defenderLowCards = state.hands[state.defenderSeat].length <= 3;

    if (state.defenderTaking) {
      if (!cheapestIsTrump && (isEndgame || cheapestPower <= 13)) {
        return { type: 'play', cardId: cheapest.id };
      }
      if (isEndgame && cheapestIsTrump && (hand.length <= 3 || cheapestPower <= 10)) {
        return { type: 'play', cardId: cheapest.id };
      }
      return { type: 'pass' };
    }

    // Active defense: push even with higher cards to avoid switching turns,
    // UNLESS partner holds a strong defensive hand and can comfortably let the turn switch and beat it.
    if (!cheapestIsTrump) {
      // If holding a strong defensive hand early with a full-handed opponent, don't blindly burn an Ace
      if (
        goodDefense &&
        cheapestPower >= 14 &&
        deckLeft >= 10 &&
        !defenderLowCards
      ) {
        return { type: 'pass' };
      }
      return { type: 'play', cardId: cheapest.id };
    }

    // Trump throw-in: willing to spend low/medium trumps when hand isn't strong enough to defend
    // or when pressing a low-card defender, but refuses to blindly burn trumps when holding a good defensive hand.
    if (isEndgame && (hand.length <= 4 || cheapestPower <= 11)) {
      return { type: 'play', cardId: cheapest.id };
    }
    if (!goodDefense) {
      const maxTrumpPower = deckLeft <= 8 || defenderLowCards ? 12 : 11;
      if (cheapestPower <= maxTrumpPower) {
        return { type: 'play', cardId: cheapest.id };
      }
    } else if (defenderLowCards && cheapestPower <= 9 && deckLeft <= 6) {
      return { type: 'play', cardId: cheapest.id };
    }
    return { type: 'pass' };
  }

  if (partnerStrategy === 'cautious') {
    if (state.defenderTaking) {
      if (!cheapestIsTrump && (isEndgame ? cheapestPower <= 11 : cheapestPower <= 10)) {
        return { type: 'play', cardId: cheapest.id };
      }
      if (isEndgame && cheapestIsTrump && hand.length === 1) {
        return { type: 'play', cardId: cheapest.id };
      }
      return { type: 'pass' };
    }

    if (!cheapestIsTrump) {
      const maxPlainPower = isEndgame || difficulty === 'hard' ? 11 : 10;
      if (cheapestPower <= maxPlainPower) {
        return { type: 'play', cardId: cheapest.id };
      }
    } else if (isEndgame && hand.length <= 2 && cheapestPower <= 8) {
      return { type: 'play', cardId: cheapest.id };
    }
    return { type: 'pass' };
  }

  if (difficulty === 'easy') {
    if (cheapestIsTrump && deckLeft > 6) return { type: 'pass' };
    return rng() < 0.7 ? { type: 'play', cardId: cheapest.id } : { type: 'pass' };
  }

  // On Medium / Hard (and Balanced partner):
  // If defender is already taking, freely throw in non-trumps (and weak trumps in endgame)
  if (state.defenderTaking) {
    if (!cheapestIsTrump && (isEndgame || cheapestPower <= 11)) {
      return { type: 'play', cardId: cheapest.id };
    }
    if (isEndgame && cheapestIsTrump && hand.length <= 2) {
      return { type: 'play', cardId: cheapest.id };
    }
    return { type: 'pass' };
  }

  // Normal throw-in against active defender
  if (!cheapestIsTrump) {
    if (isEndgame || cheapestPower <= (difficulty === 'hard' ? 12 : 11)) {
      return { type: 'play', cardId: cheapest.id };
    }
  } else if (isEndgame && (hand.length <= 3 || cheapestPower <= 9)) {
    return { type: 'play', cardId: cheapest.id };
  }

  return { type: 'pass' };
}

/**
 * Chooses a defense, Perevodnoy transfer, or Take action for an AI defender.
 */
export function chooseAiDefenseAction(
  state: DurakState,
  rng: () => number = Math.random
): AiDefenseDecision {
  const defSeat = state.defenderSeat;
  const difficulty = getAiDifficultyForSeat(state.settings, defSeat);
  const deckLeft = state.deck.length;
  const undefended = getUndefendedIndices(state.table);
  if (undefended.length === 0) return { type: 'take' };

  const partnerStrategy =
    state.gameFormat === 'teams2v2' && defSeat === 2
      ? (state.settings.partnerStrategy ?? 'balanced')
      : null;

  // 1. In Perevodnoy mode, consider transferring first!
  const transfers = getLegalTransferCards(state);
  if (transfers.length > 0) {
    const sortedTransfers = [...transfers].sort(
      (a, b) => cardValueScore(a, state.trumpSuit) - cardValueScore(b, state.trumpSuit)
    );
    const bestTransfer = sortedTransfers[0];
    const transferIsTrump = isTrumpCard(bestTransfer, state.trumpSuit);
    if (
      !transferIsTrump ||
      deckLeft <= 4 ||
      state.table.length >= 2 ||
      (partnerStrategy === 'aggressive' && getCardRankPower(bestTransfer) <= 11) ||
      (difficulty === 'easy' && rng() < 0.5)
    ) {
      return { type: 'transfer', cardId: bestTransfer.id };
    }
  }

  // 2. Find cheapest legal cover for the strongest undefended attack card first
  const sortedTargets = [...undefended].sort((a, b) => {
    const ca = state.table[a].attack;
    const cb = state.table[b].attack;
    return cardValueScore(cb, state.trumpSuit) - cardValueScore(ca, state.trumpSuit);
  });

  const targetIndex = sortedTargets[0];
  const legalCovers = getLegalDefenseCardsForPair(state, targetIndex);
  if (legalCovers.length === 0) {
    return { type: 'take' };
  }

  const sortedCovers = [...legalCovers].sort(
    (a, b) => cardValueScore(a, state.trumpSuit) - cardValueScore(b, state.trumpSuit)
  );
  const bestCover = sortedCovers[0];

  // Strategic early Take threshold (modulated by 2v2 partner strategy):
  // - Aggressive partner defends more stubbornly to reclaim initiative (only takes vs Ace trump early)
  // - Cautious partner protects Q/K/A trumps early
  const takeMinTrumpPower =
    partnerStrategy === 'aggressive'
      ? 14
      : partnerStrategy === 'cautious'
        ? 12
        : 13;
  if (
    difficulty !== 'easy' &&
    deckLeft >= 12 &&
    isTrumpCard(bestCover, state.trumpSuit) &&
    getCardRankPower(bestCover) >= takeMinTrumpPower &&
    !isTrumpCard(state.table[targetIndex].attack, state.trumpSuit) &&
    state.table.length <= 2
  ) {
    return { type: 'take' };
  }

  // On Easy, occasionally pick a random valid defense
  if (difficulty === 'easy' && sortedCovers.length > 1 && rng() < 0.3) {
    const pick = sortedCovers[Math.floor(rng() * sortedCovers.length)];
    return { type: 'defend', targetIndex, cardId: pick.id };
  }

  return { type: 'defend', targetIndex, cardId: bestCover.id };
}

export type PartnerThrowInSignalKind = 'willAdd' | 'holdingHigh' | 'none';

export interface PartnerThrowInSignal {
  kind: PartnerThrowInSignalKind;
  legalCount: number;
}

/**
 * Computes an honest, non-cheating throw-in intent hint for the human's partner (Seat 2)
 * in 2 vs 2 Relaxed mode, based strictly on Seat 2's own hand and public table state.
 */
export function getPartnerThrowInSignal(
  state: DurakState
): PartnerThrowInSignal | null {
  if (state.gameFormat !== 'teams2v2') return null;
  if (state.settings.partnerTalk !== 'relaxed') return null;
  if (state.phase !== 'attack' && state.phase !== 'throwInAfterTake') return null;
  if (state.activeActorSeat !== 0) return null;
  if (state.table.length === 0) return null;
  if (state.defenderSeat === 2 || state.hands[2].length === 0) return null;
  if (state.passedSeats.includes(2)) return null;

  const legal = getLegalAttackCards(state, 2);
  if (legal.length === 0) {
    return { kind: 'none', legalCount: 0 };
  }

  // Deterministic evaluation so the speech bubble stays steady and never flickers
  const decision = chooseAiAttackAction(state, 2, () => 0.5);
  if (decision.type === 'play') {
    return { kind: 'willAdd', legalCount: legal.length };
  }
  return { kind: 'holdingHigh', legalCount: legal.length };
}
