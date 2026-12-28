import { describe, expect, it } from 'vitest';
import { createCard } from '@card-games/core';
import {
  chooseAiAttackAction,
  chooseAiDefenseAction,
  getPartnerThrowInSignal,
} from '../ai';
import {
  collectBout,
  createNewDurakGame,
  declareTake,
  passThrowIn,
  playAttackCard,
  playDefenseCard,
  transferAttack,
  updateDurakSettings,
} from '../engine';
import {
  canBeatCard,
  getEligibleThrowInSeats,
  getLegalTransferCards,
  getSeatsForConfig,
  getTeamForSeat,
  sortDurakHand,
} from '../rules';
import { DURAK_TRANSLATIONS } from '../../i18n/translations';
import {
  DurakDeckSize,
  DurakGameFormat,
  DurakMode,
  DurakPlayerCount,
  DurakState,
} from '../types';

function seededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

describe('Durak core rules, deck setup & 5 vs 6 before Бито', () => {
  it.each<DurakDeckSize>([24, 36, 52])(
    'deals 6 cards per player and preserves exact total card count (%i-card deck)',
    (deckSize) => {
      const state = createNewDurakGame(
        { deckSize, playerCount: 2 },
        seededRng(deckSize)
      );
      expect(state.hands[0]).toHaveLength(6);
      expect(state.hands[2]).toHaveLength(6);
      expect(state.deck).toHaveLength(deckSize - 12);
      expect(state.trumpCard).toEqual(state.deck[state.deck.length - 1]);
      expect(state.trumpSuit).toBe(state.trumpCard?.suit);
    }
  );

  it('auto-upgrades 24-card deck to 36 when 5 players are chosen', () => {
    const state = createNewDurakGame(
      { gameFormat: 'freeForAll', playerCount: 5, deckSize: 24 },
      seededRng(5)
    );
    expect(state.seats).toHaveLength(5);
    expect(state.settings.deckSize).toBe(36);
    for (const s of state.seats) {
      expect(state.hands[s]).toHaveLength(6);
    }
    expect(state.deck).toHaveLength(6);
  });

  it('validates card beating for same-suit, trump over plain, and trump over trump', () => {
    expect(canBeatCard(createCard('spades', '8'), createCard('spades', '10'), 'hearts')).toBe(true);
    expect(canBeatCard(createCard('spades', '10'), createCard('spades', '8'), 'hearts')).toBe(false);
    expect(canBeatCard(createCard('spades', 'A'), createCard('hearts', '6'), 'hearts')).toBe(true);
    expect(canBeatCard(createCard('hearts', '6'), createCard('spades', 'A'), 'hearts')).toBe(false);
    expect(canBeatCard(createCard('hearts', '9'), createCard('hearts', 'J'), 'hearts')).toBe(true);
    expect(canBeatCard(createCard('spades', '8'), createCard('diamonds', 'A'), 'hearts')).toBe(false);
  });

  it('supports configurable 5 or 6 card limit before first Бито', () => {
    const limit5 = createNewDurakGame(
      { firstBoutLimitFive: true, playerCount: 2 },
      seededRng(10)
    );
    expect(limit5.boutCardLimit).toBe(5);

    const limit6 = createNewDurakGame(
      { firstBoutLimitFive: false, playerCount: 2 },
      seededRng(10)
    );
    expect(limit6.boutCardLimit).toBe(6);

    // Switching live from 5 -> 6 updates current bout limit immediately
    const switched = updateDurakSettings(limit5, { firstBoutLimitFive: false });
    expect(switched.boutCardLimit).toBe(6);

    // After first successful Бито, limit5 rises to 6
    const afterBeaten = collectBout({
      ...limit5,
      phase: 'boutComplete',
      lastBoutResult: 'beaten',
      table: [
        {
          attack: limit5.hands[limit5.attackerSeat][0],
          defense: limit5.hands[limit5.defenderSeat][0],
          attackedBy: limit5.attackerSeat,
        },
      ],
    });
    expect(afterBeaten.hadFirstDiscard).toBe(true);
    expect(afterBeaten.boutCardLimit).toBe(6);
  });
});

