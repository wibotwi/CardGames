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
} from '../engine';
import {
  canBeatCard,
  getLegalTransferCards,
  getSeatsForCount,
} from '../rules';
import { DurakDeckSize, DurakMode, DurakPlayerCount, DurakState } from '../types';

function seededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

describe('Durak core rules & deck setup', () => {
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

  it('validates card beating for same-suit, trump over plain, and trump over trump', () => {
    expect(canBeatCard(createCard('spades', '8'), createCard('spades', '10'), 'hearts')).toBe(true);
    expect(canBeatCard(createCard('spades', '10'), createCard('spades', '8'), 'hearts')).toBe(false);
    expect(canBeatCard(createCard('spades', 'A'), createCard('hearts', '6'), 'hearts')).toBe(true);
    expect(canBeatCard(createCard('hearts', '6'), createCard('spades', 'A'), 'hearts')).toBe(false);
    expect(canBeatCard(createCard('hearts', '9'), createCard('hearts', 'J'), 'hearts')).toBe(true);
    expect(canBeatCard(createCard('spades', '8'), createCard('diamonds', 'A'), 'hearts')).toBe(false);
  });

  it('enforces classic 5-card limit before first Бито and raises to 6 afterward', () => {
    const base = createNewDurakGame(
      { firstBoutLimitFive: true, playerCount: 2 },
      seededRng(10)
    );
    expect(base.boutCardLimit).toBe(5);
    expect(base.hadFirstDiscard).toBe(false);

    // Simulate a beaten bout -> hadFirstDiscard becomes true -> next bout limit is 6
    const afterBeaten = collectBout({
      ...base,
      phase: 'boutComplete',
      lastBoutResult: 'beaten',
      table: [
        {
          attack: base.hands[base.attackerSeat][0],
          defense: base.hands[base.defenderSeat][0],
          attackedBy: base.attackerSeat,
        },
      ],
    });
    expect(afterBeaten.hadFirstDiscard).toBe(true);
    expect(afterBeaten.boutCardLimit).toBe(6);
  });
});

describe('Perevodnoy (Переводной) transfer & Take + throw-in flow', () => {
  it('transfers an undefended matching-rank attack clockwise when next player has enough cards', () => {
    const base = createNewDurakGame(
      { mode: 'perevodnoy', playerCount: 3, deckSize: 36 },
      seededRng(42)
    );
    const seats = getSeatsForCount(3); // [0, 1, 3]
    const state = {
      ...base,
      seats,
      trumpSuit: 'hearts' as const,
      attackerSeat: 0 as const,
      defenderSeat: 1 as const,
      activeActorSeat: 1 as const,
      phase: 'defend' as const,
      table: [
        { attack: createCard('spades', '9'), defense: null, attackedBy: 0 as const },
      ],
      hands: {
        0: [createCard('clubs', '7'), createCard('clubs', '8')],
        1: [createCard('diamonds', '9'), createCard('spades', 'K')],
        2: [],
        3: [createCard('hearts', '7'), createCard('clubs', 'A'), createCard('diamonds', 'K')],
      },
    };

    const transfers = getLegalTransferCards(state);
    expect(transfers.map((c) => c.id)).toEqual(['9_diamonds']);

    const transferred = transferAttack(state, '9_diamonds');
    expect(transferred.phase).toBe('defend');
    expect(transferred.attackerSeat).toBe(1);
    expect(transferred.defenderSeat).toBe(3);
    expect(transferred.activeActorSeat).toBe(3);
    expect(transferred.table).toHaveLength(2);
  });

  it('blocks Perevodnoy transfer if next defender has fewer cards than transferred attack count', () => {
    const base = createNewDurakGame(
      { mode: 'perevodnoy', playerCount: 2, deckSize: 36 },
      seededRng(43)
    );
    const state = {
      ...base,
      trumpSuit: 'hearts' as const,
      attackerSeat: 0 as const,
      defenderSeat: 2 as const,
      activeActorSeat: 2 as const,
      phase: 'defend' as const,
      table: [
        { attack: createCard('spades', '9'), defense: null, attackedBy: 0 as const },
      ],
      hands: {
        0: [createCard('clubs', 'A')], // only 1 card -> cannot take a 2-card transfer!
        1: [],
        2: [createCard('diamonds', '9'), createCard('spades', 'K')],
        3: [],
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
      },
    };

    state = declareTake(state);
    expect(state.phase).toBe('throwInAfterTake');
    expect(state.activeActorSeat).toBe(0);

    // Throw in matching 10 of clubs
    state = playAttackCard(state, 0, '10_clubs');
    expect(state.table).toHaveLength(2);

    // Pass -> boutComplete ('taken') -> collect adds both 10s to defender's hand
    state = passThrowIn(state, 0);
    expect(state.phase).toBe('boutComplete');
    expect(state.lastBoutResult).toBe('taken');

    const collected = collectBout(state);
    expect(collected.hands[2].some((c) => c.id === '10_spades')).toBe(true);
    expect(collected.hands[2].some((c) => c.id === '10_clubs')).toBe(true);
  });
});

describe('Full AI Durak match simulations across modes, deck sizes & player counts', () => {
  it.each<[DurakMode, DurakDeckSize, DurakPlayerCount]>([
    ['podkidnoy', 36, 2],
    ['perevodnoy', 36, 3],
    ['podkidnoy', 36, 4],
    ['perevodnoy', 52, 4],
    ['podkidnoy', 24, 2],
  ])(
    'plays a complete game to gameOver without deadlocks (%s / %i cards / %i players)',
    (mode, deckSize, playerCount) => {
      const rng = seededRng(deckSize * 10 + playerCount + (mode === 'perevodnoy' ? 100 : 0));
      let state = createNewDurakGame(
        { mode, deckSize, playerCount, aiDifficulty: 'hard' },
        rng
      );

      let guard = 0;
      while (state.phase !== 'gameOver' && guard < 1500) {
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
      // Total cards across hands + discardPile must always equal deckSize!
      const cardsInHands = state.seats.reduce<number>(
        (sum, s) => sum + state.hands[s].length,
        0
      );
      expect(cardsInHands + state.discardPile.length).toBe(deckSize);
    }
  );
});
