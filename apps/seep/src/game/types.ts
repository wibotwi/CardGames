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
} from '@card-games/core';

export type SeepGameFormat = 'teams2v2' | 'duel1v1';
export type TurnDirection = 'counterClockwise' | 'clockwise';
export type BaaziTarget = 100 | 50;
export type MaxHousesRule = 'unlimited' | 'two';
export type FirstPlaySeepPoints = 25 | 50;
export type SeepAnimationSpeed = AnimationSpeed;

/**
 * Seats arranged around the table (matches @card-games/ui TableSeatIndex):
 * 0 = South (You, Team A)
 * 1 = West (Opponent 1, Team B)
 * 2 = North (Partner in 2v2 / Opponent in 1v1)
 * 3 = East (Opponent 2, Team B)
 *
 * Turn order in 2v2:
 * - counterClockwise (classic Indian standard): 0 -> 3 -> 2 -> 1 -> 0
 * - clockwise: 0 -> 1 -> 2 -> 3 -> 0
 * - 1v1: 0 -> 2 -> 0
 */
export type Seat = 0 | 1 | 2 | 3;
export type BotSeat = 1 | 2 | 3;
export type SeepTeam = 'A' | 'B';
export type HouseValue = 9 | 10 | 11 | 12 | 13;

export interface SeepSettings {
  /** 2v2 Partnership (4 players, classic) or 1v1 Duel (2 players, two 12-card deals) */
  gameFormat: SeepGameFormat;
  /** Turn order in 2v2: counterClockwise (Indian standard) or clockwise */
  turnDirection: TurnDirection;
  /** Pause after each AI move and tap anywhere on the table to advance */
  tapToAdvanceAi: boolean;
  /** Lead needed to win a Baazi: 100 (classic) or 50 (quick) */
  baaziTarget: BaaziTarget;
  /** Classic unlimited houses or max 2 houses on floor at a time */
  maxHouses: MaxHousesRule;
  /** Bonus for sweeping all 4 floor cards on the opening bid play: 25 (classic) or 50 */
  firstPlaySeepPoints: FirstPlaySeepPoints;
  /** Show capture values and point badges (Spades, 10♦︎, Aces) on hand cards */
  showFloorHints: boolean;
  aiDifficulty: AiDifficulty;
  aiSeatDifficulties: Record<BotSeat, AiDifficulty>;
  aiSpeed: AiSpeed;
  animationSpeed: SeepAnimationSpeed;
  handSortMode: HandSortMode;
  cardFaceStyle: CardFaceStyle;
  cardBackStyle: CardBackStyle;
  language: Language;
  clubsNaming: ClubsNaming;
  /** Enable or disable haptic vibration feedback */
  vibrationEnabled: boolean;
}

export interface FloorHouse {
  id: string;
  value: HouseValue;
  cards: Card[];
  /** true = Pukka (cemented, unbreakable); false = Kacha (ordinary, breakable by another player) */
  cemented: boolean;
  /** Seat(s) required to retain a card of `value` in hand until house is captured or broken */
  owners: Seat[];
  /** Last seat that created/modified this house (for animations) */
  lastActorSeat: Seat;
}

export interface LooseFloorCard {
  card: Card;
  playedBy: Seat | null; // null for initial 4 dealt floor cards
}

export type SeepMove =
  | {
      kind: 'capture';
      card: Card;
      targetHouseId: string | null;
      looseCardIds: string[];
      /** Grouping of captured loose cards into value-matching sets (for UI explanation) */
      sets: string[][];
      isSeep: boolean;
      seepPoints: number;
    }
  | {
      kind: 'buildHouse';
      card: Card;
      houseValue: HouseValue;
      /** Loose cards combined with `card` to form the initial house group */
      looseCardIds: string[];
      /** Additional loose cards automatically absorbed into the house, cementing it */
      absorbedLooseCardIds: string[];
      willCement: boolean;
    }
  | {
      kind: 'cementHouse';
      card: Card;
      targetHouseId: string;
      /** Loose cards combined with `card` (empty if `card` itself equals house value) */
      looseCardIds: string[];
      /** Extra loose cards matching house value absorbed simultaneously */
      absorbedLooseCardIds: string[];
    }
  | {
      kind: 'breakHouse';
      card: Card;
      sourceHouseId: string;
      newValue: HouseValue;
      /** Non-null if raising merges into an already-existing house of `newValue` */
      mergeIntoHouseId: string | null;
      /** Extra loose cards matching `newValue` absorbed simultaneously */
      absorbedLooseCardIds: string[];
      willCement: boolean;
    }
  | {
      kind: 'throw';
      card: Card;
    };

