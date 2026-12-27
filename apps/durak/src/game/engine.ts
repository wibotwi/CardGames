import {
  Card,
  createStandardDeck,
  shuffleDeck,
} from '@card-games/core';
import {
  canBeatCard,
  DEFAULT_DURAK_SETTINGS,
  findLowestTrumpHolder,
  getActiveSeats,
  getEligibleThrowInSeats,
  getLegalAttackCards,
  getLegalTransferCards,
  getMaxCardsForBout,
  getNextActiveSeatAfter,
  getSeatsForCount,
  getUndefendedIndices,
  sortDurakHand,
} from './rules';
import { DurakSettings, DurakState, Seat } from './types';

function emptyHands(): Record<Seat, Card[]> {
  return { 0: [], 1: [], 2: [], 3: [] };
}

function findNextThrowInActor(
  state: DurakState,
  passedSeats: readonly Seat[]
): Seat | null {
  if (state.table.length >= state.boutCardLimit) return null;
  const eligible = getEligibleThrowInSeats(state);
  for (const seat of eligible) {
    if (passedSeats.includes(seat)) continue;
    // If defender already has 0 cards, no more cards can be thrown in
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
  const settings: DurakSettings = {
    ...DEFAULT_DURAK_SETTINGS,
    ...settingsPatch,
    aiSeatDifficulties: {
      ...DEFAULT_DURAK_SETTINGS.aiSeatDifficulties,
      ...(settingsPatch.aiSeatDifficulties ?? {}),
    },
  };

  const seats = getSeatsForCount(settings.playerCount);
  const deck = shuffleDeck(createStandardDeck(settings.deckSize), rng);
  const hands = emptyHands();

  // Deal 6 cards to each player
  let cursor = 0;
  for (const seat of seats) {
    hands[seat] = deck.slice(cursor, cursor + 6);
    cursor += 6;
  }

  const remaining = deck.slice(cursor);
  // Bottom card is revealed face-up as trump (last card drawn). If deck exhausted on deal (e.g. 4p + 24 cards), last dealt card sets trump.
  const trumpCard = remaining.length > 0 ? remaining[remaining.length - 1] : deck[deck.length - 1];
  const trumpSuit = trumpCard.suit;

  for (const seat of seats) {
    hands[seat] = sortDurakHand(hands[seat], trumpSuit);
  }

  // First attacker: classic rule is lowest trump on Game 1, or player under previous Durak if carried
  let attackerSeat: Seat;
  if (
    carrySession?.previousLoser !== undefined &&
    carrySession.previousLoser !== null &&
    seats.includes(carrySession.previousLoser)
  ) {
    // Player right before the previous Durak attacks the previous Durak!
    const loserIdx = seats.indexOf(carrySession.previousLoser);
    attackerSeat = seats[(loserIdx - 1 + seats.length) % seats.length];
  } else {
    attackerSeat = findLowestTrumpHolder(seats, hands, trumpSuit);
  }

  const defenderSeat = getNextActiveSeatAfter(seats, hands, attackerSeat) ?? seats[0];
  const maxCards = getMaxCardsForBout(false, settings.firstBoutLimitFive);
  const boutCardLimit = Math.min(maxCards, hands[defenderSeat].length);

  return {
    phase: 'attack',
    playerCount: settings.playerCount,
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
    sessionWins: carrySession?.sessionWins ?? 0,
    sessionLosses: carrySession?.sessionLosses ?? 0,
    sessionDraws: carrySession?.sessionDraws ?? 0,
    settings,
  };
}

/**
 * Plays an attacking or throw-in card from `seat`'s hand onto the table.
 */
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

  // If defender is taking cards, stay in throwInAfterTake until limit or all attackers pass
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

  // Normal attack / throw-in -> defender must respond
  return {
    ...state,
    phase: 'defend',
    hands: nextHands,
    table: nextTable,
    activeActorSeat: state.defenderSeat,
    passedSeats: [],
  };
}

