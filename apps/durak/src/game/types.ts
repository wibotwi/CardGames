import {
  AiDifficulty,
  AiSpeed,
  AnimationSpeed,
  Card,
  CardBackStyle,
  CardFaceStyle,
  ClubsNaming,
  HandSortMode,
  Language,
  Suit,
  ValueSortTrumpPlacement,
} from '@card-games/core';

export type DurakGameFormat = 'freeForAll' | 'teams2v2';
export type DurakMode = 'podkidnoy' | 'perevodnoy';
export type DurakDeckSize = 24 | 36 | 52;
export type DurakPlayerCount = 2 | 3 | 4 | 5;
export type ThrowInScope = 'neighbors' | 'all';
export type DurakAnimationSpeed = AnimationSpeed;
export type PartnerTalkMode = 'strict' | 'relaxed';
export type PartnerStrategy = 'cautious' | 'balanced' | 'aggressive';
export type Seat = 0 | 1 | 2 | 3 | 4;
export type BotSeat = 1 | 2 | 3 | 4;
export type DurakTeam = 'A' | 'B';

export interface DurakSettings {
  /** Single-player Free-For-All (2..5 players) or 2 vs 2 Teams (4 players) */
  gameFormat: DurakGameFormat;
  /** Podkidnoy (Throw-in) or Perevodnoy (Transferable — works in both FFA and 2v2) */
  mode: DurakMode;
  deckSize: DurakDeckSize;
  /** Number of players for Free-For-All (2..5); 2v2 always uses 4 players */
  playerCount: DurakPlayerCount;
  /** Max attack cards before the first successful "Бито": true = 5 cards, false = 6 cards */
  firstBoutLimitFive: boolean;
  /** In 3–5 player FFA games: only neighbors of defender or all non-defenders can throw in */
  throwInScope: ThrowInScope;
  /** In 2v2 Teams: 'relaxed' shows partner throw-in intent bubble, 'strict' shows no hints */
  partnerTalk: PartnerTalkMode;
  /** In 2v2 Teams: partner's strategic posture (cautious / balanced / aggressive) */
  partnerStrategy: PartnerStrategy;
  aiDifficulty: AiDifficulty;
  aiSeatDifficulties: Record<BotSeat, AiDifficulty>;
  aiSpeed: AiSpeed;
  /** Card movement & bout sweep animation speed ('fastest' disables animations completely) */
  animationSpeed: DurakAnimationSpeed;
  /** How player hand cards are sorted: by suit or by value */
  handSortMode: HandSortMode;
  /** When sorting by value, keep trump suit cards separate on the left or mixed in by value */
  valueSortTrumps: ValueSortTrumpPlacement;
  cardFaceStyle: CardFaceStyle;
  cardBackStyle: CardBackStyle;
  language: Language;
  /** Russian suit name for ♣: 'trefy' (Трефы) or 'kresti' (Крести) */
  clubsNaming: ClubsNaming;
  /** Enable or disable haptic vibration feedback */
  vibrationEnabled: boolean;
}

export interface TablePair {
  attack: Card;
  defense: Card | null;
  attackedBy: Seat;
  defendedBy?: Seat | null;
  isTransfer?: boolean;
}

export type DurakActionType =
  | 'attack'
  | 'throwIn'
  | 'defend'
  | 'transfer'
  | 'take'
  | 'pass';

export interface DurakActionEvent {
  seq: number;
  seat: Seat;
  type: DurakActionType;
  card?: Card;
  hadLegalCards?: boolean;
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
  gameFormat: DurakGameFormat;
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
  /** Seat that currently owns the throw-in turn for this bout (transfers on pass until that seat passes) */
  throwInOwnerSeat?: Seat;
  activeActorSeat: Seat;
  passedSeats: Seat[];
  /** Seats that yielded once while holding legal cards so they get one final chance if others pass */
  deferredSeats?: Seat[];
  /** Maximum total attacking cards allowed in the current bout */
  boutCardLimit: number;
  defenderTaking: boolean;
  hadFirstDiscard: boolean;
  boutNumber: number;
  lastBoutResult: BoutResult | null;
  /** Most recent gameplay action for clear UI narration and per-seat callouts */
  lastAction?: DurakActionEvent | null;
  /** Table indices covered during the current uninterrupted defend phase (eligible for Undo) */
  defenseUndoStack?: number[];
  /** Seats in order they went out (emptied hand) */
  finishedOrder: Seat[];
  /** In FFA: the player left holding cards (null = Draw). In 2v2: last seat of losing team (null = Draw). */
  loserSeat: Seat | null;
  /** In 2v2: the losing team ('A' or 'B'), or null in FFA / Draw */
  loserTeam: DurakTeam | null;
  /** Cumulative session tally */
  sessionWins: number;
  sessionLosses: number;
  sessionDraws: number;
  /** Per-seat count of how many times each player was left as Durak in the current session */
  sessionDurakCounts?: Record<Seat, number>;
  settings: DurakSettings;
}
