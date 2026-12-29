import { describe, expect, it } from 'vitest';
import { createCard, createStandardDeck } from '@card-games/core';
import { chooseAiBid, chooseAiMove } from '../ai';
import {
  applyMove,
  computeNextDealerSeat,
  createNewSeepGame,
  placeBid,
  startNextDeal,
} from '../engine';
import {
  DEFAULT_SEEP_SETTINGS,
  findMaximalPartitionsSummingTo,
  getAllLegalMoves,
  getCaptureValue,
  getCardPointValue,
  getLegalBids,
  getLegalMovesForCard,
  getSweepValuesForFloor,
  sumCardPoints,
} from '../rules';
import { FloorHouse, Seat, SeepSettings, SeepState } from '../types';

function makeSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function makeCustomState(overrides: Partial<SeepState>): SeepState {
  const base = createNewSeepGame(DEFAULT_SEEP_SETTINGS, makeSeededRng(42));
  return {
    ...base,
    phase: 'playing',
    activeSeat: 0,
    bidValue: 11,
    floorRevealed: true,
    floorLoose: [],
    floorHouses: [],
    hands: { 0: [], 1: [], 2: [], 3: [] },
    pendingDeck: [],
    reserveHands: { 0: [], 1: [], 2: [], 3: [] },
    capturedByTeam: { A: [], B: [] },
    seepPointsByTeam: { A: 0, B: 0 },
    seepCountByTeam: { A: 0, B: 0 },
    cardsPlayedInDeal: 10,
    ...overrides,
  };
}

describe('Seep scoring & deck invariants', () => {
  it('sums all scoring cards across a 52-card deck to exactly 100 points', () => {
    const deck = createStandardDeck(52);
    expect(deck).toHaveLength(52);
    expect(sumCardPoints(deck)).toBe(100);

    // Verify specific scoring cards
    expect(getCardPointValue(createCard('spades', 'K'))).toBe(13);
    expect(getCardPointValue(createCard('spades', 'Q'))).toBe(12);
    expect(getCardPointValue(createCard('spades', 'J'))).toBe(11);
    expect(getCardPointValue(createCard('spades', 'A'))).toBe(1);
    expect(getCardPointValue(createCard('diamonds', '10'))).toBe(6);
    expect(getCardPointValue(createCard('hearts', 'A'))).toBe(1);
    expect(getCardPointValue(createCard('clubs', 'A'))).toBe(1);
    expect(getCardPointValue(createCard('diamonds', 'A'))).toBe(1);

    // Non-scoring cards are worth 0
    expect(getCardPointValue(createCard('hearts', 'K'))).toBe(0);
    expect(getCardPointValue(createCard('clubs', '10'))).toBe(0);
    expect(getCardPointValue(createCard('diamonds', '9'))).toBe(0);

    // Exactly 17 scoring cards exist
    const scoringCount = deck.filter((c) => getCardPointValue(c) > 0).length;
    expect(scoringCount).toBe(17);
  });

  it('assigns Ace=1, 2..10=face, J=11, Q=12, K=13 for capture values', () => {
    expect(getCaptureValue('A')).toBe(1);
    expect(getCaptureValue('9')).toBe(9);
    expect(getCaptureValue('10')).toBe(10);
    expect(getCaptureValue('J')).toBe(11);
    expect(getCaptureValue('Q')).toBe(12);
    expect(getCaptureValue('K')).toBe(13);
  });
});

