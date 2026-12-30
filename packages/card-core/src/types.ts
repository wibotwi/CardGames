export type Suit = 'clubs' | 'spades' | 'hearts' | 'diamonds';

export type Rank =
  | '2'
  | '3'
  | '4'
  | '5'
  | '6'
  | '7'
  | '8'
  | '9'
  | '10'
  | 'J'
  | 'Q'
  | 'K'
  | 'A';

export type DeckSize = 24 | 32 | 36 | 52;

export interface Card<R extends Rank = Rank> {
  id: string;
  suit: Suit;
  rank: R;
}

export type CardFaceStyle = 'classic' | 'russian' | 'minimal' | 'jumbo';

export type CardBackStyle =
  | 'crimson'
  | 'navy'
  | 'emerald'
  | 'obsidian'
  | 'tartan'
  | 'moroccan'
  | 'argyle'
  | 'gzhel';

export type Language = 'ru' | 'en';
export type ClubsNaming = 'trefy' | 'kresti';
export type AiDifficulty = 'easy' | 'medium' | 'hard';
export type AiSpeed = 'fast' | 'normal' | 'relaxed';
export type AnimationSpeed = 'slow' | 'normal' | 'fast' | 'fastest';
export type HandSortMode = 'suit' | 'value';
export type ValueSortTrumpPlacement = 'left' | 'mixed';
