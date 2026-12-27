import {
  Card,
  createStandardDeck,
  shuffleDeck,
} from '@card-games/core';
import {
  areTeammates,
  canBeatCard,
  DEFAULT_DURAK_SETTINGS,
  findLowestTrumpHolder,
  getActiveSeats,
  getEffectiveDeckSize,
  getEligibleThrowInSeats,
  getLegalAttackCards,
  getLegalTransferCards,
  getMaxCardsForBout,
  getNextActiveSeatAfter,
  getNextValidDefenderAfter,
  getSeatsForConfig,
  getTeamForSeat,
  getUndefendedIndices,
  sortDurakHand,
} from './rules';
import { DurakPlayerCount, DurakSettings, DurakState, DurakTeam, Seat } from './types';

function emptyHands(): Record<Seat, Card[]> {
  return { 0: [], 1: [], 2: [], 3: [], 4: [] };
}

function findNextThrowInActor(
  state: DurakState,
  passedSeats: readonly Seat[]
): Seat | null {
  if (state.table.length >= state.boutCardLimit) return null;
  const eligible = getEligibleThrowInSeats(state);
  for (const seat of eligible) {
    if (passedSeats.includes(seat)) continue;
    if (state.hands[state.defenderSeat].length === 0 && !state.defenderTaking) {
      return null;
    }
    return seat;
  }
  return null;
}

export function createNewDurakGame(
  settingsPatch: Partial<DurakSettings> = {},
  rng: () => number = Math.random,
  carrySession?: {
    sessionWins: number;
    sessionLosses: number;
    sessionDraws: number;
    previousLoser?: Seat | null;
  }
): DurakState {
  const mergedRaw: DurakSettings = {
    ...DEFAULT_DURAK_SETTINGS,
    ...settingsPatch,
    aiSeatDifficulties: {
      ...DEFAULT_DURAK_SETTINGS.aiSeatDifficulties,
      ...(settingsPatch.aiSeatDifficulties ?? {}),
    },
  };

  const effectivePlayerCount: DurakPlayerCount =
    mergedRaw.gameFormat === 'teams2v2' ? 4 : mergedRaw.playerCount;
  const effectiveDeckSize = getEffectiveDeckSize(
    mergedRaw.deckSize,
    effectivePlayerCount
  );

  const settings: DurakSettings = {
    ...mergedRaw,
    playerCount: effectivePlayerCount,
    deckSize: effectiveDeckSize,
  };

  const seats = getSeatsForConfig(settings.gameFormat, effectivePlayerCount);
  const deck = shuffleDeck(createStandardDeck(effectiveDeckSize), rng);
  const hands = emptyHands();

  // Deal 6 cards to each player
  let cursor = 0;
  for (const seat of seats) {
    hands[seat] = deck.slice(cursor, cursor + 6);
    cursor += 6;
  }

  const remaining = deck.slice(cursor);
  const trumpCard =
    remaining.length > 0 ? remaining[remaining.length - 1] : deck[deck.length - 1];
  const trumpSuit = trumpCard.suit;

  for (const seat of seats) {
    hands[seat] = sortDurakHand(hands[seat], trumpSuit);
  }

  // First attacker: lowest trump on Game 1, or player before previous loser in series
  let attackerSeat: Seat;
  if (
    carrySession?.previousLoser !== undefined &&
    carrySession.previousLoser !== null &&
    seats.includes(carrySession.previousLoser)
  ) {
    const loserIdx = seats.indexOf(carrySession.previousLoser);
    attackerSeat = seats[(loserIdx - 1 + seats.length) % seats.length];
  } else {
    attackerSeat = findLowestTrumpHolder(seats, hands, trumpSuit);
  }

  const defenderSeat =
    getNextValidDefenderAfter(settings.gameFormat, seats, hands, attackerSeat) ??
    seats[0];
  const maxCards = getMaxCardsForBout(false, settings.firstBoutLimitFive);
  const boutCardLimit = Math.min(maxCards, hands[defenderSeat].length);

  return {
    phase: 'attack',
    gameFormat: settings.gameFormat,
    playerCount: effectivePlayerCount,
    seats,
    deck: remaining,
    trumpCard: remaining.length > 0 ? trumpCard : null,
    trumpSuit,
    discardPile: [],
    hands,
    table: [],
    attackerSeat,
    defenderSeat,
    activeActorSeat: attackerSeat,
    passedSeats: [],
    boutCardLimit,
    defenderTaking: false,
    hadFirstDiscard: false,
    boutNumber: 1,
    lastBoutResult: null,
    finishedOrder: [],
    loserSeat: null,
    loserTeam: null,
    sessionWins: carrySession?.sessionWins ?? 0,
    sessionLosses: carrySession?.sessionLosses ?? 0,
    sessionDraws: carrySession?.sessionDraws ?? 0,
    settings,
  };
}