describe('Seep deal, bid, and opening play', () => {
  it('always deals the bidder 4 cards with at least one biddable card (9..K) and 4 hidden floor cards', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const state = createNewSeepGame(DEFAULT_SEEP_SETTINGS, makeSeededRng(seed));
      expect(state.phase).toBe('bidding');
      expect(state.floorRevealed).toBe(false);
      expect(state.floorLoose).toHaveLength(4);
      expect(state.hands[state.bidderSeat]).toHaveLength(4);
      expect(state.pendingDeck).toHaveLength(44);
      expect(getLegalBids(state.hands[state.bidderSeat]).length).toBeGreaterThan(0);
    }
  });

  it('restricts opening bidPlay moves to the announced bid value and completes deal afterward', () => {
    const state0 = makeCustomState({
      phase: 'bidding',
      dealerSeat: 1,
      bidderSeat: 0,
      activeSeat: 0,
      floorRevealed: false,
      hands: {
        0: [
          createCard('hearts', 'J'),
          createCard('clubs', '4'),
          createCard('diamonds', '2'),
          createCard('spades', '9'),
        ],
        1: [],
        2: [],
        3: [],
      },
      floorLoose: [
        { card: createCard('clubs', '7'), playedBy: null },
        { card: createCard('diamonds', '3'), playedBy: null },
        { card: createCard('hearts', '8'), playedBy: null },
        { card: createCard('spades', '6'), playedBy: null },
      ],
      pendingDeck: createStandardDeck(52).slice(8),
      cardsPlayedInDeal: 0,
    });

    const bidded = placeBid(state0, 0, 11);
    expect(bidded.phase).toBe('bidPlay');
    expect(bidded.floorRevealed).toBe(true);
    expect(bidded.bidValue).toBe(11);

    const moves = getAllLegalMoves(bidded, 0);
    // Every opening move must either capture/throw a J (11) or build an 11-house
    for (const m of moves) {
      if (m.kind === 'buildHouse') {
        expect(m.houseValue).toBe(11);
      } else {
        expect(m.kind === 'capture' || m.kind === 'throw').toBe(true);
        expect(getCaptureValue(m.card.rank)).toBe(11);
      }
    }

    // Should allow building an 11-house with 4♣︎ + 7♣︎!
    const buildMove = moves.find(
      (m) => m.kind === 'buildHouse' && m.card.id === '4_clubs' && m.houseValue === 11
    );
    expect(buildMove).toBeDefined();

    // Executing it completes the 4P deal (bidder has 11 cards, others have 12)
    const afterOpen = applyMove(bidded, 0, buildMove!);
    expect(afterOpen.phase).toBe('playing');
    expect(afterOpen.pendingDeck).toHaveLength(0);
    expect(afterOpen.hands[0]).toHaveLength(11);
    expect(afterOpen.hands[3]).toHaveLength(12);
    expect(afterOpen.hands[2]).toHaveLength(12);
    expect(afterOpen.hands[1]).toHaveLength(12);
    expect(afterOpen.activeSeat).toBe(3); // Counter-clockwise from 0 -> 3
    expect(afterOpen.floorHouses).toHaveLength(1);
    expect(afterOpen.floorHouses[0].value).toBe(11);
  });

  it('awards 25 points (classic) for a sweep on the very first play', () => {
    const state = makeCustomState({
      phase: 'bidPlay',
      bidderSeat: 0,
      activeSeat: 0,
      bidValue: 11,
      cardsPlayedInDeal: 0,
      hands: {
        0: [
          createCard('spades', 'J'),
          createCard('hearts', '3'),
          createCard('clubs', '5'),
          createCard('diamonds', '2'),
        ],
        1: [],
        2: [],
        3: [],
      },
      floorLoose: [
        { card: createCard('clubs', '7'), playedBy: null },
        { card: createCard('diamonds', '4'), playedBy: null },
        { card: createCard('hearts', '9'), playedBy: null },
        { card: createCard('spades', '2'), playedBy: null },
      ],
      pendingDeck: createStandardDeck(52).slice(8),
    });

    // J (11) sweeps 7+4 AND 9+2 -> all 4 floor cards!
    const moves = getLegalMovesForCard(state, 0, createCard('spades', 'J'));
    const cap = moves.find((m) => m.kind === 'capture');
    expect(cap).toBeDefined();
    if (cap && cap.kind === 'capture') {
      expect(cap.isSeep).toBe(true);
      expect(cap.seepPoints).toBe(25);
    }
  });
});

