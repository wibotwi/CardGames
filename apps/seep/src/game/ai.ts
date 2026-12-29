import { AiDifficulty, Card } from '@card-games/core';
import { applyMove } from './engine';
import {
  areTeammates,
  getAllLegalMoves,
  getCaptureValue,
  getCardPointValue,
  getLegalBids,
  getSweepValuesForFloor,
  sumCardPoints,
} from './rules';
import {
  BotSeat,
  HouseValue,
  Seat,
  SeepMove,
  SeepState,
} from './types';

function getDifficultyForSeat(state: SeepState, seat: Seat): AiDifficulty {
  if (seat === 0) return state.settings.aiDifficulty;
  return (
    state.settings.aiSeatDifficulties[seat as BotSeat] ??
    state.settings.aiDifficulty
  );
}

/**
 * Chooses the AI's bid (9..13) from their initial 4 cards.
 */
export function chooseAiBid(
  state: SeepState,
  seat: Seat,
  rng: () => number = Math.random
): HouseValue {
  const hand = state.hands[seat];
  const legalBids = getLegalBids(hand);
  if (legalBids.length === 1) return legalBids[0];

  const diff = getDifficultyForSeat(state, seat);
  if (diff === 'easy') {
    return legalBids[Math.floor(rng() * legalBids.length)];
  }

  // Score each candidate bid value:
  // - Holding a pair of that value is huge (can immediately cement or capture safely)
  // - Having low cards that can combine with floor cards to build that value is helpful
  // - Higher values (K=13, Q=12, J=11) are harder to break!
  let bestBid = legalBids[0];
  let bestScore = -Infinity;

  for (const bid of legalBids) {
    let score = 0;
    const countOfBid = hand.filter(
      (c) => getCaptureValue(c.rank) === bid
    ).length;
    const hasSpadeOfBid = hand.some(
      (c) => c.suit === 'spades' && getCaptureValue(c.rank) === bid
    );
    const lowHelpers = hand.filter(
      (c) => getCaptureValue(c.rank) < bid
    ).length;

    score += countOfBid * 22;
    score += (bid - 8) * 3.5; // Prefer unbreakable/harder-to-break higher houses (K > Q > J > 10 > 9)
    score += lowHelpers * 2;
    if (hasSpadeOfBid) score += 3;
    if (diff === 'medium') score += (rng() - 0.5) * 6;

    if (score > bestScore) {
      bestScore = score;
      bestBid = bid;
    }
  }

  return bestBid;
}

/**
 * Counts how many cards of `value` are STILL unaccounted for (held by other players),
 * using only public information (own hand + floor + captured cards — zero cheating!).
 */
function estimateUnseenCountOfValue(
  state: SeepState,
  seat: Seat,
  value: number
): number {
  let seen = 0;
  const check = (c: Card) => {
    if (getCaptureValue(c.rank) === value) seen++;
  };
  state.hands[seat].forEach(check);
  state.floorLoose.forEach((l) => check(l.card));
  state.floorHouses.forEach((h) => h.cards.forEach(check));
  state.capturedByTeam.A.forEach(check);
  state.capturedByTeam.B.forEach(check);
  return Math.max(0, 4 - seen);
}

/**
 * Evaluates a candidate legal move for Medium & Hard AI.
 */
