import {
  AiDifficulty,
  AiSpeed,
  Card,
  CardBackStyle,
  CardFaceStyle,
  Language,
  Suit,
} from '@card-games/core';

export type DurakMode = 'podkidnoy' | 'perevodnoy';
export type DurakDeckSize = 24 | 36 | 52;
export type DurakPlayerCount = 2 | 3 | 4;
export type ThrowInScope = 'neighbors' | 'all';
export type Seat = 0 | 1 | 2 | 3;
export type BotSeat = 1 | 2 | 3;

export interface DurakSettings {
  mode: DurakMode;
  deckSize: DurakDeckSize;
  playerCount: DurakPlayerCount;
  /** Classic Russian rule: max 5 attack cards until the first successful "Бито" */
  firstBoutLimitFive: boolean;
  /** In 3–4 player games: only neighbors of defender or all non-defenders can throw in */
  throwInScope: ThrowInScope;
  aiDifficulty: AiDifficulty;
  aiSeatDifficulties: Record<BotSeat, AiDifficulty>;
  aiSpeed: AiSpeed;
  cardFaceStyle: CardFaceStyle;
  cardBackStyle: CardBackStyle;
  language: Language;
}

export interface TablePair {
  attack: Card;
  defense: Card | null;
  attackedBy: Seat;
}

export type DurakPhase =
  | 'attack'
  | 'defend'
  | 'throwInAfterTake'
  | 'boutComplete'
  | 'gameOver';

export type BoutResult = 'beaten' | 'taken';

export interface DurakState {
  phase: DurakPhase;
  playerCount: DurakPlayerCount;
  seats: Seat[];
  deck: Card[];
  /** Bottom card of the draw pile (revealed sideways under deck; drawn last) */
  trumpCard: Card | null;
  trumpSuit: Suit;
  discardPile: Card[];
  hands: Record<Seat, Card[]>;
  table: TablePair[];
  attackerSeat: Seat;
  defenderSeat: Seat;
  activeActorSeat: Seat;
  passedSeats: Seat[];
  /** Maximum total attacking cards allowed in the current bout */
  boutCardLimit: number;
  defenderTaking: boolean;
  hadFirstDiscard: boolean;
  boutNumber: number;
  lastBoutResult: BoutResult | null;
  /** Seats in order they went out (emptied hand) */
  finishedOrder: Seat[];
  /** The player left holding cards at game over (null = Draw / Ничья) */
  loserSeat: Seat | null;
  /** Cumulative session tally */
  sessionWins: number;
  sessionLosses: number;
  sessionDraws: number;
  settings: DurakSettings;
}
