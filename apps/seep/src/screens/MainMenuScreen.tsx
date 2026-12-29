import React from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { formatStatsPillSummary, PALETTE, useTableLayout } from '@card-games/ui';
import { SeepSettings, SeepState } from '../game/types';
import { SEEP_TRANSLATIONS } from '../i18n/translations';
import { computeSeepStats, SeepFinishedBaazi } from '../storage/stats';

const SEEP_EMBLEM = require('../../assets/icon.png');
const APP_VERSION: string = (
  require('../../app.json') as { expo: { version: string } }
).expo.version;

interface MainMenuScreenProps {
  settings: SeepSettings;
  savedGame: SeepState | null;
  finishedGames: SeepFinishedBaazi[];
  onContinueGame: () => void;
  onStartNewGame: () => void;
  onOpenStats: () => void;
  onOpenOptions: () => void;
  onOpenRules: () => void;
}

export const MainMenuScreen: React.FC<MainMenuScreenProps> = ({
  settings,
  savedGame,
  finishedGames,
  onContinueGame,
  onStartNewGame,
  onOpenStats,
  onOpenOptions,
  onOpenRules,
}) => {
  const t = SEEP_TRANSLATIONS[settings.language];
  const layout = useTableLayout();
  const stats = computeSeepStats(finishedGames);
  const canContinue = savedGame !== null && savedGame.phase !== 'baaziOver';

  return (
    <SafeAreaView
      style={styles.safeArea}
      edges={['top', 'bottom', 'left', 'right']}
    >
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingVertical: layout.isCompactPhone ? 16 : 28 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View
          style={[styles.container, { maxWidth: layout.isTablet ? 480 : 380 }]}
        >
          <View style={styles.hero}>
            <View
              style={[
                styles.emblemWrap,
                layout.isTablet && styles.emblemWrapTablet,
              ]}
            >
              <Image
                source={SEEP_EMBLEM}
                style={[styles.emblem, layout.isTablet && styles.emblemTablet]}
                resizeMode="cover"
              />
            </View>
            <Text style={[styles.title, layout.isTablet && styles.titleTablet]}>
              {t.appTitle}
            </Text>
            <Text style={styles.subtitle}>{t.menuSubtitle}</Text>
          </View>

          <View style={styles.menuStack}>
            {canContinue && savedGame && (
              <Pressable
                onPress={onContinueGame}
                style={({ pressed }) => [
                  styles.primaryBtn,
                  pressed && { opacity: 0.88, transform: [{ scale: 0.99 }] },
                ]}
              >
                <Text style={styles.primaryBtnTitle}>{t.menuContinueGame}</Text>
                <Text style={styles.savedPreview}>
                  {t.formatShortLabels[savedGame.gameFormat]} ·{' '}
                  {t.savedPreviewDeal(savedGame.dealNumber)} ·{' '}
                  {savedGame.baaziDiff > 0
                    ? t.baaziLeadYou(
                        savedGame.baaziDiff,
                        savedGame.settings.baaziTarget
                      )
                    : savedGame.baaziDiff < 0
                      ? t.baaziLeadOpp(
                          Math.abs(savedGame.baaziDiff),
                          savedGame.settings.baaziTarget
                        )
                      : t.baaziTied(savedGame.settings.baaziTarget)}
                </Text>
              </Pressable>
            )}

            <Pressable
              onPress={onStartNewGame}
              style={({ pressed }) => [
                canContinue ? styles.secondaryBtn : styles.primaryBtn,
                pressed && { opacity: 0.88, transform: [{ scale: 0.99 }] },
              ]}
            >
              <Text
                style={
                  canContinue
                    ? styles.secondaryBtnTitle
                    : styles.primaryBtnTitle
                }
              >
                {t.menuStartNewGame}
              </Text>
            </Pressable>

            <Pressable
              onPress={onOpenStats}
              style={({ pressed }) => [
                styles.secondaryBtn,
                pressed && { opacity: 0.88 },
              ]}
            >
              <View style={styles.statsRow}>
                <Text style={styles.secondaryBtnTitle}>📊  {t.menuStats}</Text>
                {stats.gamesPlayed > 0 && (
                  <View style={styles.statsPill}>
                    <Text style={styles.statsPillText}>
                      {formatStatsPillSummary(
                        settings.language,
                        stats.wins,
                        stats.losses,
                        stats.winRatePct
                      )}
                    </Text>
                  </View>
                )}
              </View>
            </Pressable>

            <View style={styles.twoColRow}>
              <Pressable
                onPress={onOpenOptions}
                style={({ pressed }) => [
                  styles.compactBtn,
                  pressed && { opacity: 0.86 },
                ]}
              >
                <Text style={styles.compactBtnText}>⚙  {t.menuOptions}</Text>
              </Pressable>

              <Pressable
                onPress={onOpenRules}
                style={({ pressed }) => [
                  styles.compactBtn,
                  pressed && { opacity: 0.86 },
                ]}
              >
                <Text style={styles.compactBtnText}>?  {t.menuRules}</Text>
              </Pressable>
            </View>
          </View>

          <Text style={styles.versionTag}>v{APP_VERSION}</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: PALETTE.feltDeep,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  container: {
    width: '100%',
    alignItems: 'center',
  },
  hero: {
    alignItems: 'center',
    marginBottom: 28,
  },
  emblemWrap: {
    width: 132,
    height: 132,
    borderRadius: 34,
    borderWidth: 2.5,
    borderColor: PALETTE.gold,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.45,
    shadowRadius: 14,
    elevation: 10,
    marginBottom: 14,
  },
  emblemWrapTablet: {
    width: 164,
    height: 164,
    borderRadius: 42,
  },
  emblem: {
    width: 132,
    height: 132,
  },
  emblemTablet: {
    width: 164,
    height: 164,
  },
  title: {
    color: PALETTE.goldSoft,
    fontSize: 36,
    fontWeight: '900',
    letterSpacing: 1,
  },
  titleTablet: {
    fontSize: 44,
  },
  subtitle: {
    color: PALETTE.textSecondary,
    fontSize: 13.5,
    fontWeight: '600',
    marginTop: 4,
    textAlign: 'center',
  },
  menuStack: {
    width: '100%',
    gap: 12,
  },
  primaryBtn: {
    width: '100%',
    backgroundColor: PALETTE.gold,
    borderRadius: 16,
    paddingVertical: 15,
    paddingHorizontal: 18,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  primaryBtnTitle: {
    color: '#191204',
    fontSize: 17,
    fontWeight: '900',
  },
  savedPreview: {
    color: 'rgba(25, 18, 4, 0.78)',
    fontSize: 11.5,
    fontWeight: '700',
    marginTop: 4,
  },
  secondaryBtn: {
    width: '100%',
    backgroundColor: PALETTE.feltMid,
    borderWidth: 1.5,
    borderColor: 'rgba(229, 185, 78, 0.38)',
    borderRadius: 16,
    paddingVertical: 15,
    paddingHorizontal: 18,
    alignItems: 'center',
  },
  secondaryBtnTitle: {
    color: PALETTE.textPrimary,
    fontSize: 16,
    fontWeight: '800',
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  statsPill: {
    backgroundColor: PALETTE.goldDim,
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  statsPillText: {
    color: PALETTE.goldSoft,
    fontSize: 11.5,
    fontWeight: '800',
  },
  twoColRow: {
    flexDirection: 'row',
    gap: 12,
  },
  compactBtn: {
    flex: 1,
    backgroundColor: PALETTE.surfaceDark,
    borderWidth: 1,
    borderColor: PALETTE.surfaceBorder,
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: 'center',
  },
  compactBtnText: {
    color: PALETTE.textSecondary,
    fontSize: 15,
    fontWeight: '700',
  },
  versionTag: {
    color: 'rgba(255, 255, 255, 0.36)',
    fontSize: 11.5,
    fontWeight: '700',
    marginTop: 18,
  },
});
