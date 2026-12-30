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
import { DealSummaryModal } from '../components/DealSummaryModal';
import { SettingsModal } from '../components/SettingsModal';
import { chooseAiBid, chooseAiMove } from '../game/ai';
import { applyMove, placeBid } from '../game/engine';
import {
  getAllLegalMoves,
  getCardPointValue,
  getLegalBids,
  getLegalMovesForCard,
  sumCardPoints,
} from '../game/rules';
import {
  BotSeat,
  FloorHouse,
  HouseValue,
  Seat,
  SeepMove,
  SeepSettings,
  SeepState,
} from '../game/types';
import { SEEP_TRANSLATIONS } from '../i18n/translations';

const AI_MOVE_DELAY_MS: Record<AiSpeed, number> = {
  fast: 480,
  normal: 880,
  relaxed: 1320,
};

interface StagedCapture {
  id: number;
  seat: Seat;
  move: Extract<SeepMove, { kind: 'capture' }>;
  stage: 'landed' | 'sweeping';
}

/**
 * Smoothly glides a loose floor card upward into a newly built or cemented house stack.
 */
const AnimatedHouseJoinCard: React.FC<{
  index: number;
  durationMs: number;
  skipAnimation: boolean;
  children: React.ReactNode;
}> = ({ index, durationMs, skipAnimation, children }) => {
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
    // Animate once on mount when card glides into the house
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const startX = (index % 2 === 0 ? -1 : 1) * (24 + index * 12);
  const translateX = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [startX, 0],
  });
  const translateY = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [64, 0],
  });
  const scale = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0.92, 1],
  });

  return (
    <Animated.View
      style={{
        transform: [{ translateX }, { translateY }, { scale }],
      }}
    >
      {children}
    </Animated.View>
  );
};

interface GameTableScreenProps {
  state: SeepState;
  onUpdateState: (updater: (prev: SeepState) => SeepState) => void;
  onUpdateGlobalSettings: (patch: Partial<SeepSettings>) => void;
  onNextDeal: () => void;
  onBackToMenu: () => void;
}

