import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  LayoutChangeEvent,
  Modal,
  Platform,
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
  formatPartnerName,
  getSuitName,
  isRedSuit,
  RANK_SHORT,
  SUIT_GLYPH,
} from '@card-games/core';
import {
  AnimatedTableCard,
  CARD_FLIGHT_MS,
  CardBack,
  getSeatOriginOffset,
  PALETTE,
  PlayingCard,
  TABLE_SWEEP_MS,
  triggerLightHaptic,
  triggerSelectionHaptic,
  triggerSuccessHaptic,
  useTableLayout,
} from '@card-games/ui';
import { SettingsModal } from '../components/SettingsModal';
import {
  chooseAiAttackAction,
  chooseAiDefenseAction,
  getPartnerThrowInSignal,
} from '../game/ai';
import {
  collectBout,
  declareTake,
  passThrowIn,
  playAttackCard,
  playDefenseCard,
  revertLastDefenseCard,
  transferAttack,
  updateDurakSettings,
} from '../game/engine';
import {
  canRevertDefense,
  chooseDefenseTargetIndex,
  getActiveAttackerDefendFollowUpCards,
  getAllPlayableDefenseCards,
  getEligibleThrowInSeats,
  getLegalAttackCards,
  getLegalTransferCards,
  getOutOfTurnOpeningThrowInCards,
  getUndefendedIndices,
  isTrumpCard,
  sortDurakHand,
} from '../game/rules';
import {
  BotSeat,
  DurakSettings,
  DurakState,
  Seat,
} from '../game/types';
import { DURAK_TRANSLATIONS } from '../i18n/translations';

const AI_MOVE_DELAY_MS: Record<AiSpeed, number> = {
  fast: 480,
  normal: 840,
  relaxed: 1260,
};

const BOUT_PAUSE_MS: Record<AiSpeed, number> = {
  fast: 760,
  normal: 1220,
  relaxed: 1750,
};