/**
 * Defender beats `table[targetIndex].attack` with `cardId`.
 */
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

  // If more undefended cards remain (e.g., after a transfer), stay in defend phase
  if (getUndefendedIndices(nextTable).length > 0) {
    return {
      ...state,
      hands: nextHands,
      table: nextTable,
    };
  }

  // All attack cards on table are beaten!
  const updated: DurakState = {
    ...state,
    hands: nextHands,
    table: nextTable,
    passedSeats: [],
  };

  // End bout immediately if bout limit reached or defender ran out of cards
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
 * Perevodnoy (Переводной) transfer: defender plays a matching-rank card onto the table,
 * passing the entire attack clockwise to the next active player!
 */
export function transferAttack(state: DurakState, cardId: string): DurakState {
  const legal = getLegalTransferCards(state);
  const card = legal.find((c) => c.id === cardId);
  if (!card) return state;

  const prevDef = state.defenderSeat;
  const nextDef = getNextActiveSeatAfter(state.seats, state.hands, prevDef);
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

/**
 * Defender declares "Take" («Взять»). Eligible attackers may still throw in matching cards
 * up to `boutCardLimit` before the defender sweeps the table into their hand.
 */
export function declareTake(state: DurakState): DurakState {
  if (state.phase !== 'defend') return state;
  if (state.table.length === 0) return state;

  const takingState: DurakState = {
    ...state,
    defenderTaking: true,
    passedSeats: [],
  };

  // Can any attacker throw in more cards?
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

/**
 * Active attacker chooses not to throw in more cards («Бито» / «Отпустить» / «Пасс»).
 */
export function passThrowIn(state: DurakState, seat: Seat): DurakState {
  if (state.phase !== 'attack' && state.phase !== 'throwInAfterTake') {
    return state;
  }
  if (state.table.length === 0) return state; // Opening attacker cannot pass empty table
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

/**
 * Finishes the completed bout:
 * 1. Moves table cards to discardPile (beaten) or defender's hand (taken).
 * 2. Refills hands up to 6 in official order: attacker -> other attackers clockwise -> defender last.
 * 3. Checks for winners / game over (last player with cards is Durak; 0 players left = Draw).
 * 4. Sets up next bout's attacker & defender.
 */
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

  // Record newly finished players (only meaningful once deck is empty)
  const nextFinishedOrder = [...state.finishedOrder];
  if (deckCopy.length === 0) {
    for (const seat of drawOrder) {
      if (nextHands[seat].length === 0 && !nextFinishedOrder.includes(seat)) {
        nextFinishedOrder.push(seat);
      }
    }
  }

  const remainingActive = getActiveSeats({ seats: state.seats, hands: nextHands });

  // Game Over check: 0 active = Draw, 1 active = Durak (loser)
  if (deckCopy.length === 0 && remainingActive.length <= 1) {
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
      sessionWins: state.sessionWins + (playerWon ? 1 : 0),
      sessionLosses: state.sessionLosses + (playerLost ? 1 : 0),
      sessionDraws: state.sessionDraws + (isDraw ? 1 : 0),
    };
  }

  // Next attacker & defender
  let nextAttacker: Seat;
  if (state.lastBoutResult === 'beaten' && nextHands[state.defenderSeat].length > 0) {
    nextAttacker = state.defenderSeat;
  } else {
    nextAttacker =
      getNextActiveSeatAfter(state.seats, nextHands, state.defenderSeat) ??
      remainingActive[0];
  }
  const nextDefender =
    getNextActiveSeatAfter(state.seats, nextHands, nextAttacker) ??
    remainingActive[0];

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
        }
      : state.settings.aiSeatDifficulties;

  return {
    ...state,
    settings: {
      ...state.settings,
      ...patch,
      aiSeatDifficulties: nextAiSeats,
    },
  };
}
