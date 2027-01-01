import {
  Card,
  createStandardDeck,
  shuffleDeck,
} from '@card-games/core';
import {
  areTeammates,
  canBeatCard,
  canRevertDefense,
  DEFAULT_DURAK_SETTINGS,
  findLowestTrumpHolder,
  getActiveAttackerDefendFollowUpCards,
  getActiveSeats,
  getEffectiveDeckSize,
  getEligibleThrowInSeats,
  getLegalAttackCards,
  getLegalTransferCards,
  getMaxCardsForBout,
  getNextActiveSeatAfter,
  getNextValidDefenderAfter,
  getOutOfTurnOpeningThrowInCards,
  getSeatsForConfig,
  getTeamForSeat,
  getUndefendedIndices,
  sortDurakHand,
} from './rules';
import { DurakPlayerCount, DurakSettings, DurakState, DurakTeam, Seat } from './types';

function emptyHands(): Record<Seat, Card[]> {
  return { 0: [], 1: [], 2: [], 3: [], 4: [] };
}

function emptyDurakCounts(): Record<Seat, number> {
  return { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0 };
}

function findNextThrowInActor(
  state: DurakState,
  passedSeats: readonly Seat[]
): Seat | null {
  if (state.table.length >= state.boutCardLimit) return null;
  if (state.hands[state.defenderSeat].length === 0 && !state.defenderTaking) {
    return null;
  }
  const eligible = getEligibleThrowInSeats(state);
  if (eligible.length === 0) return null;

  const owner = state.throwInOwnerSeat ?? state.attackerSeat;
  let startIdx = eligible.indexOf(owner);
  if (startIdx === -1) {
    const ownerTableIdx = state.seats.indexOf(owner);
    if (ownerTableIdx !== -1) {
      for (let offset = 1; offset <= state.seats.length; offset++) {
        const candidate =
          state.seats[(ownerTableIdx + offset) % state.seats.length];
        const idx = eligible.indexOf(candidate);
        if (idx !== -1) {
          startIdx = idx;
          break;
        }
      }
    }
    if (startIdx === -1) startIdx = 0;
  }

  for (let i = 0; i < eligible.length; i++) {
    const seat = eligible[(startIdx + i) % eligible.length];
    if (passedSeats.includes(seat)) continue;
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
    sessionDurakCounts?: Record<Seat, number>;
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
    throwInOwnerSeat: attackerSeat,
    activeActorSeat: attackerSeat,
    passedSeats: [],
    deferredSeats: [],
    boutCardLimit,
    defenderTaking: false,
    hadFirstDiscard: false,
    boutNumber: 1,
    lastBoutResult: null,
    lastAction: null,
    defenseUndoStack: [],
    finishedOrder: [],
    loserSeat: null,
    loserTeam: null,
    sessionWins: carrySession?.sessionWins ?? 0,
    sessionLosses: carrySession?.sessionLosses ?? 0,
    sessionDraws: carrySession?.sessionDraws ?? 0,
    sessionDurakCounts: {
      ...emptyDurakCounts(),
      ...(carrySession?.sessionDurakCounts ?? {}),
    },
    settings,
  };
}