describe('Seep mandatory captures & disjoint partitions', () => {
  it('enforces mandatory full capture (cannot throw or take partial sets)', () => {
    // Pagat example: floor has 2♠︎, 9♠︎, J♦︎, K♣︎. Playing J♥︎ must take J♦︎ AND 2♠︎+9♠︎!
    const state = makeCustomState({
      hands: {
        0: [createCard('hearts', 'J'), createCard('clubs', '5')],
        1: [createCard('hearts', '2')],
        2: [createCard('hearts', '3')],
        3: [createCard('hearts', '4')],
      },
      floorLoose: [
        { card: createCard('spades', '2'), playedBy: null },
        { card: createCard('spades', '9'), playedBy: null },
        { card: createCard('diamonds', 'J'), playedBy: null },
        { card: createCard('clubs', 'K'), playedBy: null },
      ],
    });

    const jMoves = getLegalMovesForCard(state, 0, createCard('hearts', 'J'));
    // Cannot throw J♥︎ because it matches floor cards
    expect(jMoves.some((m) => m.kind === 'throw')).toBe(false);
    // Must capture all three matching cards (J♦︎, 2♠︎, 9♠︎) leaving only K♣︎
    const caps = jMoves.filter((m) => m.kind === 'capture');
    expect(caps).toHaveLength(1);
    if (caps[0].kind === 'capture') {
      expect(caps[0].looseCardIds.sort()).toEqual(['2_spades', '9_spades', 'J_diamonds']);
    }
  });

  it('offers distinct non-overlapping maximal partitions when floor sets overlap', () => {
    // Pagat example: floor has 2, 3, 5, 6 and target is 11 -> {2,3,6} OR {5,6}
    const loose = [
      createCard('clubs', '2'),
      createCard('hearts', '3'),
      createCard('diamonds', '5'),
      createCard('spades', '6'),
    ];
    const parts = findMaximalPartitionsSummingTo(loose, 11);
    expect(parts).toHaveLength(2);
    const unions = parts.map((p) => [...p.cardIds].sort().join(',')).sort();
    expect(unions).toEqual(['2_clubs,3_hearts,6_spades', '5_diamonds,6_spades']);
  });
});