export type SeepActionType =
  | 'bid'
  | 'capture'
  | 'seep'
  | 'buildHouse'
  | 'cementHouse'
  | 'breakHouse'
  | 'throw';

export interface SeepActionEvent {
  seq: number;
  seat: Seat;
  type: SeepActionType;
  card?: Card;
  houseValue?: HouseValue;
  prevHouseValue?: HouseValue;
  targetHouseId?: string;
  /** Floor cards picked up (for capture/seep) or combined (for build/cement) */
  involvedCards?: Card[];
  capturedCount?: number;
  capturedPoints?: number;
  seepPoints?: number;
  bidValue?: HouseValue;
}

export type SeepPhase =
  | 'bidding'
  | 'bidPlay'
  | 'playing'
  | 'dealSummary'
  | 'baaziOver';

export interface SeepDealResult {
  dealNumber: number;
  teamACardPoints: number;
  teamBCardPoints: number;
  teamASeepCount: number;
  teamBSeepCount: number;
  teamASeepPoints: number;
  teamBSeepPoints: number;
  teamATotal: number;
  teamBTotal: number;
  /** Positive = Team A won this deal by N; Negative = Team B won by |N| */
  dealMargin: number;
  /** Team that captured < 9 card points and instantly lost the Baazi, if any */
  underNineLoserTeam: SeepTeam | null;
  /** Running Baazi lead after this deal (positive = Team A leads) */
  baaziDiffAfter: number;
  /** Non-null if this deal concluded the Baazi */
  baaziWinnerTeam: SeepTeam | null;
  /** Remaining loose cards on the floor awarded to the last capturing team */
  remainingFloorCount: number;
  remainingFloorTakenBy: SeepTeam | null;
  teamAScoringCards: Card[];
  teamBScoringCards: Card[];
}

export interface SeepState {
  phase: SeepPhase;
  gameFormat: SeepGameFormat;
  seats: Seat[];
  dealerSeat: Seat;
  bidderSeat: Seat;
  activeSeat: Seat;
  bidValue: HouseValue | null;

  /** Cards currently in each player's hand */
  hands: Record<Seat, Card[]>;
  /** Undealt deck waiting to be dealt after bidder's opening play */
  pendingDeck: Card[];
  /** In 1v1 mode: reserve 12-card hands dealt when Part 1 finishes */
  reserveHands: Record<Seat, Card[]>;
  /** 1 = first 12-card half (always 1 in 2v2); 2 = second 12-card half in 1v1 */
  dealHalf: 1 | 2;

  /** Floor cards: hidden until bidder announces bid */
  floorRevealed: boolean;
  floorLoose: LooseFloorCard[];
  floorHouses: FloorHouse[];
  nextHouseSeq: number;

  /** Captured cards & sweep tallies for the current deal */
  capturedByTeam: Record<SeepTeam, Card[]>;
  seepPointsByTeam: Record<SeepTeam, number>;
  seepCountByTeam: Record<SeepTeam, number>;
  lastCaptureTeam: SeepTeam | null;
  /** Cards captured in the most recent capture (inspectable until next play per Seep rules) */
  lastCapturedCards: Card[];
  lastCapturedBy: Seat | null;
  cardsPlayedInDeal: number;

  /** Most recent action event for live narration & seat callout bubbles */
  lastAction: SeepActionEvent | null;
  actionSeq: number;

  /** Deal & Baazi tracking */
  dealNumber: number;
  /** Running lead in current Baazi: positive = Team A leads, negative = Team B leads */
  baaziDiff: number;
  baaziWinnerTeam: SeepTeam | null;
  lastDealResult: SeepDealResult | null;

  /** Cumulative session tally */
  teamABaazisWon: number;
  teamBBaazisWon: number;

  settings: SeepSettings;
}
