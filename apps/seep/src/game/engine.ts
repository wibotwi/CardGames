import { Card, createStandardDeck, shuffleDeck } from '@card-games/core';
import {
  areTeammates,
  getCardPointValue,
  getLegalBids,
  getNextSeat,
  getPartnerSeat,
  getSeatsForFormat,
  getTeamForSeat,
  sortSeepHand,
  sumCardPoints,
} from './rules';
import {
  FloorHouse,
  HouseValue,
  LooseFloorCard,
  Seat,
  SeepDealResult,
  SeepMove,
  SeepSettings,
  SeepState,
  SeepTeam,
} from './types';

export interface SeepSessionCarry {
  dealNumber: number;
  baaziDiff: number;
  teamABaazisWon: number;
  teamBBaazisWon: number;
  dealerSeat: Seat;
}

function emptyHands(): Record<Seat, Card[]> {
  return { 0: [], 1: [], 2: [], 3: [] };
}

/**
 * Shuffles and deals the initial 4 bidder cards + 4 face-down floor cards,
 * guaranteeing the bidder holds at least one card of value 9..13 (classic Seep redeal rule).
 */
function dealInitialHands(
  bidderSeat: Seat,
  sortMode: SeepSettings['handSortMode'],
  rng: () => number
): {
  bidderCards: Card[];
  floorLoose: LooseFloorCard[];
  pendingDeck: Card[];
} {
  for (let attempt = 0; attempt < 200; attempt++) {
    const deck = shuffleDeck(createStandardDeck(52), rng);
    const bidderCards = deck.slice(0, 4);
    if (getLegalBids(bidderCards).length > 0) {
      const floorCards = deck.slice(4, 8);
      const pendingDeck = deck.slice(8);
      return {
        bidderCards: sortSeepHand(bidderCards, sortMode),
        floorLoose: floorCards.map((card) => ({ card, playedBy: null })),
        pendingDeck,
      };
    }
  }
  // Deterministic fallback (statistically unreachable: prob of 0 cards >=9 in 4 cards is ~19%, 0.19^200 = 0)
  const deck = createStandardDeck(52);
  const highIdx = deck.findIndex((c) => c.rank === 'K');
  const bidderCards = [deck[highIdx], ...deck.filter((_, i) => i !== highIdx).slice(0, 3)];
  const used = new Set(bidderCards.map((c) => c.id));
  const rest = deck.filter((c) => !used.has(c.id));
  return {
    bidderCards: sortSeepHand(bidderCards, sortMode),
    floorLoose: rest.slice(0, 4).map((card) => ({ card, playedBy: null })),
    pendingDeck: rest.slice(4),
  };
}

/**
 * Starts a fresh Seep deal (either brand new game or continuation of an existing Baazi/session).
 */
export function createNewSeepGame(
  settings: SeepSettings,
  rng: () => number = Math.random,
  carry?: SeepSessionCarry
): SeepState {
  const dir = settings.turnDirection ?? 'counterClockwise';
  const seats = getSeatsForFormat(settings.gameFormat, dir);
  const dealerSeat: Seat =
    carry && seats.includes(carry.dealerSeat)
      ? carry.dealerSeat
      : seats[Math.floor(rng() * seats.length)];
  const bidderSeat = getNextSeat(dealerSeat, settings.gameFormat, dir);

  const { bidderCards, floorLoose, pendingDeck } = dealInitialHands(
    bidderSeat,
    settings.handSortMode,
    rng
  );

  const hands = emptyHands();
  hands[bidderSeat] = bidderCards;

  return {
    phase: 'bidding',
    gameFormat: settings.gameFormat,
    seats,
    dealerSeat,
    bidderSeat,
    activeSeat: bidderSeat,
    bidValue: null,

    hands,
    pendingDeck,
    reserveHands: emptyHands(),
    dealHalf: 1,

    floorRevealed: false,
    floorLoose,
    floorHouses: [],
    nextHouseSeq: 1,

    capturedByTeam: { A: [], B: [] },
    seepPointsByTeam: { A: 0, B: 0 },
    seepCountByTeam: { A: 0, B: 0 },
    lastCaptureTeam: null,
    lastCapturedCards: [],
    lastCapturedBy: null,
    cardsPlayedInDeal: 0,

    lastAction: null,
    actionSeq: 0,

    dealNumber: carry ? carry.dealNumber : 1,
    baaziDiff: carry ? carry.baaziDiff : 0,
    baaziWinnerTeam: null,
    lastDealResult: null,

    teamABaazisWon: carry ? carry.teamABaazisWon : 0,
    teamBBaazisWon: carry ? carry.teamBBaazisWon : 0,

    settings,
  };
}

