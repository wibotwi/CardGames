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
  getLockedHouseValueForCard,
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
import {
  formatHouseRankShort,
  SEEP_TRANSLATIONS,
} from '../i18n/translations';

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
  const [feltSize, setFeltSize] = useState({ width: 380, height: 380 });
  const [seepBanner, setSeepBanner] = useState<string | null>(null);

  const layout = useTableLayout();
  const lang = state.settings.language;
  const t = SEEP_TRANSLATIONS[lang];
  const faceStyle = state.settings.cardFaceStyle;
  const backStyle = state.settings.cardBackStyle;
  const showHints = state.settings.showFloorHints;
  const isTeams = state.gameFormat === 'teams2v2';
  const isCompactLandscape = layout.isLandscape && !layout.isTablet;

  const animationSpeed = state.settings.animationSpeed ?? 'normal';
  const flightDurationMs = CARD_FLIGHT_MS[animationSpeed];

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
  }, [state.activeSeat, state.phase, state.cardsPlayedInDeal]);

  // Show celebratory banner briefly whenever someone scores a Seep
  const lastSeepSeqRef = useRef<number>(-1);
  useEffect(() => {
    const ev = state.lastAction;
    if (ev && ev.type === 'seep' && ev.seq !== lastSeepSeqRef.current) {
      lastSeepSeqRef.current = ev.seq;
      const actor = t.seatNames[ev.seat];
      setSeepBanner(t.actionSeep(actor, ev.seepPoints ?? 50));
      triggerSuccessHaptic();
      const timer = setTimeout(() => setSeepBanner(null), 2200);
      return () => clearTimeout(timer);
    }
  }, [state.lastAction, t]);

  // AI turn automation (bidding & playing)
  useEffect(() => {
    if (state.phase === 'dealSummary' || state.phase === 'baaziOver') return;

    const isAiBid = state.phase === 'bidding' && state.bidderSeat !== 0;
    const isAiPlay =
      (state.phase === 'bidPlay' || state.phase === 'playing') &&
      state.activeSeat !== 0;

    if (!isAiBid && !isAiPlay) return;

    const delay = AI_MOVE_DELAY_MS[state.settings.aiSpeed];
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
    state.settings.aiSpeed,
    onUpdateState,
  ]);

  const isHumanBidding = state.phase === 'bidding' && state.bidderSeat === 0;
  const isHumanPlaying =
    (state.phase === 'bidPlay' || state.phase === 'playing') &&
    state.activeSeat === 0;

  const legalBids = useMemo(
    () => (isHumanBidding ? getLegalBids(state.hands[0]) : []),
    [isHumanBidding, state.hands]
  );

  // Legal moves per card in human's hand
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
    // Order moves intuitively: Seep -> Capture -> Cement -> Break -> Build -> Throw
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

  // Highlight floor targets that participate in any move of the selected card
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
        // Second tap on same card: execute immediately if unambiguous (1 legal move), else deselect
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

  // Live points captured so far in the deal
  const teamACardPts = useMemo(
    () => sumCardPoints(state.capturedByTeam.A),
    [state.capturedByTeam.A]
  );
  const teamBCardPts = useMemo(
    () => sumCardPoints(state.capturedByTeam.B),
    [state.capturedByTeam.B]
  );

  // Map loose card IDs to Card objects for formatting move buttons
  const looseCardMap = useMemo(
    () => new Map(state.floorLoose.map((l) => [l.card.id, l.card])),
    [state.floorLoose]
  );
  const houseMap = useMemo(
    () => new Map(state.floorHouses.map((h) => [h.id, h])),
    [state.floorHouses]
  );

  const describeMove = useCallback(
    (move: SeepMove): { label: string; pts: number; seepPts: number; tone: 'seep' | 'capture' | 'house' | 'break' | 'throw' } => {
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
          const cardsText = [move.card, ...used].map(formatCardShort).join('+');
          return {
            label: t.moveBuildHouse(move.houseValue, move.willCement, cardsText),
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

  // Live narration line
  const narrationText = useMemo(() => {
    const ev = state.lastAction;
    if (!ev) {
      if (state.phase === 'bidding') {
        return state.bidderSeat === 0
          ? t.bidPromptTitle
          : t.waitingForBid(t.seatNames[state.bidderSeat]);
      }
      return t.yourTurnPrompt;
    }
    const actor = t.seatNames[ev.seat];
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
        return t.actionBuildHouse(actor, ev.houseValue ?? 9);
      case 'cementHouse':
        return t.actionCementHouse(actor, ev.houseValue ?? 9);
      case 'breakHouse':
        return t.actionBreakHouse(actor, ev.houseValue ?? 10);
      case 'throw':
        return t.actionThrow(actor, ev.card ? formatCardShort(ev.card) : '');
    }
  }, [state.lastAction, state.phase, state.bidderSeat, t, formatCardShort]);

  const getSeatCallout = (seat: Seat): string | null => {
    const ev = state.lastAction;
    if (!ev || ev.seat !== seat) return null;
    switch (ev.type) {
      case 'bid':
        return t.seatCalloutBid(ev.bidValue ?? 9);
      case 'seep':
        return t.seatCalloutSeep(ev.seepPoints ?? 50);
      case 'capture':
        return t.seatCalloutCapture(ev.capturedCount ?? 0);
      case 'buildHouse':
      case 'cementHouse':
      case 'breakHouse':
        return t.seatCalloutHouse(ev.houseValue ?? 9);
      case 'throw':
        return t.seatCalloutThrow;
    }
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

  const onFeltLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width > 0 && height > 0) {
      setFeltSize({ width, height });
    }
  };

  // Compute responsive hand card sizing so up to 12 cards fit neatly on screen!
  const humanHand = state.hands[0];
  const handCardWidth = useMemo(() => {
    if (layout.isTablet) return 86;
    if (isCompactLandscape) return 52;
    return layout.isCompactPhone ? 58 : 66;
  }, [layout.isTablet, layout.isCompactPhone, isCompactLandscape]);
  const handCardHeight = Math.round(handCardWidth * 1.42);

  const handOverlap = useMemo(() => {
    const count = Math.max(1, humanHand.length);
    if (count <= 1) return 0;
    const avail = Math.min(layout.tableMaxWidth, layout.width) - 24;
    const step = Math.floor((avail - handCardWidth) / (count - 1));
    const clampedStep = Math.max(
      Math.round(handCardWidth * 0.38),
      Math.min(Math.round(handCardWidth * 0.96), step)
    );
    return clampedStep - handCardWidth;
  }, [humanHand.length, layout.tableMaxWidth, layout.width, handCardWidth]);

  const floorCardWidth = useMemo(() => {
    if (layout.isTablet) return 68;
    if (isCompactLandscape) return 44;
    return layout.isCompactPhone ? 48 : 56;
  }, [layout.isTablet, layout.isCompactPhone, isCompactLandscape]);
  const floorCardHeight = Math.round(floorCardWidth * 1.42);

  const activeBotSeats: BotSeat[] = state.seats.filter(
    (s): s is BotSeat => s !== 0
  );
  const inspectedHouse = inspectedHouseId
    ? state.floorHouses.find((h) => h.id === inspectedHouseId) ?? null
    : null;

  const renderSeatBadge = (seat: Seat, compact = false) => {
    const isActive =
      (state.phase === 'bidding' && state.bidderSeat === seat) ||
      ((state.phase === 'bidPlay' || state.phase === 'playing') &&
        state.activeSeat === seat);
    const isPartner = isTeams && seat === 2;
    const isDealer = state.dealerSeat === seat;
    const isBidder = state.bidderSeat === seat && state.bidValue !== null;
    const cardCount = state.hands[seat].length;
    const callout = getSeatCallout(seat);

    return (
      <View
        style={[
          styles.seatBadge,
          compact && styles.seatBadgeCompact,
          isActive && styles.seatBadgeActive,
        ]}
      >
        <View style={styles.seatTopRow}>
          <Text
            style={[styles.seatName, isPartner && styles.seatPartnerName]}
            numberOfLines={1}
          >
            {t.seatNames[seat]}
          </Text>
          {isDealer && (
            <View style={styles.dealerChip}>
              <Text style={styles.dealerChipText}>D</Text>
            </View>
          )}
          <View style={styles.cardCountChip}>
            <Text style={styles.cardCountText}>🃏{cardCount}</Text>
          </View>
        </View>

        <View style={styles.seatMetaRow}>
          {isPartner && (
            <Text style={styles.seatSubPartner}>{t.partnerLabel}</Text>
          )}
          {isBidder && state.bidValue && (
            <View style={styles.bidChip}>
              <Text style={styles.bidChipText}>
                {t.bidAnnouncedBadge(state.bidValue)}
              </Text>
            </View>
          )}
          {callout && (
            <View
              style={[
                styles.calloutChip,
                state.lastAction?.type === 'seep' && styles.calloutSeep,
              ]}
            >
              <Text style={styles.calloutText}>{callout}</Text>
            </View>
          )}
        </View>
      </View>
    );
  };

  // Ensure human never gets stuck if UI somehow missed a turn
  const totalHumanLegalMoves = useMemo(
    () => (isHumanPlaying ? getAllLegalMoves(state, 0).length : 0),
    [isHumanPlaying, state]
  );

  return (
    <SafeAreaView
      style={styles.safeArea}
      edges={['top', 'bottom', 'left', 'right']}
    >
      {/* TOP SCOREBOARD BAR */}
      <View style={[styles.topBar, { maxWidth: layout.tableMaxWidth }]}>
        <Pressable
          onPress={onBackToMenu}
          style={styles.iconBtn}
          hitSlop={6}
        >
          <Text style={styles.iconBtnText}>☰</Text>
        </Pressable>

        <View style={styles.scoreCluster}>
          <View style={[styles.teamPill, styles.teamAPill]}>
            <Text style={styles.teamPillLabel} numberOfLines={1}>
              {isTeams ? t.teamALabel : t.youLabel}
            </Text>
            <View style={styles.teamPillVals}>
              <Text style={styles.teamPtsText}>{teamACardPts}</Text>
              {state.seepPointsByTeam.A > 0 && (
                <Text style={styles.teamSeepText}>
                  +{state.seepPointsByTeam.A}✨
                </Text>
              )}
              <Text style={styles.trophyText}>🏆{state.teamABaazisWon}</Text>
            </View>
          </View>

          <View style={styles.centerMeta}>
            <Text style={styles.dealPillText}>
              {t.dealBadge(state.dealNumber)}
              {state.gameFormat === 'duel1v1'
                ? ` · ${t.halfBadge(state.dealHalf)}`
                : ''}
            </Text>
            <Text
              style={[
                styles.leadPillText,
                state.baaziDiff > 0
                  ? styles.leadPos
                  : state.baaziDiff < 0
                    ? styles.leadNeg
                    : undefined,
              ]}
              numberOfLines={1}
            >
              {state.baaziDiff > 0
                ? t.baaziLeadYou(state.baaziDiff, state.settings.baaziTarget)
                : state.baaziDiff < 0
                  ? t.baaziLeadOpp(
                      Math.abs(state.baaziDiff),
                      state.settings.baaziTarget
                    )
                  : t.baaziTied(state.settings.baaziTarget)}
            </Text>
          </View>

          <View style={[styles.teamPill, styles.teamBPill]}>
            <Text style={styles.teamPillLabel} numberOfLines={1}>
              {isTeams ? t.teamBLabel : t.oppShortLabel}
            </Text>
            <View style={styles.teamPillVals}>
              <Text style={styles.teamPtsText}>{teamBCardPts}</Text>
              {state.seepPointsByTeam.B > 0 && (
                <Text style={styles.teamSeepText}>
                  +{state.seepPointsByTeam.B}✨
                </Text>
              )}
              <Text style={styles.trophyText}>🏆{state.teamBBaazisWon}</Text>
            </View>
          </View>
        </View>

        <View style={styles.rightBtns}>
          <Pressable
            onPress={() => setRulesOpen(true)}
            style={styles.iconBtn}
            hitSlop={6}
          >
            <Text style={styles.iconBtnText}>?</Text>
          </Pressable>
          <Pressable
            onPress={() => setSettingsOpen(true)}
            style={styles.iconBtn}
            hitSlop={6}
          >
            <Text style={styles.iconBtnText}>⚙</Text>
          </Pressable>
        </View>
      </View>

      {/* MAIN TABLE BODY */}
      <View style={[styles.tableBody, { maxWidth: layout.tableMaxWidth }]}>
        {/* Top Seat (Seat 2: Partner in 2v2 / Opponent in 1v1) */}
        <View style={styles.northRow}>{renderSeatBadge(2)}</View>

        {/* Middle Row: West Seat (2v2) + Felt Floor + East Seat (2v2) */}
        <View style={styles.middleRow}>
          {isTeams && (
            <View style={styles.sideCol}>{renderSeatBadge(1, true)}</View>
          )}

          <View style={styles.feltArena} onLayout={onFeltLayout}>
            {/* Live Narration Pill */}
            <View style={styles.narrationBar}>
              <Text style={styles.narrationText} numberOfLines={1}>
                {narrationText}
              </Text>
            </View>

            {/* Celebratory Seep Banner */}
            {seepBanner && (
              <View style={styles.seepToast}>
                <Text style={styles.seepToastText}>{seepBanner}</Text>
              </View>
            )}

            {/* Floor Cards & Houses */}
            {!state.floorRevealed ? (
              <View style={styles.hiddenFloorWrap}>
                <View style={styles.hiddenCardsRow}>
                  {[0, 1, 2, 3].map((i) => (
                    <CardBack
                      key={i}
                      width={floorCardWidth}
                      height={floorCardHeight}
                      backStyle={backStyle}
                    />
                  ))}
                </View>
                <Text style={styles.emptyFloorText}>{t.floorHiddenHint}</Text>
              </View>
            ) : state.floorHouses.length === 0 &&
              state.floorLoose.length === 0 ? (
              <View style={styles.hiddenFloorWrap}>
                <Text style={styles.emptyFloorText}>{t.floorEmptyHint}</Text>
              </View>
            ) : (
              <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.floorScrollContent}
              >
                {/* HOUSES (GHAR) */}
                {state.floorHouses.length > 0 && (
                  <View style={styles.floorSection}>
                    <Text style={styles.sectionTinyLabel}>
                      {t.housesSectionLabel}
                    </Text>
                    <View style={styles.housesRow}>
                      {state.floorHouses.map((house) => {
                        const isTarget = highlightedHouseIds.has(house.id);
                        const housePts = sumCardPoints(house.cards);
                        const previewCards = house.cards.slice(-3);
                        return (
                          <Pressable
                            key={house.id}
                            onPress={() => {
                              triggerSelectionHaptic();
                              setInspectedHouseId(house.id);
                            }}
                            style={[
                              styles.houseTile,
                              house.cemented && styles.houseTileCemented,
                              isTarget && styles.houseTileHighlighted,
                            ]}
                          >
                            <View style={styles.houseHeaderRow}>
                              <Text style={styles.houseValueBadge}>
                                {formatHouseRankShort(house.value, lang)}
                              </Text>
                              <Text
                                style={[
                                  styles.houseStatusBadge,
                                  house.cemented
                                    ? styles.houseStatusPukka
                                    : styles.houseStatusKacha,
                                ]}
                              >
                                {house.cemented
                                  ? `🔒 ${t.housePukka}`
                                  : `🏠 ${t.houseKacha}`}
                              </Text>
                            </View>

                            {/* Stacked card preview */}
                            <View style={styles.houseCardStack}>
                              {previewCards.map((c, idx) => (
                                <View
                                  key={c.id}
                                  style={{
                                    marginLeft: idx === 0 ? 0 : -22,
                                    zIndex: idx,
                                  }}
                                >
                                  <PlayingCard
                                    card={c}
                                    width={Math.round(floorCardWidth * 0.78)}
                                    height={Math.round(floorCardHeight * 0.78)}
                                    faceStyle={faceStyle}
                                    language={lang}
                                  />
                                </View>
                              ))}
                            </View>

                            <View style={styles.houseFooterRow}>
                              <Text style={styles.houseOwnerText}>
                                {getHouseOwnerBadge(house)} · {house.cards.length}
                              </Text>
                              {showHints && housePts > 0 && (
                                <Text style={styles.housePtsText}>
                                  ★{housePts}
                                </Text>
                              )}
                            </View>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                )}

                {/* LOOSE CARDS */}
                {state.floorLoose.length > 0 && (
                  <View style={styles.floorSection}>
                    {state.floorHouses.length > 0 && (
                      <Text style={styles.sectionTinyLabel}>
                        {t.looseSectionLabel}
                      </Text>
                    )}
                    <View style={styles.looseCardsWrap}>
                      {state.floorLoose.map((entry, idx) => {
                        const c = entry.card;
                        const pts = getCardPointValue(c);
                        const isTarget = highlightedLooseIds.has(c.id);
                        const skipAnim =
                          entry.playedBy === null ||
                          initialFloorIdsRef.current.has(c.id);
                        return (
                          <View
                            key={c.id}
                            style={[
                              styles.looseCardSlot,
                              isTarget && styles.looseCardTarget,
                            ]}
                          >
                            <AnimatedTableCard
                              fromSeat={entry.playedBy ?? 2}
                              playerCount={state.seats.length}
                              feltWidth={feltSize.width}
                              feltHeight={feltSize.height}
                              durationMs={flightDurationMs}
                              landedRotateDeg={((idx % 3) - 1) * 1.8}
                              skipAnimation={skipAnim}
                            >
                              <PlayingCard
                                card={c}
                                width={floorCardWidth}
                                height={floorCardHeight}
                                faceStyle={faceStyle}
                                language={lang}
                              />
                            </AnimatedTableCard>
                            {showHints && pts > 0 && (
                              <View style={styles.pointBadge}>
                                <Text style={styles.pointBadgeText}>
                                  ★{pts}
                                </Text>
                              </View>
                            )}
                          </View>
                        );
                      })}
                    </View>
                  </View>
                )}
              </ScrollView>
            )}
          </View>

          {isTeams && (
            <View style={styles.sideCol}>{renderSeatBadge(3, true)}</View>
          )}
        </View>

        {/* INTERACTIVE CONTROL STRIP (Bidding OR Selected Card Moves OR Status Prompt) */}
        <View style={styles.controlDock}>
          {isHumanBidding ? (
            <View style={styles.bidPanel}>
              <Text style={styles.bidPanelTitle}>{t.bidPromptTitle}</Text>
              <Text style={styles.bidPanelHint}>{t.bidPromptHint}</Text>
              <View style={styles.bidButtonsRow}>
                {legalBids.map((val) => (
                  <Pressable
                    key={val}
                    onPress={() => handlePlaceBid(val)}
                    style={({ pressed }) => [
                      styles.bidBtn,
                      pressed && { opacity: 0.85, transform: [{ scale: 0.97 }] },
                    ]}
                  >
                    <Text style={styles.bidBtnText}>
                      {t.bidOptionLabel(val)}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          ) : isHumanPlaying && selectedCard && selectedCardMoves.length > 0 ? (
            <View style={styles.moveTray}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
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
                        pressed && { opacity: 0.85, transform: [{ scale: 0.97 }] },
                      ]}
                    >
                      <Text
                        style={[
                          styles.movePillText,
                          (info.tone === 'seep' || info.tone === 'capture') &&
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
                            info.tone === 'capture' && styles.movePtsBadgeDark,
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
                  <Text style={styles.cancelPillText}>{t.cancelSelection}</Text>
                </Pressable>
              </ScrollView>
            </View>
          ) : (
            <View style={styles.promptStrip}>
              <Text style={styles.promptStripText} numberOfLines={1}>
                {state.phase === 'bidding'
                  ? t.waitingForBid(t.seatNames[state.bidderSeat])
                  : state.phase === 'bidPlay' &&
                      state.activeSeat === 0 &&
                      state.bidValue
                    ? t.yourBidPlayPrompt(state.bidValue)
                    : isHumanPlaying && totalHumanLegalMoves > 0
                      ? t.yourTurnPrompt
                      : t.waitingForTurn(t.seatNames[state.activeSeat])}
              </Text>
              {state.dealerSeat === 0 && (
                <View style={styles.dealerChip}>
                  <Text style={styles.dealerChipText}>D</Text>
                </View>
              )}
              {state.bidderSeat === 0 && state.bidValue && (
                <View style={styles.bidChip}>
                  <Text style={styles.bidChipText}>
                    {t.bidAnnouncedBadge(state.bidValue)}
                  </Text>
                </View>
              )}
            </View>
          )}
        </View>

        {/* HUMAN HAND FAN */}
        <View style={styles.handContainer}>
          <View style={styles.handFanRow}>
            {humanHand.map((card, idx) => {
              const moves = legalMovesByCardId.get(card.id);
              const playable = isHumanPlaying && Boolean(moves && moves.length > 0);
              const isSelected = selectedCardId === card.id;
              const pts = getCardPointValue(card);
              const lockedHouseVal = getLockedHouseValueForCard(state, 0, card);
              const hasSeep = Boolean(
                moves?.some((m) => m.kind === 'capture' && m.isSeep)
              );

              return (
                <View
                  key={card.id}
                  style={[
                    styles.handCardWrap,
                    {
                      marginLeft: idx === 0 ? 0 : handOverlap,
                      zIndex: isSelected ? 50 : idx,
                      transform: [{ translateY: isSelected ? -16 : 0 }],
                    },
                  ]}
                >
                  <PlayingCard
                    card={card}
                    width={handCardWidth}
                    height={handCardHeight}
                    faceStyle={faceStyle}
                    language={lang}
                    playable={playable}
                    dimmed={isHumanPlaying && !playable}
                    selected={isSelected}
                    highlighted={hasSeep}
                    onPress={playable ? () => handleCardPress(card) : undefined}
                  />
                  {showHints && pts > 0 && (
                    <View style={styles.handPointDot} pointerEvents="none">
                      <Text style={styles.handPointDotText}>★{pts}</Text>
                    </View>
                  )}
                  {lockedHouseVal !== null && (
                    <View style={styles.handLockDot} pointerEvents="none">
                      <Text style={styles.handLockDotText}>
                        🏠{formatHouseRankShort(lockedHouseVal, lang)}
                      </Text>
                    </View>
                  )}
                </View>
              );
            })}
          </View>
        </View>
      </View>

      {/* HOUSE INSPECTION MODAL (all floor house cards are open information in Seep) */}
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
                {inspectedHouse.cards.map((c) => (
                  <View key={c.id} style={styles.inspectCardSlot}>
                    <PlayingCard
                      card={c}
                      width={58}
                      height={82}
                      faceStyle={faceStyle}
                      language={lang}
                    />
                    {getCardPointValue(c) > 0 && (
                      <View style={styles.pointBadge}>
                        <Text style={styles.pointBadgeText}>
                          ★{getCardPointValue(c)}
                        </Text>
                      </View>
                    )}
                  </View>
                ))}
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
    alignItems: 'center',
  },
  topBar: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 6,
    gap: 6,
  },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: PALETTE.surfaceDark,
    borderWidth: 1,
    borderColor: PALETTE.surfaceBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtnText: {
    color: PALETTE.textPrimary,
    fontSize: 15,
    fontWeight: '800',
  },
  rightBtns: {
    flexDirection: 'row',
    gap: 5,
  },
  scoreCluster: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 5,
  },
  teamPill: {
    flex: 1,
    backgroundColor: PALETTE.surfaceDark,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: PALETTE.surfaceBorder,
    paddingHorizontal: 7,
    paddingVertical: 4,
  },
  teamAPill: {
    borderLeftWidth: 3,
    borderLeftColor: '#36B872',
  },
  teamBPill: {
    borderLeftWidth: 3,
    borderLeftColor: '#E05252',
  },
  teamPillLabel: {
    color: PALETTE.textMuted,
    fontSize: 10,
    fontWeight: '700',
  },
  teamPillVals: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 1,
  },
  teamPtsText: {
    color: PALETTE.textPrimary,
    fontSize: 14,
    fontWeight: '900',
  },
  teamSeepText: {
    color: PALETTE.goldSoft,
    fontSize: 10.5,
    fontWeight: '800',
  },
  trophyText: {
    color: PALETTE.textSecondary,
    fontSize: 10.5,
    fontWeight: '700',
    marginLeft: 'auto',
  },
  centerMeta: {
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  dealPillText: {
    color: PALETTE.textSecondary,
    fontSize: 10,
    fontWeight: '700',
  },
  leadPillText: {
    color: PALETTE.goldSoft,
    fontSize: 10.5,
    fontWeight: '900',
  },
  leadPos: {
    color: '#69E09C',
  },
  leadNeg: {
    color: '#FF8A8A',
  },
  tableBody: {
    flex: 1,
    width: '100%',
    paddingHorizontal: 8,
    paddingBottom: 6,
    justifyContent: 'space-between',
  },
  northRow: {
    alignItems: 'center',
    marginBottom: 4,
  },
  middleRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 6,
    minHeight: 160,
  },
  sideCol: {
    width: 78,
    justifyContent: 'center',
  },
  seatBadge: {
    backgroundColor: PALETTE.surfaceDark,
    borderWidth: 1,
    borderColor: PALETTE.surfaceBorder,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 5,
    minWidth: 140,
  },
  seatBadgeCompact: {
    minWidth: 0,
    paddingHorizontal: 6,
    paddingVertical: 6,
  },
  seatBadgeActive: {
    borderColor: PALETTE.gold,
    backgroundColor: 'rgba(229, 185, 78, 0.14)',
  },
  seatTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
  },
  seatName: {
    color: PALETTE.textPrimary,
    fontSize: 12,
    fontWeight: '800',
    flexShrink: 1,
  },
  seatPartnerName: {
    color: '#69E09C',
  },
  dealerChip: {
    backgroundColor: PALETTE.gold,
    borderRadius: 6,
    paddingHorizontal: 4.5,
    paddingVertical: 1,
  },
  dealerChipText: {
    color: '#191204',
    fontSize: 9.5,
    fontWeight: '900',
  },
  cardCountChip: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 6,
    paddingHorizontal: 4,
    paddingVertical: 1,
  },
  cardCountText: {
    color: PALETTE.textSecondary,
    fontSize: 10,
    fontWeight: '700',
  },
  seatMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  seatSubPartner: {
    color: '#69E09C',
    fontSize: 9.5,
    fontWeight: '700',
  },
  bidChip: {
    backgroundColor: 'rgba(229, 185, 78, 0.22)',
    borderRadius: 6,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  bidChipText: {
    color: PALETTE.goldSoft,
    fontSize: 9.5,
    fontWeight: '800',
  },
  calloutChip: {
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 6,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  calloutSeep: {
    backgroundColor: PALETTE.gold,
  },
  calloutText: {
    color: PALETTE.textPrimary,
    fontSize: 9.5,
    fontWeight: '800',
  },
  feltArena: {
    flex: 1,
    backgroundColor: PALETTE.feltMid,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: PALETTE.feltRing,
    padding: 8,
    overflow: 'hidden',
  },
  narrationBar: {
    backgroundColor: 'rgba(5, 22, 16, 0.58)',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginBottom: 6,
    alignSelf: 'center',
    maxWidth: '100%',
  },
  narrationText: {
    color: PALETTE.textSecondary,
    fontSize: 11.5,
    fontWeight: '700',
    textAlign: 'center',
  },
  seepToast: {
    backgroundColor: PALETTE.gold,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 6,
    alignSelf: 'center',
    marginBottom: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 6,
    elevation: 5,
  },
  seepToastText: {
    color: '#191204',
    fontSize: 13.5,
    fontWeight: '900',
  },
  hiddenFloorWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  hiddenCardsRow: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
    justifyContent: 'center',
  },
  emptyFloorText: {
    color: PALETTE.textMuted,
    fontSize: 12.5,
    fontWeight: '700',
    textAlign: 'center',
  },
  floorScrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    gap: 8,
    paddingBottom: 4,
  },
  floorSection: {
    alignItems: 'center',
    gap: 5,
  },
  sectionTinyLabel: {
    color: 'rgba(246, 223, 152, 0.72)',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  housesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
  },
  houseTile: {
    backgroundColor: 'rgba(5, 22, 16, 0.72)',
    borderWidth: 1.5,
    borderColor: 'rgba(105, 224, 156, 0.42)',
    borderRadius: 13,
    paddingHorizontal: 8,
    paddingVertical: 6,
    alignItems: 'center',
    minWidth: 90,
  },
  houseTileCemented: {
    borderColor: PALETTE.gold,
    backgroundColor: 'rgba(229, 185, 78, 0.14)',
  },
  houseTileHighlighted: {
    borderColor: '#FFF0A8',
    borderWidth: 2,
    shadowColor: PALETTE.gold,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.75,
    shadowRadius: 8,
    elevation: 6,
  },
  houseHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 4,
  },
  houseValueBadge: {
    color: PALETTE.goldSoft,
    fontSize: 14,
    fontWeight: '900',
  },
  houseStatusBadge: {
    fontSize: 9.5,
    fontWeight: '800',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 6,
    overflow: 'hidden',
  },
  houseStatusPukka: {
    backgroundColor: 'rgba(229, 185, 78, 0.25)',
    color: PALETTE.goldSoft,
  },
  houseStatusKacha: {
    backgroundColor: 'rgba(105, 224, 156, 0.2)',
    color: '#8FF0B8',
  },
  houseCardStack: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 2,
  },
  houseFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 3,
  },
  houseOwnerText: {
    color: PALETTE.textSecondary,
    fontSize: 10,
    fontWeight: '700',
  },
  housePtsText: {
    color: PALETTE.goldSoft,
    fontSize: 10.5,
    fontWeight: '900',
  },
  looseCardsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 7,
  },
  looseCardSlot: {
    position: 'relative',
    borderRadius: 9,
    padding: 2,
  },
  looseCardTarget: {
    backgroundColor: 'rgba(229, 185, 78, 0.32)',
    borderWidth: 1.5,
    borderColor: PALETTE.goldSoft,
  },
  pointBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: '#1E1504',
    borderWidth: 1,
    borderColor: PALETTE.gold,
    borderRadius: 7,
    paddingHorizontal: 4,
    paddingVertical: 1,
  },
  pointBadgeText: {
    color: PALETTE.goldSoft,
    fontSize: 9.5,
    fontWeight: '900',
  },
  controlDock: {
    marginTop: 6,
    marginBottom: 4,
    minHeight: 42,
    justifyContent: 'center',
  },
  bidPanel: {
    backgroundColor: PALETTE.surfacePanel,
    borderWidth: 1.5,
    borderColor: PALETTE.gold,
    borderRadius: 15,
    padding: 10,
    alignItems: 'center',
    gap: 6,
  },
  bidPanelTitle: {
    color: PALETTE.goldSoft,
    fontSize: 14,
    fontWeight: '900',
  },
  bidPanelHint: {
    color: PALETTE.textSecondary,
    fontSize: 11.5,
    textAlign: 'center',
  },
  bidButtonsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
    marginTop: 2,
  },
  bidBtn: {
    backgroundColor: PALETTE.gold,
    borderRadius: 11,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  bidBtnText: {
    color: '#191204',
    fontSize: 13.5,
    fontWeight: '900',
  },
  moveTray: {
    backgroundColor: 'rgba(5, 22, 16, 0.82)',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(229, 185, 78, 0.35)',
    paddingVertical: 6,
    paddingHorizontal: 6,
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
  promptStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: 'rgba(5, 22, 16, 0.6)',
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  promptStripText: {
    color: PALETTE.goldSoft,
    fontSize: 12.5,
    fontWeight: '800',
    flexShrink: 1,
  },
  handContainer: {
    paddingTop: 14,
    paddingBottom: 2,
    alignItems: 'center',
  },
  handFanRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  handCardWrap: {
    position: 'relative',
  },
  handPointDot: {
    position: 'absolute',
    bottom: 3,
    right: 3,
    backgroundColor: 'rgba(25, 18, 4, 0.85)',
    borderRadius: 5,
    paddingHorizontal: 3.5,
    paddingVertical: 1,
  },
  handPointDotText: {
    color: PALETTE.goldSoft,
    fontSize: 8.5,
    fontWeight: '900',
  },
  handLockDot: {
    position: 'absolute',
    top: -11,
    alignSelf: 'center',
    backgroundColor: '#145E43',
    borderWidth: 1,
    borderColor: '#69E09C',
    borderRadius: 6,
    paddingHorizontal: 4,
    paddingVertical: 1,
  },
  handLockDotText: {
    color: '#EFFFF5',
    fontSize: 8.5,
    fontWeight: '900',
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
  inspectCardSlot: {
    position: 'relative',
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
