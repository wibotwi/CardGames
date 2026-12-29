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
import { getSeatsForFormat } from '../game/rules';
import {
  BaaziTarget,
  BotSeat,
  FirstPlaySeepPoints,
  MaxHousesRule,
  SeepGameFormat,
  SeepSettings,
  TurnDirection,
} from '../game/types';
import { SEEP_TRANSLATIONS } from '../i18n/translations';

interface NewGameSetupModalProps {
  visible: boolean;
  defaultSettings: SeepSettings;
  onStart: (patch: Partial<SeepSettings>) => void;
  onClose: () => void;
}

export const NewGameSetupModal: React.FC<NewGameSetupModalProps> = ({
  visible,
  defaultSettings,
  onStart,
  onClose,
}) => {
  const [gameFormat, setGameFormat] = useState<SeepGameFormat>(
    defaultSettings.gameFormat
  );
  const [turnDirection, setTurnDirection] = useState<TurnDirection>(
    defaultSettings.turnDirection ?? 'counterClockwise'
  );
  const [baaziTarget, setBaaziTarget] = useState<BaaziTarget>(
    defaultSettings.baaziTarget
  );
  const [maxHouses, setMaxHouses] = useState<MaxHousesRule>(
    defaultSettings.maxHouses
  );
  const [firstPlaySeepPoints, setFirstPlaySeepPoints] =
    useState<FirstPlaySeepPoints>(defaultSettings.firstPlaySeepPoints);
  const [aiSeats, setAiSeats] = useState<Record<BotSeat, AiDifficulty>>({
    ...defaultSettings.aiSeatDifficulties,
  });

  useEffect(() => {
    if (visible) {
      setGameFormat(defaultSettings.gameFormat);
      setTurnDirection(defaultSettings.turnDirection ?? 'counterClockwise');
      setBaaziTarget(defaultSettings.baaziTarget);
      setMaxHouses(defaultSettings.maxHouses);
      setFirstPlaySeepPoints(defaultSettings.firstPlaySeepPoints);
      setAiSeats({ ...defaultSettings.aiSeatDifficulties });
    }
  }, [visible, defaultSettings]);

  const t = SEEP_TRANSLATIONS[defaultSettings.language];
  const activeBots = getSeatsForFormat(gameFormat, turnDirection).filter(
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
            {/* Format: 2v2 Partnership vs 1v1 Duel */}
            <Text style={styles.label}>{t.setupFormat}</Text>
            <View style={styles.segmented}>
              {(['teams2v2', 'duel1v1'] as SeepGameFormat[]).map((fmt) => {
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

            {/* Turn Direction (2v2 only): Counter-clockwise (Indian classic) vs Clockwise */}
            {gameFormat === 'teams2v2' && (
              <>
                <Text style={styles.label}>{t.setupTurnDirection}</Text>
                <View style={styles.segmented}>
                  {(
                    [
                      { key: 'counterClockwise', label: t.turnDirectionCCW },
                      { key: 'clockwise', label: t.turnDirectionCW },
                    ] as { key: TurnDirection; label: string }[]
                  ).map((opt) => {
                    const active = turnDirection === opt.key;
                    return (
                      <Pressable
                        key={opt.key}
                        onPress={() => setTurnDirection(opt.key)}
                        style={[styles.segBtn, active && styles.segBtnActive]}
                      >
                        <Text
                          style={[
                            styles.segText,
                            active && styles.segTextActive,
                          ]}
                          numberOfLines={1}
                        >
                          {opt.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </>
            )}

            {/* Baazi Target: 100 vs 50 */}
            <Text style={styles.label}>{t.setupBaaziTarget}</Text>
            <View style={styles.segmented}>
              {(
                [
                  { key: 100, label: t.setupBaazi100 },
                  { key: 50, label: t.setupBaazi50 },
                ] as { key: BaaziTarget; label: string }[]
              ).map((opt) => {
                const active = baaziTarget === opt.key;
                return (
                  <Pressable
                    key={opt.key}
                    onPress={() => setBaaziTarget(opt.key)}
                    style={[styles.segBtn, active && styles.segBtnActive]}
                  >
                    <Text style={[styles.segText, active && styles.segTextActive]}>
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Max Houses on Floor */}
            <Text style={styles.label}>{t.setupMaxHouses}</Text>
            <View style={styles.segmented}>
              {(
                [
                  { key: 'unlimited', label: t.setupMaxHousesUnlimited },
                  { key: 'two', label: t.setupMaxHousesTwo },
                ] as { key: MaxHousesRule; label: string }[]
              ).map((opt) => {
                const active = maxHouses === opt.key;
                return (
                  <Pressable
                    key={opt.key}
                    onPress={() => setMaxHouses(opt.key)}
                    style={[styles.segBtn, active && styles.segBtnActive]}
                  >
                    <Text style={[styles.segText, active && styles.segTextActive]}>
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Opening Play Seep Bonus */}
            <Text style={styles.label}>{t.setupFirstSeep}</Text>
            <View style={styles.segmented}>
              {(
                [
                  { key: 25, label: t.setupFirstSeep25 },
                  { key: 50, label: t.setupFirstSeep50 },
                ] as { key: FirstPlaySeepPoints; label: string }[]
              ).map((opt) => {
                const active = firstPlaySeepPoints === opt.key;
                return (
                  <Pressable
                    key={opt.key}
                    onPress={() => setFirstPlaySeepPoints(opt.key)}
                    style={[styles.segBtn, active && styles.segBtnActive]}
                  >
                    <Text style={[styles.segText, active && styles.segTextActive]}>
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Per-seat AI difficulties */}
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
                      {!isPartner && (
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
                turnDirection,
                baaziTarget,
                maxHouses,
                firstPlaySeepPoints,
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
  segText: {
    color: PALETTE.textSecondary,
    fontSize: 12.5,
    fontWeight: '700',
  },
  segTextActive: {
    color: '#191204',
    fontWeight: '900',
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
