import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import { AnimationSpeed } from '@card-games/core';
import { PALETTE } from './theme';

export type TableSeatIndex = 0 | 1 | 2 | 3 | 4;

export const CARD_FLIGHT_MS: Record<AnimationSpeed, number> = {
  slow: 540,
  normal: 360,
  fast: 200,
  fastest: 0,
};

export const TABLE_SWEEP_MS: Record<AnimationSpeed, number> = {
  slow: 460,
  normal: 320,
  fast: 180,
  fastest: 0,
};

export interface SeatOriginOffset {
  x: number;
  y: number;
  rotateDeg: number;
}

/**
 * Computes the screen-space vector from a player's seat toward the center table arena,
 * matching symmetric around-the-table layouts for 2P, 3P (triangle), 4P (diamond), and 5P (pentagon).
 */
export function getSeatOriginOffset(
  seat: TableSeatIndex,
  playerCount: number,
  feltW: number,
  feltH: number
): SeatOriginOffset {
  const w = Math.max(feltW, 300);
  const h = Math.max(feltH, 360);
  const isThree = playerCount === 3;
  const isFive = playerCount === 5;

  switch (seat) {
    case 0:
      return { x: 0, y: Math.round(h * 0.44), rotateDeg: -7 };
    case 1:
      if (isThree) {
        return { x: -Math.round(w * 0.34), y: -Math.round(h * 0.36), rotateDeg: -16 };
      }
      if (isFive) {
        return { x: -Math.round(w * 0.44), y: Math.round(h * 0.06), rotateDeg: -22 };
      }
      return { x: -Math.round(w * 0.44), y: -8, rotateDeg: -22 };
    case 2:
      return isFive
        ? { x: -Math.round(w * 0.34), y: -Math.round(h * 0.38), rotateDeg: -16 }
        : { x: 0, y: -Math.round(h * 0.38), rotateDeg: 9 };
    case 3:
      if (isThree) {
        return { x: Math.round(w * 0.34), y: -Math.round(h * 0.36), rotateDeg: 16 };
      }
      if (isFive) {
        return { x: Math.round(w * 0.44), y: Math.round(h * 0.06), rotateDeg: 22 };
      }
      return { x: Math.round(w * 0.44), y: -8, rotateDeg: 22 };
    case 4:
      return { x: Math.round(w * 0.34), y: -Math.round(h * 0.38), rotateDeg: 16 };
  }
}

export interface AnimatedTableCardProps {
  fromSeat: TableSeatIndex;
  playerCount: number;
  feltWidth: number;
  feltHeight: number;
  durationMs: number;
  landedRotateDeg?: number;
  skipAnimation?: boolean;
  isLatest?: boolean;
  children: React.ReactNode;
}

/**
 * Smoothly glides a newly played card from its owner's seat onto the felt table,
 * settling with a natural scale & angle like tossing a real card onto a table.
 */
export const AnimatedTableCard: React.FC<AnimatedTableCardProps> = ({
  fromSeat,
  playerCount,
  feltWidth,
  feltHeight,
  durationMs,
  landedRotateDeg = 0,
  skipAnimation = false,
  isLatest = false,
  children,
}) => {
  const originRef = useRef<SeatOriginOffset>(
    getSeatOriginOffset(fromSeat, playerCount, feltWidth, feltHeight)
  );
  const effectiveSkip = skipAnimation || durationMs <= 0;
  const progress = useRef(new Animated.Value(effectiveSkip ? 1 : 0)).current;

  useEffect(() => {
    if (effectiveSkip) {
      progress.setValue(1);
      return;
    }
    const anim = Animated.timing(progress, {
      toValue: 1,
      duration: durationMs,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: Platform.OS !== 'web',
    });
    anim.start();
    return () => anim.stop();
    // Intentionally animate only once on initial mount of this card instance
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const origin = originRef.current;

  const translateX = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [origin.x, 0],
  });
  const translateY = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [origin.y, 0],
  });
  const scale = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0.68, 1],
  });
  const rotate = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [`${origin.rotateDeg}deg`, `${landedRotateDeg}deg`],
  });
  const opacity = progress.interpolate({
    inputRange: [0, 0.22, 1],
    outputRange: [0.25, 1, 1],
  });

  return (
    <Animated.View
      style={{
        opacity,
        transform: [{ translateX }, { translateY }, { scale }, { rotate }],
      }}
    >
      <View style={isLatest ? styles.latestGlow : undefined}>{children}</View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  latestGlow: {
    borderRadius: 10,
    shadowColor: PALETTE.gold,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.72,
    shadowRadius: 8,
    elevation: 6,
  },
});
