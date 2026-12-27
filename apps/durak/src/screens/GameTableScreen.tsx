import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  AiSpeed,
  Card,
  isRedSuit,
  SUIT_GLYPH,
  SUIT_NAMES,
} from '@card-games/core';
import {
  CardBack,
  PALETTE,
  PlayingCard,
  triggerLightHaptic,
  triggerSelectionHaptic,
  triggerSuccessHaptic,
  useTableLayout,
} from '@card-games/ui';
import { SettingsModal } from '../components/SettingsModal';
import { chooseAiAttackAction, chooseAiDefenseAction } from '../game/ai';
import {
  collectBout,
  declareTake,
  passThrowIn,
  playAttackCard,
  playDefenseCard,
  transferAttack,
  updateDurakSettings,
} from '../game/engine';
import {
  canBeatCard,
  getAllPlayableDefenseCards,
  getLegalAttackCards,
  getLegalTransferCards,
  getUndefendedIndices,
  isTrumpCard,
} from '../game/rules';
import { DurakSettings, DurakState, Seat } from '../game/types';
import { DURAK_TRANSLATIONS } from '../i18n/translations';

const AI_DELAY_MS: Record<AiSpeed, number> = {
  fast: 280,
  normal: 540,
  relaxed: 880,
};

interface GameTableScreenProps {
  state: DurakState;
  onUpdateState: (updater: (prev: DurakState) => DurakState) => void;
  onUpdateGlobalSettings: (patch: Partial<DurakSettings>) => void;
  onPlayAgain: () => void;
  onBackToMenu: () => void;
}