function evaluateMove(
  state: SeepState,
  seat: Seat,
  move: SeepMove,
  diff: AiDifficulty
): number {
  const after = applyMove(state, seat, move);
  const myTeam = state.gameFormat === 'duel1v1' ? (seat === 0 ? 'A' : 'B') : (seat === 0 || seat === 2 ? 'A' : 'B');
  const myHandSize = state.hands[seat].length;
  const isEndgame = state.cardsPlayedInDeal >= 34;

  let score = 0;

  // 1. Immediate Sweep / Seep is massive!
  if (move.kind === 'capture' && move.isSeep) {
    score += move.seepPoints * 4.5;
  }

  // 2. Evaluate move-specific value
  if (move.kind === 'capture') {
    const gainedCards =
      after.capturedByTeam[myTeam].length -
      state.capturedByTeam[myTeam].length;
    const gainedPoints =
      sumCardPoints(after.capturedByTeam[myTeam]) -
      sumCardPoints(state.capturedByTeam[myTeam]);

    score += gainedPoints * 3.4 + gainedCards * 1.4;

    if (move.targetHouseId) {
      const targetHouse = state.floorHouses.find(
        (h) => h.id === move.targetHouseId
      );
      if (targetHouse) {
        const oppOwns = targetHouse.owners.some(
          (o) => !areTeammates(o, seat, state.gameFormat)
        );
        const housePts = sumCardPoints(targetHouse.cards);
        // Taking an opponent's house (especially a point-rich one!) is huge
        if (oppOwns) {
          score += 18 + housePts * 2.2;
        } else if (diff === 'hard') {
          // Capturing own/partner's house: if opponents might still hold that rank, cash it in;
          // if we know opponents have 0 of that rank and it's cemented, we can wait to harvest more!
          const unseen = estimateUnseenCountOfValue(
            state,
            seat,
            targetHouse.value
          );
          if (unseen === 0 && targetHouse.cemented && !isEndgame) {
            score -= 10; // No rush to pick up an untouchable cemented fortress early!
          } else if (housePts >= 10) {
            score += 8;
          }
        }
      }
    }

    // Endgame: capturing late to claim leftover floor cards is super valuable
    if (isEndgame) {
      score += 12;
    }
  } else if (move.kind === 'buildHouse') {
    const looseMap = new Map(state.floorLoose.map((l) => [l.card.id, l.card]));
    const houseCards = [
      move.card,
      ...move.looseCardIds.map((id) => looseMap.get(id)!).filter(Boolean),
      ...move.absorbedLooseCardIds
        .map((id) => looseMap.get(id)!)
        .filter(Boolean),
    ];
    const housePts = sumCardPoints(houseCards);
    const unseen = estimateUnseenCountOfValue(state, seat, move.houseValue);

    score += 14 + housePts * 1.2 + houseCards.length * 1.6;
    if (move.willCement) score += 16;
    if (move.houseValue >= 12) score += 5; // Q/K houses are hard/impossible to break
    if (diff === 'hard') {
      // Bonus if few/no unseen cards of this value exist
      score += (3 - Math.min(3, unseen)) * 6;
      // Avoid parking huge points in an uncemented 9 or 10 house early
      if (!move.willCement && move.houseValue <= 10 && housePts >= 10) {
        score -= 12;
      }
    }
  } else if (move.kind === 'cementHouse') {
    const target = state.floorHouses.find((h) => h.id === move.targetHouseId);
    const looseMap = new Map(state.floorLoose.map((l) => [l.card.id, l.card]));
    const addedCards = [
      move.card,
      ...move.looseCardIds.map((id) => looseMap.get(id)!).filter(Boolean),
      ...move.absorbedLooseCardIds
        .map((id) => looseMap.get(id)!)
        .filter(Boolean),
    ];
    const addedPts = sumCardPoints(addedCards);

    if (target) {
      const teamOwns = target.owners.some((o) =>
        areTeammates(o, seat, state.gameFormat)
      );
      const unseen = estimateUnseenCountOfValue(state, seat, target.value);
      score += (target.cemented ? 12 : 22) + addedPts * 1.4 + addedCards.length * 1.5;
      if (teamOwns) {
        score += 6;
      } else if (diff === 'hard') {
        // Co-owning opponent's house is great if we have strong chance to capture or steal points
        score += 4;
      }
      if (diff === 'hard' && unseen === 0) {
        score += 14; // Fortress cemented house!
      }
    }
  } else if (move.kind === 'breakHouse') {
    const src = state.floorHouses.find((h) => h.id === move.sourceHouseId);
    if (src) {
      const srcIsOpp = src.owners.some(
        (o) => !areTeammates(o, seat, state.gameFormat)
      );
      const srcPts = sumCardPoints(src.cards);
      if (srcIsOpp) {
        score += 24 + srcPts * 1.8; // Disrupting an opponent's house is fantastic!
      } else {
        // Breaking partner's house is usually less desirable unless cementing into a better house
        score += move.willCement ? 8 : -10;
      }
      if (move.willCement) score += 14;
      if (move.newValue === 13) score += 6;
    }
  } else if (move.kind === 'throw') {
    const pts = getCardPointValue(move.card);
    const val = getCaptureValue(move.card.rank);
    // Throwing point cards (especially spades / 10♦︎) is painful!
    score -= pts * 4.2;
    // Prefer throwing mid/low non-point cards (2..8) over 9..K which are house-capture cards
    if (val >= 9) score -= 5;
    if (pts === 0) score += 4;
    // If very few cards left in hand, throwing low worthless cards is fine
    if (myHandSize <= 3 && pts === 0) score += 3;
  }

  // 3. CRITICAL SEEP TACTIC: Avoid leaving the floor sweepable by the next player!
  if (after.phase === 'playing') {
    const afterLoose = after.floorLoose.map((l) => l.card);
    const sweepVals = getSweepValuesForFloor(after.floorHouses, afterLoose);

    if (sweepVals.length > 0) {
      // Check if next player is an opponent (always true in Seep!)
      let sweepRisk = 0;
      for (const sv of sweepVals) {
        if (diff === 'hard') {
          const unseen = estimateUnseenCountOfValue(after, seat, sv);
          if (unseen > 0) {
            sweepRisk += 28 + unseen * 14;
          }
        } else {
          sweepRisk += 36;
        }
      }
      // On very last turn of deal, a sweep is worth 0 bonus, so risk is much smaller
      if (after.cardsPlayedInDeal >= 47) {
        sweepRisk *= 0.15;
      }
      score -= sweepRisk;
    }

    // Hard AI bonus: leaving exactly 2 items on the floor that cannot be swept (classic Pagat tactic!)
    if (diff === 'hard') {
      const itemCount = after.floorHouses.length + after.floorLoose.length;
      if (itemCount === 2 && sweepVals.length === 0) {
        score += 6;
      }
    }
  }

  return score;
}