describe('Seep houses: building, auto-cementing, breaking, and ownership retention', () => {
  it('auto-cements a newly built house if matching loose cards exist on the floor', () => {
    // Floor has 4, 3, Q. Hand has 5 and Q. Building Q-house with 5+4+3 absorbs Q and cements!
    const state = makeCustomState({
      hands: {
        0: [createCard('clubs', '5'), createCard('hearts', 'Q')],
        1: [createCard('clubs', '2')],
        2: [createCard('clubs', '3')],
        3: [createCard('clubs', '4')],
      },
      floorLoose: [
        { card: createCard('hearts', '4'), playedBy: null },
        { card: createCard('diamonds', '3'), playedBy: null },
        { card: createCard('spades', 'Q'), playedBy: null },
      ],
    });

    const moves = getLegalMovesForCard(state, 0, createCard('clubs', '5'));
    const buildQ = moves.find(
      (m) => m.kind === 'buildHouse' && m.houseValue === 12
    );
    expect(buildQ).toBeDefined();
    if (buildQ && buildQ.kind === 'buildHouse') {
      expect(buildQ.willCement).toBe(true);
      expect(buildQ.absorbedLooseCardIds).toEqual(['Q_spades']);

      const after = applyMove(state, 0, buildQ);
      expect(after.floorLoose).toHaveLength(0);
      expect(after.floorHouses).toHaveLength(1);
      expect(after.floorHouses[0].cemented).toBe(true);
      expect(after.floorHouses[0].cards).toHaveLength(4);
      expect(after.floorHouses[0].owners).toEqual([0]);
    }
  });

  it('prevents owner from spending their only matching card except to capture their house', () => {
    const house: FloorHouse = {
      id: 'h1',
      value: 11,
      cards: [createCard('hearts', '6'), createCard('clubs', '5')],
      cemented: false,
      owners: [0],
      lastActorSeat: 0,
    };

    const state = makeCustomState({
      hands: {
        0: [createCard('spades', 'J'), createCard('clubs', '2')],
        1: [createCard('hearts', '3')],
        2: [createCard('hearts', '4')],
        3: [createCard('hearts', '5')],
      },
      floorHouses: [house],
      floorLoose: [{ card: createCard('diamonds', '8'), playedBy: 1 }],
    });

    const jMoves = getLegalMovesForCard(state, 0, createCard('spades', 'J'));
    // Can ONLY capture the 11-house (cannot cement it since Seat 0 only has one J!)
    expect(jMoves.every((m) => m.kind === 'capture')).toBe(true);
    expect(jMoves).toHaveLength(1);
  });

  it('allows partner to cement a house without holding a matching card, while opponent must hold one', () => {
    const house: FloorHouse = {
      id: 'h1',
      value: 11,
      cards: [createCard('hearts', '6'), createCard('clubs', '5')],
      cemented: false,
      owners: [2], // Partner (Seat 2) owns this 11-house
      lastActorSeat: 2,
    };

    // Seat 0 (partner of Seat 2) has NO Jack, only a 3 and floor has 8 -> CAN cement!
    const partnerState = makeCustomState({
      activeSeat: 0,
      hands: {
        0: [createCard('clubs', '3'), createCard('diamonds', '2')],
        1: [createCard('hearts', '4')],
        2: [createCard('hearts', 'J')],
        3: [createCard('hearts', '5')],
      },
      floorHouses: [house],
      floorLoose: [{ card: createCard('diamonds', '8'), playedBy: 1 }],
    });

    const pMoves = getLegalMovesForCard(partnerState, 0, createCard('clubs', '3'));
    const cement = pMoves.find((m) => m.kind === 'cementHouse');
    expect(cement).toBeDefined();

    const afterCement = applyMove(partnerState, 0, cement!);
    expect(afterCement.floorHouses[0].cemented).toBe(true);
    // Partner remains sole owner; Seat 0 does not need to become an owner
    expect(afterCement.floorHouses[0].owners).toEqual([2]);

    // Seat 1 (opponent of Seat 2) has NO Jack -> CANNOT cement!
    const oppNoJack = makeCustomState({
      activeSeat: 1,
      hands: {
        0: [createCard('clubs', '2')],
        1: [createCard('clubs', '3'), createCard('diamonds', '2')],
        2: [createCard('hearts', 'J')],
        3: [createCard('hearts', '5')],
      },
      floorHouses: [house],
      floorLoose: [{ card: createCard('diamonds', '8'), playedBy: 0 }],
    });
    const oppMovesNoJack = getLegalMovesForCard(oppNoJack, 1, createCard('clubs', '3'));
    expect(oppMovesNoJack.some((m) => m.kind === 'cementHouse')).toBe(false);

    // Seat 1 WITH a Jack CAN cement and becomes second owner!
    const oppWithJack = makeCustomState({
      activeSeat: 1,
      hands: {
        0: [createCard('clubs', '2')],
        1: [createCard('clubs', '3'), createCard('spades', 'J')],
        2: [createCard('hearts', 'J')],
        3: [createCard('hearts', '5')],
      },
      floorHouses: [house],
      floorLoose: [{ card: createCard('diamonds', '8'), playedBy: 0 }],
    });
    const oppMovesWithJack = getLegalMovesForCard(oppWithJack, 1, createCard('clubs', '3'));
    const oppCement = oppMovesWithJack.find((m) => m.kind === 'cementHouse');
    expect(oppCement).toBeDefined();
    const afterOppCement = applyMove(oppWithJack, 1, oppCement!);
    expect(afterOppCement.floorHouses[0].owners.sort()).toEqual([1, 2]);
  });

  it('forbids breaking own house or a cemented house, and allows breaking opponent ordinary house', () => {
    const ownOrdinary: FloorHouse = {
      id: 'h_own',
      value: 9,
      cards: [createCard('clubs', '5'), createCard('hearts', '4')],
      cemented: false,
      owners: [0],
      lastActorSeat: 0,
    };
    const oppCemented: FloorHouse = {
      id: 'h_cem',
      value: 10,
      cards: [
        createCard('clubs', '6'),
        createCard('hearts', '4'),
        createCard('diamonds', '10'),
      ],
      cemented: true,
      owners: [1],
      lastActorSeat: 1,
    };
    const oppOrdinary: FloorHouse = {
      id: 'h_opp',
      value: 11,
      cards: [createCard('spades', '7'), createCard('diamonds', '4')],
      cemented: false,
      owners: [3],
      lastActorSeat: 3,
    };

    const state = makeCustomState({
      hands: {
        0: [
          createCard('clubs', '2'),
          createCard('hearts', '9'),
          createCard('spades', 'K'),
          createCard('diamonds', 'Q'),
        ],
        1: [createCard('clubs', '10')],
        2: [createCard('clubs', '3')],
        3: [createCard('clubs', 'J')],
      },
      floorHouses: [ownOrdinary, oppCemented, oppOrdinary],
    });

    const twoMoves = getLegalMovesForCard(state, 0, createCard('clubs', '2'));
    const breaks = twoMoves.filter((m) => m.kind === 'breakHouse');
    // Can ONLY break oppOrdinary (11 + 2 = 13 K), NOT ownOrdinary and NOT oppCemented!
    expect(breaks).toHaveLength(1);
    if (breaks[0].kind === 'breakHouse') {
      expect(breaks[0].sourceHouseId).toBe('h_opp');
      expect(breaks[0].newValue).toBe(13);
    }
  });

  it('scores 0 seep bonus on the very last play of a deal (48th play)', () => {
    const state = makeCustomState({
      cardsPlayedInDeal: 47,
      hands: {
        0: [createCard('spades', '8')],
        1: [],
        2: [],
        3: [],
      },
      floorLoose: [{ card: createCard('clubs', '8'), playedBy: 1 }],
    });

    const moves = getLegalMovesForCard(state, 0, createCard('spades', '8'));
    const cap = moves.find((m) => m.kind === 'capture');
    expect(cap).toBeDefined();
    if (cap && cap.kind === 'capture') {
      expect(cap.isSeep).toBe(false);
      expect(cap.seepPoints).toBe(0);
    }
  });
});

