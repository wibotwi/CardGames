import React, { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { AiDifficulty, formatPartnerName } from '@card-games/core';
import { PALETTE } from '@card-games/ui';
import { getEffectiveDeckSize, getSeatsForConfig } from '../game/rules';
import {
  BotSeat,
  DurakDeckSize,
  DurakGameFormat,
  DurakMode,
  DurakPlayerCount,
  DurakSettings,
  PartnerStrategy,
  PartnerTalkMode,
  ThrowInScope,
} from '../game/types';
import { DURAK_TRANSLATIONS } from '../i18n/translations';

interface NewGameSetupModalProps {
  visible: boolean;
  defaultSettings: DurakSettings;
  onStart: (patch: Partial<DurakSettings>) => void;
  onClose: () => void;
}

export const NewGameSetupModal: React.FC<NewGameSetupModalProps> = ({
  visible,
  defaultSettings,
  onStart,
  onClose,
}) => {
  const [gameFormat, setGameFormat] = useState<DurakGameFormat>(
    defaultSettings.gameFormat
  );
  const [mode, setMode] = useState<DurakMode>(defaultSettings.mode);
  const [playerCount, setPlayerCount] = useState<DurakPlayerCount>(
    defaultSettings.playerCount
  );
  const [deckSize, setDeckSize] = useState<DurakDeckSize>(
    defaultSettings.deckSize
  );
  const [firstBoutLimitFive, setFirstBoutLimitFive] = useState<boolean>(
    defaultSettings.firstBoutLimitFive
  );
  const [throwInScope, setThrowInScope] = useState<ThrowInScope>(
    defaultSettings.throwInScope
  );
  const [partnerTalk, setPartnerTalk] = useState<PartnerTalkMode>(
    defaultSettings.partnerTalk
  );
  const [partnerStrategy, setPartnerStrategy] = useState<PartnerStrategy>(
    defaultSettings.partnerStrategy ?? 'balanced'
  );
  const [aiSeats, setAiSeats] = useState<Record<BotSeat, AiDifficulty>>({
    ...defaultSettings.aiSeatDifficulties,
  });

  useEffect(() => {
    if (visible) {
      setGameFormat(defaultSettings.gameFormat);
      setMode(defaultSettings.mode);
      setPlayerCount(defaultSettings.playerCount);
      setDeckSize(defaultSettings.deckSize);
      setFirstBoutLimitFive(defaultSettings.firstBoutLimitFive);
      setThrowInScope(defaultSettings.throwInScope);
      setPartnerTalk(defaultSettings.partnerTalk);
      setPartnerStrategy(defaultSettings.partnerStrategy ?? 'balanced');
      setAiSeats({ ...defaultSettings.aiSeatDifficulties });
    }
  }, [visible, defaultSettings]);

  const effectivePlayers: DurakPlayerCount =
    gameFormat === 'teams2v2' ? 4 : playerCount;
  const effectiveDeck = getEffectiveDeckSize(deckSize, effectivePlayers);

  const handleSelectPlayers = (cnt: DurakPlayerCount) => {
    setPlayerCount(cnt);
    if (cnt === 5 && deckSize === 24) {
      setDeckSize(36);
    }
  };

  const t = DURAK_TRANSLATIONS[defaultSettings.language];
  const activeBots = getSeatsForConfig(gameFormat, effectivePlayers).filter(
    (s): s is BotSeat => s !== 0
  );
  const diffs: AiDifficulty[] = ['easy', 'medium', 'hard'];

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>{t.setupTitle}</Text>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <Text style={styles.closeBtnText}>✕</Text>
            </Pressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.body}>
            {/* Format: Solo (2-5) vs 2v2 Teams */}
            <Text style={styles.label}>{t.setupFormat}</Text>
            <View style={styles.segmented}>
              {(['freeForAll', 'teams2v2'] as DurakGameFormat[]).map((fmt) => {
                const active = gameFormat === fmt;
                return (
                  <Pressable
                    key={fmt}
                    onPress={() => setGameFormat(fmt)}
                    style={[styles.segBtn, active && styles.segBtnActive]}
                  >
                    <Text
                      style={[styles.segText, active && styles.segTextActive]}
                      numberOfLines={1}
                    >
                      {t.formatLabels[fmt]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Player count (2..5) when Solo Free-For-All */}
            {gameFormat === 'freeForAll' && (
              <>
                <Text style={styles.label}>{t.setupPlayers}</Text>
                <View style={styles.segmented}>
                  {([2, 3, 4, 5] as DurakPlayerCount[]).map((cnt) => {
                    const active = playerCount === cnt;
                    return (
                      <Pressable
                        key={cnt}
                        onPress={() => handleSelectPlayers(cnt)}
                        style={[styles.segBtn, active && styles.segBtnActive]}
                      >
                        <Text style={[styles.segText, active && styles.segTextActive]}>
                          {cnt}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </>
            )}

            {/* Mode: Podkidnoy vs Perevodnoy (available in BOTH Solo and 2v2!) */}
            <Text style={styles.label}>{t.setupMode}</Text>
            <View style={styles.segmented}>
              {(['podkidnoy', 'perevodnoy'] as DurakMode[]).map((m) => {
                const active = mode === m;
                return (
                  <Pressable
                    key={m}
                    onPress={() => setMode(m)}
                    style={[styles.segBtn, active && styles.segBtnActive]}
                  >
                    <Text style={[styles.segText, active && styles.segTextActive]}>
                      {t.modeLabels[m]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Deck size (24 disabled for 5P) */}
            <Text style={styles.label}>{t.setupDeck}</Text>
            <View style={styles.segmented}>
              {([24, 36, 52] as DurakDeckSize[]).map((sz) => {
                const disabled = effectivePlayers === 5 && sz === 24;
                const active = effectiveDeck === sz;
                return (
                  <Pressable
                    key={sz}
                    disabled={disabled}
                    onPress={() => setDeckSize(sz)}
                    style={[
                      styles.segBtn,
                      active && styles.segBtnActive,
                      disabled && styles.segBtnDisabled,
                    ]}
                  >
                    <Text
                      style={[
                        styles.segText,
                        active && styles.segTextActive,
                        disabled && styles.segTextDisabled,
                      ]}
                    >
                      {t.cardsCount(sz)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* 5 or 6 cards before first Бито */}
            <Text style={styles.label}>{t.setupFirstBoutLimit}</Text>
            <View style={styles.segmented}>
              {[
                { key: true, label: t.fiveCardsLabel },
                { key: false, label: t.sixCardsLabel },
              ].map((opt) => {
                const active = firstBoutLimitFive === opt.key;
                return (
                  <Pressable
                    key={String(opt.key)}
                    onPress={() => setFirstBoutLimitFive(opt.key)}
                    style={[styles.segBtn, active && styles.segBtnActive]}
                  >
                    <Text style={[styles.segText, active && styles.segTextActive]}>
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Throw-in scope (Neighbors vs All) — relevant for 4–5P Solo */}
            {gameFormat === 'freeForAll' && effectivePlayers >= 4 && (
              <>
                <Text style={styles.label}>{t.setupThrowInScope}</Text>
                <View style={styles.segmented}>
                  {(
                    [
                      { key: 'neighbors', label: t.setupThrowInNeighbors },
                      { key: 'all', label: t.setupThrowInAll },
                    ] as { key: ThrowInScope; label: string }[]
                  ).map((opt) => {
                    const active = throwInScope === opt.key;
                    return (
                      <Pressable
                        key={opt.key}
                        onPress={() => setThrowInScope(opt.key)}
                        style={[styles.segBtn, active && styles.segBtnActive]}
                      >
                        <Text style={[styles.segText, active && styles.segTextActive]}>
                          {opt.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </>
            )}

            {/* 2v2 Partner Communication: Relaxed (auto bubble) vs Strict */}
            {gameFormat === 'teams2v2' && (
              <>
                <Text style={styles.label}>{t.setupPartnerTalk}</Text>
                <View style={styles.segmented}>
                  {(
                    [
                      { key: 'relaxed', label: t.setupPartnerTalkRelaxed },
                      { key: 'strict', label: t.setupPartnerTalkStrict },
                    ] as { key: PartnerTalkMode; label: string }[]
                  ).map((opt) => {
                    const active = partnerTalk === opt.key;
                    return (
                      <Pressable
                        key={opt.key}
                        onPress={() => setPartnerTalk(opt.key)}
                        style={[styles.segBtn, active && styles.segBtnActive]}
                      >
                        <Text style={[styles.segText, active && styles.segTextActive]}>
                          {opt.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
                <Text style={styles.helperText}>{t.setupPartnerTalkDesc}</Text>

                {/* 2v2 Partner Strategy (independent of AI difficulty) */}
                <Text style={styles.label}>{t.setupPartnerStrategy}</Text>
                <View style={styles.segmented}>
                  {(
                    ['cautious', 'balanced', 'aggressive'] as PartnerStrategy[]
                  ).map((st) => {
                    const active = partnerStrategy === st;
                    return (
                      <Pressable
                        key={st}
                        onPress={() => setPartnerStrategy(st)}
                        style={[styles.segBtn, active && styles.segBtnActive]}
                      >
                        <Text
                          style={[
                            styles.segText,
                            active && styles.segTextActive,
                          ]}
                          numberOfLines={1}
                          adjustsFontSizeToFit
                        >
                          {t.partnerStrategyLabels[st]}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
                <Text style={styles.helperText}>
                  {t.partnerStrategyDescs[partnerStrategy]}
                </Text>
              </>
            )}

            {/* Individual AI levels */}
            <Text style={styles.label}>{t.setupAiLevels}</Text>
            <View style={styles.botList}>
              {activeBots.map((seat) => {
                const isPartner = gameFormat === 'teams2v2' && seat === 2;
                return (
                  <View key={seat} style={styles.botRow}>
                    <View style={styles.botNameCol}>
                      <Text
                        style={[
                          styles.botName,
                          isPartner && styles.botPartnerHint,
                        ]}
                        numberOfLines={2}
                      >
                        {isPartner
                          ? formatPartnerName(t.seatNames[seat], defaultSettings.language)
                          : t.seatNames[seat]}
                      </Text>
                      {gameFormat === 'teams2v2' && !isPartner && (
                        <Text style={styles.botRoleHint}>
                          {t.opponentLabel}
                        </Text>
                      )}
                    </View>
                    <View style={styles.botSeg}>
                      {diffs.map((d) => {
                        const active = aiSeats[seat] === d;
                        return (
                          <Pressable
                            key={d}
                            onPress={() =>
                              setAiSeats((prev) => ({ ...prev, [seat]: d }))
                            }
                            style={[styles.miniBtn, active && styles.miniBtnActive]}
                          >
                            <Text
                              style={[
                                styles.miniText,
                                active && styles.miniTextActive,
                              ]}
                            >
                              {t.aiDifficultyLabels[d]}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                );
              })}
            </View>
          </ScrollView>

          <Pressable
            onPress={() =>
              onStart({
                gameFormat,
                mode,
                playerCount: effectivePlayers,
                deckSize: effectiveDeck,
                firstBoutLimitFive,
                throwInScope,
                partnerTalk,
                partnerStrategy,
                aiSeatDifficulties: aiSeats,
              })
            }
            style={styles.startBtn}
          >
            <Text style={styles.startBtnText}>{t.setupStartBtn}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 12, 8, 0.8)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  sheet: {
    width: '100%',
    maxWidth: 450,
    maxHeight: '90%',
    backgroundColor: PALETTE.surfacePanel,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: PALETTE.surfaceBorder,
    padding: 18,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  title: {
    color: PALETTE.goldSoft,
    fontSize: 20,
    fontWeight: '800',
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtnText: {
    color: PALETTE.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  body: {
    paddingBottom: 6,
  },
  label: {
    color: PALETTE.textSecondary,
    fontSize: 12.5,
    fontWeight: '700',
    marginTop: 12,
    marginBottom: 6,
  },
  helperText: {
    color: PALETTE.textMuted,
    fontSize: 11,
    marginTop: 4,
    lineHeight: 15,
  },
  segmented: {
    flexDirection: 'row',
    gap: 7,
  },
  segBtn: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: PALETTE.surfaceBorder,
    borderRadius: 11,
    paddingVertical: 10,
    paddingHorizontal: 6,
    alignItems: 'center',
  },
  segBtnActive: {
    backgroundColor: PALETTE.gold,
    borderColor: PALETTE.gold,
  },
  segBtnDisabled: {
    opacity: 0.35,
  },
  segText: {
    color: PALETTE.textSecondary,
    fontSize: 12.5,
    fontWeight: '700',
  },
  segTextActive: {
    color: '#191204',
    fontWeight: '900',
  },
  segTextDisabled: {
    color: PALETTE.textMuted,
  },
  botList: {
    gap: 8,
  },
  botRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  botNameCol: {
    width: 112,
  },
  botName: {
    color: PALETTE.textPrimary,
    fontSize: 13,
    fontWeight: '800',
  },
  botRoleHint: {
    color: PALETTE.textMuted,
    fontSize: 10,
    fontWeight: '600',
  },
  botPartnerHint: {
    color: '#69E09C',
  },
  botSeg: {
    flex: 1,
    flexDirection: 'row',
    gap: 5,
  },
  miniBtn: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 8,
    paddingVertical: 6,
    alignItems: 'center',
  },
  miniBtnActive: {
    backgroundColor: PALETTE.gold,
  },
  miniText: {
    color: PALETTE.textSecondary,
    fontSize: 11.5,
    fontWeight: '700',
  },
  miniTextActive: {
    color: '#191204',
    fontWeight: '900',
  },
  startBtn: {
    marginTop: 14,
    backgroundColor: PALETTE.gold,
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: 'center',
  },
  startBtnText: {
    color: '#191204',
    fontSize: 15.5,
    fontWeight: '900',
  },
});
