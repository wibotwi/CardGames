import React from 'react';
import { ViewStyle } from 'react-native';
import {
  ALL_CARD_BACK_STYLES,
  ALL_CARD_FACE_STYLES,
  CardBack,
  PlayingCard as BasePlayingCard,
} from '@card-games/ui';
import { getCardPoints, isTopTrump, isTrump } from '../game/rules';
import {
  Card,
  CardFaceStyle,
  Language,
  Suit,
  TopTrumpMode,
} from '../game/types';
import { TRANSLATIONS } from '../i18n/translations';

export { ALL_CARD_BACK_STYLES, ALL_CARD_FACE_STYLES, CardBack };

interface KozelPlayingCardProps {
  card: Card;
  trumpSuit: Suit;
  topTrumpMode?: TopTrumpMode;
  language: Language;
  faceStyle?: CardFaceStyle;
  width: number;
  height: number;
  playable?: boolean;
  dimmed?: boolean;
  selected?: boolean;
  highlighted?: boolean;
  showPointHint?: boolean;
  hideTrumpBadges?: boolean;
  onPress?: () => void;
  style?: ViewStyle;
}

export const PlayingCard: React.FC<KozelPlayingCardProps> = ({
  card,
  trumpSuit,
  topTrumpMode = 'seven',
  language,
  faceStyle = 'classic',
  width,
  height,
  playable = false,
  dimmed = false,
  selected = false,
  highlighted = false,
  showPointHint = false,
  hideTrumpBadges = false,
  onPress,
  style,
}) => {
  const t = TRANSLATIONS[language];
  const trump = isTrump(card, trumpSuit, topTrumpMode);
  const topCard = isTopTrump(card, topTrumpMode);
  const pts = showPointHint ? getCardPoints(card) : undefined;

  return (
    <BasePlayingCard
      card={card}
      language={language}
      faceStyle={faceStyle}
      width={width}
      height={height}
      isTrump={trump}
      isTopTrump={topCard}
      topTrumpLabel={topCard ? t.topTrumpName[topTrumpMode].toUpperCase() : undefined}
      pointHint={pts}
      playable={playable}
      dimmed={dimmed}
      selected={selected}
      highlighted={highlighted}
      hideTrumpBadges={hideTrumpBadges}
      onPress={onPress}
      style={style}
    />
  );
};
