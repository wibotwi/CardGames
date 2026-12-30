import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { PALETTE, setHapticsEnabled } from '@card-games/ui';
import { NewGameSetupModal } from './src/components/NewGameSetupModal';
import { RulesModal } from './src/components/RulesModal';
import { SettingsModal } from './src/components/SettingsModal';
import { StatsModal } from './src/components/StatsModal';
import { createNewDurakGame, updateDurakSettings } from './src/game/engine';
import { DEFAULT_DURAK_SETTINGS } from './src/game/rules';
import { DurakSettings, DurakState } from './src/game/types';
import { GameTableScreen } from './src/screens/GameTableScreen';
import { MainMenuScreen } from './src/screens/MainMenuScreen';
import {
  loadDurakSettings,
  loadSavedDurakGame,
  saveDurakGame,
  saveDurakSettings,
} from './src/storage/persistence';
import {
  appendDurakHistory,
  clearDurakHistory,
  DurakFinishedGame,
  loadDurakHistory,
} from './src/storage/stats';

type ScreenMode = 'menu' | 'game';

export default function App() {
  const [hydrated, setHydrated] = useState(false);
  const [screen, setScreen] = useState<ScreenMode>('menu');
  const [settings, setSettings] = useState<DurakSettings>(DEFAULT_DURAK_SETTINGS);
  const [savedGame, setSavedGame] = useState<DurakState | null>(null);
  const [history, setHistory] = useState<DurakFinishedGame[]>([]);

  const [setupVisible, setSetupVisible] = useState(false);
  const [optionsVisible, setOptionsVisible] = useState(false);
  const [rulesVisible, setRulesVisible] = useState(false);
  const [statsVisible, setStatsVisible] = useState(false);

  const recordedGameRef = useRef<string | null>(null);

  useEffect(() => {
    setHapticsEnabled(settings.vibrationEnabled ?? true);
  }, [settings.vibrationEnabled]);

  useEffect(() => {
    let active = true;
    (async () => {
      const [storedSettings, storedGame, storedHistory] = await Promise.all([
        loadDurakSettings(),
        loadSavedDurakGame(),
        loadDurakHistory(),
      ]);
      if (!active) return;
      setSettings(storedSettings);
      if (storedGame) {
        setSavedGame(
          updateDurakSettings(storedGame, {
            cardFaceStyle: storedSettings.cardFaceStyle,
            cardBackStyle: storedSettings.cardBackStyle,
            aiSpeed: storedSettings.aiSpeed,
            animationSpeed: storedSettings.animationSpeed,
            language: storedSettings.language,
            clubsNaming: storedSettings.clubsNaming,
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
    saveDurakGame(savedGame);
  }, [hydrated, savedGame]);

  // Record finished game once when entering gameOver
  useEffect(() => {
    if (!savedGame || savedGame.phase !== 'gameOver') {
      recordedGameRef.current = null;
      return;
    }
    const sig = `${savedGame.sessionWins}-${savedGame.sessionLosses}-${savedGame.sessionDraws}-${savedGame.boutNumber}`;
    if (recordedGameRef.current === sig) return;
    recordedGameRef.current = sig;

    const outcome =
      savedGame.gameFormat === 'teams2v2'
        ? savedGame.loserTeam === null
          ? 'draw'
          : savedGame.loserTeam === 'A'
            ? 'loss'
            : 'win'
        : savedGame.loserSeat === null
          ? 'draw'
          : savedGame.loserSeat === 0
            ? 'loss'
            : 'win';

    const rec: DurakFinishedGame = {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      timestamp: Date.now(),
      outcome,
      gameFormat: savedGame.gameFormat,
      mode: savedGame.settings.mode,
      deckSize: savedGame.settings.deckSize,
      playerCount: savedGame.playerCount,
      boutsPlayed: savedGame.boutNumber,
      loserSeat: savedGame.loserSeat,
    };

    appendDurakHistory(rec).then((next) => setHistory(next));
  }, [savedGame]);

  const handleUpdateSettings = useCallback((patch: Partial<DurakSettings>) => {
    setSettings((prev) => {
      const next: DurakSettings = {
        ...prev,
        ...patch,
        aiSeatDifficulties: patch.aiSeatDifficulties
          ? { ...prev.aiSeatDifficulties, ...patch.aiSeatDifficulties }
          : prev.aiSeatDifficulties,
      };
      saveDurakSettings(next);
      return next;
    });
    setSavedGame((prev) => (prev ? updateDurakSettings(prev, patch) : prev));
  }, []);

  const handleStartNewGame = useCallback(
    (patch: Partial<DurakSettings>) => {
      const merged: DurakSettings = {
        ...settings,
        ...patch,
        aiSeatDifficulties: {
          ...settings.aiSeatDifficulties,
          ...(patch.aiSeatDifficulties ?? {}),
        },
      };
      setSettings(merged);
      saveDurakSettings(merged);

      const fresh = createNewDurakGame(merged);
      setSavedGame(fresh);
      setSetupVisible(false);
      setScreen('game');
    },
    [settings]
  );

  const handlePlayAgain = useCallback(() => {
    setSavedGame((prev) => {
      if (!prev) return createNewDurakGame(settings);
      return createNewDurakGame(prev.settings, Math.random, {
        sessionWins: prev.sessionWins,
        sessionLosses: prev.sessionLosses,
        sessionDraws: prev.sessionDraws,
        sessionDurakCounts: prev.sessionDurakCounts,
        previousLoser: prev.loserSeat,
      });
    });
  }, [settings]);

  const handleClearStats = useCallback(() => {
    clearDurakHistory().then(() => setHistory([]));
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
          onPlayAgain={handlePlayAgain}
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