/**
 * Selects the AI's move on its turn (`bidPlay` or `playing`).
 */
export function chooseAiMove(
  state: SeepState,
  seat: Seat,
  rng: () => number = Math.random
): SeepMove | null {
  const moves = getAllLegalMoves(state, seat);
  if (moves.length === 0) return null;
  if (moves.length === 1) return moves[0];

  const diff = getDifficultyForSeat(state, seat);

  if (diff === 'easy') {
    // Easy AI: always takes a Seep if offered; otherwise prefers captures/houses loosely with randomness
    const seeps = moves.filter((m) => m.kind === 'capture' && m.isSeep);
    if (seeps.length > 0) return seeps[0];
    const weighted = moves.map((m) => ({
      move: m,
      score:
        (m.kind === 'capture' ? 12 : m.kind === 'throw' ? 0 : 8) +
        rng() * 18,
    }));
    weighted.sort((a, b) => b.score - a.score);
    return weighted[0].move;
  }

  let bestMove = moves[0];
  let bestScore = -Infinity;

  for (const move of moves) {
    let score = evaluateMove(state, seat, move, diff);
    if (diff === 'medium') {
      score += (rng() - 0.5) * 9;
    } else {
      // Tiny deterministic-feeling tie-breaker jitter for Hard
      score += (rng() - 0.5) * 0.5;
    }
    if (score > bestScore) {
      bestScore = score;
      bestMove = move;
    }
  }

  return bestMove;
}