export function playAttackCard(
  state: DurakState,
  seat: Seat,
  cardId: string
): DurakState {
  if (state.phase !== 'attack' && state.phase !== 'throwInAfterTake') {
    return state;
  }
  if (state.activeActorSeat !== seat) {
    return state;
  }

  const legal = getLegalAttackCards(state, seat);
  const card = legal.find((c) => c.id === cardId);
  if (!card) return state;

  const nextHands: Record<Seat, Card[]> = {
    ...state.hands,
    [seat]: state.hands[seat].filter((c) => c.id !== cardId),
  };
  const nextTable = [
    ...state.table,
    { attack: card, defense: null, attackedBy: seat },
  ];

  if (state.phase === 'throwInAfterTake') {
    const intermediate: DurakState = {
      ...state,
      hands: nextHands,
      table: nextTable,
      passedSeats: [],
    };
    const nextActor = findNextThrowInActor(intermediate, []);
    if (nextActor === null || nextTable.length >= state.boutCardLimit) {
      return {
        ...intermediate,
        phase: 'boutComplete',
        lastBoutResult: 'taken',
      };
    }
    return {
      ...intermediate,
      activeActorSeat: nextActor,
    };
  }

  return {
    ...state,
    phase: 'defend',
    hands: nextHands,
    table: nextTable,
    activeActorSeat: state.defenderSeat,
    passedSeats: [],
  };
}

export function playDefenseCard(
  state: DurakState,
  targetIndex: number,
  cardId: string
): DurakState {
  if (state.phase !== 'defend') return state;
  const pair = state.table[targetIndex];
  if (!pair || pair.defense !== null) return state;

  const defSeat = state.defenderSeat;
  const card = state.hands[defSeat].find((c) => c.id === cardId);
  if (!card) return state;
  if (!canBeatCard(pair.attack, card, state.trumpSuit)) return state;

  const nextHands: Record<Seat, Card[]> = {
    ...state.hands,
    [defSeat]: state.hands[defSeat].filter((c) => c.id !== cardId),
  };
  const nextTable = state.table.map((p, idx) =>
    idx === targetIndex ? { ...p, defense: card } : p
  );

  if (getUndefendedIndices(nextTable).length > 0) {
    return {
      ...state,
      hands: nextHands,
      table: nextTable,
    };
  }

  const updated: DurakState = {
    ...state,
    hands: nextHands,
    table: nextTable,
    passedSeats: [],
  };

  if (
    nextTable.length >= state.boutCardLimit ||
    nextHands[defSeat].length === 0
  ) {
    return {
      ...updated,
      phase: 'boutComplete',
      lastBoutResult: 'beaten',
    };
  }

  const nextActor = findNextThrowInActor(updated, []);
  if (nextActor === null) {
    return {
      ...updated,
      phase: 'boutComplete',
      lastBoutResult: 'beaten',
    };
  }

  return {
    ...updated,
    phase: 'attack',
    activeActorSeat: nextActor,
  };
}

/**
 * Perevodnoy (Переводной) transfer — works in both FFA (2–5P) and 2v2 Teams!
 */
export function transferAttack(state: DurakState, cardId: string): DurakState {
  const legal = getLegalTransferCards(state);
  const card = legal.find((c) => c.id === cardId);
  if (!card) return state;

  const prevDef = state.defenderSeat;
  const nextDef = getNextValidDefenderAfter(
    state.gameFormat,
    state.seats,
    state.hands,
    prevDef
  );
  if (nextDef === null || nextDef === prevDef) return state;

  const nextHands: Record<Seat, Card[]> = {
    ...state.hands,
    [prevDef]: state.hands[prevDef].filter((c) => c.id !== cardId),
  };
  const nextTable = [
    ...state.table,
    { attack: card, defense: null, attackedBy: prevDef },
  ];

  const maxCards = getMaxCardsForBout(
    state.hadFirstDiscard,
    state.settings.firstBoutLimitFive
  );
  const nextLimit = Math.min(maxCards, nextHands[nextDef].length);

  return {
    ...state,
    phase: 'defend',
    hands: nextHands,
    table: nextTable,
    attackerSeat: prevDef,
    defenderSeat: nextDef,
    activeActorSeat: nextDef,
    boutCardLimit: nextLimit,
    passedSeats: [],
  };
}