/**
 * Determines the next dealer according to classic Indian Seep rules:
 * - Losing team deals (if previous dealer's team is losing or tied, same dealer deals again;
 *   if previous dealer's team is winning, deal passes to next player in turn order).
 * - If a Baazi just ended, deal passes to the partner of whoever would have dealt without the Baazi
 *   (or the Baazi loser in 1v1).
 */
export function computeNextDealerSeat(
  prevDealerSeat: Seat,
  baaziDiffAfter: number,
  baaziWinnerTeam: SeepTeam | null,
  format: SeepSettings['gameFormat'],
  direction: SeepSettings['turnDirection'] = 'counterClockwise'
): Seat {
  const prevDealerTeam = getTeamForSeat(prevDealerSeat, format);

  if (format === 'duel1v1') {
    if (baaziWinnerTeam) {
      // Loser of the Baazi deals first in the next Baazi
      return baaziWinnerTeam === 'A' ? 2 : 0;
    }
    const dealerTeamLeading =
      (prevDealerTeam === 'A' && baaziDiffAfter > 0) ||
      (prevDealerTeam === 'B' && baaziDiffAfter < 0);
    return dealerTeamLeading
      ? getNextSeat(prevDealerSeat, format, direction)
      : prevDealerSeat;
  }

  // 2v2 Partnership classic rotation
  const dealerTeamLeading =
    (prevDealerTeam === 'A' && baaziDiffAfter > 0) ||
    (prevDealerTeam === 'B' && baaziDiffAfter < 0);
  const wouldBeDealer = dealerTeamLeading
    ? getNextSeat(prevDealerSeat, format, direction)
    : prevDealerSeat;

  if (baaziWinnerTeam) {
    // If under-9 instant loss flipped winner even when baaziDiffAfter favored other team,
    // use baaziWinnerTeam to determine if dealer's team won
    const dealerTeamWonBaazi = prevDealerTeam === baaziWinnerTeam;
    const baseNext = dealerTeamWonBaazi
      ? getNextSeat(prevDealerSeat, format, direction)
      : prevDealerSeat;
    return getPartnerSeat(baseNext, format) ?? baseNext;
  }

  return wouldBeDealer;
}

/**
 * Transitions from `dealSummary` or `baaziOver` into the next deal (or next Baazi).
 */
export function startNextDeal(
  state: SeepState,
  rng: () => number = Math.random
): SeepState {
  const res = state.lastDealResult;
  const baaziEnded = state.phase === 'baaziOver' || res?.baaziWinnerTeam != null;
  const dir = state.settings.turnDirection ?? 'counterClockwise';
  const nextDealer = computeNextDealerSeat(
    state.dealerSeat,
    res ? res.baaziDiffAfter : state.baaziDiff,
    res ? res.baaziWinnerTeam : state.baaziWinnerTeam,
    state.gameFormat,
    dir
  );

  return createNewSeepGame(state.settings, rng, {
    dealNumber: baaziEnded ? 1 : state.dealNumber + 1,
    baaziDiff: baaziEnded ? 0 : state.baaziDiff,
    teamABaazisWon: state.teamABaazisWon,
    teamBBaazisWon: state.teamBBaazisWon,
    dealerSeat: nextDealer,
  });
}

/**
 * Bidder announces their house bid (9..13) based on their first 4 cards.
 * Reveals the 4 floor cards and enters `bidPlay` phase.
 */