export function playAttackCard(
  state: DurakState,
  seat: Seat,
  cardId: string
): DurakState {
  const isOnTurn =
    (state.phase === 'attack' || state.phase === 'throwInAfterTake') &&
    state.activeActorSeat === seat;

  let card: Card | undefined;
  if (isOnTurn) {
    const legal = getLegalAttackCards(state, seat);
    card = legal.find((c) => c.id === cardId);
  } else {
    // Active floor owner can keep piling on any table-rank card during 'defend' without waiting for animations,
    // and any eligible attacker can throw in the bout's opening rank («заходная») at any time.
    const followUpLegal = getActiveAttackerDefendFollowUpCards(state, seat);
    card = followUpLegal.find((c) => c.id === cardId);
    if (!card) {
      const openingLegal = getOutOfTurnOpeningThrowInCards(state, seat);
      card = openingLegal.find((c) => c.id === cardId);
    }
  }
  if (!card) return state;

  const nextHands: Record<Seat, Card[]> = {
    ...state.hands,
    [seat]: state.hands[seat].filter((c) => c.id !== cardId),
  };
  const nextTable = [
    ...state.table,
    { attack: card, defense: null, attackedBy: seat, defendedBy: null },
  ];
  const lastAction = {
    seq: (state.lastAction?.seq ?? 0) + 1,
    seat,
    type: (state.table.length === 0 ? 'attack' : 'throwIn') as 'attack' | 'throwIn',
    card,
  };

  // On-turn play keeps throw-in ownership on `seat`; out-of-turn opening-rank throw-in preserves the current floor owner.
  const nextOwner: Seat = isOnTurn
    ? seat
    : (state.throwInOwnerSeat ?? state.attackerSeat);

  if (state.phase === 'throwInAfterTake') {
    const preservedPassed = state.passedSeats.filter((s) => s !== seat);
    const intermediate: DurakState = {
      ...state,
      hands: nextHands,
      table: nextTable,
      throwInOwnerSeat: nextOwner,
      passedSeats: preservedPassed,
      deferredSeats: [],
      defenseUndoStack: [],
      lastAction,
    };
    if (nextTable.length >= state.boutCardLimit) {
      return {
        ...intermediate,
        phase: 'boutComplete',
        lastBoutResult: 'taken',
      };
    }
    const nextActor = findNextThrowInActor(intermediate, preservedPassed);
    if (nextActor === null) {
      return {
        ...intermediate,
        phase: 'boutComplete',
        lastBoutResult: 'taken',
      };
    }
    return {
      ...intermediate,
      throwInOwnerSeat: nextActor,
      activeActorSeat: nextActor,
    };
  }

  return {
    ...state,
    phase: 'defend',
    hands: nextHands,
    table: nextTable,
    throwInOwnerSeat: nextOwner,
    activeActorSeat: state.defenderSeat,
    passedSeats: [],
    deferredSeats: [],
    defenseUndoStack: [],
    lastAction,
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
    idx === targetIndex ? { ...p, defense: card, defendedBy: defSeat } : p
  );
  const lastAction = {
    seq: (state.lastAction?.seq ?? 0) + 1,
    seat: defSeat,
    type: 'defend' as const,
    card,
  };

  if (getUndefendedIndices(nextTable).length > 0) {
    return {
      ...state,
      hands: nextHands,
      table: nextTable,
      defenseUndoStack: [...(state.defenseUndoStack ?? []), targetIndex],
      lastAction,
    };
  }

  const updated: DurakState = {
    ...state,
    hands: nextHands,
    table: nextTable,
    passedSeats: [],
    deferredSeats: [],
    defenseUndoStack: [],
    lastAction,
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
    throwInOwnerSeat: nextActor,
    activeActorSeat: nextActor,
  };
}

/**
 * Reverts the most recent defense card placed during the current uninterrupted `defend` phase,
 * returning it to the defender's hand and uncovering the attack card it beat.
 */
export function revertLastDefenseCard(state: DurakState): DurakState {
  if (!canRevertDefense(state)) return state;

  const stack = state.defenseUndoStack ?? [];
  const lastIdx = stack[stack.length - 1];
  const pair = state.table[lastIdx];
  if (!pair || !pair.defense) return state;

  const defSeat = state.defenderSeat;
  const returnedCard = pair.defense;
  const nextHands: Record<Seat, Card[]> = {
    ...state.hands,
    [defSeat]: sortDurakHand(
      [...state.hands[defSeat], returnedCard],
      state.trumpSuit,
      state.settings.handSortMode ?? 'suit',
      state.settings.valueSortTrumps ?? 'left'
    ),
  };
  const nextTable = state.table.map((p, idx) =>
    idx === lastIdx ? { ...p, defense: null, defendedBy: null } : p
  );

  return {
    ...state,
    hands: nextHands,
    table: nextTable,
    defenseUndoStack: stack.slice(0, -1),
    lastAction: null,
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
    {
      attack: card,
      defense: null,
      attackedBy: prevDef,
      defendedBy: null,
      isTransfer: true,
    },
  ];
  const lastAction = {
    seq: (state.lastAction?.seq ?? 0) + 1,
    seat: prevDef,
    type: 'transfer' as const,
    card,
  };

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
    throwInOwnerSeat: prevDef,
    activeActorSeat: nextDef,
    boutCardLimit: nextLimit,
    passedSeats: [],
    deferredSeats: [],
    defenseUndoStack: [],
    lastAction,
  };
}

export function declareTake(state: DurakState): DurakState {
  if (state.phase !== 'defend') return state;
  if (state.table.length === 0) return state;

  const takingState: DurakState = {
    ...state,
    defenderTaking: true,
    passedSeats: [],
    deferredSeats: [],
    defenseUndoStack: [],
    lastAction: {
      seq: (state.lastAction?.seq ?? 0) + 1,
      seat: state.defenderSeat,
      type: 'take',
    },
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
    throwInOwnerSeat: nextActor,
    activeActorSeat: nextActor,
  };
}