describe('2 vs 2 Teams mode (Podkidnoy & Perevodnoy) & Take throw-in flow', () => {
  it('excludes defender teammate from throwing in and allows 2v2 Perevodnoy transfers to opposing team', () => {
    const base = createNewDurakGame(
      { gameFormat: 'teams2v2', mode: 'perevodnoy', deckSize: 36 },
      seededRng(42)
    );
    expect(base.seats).toEqual([0, 1, 2, 3]);

    // Seat 0 (Team A) attacks Seat 1 (Team B)
    const state: DurakState = {
      ...base,
      trumpSuit: 'hearts',
      attackerSeat: 0,
      defenderSeat: 1,
      activeActorSeat: 1,
      phase: 'defend',
      table: [
        { attack: createCard('spades', '9'), defense: null, attackedBy: 0 },
      ],
      hands: {
        0: [createCard('clubs', '7'), createCard('clubs', '8')],
        1: [createCard('diamonds', '9'), createCard('spades', 'K')],
        2: [createCard('hearts', '7'), createCard('clubs', 'A'), createCard('diamonds', 'K')],
        3: [createCard('clubs', '9'), createCard('spades', 'Q')],
        4: [],
      },
    };

    // Only Team A (seats 0 and 2) can throw in against Seat 1 (Team B) — NEVER Seat 3 (Team B teammate)!
    const throwers = getEligibleThrowInSeats(state);
    expect(throwers).toEqual([0, 2]);

    // Seat 1 (Team B) transfers ♦9 clockwise to Seat 2 (Team A, opposing team!)
    const transfers = getLegalTransferCards(state);
    expect(transfers.map((c) => c.id)).toEqual(['9_diamonds']);

    const transferred = transferAttack(state, '9_diamonds');
    expect(transferred.phase).toBe('defend');
    expect(transferred.attackerSeat).toBe(1);
    expect(transferred.defenderSeat).toBe(2); // Team A!
    expect(getTeamForSeat(transferred.defenderSeat)).toBe('A');
    expect(transferred.table).toHaveLength(2);
  });

  it('blocks 2v2 Perevodnoy transfer when the only active player left is your own partner', () => {
    const base = createNewDurakGame(
      { gameFormat: 'teams2v2', mode: 'perevodnoy', deckSize: 36 },
      seededRng(43)
    );
    // Seat 0 (A) attacks Seat 1 (B); Seat 2 (A) has 0 cards, Seat 0 (A) has only 1 card -> cannot transfer 2 cards!
    const state: DurakState = {
      ...base,
      trumpSuit: 'hearts',
      attackerSeat: 0,
      defenderSeat: 1,
      activeActorSeat: 1,
      phase: 'defend',
      table: [
        { attack: createCard('spades', '9'), defense: null, attackedBy: 0 },
      ],
      hands: {
        0: [createCard('clubs', 'A')], // only 1 card -> cannot defend 2-card transfer
        1: [createCard('diamonds', '9'), createCard('spades', 'K')],
        2: [], // out
        3: [createCard('clubs', '10'), createCard('spades', 'Q'), createCard('diamonds', 'A')], // teammate of 1!
        4: [],
      },
    };
    expect(getLegalTransferCards(state)).toHaveLength(0);
  });

  it('allows attacker to throw in extra matching cards after defender declares Take', () => {
    const base = createNewDurakGame(
      { mode: 'podkidnoy', playerCount: 2, deckSize: 36 },
      seededRng(44)
    );
    let state: DurakState = {
      ...base,
      trumpSuit: 'hearts',
      attackerSeat: 0,
      defenderSeat: 2,
      activeActorSeat: 2,
      phase: 'defend',
      boutCardLimit: 5,
      table: [
        { attack: createCard('spades', '10'), defense: null, attackedBy: 0 },
      ],
      hands: {
        0: [createCard('clubs', '10'), createCard('diamonds', '6')],
        1: [],
        2: [createCard('clubs', '7'), createCard('diamonds', '7'), createCard('spades', '6')],
        3: [],
        4: [],
      },
    };

    state = declareTake(state);
    expect(state.phase).toBe('throwInAfterTake');
    state = playAttackCard(state, 0, '10_clubs');
    expect(state.table).toHaveLength(2);
    state = passThrowIn(state, 0);
    expect(state.phase).toBe('boutComplete');

    const collected = collectBout(state);
    expect(collected.hands[2].some((c) => c.id === '10_spades')).toBe(true);
    expect(collected.hands[2].some((c) => c.id === '10_clubs')).toBe(true);
  });
});