export function declareTake(state: DurakState): DurakState {
  if (state.phase !== 'defend') return state;
  if (state.table.length === 0) return state;

  const takingState: DurakState = {
    ...state,
    defenderTaking: true,
    passedSeats: [],
  };

  const canAnyoneThrowIn =
    takingState.table.length < takingState.boutCardLimit &&
    getEligibleThrowInSeats(takingState).some(
      (seat) => getLegalAttackCards(takingState, seat).length > 0
    );

  if (!canAnyoneThrowIn) {
    return {
      ...takingState,
      phase: 'boutComplete',
      lastBoutResult: 'taken',
    };
  }

  const nextActor = findNextThrowInActor(takingState, []);
  if (nextActor === null) {
    return {
      ...takingState,
      phase: 'boutComplete',
      lastBoutResult: 'taken',
    };
  }

  return {
    ...takingState,
    phase: 'throwInAfterTake',
    activeActorSeat: nextActor,
  };
}

export function passThrowIn(state: DurakState, seat: Seat): DurakState {
  if (state.phase !== 'attack' && state.phase !== 'throwInAfterTake') {
    return state;
  }
  if (state.table.length === 0) return state;
  if (state.activeActorSeat !== seat) return state;

  const nextPassed = state.passedSeats.includes(seat)
    ? state.passedSeats
    : [...state.passedSeats, seat];

  const nextActor = findNextThrowInActor(state, nextPassed);
  if (nextActor === null) {
    return {
      ...state,
      phase: 'boutComplete',
      passedSeats: nextPassed,
      lastBoutResult: state.defenderTaking ? 'taken' : 'beaten',
    };
  }

  return {
    ...state,
    passedSeats: nextPassed,
    activeActorSeat: nextActor,
  };
}