export const GameTableScreen: React.FC<GameTableScreenProps> = ({
  state,
  onUpdateState,
  onUpdateGlobalSettings,
  onPlayAgain,
  onBackToMenu,
}) => {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [selectedAttackIdx, setSelectedAttackIdx] = useState<number | null>(null);
  const layout = useTableLayout();

  const lang = state.settings.language;
  const t = DURAK_TRANSLATIONS[lang];
  const faceStyle = state.settings.cardFaceStyle;
  const backStyle = state.settings.cardBackStyle;
  const isCompactLandscape = layout.isLandscape && !layout.isTablet;

  const isHumanAttacking =
    (state.phase === 'attack' || state.phase === 'throwInAfterTake') &&
    state.activeActorSeat === 0;
  const isHumanDefending =
    state.phase === 'defend' && state.defenderSeat === 0;
  const isHumanTurn = isHumanAttacking || isHumanDefending;

  const undefendedIndices = useMemo(
    () => getUndefendedIndices(state.table),
    [state.table]
  );

  // Keep selected undefended target valid
  const activeTargetIdx = useMemo(() => {
    if (!isHumanDefending || undefendedIndices.length === 0) return null;
    if (
      selectedAttackIdx !== null &&
      undefendedIndices.includes(selectedAttackIdx)
    ) {
      return selectedAttackIdx;
    }
    return undefendedIndices[0];
  }, [isHumanDefending, undefendedIndices, selectedAttackIdx]);

  useEffect(() => {
    if (state.phase !== 'defend') {
      setSelectedAttackIdx(null);
    }
  }, [state.phase]);

  // Playable card IDs for human hand
  const legalTransferCards = useMemo(
    () => (isHumanDefending ? getLegalTransferCards(state) : []),
    [isHumanDefending, state]
  );

  const playableCardIds = useMemo(() => {
    if (isHumanAttacking) {
      return new Set(getLegalAttackCards(state, 0).map((c) => c.id));
    }
    if (isHumanDefending) {
      return new Set(getAllPlayableDefenseCards(state).map((c) => c.id));
    }
    return new Set<string>();
  }, [isHumanAttacking, isHumanDefending, state]);

  // AI turn timer
  useEffect(() => {
    if (state.phase === 'gameOver' || state.phase === 'boutComplete') return;

    const isAiTurn =
      ((state.phase === 'attack' || state.phase === 'throwInAfterTake') &&
        state.activeActorSeat !== 0) ||
      (state.phase === 'defend' && state.defenderSeat !== 0);

    if (!isAiTurn) return;

    const timer = setTimeout(() => {
      onUpdateState((prev) => {
        if (prev.phase === 'attack' || prev.phase === 'throwInAfterTake') {
          if (prev.activeActorSeat === 0) return prev;
          const decision = chooseAiAttackAction(prev, prev.activeActorSeat);
          return decision.type === 'play'
            ? playAttackCard(prev, prev.activeActorSeat, decision.cardId)
            : passThrowIn(prev, prev.activeActorSeat);
        }
        if (prev.phase === 'defend' && prev.defenderSeat !== 0) {
          const decision = chooseAiDefenseAction(prev);
          if (decision.type === 'transfer') {
            return transferAttack(prev, decision.cardId);
          }
          if (decision.type === 'defend') {
            return playDefenseCard(prev, decision.targetIndex, decision.cardId);
          }
          return declareTake(prev);
        }
        return prev;
      });
    }, AI_DELAY_MS[state.settings.aiSpeed]);

    return () => clearTimeout(timer);
  }, [
    state.phase,
    state.activeActorSeat,
    state.defenderSeat,
    state.table.length,
    state.passedSeats.length,
    state.settings.aiSpeed,
    onUpdateState,
  ]);

  // Trigger success haptic on victory
  useEffect(() => {
    if (state.phase === 'gameOver' && state.loserSeat !== 0) {
      triggerSuccessHaptic();
    }
  }, [state.phase, state.loserSeat]);

  const handleCardPress = useCallback(
    (card: Card) => {
      if (isHumanAttacking) {
        triggerLightHaptic();
        onUpdateState((prev) => playAttackCard(prev, 0, card.id));
        return;
      }

      if (isHumanDefending) {
        const canBeatSelected =
          activeTargetIdx !== null &&
          canBeatCard(state.table[activeTargetIdx].attack, card, state.trumpSuit);

        // Find any undefended card this card can beat
        const beatableIdx = canBeatSelected
          ? activeTargetIdx
          : undefendedIndices.find((idx) =>
              canBeatCard(state.table[idx].attack, card, state.trumpSuit)
            ) ?? null;

        const canTransferWithCard = legalTransferCards.some(
          (c) => c.id === card.id
        );

        if (beatableIdx !== null) {
          triggerLightHaptic();
          onUpdateState((prev) => playDefenseCard(prev, beatableIdx, card.id));
        } else if (canTransferWithCard) {
          triggerSelectionHaptic();
          onUpdateState((prev) => transferAttack(prev, card.id));
        }
      }
    },
    [
      isHumanAttacking,
      isHumanDefending,
      activeTargetIdx,
      state.table,
      state.trumpSuit,
      undefendedIndices,
      legalTransferCards,
      onUpdateState,
    ]
  );

  const handlePass = useCallback(() => {
    triggerLightHaptic();
    onUpdateState((prev) => passThrowIn(prev, 0));
  }, [onUpdateState]);

  const handleTake = useCallback(() => {
    triggerLightHaptic();
    onUpdateState((prev) => declareTake(prev));
  }, [onUpdateState]);

  const handleTransfer = useCallback(() => {
    if (legalTransferCards.length === 0) return;
    triggerSelectionHaptic();
    // Pick lowest-value transfer card (non-trump preferred)
    const sorted = [...legalTransferCards].sort((a, b) => {
      const aT = isTrumpCard(a, state.trumpSuit) ? 1 : 0;
      const bT = isTrumpCard(b, state.trumpSuit) ? 1 : 0;
      return aT - bT;
    });
    onUpdateState((prev) => transferAttack(prev, sorted[0].id));
  }, [legalTransferCards, state.trumpSuit, onUpdateState]);

  const handleCollectBout = useCallback(() => {
    triggerLightHaptic();
    onUpdateState((prev) => collectBout(prev));
  }, [onUpdateState]);

  const handleUpdateSettings = useCallback(
    (patch: Partial<DurakSettings>) => {
      onUpdateGlobalSettings(patch);
      onUpdateState((prev) => updateDurakSettings(prev, patch));
    },
    [onUpdateGlobalSettings, onUpdateState]
  );

  // Status banner text
  let statusText = '';
  let statusAccent = false;
  if (state.phase === 'boutComplete') {
    statusText =
      state.lastBoutResult === 'beaten'
        ? t.boutBeatenBanner
        : t.boutTakenBanner(t.seatNames[state.defenderSeat]);
    statusAccent = true;
  } else if (isHumanAttacking) {
    statusText =
      state.table.length === 0
        ? t.yourAttackLead
        : state.phase === 'throwInAfterTake'
          ? t.yourThrowInAfterTake
          : t.yourThrowIn;
    statusAccent = true;
  } else if (isHumanDefending) {
    statusText =
      undefendedIndices.length > 1 ? t.selectTargetHint : t.yourDefense;
    statusAccent = true;
  } else if (state.phase !== 'gameOver') {
    const actor =
      state.phase === 'defend' ? state.defenderSeat : state.activeActorSeat;
    statusText = t.waitingFor(t.seatNames[actor]);
  }

  const getRoleBadge = (seat: Seat): string | null => {
    if (state.hands[seat].length === 0 && state.deck.length === 0) {
      return t.roleOut;
    }
    if (seat === state.defenderSeat) {
      return state.defenderTaking ? t.roleTaking : t.roleDefend;
    }
    if (seat === state.attackerSeat) {
      return t.roleAttack;
    }
    if (
      (state.phase === 'attack' || state.phase === 'throwInAfterTake') &&
      state.activeActorSeat === seat
    ) {
      return t.roleThrowIn;
    }
    return null;
  };

  const isTeams = state.gameFormat === 'teams2v2';
  const isFivePlayer = state.seats.includes(4);

  const renderOpponent = (seat: Seat, side: 'top' | 'left' | 'right') => {
    if (!state.seats.includes(seat)) return null;
    const count = state.hands[seat].length;
    const isActive =
      (state.phase === 'defend' && state.defenderSeat === seat) ||
      ((state.phase === 'attack' || state.phase === 'throwInAfterTake') &&
        state.activeActorSeat === seat);
    const role = getRoleBadge(seat);
    const isSide = side !== 'top';
    const isPartner = isTeams && seat === 2;
    const visibleBacks = Math.min(count, isSide ? 5 : isFivePlayer ? 5 : 8);

    return (
      <View
        style={[
          styles.opponentWrap,
          isSide && styles.opponentSideWrap,
        ]}
      >
        <View
          style={[
            styles.seatBadge,
            isActive && styles.seatBadgeActive,
            isPartner && styles.seatBadgePartner,
          ]}
        >
          {isTeams && (
            <View
              style={[
                styles.teamDot,
                { backgroundColor: isPartner ? '#69E09C' : '#E05A66' },
              ]}
            />
          )}
          <Text style={styles.seatName} numberOfLines={1}>
            {isPartner ? t.partnerLabel : t.seatNames[seat]}
          </Text>
          {count > 0 && <Text style={styles.seatCount}>({count})</Text>}
        </View>
        {role && (
          <View
            style={[
              styles.roleChip,
              seat === state.defenderSeat && styles.roleChipDefend,
            ]}
          >
            <Text style={styles.roleChipText}>{role}</Text>
          </View>
        )}
        {count > 0 && (
          <View style={[styles.miniFan, isSide && styles.miniFanVertical]}>
            {Array.from({ length: visibleBacks }).map((_, idx) => (
              <View
                key={idx}
                style={
                  isSide
                    ? { marginTop: idx === 0 ? 0 : -Math.round(layout.miniCardHeight * 0.62) }
                    : { marginLeft: idx === 0 ? 0 : -Math.round(layout.miniCardWidth * 0.42) }
                }
              >
                <CardBack
                  width={layout.miniCardWidth}
                  height={layout.miniCardHeight}
                  backStyle={backStyle}
                />
              </View>
            ))}
          </View>
        )}
      </View>
    );
  };

  // Sizing for battle arena pairs
  const pairCardW = Math.round(
    isCompactLandscape
      ? Math.min(54, layout.trickCardWidth * 0.96)
      : Math.min(72, layout.trickCardWidth * 0.94)
  );
  const pairCardH = Math.round(pairCardW * 1.42);

  // Hand sizing for human player (gracefully scales overlap for large Durak hands!)
  const humanHand = state.hands[0];
  const handCardW = isCompactLandscape
    ? Math.max(46, Math.round(layout.handCardWidth * 0.94))
    : layout.handCardWidth;
  const handCardH = Math.round(handCardW * 1.42);
  const usableHandW = layout.tableMaxWidth - 24;
  const dynamicOverlap = useMemo(() => {
    if (humanHand.length <= 1) return 0;
    const idealStep = Math.floor(
      (usableHandW - handCardW) / Math.max(1, humanHand.length - 1)
    );
    const clampedStep = Math.max(
      Math.round(handCardW * 0.36),
      Math.min(Math.round(handCardW * 0.9), idealStep)
    );
    return clampedStep - handCardW;
  }, [humanHand.length, usableHandW, handCardW]);

  const deckCardW = isCompactLandscape ? 38 : 48;
  const deckCardH = Math.round(deckCardW * 1.42);

  const isDrawGame =
    state.phase === 'gameOver' &&
    (isTeams ? state.loserTeam === null : state.loserSeat === null);
  const playerWonGame =
    state.phase === 'gameOver' &&
    !isDrawGame &&
    (isTeams ? state.loserTeam === 'B' : state.loserSeat !== 0);

  return (
    <SafeAreaView
      style={styles.safeArea}
      edges={isCompactLandscape ? ['left', 'right'] : ['top', 'bottom', 'left', 'right']}
    >
      <View style={[styles.root, { maxWidth: layout.tableMaxWidth }]}>
        {/* Clean 1-row Top HUD */}
        <View style={[styles.topBar, isCompactLandscape && styles.topBarCompact]}>
          <Pressable onPress={onBackToMenu} style={styles.iconBtn} hitSlop={8}>
            <Text style={styles.iconBtnText}>☰</Text>
          </Pressable>

          <View style={styles.hudCenterPill}>
            {isTeams && (
              <>
                <Text style={styles.hudTeamTag}>{t.formatShortLabels.teams2v2}</Text>
                <Text style={styles.hudSep}>·</Text>
              </>
            )}
            <Text style={styles.hudModeText}>{t.modeLabels[state.settings.mode]}</Text>
            <Text style={styles.hudSep}>·</Text>
            <Text
              style={[
                styles.hudTrumpText,
                { color: isRedSuit(state.trumpSuit) ? '#FF7D85' : PALETTE.textPrimary },
              ]}
            >
              {SUIT_GLYPH[state.trumpSuit]}
            </Text>
            <Text style={styles.hudSep}>·</Text>
            <Text style={styles.hudScoreText}>
              🏆 {state.sessionWins}:{state.sessionLosses}
            </Text>
          </View>

          <Pressable onPress={() => setSettingsOpen(true)} style={styles.iconBtn} hitSlop={8}>
            <Text style={styles.iconBtnText}>⚙</Text>
          </Pressable>
        </View>

        {/* Main Felt Table */}
        <View style={styles.feltOuter}>
          <View style={[styles.felt, isCompactLandscape && styles.feltCompact]}>
            {/* Classic Draw Deck + Face-Up Sideways Trump Card */}
            <View style={styles.deckCorner}>
              {state.deck.length > 0 && state.trumpCard ? (
                <View style={styles.deckStackWrap}>
                  {/* Sideways face-up trump card peeking out */}
                  <View
                    style={[
                      styles.trumpPeekWrap,
                      {
                        left: Math.round(deckCardW * 0.42),
                        top: Math.round((deckCardH - deckCardW) * 0.5),
                      },
                    ]}
                  >
                    <View style={{ transform: [{ rotate: '90deg' }] }}>
                      <PlayingCard
                        card={state.trumpCard}
                        language={lang}
                        faceStyle={faceStyle}
                        width={deckCardW}
                        height={deckCardH}
                        isTrump
                        hideTrumpBadges
                      />
                    </View>
                  </View>
                  {/* Face-down deck stack on top */}
                  {state.deck.length > 1 && (
                    <CardBack
                      width={deckCardW}
                      height={deckCardH}
                      backStyle={backStyle}
                    />
                  )}
                  <View style={styles.deckCountBadge}>
                    <Text style={styles.deckCountText}>{state.deck.length}</Text>
                  </View>
                </View>
              ) : (
                <View style={styles.emptyDeckBadge}>
                  <Text
                    style={[
                      styles.emptyDeckSuit,
                      { color: isRedSuit(state.trumpSuit) ? '#FF7D85' : PALETTE.textPrimary },
                    ]}
                  >
                    {SUIT_GLYPH[state.trumpSuit]}
                  </Text>
                  <Text style={styles.emptyDeckSub}>
                    {SUIT_NAMES[lang][state.trumpSuit].split(' ')[0]}
                  </Text>
                </View>
              )}
              {state.discardPile.length > 0 && (
                <Text style={styles.discardCountText}>
                  {t.discardLabel(state.discardPile.length)}
                </Text>
              )}
            </View>

            {/* Top Opponent(s): Seat 2 (in 2P/4P/2v2), or Seats 2 & 4 side-by-side (in 5P) */}
            <View style={[styles.topSeatSlot, isFivePlayer && styles.topSeatSlotFive]}>
              {renderOpponent(2, 'top')}
              {isFivePlayer && renderOpponent(4, 'top')}
            </View>

            {/* Middle Row: West (1) · Battle Arena · East (3) */}
            <View style={styles.middleRow}>
              <View style={styles.sideSlot}>{renderOpponent(1, 'left')}</View>

              <View style={styles.battleArena}>
                <View style={styles.pairsGrid}>
                  {state.table.map((pair, idx) => {
                    const isSelectable =
                      isHumanDefending && pair.defense === null;
                    const isSelectedTarget =
                      isSelectable && activeTargetIdx === idx;
                    return (
                      <Pressable
                        key={`${pair.attack.id}_${idx}`}
                        disabled={!isSelectable}
                        onPress={() => {
                          triggerSelectionHaptic();
                          setSelectedAttackIdx(idx);
                        }}
                        style={[
                          styles.pairSlot,
                          {
                            width: pairCardW + 14,
                            height: pairCardH + 18,
                          },
                        ]}
                      >
                        <PlayingCard
                          card={pair.attack}
                          language={lang}
                          faceStyle={faceStyle}
                          width={pairCardW}
                          height={pairCardH}
                          isTrump={isTrumpCard(pair.attack, state.trumpSuit)}
                          highlighted={isSelectedTarget}
                        />
                        {pair.defense && (
                          <View style={styles.defenseOverlay}>
                            <PlayingCard
                              card={pair.defense}
                              language={lang}
                              faceStyle={faceStyle}
                              width={pairCardW}
                              height={pairCardH}
                              isTrump={isTrumpCard(pair.defense, state.trumpSuit)}
                            />
                          </View>
                        )}
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View style={styles.sideSlot}>{renderOpponent(3, 'right')}</View>
            </View>

            {/* Status Pill & Action Buttons */}
            <View style={styles.bottomControls}>
              {statusText !== '' && (
                <View
                  style={[
                    styles.statusPill,
                    statusAccent && styles.statusPillAccent,
                  ]}
                >
                  <Text
                    style={[
                      styles.statusText,
                      statusAccent && styles.statusTextAccent,
                    ]}
                  >
                    {statusText}
                  </Text>
                </View>
              )}

              <View style={styles.actionRow}>
                {isHumanAttacking && state.table.length > 0 && (
                  <Pressable
                    onPress={handlePass}
                    style={({ pressed }) => [
                      styles.goldActionBtn,
                      pressed && { opacity: 0.86 },
                    ]}
                  >
                    <Text style={styles.goldActionText}>
                      {state.phase === 'throwInAfterTake'
                        ? t.btnLetTake
                        : t.btnBito}
                    </Text>
                  </Pressable>
                )}

                {isHumanDefending && (
                  <>
                    <Pressable
                      onPress={handleTake}
                      style={({ pressed }) => [
                        styles.dangerActionBtn,
                        pressed && { opacity: 0.86 },
                      ]}
                    >
                      <Text style={styles.dangerActionText}>{t.btnTake}</Text>
                    </Pressable>

                    {legalTransferCards.length > 0 && (
                      <Pressable
                        onPress={handleTransfer}
                        style={({ pressed }) => [
                          styles.goldActionBtn,
                          pressed && { opacity: 0.86 },
                        ]}
                      >
                        <Text style={styles.goldActionText}>
                          ⇄ {t.btnTransfer}
                        </Text>
                      </Pressable>
                    )}
                  </>
                )}
              </View>
            </View>

            {/* Tap-anywhere overlay when bout is complete */}
            {state.phase === 'boutComplete' && (
              <Pressable
                onPress={handleCollectBout}
                style={styles.tapAnywhereOverlay}
              />
            )}
          </View>
        </View>

        {/* Human Player Hand */}
        <View style={[styles.handArea, isCompactLandscape && styles.handAreaCompact]}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.handRow}
          >
            {humanHand.map((card, idx) => {
              const playable = isHumanTurn && playableCardIds.has(card.id);
              const dimmed = isHumanTurn && !playable;
              return (
                <View
                  key={card.id}
                  style={{
                    marginLeft: idx === 0 ? 0 : dynamicOverlap,
                    zIndex: playable ? 20 + idx : idx,
                  }}
                >
                  <PlayingCard
                    card={card}
                    language={lang}
                    faceStyle={faceStyle}
                    width={handCardW}
                    height={handCardH}
                    isTrump={isTrumpCard(card, state.trumpSuit)}
                    playable={playable}
                    dimmed={dimmed}
                    onPress={() => handleCardPress(card)}
                  />
                </View>
              );
            })}
          </ScrollView>
        </View>
      </View>

      {/* Game Over Modal */}
      <Modal visible={state.phase === 'gameOver'} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.gameOverCard}>
            <Text style={styles.gameOverEmoji}>
              {isDrawGame ? '🤝' : playerWonGame ? '🏆' : '🃏'}
            </Text>
            <Text
              style={[
                styles.gameOverTitle,
                {
                  color: isDrawGame
                    ? PALETTE.goldSoft
                    : playerWonGame
                      ? '#69E09C'
                      : '#FF8A8A',
                },
              ]}
            >
              {isDrawGame
                ? t.gameOverDrawTitle
                : isTeams
                  ? playerWonGame
                    ? t.gameOverTeamWinTitle
                    : t.gameOverTeamLoseTitle
                  : playerWonGame
                    ? t.gameOverWinTitle
                    : t.gameOverLoseTitle}
            </Text>
            <Text style={styles.gameOverSub}>
              {isDrawGame
                ? t.gameOverDrawSub
                : isTeams
                  ? playerWonGame
                    ? t.gameOverTeamWinSub
                    : t.gameOverTeamLoseSub
                  : state.loserSeat !== null
                    ? t.gameOverDurakSub(t.seatNames[state.loserSeat])
                    : ''}
            </Text>

            <View style={styles.gameOverDivider} />

            <View style={styles.gameOverStatsRow}>
              <Text style={styles.gameOverMeta}>{t.sessionScoreLabel}</Text>
              <Text style={styles.gameOverNums}>
                {state.sessionWins} / {state.sessionLosses} / {state.sessionDraws}
              </Text>
            </View>
            <Text style={styles.gameOverBouts}>{t.boutsPlayed(state.boutNumber)}</Text>

            <View style={styles.gameOverBtns}>
              <Pressable onPress={onBackToMenu} style={styles.secondaryModalBtn}>
                <Text style={styles.secondaryModalText}>{t.btnBackToMenu}</Text>
              </Pressable>
              <Pressable onPress={onPlayAgain} style={styles.primaryModalBtn}>
                <Text style={styles.primaryModalText}>{t.btnNextGame}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <SettingsModal
        visible={settingsOpen}
        settings={state.settings}
        onUpdate={handleUpdateSettings}
        onClose={() => setSettingsOpen(false)}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: PALETTE.feltDeep,
  },
  root: {
    flex: 1,
    width: '100%',
    alignSelf: 'center',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 6,
    gap: 8,
  },
  topBarCompact: {
    paddingVertical: 3,
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: PALETTE.surfaceDark,
    borderWidth: 1,
    borderColor: PALETTE.surfaceBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtnText: {
    color: PALETTE.goldSoft,
    fontSize: 17,
    fontWeight: '800',
  },
  hudCenterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: PALETTE.surfaceDark,
    borderWidth: 1,
    borderColor: PALETTE.surfaceBorder,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  hudModeText: {
    color: PALETTE.textPrimary,
    fontSize: 12.5,
    fontWeight: '800',
  },
  hudSep: {
    color: PALETTE.textMuted,
    fontSize: 12,
  },
  hudTrumpText: {
    fontSize: 15,
    fontWeight: '900',
  },
  hudScoreText: {
    color: PALETTE.goldSoft,
    fontSize: 12.5,
    fontWeight: '800',
  },
  feltOuter: {
    flex: 1,
    paddingHorizontal: 8,
    paddingBottom: 4,
  },
  felt: {
    flex: 1,
    position: 'relative',
    backgroundColor: PALETTE.feltMid,
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: PALETTE.feltRing,
    paddingHorizontal: 8,
    paddingVertical: 8,
    justifyContent: 'space-between',
    overflow: 'hidden',
  },
  feltCompact: {
    borderRadius: 16,
    paddingVertical: 4,
  },
  deckCorner: {
    position: 'absolute',
    top: 10,
    left: 10,
    zIndex: 8,
    alignItems: 'flex-start',
  },
  deckStackWrap: {
    position: 'relative',
    width: 82,
    height: 70,
  },
  trumpPeekWrap: {
    position: 'absolute',
  },
  deckCountBadge: {
    position: 'absolute',
    bottom: 2,
    left: 4,
    backgroundColor: 'rgba(5, 22, 16, 0.9)',
    borderWidth: 1,
    borderColor: PALETTE.gold,
    borderRadius: 8,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  deckCountText: {
    color: PALETTE.goldSoft,
    fontSize: 10.5,
    fontWeight: '900',
  },
  emptyDeckBadge: {
    backgroundColor: 'rgba(5, 22, 16, 0.55)',
    borderWidth: 1,
    borderColor: 'rgba(229, 185, 78, 0.35)',
    borderRadius: 12,
    paddingHorizontal: 9,
    paddingVertical: 5,
    alignItems: 'center',
  },
  emptyDeckSuit: {
    fontSize: 20,
    fontWeight: '900',
  },
  emptyDeckSub: {
    color: PALETTE.textMuted,
    fontSize: 9.5,
    fontWeight: '700',
  },
  discardCountText: {
    color: PALETTE.textMuted,
    fontSize: 10,
    fontWeight: '700',
    marginTop: 2,
  },
  topSeatSlot: {
    alignItems: 'center',
    minHeight: 46,
  },
  middleRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sideSlot: {
    minWidth: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  opponentWrap: {
    alignItems: 'center',
    gap: 3,
  },
  opponentSideWrap: {
    maxWidth: 66,
  },
  seatBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: PALETTE.surfaceDark,
    borderWidth: 1,
    borderColor: PALETTE.surfaceBorder,
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  seatBadgeActive: {
    borderColor: PALETTE.gold,
    backgroundColor: 'rgba(229, 185, 78, 0.22)',
  },
  seatName: {
    color: PALETTE.textPrimary,
    fontSize: 11.5,
    fontWeight: '800',
  },
  seatCount: {
    color: PALETTE.goldSoft,
    fontSize: 10.5,
    fontWeight: '800',
  },
  roleChip: {
    backgroundColor: 'rgba(229, 185, 78, 0.22)',
    borderRadius: 7,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  roleChipDefend: {
    backgroundColor: 'rgba(217, 67, 79, 0.28)',
  },
  roleChipText: {
    color: PALETTE.goldSoft,
    fontSize: 9.5,
    fontWeight: '800',
  },
  miniFan: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  miniFanVertical: {
    flexDirection: 'column',
  },
  battleArena: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  pairsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    maxWidth: 340,
  },
  pairSlot: {
    position: 'relative',
  },
  defenseOverlay: {
    position: 'absolute',
    top: 14,
    left: 11,
  },
  bottomControls: {
    alignItems: 'center',
    gap: 6,
    zIndex: 10,
  },
  statusPill: {
    backgroundColor: PALETTE.surfaceDark,
    borderWidth: 1,
    borderColor: PALETTE.surfaceBorder,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  statusPillAccent: {
    borderColor: PALETTE.gold,
    backgroundColor: 'rgba(12, 40, 30, 0.92)',
  },
  statusText: {
    color: PALETTE.textSecondary,
    fontSize: 12.5,
    fontWeight: '700',
  },
  statusTextAccent: {
    color: PALETTE.goldSoft,
    fontWeight: '800',
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    minHeight: 36,
  },
  goldActionBtn: {
    backgroundColor: PALETTE.gold,
    borderRadius: 12,
    paddingHorizontal: 18,
    paddingVertical: 8,
    elevation: 4,
  },
  goldActionText: {
    color: '#191204',
    fontSize: 13.5,
    fontWeight: '900',
  },
  dangerActionBtn: {
    backgroundColor: 'rgba(224, 72, 72, 0.24)',
    borderWidth: 1.5,
    borderColor: PALETTE.danger,
    borderRadius: 12,
    paddingHorizontal: 18,
    paddingVertical: 8,
  },
  dangerActionText: {
    color: '#FFB4B4',
    fontSize: 13.5,
    fontWeight: '900',
  },
  tapAnywhereOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 40,
  },
  handArea: {
    paddingTop: 14,
    paddingBottom: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  handAreaCompact: {
    paddingTop: 10,
    paddingBottom: 4,
  },
  handRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 12,
    paddingTop: 14,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 12, 8, 0.82)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
  },
  gameOverCard: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: PALETTE.surfacePanel,
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: 'rgba(229, 185, 78, 0.4)',
    padding: 20,
    alignItems: 'center',
  },
  gameOverEmoji: {
    fontSize: 44,
    marginBottom: 6,
  },
  gameOverTitle: {
    fontSize: 24,
    fontWeight: '900',
    textAlign: 'center',
  },
  gameOverSub: {
    color: PALETTE.textSecondary,
    fontSize: 14,
    fontWeight: '700',
    marginTop: 5,
    textAlign: 'center',
  },
  gameOverDivider: {
    width: '100%',
    height: 1,
    backgroundColor: 'rgba(229, 185, 78, 0.28)',
    marginVertical: 14,
  },
  gameOverStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  gameOverMeta: {
    color: PALETTE.textSecondary,
    fontSize: 13,
    fontWeight: '700',
  },
  gameOverNums: {
    color: PALETTE.goldSoft,
    fontSize: 16,
    fontWeight: '900',
  },
  gameOverBouts: {
    color: PALETTE.textMuted,
    fontSize: 12,
    marginTop: 4,
  },
  gameOverBtns: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
    marginTop: 18,
  },
  secondaryModalBtn: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: PALETTE.surfaceBorder,
    borderRadius: 13,
    paddingVertical: 13,
    alignItems: 'center',
  },
  secondaryModalText: {
    color: PALETTE.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  primaryModalBtn: {
    flex: 1.3,
    backgroundColor: PALETTE.gold,
    borderRadius: 13,
    paddingVertical: 13,
    alignItems: 'center',
  },
  primaryModalText: {
    color: '#191204',
    fontSize: 14.5,
    fontWeight: '900',
  },
  hudTeamTag: {
    color: '#69E09C',
    fontSize: 12,
    fontWeight: '900',
  },
  seatBadgePartner: {
    borderColor: 'rgba(105, 224, 156, 0.5)',
  },
  teamDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  topSeatSlotFive: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'flex-start',
    gap: 18,
    paddingLeft: 56,
  },
});
