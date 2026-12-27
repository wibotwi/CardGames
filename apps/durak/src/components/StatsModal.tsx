import React from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Language } from '@card-games/core';
import { PALETTE } from '@card-games/ui';
import { DURAK_TRANSLATIONS } from '../i18n/translations';
import { computeDurakStats, DurakFinishedGame } from '../storage/stats';

interface StatsModalProps {
  visible: boolean;
  language: Language;
  games: DurakFinishedGame[];
  onClear: () => void;
  onClose: () => void;
}

export const StatsModal: React.FC<StatsModalProps> = ({
  visible,
  language,
  games,
  onClear,
  onClose,
}) => {
  const t = DURAK_TRANSLATIONS[language];
  const stats = computeDurakStats(games);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>{t.statsTitle}</Text>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <Text style={styles.closeBtnText}>✕</Text>
            </Pressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.body}>
            {games.length === 0 ? (
              <Text style={styles.empty}>{t.statsEmpty}</Text>
            ) : (
              <>
                <View style={styles.grid}>
                  <View style={styles.tile}>
                    <Text style={styles.bigNum}>{stats.gamesPlayed}</Text>
                    <Text style={styles.tileLabel}>{t.statsGamesPlayed}</Text>
                  </View>
                  <View style={styles.tile}>
                    <Text style={[styles.bigNum, { color: '#69E09C' }]}>
                      {stats.winRatePct}%
                    </Text>
                    <Text style={styles.tileLabel}>{t.statsWinRate}</Text>
                  </View>
                  <View style={styles.tile}>
                    <Text style={styles.bigNum}>{stats.wins}</Text>
                    <Text style={styles.tileLabel}>{t.statsWins}</Text>
                  </View>
                  <View style={styles.tile}>
                    <Text style={[styles.bigNum, { color: '#FF8A8A' }]}>
                      {stats.losses}
                    </Text>
                    <Text style={styles.tileLabel}>{t.statsLosses}</Text>
                  </View>
                  <View style={styles.tile}>
                    <Text style={styles.medNum}>{stats.draws}</Text>
                    <Text style={styles.tileLabel}>{t.statsDraws}</Text>
                  </View>
                  <View style={styles.tile}>
                    <Text style={styles.medNum}>
                      {stats.currentWinStreak} / {stats.bestWinStreak}
                    </Text>
                    <Text style={styles.tileLabel}>{t.statsBestStreak}</Text>
                  </View>
                </View>

                <Text style={styles.sectionHeader}>{t.statsHistoryHeader}</Text>
                <View style={styles.historyList}>
                  {games.map((g) => {
                    const dateStr = new Date(g.timestamp).toLocaleDateString(
                      language === 'ru' ? 'ru-RU' : 'en-US',
                      { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }
                    );
                    return (
                      <View
                        key={g.id}
                        style={[
                          styles.historyRow,
                          g.outcome === 'win'
                            ? styles.rowWin
                            : g.outcome === 'loss'
                              ? styles.rowLoss
                              : styles.rowDraw,
                        ]}
                      >
                        <View style={styles.rowLeft}>
                          <Text
                            style={[
                              styles.tag,
                              g.outcome === 'win'
                                ? styles.tagWin
                                : g.outcome === 'loss'
                                  ? styles.tagLoss
                                  : styles.tagDraw,
                            ]}
                          >
                            {g.outcome === 'win'
                              ? t.statsWonTag
                              : g.outcome === 'loss'
                                ? t.statsLostTag
                                : t.statsDrawTag}
                          </Text>
                          <Text style={styles.meta}>
                            {g.gameFormat === 'teams2v2'
                              ? `${t.formatShortLabels.teams2v2} · `
                              : `${t.playersCount(g.playerCount)} · `}
                            {t.modeLabels[g.mode]} · {t.cardsCount(g.deckSize)}
                          </Text>
                        </View>
                        <Text style={styles.dateText}>{dateStr}</Text>
                      </View>
                    );
                  })}
                </View>

                <Pressable onPress={onClear} style={styles.clearBtn}>
                  <Text style={styles.clearBtnText}>{t.statsClearBtn}</Text>
                </Pressable>
              </>
            )}
          </ScrollView>

          <Pressable onPress={onClose} style={styles.primaryBtn}>
            <Text style={styles.primaryBtnText}>{t.close}</Text>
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
    padding: 14,
  },
  sheet: {
    width: '100%',
    maxWidth: 460,
    maxHeight: '88%',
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
    marginBottom: 10,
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
    paddingBottom: 8,
  },
  empty: {
    color: PALETTE.textSecondary,
    fontSize: 14,
    textAlign: 'center',
    paddingVertical: 28,
    lineHeight: 20,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tile: {
    width: '48.5%',
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: PALETTE.surfaceBorder,
    paddingVertical: 10,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  bigNum: {
    color: PALETTE.goldSoft,
    fontSize: 22,
    fontWeight: '900',
  },
  medNum: {
    color: PALETTE.textPrimary,
    fontSize: 18,
    fontWeight: '800',
  },
  tileLabel: {
    color: PALETTE.textMuted,
    fontSize: 11,
    fontWeight: '700',
    marginTop: 2,
  },
  sectionHeader: {
    color: PALETTE.goldSoft,
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginTop: 16,
    marginBottom: 8,
  },
  historyList: {
    gap: 7,
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 11,
    paddingHorizontal: 11,
    paddingVertical: 9,
    borderWidth: 1,
  },
  rowWin: {
    backgroundColor: 'rgba(34, 168, 107, 0.12)',
    borderColor: 'rgba(34, 168, 107, 0.35)',
  },
  rowLoss: {
    backgroundColor: 'rgba(224, 72, 72, 0.12)',
    borderColor: 'rgba(224, 72, 72, 0.35)',
  },
  rowDraw: {
    backgroundColor: 'rgba(229, 185, 78, 0.12)',
    borderColor: 'rgba(229, 185, 78, 0.35)',
  },
  rowLeft: {
    flex: 1,
    gap: 2,
  },
  tag: {
    fontSize: 13,
    fontWeight: '900',
  },
  tagWin: { color: '#69E09C' },
  tagLoss: { color: '#FF8A8A' },
  tagDraw: { color: PALETTE.goldSoft },
  meta: {
    color: PALETTE.textSecondary,
    fontSize: 11.5,
  },
  dateText: {
    color: PALETTE.textMuted,
    fontSize: 11,
    fontWeight: '600',
  },
  clearBtn: {
    marginTop: 14,
    paddingVertical: 9,
    alignItems: 'center',
  },
  clearBtnText: {
    color: '#FF8A8A',
    fontSize: 12.5,
    fontWeight: '700',
  },
  primaryBtn: {
    marginTop: 10,
    backgroundColor: PALETTE.gold,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  primaryBtnText: {
    color: '#191204',
    fontSize: 15,
    fontWeight: '800',
  },
});
