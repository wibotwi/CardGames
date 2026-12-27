import { describe, expect, it } from 'vitest';
import { createCard } from '@card-games/core';
import { chooseAiAttackAction, chooseAiDefenseAction } from '../ai';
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
} from '../rules';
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
