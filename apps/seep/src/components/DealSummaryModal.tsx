import React from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { isRedSuit, RANK_SHORT, SUIT_GLYPH } from '@card-games/core';
import { PALETTE } from '@card-games/ui';
import { getCardPointValue } from '../game/rules';
import { SeepDealResult, SeepSettings } from '../game/types';
import { SEEP_TRANSLATIONS } from '../i18n/translations';

interface DealSummaryModalProps {
  visible: boolean;
  result: SeepDealResult | null;
  settings: SeepSettings;
  teamABaazisWon: number;
  teamBBaazisWon: number;
  onNextDeal: () => void;
  onBackToMenu: () => void;
}

export const DealSummaryModal: React.FC<DealSummaryModalProps> = ({
  visible,
  result,
  settings,
  teamABaazisWon,
  teamBBaazisWon,
  onNextDeal,
  onBackToMenu,
}) => {
  if (!result) return null;

  const lang = settings.language;
  const t = SEEP_TRANSLATIONS[lang];
  const isBaaziOver = result.baaziWinnerTeam !== null;
  const teamAWonBaazi = result.baaziWinnerTeam === 'A';
  const target = settings.baaziTarget;

  const teamALabel =
    settings.gameFormat === 'duel1v1' ? t.youLabel : t.teamALabel;
  const teamBLabel =
    settings.gameFormat === 'duel1v1' ? t.opponentLabel : t.teamBLabel;

  const progressPct = Math.min(
    100,
    Math.round((Math.abs(result.baaziDiffAfter) / target) * 100)
  );
  const diffColor =
    result.baaziDiffAfter > 0
      ? '#69E09C'
      : result.baaziDiffAfter < 0
        ? '#FF8A8A'
        : PALETTE.textSecondary;

  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.headerBanner}>
            <Text style={styles.emoji}>
              {isBaaziOver ? (teamAWonBaazi ? '🏆' : '😔') : '🃏'}
            </Text>
            <Text
              style={[
                styles.title,
                isBaaziOver &&
                  (teamAWonBaazi ? styles.titleWin : styles.titleLose),
              ]}
            >
              {isBaaziOver
                ? teamAWonBaazi
                  ? t.baaziWonTitle
                  : t.baaziLostTitle
                : t.dealCompleteTitle(result.dealNumber)}
            </Text>
            <Text style={styles.baaziScoreLine}>
              {t.baazisWonShort(teamABaazisWon, teamBBaazisWon)}
            </Text>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.body}
          >
            {result.underNineLoserTeam && (
              <View
                style={[
                  styles.alertBox,
                  result.underNineLoserTeam === 'A'
                    ? styles.alertDanger
                    : styles.alertWin,
                ]}
              >
                <Text style={styles.alertText}>
                  {result.underNineLoserTeam === 'A'
                    ? t.underNineYouLost
                    : t.underNineOppLost}
                </Text>
              </View>
            )}

            {/* Score comparison table */}
            <View style={styles.tableCard}>
              <View style={styles.tableHeadRow}>
                <Text style={styles.metricCol} />
                <Text style={[styles.teamCol, styles.teamAText]}>
                  {teamALabel}
                </Text>
                <Text style={[styles.teamCol, styles.teamBText]}>
                  {teamBLabel}
                </Text>
              </View>

              <View style={styles.tableRow}>
                <Text style={styles.metricLabel}>{t.summaryCardPoints}</Text>
                <Text style={styles.valCol}>{result.teamACardPoints}</Text>
                <Text style={styles.valCol}>{result.teamBCardPoints}</Text>
              </View>

              <View style={styles.tableRow}>
                <Text style={styles.metricLabel}>{t.summarySeepBonus}</Text>
                <Text style={[styles.valCol, styles.seepVal]}>
                  {result.teamASeepPoints > 0
                    ? `+${result.teamASeepPoints} (${result.teamASeepCount})`
                    : '0'}
                </Text>
                <Text style={[styles.valCol, styles.seepVal]}>
                  {result.teamBSeepPoints > 0
                    ? `+${result.teamBSeepPoints} (${result.teamBSeepCount})`
                    : '0'}
                </Text>
              </View>

              <View style={[styles.tableRow, styles.totalRow]}>
                <Text style={styles.totalLabel}>{t.summaryDealTotal}</Text>
                <Text style={[styles.totalVal, styles.teamAText]}>
                  {result.teamATotal}
                </Text>
                <Text style={[styles.totalVal, styles.teamBText]}>
                  {result.teamBTotal}
                </Text>
              </View>
            </View>

            {/* Baazi standing meter */}
            <View style={styles.meterCard}>
              <View style={styles.meterHeader}>
                <Text style={styles.meterLabel}>{t.summaryBaaziStanding}</Text>
                <Text style={[styles.meterValue, { color: diffColor }]}>
                  {result.baaziDiffAfter > 0
                    ? t.baaziLeadYou(result.baaziDiffAfter, target)
                    : result.baaziDiffAfter < 0
                      ? t.baaziLeadOpp(Math.abs(result.baaziDiffAfter), target)
                      : t.baaziTied(target)}
                </Text>
              </View>
              <View style={styles.meterTrack}>
                <View
                  style={[
                    styles.meterFill,
                    {
                      width: `${progressPct}%`,
                      backgroundColor:
                        result.baaziDiffAfter >= 0 ? '#36B872' : '#E05252',
                    },
                  ]}
                />
              </View>
            </View>

            {result.remainingFloorCount > 0 && result.remainingFloorTakenBy && (
              <Text style={styles.noteLine}>
                {t.summaryRemainingFloor(
                  result.remainingFloorCount,
                  result.remainingFloorTakenBy === 'A'
                    ? teamALabel
                    : teamBLabel
                )}
              </Text>
            )}

            {/* Key Scoring Cards captured by Your Team */}
            {result.teamAScoringCards.length > 0 && (
              <View style={styles.scoringBlock}>
                <Text style={styles.scoringTitle}>
                  {t.summaryScoringCards} ({teamALabel})
                </Text>
                <View style={styles.chipWrap}>
                  {result.teamAScoringCards.map((c) => {
                    const red = isRedSuit(c.suit);
                    const pts = getCardPointValue(c);
                    return (
                      <View key={c.id} style={styles.cardChip}>
                        <Text
                          style={[
                            styles.cardChipText,
                            red && styles.cardChipRed,
                          ]}
                        >
                          {RANK_SHORT[lang][c.rank]}
                          {SUIT_GLYPH[c.suit]}
                        </Text>
                        <Text style={styles.cardChipPts}>{pts}</Text>
                      </View>
                    );
                  })}
                </View>
              </View>
            )}
          </ScrollView>

          <View style={styles.actions}>
            <Pressable onPress={onNextDeal} style={styles.primaryBtn}>
              <Text style={styles.primaryBtnText}>
                {isBaaziOver ? t.btnNextBaazi : t.btnNextDeal}
              </Text>
            </Pressable>
            <Pressable onPress={onBackToMenu} style={styles.secondaryBtn}>
              <Text style={styles.secondaryBtnText}>{t.btnBackToMenu}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 12, 8, 0.84)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  sheet: {
    width: '100%',
    maxWidth: 460,
    maxHeight: '90%',
    backgroundColor: PALETTE.surfacePanel,
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: 'rgba(229, 185, 78, 0.38)',
    padding: 18,
  },
  headerBanner: {
    alignItems: 'center',
    marginBottom: 12,
  },
  emoji: {
    fontSize: 34,
    marginBottom: 4,
  },
  title: {
    color: PALETTE.goldSoft,
    fontSize: 22,
    fontWeight: '900',
  },
  titleWin: {
    color: '#69E09C',
  },
  titleLose: {
    color: '#FF8A8A',
  },
  baaziScoreLine: {
    color: PALETTE.textMuted,
    fontSize: 12.5,
    fontWeight: '700',
    marginTop: 2,
  },
  body: {
    gap: 10,
    paddingBottom: 6,
  },
  alertBox: {
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
  },
  alertDanger: {
    backgroundColor: 'rgba(224, 72, 72, 0.16)',
    borderColor: 'rgba(255, 138, 138, 0.45)',
  },
  alertWin: {
    backgroundColor: 'rgba(54, 184, 114, 0.16)',
    borderColor: 'rgba(105, 224, 156, 0.45)',
  },
  alertText: {
    color: PALETTE.textPrimary,
    fontSize: 12.5,
    fontWeight: '700',
    textAlign: 'center',
    lineHeight: 17,
  },
  tableCard: {
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.09)',
    padding: 12,
    gap: 8,
  },
  tableHeadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.08)',
    paddingBottom: 6,
  },
  metricCol: {
    flex: 1.5,
  },
  teamCol: {
    flex: 1,
    textAlign: 'center',
    fontSize: 12.5,
    fontWeight: '800',
  },
  teamAText: {
    color: '#69E09C',
  },
  teamBText: {
    color: '#FF9E8A',
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  metricLabel: {
    flex: 1.5,
    color: PALETTE.textSecondary,
    fontSize: 12.5,
    fontWeight: '600',
  },
  valCol: {
    flex: 1,
    textAlign: 'center',
    color: PALETTE.textPrimary,
    fontSize: 14,
    fontWeight: '800',
  },
  seepVal: {
    color: PALETTE.goldSoft,
  },
  totalRow: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.1)',
    paddingTop: 7,
    marginTop: 2,
  },
  totalLabel: {
    flex: 1.5,
    color: PALETTE.textPrimary,
    fontSize: 13.5,
    fontWeight: '800',
  },
  totalVal: {
    flex: 1,
    textAlign: 'center',
    fontSize: 18,
    fontWeight: '900',
  },
  meterCard: {
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.09)',
    padding: 12,
    gap: 7,
  },
  meterHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  meterLabel: {
    color: PALETTE.textSecondary,
    fontSize: 12.5,
    fontWeight: '700',
  },
  meterValue: {
    fontSize: 13.5,
    fontWeight: '900',
  },
  meterTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(255,255,255,0.1)',
    overflow: 'hidden',
  },
  meterFill: {
    height: '100%',
    borderRadius: 4,
  },
  noteLine: {
    color: PALETTE.textMuted,
    fontSize: 11.5,
    textAlign: 'center',
    fontWeight: '600',
  },
  scoringBlock: {
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderRadius: 13,
    padding: 10,
    gap: 7,
  },
  scoringTitle: {
    color: PALETTE.textSecondary,
    fontSize: 11.5,
    fontWeight: '700',
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  cardChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: PALETTE.cardPaper,
    borderRadius: 7,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  cardChipText: {
    color: PALETTE.cardBlack,
    fontSize: 12,
    fontWeight: '900',
  },
  cardChipRed: {
    color: PALETTE.cardRed,
  },
  cardChipPts: {
    color: '#8C6610',
    fontSize: 10.5,
    fontWeight: '800',
  },
  actions: {
    gap: 8,
    marginTop: 14,
  },
  primaryBtn: {
    backgroundColor: PALETTE.gold,
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: 'center',
  },
  primaryBtnText: {
    color: '#191204',
    fontSize: 15.5,
    fontWeight: '900',
  },
  secondaryBtn: {
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderRadius: 13,
    paddingVertical: 11,
    alignItems: 'center',
  },
  secondaryBtnText: {
    color: PALETTE.textSecondary,
    fontSize: 14,
    fontWeight: '700',
  },
});