export function collectBout(state: DurakState): DurakState {
  if (state.phase !== 'boutComplete' || !state.lastBoutResult) {
    return state;
  }

  const allTableCards: Card[] = [];
  for (const p of state.table) {
    allTableCards.push(p.attack);
    if (p.defense) allTableCards.push(p.defense);
  }

  const nextHands: Record<Seat, Card[]> = {
    0: [...state.hands[0]],
    1: [...state.hands[1]],
    2: [...state.hands[2]],
    3: [...state.hands[3]],
    4: [...state.hands[4]],
  };

  let nextDiscard = state.discardPile;
  let nextHadFirstDiscard = state.hadFirstDiscard;

  if (state.lastBoutResult === 'beaten') {
    nextDiscard = [...state.discardPile, ...allTableCards];
    nextHadFirstDiscard = true;
  } else {
    nextHands[state.defenderSeat] = [
      ...nextHands[state.defenderSeat],
      ...allTableCards,
    ];
  }

  // Official Durak draw order: primary attacker first, other attackers clockwise, defender LAST
  const drawOrder: Seat[] = [];
  const startIdx = state.seats.indexOf(state.attackerSeat);
  for (let offset = 0; offset < state.seats.length; offset++) {
    const s = state.seats[(startIdx + offset) % state.seats.length];
    if (s !== state.defenderSeat) drawOrder.push(s);
  }
  drawOrder.push(state.defenderSeat);

  const deckCopy = [...state.deck];
  for (const seat of drawOrder) {
    while (nextHands[seat].length < 6 && deckCopy.length > 0) {
      const drawn = deckCopy.shift()!;
      nextHands[seat].push(drawn);
    }
  }

  for (const seat of state.seats) {
    nextHands[seat] = sortDurakHand(nextHands[seat], state.trumpSuit);
  }

  const nextTrumpCard = deckCopy.length > 0 ? state.trumpCard : null;

  const nextFinishedOrder = [...state.finishedOrder];
  if (deckCopy.length === 0) {
    for (const seat of drawOrder) {
      if (nextHands[seat].length === 0 && !nextFinishedOrder.includes(seat)) {
        nextFinishedOrder.push(seat);
      }
    }
  }

  const remainingActive = getActiveSeats({ seats: state.seats, hands: nextHands });

  // Game Over checks
  if (deckCopy.length === 0) {
    if (state.gameFormat === 'teams2v2') {
      const teamAActive = remainingActive.filter((s) => getTeamForSeat(s) === 'A');
      const teamBActive = remainingActive.filter((s) => getTeamForSeat(s) === 'B');
      if (teamAActive.length === 0 || teamBActive.length === 0) {
        const isDraw = teamAActive.length === 0 && teamBActive.length === 0;
        const loserTeam: DurakTeam | null = isDraw
          ? null
          : teamAActive.length > 0
            ? 'A'
            : 'B';
        const loserSeat: Seat | null = isDraw
          ? null
          : loserTeam === 'A'
            ? teamAActive[0]
            : teamBActive[0];
        const playerWon = loserTeam === 'B';
        const playerLost = loserTeam === 'A';

        return {
          ...state,
          phase: 'gameOver',
          deck: deckCopy,
          trumpCard: nextTrumpCard,
          discardPile: nextDiscard,
          hands: nextHands,
          table: [],
          passedSeats: [],
          defenderTaking: false,
          hadFirstDiscard: nextHadFirstDiscard,
          finishedOrder: nextFinishedOrder,
          loserSeat,
          loserTeam,
          sessionWins: state.sessionWins + (playerWon ? 1 : 0),
          sessionLosses: state.sessionLosses + (playerLost ? 1 : 0),
          sessionDraws: state.sessionDraws + (isDraw ? 1 : 0),
        };
      }
    } else if (remainingActive.length <= 1) {
      const loserSeat = remainingActive.length === 1 ? remainingActive[0] : null;
      const isDraw = loserSeat === null;
      const playerLost = loserSeat === 0;
      const playerWon = !isDraw && !playerLost;

      return {
        ...state,
        phase: 'gameOver',
        deck: deckCopy,
        trumpCard: nextTrumpCard,
        discardPile: nextDiscard,
        hands: nextHands,
        table: [],
        passedSeats: [],
        defenderTaking: false,
        hadFirstDiscard: nextHadFirstDiscard,
        finishedOrder: nextFinishedOrder,
        loserSeat,
        loserTeam: null,
        sessionWins: state.sessionWins + (playerWon ? 1 : 0),
        sessionLosses: state.sessionLosses + (playerLost ? 1 : 0),
        sessionDraws: state.sessionDraws + (isDraw ? 1 : 0),
      };
    }
  }

  // Next attacker & defender
  let nextAttacker: Seat;
  if (state.lastBoutResult === 'beaten' && nextHands[state.defenderSeat].length > 0) {
    nextAttacker = state.defenderSeat;
  } else if (state.lastBoutResult === 'beaten' && state.gameFormat === 'teams2v2') {
    // Defender beat and went out -> defender's remaining partner attacks next if active!
    const partner = remainingActive.find((s) =>
      areTeammates('teams2v2', s, state.defenderSeat)
    );
    nextAttacker =
      partner ??
      getNextActiveSeatAfter(state.seats, nextHands, state.defenderSeat) ??
      remainingActive[0];
  } else {
    nextAttacker =
      getNextActiveSeatAfter(state.seats, nextHands, state.defenderSeat) ??
      remainingActive[0];
  }

  const nextDefender =
    getNextValidDefenderAfter(
      state.gameFormat,
      state.seats,
      nextHands,
      nextAttacker
    ) ?? remainingActive[0];

  const maxCards = getMaxCardsForBout(
    nextHadFirstDiscard,
    state.settings.firstBoutLimitFive
  );
  const nextLimit = Math.min(maxCards, nextHands[nextDefender].length);

  return {
    ...state,
    phase: 'attack',
    deck: deckCopy,
    trumpCard: nextTrumpCard,
    discardPile: nextDiscard,
    hands: nextHands,
    table: [],
    attackerSeat: nextAttacker,
    defenderSeat: nextDefender,
    activeActorSeat: nextAttacker,
    passedSeats: [],
    boutCardLimit: nextLimit,
    defenderTaking: false,
    hadFirstDiscard: nextHadFirstDiscard,
    boutNumber: state.boutNumber + 1,
    lastBoutResult: null,
    finishedOrder: nextFinishedOrder,
  };
}

export function updateDurakSettings(
  state: DurakState,
  patch: Partial<DurakSettings>
): DurakState {
  const nextAiSeats = patch.aiSeatDifficulties
    ? { ...state.settings.aiSeatDifficulties, ...patch.aiSeatDifficulties }
    : patch.aiDifficulty && patch.aiDifficulty !== state.settings.aiDifficulty
      ? {
          1: patch.aiDifficulty,
          2: patch.aiDifficulty,
          3: patch.aiDifficulty,
          4: patch.aiDifficulty,
        }
      : state.settings.aiSeatDifficulties;

  const nextSettings: DurakSettings = {
    ...state.settings,
    ...patch,
    aiSeatDifficulties: nextAiSeats,
  };

  // Apply 5 vs 6 before Бито change live immediately for current bout if not yet past limit
  let nextLimit = state.boutCardLimit;
  if (patch.firstBoutLimitFive !== undefined && !state.hadFirstDiscard) {
    const maxCards = getMaxCardsForBout(false, patch.firstBoutLimitFive);
    const defMax = state.hands[state.defenderSeat].length + state.table.length;
    nextLimit = Math.max(state.table.length, Math.min(maxCards, defMax));
  }

  return {
    ...state,
    boutCardLimit: nextLimit,
    settings: nextSettings,
  };
}
