import React from 'react';
import { Image, Pressable, StyleSheet, Text, View, ViewStyle } from 'react-native';
import {
  Card,
  CardBackStyle,
  CardFaceStyle,
  Language,
  Rank,
  RANK_SHORT,
  Suit,
  SUIT_GLYPH,
  SUIT_NAMES,
} from '@card-games/core';
import { PALETTE } from './theme';

type CourtRank = 'J' | 'Q' | 'K';
type NumberRank = '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10';

const COURT_ART: Record<CardFaceStyle, Record<CourtRank, number>> = {
  classic: {
    K: require('../assets/cards/faces/classic_K.jpg'),
    Q: require('../assets/cards/faces/classic_Q.jpg'),
    J: require('../assets/cards/faces/classic_J.jpg'),
  },
  russian: {
    K: require('../assets/cards/faces/russian_K.jpg'),
    Q: require('../assets/cards/faces/russian_Q.jpg'),
    J: require('../assets/cards/faces/russian_J.jpg'),
  },
  minimal: {
    K: require('../assets/cards/faces/modern_K.jpg'),
    Q: require('../assets/cards/faces/modern_Q.jpg'),
    J: require('../assets/cards/faces/modern_J.jpg'),
  },
  jumbo: {
    K: require('../assets/cards/faces/classic_K.jpg'),
    Q: require('../assets/cards/faces/classic_Q.jpg'),
    J: require('../assets/cards/faces/classic_J.jpg'),
  },
};

const BACK_ART: Record<CardBackStyle, number> = {
  crimson: require('../assets/cards/backs/crimson.jpg'),
  navy: require('../assets/cards/backs/navy.jpg'),
  emerald: require('../assets/cards/backs/emerald.jpg'),
  obsidian: require('../assets/cards/backs/obsidian.jpg'),
  tartan: require('../assets/cards/backs/tartan.jpg'),
  moroccan: require('../assets/cards/backs/moroccan.jpg'),
  argyle: require('../assets/cards/backs/argyle.jpg'),
  gzhel: require('../assets/cards/backs/gzhel.jpg'),
};

export const ALL_CARD_FACE_STYLES: CardFaceStyle[] = [
  'classic',
  'jumbo',
  'russian',
  'minimal',
];

export const ALL_CARD_BACK_STYLES: CardBackStyle[] = [
  'crimson',
  'navy',
  'emerald',
  'obsidian',
  'tartan',
  'moroccan',
  'argyle',
  'gzhel',
];

type PipPos = [number, number, boolean];

const NUMBER_PIPS: Record<NumberRank, PipPos[]> = {
  '2': [
    [0.5, 0.16, false],
    [0.5, 0.84, true],
  ],
  '3': [
    [0.5, 0.14, false],
    [0.5, 0.5, false],
    [0.5, 0.86, true],
  ],
  '4': [
    [0.26, 0.16, false],
    [0.74, 0.16, false],
    [0.26, 0.84, true],
    [0.74, 0.84, true],
  ],
  '5': [
    [0.25, 0.15, false],
    [0.75, 0.15, false],
    [0.5, 0.5, false],
    [0.25, 0.85, true],
    [0.75, 0.85, true],
  ],
  '6': [
    [0.24, 0.14, false],
    [0.76, 0.14, false],
    [0.24, 0.5, false],
    [0.76, 0.5, false],
    [0.24, 0.86, true],
    [0.76, 0.86, true],
  ],
  '7': [
    [0.24, 0.14, false],
    [0.76, 0.14, false],
    [0.5, 0.32, false],
    [0.24, 0.5, false],
    [0.76, 0.5, false],
    [0.24, 0.86, true],
    [0.76, 0.86, true],
  ],
  '8': [
    [0.24, 0.14, false],
    [0.76, 0.14, false],
    [0.5, 0.32, false],
    [0.24, 0.5, false],
    [0.76, 0.5, false],
    [0.5, 0.68, true],
    [0.24, 0.86, true],
    [0.76, 0.86, true],
  ],
  '9': [
    [0.24, 0.12, false],
    [0.76, 0.12, false],
    [0.24, 0.37, false],
    [0.76, 0.37, false],
    [0.5, 0.5, false],
    [0.24, 0.63, true],
    [0.76, 0.63, true],
    [0.24, 0.88, true],
    [0.76, 0.88, true],
  ],
  '10': [
    [0.24, 0.12, false],
    [0.76, 0.12, false],
    [0.5, 0.25, false],
    [0.24, 0.38, false],
    [0.76, 0.38, false],
    [0.24, 0.62, true],
    [0.76, 0.62, true],
    [0.5, 0.75, true],
    [0.24, 0.88, true],
    [0.76, 0.88, true],
  ],
};

