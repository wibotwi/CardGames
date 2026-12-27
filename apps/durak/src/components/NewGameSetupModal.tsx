import React, { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { AiDifficulty } from '@card-games/core';
import { PALETTE } from '@card-games/ui';
import { getSeatsForCount } from '../game/rules';
import {
  BotSeat,
  DurakDeckSize,
  DurakMode,
  DurakPlayerCount,
  DurakSettings,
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
  const [mode, setMode] = useState<DurakMode>(defaultSettings.mode);
  const [playerCount, setPlayerCount] = useState<DurakPlayerCount>(
    defaultSettings.playerCount
  );
  const [deckSize, setDeckSize] = useState<DurakDeckSize>(
    defaultSettings.deckSize
  );
  const [aiSeats, setAiSeats] = useState<Record<BotSeat, AiDifficulty>>({
    ...defaultSettings.aiSeatDifficulties,
  });

  useEffect(() => {
    if (visible) {
      setMode(defaultSettings.mode);
      setPlayerCount(defaultSettings.playerCount);
      setDeckSize(defaultSettings.deckSize);
      setAiSeats({ ...defaultSettings.aiSeatDifficulties });
    }
  }, [visible, defaultSettings]);

  const t = DURAK_TRANSLATIONS[defaultSettings.language];
  const activeBots = getSeatsForCount(playerCount).filter(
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

            <Text style={styles.label}>{t.setupPlayers}</Text>
            <View style={styles.segmented}>
              {([2, 3, 4] as DurakPlayerCount[]).map((cnt) => {
                const active = playerCount === cnt;
                return (
                  <Pressable
                    key={cnt}
                    onPress={() => setPlayerCount(cnt)}
                    style={[styles.segBtn, active && styles.segBtnActive]}
                  >
                    <Text style={[styles.segText, active && styles.segTextActive]}>
                      {t.playersCount(cnt)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.label}>{t.setupDeck}</Text>
            <View style={styles.segmented}>
              {([24, 36, 52] as DurakDeckSize[]).map((sz) => {
                const active = deckSize === sz;
                return (
                  <Pressable
                    key={sz}
                    onPress={() => setDeckSize(sz)}
                    style={[styles.segBtn, active && styles.segBtnActive]}
                  >
                    <Text style={[styles.segText, active && styles.segTextActive]}>
                      {t.cardsCount(sz)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.label}>{t.setupAiLevels}</Text>
            <View style={styles.botList}>
              {activeBots.map((seat) => (
                <View key={seat} style={styles.botRow}>
                  <Text style={styles.botName}>{t.seatNames[seat]}</Text>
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
              ))}
            </View>
          </ScrollView>

          <Pressable
            onPress={() =>
              onStart({
                mode,
                playerCount,
                deckSize,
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
    maxWidth: 440,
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
    alignItems: 'center',
  },
  segBtnActive: {
    backgroundColor: PALETTE.gold,
    borderColor: PALETTE.gold,
  },
  segText: {
    color: PALETTE.textSecondary,
    fontSize: 13,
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
  botName: {
    color: PALETTE.textPrimary,
    fontSize: 13.5,
    fontWeight: '800',
    width: 68,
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