describe('Seep Baazi scoring, under-9 rule & dealer rotation', () => {
  it('triggers immediate Baazi loss if a team finishes a deal with fewer than 9 card points', () => {
    // Team A leads by +80 going into deal, but only captures 5 card points (+50 seep doesn't save them!)
    const state = makeCustomState({
      baaziDiff: 80,
      cardsPlayedInDeal: 47,
      hands: {
        0: [createCard('clubs', '2')], // 0 pts
        1: [],
        2: [],
        3: [],
      },
      floorLoose: [{ card: createCard('hearts', '2'), playedBy: 1 }],
      capturedByTeam: {
        A: [createCard('spades', '5')], // Only 5 card points (< 9!)
        B: createStandardDeck(52).filter(
          (c) =>
            c.id !== '5_spades' &&
            c.id !== '2_clubs' &&
            c.id !== '2_hearts'
        ), // 95 card points
      },
      seepPointsByTeam: { A: 50, B: 0 },
      seepCountByTeam: { A: 1, B: 0 },
    });

    const move = getAllLegalMoves(state, 0)[0];
    const finished = applyMove(state, 0, move);
    expect(finished.phase).toBe('baaziOver');
    expect(finished.lastDealResult?.underNineLoserTeam).toBe('A');
    expect(finished.baaziWinnerTeam).toBe('B');
    expect(finished.teamBBaazisWon).toBe(1);
  });

  it('rotates dealer accurately per Pagat rules (losing team deals; partner after Baazi)', () => {
    // Seat 0 (Team A) dealt and Team A is now ahead (+20) -> passes to Seat 3 (Team B, counter-clockwise)
    expect(computeNextDealerSeat(0, 20, null, 'teams2v2')).toBe(3);
    // Seat 0 (Team A) dealt and Team A is behind (-20) or tied (0) -> Seat 0 deals again
    expect(computeNextDealerSeat(0, -20, null, 'teams2v2')).toBe(0);
    expect(computeNextDealerSeat(0, 0, null, 'teams2v2')).toBe(0);
    // Seat 0 (Team A) dealt and Team A won Baazi -> would pass to 3, partner of 3 is 1!
    expect(computeNextDealerSeat(0, 106, 'A', 'teams2v2')).toBe(1);
    // Seat 0 (Team A) dealt and Team B won Baazi -> would stay 0, partner of 0 is 2!
    expect(computeNextDealerSeat(0, -106, 'B', 'teams2v2')).toBe(2);

    // Clockwise rotation: 0 -> 1 -> 2 -> 3 -> 0
    expect(computeNextDealerSeat(0, 20, null, 'teams2v2', 'clockwise')).toBe(1);
    const cwState = createNewSeepGame(
      { ...DEFAULT_SEEP_SETTINGS, turnDirection: 'clockwise' },
      makeSeededRng(77),
      { dealNumber: 1, baaziDiff: 0, teamABaazisWon: 0, teamBBaazisWon: 0, dealerSeat: 0 }
    );
    expect(cwState.seats).toEqual([0, 1, 2, 3]);
    expect(cwState.bidderSeat).toBe(1);
  });

  it('detects sweepable floor states accurately', () => {
    const sweepableLoose = [
      createCard('clubs', '4'),
      createCard('hearts', '6'),
    ];
    expect(getSweepValuesForFloor([], sweepableLoose)).toEqual([10]);

    const unsafeTwoHigh = [
      createCard('clubs', '8'),
      createCard('hearts', '9'),
    ];
    expect(getSweepValuesForFloor([], unsafeTwoHigh)).toEqual([]);
  });
});