const QUIET_PASS_DELAY_MS = 70;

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
  const [transferMode, setTransferMode] = useState(false);
  const [feltSize, setFeltSize] = useState({ width: 380, height: 460 });
  const layout = useTableLayout();

  // Track cards already on the table when opening a resumed game so they don't replay flight
  const initialTableIdsRef = useRef<Set<string>>(
    new Set(
      state.table.flatMap((p) =>
        p.defense ? [p.attack.id, p.defense.id] : [p.attack.id]
      )
    )
  );
  useEffect(() => {
    if (state.table.length === 0 && initialTableIdsRef.current.size > 0) {
      initialTableIdsRef.current = new Set();
    }
  }, [state.table.length]);

  // Bout sweep-off animation (cards glide cleanly into Discard or Defender's hand)
  const boutSweepAnim = useRef(new Animated.Value(0)).current;
  const isSweepingRef = useRef(false);
  const sweepTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const lang = state.settings.language;
  const t = DURAK_TRANSLATIONS[lang];
  const faceStyle = state.settings.cardFaceStyle;
  const backStyle = state.settings.cardBackStyle;
  const isCompactLandscape = layout.isLandscape && !layout.isTablet;
  const isTeams = state.gameFormat === 'teams2v2';
  const isFivePlayer = state.seats.includes(4);

  const formatCardLabel = useCallback(
    (card: Card) => `${RANK_SHORT[lang][card.rank]}${SUIT_GLYPH[card.suit]}`,
    [lang]
  );

  const getDisplaySeatName = useCallback(
    (seat: Seat) => t.seatNames[seat],
    [t]
  );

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

  // Explicit user-tapped target (only valid if still undefended)
  const explicitTargetIdx = useMemo(() => {
    if (!isHumanDefending) return null;
    if (
      selectedAttackIdx !== null &&
      undefendedIndices.includes(selectedAttackIdx)
    ) {
      return selectedAttackIdx;
    }
    return null;
  }, [isHumanDefending, undefendedIndices, selectedAttackIdx]);

  // Highlight either the explicitly selected card, or the sole undefended card
  const activeTargetIdx = useMemo(() => {
    if (!isHumanDefending || undefendedIndices.length === 0) return null;
    if (explicitTargetIdx !== null) return explicitTargetIdx;
    return undefendedIndices.length === 1 ? undefendedIndices[0] : null;
  }, [isHumanDefending, undefendedIndices, explicitTargetIdx]);

  const canRevert = isHumanDefending && canRevertDefense(state);

  useEffect(() => {
    if (state.phase !== 'defend') {
      setSelectedAttackIdx(null);
      setTransferMode(false);
    }
  }, [state.phase]);

  // Sorted legal transfer cards matching player hand sort preference
  const legalTransferCards = useMemo(
    () =>
      isHumanDefending
        ? sortDurakHand(
            getLegalTransferCards(state),
            state.trumpSuit,
            state.settings.handSortMode ?? 'suit',
            state.settings.valueSortTrumps ?? 'left'
          )
        : [],
    [isHumanDefending, state]
  );

  useEffect(() => {
    if (!isHumanDefending || legalTransferCards.length < 2) {
      setTransferMode(false);
    }
  }, [isHumanDefending, legalTransferCards.length]);

  const playableCardIds = useMemo(() => {
    if (isHumanAttacking) {
      return new Set(getLegalAttackCards(state, 0).map((c) => c.id));
    }
    if (isHumanDefending) {
      if (transferMode && legalTransferCards.length > 0) {
        return new Set(legalTransferCards.map((c) => c.id));
      }
      return new Set(getAllPlayableDefenseCards(state).map((c) => c.id));
    }
    return new Set<string>();
  }, [isHumanAttacking, isHumanDefending, transferMode, legalTransferCards, state]);

  // Cards that can be tapped immediately without waiting for animations or turn prompts:
  // 1) Any table-rank card while you own the attack floor during 'defend' (rapid multi-card attack!)
  // 2) Opening-rank («заходная») card at any time while another attacker holds the floor
  const outOfTurnOpeningCardIds = useMemo(() => {
    if (isHumanAttacking || isHumanDefending) return new Set<string>();
    const followUp = getActiveAttackerDefendFollowUpCards(state, 0);
    const opening = getOutOfTurnOpeningThrowInCards(state, 0);
    return new Set([...followUp, ...opening].map((c) => c.id));
  }, [isHumanAttacking, isHumanDefending, state]);

  const animationSpeed = state.settings.animationSpeed ?? 'normal';
  const animationsDisabled = animationSpeed === 'fastest';
  const flightDurationMs = CARD_FLIGHT_MS[animationSpeed];
  const sweepDurationMs = TABLE_SWEEP_MS[animationSpeed];

  // 2v2 Relaxed partner auto-bubble signal (honest: reads only Seat 2's hand + table)
  const partnerSignal = useMemo(() => getPartnerThrowInSignal(state), [state]);

  // Second-chance throw-in state: if human yields while holding legal cards and others pass,
  // human gets one final chance to decide whether to play a high card or finish the bout.
  const isHumanSecondChance =
    isHumanAttacking &&
    state.table.length > 0 &&
    (state.deferredSeats ?? []).includes(0);

  const otherUnpassedAttackers = useMemo(() => {
    if (!isHumanAttacking || state.table.length === 0) return [];
    return getEligibleThrowInSeats(state).filter(
      (s) => s !== 0 && !state.passedSeats.includes(s)
    );
  }, [isHumanAttacking, state]);

  const partnerAlreadySignaledNothing = isTeams && partnerSignal?.kind === 'none';
  const canDeferToOthers =
    otherUnpassedAttackers.length > 0 &&
    !isHumanSecondChance &&
    !partnerAlreadySignaledNothing;

  // Check if the current AI throw-in actor has zero legal cards (so we pass quietly without blinking).
  // Exception: if human explicitly deferred to them to see what they'd do, let them visibly show "Пас".
  const humanDeferredWaitingOnAi = (state.deferredSeats ?? []).includes(0);
  const isAiQuietAutoPass =
    (state.phase === 'attack' || state.phase === 'throwInAfterTake') &&
    state.activeActorSeat !== 0 &&
    state.table.length > 0 &&
    !humanDeferredWaitingOnAi &&
    getLegalAttackCards(state, state.activeActorSeat).length === 0;

  // AI turn timer
  useEffect(() => {
    if (state.phase === 'gameOver' || state.phase === 'boutComplete') return;

    const isAiTurn =
      ((state.phase === 'attack' || state.phase === 'throwInAfterTake') &&
        state.activeActorSeat !== 0) ||
      (state.phase === 'defend' && state.defenderSeat !== 0);

    if (!isAiTurn) return;

    const baseAiDelay = AI_MOVE_DELAY_MS[state.settings.aiSpeed];
    const minVisibleFlightDelay = flightDurationMs > 0 ? flightDurationMs + 140 : 0;
    const delay = isAiQuietAutoPass
      ? QUIET_PASS_DELAY_MS
      : Math.max(baseAiDelay, minVisibleFlightDelay);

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
    }, delay);

    return () => clearTimeout(timer);
  }, [
    state.phase,
    state.activeActorSeat,
    state.defenderSeat,
    state.table.length,
    state.passedSeats.length,
    state.lastAction?.seq,
    state.settings.aiSpeed,
    flightDurationMs,
    isAiQuietAutoPass,
    onUpdateState,
  ]);

  // Smoothly sweep completed bout cards off the table toward Discard or Defender
  const triggerBoutSweep = useCallback(() => {
    if (isSweepingRef.current) return;
    if (sweepTimerRef.current) {
      clearTimeout(sweepTimerRef.current);
      sweepTimerRef.current = null;
    }

    // Fastest animation speed = no animations at all
    if (sweepDurationMs <= 0) {
      boutSweepAnim.setValue(0);
      onUpdateState((prev) => collectBout(prev));
      return;
    }

    isSweepingRef.current = true;
    Animated.timing(boutSweepAnim, {
      toValue: 1,
      duration: sweepDurationMs,
      easing: Easing.in(Easing.cubic),
      useNativeDriver: Platform.OS !== 'web',
    }).start(({ finished }) => {
      boutSweepAnim.setValue(0);
      isSweepingRef.current = false;
      if (finished) {
        onUpdateState((prev) => collectBout(prev));
      }
    });
  }, [boutSweepAnim, sweepDurationMs, onUpdateState]);

  useEffect(() => {
    if (state.phase !== 'boutComplete') {
      isSweepingRef.current = false;
      boutSweepAnim.setValue(0);
      if (sweepTimerRef.current) {
        clearTimeout(sweepTimerRef.current);
        sweepTimerRef.current = null;
      }
      return;
    }

    // Automatically sweep after a calm readable pause (user can also tap immediately)
    const pauseMs = BOUT_PAUSE_MS[state.settings.aiSpeed];
    sweepTimerRef.current = setTimeout(() => {
      sweepTimerRef.current = null;
      triggerBoutSweep();
    }, pauseMs);

    return () => {
      if (sweepTimerRef.current) {
        clearTimeout(sweepTimerRef.current);
        sweepTimerRef.current = null;
      }
    };
  }, [
    state.phase,
    state.boutNumber,
    state.settings.aiSpeed,
    boutSweepAnim,
    triggerBoutSweep,
  ]);

  // Trigger success haptic on victory
  useEffect(() => {
    if (state.phase === 'gameOver' && state.loserSeat !== 0) {
      triggerSuccessHaptic();
    }
  }, [state.phase, state.loserSeat]);

  const handleExecuteTransfer = useCallback(
    (cardId: string) => {
      triggerSelectionHaptic();
      setTransferMode(false);
      onUpdateState((prev) => transferAttack(prev, cardId));
    },
    [onUpdateState]
  );

  const handleCardPress = useCallback(
    (card: Card) => {
      if (isHumanAttacking) {
        triggerLightHaptic();
        onUpdateState((prev) => playAttackCard(prev, 0, card.id));
        return;
      }

      if (!isHumanDefending && outOfTurnOpeningCardIds.has(card.id)) {
        triggerLightHaptic();
        onUpdateState((prev) => playAttackCard(prev, 0, card.id));
        return;
      }

      if (isHumanDefending) {
        const canTransferWithCard = legalTransferCards.some(
          (c) => c.id === card.id
        );

        // When explicitly picking a card for Перевести, always transfer with the tapped card
        if (transferMode) {
          if (canTransferWithCard) {
            handleExecuteTransfer(card.id);
          }
          return;
        }

        const beatableIdx = chooseDefenseTargetIndex(
          state,
          card,
          explicitTargetIdx
        );

        if (beatableIdx !== null) {
          triggerLightHaptic();
          setSelectedAttackIdx(null);
          onUpdateState((prev) => playDefenseCard(prev, beatableIdx, card.id));
        } else if (canTransferWithCard) {
          handleExecuteTransfer(card.id);
        }
      }
    },
    [
      isHumanAttacking,
      isHumanDefending,
      outOfTurnOpeningCardIds,
      transferMode,
      explicitTargetIdx,
      state,
      legalTransferCards,
      handleExecuteTransfer,
      onUpdateState,
    ]
  );

  const handlePass = useCallback(() => {
    triggerLightHaptic();
    onUpdateState((prev) => passThrowIn(prev, 0, canDeferToOthers));
  }, [canDeferToOthers, onUpdateState]);

  const handleTake = useCallback(() => {
    triggerLightHaptic();
    setTransferMode(false);
    setSelectedAttackIdx(null);
    onUpdateState((prev) => declareTake(prev));
  }, [onUpdateState]);

  const handleRevertDefense = useCallback(() => {
    triggerLightHaptic();
    setTransferMode(false);
    setSelectedAttackIdx(null);
    onUpdateState((prev) => revertLastDefenseCard(prev));
  }, [onUpdateState]);

  const handleTransferButtonPress = useCallback(() => {
    if (legalTransferCards.length === 0) return;
    if (legalTransferCards.length === 1) {
      handleExecuteTransfer(legalTransferCards[0].id);
      return;
    }
    triggerSelectionHaptic();
    setTransferMode((prev) => !prev);
  }, [legalTransferCards, handleExecuteTransfer]);

  const handleTapCollectBout = useCallback(() => {
    if (state.phase !== 'boutComplete') return;
    triggerLightHaptic();
    triggerBoutSweep();
  }, [state.phase, triggerBoutSweep]);

  const handleUpdateSettings = useCallback(
    (patch: Partial<DurakSettings>) => {
      onUpdateGlobalSettings(patch);
      onUpdateState((prev) => updateDurakSettings(prev, patch));
    },
    [onUpdateGlobalSettings, onUpdateState]
  );

  const handleFeltLayout = useCallback((e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width > 0 && height > 0) {
      setFeltSize((prev) =>
        Math.abs(prev.width - width) > 2 || Math.abs(prev.height - height) > 2
          ? { width, height }
          : prev
      );
    }
  }, []);

  const isThreePlayer = state.playerCount === 3;
  const isCenteredDeck = isThreePlayer || isFivePlayer;

  // Compute bout sweep destination (Discard/Deck location vs Defender's seat)
  const sweepDestination = useMemo(() => {
    if (state.lastBoutResult === 'taken') {
      return getSeatOriginOffset(
        state.defenderSeat,
        state.playerCount,
        feltSize.width,
        feltSize.height
      );
    }
    return isCenteredDeck
      ? {
          x: 0,
          y: -Math.round(feltSize.height * 0.36),
          rotateDeg: -10,
        }
      : {
          x: -Math.round(feltSize.width * 0.36),
          y: -Math.round(feltSize.height * 0.34),
          rotateDeg: -14,
        };
  }, [
    state.lastBoutResult,
    state.defenderSeat,
    state.playerCount,
    isCenteredDeck,
    feltSize,
  ]);

  const sweepTranslateX = boutSweepAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, sweepDestination.x],
  });
  const sweepTranslateY = boutSweepAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, sweepDestination.y],
  });
  const sweepScale = boutSweepAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0.45],
  });
  const sweepOpacity = boutSweepAnim.interpolate({
    inputRange: [0, 0.75, 1],
    outputRange: [1, 0.85, 0],
  });

  const getSeatDirectionArrow = (
    seat: Seat
  ): { arrow: string; side: 'left' | 'top' | 'right' } => {
    if (isThreePlayer) {
      return seat === 1
        ? { arrow: '↖', side: 'left' }
        : { arrow: '↗', side: 'right' };
    }
    if (isFivePlayer) {
      if (seat === 1) return { arrow: '←', side: 'left' };
      if (seat === 2) return { arrow: '↖', side: 'left' };
      if (seat === 4) return { arrow: '↗', side: 'right' };
      return { arrow: '→', side: 'right' };
    }
    if (seat === 1) return { arrow: '←', side: 'left' };
    if (seat === 3) return { arrow: '→', side: 'right' };
    return { arrow: '↑', side: 'top' };
  };

  const formatWithDirection = (seat: Seat, text: string): string => {
    const dir = getSeatDirectionArrow(seat);
    return dir.side === 'right' ? `${text} ${dir.arrow}` : `${dir.arrow} ${text}`;
  };

  // Calm, informative status banner narration
  let statusText = '';
  let statusAccent = false;
  const lastAction = state.lastAction ?? null;

  if (state.phase === 'boutComplete') {
    statusText =
      state.lastBoutResult === 'beaten'
        ? t.boutBeatenBanner
        : t.boutTakenBanner(getDisplaySeatName(state.defenderSeat));
    statusAccent = true;
  } else if (isHumanDefending && transferMode) {
    statusText = t.chooseTransferCard;
    statusAccent = true;
  } else if (isHumanAttacking) {
    const defAcc = t.seatNamesAccusative[state.defenderSeat];
    const defNom = t.seatNames[state.defenderSeat];
    if (state.table.length === 0) {
      statusText =
        state.defenderSeat !== 0
          ? formatWithDirection(
              state.defenderSeat,
              t.yourAttackLeadTarget(defAcc)
            )
          : t.yourAttackLead;
    } else if (isHumanSecondChance) {
      statusText =
        state.phase === 'throwInAfterTake'
          ? isTeams
            ? t.secondChancePartnerTake
            : t.secondChanceOthersTake
          : isTeams
            ? t.secondChancePartner
            : t.secondChanceOthers;
    } else {
      statusText =
        state.phase === 'throwInAfterTake'
          ? state.defenderSeat !== 0
            ? t.yourThrowInAfterTakeTarget(defNom)
            : t.yourThrowInAfterTake
          : state.defenderSeat !== 0
            ? t.yourThrowInTarget(defAcc)
            : t.yourThrowIn;
    }
    statusAccent = true;
  } else if (isHumanDefending) {
    statusText =
      undefendedIndices.length > 1 ? t.selectTargetHint : t.yourDefense;
    statusAccent = true;
  } else if (state.phase !== 'gameOver') {
    if (lastAction && lastAction.type === 'attack' && lastAction.card) {
      statusText = t.actionAttack(
        getDisplaySeatName(lastAction.seat),
        formatCardLabel(lastAction.card)
      );
    } else if (lastAction && lastAction.type === 'throwIn' && lastAction.card) {
      statusText = t.actionThrowIn(
        getDisplaySeatName(lastAction.seat),
        formatCardLabel(lastAction.card)
      );
    } else if (lastAction && lastAction.type === 'defend' && lastAction.card) {
      statusText = t.actionDefend(
        getDisplaySeatName(lastAction.seat),
        formatCardLabel(lastAction.card)
      );
    } else if (lastAction && lastAction.type === 'transfer' && lastAction.card) {
      statusText = t.actionTransfer(
        getDisplaySeatName(lastAction.seat),
        formatCardLabel(lastAction.card)
      );
      statusAccent = true;
    } else if (lastAction && lastAction.type === 'take') {
      statusText = t.actionTake(getDisplaySeatName(lastAction.seat));
    } else if (lastAction && lastAction.type === 'pass' && lastAction.hadLegalCards) {
      statusText = t.actionPass(getDisplaySeatName(lastAction.seat));
    } else {
      const actor =
        state.phase === 'defend' ? state.defenderSeat : state.activeActorSeat;
      statusText = t.waitingFor(getDisplaySeatName(actor));
    }
  }

  const getRoleBadge = (
    seat: Seat
  ): {
    text: string;
    tone:
      | 'attack'
      | 'defend'
      | 'transfer'
      | 'pass'
      | 'partnerYes'
      | 'partnerNone';
  } | null => {
    if (state.hands[seat].length === 0 && state.deck.length === 0) {
      return { text: t.roleOut, tone: 'pass' };
    }
    // 2v2 Relaxed auto-bubble right beneath Partner's seat badge when it's your turn to throw in
    if (seat === 2 && partnerSignal) {
      if (partnerSignal.kind === 'hasCards') {
        return {
          text: `💬 ${t.partnerHasCards}`,
          tone: 'partnerYes',
        };
      }
      return {
        text: `💬 ${t.partnerNothing}`,
        tone: 'partnerNone',
      };
    }
    if (lastAction && lastAction.seat === seat) {
      if (lastAction.type === 'transfer') {
        return { text: t.seatActionTransfer, tone: 'transfer' };
      }
      if (lastAction.type === 'take') {
        return { text: t.seatActionTake, tone: 'defend' };
      }
      if (
        lastAction.type === 'pass' &&
        (lastAction.hadLegalCards || isHumanSecondChance)
      ) {
        return { text: t.seatActionPass, tone: 'pass' };
      }
    }
    if (seat === state.defenderSeat) {
      return {
        text: state.defenderTaking ? t.roleTaking : `🛡 ${t.roleDefend}`,
        tone: 'defend',
      };
    }
    if (seat === (state.throwInOwnerSeat ?? state.attackerSeat)) {
      return { text: t.roleAttack, tone: 'attack' };
    }
    if (
      (state.phase === 'attack' || state.phase === 'throwInAfterTake') &&
      state.activeActorSeat === seat &&
      !isAiQuietAutoPass
    ) {
      return { text: t.roleThrowIn, tone: 'attack' };
    }
    return null;
  };

  const renderOpponent = (seat: Seat, side: 'top' | 'left' | 'right') => {
    if (!state.seats.includes(seat)) return null;
    const count = state.hands[seat].length;
    const isDefender =
      state.phase !== 'gameOver' &&
      state.phase !== 'boutComplete' &&
      state.defenderSeat === seat;
    const isThinkingNow =
      (state.phase === 'defend' && state.defenderSeat === seat) ||
      ((state.phase === 'attack' || state.phase === 'throwInAfterTake') &&
        state.activeActorSeat === seat &&
        !isAiQuietAutoPass);
    const justPlayedCard =
      lastAction !== null &&
      lastAction.seat === seat &&
      (lastAction.type === 'attack' ||
        lastAction.type === 'throwIn' ||
        lastAction.type === 'defend' ||
        lastAction.type === 'transfer');
    const isHighlightedSeat = isThinkingNow || justPlayedCard;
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
            isPartner && styles.seatBadgePartner,
            isHighlightedSeat && styles.seatBadgeActive,
            isDefender && styles.seatBadgeDefender,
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
            {isPartner
              ? formatPartnerName(t.seatNames[seat], lang)
              : t.seatNames[seat]}
          </Text>
          {count > 0 && <Text style={styles.seatCount}>({count})</Text>}
        </View>
        <View style={styles.roleChipSlot}>
          {role && (
            <View
              style={[
                styles.roleChip,
                role.tone === 'defend' && styles.roleChipDefend,
                role.tone === 'transfer' && styles.roleChipTransfer,
                role.tone === 'pass' && styles.roleChipPass,
                role.tone === 'partnerYes' && styles.roleChipPartnerYes,
                role.tone === 'partnerNone' && styles.roleChipPass,
              ]}
            >
              <Text
                style={[
                  styles.roleChipText,
                  role.tone === 'defend' && styles.roleChipTextDefend,
                  role.tone === 'transfer' && styles.roleChipTextTransfer,
                  (role.tone === 'pass' || role.tone === 'partnerNone') &&
                    styles.roleChipTextPass,
                  role.tone === 'partnerYes' && styles.roleChipTextPartnerYes,
                ]}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {role.text}
              </Text>
            </View>
          )}
        </View>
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

  // Human hand sorted according to player's preference (updates live)
  const humanHand = useMemo(
    () =>
      sortDurakHand(
        state.hands[0],
        state.trumpSuit,
        state.settings.handSortMode ?? 'suit',
        state.settings.valueSortTrumps ?? 'left'
      ),
    [
      state.hands,
      state.trumpSuit,
      state.settings.handSortMode,
      state.settings.valueSortTrumps,
    ]
  );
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

  const deckCardW = isCompactLandscape ? 34 : isCenteredDeck ? 36 : 46;
  const deckCardH = Math.round(deckCardW * 1.42);
  const deckStackW = Math.round(deckCardW + deckCardH * 0.56);
  const deckStackH = deckCardH + 2;

  const renderDeckWidget = () => (
    <View style={[styles.deckWidget, isCenteredDeck && styles.deckWidgetCentered]}>
      {state.deck.length > 0 && state.trumpCard ? (
        <View style={[styles.deckStackWrap, { width: deckStackW, height: deckStackH }]}>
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
            {getSuitName(
              state.trumpSuit,
              lang,
              state.settings.clubsNaming ?? 'trefy'
            ).split(' ')[0]}
          </Text>
        </View>
      )}
      {state.discardPile.length > 0 && (
        <Text style={styles.discardCountText}>
          {t.discardLabel(state.discardPile.length)}
        </Text>
      )}
    </View>
  );

  const isDrawGame =
    state.phase === 'gameOver' &&
    (isTeams ? state.loserTeam === null : state.loserSeat === null);
  const playerWonGame =
    state.phase === 'gameOver' &&
    !isDrawGame &&
    (isTeams ? state.loserTeam === 'B' : state.loserSeat !== 0);

  const latestCardId = lastAction?.card?.id ?? null;

  return (
    <SafeAreaView
      style={styles.safeArea}
      edges={isCompactLandscape ? ['left', 'right'] : ['top', 'bottom', 'left', 'right']}
    >
      <View style={[styles.root, { maxWidth: layout.tableMaxWidth }]}>
        {/* Clean Top HUD with stacked Menu/Settings on the right */}
        <View style={[styles.topBar, isCompactLandscape && styles.topBarCompact]}>
          <View style={styles.hudCenterPill}>
            {isTeams && (
              <>
                <Text style={styles.hudTeamTag}>{t.formatShortLabels.teams2v2}</Text>
                <Text style={styles.hudSep}>·</Text>
              </>
            )}
            <Text style={styles.hudModeText} numberOfLines={1}>
              {t.modeLabels[state.settings.mode]}
            </Text>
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
              {!isTeams && state.playerCount >= 3
                ? `🃏 ${state.sessionDurakCounts?.[0] ?? state.sessionLosses}`
                : `🏆 ${state.sessionWins}:${state.sessionLosses}`}
            </Text>
          </View>

          <View style={styles.rightBtnsStack}>
            <Pressable
              onPress={onBackToMenu}
              style={[styles.iconBtn, isCompactLandscape && styles.iconBtnCompact]}
              hitSlop={{ top: 6, right: 6, bottom: 2, left: 6 }}
            >
              <Text style={styles.iconBtnText}>☰</Text>
            </Pressable>
            <Pressable
              onPress={() => setSettingsOpen(true)}
              style={[styles.iconBtn, isCompactLandscape && styles.iconBtnCompact]}
              hitSlop={{ top: 2, right: 6, bottom: 6, left: 6 }}
            >
              <Text style={styles.iconBtnText}>⚙</Text>
            </Pressable>
          </View>
        </View>

        {/* Main Felt Table */}
        <View style={styles.feltOuter}>
          <View
            onLayout={handleFeltLayout}
            style={[styles.felt, isCompactLandscape && styles.feltCompact]}
          >
            {/* Subtle inner oval ring framing players around the card table */}
            <View style={styles.tableInnerRing} pointerEvents="none" />

            {/* Top-left Deck corner only for 2P / 4P / 2v2 (3P & 5P center the deck between the two top seats) */}
            {!isCenteredDeck && (
              <View style={styles.deckCorner}>{renderDeckWidget()}</View>
            )}

            {/* Top Row:
                - 2P / 4P / 2v2: Seat 2 centered
                - 3P: Seat 1 (Top-Left) · Deck (Top-Center) · Seat 3 (Top-Right) — triangle!
                - 5P: Seat 2 (Top-Left) · Deck (Top-Center) · Seat 4 (Top-Right) — pentagon! */}
            {isCenteredDeck ? (
              <View style={styles.topSeatRowSpread}>
                <View style={styles.topCornerSeatLeft}>
                  {renderOpponent(isThreePlayer ? 1 : 2, 'top')}
                </View>
                <View style={styles.topCenterDeckSlot}>{renderDeckWidget()}</View>
                <View style={styles.topCornerSeatRight}>
                  {renderOpponent(isThreePlayer ? 3 : 4, 'top')}
                </View>
              </View>
            ) : (
              <View style={styles.topSeatSlot}>{renderOpponent(2, 'top')}</View>
            )}

            {/* Middle Row: West (1) · Battle Arena · East (3) (empty side slots in 2P/3P give battle arena full width) */}
            <View style={styles.middleRow}>
              {!isThreePlayer && state.seats.includes(1) && (
                <View style={[styles.sideSlot, isFivePlayer && styles.sideSlotFive]}>
                  {renderOpponent(1, 'left')}
                </View>
              )}

              <View style={styles.battleArena}>
                <Animated.View
                  style={[
                    styles.pairsGrid,
                    {
                      opacity: sweepOpacity,
                      transform: [
                        { translateX: sweepTranslateX },
                        { translateY: sweepTranslateY },
                        { scale: sweepScale },
                      ],
                    },
                  ]}
                >
                  {state.table.map((pair, idx) => {
                    const isSelectable =
                      isHumanDefending && !transferMode && pair.defense === null;
                    const isSelectedTarget =
                      isSelectable && activeTargetIdx === idx;
                    const defenderSeat = pair.defendedBy ?? state.defenderSeat;
                    return (
                      <Pressable
                        key={pair.attack.id}
                        disabled={!isSelectable}
                        onPress={() => {
                          triggerSelectionHaptic();
                          setSelectedAttackIdx((prev) => (prev === idx ? null : idx));
                        }}
                        style={[
                          styles.pairSlot,
                          {
                            width: pairCardW + 14,
                            height: pairCardH + 18,
                          },
                        ]}
                      >
                        <AnimatedTableCard
                          key={`atk_${pair.attack.id}`}
                          fromSeat={pair.attackedBy}
                          playerCount={state.playerCount}
                          feltWidth={feltSize.width}
                          feltHeight={feltSize.height}
                          durationMs={flightDurationMs}
                          skipAnimation={
                            animationsDisabled ||
                            initialTableIdsRef.current.has(pair.attack.id)
                          }
                          isLatest={
                            latestCardId === pair.attack.id && pair.defense === null
                          }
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
                        </AnimatedTableCard>
                        {pair.defense && (
                          <View style={styles.defenseOverlay} pointerEvents="none">
                            <AnimatedTableCard
                              key={`def_${pair.defense.id}`}
                              fromSeat={defenderSeat}
                              playerCount={state.playerCount}
                              feltWidth={feltSize.width}
                              feltHeight={feltSize.height}
                              durationMs={flightDurationMs}
                              landedRotateDeg={4}
                              skipAnimation={
                                animationsDisabled ||
                                initialTableIdsRef.current.has(pair.defense.id)
                              }
                              isLatest={latestCardId === pair.defense.id}
                            >
                              <PlayingCard
                                card={pair.defense}
                                language={lang}
                                faceStyle={faceStyle}
                                width={pairCardW}
                                height={pairCardH}
                                isTrump={isTrumpCard(pair.defense, state.trumpSuit)}
                              />
                            </AnimatedTableCard>
                          </View>
                        )}
                      </Pressable>
                    );
                  })}
                </Animated.View>
              </View>

              {!isThreePlayer && state.seats.includes(3) && (
                <View style={[styles.sideSlot, isFivePlayer && styles.sideSlotFive]}>
                  {renderOpponent(3, 'right')}
                </View>
              )}
            </View>

            {/* Status Pill, Transfer Card Chooser & Action Buttons */}
            <View style={styles.bottomControls}>
              {/* Inline card picker when transferring with multiple matching cards */}
              {isHumanDefending && transferMode && legalTransferCards.length > 1 && (
                <View style={styles.transferPickerTray}>
                  {legalTransferCards.map((card) => (
                    <Pressable
                      key={card.id}
                      onPress={() => handleExecuteTransfer(card.id)}
                      style={({ pressed }) => [
                        styles.transferCardItem,
                        pressed && { transform: [{ scale: 0.95 }] },
                      ]}
                    >
                      <PlayingCard
                        card={card}
                        language={lang}
                        faceStyle={faceStyle}
                        width={isCompactLandscape ? 42 : 48}
                        height={isCompactLandscape ? 60 : 68}
                        isTrump={isTrumpCard(card, state.trumpSuit)}
                        highlighted
                      />
                    </Pressable>
                  ))}
                </View>
              )}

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
                    numberOfLines={1}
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
                      {canDeferToOthers
                        ? isTeams
                          ? t.btnPassToPartner
                          : t.btnPassOthers
                        : state.phase === 'throwInAfterTake'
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

                    {canRevert && (
                      <Pressable
                        onPress={handleRevertDefense}
                        style={({ pressed }) => [
                          styles.cancelActionBtn,
                          pressed && { opacity: 0.86 },
                        ]}
                      >
                        <Text style={styles.cancelActionText}>
                          {`↩ ${t.btnRevert}`}
                        </Text>
                      </Pressable>
                    )}

                    {legalTransferCards.length > 0 && (
                      <Pressable
                        onPress={handleTransferButtonPress}
                        style={({ pressed }) => [
                          transferMode ? styles.cancelActionBtn : styles.goldActionBtn,
                          pressed && { opacity: 0.86 },
                        ]}
                      >
                        <Text
                          style={
                            transferMode
                              ? styles.cancelActionText
                              : styles.goldActionText
                          }
                        >
                          {transferMode ? `✕ ${t.btnCancel}` : `⇄ ${t.btnTransfer}`}
                        </Text>
                      </Pressable>
                    )}
                  </>
                )}
              </View>
            </View>

            {/* Tap-anywhere overlay when bout is complete (lets player skip auto-pause) */}
            {state.phase === 'boutComplete' && (
              <Pressable
                onPress={handleTapCollectBout}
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
              const isOutOfTurnOpening =
                !isHumanTurn && outOfTurnOpeningCardIds.has(card.id);
              const playable =
                (isHumanTurn && playableCardIds.has(card.id)) ||
                isOutOfTurnOpening;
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
                    highlighted={transferMode && playable}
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

            {!isTeams ? (
              <View style={styles.durakBoard}>
                <View style={styles.durakBoardHeader}>
                  <Text style={styles.durakBoardHeaderText}>
                    {t.durakBoardTitle}
                  </Text>
                  <Text style={styles.durakBoardColLabel}>
                    {t.durakBoardCountCol}
                  </Text>
                </View>
                {[...state.seats]
                  .map((seat) => ({
                    seat,
                    count:
                      state.sessionDurakCounts?.[seat] ??
                      (seat === 0 ? state.sessionLosses : 0),
                  }))
                  .sort((a, b) => {
                    if (b.count !== a.count) return b.count - a.count;
                    if (a.seat === state.loserSeat) return -1;
                    if (b.seat === state.loserSeat) return 1;
                    return state.seats.indexOf(a.seat) - state.seats.indexOf(b.seat);
                  })
                  .map((entry, idx) => {
                    const isTopDurak = idx === 0 && entry.count > 0;
                    const isThisGameLoser = entry.seat === state.loserSeat;
                    const isHuman = entry.seat === 0;
                    return (
                      <View
                        key={entry.seat}
                        style={[
                          styles.durakBoardRow,
                          isHuman && styles.durakBoardRowHuman,
                          isThisGameLoser && styles.durakBoardRowLoser,
                        ]}
                      >
                        <Text style={styles.durakBoardRank}>
                          {isTopDurak ? '🃏' : `${idx + 1}.`}
                        </Text>
                        <Text
                          style={[
                            styles.durakBoardName,
                            isHuman && styles.durakBoardNameHuman,
                          ]}
                          numberOfLines={1}
                        >
                          {t.seatNames[entry.seat]}
                        </Text>
                        {isThisGameLoser && (
                          <View style={styles.durakDeltaPill}>
                            <Text style={styles.durakDeltaText}>+1</Text>
                          </View>
                        )}
                        <View
                          style={[
                            styles.durakCountPill,
                            entry.count > 0
                              ? styles.durakCountPillRed
                              : styles.durakCountPillZero,
                          ]}
                        >
                          <Text
                            style={[
                              styles.durakCountText,
                              entry.count > 0
                                ? styles.durakCountTextRed
                                : styles.durakCountTextZero,
                            ]}
                          >
                            {entry.count}
                          </Text>
                        </View>
                      </View>
                    );
                  })}
                <Text style={styles.gameOverBouts}>
                  {t.durakBoardGamesPlayed(
                    state.sessionWins + state.sessionLosses + state.sessionDraws
                  )}
                  {state.sessionDraws > 0
                    ? ` · ${t.durakBoardDraws(state.sessionDraws)}`
                    : ''}
                  {' · '}
                  {t.boutsPlayed(state.boutNumber)}
                </Text>
              </View>
            ) : (
              <>
                <View style={styles.gameOverStatsRow}>
                  <Text style={styles.gameOverMeta}>{t.sessionScoreLabel}</Text>
                  <Text style={styles.gameOverNums}>
                    {state.sessionWins} / {state.sessionLosses} / {state.sessionDraws}
                  </Text>
                </View>
                <Text style={styles.gameOverBouts}>{t.boutsPlayed(state.boutNumber)}</Text>
              </>
            )}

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
        inGame
        activeBotSeats={state.seats.filter((s): s is BotSeat => s !== 0)}
        gameFormat={state.gameFormat}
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
    paddingVertical: 5,
    gap: 8,
  },
  topBarCompact: {
    paddingVertical: 3,
  },
  rightBtnsStack: {
    flexDirection: 'column',
    gap: 4,
  },
  iconBtn: {
    width: 32,
    height: 22,
    borderRadius: 8,
    backgroundColor: PALETTE.surfaceDark,
    borderWidth: 1,
    borderColor: PALETTE.surfaceBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtnCompact: {
    width: 30,
    height: 19,
    borderRadius: 7,
  },
  iconBtnText: {
    color: PALETTE.goldSoft,
    fontSize: 13,
    fontWeight: '800',
    lineHeight: 15,
  },
  hudCenterPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: PALETTE.surfaceDark,
    borderWidth: 1,
    borderColor: PALETTE.surfaceBorder,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minWidth: 0,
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
    maxWidth: 74,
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
  seatBadgeDefender: {
    borderColor: '#FF7A85',
    borderWidth: 1.5,
    backgroundColor: 'rgba(201, 59, 75, 0.34)',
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
  roleChipSlot: {
    minHeight: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  roleChip: {
    backgroundColor: 'rgba(229, 185, 78, 0.22)',
    borderRadius: 7,
    paddingHorizontal: 6,
    paddingVertical: 1.5,
  },
  roleChipDefend: {
    backgroundColor: '#C93B4B',
    borderWidth: 1,
    borderColor: '#FF9AA3',
  },
  roleChipTransfer: {
    backgroundColor: PALETTE.gold,
  },
  roleChipPass: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  roleChipPartnerYes: {
    backgroundColor: 'rgba(42, 168, 108, 0.28)',
    borderWidth: 1,
    borderColor: 'rgba(105, 224, 156, 0.55)',
  },
  roleChipText: {
    color: PALETTE.goldSoft,
    fontSize: 9.5,
    fontWeight: '800',
  },
  roleChipTextDefend: {
    color: '#FFF5F6',
    fontWeight: '900',
  },
  roleChipTextTransfer: {
    color: '#191204',
    fontWeight: '900',
  },
  roleChipTextPass: {
    color: PALETTE.textSecondary,
  },
  roleChipTextPartnerYes: {
    color: '#9BF2BF',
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
  transferPickerTray: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: 'rgba(5, 22, 16, 0.92)',
    borderWidth: 1.5,
    borderColor: PALETTE.gold,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 8,
  },
  transferCardItem: {
    borderRadius: 8,
  },
  statusPill: {
    backgroundColor: PALETTE.surfaceDark,
    borderWidth: 1,
    borderColor: PALETTE.surfaceBorder,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 5,
    maxWidth: '94%',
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
  cancelActionBtn: {
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    borderWidth: 1.5,
    borderColor: PALETTE.goldSoft,
    borderRadius: 12,
    paddingHorizontal: 18,
    paddingVertical: 8,
  },
  cancelActionText: {
    color: PALETTE.goldSoft,
    fontSize: 13.5,
    fontWeight: '800',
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
  tableInnerRing: {
    position: 'absolute',
    top: 38,
    bottom: 38,
    left: 24,
    right: 24,
    borderRadius: 120,
    borderWidth: 1,
    borderColor: 'rgba(229, 185, 78, 0.14)',
  },
  deckWidget: {
    alignItems: 'flex-start',
  },
  deckWidgetCentered: {
    alignItems: 'center',
  },
  topSeatRowSpread: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    width: '100%',
    paddingHorizontal: 4,
    minHeight: 68,
    zIndex: 8,
  },
  topCornerSeatLeft: {
    flex: 1,
    alignItems: 'flex-start',
    paddingLeft: 4,
  },
  topCenterDeckSlot: {
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingHorizontal: 4,
    paddingTop: 2,
  },
  topCornerSeatRight: {
    flex: 1,
    alignItems: 'flex-end',
    paddingRight: 4,
  },
  sideSlotFive: {
    marginTop: 28,
  },
  durakBoard: {
    width: '100%',
    gap: 5,
  },
  durakBoardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    marginBottom: 2,
  },
  durakBoardHeaderText: {
    color: PALETTE.goldSoft,
    fontSize: 11.5,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  durakBoardColLabel: {
    color: PALETTE.textMuted,
    fontSize: 11,
    fontWeight: '700',
  },
  durakBoardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  durakBoardRowHuman: {
    borderColor: 'rgba(229, 185, 78, 0.48)',
    backgroundColor: 'rgba(229, 185, 78, 0.09)',
  },
  durakBoardRowLoser: {
    borderColor: 'rgba(224, 72, 72, 0.5)',
    backgroundColor: 'rgba(224, 72, 72, 0.12)',
  },
  durakBoardRank: {
    width: 22,
    textAlign: 'center',
    color: PALETTE.textMuted,
    fontSize: 12.5,
    fontWeight: '800',
  },
  durakBoardName: {
    flex: 1,
    color: PALETTE.textPrimary,
    fontSize: 13.5,
    fontWeight: '700',
  },
  durakBoardNameHuman: {
    color: PALETTE.goldSoft,
    fontWeight: '900',
  },
  durakDeltaPill: {
    backgroundColor: 'rgba(224, 72, 72, 0.3)',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 1.5,
  },
  durakDeltaText: {
    color: '#FFB4B4',
    fontSize: 10.5,
    fontWeight: '900',
  },
  durakCountPill: {
    minWidth: 30,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    alignItems: 'center',
  },
  durakCountPillRed: {
    backgroundColor: 'rgba(224, 72, 72, 0.24)',
  },
  durakCountPillZero: {
    backgroundColor: 'rgba(42, 168, 108, 0.2)',
  },
  durakCountText: {
    fontSize: 13.5,
    fontWeight: '900',
  },
  durakCountTextRed: {
    color: '#FF9A9A',
  },
  durakCountTextZero: {
    color: '#69E09C',
  },
});
