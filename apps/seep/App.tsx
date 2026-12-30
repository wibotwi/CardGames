import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { PALETTE, setHapticsEnabled } from '@card-games/ui';
import { NewGameSetupModal } from './src/components/NewGameSetupModal';
import { RulesModal } from './src/components/RulesModal';
import { SettingsModal } from './src/components/SettingsModal';
import { StatsModal } from './src/components/StatsModal';
import {
  createNewSeepGame,
  startNextDeal,
  updateSeepSettings,
} from './src/game/engine';
import { DEFAULT_SEEP_SETTINGS } from './src/game/rules';
import { SeepSettings, SeepState } from './src/game/types';
import { GameTableScreen } from './src/screens/GameTableScreen';
import { MainMenuScreen } from './src/screens/MainMenuScreen';
import {
  loadSavedSeepGame,
  loadSeepSettings,
  saveSeepGame,
  saveSeepSettings,
} from './src/storage/persistence';
import {
  appendSeepHistory,
  clearSeepHistory,
  loadSeepHistory,
  SeepFinishedBaazi,
} from './src/storage/stats';

type ScreenMode = 'menu' | 'game';

export default function App() {
  const [hydrated, setHydrated] = useState(false);
  const [screen, setScreen] = useState<ScreenMode>('menu');
  const [settings, setSettings] = useState<SeepSettings>(DEFAULT_SEEP_SETTINGS);
  const [savedGame, setSavedGame] = useState<SeepState | null>(null);
  const [history, setHistory] = useState<SeepFinishedBaazi[]>([]);

  const [setupVisible, setSetupVisible] = useState(false);
  const [optionsVisible, setOptionsVisible] = useState(false);
  const [rulesVisible, setRulesVisible] = useState(false);
  const [statsVisible, setStatsVisible] = useState(false);

  const recordedBaaziRef = useRef<string | null>(null);
  const baaziSeepCountRef = useRef<number>(0);

  useEffect(() => {
    setHapticsEnabled(settings.vibrationEnabled ?? true);
  }, [settings.vibrationEnabled]);

  useEffect(() => {
    let active = true;
    (async () => {
      const [storedSettings, storedGame, storedHistory] = await Promise.all([
        loadSeepSettings(),
        loadSavedSeepGame(),
        loadSeepHistory(),
      ]);
      if (!active) return;
      setSettings(storedSettings);
      if (storedGame) {
        setSavedGame(
          updateSeepSettings(storedGame, {
            cardFaceStyle: storedSettings.cardFaceStyle,
            cardBackStyle: storedSettings.cardBackStyle,
            aiSpeed: storedSettings.aiSpeed,
            animationSpeed: storedSettings.animationSpeed,
            language: storedSettings.language,
            clubsNaming: storedSettings.clubsNaming,
            showFloorHints: storedSettings.showFloorHints,
            tapToAdvanceAi: storedSettings.tapToAdvanceAi,
            turnDirection: storedSettings.turnDirection,
            vibrationEnabled: storedSettings.vibrationEnabled,
          })
        );
      }
      setHistory(storedHistory);
      setHydrated(true);
    })();
    return () => {
      active = false;
    };
  }, []);

  // Autosave game state on every change
  useEffect(() => {
    if (!hydrated || !savedGame) return;
    saveSeepGame(savedGame);
  }, [hydrated, savedGame]);

  // Track cumulative Team A seeps across deals within the current Baazi
  const countedDealSigRef = useRef<string | null>(null);
  useEffect(() => {
    if (!savedGame) return;
    if (
      savedGame.phase === 'dealSummary' ||
      savedGame.phase === 'baaziOver'
    ) {
      const dealSig = `${savedGame.teamABaazisWon}-${savedGame.teamBBaazisWon}-${savedGame.dealNumber}-${savedGame.cardsPlayedInDeal}`;
      if (countedDealSigRef.current !== dealSig) {
        countedDealSigRef.current = dealSig;
        baaziSeepCountRef.current += savedGame.seepCountByTeam.A;
      }
    }
  }, [savedGame]);

  // Record finished Baazi once when entering baaziOver
  useEffect(() => {
    if (!savedGame || savedGame.phase !== 'baaziOver' || !savedGame.lastDealResult) {
      recordedBaaziRef.current = null;
      return;
    }
    const sig = `${savedGame.teamABaazisWon}-${savedGame.teamBBaazisWon}-${savedGame.dealNumber}`;
    if (recordedBaaziRef.current === sig) return;
    recordedBaaziRef.current = sig;

    const res = savedGame.lastDealResult;
    const rec: SeepFinishedBaazi = {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      timestamp: Date.now(),
      outcome: res.baaziWinnerTeam === 'A' ? 'win' : 'loss',
      gameFormat: savedGame.gameFormat,
      baaziTarget: savedGame.settings.baaziTarget,
      dealsPlayed: savedGame.dealNumber,
      finalDiff: res.baaziDiffAfter,
      seepsByTeamA: baaziSeepCountRef.current,
      underNineKnockout: res.underNineLoserTeam !== null,
    };

    baaziSeepCountRef.current = 0;
    appendSeepHistory(rec).then((next) => setHistory(next));
  }, [savedGame]);

  const handleUpdateSettings = useCallback((patch: Partial<SeepSettings>) => {
    setSettings((prev) => {
      const next: SeepSettings = {
        ...prev,
        ...patch,
        aiSeatDifficulties: patch.aiSeatDifficulties
          ? { ...prev.aiSeatDifficulties, ...patch.aiSeatDifficulties }
          : prev.aiSeatDifficulties,
      };
      saveSeepSettings(next);
      return next;
    });
    setSavedGame((prev) => (prev ? updateSeepSettings(prev, patch) : prev));
  }, []);

  const handleStartNewGame = useCallback(
    (patch: Partial<SeepSettings>) => {
      const merged: SeepSettings = {
        ...settings,
        ...patch,
        aiSeatDifficulties: {
          ...settings.aiSeatDifficulties,
          ...(patch.aiSeatDifficulties ?? {}),
        },
      };
      setSettings(merged);
      saveSeepSettings(merged);

      baaziSeepCountRef.current = 0;
      const fresh = createNewSeepGame(merged);
      setSavedGame(fresh);
      setSetupVisible(false);
      setScreen('game');
    },
    [settings]
  );

  const handleNextDeal = useCallback(() => {
    setSavedGame((prev) => {
      if (!prev) return createNewSeepGame(settings);
      return startNextDeal(prev);
    });
  }, [settings]);

  const handleClearStats = useCallback(() => {
    clearSeepHistory().then(() => setHistory([]));
  }, []);

  if (!hydrated) {
    return (
      <SafeAreaProvider>
        <View style={styles.loadingScreen}>
          <ActivityIndicator size="large" color={PALETTE.gold} />
        </View>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      {screen === 'game' && savedGame ? (
        <GameTableScreen
          state={savedGame}
          onUpdateState={(updater) =>
            setSavedGame((prev) => (prev ? updater(prev) : prev))
          }
          onUpdateGlobalSettings={handleUpdateSettings}
          onNextDeal={handleNextDeal}
          onBackToMenu={() => setScreen('menu')}
        />
      ) : (
        <MainMenuScreen
          settings={settings}
          savedGame={savedGame}
          finishedGames={history}
          onContinueGame={() => setScreen('game')}
          onStartNewGame={() => setSetupVisible(true)}
          onOpenStats={() => setStatsVisible(true)}
          onOpenOptions={() => setOptionsVisible(true)}
          onOpenRules={() => setRulesVisible(true)}
        />
      )}

      <NewGameSetupModal
        visible={setupVisible}
        defaultSettings={settings}
        onStart={handleStartNewGame}
        onClose={() => setSetupVisible(false)}
      />

      <StatsModal
        visible={statsVisible}
        language={settings.language}
        games={history}
        onClear={handleClearStats}
        onClose={() => setStatsVisible(false)}
      />

      <SettingsModal
        visible={optionsVisible}
        settings={settings}
        onUpdate={handleUpdateSettings}
        onClose={() => setOptionsVisible(false)}
      />

      <RulesModal
        visible={rulesVisible}
        settings={settings}
        onClose={() => setRulesVisible(false)}
      />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loadingScreen: {
    flex: 1,
    backgroundColor: PALETTE.feltDeep,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