function isCourtRank(rank: Rank): rank is CourtRank {
  return rank === 'J' || rank === 'Q' || rank === 'K';
}

export function getCardInkColor(suit: Suit, faceStyle: CardFaceStyle): string {
  if (faceStyle === 'minimal') {
    switch (suit) {
      case 'hearts':
        return '#D62839';
      case 'diamonds':
        return '#1A65D6';
      case 'clubs':
        return '#157A4B';
      case 'spades':
        return '#131820';
    }
  }
  if (faceStyle === 'russian') {
    return suit === 'hearts' || suit === 'diamonds' ? '#A81D2B' : '#1E1A18';
  }
  return suit === 'hearts' || suit === 'diamonds'
    ? PALETTE.cardRed
    : PALETTE.cardBlack;
}

function getPaperColor(faceStyle: CardFaceStyle, dimmed: boolean): string {
  if (dimmed) {
    return faceStyle === 'russian' ? '#C7C1B2' : '#C8CECA';
  }
  switch (faceStyle) {
    case 'russian':
      return '#FAF1DD';
    case 'minimal':
      return '#FFFFFF';
    default:
      return PALETTE.cardPaper;
  }
}

export interface PlayingCardProps {
  card: Card;
  language: Language;
  faceStyle?: CardFaceStyle;
  width: number;
  height: number;
  /** Whether this card is a trump in the current game */
  isTrump?: boolean;
  /** Whether this card is a special top trump (e.g., ♣6 Shakha / ♣7 Kocherga in Kozel) */
  isTopTrump?: boolean;
  /** Optional short center banner text on special top trump cards */
  topTrumpLabel?: string;
  /** Optional point value hint displayed in bottom-left corner */
  pointHint?: number;
  playable?: boolean;
  dimmed?: boolean;
  selected?: boolean;
  highlighted?: boolean;
  hideTrumpBadges?: boolean;
  onPress?: () => void;
  style?: ViewStyle;
}