describe('Full AI Durak match simulations across 2–5P FFA & 2v2 Teams (Podkidnoy & Perevodnoy)', () => {
  it.each<[DurakGameFormat, DurakMode, DurakDeckSize, DurakPlayerCount]>([
    ['freeForAll', 'podkidnoy', 36, 2],
    ['freeForAll', 'perevodnoy', 36, 3],
    ['freeForAll', 'podkidnoy', 36, 4],
    ['freeForAll', 'perevodnoy', 36, 5],
    ['freeForAll', 'podkidnoy', 52, 5],
    ['teams2v2', 'podkidnoy', 36, 4],
    ['teams2v2', 'perevodnoy', 36, 4],
    ['teams2v2', 'perevodnoy', 52, 4],
  ])(
    'plays cleanly to gameOver without deadlocks (%s / %s / %i cards / %iP)',
    (gameFormat, mode, deckSize, playerCount) => {
      const rng = seededRng(
        deckSize * 13 + playerCount * 7 + (mode === 'perevodnoy' ? 100 : 0) + (gameFormat === 'teams2v2' ? 500 : 0)
      );
      let state = createNewDurakGame(
        { gameFormat, mode, deckSize, playerCount, aiDifficulty: 'hard' },
        rng
      );

      expect(state.seats).toEqual(getSeatsForConfig(gameFormat, playerCount));

      let guard = 0;
      while (state.phase !== 'gameOver' && guard < 2000) {
        guard++;
        if (state.phase === 'attack' || state.phase === 'throwInAfterTake') {
          const seat = state.activeActorSeat;
          const decision = chooseAiAttackAction(state, seat, rng);
          state =
            decision.type === 'play'
              ? playAttackCard(state, seat, decision.cardId)
              : passThrowIn(state, seat);
        } else if (state.phase === 'defend') {
          const decision = chooseAiDefenseAction(state, rng);
          if (decision.type === 'transfer') {
            state = transferAttack(state, decision.cardId);
          } else if (decision.type === 'defend') {
            state = playDefenseCard(state, decision.targetIndex, decision.cardId);
          } else {
            state = declareTake(state);
          }
        } else if (state.phase === 'boutComplete') {
          state = collectBout(state);
        }
      }

      expect(state.phase).toBe('gameOver');
      expect(state.deck).toHaveLength(0);
      const cardsInHands = state.seats.reduce<number>(
        (sum, s) => sum + state.hands[s].length,
        0
      );
      expect(cardsInHands + state.discardPile.length).toBe(deckSize);
      if (gameFormat === 'teams2v2' && state.loserTeam !== null) {
        // Winning team must have 0 total cards left!
        const winSeats = state.loserTeam === 'A' ? [1, 3] : [0, 2];
        expect(
          winSeats.reduce((s, seat) => s + state.hands[seat as 0 | 1 | 2 | 3].length, 0)
        ).toBe(0);
      }
    }
  );
});