export function passThrowIn(
  state: DurakState,
  seat: Seat,
  allowDefer = false
): DurakState {
  if (state.phase !== 'attack' && state.phase !== 'throwInAfterTake') {
    return state;
  }
  if (state.table.length === 0) return state;
  if (state.activeActorSeat !== seat) return state;

  const nextPassed = state.passedSeats.includes(seat)
    ? state.passedSeats
    : [...state.passedSeats, seat];
  const prevDeferred = state.deferredSeats ?? [];
  const hadLegalCards = getLegalAttackCards(state, seat).length > 0;
  const lastAction = {
    seq: (state.lastAction?.seq ?? 0) + 1,
    seat,
    type: 'pass' as const,
    hadLegalCards,
  };

  const nextActor = findNextThrowInActor(state, nextPassed);
  if (nextActor !== null) {
    const shouldDefer =
      allowDefer && hadLegalCards && !prevDeferred.includes(seat);
    const nextDeferred = shouldDefer ? [...prevDeferred, seat] : prevDeferred;
    return {
      ...state,
      passedSeats: nextPassed,
      deferredSeats: nextDeferred,
      throwInOwnerSeat: nextActor,
      activeActorSeat: nextActor,
      lastAction,
    };
  }

  // Everyone else has passed: grant one final second chance to a seat that deferred
  // while holding legal cards (so they can still play a big card if partner/others passed)
  const canStillThrowIn =
    state.table.length < state.boutCardLimit &&
    (state.defenderTaking || state.hands[state.defenderSeat].length > 0);
  const secondChanceSeat = canStillThrowIn
    ? prevDeferred.find(
        (s) => s !== seat && getLegalAttackCards(state, s).length > 0
      ) ?? null
    : null;

  if (secondChanceSeat !== null) {
    return {
      ...state,
      passedSeats: nextPassed.filter((s) => s !== secondChanceSeat),
      deferredSeats: prevDeferred,
      throwInOwnerSeat: secondChanceSeat,
      activeActorSeat: secondChanceSeat,
      lastAction,
    };
  }

  return {
    ...state,
    phase: 'boutComplete',
    passedSeats: nextPassed,
    deferredSeats: [],
    lastBoutResult: state.defenderTaking ? 'taken' : 'beaten',
    lastAction,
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
          deferredSeats: [],
          defenderTaking: false,
          hadFirstDiscard: nextHadFirstDiscard,
          lastAction: null,
          defenseUndoStack: [],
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
      const prevDurakCounts: Record<Seat, number> = {
        ...emptyDurakCounts(),
        ...(state.sessionDurakCounts ?? {}),
      };
      const nextDurakCounts: Record<Seat, number> =
        loserSeat !== null
          ? {
              ...prevDurakCounts,
              [loserSeat]: prevDurakCounts[loserSeat] + 1,
            }
          : prevDurakCounts;

      return {
        ...state,
        phase: 'gameOver',
        deck: deckCopy,
        trumpCard: nextTrumpCard,
        discardPile: nextDiscard,
        hands: nextHands,
        table: [],
        passedSeats: [],
        deferredSeats: [],
        defenderTaking: false,
        hadFirstDiscard: nextHadFirstDiscard,
        lastAction: null,
        defenseUndoStack: [],
        finishedOrder: nextFinishedOrder,
        loserSeat,
        loserTeam: null,
        sessionWins: state.sessionWins + (playerWon ? 1 : 0),
        sessionLosses: state.sessionLosses + (playerLost ? 1 : 0),
        sessionDraws: state.sessionDraws + (isDraw ? 1 : 0),
        sessionDurakCounts: nextDurakCounts,
      };
    }
  }

  // Next attacker & defender
  let nextAttacker: Seat;
  let nextDefender: Seat;

  if (state.gameFormat === 'teams2v2') {
    const defIdx = state.seats.indexOf(state.defenderSeat);
    // On 'beaten', the defending team takes over from defender's slot.
    // On 'taken', defender skips and the attacking team keeps the turn from the slot clockwise after defender.
    // If the player in that slot already went out, their remaining teammate steps in for them
    // and attacks the next active opponent clockwise after that slot!
    const attackSlotSeat: Seat =
      state.lastBoutResult === 'beaten'
        ? state.defenderSeat
        : state.seats[(defIdx + 1) % state.seats.length];

    if (nextHands[attackSlotSeat].length > 0) {
      nextAttacker = attackSlotSeat;
    } else {
      const teammate = remainingActive.find((s) =>
        areTeammates('teams2v2', s, attackSlotSeat)
      );
      nextAttacker =
        teammate ??
        getNextActiveSeatAfter(state.seats, nextHands, attackSlotSeat) ??
        remainingActive[0];
    }

    nextDefender =
      getNextValidDefenderAfter(
        'teams2v2',
        state.seats,
        nextHands,
        attackSlotSeat
      ) ?? remainingActive[0];
  } else {
    if (
      state.lastBoutResult === 'beaten' &&
      nextHands[state.defenderSeat].length > 0
    ) {
      nextAttacker = state.defenderSeat;
    } else {
      nextAttacker =
        getNextActiveSeatAfter(state.seats, nextHands, state.defenderSeat) ??
        remainingActive[0];
    }

    nextDefender =
      getNextValidDefenderAfter(
        state.gameFormat,
        state.seats,
        nextHands,
        nextAttacker
      ) ?? remainingActive[0];
  }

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
    throwInOwnerSeat: nextAttacker,
    activeActorSeat: nextAttacker,
    passedSeats: [],
    deferredSeats: [],
    boutCardLimit: nextLimit,
    defenderTaking: false,
    hadFirstDiscard: nextHadFirstDiscard,
    boutNumber: state.boutNumber + 1,
    lastBoutResult: null,
    lastAction: null,
    defenseUndoStack: [],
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