export const PlayingCard: React.FC<PlayingCardProps> = ({
  card,
  language,
  faceStyle = 'classic',
  width,
  height,
  isTrump = false,
  isTopTrump = false,
  topTrumpLabel,
  pointHint,
  playable = false,
  dimmed = false,
  selected = false,
  highlighted = false,
  hideTrumpBadges = false,
  onPress,
  style,
}) => {
  const trump = !hideTrumpBadges && isTrump;
  const topCard = !hideTrumpBadges && isTopTrump;
  const rankLabel = RANK_SHORT[language][card.rank];
  const suitGlyph = SUIT_GLYPH[card.suit];

  const isJumbo = faceStyle === 'jumbo';
  const isTen = card.rank === '10';
  const cornerRadius = Math.max(
    6,
    Math.round(width * (faceStyle === 'minimal' ? 0.13 : 0.11))
  );
  const cornerInsetX = Math.max(2, Math.round(width * 0.035));
  const cornerInsetY = Math.max(2, Math.round(height * 0.025));
  const baseRankSize = Math.max(
    9,
    Math.round(width * (faceStyle === 'minimal' ? 0.195 : 0.18))
  );
  const rankFontSize = isTen
    ? Math.max(8, Math.round(baseRankSize * 0.85))
    : baseRankSize;
  const smallSuitSize = Math.max(8, Math.round(width * 0.155));
  const centerSuitSize = Math.max(18, Math.round(width * 0.42));

  // Jumbo layout measurements
  const jumboHeaderH = Math.max(16, Math.round(height * 0.3));
  const jumboRankSize = Math.max(
    11,
    Math.round(width * (isTen ? 0.255 : 0.3))
  );
  const jumboSuitSize = Math.max(10, Math.round(width * 0.25));

  const inkColor = getCardInkColor(card.suit, faceStyle);
  const paperColor = getPaperColor(faceStyle, dimmed);
  const borderColor = dimmed
    ? 'rgba(120, 138, 130, 0.55)'
    : topCard
      ? PALETTE.gold
      : highlighted
        ? PALETTE.goldSoft
        : playable
          ? '#F6DF98'
          : trump
            ? '#D9B154'
            : faceStyle === 'russian'
              ? '#CBB993'
              : PALETTE.cardBorder;

  // Dedicated side gutters keep corner letters/suits completely clear of court portraits & pips
  const artPadX = Math.max(9, Math.round(width * 0.205));
  const artPadY = Math.max(6, Math.round(height * 0.095));
  const artW = Math.max(16, width - artPadX * 2);
  const artH = Math.max(24, height - artPadY * 2);

  const renderJumboArtwork = () => {
    const bodyRadius = Math.max(4, cornerRadius - 1);
    if (isCourtRank(card.rank)) {
      const portraitSrc = COURT_ART.jumbo[card.rank];
      // classic_K is double-headed; crop neatly to the upright top half so J/Q/K all look like single upright portraits
      const isDoubleHeaded = card.rank === 'K';
      return (
        <View
          pointerEvents="none"
          style={[
            styles.jumboArtBox,
            {
              top: jumboHeaderH,
              borderBottomLeftRadius: bodyRadius,
              borderBottomRightRadius: bodyRadius,
              borderTopColor: 'rgba(160, 142, 108, 0.28)',
              borderTopWidth: 1,
            },
          ]}
        >
          <Image
            source={portraitSrc}
            style={
              isDoubleHeaded
                ? styles.jumboKingCropImage
                : styles.jumboUprightCropImage
            }
            resizeMode="cover"
          />
        </View>
      );
    }

    if (card.rank === 'A') {
      const medallionSize = Math.round(width * 0.62);
      return (
        <View
          pointerEvents="none"
          style={[
            styles.jumboArtBox,
            styles.jumboSuitCenter,
            {
              top: jumboHeaderH,
              borderBottomLeftRadius: bodyRadius,
              borderBottomRightRadius: bodyRadius,
            },
          ]}
        >
          <View
            style={[
              styles.aceMedallion,
              {
                width: medallionSize,
                height: medallionSize,
                borderRadius: Math.round(medallionSize / 2),
              },
            ]}
          >
            <Text
              style={[
                styles.centerGlyph,
                {
                  fontSize: Math.round(width * 0.52),
                  color: inkColor,
                  lineHeight: Math.round(width * 0.56),
                },
              ]}
            >
              {suitGlyph}
            </Text>
          </View>
        </View>
      );
    }

    return (
      <View
        pointerEvents="none"
        style={[
          styles.jumboArtBox,
          styles.jumboSuitCenter,
          {
            top: jumboHeaderH,
            borderBottomLeftRadius: bodyRadius,
            borderBottomRightRadius: bodyRadius,
          },
        ]}
      >
        <Text
          style={[
            styles.centerGlyph,
            {
              fontSize: Math.round(width * 0.54),
              color: inkColor,
              lineHeight: Math.round(width * 0.58),
            },
          ]}
        >
          {suitGlyph}
        </Text>
        {topCard && topTrumpLabel && width >= 54 && (
          <Text
            style={[
              styles.topBannerLabel,
              { fontSize: Math.max(7, Math.round(width * 0.11)), marginTop: 1 },
            ]}
            numberOfLines={1}
          >
            {topTrumpLabel}
          </Text>
        )}
      </View>
    );
  };

  const renderCenterArtwork = () => {
    if (isJumbo) {
      return renderJumboArtwork();
    }

    if (isCourtRank(card.rank)) {
      const portraitSrc = COURT_ART[faceStyle][card.rank];
      return (
        <View
          style={[
            styles.courtFrame,
            {
              top: artPadY,
              left: artPadX,
              width: artW,
              height: artH,
              borderColor:
                faceStyle === 'russian'
                  ? 'rgba(182, 138, 52, 0.7)'
                  : faceStyle === 'minimal'
                    ? 'rgba(20, 34, 62, 0.25)'
                    : 'rgba(155, 132, 92, 0.55)',
            },
          ]}
        >
          <Image
            source={portraitSrc}
            style={styles.courtImage}
            resizeMode="cover"
          />
        </View>
      );
    }

    if (card.rank === 'A') {
      const medallionSize = Math.round(width * 0.5);
      return (
        <View style={styles.center}>
          <View
            style={[
              styles.aceMedallion,
              faceStyle === 'russian' && styles.aceMedallionRussian,
              faceStyle === 'minimal' && {
                borderColor: inkColor,
                backgroundColor: 'rgba(255,255,255,0.9)',
                borderWidth: 2,
              },
              {
                width: medallionSize,
                height: medallionSize,
                borderRadius: Math.round(medallionSize / 2),
              },
            ]}
          >
            <Text
              style={[
                styles.centerGlyph,
                {
                  fontSize: Math.round(centerSuitSize * 0.96),
                  color: inkColor,
                  lineHeight: Math.round(centerSuitSize * 1.04),
                },
              ]}
            >
              {suitGlyph}
            </Text>
          </View>
        </View>
      );
    }

    if (faceStyle === 'minimal' || width < 48) {
      return (
        <View style={styles.center}>
          <Text
            style={[
              styles.centerGlyph,
              {
                fontSize: Math.round(centerSuitSize * 0.92),
                color: inkColor,
                lineHeight: Math.round(centerSuitSize * 0.98),
              },
            ]}
          >
            {suitGlyph}
          </Text>
          {topCard && topTrumpLabel && width >= 54 && (
            <Text
              style={[
                styles.topBannerLabel,
                { fontSize: Math.max(7, Math.round(width * 0.11)) },
              ]}
              numberOfLines={1}
            >
              {topTrumpLabel}
            </Text>
          )}
        </View>
      );
    }

    const pips = NUMBER_PIPS[card.rank as NumberRank] ?? NUMBER_PIPS['6'];
    const pipFontSize = Math.max(8.5, Math.round(width * 0.165));
    const pipBoxTop = Math.max(9, Math.round(height * 0.12));
    const pipBoxLeft = Math.max(12, Math.round(width * 0.26));
    const pipBoxW = Math.max(14, width - pipBoxLeft * 2);
    const pipBoxH = Math.max(24, height - pipBoxTop * 2);

    return (
      <View
        pointerEvents="none"
        style={[
          styles.pipField,
          {
            top: pipBoxTop,
            left: pipBoxLeft,
            width: pipBoxW,
            height: pipBoxH,
          },
        ]}
      >
        {pips.map(([nx, ny, flipped], idx) => (
          <Text
            key={idx}
            style={[
              styles.pipGlyph,
              {
                fontSize: pipFontSize,
                lineHeight: pipFontSize + 2,
                color: inkColor,
                left: nx * pipBoxW - pipFontSize * 0.48,
                top: ny * pipBoxH - pipFontSize * 0.52,
                transform: flipped ? [{ rotate: '180deg' }] : undefined,
              },
            ]}
          >
            {suitGlyph}
          </Text>
        ))}
        {topCard && topTrumpLabel && width >= 54 && (
          <View style={styles.topPipBanner}>
            <Text
              style={[
                styles.topBannerLabel,
                { fontSize: Math.max(6.5, Math.round(width * 0.105)) },
              ]}
              numberOfLines={1}
            >
              {topTrumpLabel}
            </Text>
          </View>
        )}
      </View>
    );
  };

  const trumpBadgeBg = topCard
    ? PALETTE.gold
    : isJumbo && isCourtRank(card.rank)
      ? 'rgba(255, 250, 236, 0.92)'
      : 'rgba(217, 177, 84, 0.28)';

  const content = (
    <View
      style={[
        styles.card,
        {
          width,
          height,
          backgroundColor: paperColor,
          borderRadius: cornerRadius,
          borderColor,
          borderWidth: topCard || highlighted || playable ? 2 : trump ? 1.5 : 1,
          transform: [
            {
              translateY: selected ? -16 : playable ? -13 : dimmed ? 5 : 0,
            },
          ],
        },
        topCard && !dimmed && styles.topGlow,
        style,
      ]}
    >
      {faceStyle === 'russian' && (
        <View
          pointerEvents="none"
          style={[
            styles.atlasFrame,
            {
              borderRadius: Math.max(4, cornerRadius - 3),
              borderColor: topCard
                ? 'rgba(210, 158, 42, 0.55)'
                : 'rgba(176, 145, 92, 0.42)',
            },
          ]}
        />
      )}

      {trump && !dimmed && (
        <View
          pointerEvents="none"
          style={[
            styles.trumpTint,
            {
              borderRadius: cornerRadius - 1,
              backgroundColor: topCard
                ? 'rgba(229, 185, 78, 0.16)'
                : 'rgba(229, 185, 78, 0.07)',
            },
          ]}
        />
      )}

      {renderCenterArtwork()}

      {isJumbo ? (
        <View
          style={[
            styles.jumboHeader,
            {
              height: jumboHeaderH,
              paddingHorizontal: cornerInsetX + 1,
            },
          ]}
        >
          <View style={styles.jumboIndexRow}>
            <Text
              style={[
                styles.jumboRankText,
                {
                  fontSize: jumboRankSize,
                  lineHeight: jumboRankSize + 2,
                  color: inkColor,
                  letterSpacing: isTen ? -1.4 : -0.6,
                },
              ]}
              numberOfLines={1}
            >
              {rankLabel}
            </Text>
            <Text
              style={[
                styles.jumboSuitText,
                {
                  fontSize: jumboSuitSize,
                  lineHeight: jumboSuitSize + 2,
                  color: inkColor,
                  marginLeft: Math.max(1, Math.round(width * 0.03)),
                },
              ]}
              numberOfLines={1}
            >
              {suitGlyph}
            </Text>
          </View>
        </View>
      ) : (
        <View
          style={[
            styles.topCorner,
            { top: cornerInsetY, left: cornerInsetX },
          ]}
        >
          <Text
            style={[
              styles.rankText,
              {
                fontSize: rankFontSize,
                lineHeight: rankFontSize + 1,
                color: inkColor,
                letterSpacing: isTen ? -1.2 : -0.5,
              },
            ]}
            numberOfLines={1}
          >
            {rankLabel}
          </Text>
          <Text
            style={[
              styles.suitSmall,
              {
                fontSize: smallSuitSize,
                lineHeight: smallSuitSize + 1,
                color: inkColor,
              },
            ]}
          >
            {suitGlyph}
          </Text>
        </View>
      )}

      {(trump || topCard) && (
        <>
          <View
            style={[
              styles.trumpBadge,
              styles.trumpBadgeTopRight,
              {
                backgroundColor: topCard
                  ? PALETTE.gold
                  : 'rgba(217, 177, 84, 0.28)',
              },
            ]}
          >
            <Text
              style={[
                styles.trumpBadgeText,
                {
                  fontSize: Math.max(8, Math.round(width * 0.13)),
                  color: topCard ? '#1E1505' : '#8A6008',
                },
              ]}
            >
              {'★\uFE0E'}
            </Text>
          </View>
          <View
            style={[
              styles.trumpBadge,
              styles.trumpBadgeBottomLeft,
              {
                backgroundColor: trumpBadgeBg,
                borderWidth: isJumbo && isCourtRank(card.rank) && !topCard ? 0.75 : 0,
                borderColor: '#D9B154',
              },
            ]}
          >
            <Text
              style={[
                styles.trumpBadgeText,
                {
                  fontSize: Math.max(8, Math.round(width * 0.13)),
                  color: topCard ? '#1E1505' : '#8A6008',
                },
              ]}
            >
              {'★\uFE0E'}
            </Text>
          </View>
        </>
      )}

      {pointHint !== undefined && pointHint > 0 && !topCard && width >= 62 && (
        <View
          pointerEvents="none"
          style={[
            styles.ptsHintWrap,
            isJumbo
              ? {
                  bottom: 3,
                  right: 4,
                  backgroundColor: isCourtRank(card.rank)
                    ? 'rgba(255, 250, 236, 0.86)'
                    : 'transparent',
                }
              : {
                  bottom: trump ? Math.max(18, Math.round(width * 0.26)) : 4,
                  left: 5,
                },
          ]}
        >
          <Text
            style={[
              styles.ptsHintText,
              { fontSize: Math.max(7.5, Math.round(width * 0.115)) },
            ]}
          >
            {pointHint}
          </Text>
        </View>
      )}

      {!isJumbo && (
        <View
          style={[
            styles.bottomCorner,
            { bottom: cornerInsetY, right: cornerInsetX },
          ]}
        >
          <Text
            style={[
              styles.rankText,
              {
                fontSize: rankFontSize,
                lineHeight: rankFontSize + 1,
                color: inkColor,
                letterSpacing: isTen ? -1.2 : -0.5,
              },
            ]}
            numberOfLines={1}
          >
            {rankLabel}
          </Text>
          <Text
            style={[
              styles.suitSmall,
              {
                fontSize: smallSuitSize,
                lineHeight: smallSuitSize + 1,
                color: inkColor,
              },
            ]}
          >
            {suitGlyph}
          </Text>
        </View>
      )}

      {dimmed && (
        <View
          pointerEvents="none"
          style={[
            styles.dimmedVeil,
            { borderRadius: Math.max(4, cornerRadius - 1) },
          ]}
        />
      )}
    </View>
  );

  if (!onPress) {
    return content;
  }

  return (
    <Pressable
      onPress={onPress}
      disabled={!playable}
      accessibilityRole="button"
      accessibilityLabel={`${rankLabel} ${SUIT_NAMES[language][card.suit]}`}
      style={({ pressed }) => [
        pressed && playable ? { transform: [{ scale: 0.96 }] } : null,
      ]}
    >
      {content}
    </Pressable>
  );
};