export const GameTableScreen: React.FC<GameTableScreenProps> = ({
  state,
  onUpdateState,
  onUpdateGlobalSettings,
  onNextDeal,
  onBackToMenu,
}) => {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [inspectedHouseId, setInspectedHouseId] = useState<string | null>(null);
  const [feltSize, setFeltSize] = useState({ width: 380, height: 480 });
  const [seepBanner, setSeepBanner] = useState<string | null>(null);
  const [ackSeq, setAckSeq] = useState<number>(state.actionSeq);
  const [stagedCapture, setStagedCapture] = useState<StagedCapture | null>(null);

  const initialMountSeqRef = useRef<number>(state.actionSeq);
  const stagedIdRef = useRef<number>(1);
  const captureSweepAnim = useRef(new Animated.Value(0)).current;
  const isSweepingRef = useRef<boolean>(false);

  const layout = useTableLayout();
  const lang = state.settings.language;
  const t = SEEP_TRANSLATIONS[lang];
  const faceStyle = state.settings.cardFaceStyle;
  const backStyle = state.settings.cardBackStyle;
  const showHints = state.settings.showFloorHints;
  const tapMode = state.settings.tapToAdvanceAi ?? true;
  const isTeams = state.gameFormat === 'teams2v2';
  const isCompactLandscape = layout.isLandscape && !layout.isTablet;

  const animationSpeed = state.settings.animationSpeed ?? 'normal';
  const animationsDisabled = animationSpeed === 'fastest';
  const flightDurationMs = CARD_FLIGHT_MS[animationSpeed];
  const sweepDurationMs = TABLE_SWEEP_MS[animationSpeed];

  // Reset ackSeq & staged state when a fresh deal starts (actionSeq resets to 0)
  useEffect(() => {
    if (state.actionSeq < ackSeq) {
      setAckSeq(state.actionSeq);
    }
    if (state.actionSeq === 0) {
      initialMountSeqRef.current = 0;
      captureSweepAnim.stopAnimation();
      captureSweepAnim.setValue(0);
      isSweepingRef.current = false;
      setStagedCapture(null);
    }
  }, [state.actionSeq, state.dealNumber, ackSeq, captureSweepAnim]);

  const lastSeepSeqRef = useRef<number>(-1);

  const commitStagedCapture = useCallback(
    (cap: StagedCapture, expectedSeq: number) => {
      isSweepingRef.current = false;
      captureSweepAnim.setValue(0);
      setStagedCapture(null);
      setSeepBanner(null);
      setAckSeq(expectedSeq);
      if (cap.move.isSeep) {
        lastSeepSeqRef.current = expectedSeq;
      }
      onUpdateState((prev) => applyMove(prev, cap.seat, cap.move));
    },
    [captureSweepAnim, onUpdateState]
  );

  const triggerSweepForStaged = useCallback(
    (cap: StagedCapture) => {
      if (isSweepingRef.current) return;
      isSweepingRef.current = true;
      const expectedSeq = state.actionSeq + 1;
      setStagedCapture((prev) =>
        prev && prev.id === cap.id ? { ...prev, stage: 'sweeping' } : prev
      );
      if (sweepDurationMs <= 0) {
        commitStagedCapture(cap, expectedSeq);
        return;
      }
      captureSweepAnim.setValue(0);
      Animated.timing(captureSweepAnim, {
        toValue: 1,
        duration: sweepDurationMs,
        easing: Easing.inOut(Easing.cubic),
        useNativeDriver: Platform.OS !== 'web',
      }).start(({ finished }) => {
        if (finished) {
          commitStagedCapture(cap, expectedSeq);
        }
      });
    },
    [state.actionSeq, sweepDurationMs, captureSweepAnim, commitStagedCapture]
  );

  // Pause after every bot move (or on a landed bot capture!) when tapToAdvanceAi is enabled
  const awaitingBotCaptureTap =
    tapMode && stagedCapture !== null && stagedCapture.seat !== 0 && stagedCapture.stage === 'landed';

  const awaitingCommittedBotTap =
    tapMode &&
    stagedCapture === null &&
    state.phase !== 'dealSummary' &&
    state.phase !== 'baaziOver' &&
    state.lastAction !== null &&
    state.lastAction.seat !== 0 &&
    state.lastAction.seq > ackSeq;

  const awaitingTap = awaitingBotCaptureTap || awaitingCommittedBotTap;

  const handleTapContinue = useCallback(() => {
    if (awaitingBotCaptureTap && stagedCapture) {
      triggerSelectionHaptic();
      triggerSweepForStaged(stagedCapture);
      return;
    }
    if (awaitingCommittedBotTap && state.lastAction) {
      triggerSelectionHaptic();
      setSeepBanner(null);
      setAckSeq(state.lastAction.seq);
    }
  }, [
    awaitingBotCaptureTap,
    awaitingCommittedBotTap,
    stagedCapture,
    state.lastAction,
    triggerSweepForStaged,
  ]);

  // Auto-trigger sweep for human captures (after brief landing beat) and for bot captures when tapMode is Off
  useEffect(() => {
    if (!stagedCapture || stagedCapture.stage !== 'landed') return;
    const isBotWaitingForTap = tapMode && stagedCapture.seat !== 0;
    if (isBotWaitingForTap) return;

    const pauseMs =
      stagedCapture.seat === 0
        ? Math.max(200, flightDurationMs + 140)
        : Math.max(flightDurationMs + 280, AI_MOVE_DELAY_MS[state.settings.aiSpeed]);

    const timer = setTimeout(() => {
      triggerSweepForStaged(stagedCapture);
    }, pauseMs);
    return () => clearTimeout(timer);
  }, [
    stagedCapture,
    tapMode,
    flightDurationMs,
    state.settings.aiSpeed,
    triggerSweepForStaged,
  ]);

  // Track cards already on the floor when opening a resumed game so they don't replay flight
  const initialFloorIdsRef = useRef<Set<string>>(
    new Set(state.floorLoose.map((l) => l.card.id))
  );
  useEffect(() => {
    if (state.floorLoose.length === 0 && initialFloorIdsRef.current.size > 0) {
      initialFloorIdsRef.current = new Set();
    }
  }, [state.floorLoose.length]);

  const formatCardShort = useCallback(
    (card: Card) => `${RANK_SHORT[lang][card.rank]}${SUIT_GLYPH[card.suit]}`,
    [lang]
  );

  // Clear selection whenever turn or phase changes
  useEffect(() => {
    setSelectedCardId(null);
    if (
      state.phase === 'bidding' ||
      state.phase === 'dealSummary' ||
      state.phase === 'baaziOver'
    ) {
      setInspectedHouseId(null);
    }
  }, [state.activeSeat, state.phase, state.cardsPlayedInDeal]);

  // Show celebratory banner during a staged Seep OR a committed Seep (never lingers into next turn/deal!)
  useEffect(() => {
    if (state.actionSeq === 0) {
      lastSeepSeqRef.current = -1;
    }

    if (stagedCapture && stagedCapture.move.isSeep) {
      const actor = t.seatNames[stagedCapture.seat];
      setSeepBanner(t.actionSeep(actor, stagedCapture.move.seepPoints));
      if (stagedCapture.stage === 'landed') {
        triggerSuccessHaptic();
      }
      return;
    }

    if (stagedCapture) {
      setSeepBanner(null);
      return;
    }

    const ev = state.lastAction;
    if (
      !ev ||
      ev.type !== 'seep' ||
      state.phase === 'dealSummary' ||
      state.phase === 'baaziOver' ||
      state.phase === 'bidding'
    ) {
      setSeepBanner(null);
      return;
    }

    if (ev.seq !== lastSeepSeqRef.current) {
      lastSeepSeqRef.current = ev.seq;
      const actor = t.seatNames[ev.seat];
      setSeepBanner(t.actionSeep(actor, ev.seepPoints ?? 50));
      triggerSuccessHaptic();
    }

    if (awaitingTap) return;
    const timer = setTimeout(() => setSeepBanner(null), 2200);
    return () => clearTimeout(timer);
  }, [
    state.actionSeq,
    state.lastAction,
    state.phase,
    stagedCapture,
    awaitingTap,
    t,
  ]);

  // AI turn automation (bidding & playing) — stages captures on the felt before sweeping!
  useEffect(() => {
    if (state.phase === 'dealSummary' || state.phase === 'baaziOver') return;
    if (awaitingTap || stagedCapture !== null) return;

    const isAiBid = state.phase === 'bidding' && state.bidderSeat !== 0;
    const isAiPlay =
      (state.phase === 'bidPlay' || state.phase === 'playing') &&
      state.activeSeat !== 0;

    if (!isAiBid && !isAiPlay) return;

    const delay = tapMode
      ? state.lastAction?.seat === 0 || state.actionSeq === 0
        ? 360
        : 60
      : AI_MOVE_DELAY_MS[state.settings.aiSpeed];

    const timer = setTimeout(() => {
      if (state.phase === 'bidding' && state.bidderSeat !== 0) {
        onUpdateState((prev) => {
          if (prev.phase !== 'bidding' || prev.bidderSeat === 0) return prev;
          const bid = chooseAiBid(prev, prev.bidderSeat);
          return placeBid(prev, prev.bidderSeat, bid);
        });
        return;
      }

      if (
        (state.phase === 'bidPlay' || state.phase === 'playing') &&
        state.activeSeat !== 0
      ) {
        const seat = state.activeSeat;
        const move = chooseAiMove(state, seat);
        if (!move) return;

        // Stage captures so the bot's card flies onto the actual house/cards on the table,
        // pauses for confirmation, and then sweeps all captured cards to the bot's seat!
        if (move.kind === 'capture' && (tapMode || !animationsDisabled)) {
          captureSweepAnim.setValue(0);
          isSweepingRef.current = false;
          setStagedCapture({
            id: stagedIdRef.current++,
            seat,
            move,
            stage: 'landed',
          });
          return;
        }

        onUpdateState((prev) => applyMove(prev, seat, move));
      }
    }, delay);

    return () => clearTimeout(timer);
  }, [
    state,
    tapMode,
    awaitingTap,
    stagedCapture,
    animationsDisabled,
    captureSweepAnim,
    onUpdateState,
  ]);

  const isHumanBidding =
    !awaitingTap &&
    stagedCapture === null &&
    state.phase === 'bidding' &&
    state.bidderSeat === 0;
  const isHumanPlaying =
    !awaitingTap &&
    stagedCapture === null &&
    (state.phase === 'bidPlay' || state.phase === 'playing') &&
    state.activeSeat === 0;

  const legalBids = useMemo(
    () => (isHumanBidding ? getLegalBids(state.hands[0]) : []),
    [isHumanBidding, state.hands]
  );

  const legalMovesByCardId = useMemo(() => {
    const map = new Map<string, SeepMove[]>();
    if (!isHumanPlaying) return map;
    for (const card of state.hands[0]) {
      const moves = getLegalMovesForCard(state, 0, card);
      if (moves.length > 0) {
        map.set(card.id, moves);
      }
    }
    return map;
  }, [isHumanPlaying, state]);

  const selectedCard = useMemo(
    () => state.hands[0].find((c) => c.id === selectedCardId) ?? null,
    [state.hands, selectedCardId]
  );

  const selectedCardMoves = useMemo(() => {
    if (!selectedCard) return [];
    const list = legalMovesByCardId.get(selectedCard.id) ?? [];
    const rankMove = (m: SeepMove): number => {
      if (m.kind === 'capture' && m.isSeep) return 0;
      if (m.kind === 'capture') return 1;
      if (m.kind === 'cementHouse') return 2;
      if (m.kind === 'breakHouse') return 3;
      if (m.kind === 'buildHouse') return 4;
      return 5;
    };
    return [...list].sort((a, b) => rankMove(a) - rankMove(b));
  }, [selectedCard, legalMovesByCardId]);

  const highlightedLooseIds = useMemo(() => {
    const set = new Set<string>();
    for (const m of selectedCardMoves) {
      if (m.kind === 'capture') {
        m.looseCardIds.forEach((id) => set.add(id));
      } else if (m.kind === 'buildHouse' || m.kind === 'cementHouse') {
        m.looseCardIds.forEach((id) => set.add(id));
        m.absorbedLooseCardIds.forEach((id) => set.add(id));
      } else if (m.kind === 'breakHouse') {
        m.absorbedLooseCardIds.forEach((id) => set.add(id));
      }
    }
    return set;
  }, [selectedCardMoves]);

  const highlightedHouseIds = useMemo(() => {
    const set = new Set<string>();
    for (const m of selectedCardMoves) {
      if (m.kind === 'capture' && m.targetHouseId) set.add(m.targetHouseId);
      if (m.kind === 'cementHouse') set.add(m.targetHouseId);
      if (m.kind === 'breakHouse') {
        set.add(m.sourceHouseId);
        if (m.mergeIntoHouseId) set.add(m.mergeIntoHouseId);
      }
    }
    return set;
  }, [selectedCardMoves]);

  const handleExecuteMove = useCallback(
    (move: SeepMove) => {
      if (!isHumanPlaying) return;
      if (move.kind === 'capture' && move.isSeep) {
        triggerSuccessHaptic();
      } else {
        triggerLightHaptic();
      }
      setSelectedCardId(null);

      // Animate human captures onto the target cards and then smoothly sweep to Seat 0!
      if (move.kind === 'capture' && !animationsDisabled) {
        captureSweepAnim.setValue(0);
        isSweepingRef.current = false;
        setStagedCapture({
          id: stagedIdRef.current++,
          seat: 0,
          move,
          stage: 'landed',
        });
        return;
      }

      onUpdateState((prev) => applyMove(prev, 0, move));
    },
    [isHumanPlaying, animationsDisabled, captureSweepAnim, onUpdateState]
  );

  const handleCardPress = useCallback(
    (card: Card) => {
      if (!isHumanPlaying) return;
      const moves = legalMovesByCardId.get(card.id);
      if (!moves || moves.length === 0) return;

      if (selectedCardId === card.id) {
        if (moves.length === 1) {
          handleExecuteMove(moves[0]);
        } else {
          setSelectedCardId(null);
        }
        return;
      }

      triggerSelectionHaptic();
      setSelectedCardId(card.id);
    },
    [isHumanPlaying, legalMovesByCardId, selectedCardId, handleExecuteMove]
  );

  const handlePlaceBid = useCallback(
    (val: HouseValue) => {
      if (!isHumanBidding) return;
      triggerLightHaptic();
      onUpdateState((prev) => placeBid(prev, 0, val));
    },
    [isHumanBidding, onUpdateState]
  );

  const scorecardTeamALabel = isTeams
    ? lang === 'ru'
      ? 'Мы'
      : 'Us'
    : t.youLabel;
  const scorecardTeamBLabel = isTeams
    ? lang === 'ru'
      ? 'Они'
      : 'Them'
    : t.oppShortLabel;

  const teamACardPts = useMemo(
    () => sumCardPoints(state.capturedByTeam.A),
    [state.capturedByTeam.A]
  );
  const teamBCardPts = useMemo(
    () => sumCardPoints(state.capturedByTeam.B),
    [state.capturedByTeam.B]
  );

  const looseCardMap = useMemo(
    () => new Map(state.floorLoose.map((l) => [l.card.id, l.card])),
    [state.floorLoose]
  );
  const houseMap = useMemo(
    () => new Map(state.floorHouses.map((h) => [h.id, h])),
    [state.floorHouses]
  );

  const describeMove = useCallback(
    (
      move: SeepMove
    ): {
      label: string;
      pts: number;
      seepPts: number;
      tone: 'seep' | 'capture' | 'house' | 'break' | 'throw';
    } => {
      switch (move.kind) {
        case 'capture': {
          const targetHouse = move.targetHouseId
            ? houseMap.get(move.targetHouseId)
            : null;
          const looseCards = move.looseCardIds
            .map((id) => looseCardMap.get(id))
            .filter((c): c is Card => Boolean(c));
          const allCards = [
            move.card,
            ...(targetHouse ? targetHouse.cards : []),
            ...looseCards,
          ];
          const pts = sumCardPoints(allCards);

          const looseStr =
            move.sets.length > 0
              ? move.sets
                  .map((grp) =>
                    grp
                      .map((id) => {
                        const c = looseCardMap.get(id);
                        return c ? formatCardShort(c) : '';
                      })
                      .filter(Boolean)
                      .join('+')
                  )
                  .join(', ')
              : looseCards.map(formatCardShort).join(', ');

          const label = targetHouse
            ? t.moveCaptureHouse(targetHouse.value, looseStr)
            : t.moveCapture(looseStr);

          return {
            label,
            pts,
            seepPts: move.isSeep ? move.seepPoints : 0,
            tone: move.isSeep ? 'seep' : 'capture',
          };
        }
        case 'buildHouse': {
          const used = [...move.looseCardIds, ...move.absorbedLooseCardIds]
            .map((id) => looseCardMap.get(id))
            .filter((c): c is Card => Boolean(c));
          const cardsText = [move.card, ...used]
            .map(formatCardShort)
            .join('+');
          return {
            label: t.moveBuildHouse(
              move.houseValue,
              move.willCement,
              cardsText
            ),
            pts: sumCardPoints([move.card, ...used]),
            seepPts: 0,
            tone: 'house',
          };
        }
        case 'cementHouse': {
          const target = houseMap.get(move.targetHouseId);
          const used = [...move.looseCardIds, ...move.absorbedLooseCardIds]
            .map((id) => looseCardMap.get(id))
            .filter((c): c is Card => Boolean(c));
          const cardsText = used.map(formatCardShort).join('+');
          return {
            label: t.moveCementHouse(target?.value ?? 9, cardsText),
            pts: sumCardPoints([move.card, ...used]),
            seepPts: 0,
            tone: 'house',
          };
        }
        case 'breakHouse': {
          const src = houseMap.get(move.sourceHouseId);
          return {
            label: t.moveBreakHouse(
              src?.value ?? 9,
              move.newValue,
              move.willCement
            ),
            pts: 0,
            seepPts: 0,
            tone: 'break',
          };
        }
        case 'throw':
          return {
            label: t.moveThrow(formatCardShort(move.card)),
            pts: 0,
            seepPts: 0,
            tone: 'throw',
          };
      }
    },
    [houseMap, looseCardMap, formatCardShort, t]
  );

  const totalHumanLegalMoves = useMemo(
    () => (isHumanPlaying ? getAllLegalMoves(state, 0).length : 0),
    [isHumanPlaying, state]
  );

  const lastActionText = useMemo(() => {
    const ev = state.lastAction;
    if (!ev) return '';
    const actor = t.seatNames[ev.seat];
    const cardSuffix = ev.card ? ` (${formatCardShort(ev.card)})` : '';
    switch (ev.type) {
      case 'bid':
        return t.actionBid(actor, ev.bidValue ?? 9);
      case 'seep':
        return t.actionSeep(actor, ev.seepPoints ?? 50);
      case 'capture':
        return t.actionCapture(
          actor,
          ev.card ? formatCardShort(ev.card) : '',
          ev.capturedCount ?? 0,
          ev.capturedPoints ?? 0
        );
      case 'buildHouse':
        return `${t.actionBuildHouse(actor, ev.houseValue ?? 9)}${cardSuffix}`;
      case 'cementHouse':
        return `${t.actionCementHouse(actor, ev.houseValue ?? 9)}${cardSuffix}`;
      case 'breakHouse':
        return `${t.actionBreakHouse(actor, ev.houseValue ?? 10)}${cardSuffix}`;
      case 'throw':
        return t.actionThrow(actor, ev.card ? formatCardShort(ev.card) : '');
    }
  }, [state.lastAction, t, formatCardShort]);

  const stagedCaptureText = useMemo(() => {
    if (!stagedCapture) return '';
    const { seat, move } = stagedCapture;
    const actor = t.seatNames[seat];
    if (move.isSeep) {
      return t.actionSeep(actor, move.seepPoints);
    }
    const targetHouse = move.targetHouseId
      ? houseMap.get(move.targetHouseId)
      : null;
    const looseCards = move.looseCardIds
      .map((id) => looseCardMap.get(id))
      .filter((c): c is Card => Boolean(c));
    const allCards = [
      move.card,
      ...(targetHouse ? targetHouse.cards : []),
      ...looseCards,
    ];
    return t.actionCapture(
      actor,
      formatCardShort(move.card),
      allCards.length,
      sumCardPoints(allCards)
    );
  }, [stagedCapture, houseMap, looseCardMap, formatCardShort, t]);

  const statusPillInfo = useMemo(() => {
    if (stagedCapture && stagedCaptureText) {
      return {
        text: stagedCaptureText,
        subText: awaitingBotCaptureTap ? t.tapToContinueHint : null,
        accent: true,
      };
    }
    if (awaitingTap && lastActionText) {
      return {
        text: lastActionText,
        subText: t.tapToContinueHint,
        accent: true,
      };
    }
    if (state.phase === 'bidding') {
      return {
        text:
          state.bidderSeat === 0
            ? t.bidPromptTitle
            : t.waitingForBid(t.seatNames[state.bidderSeat]),
        subText: null,
        accent: state.bidderSeat === 0,
      };
    }
    if (state.phase === 'bidPlay' && state.activeSeat === 0 && state.bidValue) {
      return {
        text: t.yourBidPlayPrompt(state.bidValue),
        subText: null,
        accent: true,
      };
    }
    if (isHumanPlaying && totalHumanLegalMoves > 0) {
      return {
        text: t.yourTurnPrompt,
        subText: null,
        accent: true,
      };
    }
    return {
      text: lastActionText || t.waitingForTurn(t.seatNames[state.activeSeat]),
      subText: null,
      accent: false,
    };
  }, [
    stagedCapture,
    stagedCaptureText,
    awaitingBotCaptureTap,
    awaitingTap,
    state.phase,
    state.bidderSeat,
    state.activeSeat,
    state.bidValue,
    isHumanPlaying,
    totalHumanLegalMoves,
    lastActionText,
    t,
  ]);

  // Sweep-to-seat animated transform for all cards participating in a staged capture
  const sweepOrigin = useMemo(
    () =>
      getSeatOriginOffset(
        stagedCapture?.seat ?? 0,
        state.seats.length,
        feltSize.width,
        feltSize.height
      ),
    [stagedCapture?.seat, state.seats.length, feltSize.width, feltSize.height]
  );

  const sweepTranslateX = captureSweepAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, sweepOrigin.x],
  });
  const sweepTranslateY = captureSweepAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-6, sweepOrigin.y],
  });
  const sweepScale = captureSweepAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1.04, 0.45],
  });
  const sweepOpacity = captureSweepAnim.interpolate({
    inputRange: [0, 0.78, 1],
    outputRange: [1, 0.85, 0],
  });
  const stagedSweepAnimatedStyle = {
    opacity: sweepOpacity,
    zIndex: 25,
    transform: [
      { translateX: sweepTranslateX },
      { translateY: sweepTranslateY },
      { scale: sweepScale },
    ],
  };

  const getHouseOwnerBadge = (house: FloorHouse): string => {
    const hasA = house.owners.some((s) =>
      isTeams ? s === 0 || s === 2 : s === 0
    );
    const hasB = house.owners.some((s) =>
      isTeams ? s === 1 || s === 3 : s === 2
    );
    if (hasA && hasB) return t.houseOwnerBoth;
    if (house.owners.includes(0)) return t.houseOwnerYou;
    if (isTeams && house.owners.includes(2)) return t.houseOwnerPartner;
    return t.houseOwnerOpp;
  };

  /**
   * Returns minimal owner star color(s) for the tiny corner pin on a house card stack:
   * - Gold (#FFD95A): Mine (You)
   * - Emerald (#69E09C): Partner's
   * - Crimson (#FF6B73): Opponent's
   * (Two stars if co-owned by both teams on a cemented house!)
   */
  const getHouseOwnerStarColors = (house: FloorHouse): string[] => {
    const colors: string[] = [];
    if (house.owners.includes(0)) {
      colors.push('#FFD95A');
    } else if (isTeams && house.owners.includes(2)) {
      colors.push('#69E09C');
    }
    const hasOpp = house.owners.some((s) =>
      isTeams ? s === 1 || s === 3 : s === 2
    );
    if (hasOpp) {
      colors.push('#FF6B73');
    }
    return colors.length > 0 ? colors : ['#FFD95A'];
  };

  const onFeltLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width > 0 && height > 0) {
      setFeltSize({ width, height });
    }
  };

  // Generous Durak/Kozel hand card sizing & graceful fan (hide card currently flying onto table!)
  const humanHand = useMemo(
    () =>
      stagedCapture && stagedCapture.seat === 0
        ? state.hands[0].filter((c) => c.id !== stagedCapture.move.card.id)
        : state.hands[0],
    [state.hands, stagedCapture]
  );
  const handCardW = isCompactLandscape
    ? Math.max(48, Math.round(layout.handCardWidth * 0.94))
    : layout.handCardWidth;
  const handCardH = Math.round(handCardW * 1.42);
  const usableHandW = layout.tableMaxWidth - 20;
  const dynamicOverlap = useMemo(() => {
    if (humanHand.length <= 1) return 0;
    const idealStep = Math.floor(
      (usableHandW - handCardW) / Math.max(1, humanHand.length - 1)
    );
    const clampedStep = Math.max(
      Math.round(handCardW * 0.34),
      Math.min(Math.round(handCardW * 0.9), idealStep)
    );
    return clampedStep - handCardW;
  }, [humanHand.length, usableHandW, handCardW]);

  const floorCardDensity =
    state.floorLoose.length + state.floorHouses.length * 2;
  const baseFloorCardW = isCompactLandscape
    ? Math.min(48, layout.trickCardWidth * 0.84)
    : Math.min(68, layout.trickCardWidth * 0.94);
  const densityFactor =
    floorCardDensity > 13 ? 0.78 : floorCardDensity > 9 ? 0.88 : 1;
  const floorCardW = Math.max(42, Math.round(baseFloorCardW * densityFactor));
  const floorCardH = Math.round(floorCardW * 1.42);
  const houseCardW = Math.round(floorCardW * 0.92);
  const houseCardH = Math.round(houseCardW * 1.42);

  const activeBotSeats: BotSeat[] = state.seats.filter(
    (s): s is BotSeat => s !== 0
  );
  const inspectedHouse = inspectedHouseId
    ? state.floorHouses.find((h) => h.id === inspectedHouseId) ?? null
    : null;

  /**
   * Renders an opponent or partner seat inside the felt table, matching Kozel & Durak:
   * - Clean dark pill with team dot, full name (never truncated), and card count
   * - Crisp horizontal (top) or vertical (left/right) fan of real CardBack mini-cards
   */
  const renderOpponent = (seat: Seat, side: 'top' | 'left' | 'right') => {
    const isSide = side !== 'top';
    const isPartner = isTeams && seat === 2;
    const isActive = stagedCapture
      ? stagedCapture.seat === seat
      : awaitingTap
        ? state.lastAction?.seat === seat
        : (state.phase === 'bidding' && state.bidderSeat === seat) ||
          ((state.phase === 'bidPlay' || state.phase === 'playing') &&
            state.activeSeat === seat);
    const isDealer = state.dealerSeat === seat;
    const rawCount = state.hands[seat].length;
    const count =
      stagedCapture && stagedCapture.seat === seat
        ? Math.max(0, rawCount - 1)
        : rawCount;
    const visibleBacks = Math.min(count, isSide ? 6 : 8);

    return (
      <View
        style={[
          styles.opponentWrap,
          isSide &&
            (side === 'left'
              ? styles.opponentLeftWrap
              : styles.opponentRightWrap),
        ]}
      >
        <View
          style={[
            styles.seatBadge,
            isActive && styles.seatBadgeActive,
            isPartner && styles.seatBadgePartner,
          ]}
        >
          <View
            style={[
              styles.teamDot,
              { backgroundColor: isPartner ? '#69E09C' : '#E05A66' },
            ]}
          />
          <Text style={styles.seatName} numberOfLines={1}>
            {isPartner
              ? formatPartnerName(t.seatNames[seat], lang)
              : t.seatNames[seat]}
          </Text>
          {count > 0 && <Text style={styles.seatCount}>({count})</Text>}
          {isDealer && (
            <View style={styles.dealerDot}>
              <Text style={styles.dealerDotText}>D</Text>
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
                    ? {
                        marginTop:
                          idx === 0
                            ? 0
                            : -Math.round(layout.miniCardHeight * 0.64),
                      }
                    : {
                        marginLeft:
                          idx === 0
                            ? 0
                            : -Math.round(layout.miniCardWidth * 0.42),
                      }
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

  return (
    <SafeAreaView
      style={styles.safeArea}
      edges={
        isCompactLandscape
          ? ['left', 'right']
          : ['top', 'bottom', 'left', 'right']
      }
    >
      <View style={[styles.root, { maxWidth: layout.tableMaxWidth }]}>
        {/* TOP SCOREBOARD BAR — Equal Kozel-style Team Scorecards + stacked right controls */}
        <View
          style={[styles.topBar, isCompactLandscape && styles.topBarCompact]}
        >
          <View style={styles.teamsCluster}>
            {/* Team A Scorecard */}
            <View
              style={[
                styles.teamBox,
                styles.teamBoxA,
                state.baaziDiff > 0 && styles.teamBoxLeading,
              ]}
            >
              <View style={styles.teamBoxHeader}>
                <View style={[styles.teamDot, { backgroundColor: '#69E09C' }]} />
                <Text style={styles.teamBoxName} numberOfLines={1}>
                  {scorecardTeamALabel}
                </Text>
                {state.baaziDiff > 0 && (
                  <Text style={styles.leadChipPos} numberOfLines={1}>
                    +{state.baaziDiff}/{state.settings.baaziTarget}
                  </Text>
                )}
                <View style={styles.winsPill}>
                  <Text style={styles.winsText}>🏆{state.teamABaazisWon}</Text>
                </View>
              </View>
              <View style={styles.teamBoxMetrics}>
                <Text style={styles.scoreBig} numberOfLines={1}>
                  {teamACardPts}
                  <Text style={styles.scoreSub}>/100</Text>
                </Text>
                {state.seepPointsByTeam.A > 0 && (
                  <View style={styles.seepPill}>
                    <Text style={styles.seepPillText} numberOfLines={1}>
                      +{state.seepPointsByTeam.A}✨
                    </Text>
                  </View>
                )}
              </View>
            </View>

            {/* Team B Scorecard */}
            <View
              style={[
                styles.teamBox,
                styles.teamBoxB,
                state.baaziDiff < 0 && styles.teamBoxLeading,
              ]}
            >
              <View style={styles.teamBoxHeader}>
                <View style={[styles.teamDot, { backgroundColor: '#E05A66' }]} />
                <Text style={styles.teamBoxName} numberOfLines={1}>
                  {scorecardTeamBLabel}
                </Text>
                {state.baaziDiff < 0 && (
                  <Text style={styles.leadChipNeg} numberOfLines={1}>
                    +{Math.abs(state.baaziDiff)}/{state.settings.baaziTarget}
                  </Text>
                )}
                <View style={styles.winsPill}>
                  <Text style={styles.winsText}>🏆{state.teamBBaazisWon}</Text>
                </View>
              </View>
              <View style={styles.teamBoxMetrics}>
                <Text style={styles.scoreBig} numberOfLines={1}>
                  {teamBCardPts}
                  <Text style={styles.scoreSub}>/100</Text>
                </Text>
                {state.seepPointsByTeam.B > 0 && (
                  <View style={styles.seepPill}>
                    <Text style={styles.seepPillText} numberOfLines={1}>
                      +{state.seepPointsByTeam.B}✨
                    </Text>
                  </View>
                )}
              </View>
            </View>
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

        {/* Play Area (Felt + Hand) with full tap-anywhere overlay when awaiting tap */}
        <View style={styles.playArea}>
        {/* FULL-WIDTH PURE GREEN FELT TABLE — Zero drawings, real-life card table feel */}
        <View style={styles.feltOuter}>
          <View
            onLayout={onFeltLayout}
            style={[styles.felt, isCompactLandscape && styles.feltCompact]}
          >
            {/* North Seat (Seat 2: Partner in 2v2 / Opponent in 1v1) */}
            <View style={styles.topSeatSlot}>{renderOpponent(2, 'top')}</View>

            {/* Celebratory Seep Overlay Toast */}
            {seepBanner && (
              <View style={styles.seepToast} pointerEvents="none">
                <Text style={styles.seepToastText}>{seepBanner}</Text>
              </View>
            )}

            {/* West & East Seats anchored cleanly along felt edges (2v2) */}
            {isTeams && (
              <>
                <View style={styles.westSeatAnchor} pointerEvents="box-none">
                  {renderOpponent(1, 'left')}
                </View>
                <View style={styles.eastSeatAnchor} pointerEvents="box-none">
                  {renderOpponent(3, 'right')}
                </View>
              </>
            )}

            {/* Center Floor: Pure grouped card piles (houses) & loose cards directly on felt */}
            <View
              style={[
                styles.floorArena,
                isTeams && styles.floorArenaWithSides,
              ]}
            >
              {!state.floorRevealed ? (
                <View style={styles.hiddenFloorWrap}>
                  <View style={styles.hiddenCardsRow}>
                    {[0, 1, 2, 3].map((i) => (
                      <CardBack
                        key={i}
                        width={floorCardW}
                        height={floorCardH}
                        backStyle={backStyle}
                      />
                    ))}
                  </View>
                </View>
              ) : (
                <View style={styles.floorScrollContent}>
                  {/* HOUSES: Pure grouped card stacks directly on the felt with only a tiny corner star */}
                  {state.floorHouses.length > 0 && (
                    <View style={styles.housesRow}>
                      {state.floorHouses.map((house) => {
                        const isTarget = highlightedHouseIds.has(house.id);
                        const isStagedCapturedHouse =
                          stagedCapture?.move.targetHouseId === house.id;
                        const isFreshHouseAction =
                          !stagedCapture &&
                          state.lastAction !== null &&
                          state.lastAction.seq > initialMountSeqRef.current &&
                          state.lastAction.targetHouseId === house.id &&
                          (state.lastAction.type === 'buildHouse' ||
                            state.lastAction.type === 'cementHouse' ||
                            state.lastAction.type === 'breakHouse');
                        const isLatestHouse =
                          awaitingCommittedBotTap &&
                          state.lastAction?.targetHouseId === house.id;
                        const involvedIdSet = isFreshHouseAction
                          ? new Set(
                              (state.lastAction?.involvedCards ?? []).map(
                                (c) => c.id
                              )
                            )
                          : null;
                        const starColors = getHouseOwnerStarColors(house);
                        const visibleCards = house.cards.slice(-4);
                        return (
                          <Animated.View
                            key={house.id}
                            style={
                              isStagedCapturedHouse
                                ? stagedSweepAnimatedStyle
                                : undefined
                            }
                          >
                            <Pressable
                              onPress={() => {
                                triggerSelectionHaptic();
                                setInspectedHouseId(house.id);
                              }}
                              style={({ pressed }) => [
                                styles.houseGroup,
                                pressed && { opacity: 0.9 },
                              ]}
                            >
                              <View style={styles.houseCardStack}>
                                {visibleCards.map((c, idx) => {
                                  const isTop = idx === visibleCards.length - 1;
                                  const cardRotate = house.cemented
                                    ? idx % 2 === 0
                                      ? -4
                                      : 5
                                    : (idx - (visibleCards.length - 1) / 2) * 2;
                                  const isPlayedJoinCard =
                                    isFreshHouseAction &&
                                    state.lastAction?.card?.id === c.id;
                                  const isFloorJoinCard =
                                    Boolean(involvedIdSet?.has(c.id));

                                  const cardNode = (
                                    <PlayingCard
                                      card={c}
                                      width={houseCardW}
                                      height={houseCardH}
                                      faceStyle={faceStyle}
                                      language={lang}
                                      highlighted={
                                        isStagedCapturedHouse ||
                                        ((isTarget || isLatestHouse) && isTop)
                                      }
                                    />
                                  );

                                  return (
                                    <View
                                      key={c.id}
                                      style={{
                                        marginLeft:
                                          idx === 0
                                            ? 0
                                            : -Math.round(houseCardW * 0.58),
                                        marginTop: idx * 2,
                                        zIndex: idx + 1,
                                        transform: isPlayedJoinCard
                                          ? undefined
                                          : [{ rotate: `${cardRotate}deg` }],
                                      }}
                                    >
                                      {isPlayedJoinCard && state.lastAction ? (
                                        <AnimatedTableCard
                                          key={`house_play_${state.lastAction.seq}_${c.id}`}
                                          fromSeat={state.lastAction.seat}
                                          playerCount={state.seats.length}
                                          feltWidth={feltSize.width}
                                          feltHeight={feltSize.height}
                                          durationMs={flightDurationMs}
                                          landedRotateDeg={cardRotate}
                                          skipAnimation={animationsDisabled}
                                          isLatest
                                        >
                                          {cardNode}
                                        </AnimatedTableCard>
                                      ) : isFloorJoinCard && state.lastAction ? (
                                        <AnimatedHouseJoinCard
                                          key={`house_join_${state.lastAction.seq}_${c.id}`}
                                          index={idx}
                                          durationMs={flightDurationMs}
                                          skipAnimation={animationsDisabled}
                                        >
                                          {cardNode}
                                        </AnimatedHouseJoinCard>
                                      ) : (
                                        cardNode
                                      )}
                                    </View>
                                  );
                                })}
                              </View>

                              {/* Capturing card flying from player's hand & landing right on top of the house */}
                              {isStagedCapturedHouse && stagedCapture && (
                                <View
                                  style={styles.capturedCardOverlay}
                                  pointerEvents="none"
                                >
                                  <AnimatedTableCard
                                    key={`cap_${stagedCapture.id}`}
                                    fromSeat={stagedCapture.seat}
                                    playerCount={state.seats.length}
                                    feltWidth={feltSize.width}
                                    feltHeight={feltSize.height}
                                    durationMs={flightDurationMs}
                                    landedRotateDeg={7}
                                    skipAnimation={animationsDisabled}
                                    isLatest
                                  >
                                    <PlayingCard
                                      card={stagedCapture.move.card}
                                      width={houseCardW}
                                      height={houseCardH}
                                      faceStyle={faceStyle}
                                      language={lang}
                                      highlighted
                                    />
                                  </AnimatedTableCard>
                                </View>
                              )}

                              {/* Minimal corner icon(s) indicating Mine / Partner's / Opponent's house */}
                              <View
                                style={[
                                  styles.houseOwnerPin,
                                  house.cemented &&
                                    styles.houseOwnerPinCemented,
                                ]}
                                pointerEvents="none"
                              >
                                {starColors.map((col, idx) => (
                                  <Text
                                    key={idx}
                                    style={[
                                      styles.houseOwnerStar,
                                      { color: col },
                                    ]}
                                  >
                                    ★
                                  </Text>
                                ))}
                              </View>
                            </Pressable>
                          </Animated.View>
                        );
                      })}
                    </View>
                  )}

                  {/* LOOSE CARDS: Individual real cards resting on the felt */}
                  {state.floorLoose.length > 0 && (
                    <View style={styles.looseCardsWrap}>
                      {state.floorLoose.map((entry, idx) => {
                        const c = entry.card;
                        const isTarget = highlightedLooseIds.has(c.id);
                        const isStagedCapturedLoose = Boolean(
                          stagedCapture?.move.looseCardIds.includes(c.id)
                        );
                        const isCaptureLandingAnchor =
                          stagedCapture !== null &&
                          stagedCapture.move.targetHouseId === null &&
                          stagedCapture.move.looseCardIds[0] === c.id;
                        const skipAnim =
                          entry.playedBy === null ||
                          initialFloorIdsRef.current.has(c.id);
                        return (
                          <Animated.View
                            key={c.id}
                            style={[
                              styles.looseCardSlot,
                              isStagedCapturedLoose && stagedSweepAnimatedStyle,
                            ]}
                          >
                            <AnimatedTableCard
                              fromSeat={entry.playedBy ?? 2}
                              playerCount={state.seats.length}
                              feltWidth={feltSize.width}
                              feltHeight={feltSize.height}
                              durationMs={flightDurationMs}
                              landedRotateDeg={((idx % 3) - 1) * 2.2}
                              skipAnimation={skipAnim}
                              isLatest={
                                !stagedCapture &&
                                state.lastAction?.card?.id === c.id
                              }
                            >
                              <PlayingCard
                                card={c}
                                width={floorCardW}
                                height={floorCardH}
                                faceStyle={faceStyle}
                                language={lang}
                                highlighted={isTarget || isStagedCapturedLoose}
                              />
                            </AnimatedTableCard>

                            {/* Capturing card flying from player's hand & landing right on top of the captured card */}
                            {isCaptureLandingAnchor && stagedCapture && (
                              <View
                                style={styles.capturedCardOverlay}
                                pointerEvents="none"
                              >
                                <AnimatedTableCard
                                  key={`cap_${stagedCapture.id}`}
                                  fromSeat={stagedCapture.seat}
                                  playerCount={state.seats.length}
                                  feltWidth={feltSize.width}
                                  feltHeight={feltSize.height}
                                  durationMs={flightDurationMs}
                                  landedRotateDeg={7}
                                  skipAnimation={animationsDisabled}
                                  isLatest
                                >
                                  <PlayingCard
                                    card={stagedCapture.move.card}
                                    width={floorCardW}
                                    height={floorCardH}
                                    faceStyle={faceStyle}
                                    language={lang}
                                    highlighted
                                  />
                                </AnimatedTableCard>
                              </View>
                            )}
                          </Animated.View>
                        );
                      })}
                    </View>
                  )}
                </View>
              )}
            </View>

            {/* BOTTOM CONTROLS INSIDE FELT (matches Durak & Kozel!) */}
            <View style={styles.bottomControls}>
              {isHumanBidding ? (
                <View style={styles.bidPanel}>
                  <Text style={styles.bidPanelTitle}>{t.bidPromptTitle}</Text>
                  <View style={styles.bidButtonsRow}>
                    {legalBids.map((val) => (
                      <Pressable
                        key={val}
                        onPress={() => handlePlaceBid(val)}
                        style={({ pressed }) => [
                          styles.bidBtn,
                          pressed && {
                            opacity: 0.85,
                            transform: [{ scale: 0.97 }],
                          },
                        ]}
                      >
                        <Text style={styles.bidBtnText}>
                          {t.bidOptionLabel(val)}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              ) : isHumanPlaying &&
                selectedCard &&
                selectedCardMoves.length > 0 ? (
                <View style={styles.moveTray}>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    style={styles.moveTrayScroll}
                    contentContainerStyle={styles.moveTrayContent}
                  >
                    {selectedCardMoves.map((move, idx) => {
                      const info = describeMove(move);
                      return (
                        <Pressable
                          key={idx}
                          onPress={() => handleExecuteMove(move)}
                          style={({ pressed }) => [
                            styles.movePill,
                            info.tone === 'seep' && styles.movePillSeep,
                            info.tone === 'capture' && styles.movePillCapture,
                            info.tone === 'house' && styles.movePillHouse,
                            info.tone === 'break' && styles.movePillBreak,
                            info.tone === 'throw' && styles.movePillThrow,
                            pressed && {
                              opacity: 0.85,
                              transform: [{ scale: 0.97 }],
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.movePillText,
                              (info.tone === 'seep' ||
                                info.tone === 'capture') &&
                                styles.movePillTextDark,
                            ]}
                          >
                            {info.label}
                          </Text>
                          {info.seepPts > 0 && (
                            <Text style={styles.moveSeepBadge}>
                              {t.moveSeepTag(info.seepPts)}
                            </Text>
                          )}
                          {info.pts > 0 && info.seepPts === 0 && (
                            <Text
                              style={[
                                styles.movePtsBadge,
                                info.tone === 'capture' &&
                                  styles.movePtsBadgeDark,
                              ]}
                            >
                              {t.movePointsTag(info.pts)}
                            </Text>
                          )}
                        </Pressable>
                      );
                    })}
                    <Pressable
                      onPress={() => setSelectedCardId(null)}
                      style={styles.cancelPill}
                    >
                      <Text style={styles.cancelPillText}>
                        {t.cancelSelection}
                      </Text>
                    </Pressable>
                  </ScrollView>
                </View>
              ) : (
                <View
                  style={[
                    styles.statusPill,
                    statusPillInfo.accent && styles.statusPillAccent,
                  ]}
                >
                  <View style={styles.statusPillTopRow}>
                    {state.dealerSeat === 0 && !awaitingTap && !stagedCapture && (
                      <View style={styles.dealerDot}>
                        <Text style={styles.dealerDotText}>D</Text>
                      </View>
                    )}
                    <Text
                      style={[
                        styles.statusText,
                        statusPillInfo.accent && styles.statusTextAccent,
                      ]}
                      numberOfLines={1}
                    >
                      {statusPillInfo.text}
                    </Text>
                  </View>
                  {statusPillInfo.subText && (
                    <Text style={styles.statusTapSubText}>
                      {statusPillInfo.subText} ›
                    </Text>
                  )}
                </View>
              )}
            </View>
          </View>
        </View>

        {/* HUMAN HAND AREA — Clean full-height fanned cards matching Kozel & Durak */}
        <View
          style={[
            styles.handArea,
            isCompactLandscape && styles.handAreaCompact,
          ]}
        >
          <View style={styles.handRow}>
            {humanHand.map((card, idx) => {
              const moves = legalMovesByCardId.get(card.id);
              const playable =
                isHumanPlaying && Boolean(moves && moves.length > 0);
              const isSelected = selectedCardId === card.id;
              const pts = getCardPointValue(card);
              const hasSeep = Boolean(
                moves?.some((m) => m.kind === 'capture' && m.isSeep)
              );
              const total = humanHand.length;
              const centerOffset = idx - (total - 1) / 2;
              const maxSpan = Math.max(1, (total - 1) / 2);
              const normOffset = centerOffset / maxSpan;
              const tiltDeg = isSelected
                ? 0
                : normOffset * (isCompactLandscape ? 2.5 : 4.2);
              const arcY = isSelected
                ? -16
                : Math.abs(normOffset) * (isCompactLandscape ? 2 : 5);

              return (
                <View
                  key={card.id}
                  style={[
                    styles.handCardWrap,
                    {
                      marginLeft: idx === 0 ? 0 : dynamicOverlap,
                      zIndex: isSelected ? 60 : idx + 1,
                      elevation: isSelected ? 10 : playable ? 4 : 1,
                      transform: [
                        { rotate: `${tiltDeg}deg` },
                        { translateY: arcY },
                      ],
                    },
                  ]}
                >
                  <PlayingCard
                    card={card}
                    width={handCardW}
                    height={handCardH}
                    faceStyle={faceStyle}
                    language={lang}
                    playable={playable}
                    dimmed={isHumanPlaying && !playable}
                    selected={isSelected}
                    highlighted={hasSeep}
                    pointHint={showHints && pts > 0 ? pts : undefined}
                    onPress={playable ? () => handleCardPress(card) : undefined}
                  />
                </View>
              );
            })}
          </View>
        </View>

        {/* Full-play-area tap catcher when paused after a bot move (leaves top bar clickable!) */}
        {awaitingTap && (
          <Pressable
            onPress={handleTapContinue}
            style={styles.tapAnywhereOverlay}
            accessibilityRole="button"
            accessibilityLabel={t.tapToContinueHint}
          />
        )}
        </View>
      </View>

      {/* HOUSE INSPECTION MODAL (tap any house pile to inspect all cards inside) */}
      <Modal
        visible={inspectedHouse !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setInspectedHouseId(null)}
      >
        <Pressable
          style={styles.inspectBackdrop}
          onPress={() => setInspectedHouseId(null)}
        >
          {inspectedHouse && (
            <Pressable style={styles.inspectCard} onPress={() => {}}>
              <Text style={styles.inspectTitle}>
                {t.houseInspectTitle(
                  inspectedHouse.value,
                  inspectedHouse.cemented
                )}
              </Text>
              <Text style={styles.inspectSub}>
                {t.houseInspectPts(sumCardPoints(inspectedHouse.cards))} ·{' '}
                {getHouseOwnerBadge(inspectedHouse)}
              </Text>
              <View style={styles.inspectCardsWrap}>
                {inspectedHouse.cards.map((c) => {
                  const pts = getCardPointValue(c);
                  return (
                    <PlayingCard
                      key={c.id}
                      card={c}
                      width={60}
                      height={85}
                      faceStyle={faceStyle}
                      language={lang}
                      pointHint={pts > 0 ? pts : undefined}
                    />
                  );
                })}
              </View>
              <Pressable
                onPress={() => setInspectedHouseId(null)}
                style={styles.inspectCloseBtn}
              >
                <Text style={styles.inspectCloseText}>{t.close}</Text>
              </Pressable>
            </Pressable>
          )}
        </Pressable>
      </Modal>

      {/* DEAL / BAAZI SUMMARY MODAL */}
      <DealSummaryModal
        visible={state.phase === 'dealSummary' || state.phase === 'baaziOver'}
        result={state.lastDealResult}
        settings={state.settings}
        teamABaazisWon={state.teamABaazisWon}
        teamBBaazisWon={state.teamBBaazisWon}
        onNextDeal={onNextDeal}
        onBackToMenu={onBackToMenu}
      />

      <SettingsModal
        visible={settingsOpen}
        settings={state.settings}
        inGame
        activeBotSeats={activeBotSeats}
        gameFormat={state.gameFormat}
        onUpdate={onUpdateGlobalSettings}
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
    gap: 6,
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
    height: 24,
    borderRadius: 8,
    backgroundColor: PALETTE.surfaceDark,
    borderWidth: 1,
    borderColor: PALETTE.surfaceBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtnCompact: {
    width: 30,
    height: 20,
    borderRadius: 7,
  },
  iconBtnText: {
    color: PALETTE.goldSoft,
    fontSize: 13.5,
    fontWeight: '800',
    lineHeight: 16,
  },
  teamsCluster: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    minWidth: 0,
  },
  teamBox: {
    flex: 1,
    minWidth: 0,
    overflow: 'hidden',
    backgroundColor: PALETTE.surfaceDark,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: PALETTE.surfaceBorder,
    borderLeftWidth: 3,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  teamBoxA: {
    borderLeftColor: '#36B872',
  },
  teamBoxB: {
    borderLeftColor: '#D9434F',
  },
  teamBoxLeading: {
    borderColor: 'rgba(229, 185, 78, 0.55)',
  },
  teamBoxHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  teamDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    flexShrink: 0,
  },
  teamBoxName: {
    flex: 1,
    minWidth: 0,
    color: PALETTE.textSecondary,
    fontSize: 11,
    fontWeight: '700',
  },
  winsPill: {
    flexShrink: 0,
    backgroundColor: 'rgba(229, 185, 78, 0.16)',
    borderRadius: 7,
    paddingHorizontal: 4,
    paddingVertical: 1,
  },
  winsText: {
    color: PALETTE.goldSoft,
    fontSize: 10,
    fontWeight: '800',
  },
  teamBoxMetrics: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    marginTop: 2,
  },
  scoreBig: {
    color: PALETTE.textPrimary,
    fontSize: 17,
    fontWeight: '900',
    flexShrink: 1,
  },
  scoreSub: {
    color: PALETTE.textMuted,
    fontSize: 11,
    fontWeight: '700',
  },
  leadChipPos: {
    color: '#69E09C',
    fontSize: 10,
    fontWeight: '800',
    flexShrink: 0,
  },
  leadChipNeg: {
    color: '#FF8A8A',
    fontSize: 10,
    fontWeight: '800',
    flexShrink: 0,
  },
  seepPill: {
    flexShrink: 0,
    backgroundColor: 'rgba(229, 185, 78, 0.22)',
    borderRadius: 6,
    paddingHorizontal: 5,
    paddingVertical: 1.5,
  },
  seepPillText: {
    color: PALETTE.goldSoft,
    fontSize: 10.5,
    fontWeight: '900',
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
  topSeatSlot: {
    alignItems: 'center',
    minHeight: 54,
    zIndex: 6,
  },
  westSeatAnchor: {
    position: 'absolute',
    left: 8,
    top: '20%',
    zIndex: 8,
  },
  eastSeatAnchor: {
    position: 'absolute',
    right: 8,
    top: '20%',
    zIndex: 8,
  },
  opponentWrap: {
    alignItems: 'center',
    gap: 4,
  },
  opponentLeftWrap: {
    alignItems: 'flex-start',
  },
  opponentRightWrap: {
    alignItems: 'flex-end',
  },
  seatBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: PALETTE.surfaceDark,
    borderWidth: 1,
    borderColor: PALETTE.surfaceBorder,
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 3.5,
  },
  seatBadgePartner: {
    borderColor: 'rgba(105, 224, 156, 0.35)',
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
  dealerDot: {
    backgroundColor: PALETTE.gold,
    borderRadius: 6,
    paddingHorizontal: 4,
    paddingVertical: 0.5,
  },
  dealerDotText: {
    color: '#191204',
    fontSize: 9,
    fontWeight: '900',
  },
  miniFan: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  miniFanVertical: {
    flexDirection: 'column',
  },
  seepToast: {
    position: 'absolute',
    top: 76,
    alignSelf: 'center',
    zIndex: 20,
    backgroundColor: PALETTE.gold,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 7,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 8,
  },
  seepToastText: {
    color: '#191204',
    fontSize: 14,
    fontWeight: '900',
  },
  floorArena: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
    alignSelf: 'stretch',
    zIndex: 9,
    overflow: 'visible',
  },
  floorArenaWithSides: {
    paddingHorizontal: 38,
  },
  hiddenFloorWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hiddenCardsRow: {
    flexDirection: 'row',
    gap: 10,
    flexWrap: 'wrap',
    justifyContent: 'center',
  },
  floorScrollContent: {
    flex: 1,
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 16,
    paddingVertical: 8,
    overflow: 'visible',
  },
  housesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 20,
    overflow: 'visible',
  },
  houseGroup: {
    position: 'relative',
    paddingTop: 6,
    paddingRight: 6,
    overflow: 'visible',
  },
  houseCardStack: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'visible',
  },
  houseOwnerPin: {
    position: 'absolute',
    top: 0,
    right: 0,
    zIndex: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 1,
    backgroundColor: 'rgba(5, 22, 16, 0.88)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
    borderRadius: 11,
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.45,
    shadowRadius: 3,
    elevation: 5,
  },
  houseOwnerPinCemented: {
    borderColor: PALETTE.gold,
    borderWidth: 1.5,
  },
  houseOwnerStar: {
    fontSize: 12,
    lineHeight: 14,
  },
  looseCardsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
    overflow: 'visible',
  },
  looseCardSlot: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'visible',
  },
  capturedCardOverlay: {
    position: 'absolute',
    top: 10,
    left: 10,
    zIndex: 35,
    elevation: 10,
  },
  bottomControls: {
    flexGrow: 0,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    zIndex: 10,
    paddingTop: 4,
  },
  playArea: {
    flex: 1,
    position: 'relative',
  },
  tapAnywhereOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 80,
  },
  statusPill: {
    alignItems: 'center',
    backgroundColor: PALETTE.surfaceDark,
    borderWidth: 1,
    borderColor: PALETTE.surfaceBorder,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 6,
    maxWidth: '94%',
  },
  statusPillTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statusTapSubText: {
    color: 'rgba(246, 223, 152, 0.72)',
    fontSize: 10.5,
    fontWeight: '700',
    marginTop: 1,
  },
  statusPillAccent: {
    borderColor: PALETTE.gold,
    backgroundColor: 'rgba(12, 40, 30, 0.92)',
  },
  statusText: {
    color: PALETTE.textSecondary,
    fontSize: 12.5,
    fontWeight: '700',
    flexShrink: 1,
  },
  statusTextAccent: {
    color: PALETTE.goldSoft,
    fontWeight: '800',
  },
  bidPanel: {
    backgroundColor: 'rgba(7, 30, 22, 0.94)',
    borderWidth: 1.5,
    borderColor: PALETTE.gold,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
    alignItems: 'center',
    gap: 8,
    maxWidth: '96%',
  },
  bidPanelTitle: {
    color: PALETTE.goldSoft,
    fontSize: 14,
    fontWeight: '900',
  },
  bidButtonsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
  },
  bidBtn: {
    backgroundColor: PALETTE.gold,
    borderRadius: 11,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  bidBtnText: {
    color: '#191204',
    fontSize: 13.5,
    fontWeight: '900',
  },
  moveTray: {
    flexGrow: 0,
    flexShrink: 0,
    backgroundColor: 'rgba(5, 22, 16, 0.9)',
    borderRadius: 15,
    borderWidth: 1.5,
    borderColor: 'rgba(229, 185, 78, 0.55)',
    paddingVertical: 6,
    paddingHorizontal: 6,
    maxWidth: '98%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 6,
    elevation: 6,
  },
  moveTrayScroll: {
    flexGrow: 0,
    flexShrink: 0,
  },
  moveTrayContent: {
    gap: 7,
    alignItems: 'center',
    paddingHorizontal: 2,
  },
  movePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
  },
  movePillSeep: {
    backgroundColor: '#FFD95A',
    borderColor: '#FFF2B2',
  },
  movePillCapture: {
    backgroundColor: PALETTE.gold,
    borderColor: PALETTE.goldSoft,
  },
  movePillHouse: {
    backgroundColor: '#145E43',
    borderColor: '#4FD194',
  },
  movePillBreak: {
    backgroundColor: '#694414',
    borderColor: PALETTE.gold,
  },
  movePillThrow: {
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderColor: 'rgba(255,255,255,0.22)',
  },
  movePillText: {
    color: PALETTE.textPrimary,
    fontSize: 12.5,
    fontWeight: '800',
  },
  movePillTextDark: {
    color: '#191204',
    fontWeight: '900',
  },
  moveSeepBadge: {
    backgroundColor: '#191204',
    color: '#FFD95A',
    fontSize: 10.5,
    fontWeight: '900',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 7,
    overflow: 'hidden',
  },
  movePtsBadge: {
    backgroundColor: 'rgba(0,0,0,0.28)',
    color: PALETTE.goldSoft,
    fontSize: 10.5,
    fontWeight: '900',
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: 6,
    overflow: 'hidden',
  },
  movePtsBadgeDark: {
    backgroundColor: 'rgba(25, 18, 4, 0.18)',
    color: '#191204',
  },
  cancelPill: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 11,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  cancelPillText: {
    color: PALETTE.textMuted,
    fontSize: 12,
    fontWeight: '700',
  },
  handArea: {
    paddingTop: 10,
    paddingBottom: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  handAreaCompact: {
    paddingTop: 6,
    paddingBottom: 4,
  },
  handRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 10,
    paddingTop: 10,
  },
  handCardWrap: {
    position: 'relative',
  },
  inspectBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 12, 8, 0.78)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  inspectCard: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: PALETTE.surfacePanel,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: PALETTE.gold,
    padding: 16,
    alignItems: 'center',
    gap: 10,
  },
  inspectTitle: {
    color: PALETTE.goldSoft,
    fontSize: 16.5,
    fontWeight: '900',
    textAlign: 'center',
  },
  inspectSub: {
    color: PALETTE.textSecondary,
    fontSize: 12.5,
    fontWeight: '700',
  },
  inspectCardsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
    marginVertical: 4,
  },
  inspectCloseBtn: {
    width: '100%',
    backgroundColor: PALETTE.gold,
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
  },
  inspectCloseText: {
    color: '#191204',
    fontSize: 14,
    fontWeight: '900',
  },
});