export function placeBid(
  state: SeepState,
  seat: Seat,
  bidValue: HouseValue
): SeepState {
  if (state.phase !== 'bidding' || state.bidderSeat !== seat) {
    return state;
  }
  const legal = getLegalBids(state.hands[seat]);
  if (!legal.includes(bidValue)) {
    return state;
  }

  const nextSeq = state.actionSeq + 1;
  return {
    ...state,
    phase: 'bidPlay',
    bidValue,
    floorRevealed: true,
    actionSeq: nextSeq,
    lastAction: {
      seq: nextSeq,
      seat,
      type: 'bid',
      bidValue,
    },
  };
}

/**
 * Deals the remaining 44 cards after the bidder completes their opening play.
 * - 2v2: bidder gets +8 (11 in hand), each other seat gets 12.
 * - 1v1: bidder gets +8 (11 in hand), opponent gets 12, two 12-card reserve piles stored for Part 2.
 */
function completeDealAfterBidPlay(state: SeepState): SeepState {
  const deck = [...state.pendingDeck];
  const sortMode = state.settings.handSortMode;
  const hands: Record<Seat, Card[]> = {
    0: [...state.hands[0]],
    1: [...state.hands[1]],
    2: [...state.hands[2]],
    3: [...state.hands[3]],
  };
  const reserveHands = emptyHands();

  // Deal 8 more to bidder (total 11 left in hand)
  hands[state.bidderSeat] = sortSeepHand(
    [...hands[state.bidderSeat], ...deck.splice(0, 8)],
    sortMode
  );

  const dir = state.settings.turnDirection ?? 'counterClockwise';
  if (state.gameFormat === 'teams2v2') {
    let cursor = getNextSeat(state.bidderSeat, 'teams2v2', dir);
    while (cursor !== state.bidderSeat) {
      hands[cursor] = sortSeepHand(deck.splice(0, 12), sortMode);
      cursor = getNextSeat(cursor, 'teams2v2', dir);
    }
  } else {
    // 1v1: opponent gets 12 now, both players get 12 stored in reserveHands for Half 2
    const opp = getNextSeat(state.bidderSeat, 'duel1v1');
    hands[opp] = sortSeepHand(deck.splice(0, 12), sortMode);
    reserveHands[state.bidderSeat] = sortSeepHand(deck.splice(0, 12), sortMode);
    reserveHands[opp] = sortSeepHand(deck.splice(0, 12), sortMode);
  }

  return {
    ...state,
    phase: 'playing',
    hands,
    pendingDeck: [],
    reserveHands,
  };
}

