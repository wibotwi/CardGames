import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  LayoutChangeEvent,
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
  formatPartnerName,
  RANK_SHORT,
  SUIT_GLYPH,
} from '@card-games/core';
import {
  AnimatedTableCard,
  CARD_FLIGHT_MS,
  CardBack,
  PALETTE,
  PlayingCard,
  triggerLightHaptic,
  triggerSelectionHaptic,
  triggerSuccessHaptic,
  useTableLayout,
} from '@card-games/ui';
import { DealSummaryModal } from '../components/DealSummaryModal';
import { RulesModal } from '../components/RulesModal';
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
  const [rulesOpen, setRulesOpen] = useState(false);
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [inspectedHouseId, setInspectedHouseId] = useState<string | null>(null);
  const [feltSize, setFeltSize] = useState({ width: 380, height: 480 });
  const [seepBanner, setSeepBanner] = useState<string | null>(null);
  const [ackSeq, setAckSeq] = useState<number>(state.actionSeq);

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
  const flightDurationMs = CARD_FLIGHT_MS[animationSpeed];

  // Reset ackSeq when a fresh deal starts (actionSeq resets to 0)
  useEffect(() => {
    if (state.actionSeq < ackSeq) {
      setAckSeq(state.actionSeq);
    }
  }, [state.actionSeq, ackSeq]);

  // Pause after every bot move when tapToAdvanceAi is enabled so the user can clearly see what happened
  const awaitingTap =
    tapMode &&
    state.phase !== 'dealSummary' &&
    state.phase !== 'baaziOver' &&
    state.lastAction !== null &&
    state.lastAction.seat !== 0 &&
    state.lastAction.seq > ackSeq;

  const handleTapContinue = useCallback(() => {
    if (!awaitingTap || !state.lastAction) return;
    triggerSelectionHaptic();
    setSeepBanner(null);
    setAckSeq(state.lastAction.seq);
  }, [awaitingTap, state.lastAction]);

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

  // Show celebratory banner only for the current Seep action — never linger into next turn or deal!
  const lastSeepSeqRef = useRef<number>(-1);
  useEffect(() => {
    if (state.actionSeq === 0) {
      lastSeepSeqRef.current = -1;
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

    // While paused waiting for user's tap after a bot Seep, keep the banner until tapped;
    // otherwise auto-dismiss cleanly after 2.2s.
    if (awaitingTap) return;
    const timer = setTimeout(() => setSeepBanner(null), 2200);
    return () => clearTimeout(timer);
  }, [state.actionSeq, state.lastAction, state.phase, awaitingTap, t]);

  // AI turn automation (bidding & playing) — respects awaitingTap in step-by-step tap mode
  useEffect(() => {
    if (state.phase === 'dealSummary' || state.phase === 'baaziOver') return;
    if (awaitingTap) return;

    const isAiBid = state.phase === 'bidding' && state.bidderSeat !== 0;
    const isAiPlay =
      (state.phase === 'bidPlay' || state.phase === 'playing') &&
      state.activeSeat !== 0;

    if (!isAiBid && !isAiPlay) return;

    // In tap mode: brief beat after human's own card (380ms) or instant (60ms) right after user taps!
    const delay = tapMode
      ? state.lastAction?.seat === 0 || state.actionSeq === 0
        ? 360
        : 60
      : AI_MOVE_DELAY_MS[state.settings.aiSpeed];

    const timer = setTimeout(() => {
      onUpdateState((prev) => {
        if (prev.phase === 'bidding' && prev.bidderSeat !== 0) {
          const bid = chooseAiBid(prev, prev.bidderSeat);
          return placeBid(prev, prev.bidderSeat, bid);
        }
        if (
          (prev.phase === 'bidPlay' || prev.phase === 'playing') &&
          prev.activeSeat !== 0
        ) {
          const move = chooseAiMove(prev, prev.activeSeat);
          if (!move) return prev;
          return applyMove(prev, prev.activeSeat, move);
        }
        return prev;
      });
    }, delay);

    return () => clearTimeout(timer);
  }, [
    state.phase,
    state.bidderSeat,
    state.activeSeat,
    state.cardsPlayedInDeal,
    state.actionSeq,
    state.lastAction?.seat,
    state.settings.aiSpeed,
    tapMode,
    awaitingTap,
    onUpdateState,
  ]);

  const isHumanBidding =
    !awaitingTap && state.phase === 'bidding' && state.bidderSeat === 0;
  const isHumanPlaying =
    !awaitingTap &&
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
      onUpdateState((prev) => applyMove(prev, 0, move));
    },
    [isHumanPlaying, onUpdateState]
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

  const statusPillInfo = useMemo(() => {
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

  // Generous Durak/Kozel hand card sizing & graceful fan
  const humanHand = state.hands[0];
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

  const floorCardW = Math.round(
    isCompactLandscape
      ? Math.min(50, layout.trickCardWidth * 0.88)
      : Math.min(68, layout.trickCardWidth * 0.94)
  );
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
    const isActive = awaitingTap
      ? state.lastAction?.seat === seat
      : (state.phase === 'bidding' && state.bidderSeat === seat) ||
        ((state.phase === 'bidPlay' || state.phase === 'playing') &&
          state.activeSeat === seat);
    const isDealer = state.dealerSeat === seat;
    const count = state.hands[seat].length;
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
        {/* TOP SCOREBOARD BAR — Equal Kozel-style Team Scorecards */}
        <View
          style={[styles.topBar, isCompactLandscape && styles.topBarCompact]}
        >
          <Pressable onPress={onBackToMenu} style={styles.iconBtn} hitSlop={8}>
            <Text style={styles.iconBtnText}>☰</Text>
          </Pressable>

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
                <View style={styles.winsPill}>
                  <Text style={styles.winsText}>🏆{state.teamABaazisWon}</Text>
                </View>
              </View>
              <View style={styles.teamBoxMetrics}>
                <Text style={styles.scoreBig}>
                  {teamACardPts}
                  <Text style={styles.scoreSub}>/100</Text>
                </Text>
                {state.baaziDiff > 0 && (
                  <Text style={styles.leadChipPos}>
                    +{state.baaziDiff}/{state.settings.baaziTarget}
                  </Text>
                )}
                {state.seepPointsByTeam.A > 0 && (
                  <View style={styles.seepPill}>
                    <Text style={styles.seepPillText}>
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
                <View style={styles.winsPill}>
                  <Text style={styles.winsText}>🏆{state.teamBBaazisWon}</Text>
                </View>
              </View>
              <View style={styles.teamBoxMetrics}>
                <Text style={styles.scoreBig}>
                  {teamBCardPts}
                  <Text style={styles.scoreSub}>/100</Text>
                </Text>
                {state.baaziDiff < 0 && (
                  <Text style={styles.leadChipNeg}>
                    +{Math.abs(state.baaziDiff)}/{state.settings.baaziTarget}
                  </Text>
                )}
                {state.seepPointsByTeam.B > 0 && (
                  <View style={styles.seepPill}>
                    <Text style={styles.seepPillText}>
                      +{state.seepPointsByTeam.B}✨
                    </Text>
                  </View>
                )}
              </View>
            </View>
          </View>

          <View style={styles.rightBtns}>
            <Pressable
              onPress={() => setRulesOpen(true)}
              style={styles.iconBtn}
              hitSlop={8}
            >
              <Text style={styles.iconBtnText}>?</Text>
            </Pressable>
            <Pressable
              onPress={() => setSettingsOpen(true)}
              style={styles.iconBtn}
              hitSlop={8}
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
                <ScrollView
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={styles.floorScrollContent}
                >
                  {/* HOUSES: Pure grouped card stacks directly on the felt with only a tiny corner star */}
                  {state.floorHouses.length > 0 && (
                    <View style={styles.housesRow}>
                      {state.floorHouses.map((house) => {
                        const isTarget = highlightedHouseIds.has(house.id);
                        const isLatestHouse =
                          awaitingTap &&
                          state.lastAction?.targetHouseId === house.id;
                        const starColors = getHouseOwnerStarColors(house);
                        const visibleCards = house.cards.slice(-4);
                        return (
                          <Pressable
                            key={house.id}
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
                                // Physical real-life cue: cemented (Pukka) house has a slight crossed top angle
                                const cardRotate = house.cemented
                                  ? idx % 2 === 0
                                    ? -4
                                    : 5
                                  : (idx - (visibleCards.length - 1) / 2) * 2;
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
                                      transform: [
                                        { rotate: `${cardRotate}deg` },
                                      ],
                                    }}
                                  >
                                    <PlayingCard
                                      card={c}
                                      width={houseCardW}
                                      height={houseCardH}
                                      faceStyle={faceStyle}
                                      language={lang}
                                      highlighted={
                                        (isTarget || isLatestHouse) && isTop
                                      }
                                    />
                                  </View>
                                );
                              })}
                            </View>

                            {/* Minimal corner icon(s) indicating Mine / Partner's / Opponent's house */}
                            <View
                              style={[
                                styles.houseOwnerPin,
                                house.cemented && styles.houseOwnerPinCemented,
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
                        const skipAnim =
                          entry.playedBy === null ||
                          initialFloorIdsRef.current.has(c.id);
                        return (
                          <View key={c.id} style={styles.looseCardSlot}>
                            <AnimatedTableCard
                              fromSeat={entry.playedBy ?? 2}
                              playerCount={state.seats.length}
                              feltWidth={feltSize.width}
                              feltHeight={feltSize.height}
                              durationMs={flightDurationMs}
                              landedRotateDeg={((idx % 3) - 1) * 2.2}
                              skipAnimation={skipAnim}
                              isLatest={state.lastAction?.card?.id === c.id}
                            >
                              <PlayingCard
                                card={c}
                                width={floorCardW}
                                height={floorCardH}
                                faceStyle={faceStyle}
                                language={lang}
                                highlighted={isTarget}
                              />
                            </AnimatedTableCard>
                          </View>
                        );
                      })}
                    </View>
                  )}
                </ScrollView>
              )}
            </View>

            {/* BOTTOM CONTROLS INSIDE FELT (matches Durak & Kozel!) */}
            <View style={styles.bottomControls}>
              {/* When a bot just captured cards, briefly show the played card + picked floor cards so nothing disappears invisibly */}
              {awaitingTap &&
                state.lastAction &&
                (state.lastAction.type === 'capture' ||
                  state.lastAction.type === 'seep') &&
                state.lastAction.card && (
                  <View style={styles.capturePreviewStrip} pointerEvents="none">
                    <PlayingCard
                      card={state.lastAction.card}
                      width={38}
                      height={54}
                      faceStyle={faceStyle}
                      language={lang}
                      highlighted
                    />
                    <Text style={styles.captureArrow}>→</Text>
                    <View style={styles.capturePickedRow}>
                      {(state.lastAction.involvedCards ?? []).map((c, idx) => (
                        <View
                          key={c.id}
                          style={{
                            marginLeft:
                              idx === 0
                                ? 0
                                : (state.lastAction?.involvedCards?.length ??
                                      0) > 4
                                  ? -16
                                  : -8,
                            zIndex: idx + 1,
                          }}
                        >
                          <PlayingCard
                            card={c}
                            width={38}
                            height={54}
                            faceStyle={faceStyle}
                            language={lang}
                          />
                        </View>
                      ))}
                    </View>
                  </View>
                )}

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
                    {state.dealerSeat === 0 && !awaitingTap && (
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

      <RulesModal
        visible={rulesOpen}
        settings={state.settings}
        onClose={() => setRulesOpen(false)}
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
    fontSize: 16,
    fontWeight: '800',
  },
  rightBtns: {
    flexDirection: 'row',
    gap: 6,
  },
  teamsCluster: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
  },
  teamBox: {
    flex: 1,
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
    gap: 5,
  },
  teamDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  teamBoxName: {
    flex: 1,
    color: PALETTE.textSecondary,
    fontSize: 11,
    fontWeight: '700',
  },
  winsPill: {
    backgroundColor: 'rgba(229, 185, 78, 0.16)',
    borderRadius: 7,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  winsText: {
    color: PALETTE.goldSoft,
    fontSize: 10.5,
    fontWeight: '800',
  },
  teamBoxMetrics: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 5,
    marginTop: 2,
  },
  scoreBig: {
    color: PALETTE.textPrimary,
    fontSize: 17,
    fontWeight: '900',
  },
  scoreSub: {
    color: PALETTE.textMuted,
    fontSize: 11,
    fontWeight: '700',
  },
  leadChipPos: {
    color: '#69E09C',
    fontSize: 10.5,
    fontWeight: '800',
  },
  leadChipNeg: {
    color: '#FF8A8A',
    fontSize: 10.5,
    fontWeight: '800',
  },
  seepPill: {
    backgroundColor: 'rgba(229, 185, 78, 0.22)',
    borderRadius: 6,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  seepPillText: {
    color: PALETTE.goldSoft,
    fontSize: 10,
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
    zIndex: 4,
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
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 18,
    paddingVertical: 10,
  },
  housesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 20,
  },
  houseGroup: {
    position: 'relative',
    paddingTop: 6,
    paddingRight: 6,
  },
  houseCardStack: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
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
  },
  looseCardSlot: {
    alignItems: 'center',
    justifyContent: 'center',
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
  capturePreviewStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: 'rgba(5, 22, 16, 0.88)',
    borderWidth: 1,
    borderColor: 'rgba(229, 185, 78, 0.5)',
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 6,
    maxWidth: '94%',
  },
  captureArrow: {
    color: PALETTE.goldSoft,
    fontSize: 15,
    fontWeight: '900',
  },
  capturePickedRow: {
    flexDirection: 'row',
    alignItems: 'center',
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