export interface CardBackProps {
  width: number;
  height: number;
  backStyle?: CardBackStyle;
  style?: ViewStyle;
}

export const CardBack: React.FC<CardBackProps> = ({
  width,
  height,
  backStyle = 'crimson',
  style,
}) => {
  const radius = Math.max(4, Math.round(width * 0.12));
  const artSource = BACK_ART[backStyle] ?? BACK_ART.crimson;
  const pad = width >= 44 ? 3 : 1.5;

  return (
    <View
      style={[
        styles.cardBack,
        {
          width,
          height,
          borderRadius: radius,
          backgroundColor: '#F5EFE0',
          padding: pad,
        },
        style,
      ]}
    >
      <View
        style={[
          styles.cardBackImageWrap,
          { borderRadius: Math.max(2, radius - pad) },
        ]}
      >
        <Image source={artSource} style={styles.cardBackImage} resizeMode="cover" />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    position: 'relative',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.34,
    shadowRadius: 5,
    elevation: 5,
  },
  topGlow: {
    shadowColor: PALETTE.gold,
    shadowOpacity: 0.55,
    shadowRadius: 8,
    elevation: 8,
  },
  atlasFrame: {
    position: 'absolute',
    top: 3,
    right: 3,
    bottom: 3,
    left: 3,
    borderWidth: 1,
  },
  trumpTint: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  courtFrame: {
    position: 'absolute',
    borderRadius: 4,
    borderWidth: 1,
    overflow: 'hidden',
    backgroundColor: '#F7F1E2',
  },
  courtImage: {
    width: '100%',
    height: '100%',
  },
  jumboHeader: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    justifyContent: 'center',
  },
  jumboIndexRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  jumboRankText: {
    fontWeight: '900',
  },
  jumboSuitText: {
    fontWeight: '800',
  },
  jumboArtBox: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    overflow: 'hidden',
  },
  jumboSuitCenter: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  jumboKingCropImage: {
    position: 'absolute',
    top: 0,
    left: '-12%',
    width: '124%',
    height: '194%',
  },
  jumboUprightCropImage: {
    position: 'absolute',
    top: '-2%',
    left: '-6%',
    width: '112%',
    height: '158%',
  },
  aceMedallion: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(210, 170, 74, 0.65)',
    backgroundColor: 'rgba(229, 185, 78, 0.1)',
  },
  aceMedallionRussian: {
    borderWidth: 2,
    borderColor: '#C59A3A',
    backgroundColor: 'rgba(197, 154, 58, 0.14)',
  },
  pipField: {
    position: 'absolute',
  },
  pipGlyph: {
    position: 'absolute',
    fontWeight: '800',
  },
  topPipBanner: {
    position: 'absolute',
    left: -4,
    right: -4,
    top: '42%',
    backgroundColor: 'rgba(250, 241, 221, 0.92)',
    borderRadius: 4,
    paddingVertical: 1,
    alignItems: 'center',
    borderWidth: 0.75,
    borderColor: PALETTE.gold,
  },
  topCorner: {
    position: 'absolute',
    alignItems: 'center',
  },
  bottomCorner: {
    position: 'absolute',
    alignItems: 'center',
    transform: [{ rotate: '180deg' }],
  },
  rankText: {
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  suitSmall: {
    marginTop: -2,
  },
  trumpBadge: {
    position: 'absolute',
    borderRadius: 4,
    paddingHorizontal: 3.5,
    paddingVertical: 1,
  },
  trumpBadgeTopRight: {
    top: 2.5,
    right: 2.5,
  },
  trumpBadgeBottomLeft: {
    bottom: 2.5,
    left: 2.5,
  },
  trumpBadgeText: {
    fontWeight: '900',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerGlyph: {
    fontWeight: '700',
  },
  topBannerLabel: {
    color: '#7C570A',
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  ptsHintWrap: {
    position: 'absolute',
    borderRadius: 4,
    paddingHorizontal: 2.5,
  },
  ptsHintText: {
    color: 'rgba(24, 30, 36, 0.52)',
    fontWeight: '800',
  },
  dimmedVeil: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(18, 34, 26, 0.30)',
  },
  cardBack: {
    borderWidth: 0.75,
    borderColor: '#C5BBA4',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.28,
    shadowRadius: 2,
    elevation: 2,
  },
  cardBackImageWrap: {
    flex: 1,
    overflow: 'hidden',
  },
  cardBackImage: {
    width: '100%',
    height: '100%',
  },
});