function finalizeDeal(state: SeepState): SeepState {
  const capturedA = [...state.capturedByTeam.A];
  const capturedB = [...state.capturedByTeam.B];

  // Remaining loose cards on the floor go to the last capturing team
  const remainingLoose = state.floorLoose.map((l) => l.card);
  const remainingFloorTakenBy: SeepTeam | null =
    remainingLoose.length > 0
      ? state.lastCaptureTeam ?? getTeamForSeat(state.bidderSeat, state.gameFormat)
      : null;

  if (remainingLoose.length > 0 && remainingFloorTakenBy) {
    if (remainingFloorTakenBy === 'A') {
      capturedA.push(...remainingLoose);
    } else {
      capturedB.push(...remainingLoose);
    }
  }

  const teamACardPoints = sumCardPoints(capturedA);
  const teamBCardPoints = sumCardPoints(capturedB);
  const teamASeepPoints = state.seepPointsByTeam.A;
  const teamBSeepPoints = state.seepPointsByTeam.B;
  const teamASeepCount = state.seepCountByTeam.A;
  const teamBSeepCount = state.seepCountByTeam.B;

  const teamATotal = teamACardPoints + teamASeepPoints;
  const teamBTotal = teamBCardPoints + teamBSeepPoints;
  const dealMargin = teamATotal - teamBTotal;

  // Classic 100-pt Seep under-9 instant Baazi loss (card points only!)
  let underNineLoserTeam: SeepTeam | null = null;
  if (teamACardPoints < 9) {
    underNineLoserTeam = 'A';
  } else if (teamBCardPoints < 9) {
    underNineLoserTeam = 'B';
  }

  const baaziDiffAfter = state.baaziDiff + dealMargin;
  const target = state.settings.baaziTarget;

  let baaziWinnerTeam: SeepTeam | null = null;
  if (underNineLoserTeam) {
    baaziWinnerTeam = underNineLoserTeam === 'A' ? 'B' : 'A';
  } else if (baaziDiffAfter >= target) {
    baaziWinnerTeam = 'A';
  } else if (baaziDiffAfter <= -target) {
    baaziWinnerTeam = 'B';
  }

  const teamAScoringCards = capturedA
    .filter((c) => getCardPointValue(c) > 0)
    .sort((a, b) => getCardPointValue(b) - getCardPointValue(a));
  const teamBScoringCards = capturedB
    .filter((c) => getCardPointValue(c) > 0)
    .sort((a, b) => getCardPointValue(b) - getCardPointValue(a));

  const dealResult: SeepDealResult = {
    dealNumber: state.dealNumber,
    teamACardPoints,
    teamBCardPoints,
    teamASeepCount,
    teamBSeepCount,
    teamASeepPoints,
    teamBSeepPoints,
    teamATotal,
    teamBTotal,
    dealMargin,
    underNineLoserTeam,
    baaziDiffAfter,
    baaziWinnerTeam,
    remainingFloorCount: remainingLoose.length,
    remainingFloorTakenBy,
    teamAScoringCards,
    teamBScoringCards,
  };

  return {
    ...state,
    phase: baaziWinnerTeam ? 'baaziOver' : 'dealSummary',
    floorLoose: [],
    floorHouses: [],
    capturedByTeam: { A: capturedA, B: capturedB },
    baaziDiff: baaziDiffAfter,
    baaziWinnerTeam,
    teamABaazisWon:
      state.teamABaazisWon + (baaziWinnerTeam === 'A' ? 1 : 0),
    teamBBaazisWon:
      state.teamBBaazisWon + (baaziWinnerTeam === 'B' ? 1 : 0),
    lastDealResult: dealResult,
  };
}

/**
 * Executes a legal SeepMove for `seat` and advances the game state.
 */