describe('Durak v1.2 enhancements: hand sorting, action metadata, multi-card transfer & i18n', () => {
  it('sorts trumps to the left ascending, followed by plain suits', () => {
    const hand = [
      createCard('spades', 'A'),
      createCard('hearts', 'K'),
      createCard('clubs', '7'),
      createCard('hearts', '6'),
      createCard('diamonds', '9'),
      createCard('spades', '8'),
    ];
    const sorted = sortDurakHand(hand, 'hearts');
    expect(sorted.map((c) => c.id)).toEqual([
      '6_hearts',
      'K_hearts',
      '8_spades',
      'A_spades',
      '7_clubs',
      '9_diamonds',
    ]);

    // Sort by value with trumps separate on the left
    const byValueLeft = sortDurakHand(hand, 'hearts', 'value', 'left');
    expect(byValueLeft.map((c) => c.id)).toEqual([
      '6_hearts',
      'K_hearts',
      '7_clubs',
      '8_spades',
      '9_diamonds',
      'A_spades',
    ]);

    // Sort by value with trumps mixed in (trump comes first on rank tie)
    const handWithTie = [...hand, createCard('spades', '6')];
    const byValueMixed = sortDurakHand(handWithTie, 'hearts', 'value', 'mixed');
    expect(byValueMixed.map((c) => c.id)).toEqual([
      '6_hearts',
      '6_spades',
      '7_clubs',
      '8_spades',
      '9_diamonds',
      'K_hearts',
      'A_spades',
    ]);
  });

  it('allows choosing any specific transfer card when holding multiple matching-rank cards', () => {
    const base = createNewDurakGame(
      { gameFormat: 'freeForAll', mode: 'perevodnoy', playerCount: 3, deckSize: 36 },
      seededRng(77)
    );
    const state: DurakState = {
      ...base,
      trumpSuit: 'hearts',
      attackerSeat: 1,
      defenderSeat: 0,
      activeActorSeat: 0,
      phase: 'defend',
      table: [
        { attack: createCard('spades', '8'), defense: null, attackedBy: 1, defendedBy: null },
      ],
      hands: {
        0: sortDurakHand(
          [
            createCard('clubs', '8'),
            createCard('hearts', '8'),
            createCard('diamonds', 'A'),
          ],
          'hearts'
        ),
        1: [createCard('clubs', '9'), createCard('spades', 'K')],
        2: [],
        3: [createCard('diamonds', '9'), createCard('clubs', 'K'), createCard('spades', 'Q')],
        4: [],
      },
    };

    const transfers = getLegalTransferCards(state);
    expect(transfers.map((c) => c.id)).toEqual(['8_hearts', '8_clubs']);

    // Explicitly transfer with the trump 8_hearts
    const transferredTrump = transferAttack(state, '8_hearts');
    expect(transferredTrump.table[1].attack.id).toBe('8_hearts');
    expect(transferredTrump.table[1].isTransfer).toBe(true);
    expect(transferredTrump.lastAction?.type).toBe('transfer');
    expect(transferredTrump.lastAction?.seat).toBe(0);
    expect(transferredTrump.lastAction?.card?.id).toBe('8_hearts');

    // Or explicitly transfer with the plain 8_clubs
    const transferredPlain = transferAttack(state, '8_clubs');
    expect(transferredPlain.table[1].attack.id).toBe('8_clubs');
    expect(transferredPlain.lastAction?.card?.id).toBe('8_clubs');
  });

  it('tracks defendedBy, lastAction, and clears lastAction on collectBout', () => {
    const base = createNewDurakGame(
      { mode: 'podkidnoy', playerCount: 2, deckSize: 36 },
      seededRng(88)
    );
    let state: DurakState = {
      ...base,
      trumpSuit: 'hearts',
      attackerSeat: 0,
      defenderSeat: 2,
      activeActorSeat: 0,
      phase: 'attack',
      table: [],
      hands: {
        0: [createCard('spades', '8'), createCard('diamonds', 'K')],
        1: [],
        2: [createCard('spades', '10'), createCard('clubs', '7')],
        3: [],
        4: [],
      },
    };

    state = playAttackCard(state, 0, '8_spades');
    expect(state.lastAction?.type).toBe('attack');
    expect(state.lastAction?.seat).toBe(0);
    expect(state.lastAction?.card?.id).toBe('8_spades');

    state = playDefenseCard(state, 0, '10_spades');
    expect(state.table[0].defendedBy).toBe(2);
    expect(state.lastAction?.type).toBe('defend');
    expect(state.lastAction?.seat).toBe(2);
    expect(state.lastAction?.card?.id).toBe('10_spades');

    state = passThrowIn(state, 0);
    expect(state.lastAction?.type).toBe('pass');
    expect(state.lastAction?.hadLegalCards).toBe(false);
    expect(state.phase).toBe('boutComplete');

    state = collectBout(state);
    expect(state.lastAction).toBeNull();
  });

  it('localizes main menu stats pill without W/L in Russian', () => {
    const ru = DURAK_TRANSLATIONS.ru.statsPillSummary(7, 3, 70);
    expect(ru).toBe('7В · 3П (70%)');
    expect(ru).not.toMatch(/[WL]/);

    const en = DURAK_TRANSLATIONS.en.statsPillSummary(7, 3, 70);
    expect(en).toBe('7W · 3L (70%)');
  });

  it('keeps the attack on the solo remaining teammate against the next opponent clockwise after Take in 2v2', () => {
    const base = createNewDurakGame(
      { gameFormat: 'teams2v2', mode: 'podkidnoy', deckSize: 36 },
      seededRng(91)
    );

    // Partner (Seat 2, Team A) is already out; Seat 0 (Team A) attacks Seat 1 (Left, Team B) and Seat 1 takes
    const boutTakenByLeft: DurakState = {
      ...base,
      deck: [],
      trumpCard: null,
      trumpSuit: 'hearts',
      phase: 'boutComplete',
      lastBoutResult: 'taken',
      attackerSeat: 0,
      defenderSeat: 1,
      activeActorSeat: 0,
      table: [
        { attack: createCard('spades', '8'), defense: null, attackedBy: 0, defendedBy: null },
      ],
      hands: {
        0: [createCard('clubs', '10'), createCard('hearts', 'K')],
        1: [createCard('diamonds', '7')],
        2: [], // Partner is out!
        3: [createCard('clubs', '9'), createCard('spades', 'Q')],
        4: [],
      },
    };

    const nextAfterLeftTakes = collectBout(boutTakenByLeft);
    // Seat 0 represents finished Partner (Seat 2) -> Seat 0 attacks Seat 3 (Right, Team B)!
    expect(nextAfterLeftTakes.attackerSeat).toBe(0);
    expect(nextAfterLeftTakes.activeActorSeat).toBe(0);
    expect(nextAfterLeftTakes.defenderSeat).toBe(3);

    // If Seat 3 (Right) ALSO takes, turn wraps back to Seat 0's slot -> Seat 0 attacks Seat 1 (Left)!
    const boutTakenByRight: DurakState = {
      ...nextAfterLeftTakes,
      phase: 'boutComplete',
      lastBoutResult: 'taken',
      table: [
        { attack: createCard('clubs', '10'), defense: null, attackedBy: 0, defendedBy: null },
      ],
      hands: {
        ...nextAfterLeftTakes.hands,
        0: [createCard('hearts', 'K')],
      },
    };
    const nextAfterRightTakes = collectBout(boutTakenByRight);
    expect(nextAfterRightTakes.attackerSeat).toBe(0);
    expect(nextAfterRightTakes.defenderSeat).toBe(1);
  });

  it('grants a one-time second chance to throw in when human defers to partner and partner also passes', () => {
    const base = createNewDurakGame(
      { gameFormat: 'teams2v2', mode: 'podkidnoy', deckSize: 36, partnerTalk: 'strict' },
      seededRng(92)
    );
    let state: DurakState = {
      ...base,
      trumpSuit: 'hearts',
      phase: 'attack',
      attackerSeat: 0,
      defenderSeat: 1,
      activeActorSeat: 0,
      boutCardLimit: 5,
      table: [
        {
          attack: createCard('spades', '8'),
          defense: createCard('spades', '10'),
          attackedBy: 0,
          defendedBy: 1,
        },
      ],
      hands: {
        // Human holds trump 8_hearts (wants to see if partner adds first)
        0: [createCard('hearts', '8'), createCard('diamonds', 'A')],
        1: [createCard('clubs', '9'), createCard('diamonds', '9')],
        // Partner has no 8s or 10s
        2: [createCard('clubs', '6'), createCard('diamonds', '7')],
        3: [createCard('clubs', 'Q')],
        4: [],
      },
    };

    // Human defers to Partner
    state = passThrowIn(state, 0, true);
    expect(state.phase).toBe('attack');
    expect(state.activeActorSeat).toBe(2);
    expect(state.deferredSeats).toContain(0);

    // Partner passes -> turn returns to Human ONE final time!
    state = passThrowIn(state, 2);
    expect(state.phase).toBe('attack');
    expect(state.activeActorSeat).toBe(0);
    expect(state.passedSeats).toContain(2);
    expect(state.passedSeats).not.toContain(0);

    // Branch A: Human can now play the held trump 8_hearts
    const played = playAttackCard(state, 0, '8_hearts');
    expect(played.phase).toBe('defend');
    expect(played.table).toHaveLength(2);
    expect(played.deferredSeats).toEqual([]);

    // Branch B: Or Human passes a second time -> bout finishes cleanly without looping
    const finished = passThrowIn(state, 0, false);
    expect(finished.phase).toBe('boutComplete');
    expect(finished.lastBoutResult).toBe('beaten');
  });

  it('computes honest partner throw-in signals in 2v2 Relaxed mode and hides them in Strict mode', () => {
    const base = createNewDurakGame(
      { gameFormat: 'teams2v2', mode: 'podkidnoy', deckSize: 36, partnerTalk: 'relaxed' },
      seededRng(93)
    );
    const makeState = (partnerHand: ReturnType<typeof createCard>[], partnerTalk: 'relaxed' | 'strict'): DurakState => ({
      ...base,
      trumpSuit: 'hearts',
      phase: 'attack',
      attackerSeat: 0,
      defenderSeat: 1,
      activeActorSeat: 0,
      boutCardLimit: 5,
      table: [
        {
          attack: createCard('spades', '8'),
          defense: createCard('spades', '10'),
          attackedBy: 0,
          defendedBy: 1,
        },
      ],
      hands: {
        0: [createCard('diamonds', 'K')],
        1: [createCard('clubs', '9'), createCard('diamonds', '9')],
        2: partnerHand,
        3: [createCard('clubs', 'Q')],
        4: [],
      },
      settings: { ...base.settings, partnerTalk },
    });

    // Strict mode: no signal
    expect(
      getPartnerThrowInSignal(makeState([createCard('clubs', '8')], 'strict'))
    ).toBeNull();

    // Relaxed mode: partner has cheap throw-in cards -> willAdd
    expect(
      getPartnerThrowInSignal(
        makeState([createCard('clubs', '8'), createCard('diamonds', '10')], 'relaxed')
      )
    ).toEqual({ kind: 'willAdd', legalCount: 2 });

    // Relaxed mode: partner only has a high trump -> holdingHigh
    expect(
      getPartnerThrowInSignal(makeState([createCard('hearts', '10'), createCard('clubs', '6')], 'relaxed'))
    ).toEqual({ kind: 'holdingHigh', legalCount: 1 });

    // Relaxed mode: partner has no matching rank -> none
    expect(
      getPartnerThrowInSignal(makeState([createCard('clubs', '6'), createCard('diamonds', '7')], 'relaxed'))
    ).toEqual({ kind: 'none', legalCount: 0 });
  });

  it('reconsiders neighbors among remaining active players when players finish in Solo FFA, but not while deck still has cards', () => {
    const base = createNewDurakGame(
      {
        gameFormat: 'freeForAll',
        mode: 'podkidnoy',
        playerCount: 5,
        deckSize: 36,
        throwInScope: 'neighbors',
      },
      seededRng(95)
    );
    // 5P clockwise ring: [0, 1, 2, 4, 3]
    // Defender is Seat 2; attacker is Seat 1.

    // 1. Mid-game (deck non-empty): Seat 4 temporarily has 0 cards (will draw after bout) -> NOT finished!
    // Seat 3 should NOT become a neighbor of Seat 2 yet.
    const midGameState: DurakState = {
      ...base,
      deck: [createCard('diamonds', '6')],
      attackerSeat: 1,
      defenderSeat: 2,
      activeActorSeat: 1,
      phase: 'attack',
      finishedOrder: [],
      hands: {
        0: [createCard('clubs', '8')],
        1: [createCard('spades', '8')],
        2: [createCard('spades', '10')],
        3: [createCard('hearts', '8')],
        4: [],
      },
    };
    expect(getEligibleThrowInSeats(midGameState)).toEqual([1]);

    // 2. Endgame (deck empty): Seat 4 is FINISHED -> active ring is [0, 1, 2, 3].
    // Neighbors of Seat 2 are now Seat 1 (left) and Seat 3 (right)! Seat 0 is still opposite.
    const endgameSeat4Out: DurakState = {
      ...midGameState,
      deck: [],
      trumpCard: null,
      finishedOrder: [4],
    };
    expect(getEligibleThrowInSeats(endgameSeat4Out)).toEqual([1, 3]);

    // 3. Endgame (deck empty): Seat 1 plays their last card and finishes mid-bout while Seat 4 is still in!
    // Active ring becomes [0, 2, 4, 3] -> Seat 0 immediately becomes left neighbor of Seat 2, alongside Seat 4!
    const endgameAttackerFinishedMidBout: DurakState = {
      ...midGameState,
      deck: [],
      trumpCard: null,
      finishedOrder: [],
      hands: {
        0: [createCard('clubs', '8')],
        1: [], // Just emptied hand with deck empty -> finished!
        2: [createCard('spades', '10')],
        3: [createCard('hearts', '8')],
        4: [createCard('diamonds', '8')],
      },
    };
    expect(getEligibleThrowInSeats(endgameAttackerFinishedMidBout)).toEqual([4, 0]);
  });

  it('tracks per-player sessionDurakCounts across multi-player FFA games', () => {
    const base = createNewDurakGame(
      { gameFormat: 'freeForAll', mode: 'podkidnoy', playerCount: 4, deckSize: 36 },
      seededRng(99)
    );
    expect(base.sessionDurakCounts).toEqual({ 0: 0, 1: 0, 2: 0, 3: 0, 4: 0 });

    // Game 1 ends with Seat 3 left holding cards (Seat 3 is Durak)
    const endGame1 = collectBout({
      ...base,
      deck: [],
      trumpCard: null,
      phase: 'boutComplete',
      lastBoutResult: 'beaten',
      attackerSeat: 0,
      defenderSeat: 1,
      table: [
        {
          attack: createCard('spades', '8'),
          defense: createCard('spades', '10'),
          attackedBy: 0,
          defendedBy: 1,
        },
      ],
      hands: {
        0: [],
        1: [],
        2: [],
        3: [createCard('clubs', '6')],
        4: [],
      },
    });
    expect(endGame1.phase).toBe('gameOver');
    expect(endGame1.loserSeat).toBe(3);
    expect(endGame1.sessionDurakCounts).toEqual({ 0: 0, 1: 0, 2: 0, 3: 1, 4: 0 });

    // Carry session into Game 2 and have Seat 3 lose again
    const game2 = createNewDurakGame(endGame1.settings, seededRng(100), {
      sessionWins: endGame1.sessionWins,
      sessionLosses: endGame1.sessionLosses,
      sessionDraws: endGame1.sessionDraws,
      sessionDurakCounts: endGame1.sessionDurakCounts,
      previousLoser: endGame1.loserSeat,
    });
    const endGame2 = collectBout({
      ...game2,
      deck: [],
      trumpCard: null,
      phase: 'boutComplete',
      lastBoutResult: 'beaten',
      attackerSeat: 0,
      defenderSeat: 1,
      table: [
        {
          attack: createCard('clubs', '9'),
          defense: createCard('clubs', 'J'),
          attackedBy: 0,
          defendedBy: 1,
        },
      ],
      hands: {
        0: [],
        1: [],
        2: [],
        3: [createCard('diamonds', '7')],
        4: [],
      },
    });
    expect(endGame2.sessionDurakCounts).toEqual({ 0: 0, 1: 0, 2: 0, 3: 2, 4: 0 });
  });
});