describe('Full AI-vs-AI deal simulations (2v2 and 1v1)', () => {
  function runCompleteDeal(settings: SeepSettings, seed: number): SeepState {
    const rng = makeSeededRng(seed);
    let state = createNewSeepGame(settings, rng);

    let safety = 0;
    while (
      state.phase !== 'dealSummary' &&
      state.phase !== 'baaziOver' &&
      safety < 120
    ) {
      safety++;
      if (state.phase === 'bidding') {
        const bid = chooseAiBid(state, state.bidderSeat, rng);
        state = placeBid(state, state.bidderSeat, bid);
      } else {
        const move = chooseAiMove(state, state.activeSeat, rng);
        expect(move).not.toBeNull();
        state = applyMove(state, state.activeSeat, move!);
      }
    }

    expect(safety).toBeLessThan(120);
    expect(state.phase === 'dealSummary' || state.phase === 'baaziOver').toBe(
      true
    );
    expect(state.floorHouses).toHaveLength(0);
    expect(state.floorLoose).toHaveLength(0);
    expect(state.cardsPlayedInDeal).toBe(48);

    // Verify exact 52-card conservation & 100-point card conservation
    const totalCaptured =
      state.capturedByTeam.A.length + state.capturedByTeam.B.length;
    expect(totalCaptured).toBe(52);
    const uniqueIds = new Set([
      ...state.capturedByTeam.A.map((c) => c.id),
      ...state.capturedByTeam.B.map((c) => c.id),
    ]);
    expect(uniqueIds.size).toBe(52);
    expect(
      (state.lastDealResult?.teamACardPoints ?? 0) +
        (state.lastDealResult?.teamBCardPoints ?? 0)
    ).toBe(100);

    return state;
  }

  it('completes 20 full 2v2 deals across Easy/Medium/Hard AI with zero deadlocks', () => {
    const settings: SeepSettings = {
      ...DEFAULT_SEEP_SETTINGS,
      gameFormat: 'teams2v2',
      aiDifficulty: 'hard',
      aiSeatDifficulties: { 1: 'hard', 2: 'medium', 3: 'easy' },
    };
    for (let seed = 100; seed < 120; seed++) {
      const end = runCompleteDeal(settings, seed);
      // Verify startNextDeal also works cleanly
      const next = startNextDeal(end, makeSeededRng(seed + 999));
      expect(next.phase).toBe('bidding');
    }
  });

  it('completes 15 full 1v1 deals (both 12-card halves) with zero deadlocks', () => {
    const settings: SeepSettings = {
      ...DEFAULT_SEEP_SETTINGS,
      gameFormat: 'duel1v1',
      maxHouses: 'two',
      aiDifficulty: 'hard',
      aiSeatDifficulties: { 1: 'hard', 2: 'hard', 3: 'hard' },
    };
    for (let seed = 200; seed < 215; seed++) {
      const end = runCompleteDeal(settings, seed);
      expect(end.dealHalf).toBe(2);
    }
  });
});