export function applyMove(
  state: SeepState,
  seat: Seat,
  move: SeepMove
): SeepState {
  if (
    (state.phase !== 'bidPlay' && state.phase !== 'playing') ||
    state.activeSeat !== seat
  ) {
    return state;
  }

  const hand = state.hands[seat];
  if (!hand.some((c) => c.id === move.card.id)) {
    return state;
  }

  const wasBidPlay = state.phase === 'bidPlay';
  const team = getTeamForSeat(seat, state.gameFormat);
  const nextHands: Record<Seat, Card[]> = {
    0: [...state.hands[0]],
    1: [...state.hands[1]],
    2: [...state.hands[2]],
    3: [...state.hands[3]],
  };
  nextHands[seat] = nextHands[seat].filter((c) => c.id !== move.card.id);

  let nextFloorLoose = [...state.floorLoose];
  let nextFloorHouses = state.floorHouses.map((h) => ({
    ...h,
    cards: [...h.cards],
    owners: [...h.owners],
  }));
  let nextHouseSeq = state.nextHouseSeq;

  const nextCaptured: Record<SeepTeam, Card[]> = {
    A: [...state.capturedByTeam.A],
    B: [...state.capturedByTeam.B],
  };
  const nextSeepPoints: Record<SeepTeam, number> = {
    ...state.seepPointsByTeam,
  };
  const nextSeepCount: Record<SeepTeam, number> = {
    ...state.seepCountByTeam,
  };
  let nextLastCaptureTeam = state.lastCaptureTeam;
  let nextLastCapturedCards: Card[] = [];
  let nextLastCapturedBy: Seat | null = null;

  const nextSeq = state.actionSeq + 1;
  let actionEvent: SeepState['lastAction'] = null;

  const pullLooseByIds = (ids: readonly string[]): Card[] => {
    const idSet = new Set(ids);
    const pulled: Card[] = [];
    nextFloorLoose = nextFloorLoose.filter((entry) => {
      if (idSet.has(entry.card.id)) {
        pulled.push(entry.card);
        return false;
      }
      return true;
    });
    return pulled;
  };

  switch (move.kind) {
    case 'capture': {
      const floorPicked: Card[] = [];
      if (move.targetHouseId) {
        const idx = nextFloorHouses.findIndex(
          (h) => h.id === move.targetHouseId
        );
        if (idx >= 0) {
          floorPicked.push(...nextFloorHouses[idx].cards);
          nextFloorHouses.splice(idx, 1);
        }
      }
      floorPicked.push(...pullLooseByIds(move.looseCardIds));
      const captured: Card[] = [move.card, ...floorPicked];

      nextCaptured[team].push(...captured);
      nextLastCaptureTeam = team;
      nextLastCapturedCards = captured;
      nextLastCapturedBy = seat;

      if (move.isSeep && move.seepPoints > 0) {
        nextSeepPoints[team] += move.seepPoints;
        nextSeepCount[team] += 1;
      }

      const pts = sumCardPoints(captured);
      actionEvent = {
        seq: nextSeq,
        seat,
        type: move.isSeep ? 'seep' : 'capture',
        card: move.card,
        involvedCards: floorPicked,
        capturedCount: captured.length,
        capturedPoints: pts,
        seepPoints: move.isSeep ? move.seepPoints : undefined,
      };
      break;
    }

    case 'buildHouse': {
      const usedLoose = pullLooseByIds([
        ...move.looseCardIds,
        ...move.absorbedLooseCardIds,
      ]);
      const newHouse: FloorHouse = {
        id: `house_${nextHouseSeq++}`,
        value: move.houseValue,
        cards: [...usedLoose, move.card],
        cemented: move.willCement,
        owners: [seat],
        lastActorSeat: seat,
      };
      nextFloorHouses.push(newHouse);
      actionEvent = {
        seq: nextSeq,
        seat,
        type: 'buildHouse',
        card: move.card,
        houseValue: move.houseValue,
        targetHouseId: newHouse.id,
        involvedCards: usedLoose,
      };
      break;
    }

    case 'cementHouse': {
      const usedLoose = pullLooseByIds([
        ...move.looseCardIds,
        ...move.absorbedLooseCardIds,
      ]);
      const house = nextFloorHouses.find((h) => h.id === move.targetHouseId);
      if (house) {
        house.cards.push(...usedLoose, move.card);
        house.cemented = true;
        house.lastActorSeat = seat;
        const teamAlreadyOwns = house.owners.some((o) =>
          areTeammates(o, seat, state.gameFormat)
        );
        if (!teamAlreadyOwns && !house.owners.includes(seat)) {
          house.owners.push(seat);
        }
        actionEvent = {
          seq: nextSeq,
          seat,
          type: 'cementHouse',
          card: move.card,
          houseValue: house.value,
          targetHouseId: house.id,
          involvedCards: usedLoose,
        };
      }
      break;
    }

    case 'breakHouse': {
      const srcIdx = nextFloorHouses.findIndex(
        (h) => h.id === move.sourceHouseId
      );
      if (srcIdx >= 0) {
        const [source] = nextFloorHouses.splice(srcIdx, 1);
        const absorbed = pullLooseByIds(move.absorbedLooseCardIds);
        let resultHouseId: string | undefined;

        if (move.mergeIntoHouseId) {
          const target = nextFloorHouses.find(
            (h) => h.id === move.mergeIntoHouseId
          );
          if (target) {
            target.cards.push(...source.cards, ...absorbed, move.card);
            target.cemented = true;
            target.lastActorSeat = seat;
            const teamAlreadyOwns = target.owners.some((o) =>
              areTeammates(o, seat, state.gameFormat)
            );
            if (!teamAlreadyOwns && !target.owners.includes(seat)) {
              target.owners.push(seat);
            }
            resultHouseId = target.id;
          }
        } else {
          const raisedHouse: FloorHouse = {
            id: `house_${nextHouseSeq++}`,
            value: move.newValue,
            cards: [...source.cards, ...absorbed, move.card],
            cemented: move.willCement,
            owners: [seat],
            lastActorSeat: seat,
          };
          nextFloorHouses.push(raisedHouse);
          resultHouseId = raisedHouse.id;
        }

        actionEvent = {
          seq: nextSeq,
          seat,
          type: 'breakHouse',
          card: move.card,
          prevHouseValue: source.value,
          houseValue: move.newValue,
          targetHouseId: resultHouseId,
          involvedCards: move.mergeIntoHouseId
            ? [...source.cards, ...absorbed]
            : absorbed,
        };
      }
      break;
    }

    case 'throw': {
      nextFloorLoose.push({ card: move.card, playedBy: seat });
      actionEvent = {
        seq: nextSeq,
        seat,
        type: 'throw',
        card: move.card,
      };
      break;
    }
  }

  let nextState: SeepState = {
    ...state,
    hands: nextHands,
    floorLoose: nextFloorLoose,
    floorHouses: nextFloorHouses,
    nextHouseSeq,
    capturedByTeam: nextCaptured,
    seepPointsByTeam: nextSeepPoints,
    seepCountByTeam: nextSeepCount,
    lastCaptureTeam: nextLastCaptureTeam,
    lastCapturedCards: nextLastCapturedCards,
    lastCapturedBy: nextLastCapturedBy,
    cardsPlayedInDeal: state.cardsPlayedInDeal + 1,
    actionSeq: nextSeq,
    lastAction: actionEvent,
  };

  // Complete deal immediately after the bidder's opening play
  if (wasBidPlay) {
    nextState = completeDealAfterBidPlay(nextState);
  }

  // Advance turn to next seat in configured direction
  const dir = nextState.settings.turnDirection ?? 'counterClockwise';
  const nextActive = getNextSeat(seat, nextState.gameFormat, dir);
  nextState = {
    ...nextState,
    activeSeat: nextActive,
  };

  // Check if all active hands are empty
  const allHandsEmpty = nextState.seats.every(
    (s) => nextState.hands[s].length === 0
  );

  if (allHandsEmpty) {
    // In 1v1 mode, check if Half 2 reserve hands remain
    if (
      nextState.gameFormat === 'duel1v1' &&
      nextState.dealHalf === 1 &&
      nextState.seats.every((s) => nextState.reserveHands[s].length > 0)
    ) {
      const sortMode = nextState.settings.handSortMode;
      const half2Hands = emptyHands();
      for (const s of nextState.seats) {
        half2Hands[s] = sortSeepHand(nextState.reserveHands[s], sortMode);
      }
      // Note: loose cards stay on the floor between Half 1 and Half 2!
      return {
        ...nextState,
        hands: half2Hands,
        reserveHands: emptyHands(),
        dealHalf: 2,
      };
    }

    // All 48 hand cards played -> score the deal!
    return finalizeDeal(nextState);
  }

  return nextState;
}

/**
 * Updates live display/AI preferences on an existing SeepState without resetting the game.
 */
export function updateSeepSettings(
  state: SeepState,
  patch: Partial<SeepSettings>
): SeepState {
  const nextSettings: SeepSettings = {
    ...state.settings,
    ...patch,
    aiSeatDifficulties: patch.aiSeatDifficulties
      ? { ...state.settings.aiSeatDifficulties, ...patch.aiSeatDifficulties }
      : state.settings.aiSeatDifficulties,
  };

  const resortHands =
    patch.handSortMode !== undefined &&
    patch.handSortMode !== state.settings.handSortMode;

  const hands = resortHands
    ? {
        0: sortSeepHand(state.hands[0], nextSettings.handSortMode),
        1: sortSeepHand(state.hands[1], nextSettings.handSortMode),
        2: sortSeepHand(state.hands[2], nextSettings.handSortMode),
        3: sortSeepHand(state.hands[3], nextSettings.handSortMode),
      }
    : state.hands;

  const dir = nextSettings.turnDirection ?? 'counterClockwise';
  const seats = getSeatsForFormat(state.gameFormat, dir);

  return {
    ...state,
    seats,
    hands,
    settings: nextSettings,
  };
}
