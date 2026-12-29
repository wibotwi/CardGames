import { loadJson, removeKey, saveJson } from '@card-games/core';
import { DEFAULT_SEEP_SETTINGS, sortSeepHand } from '../game/rules';
import { SeepSettings, SeepState } from '../game/types';

const SETTINGS_KEY = 'seep:settings:v1';
const SAVED_GAME_KEY = 'seep:saved_game:v1';

export async function loadSeepSettings(): Promise<SeepSettings> {
  const parsed = await loadJson<Partial<SeepSettings>>(SETTINGS_KEY);
  if (!parsed) return DEFAULT_SEEP_SETTINGS;
  return {
    ...DEFAULT_SEEP_SETTINGS,
    ...parsed,
    aiSeatDifficulties: {
      ...DEFAULT_SEEP_SETTINGS.aiSeatDifficulties,
      ...(parsed.aiSeatDifficulties ?? {}),
    },
  };
}

export async function saveSeepSettings(settings: SeepSettings): Promise<void> {
  await saveJson(SETTINGS_KEY, settings);
}

export async function loadSavedSeepGame(): Promise<SeepState | null> {
  const parsed = await loadJson<SeepState>(SAVED_GAME_KEY);
  if (!parsed || !parsed.hands || !parsed.settings || !parsed.seats) {
    return null;
  }
  const sortMode = parsed.settings.handSortMode ?? 'value';
  return {
    ...parsed,
    hands: {
      0: sortSeepHand(parsed.hands[0] ?? [], sortMode),
      1: sortSeepHand(parsed.hands[1] ?? [], sortMode),
      2: sortSeepHand(parsed.hands[2] ?? [], sortMode),
      3: sortSeepHand(parsed.hands[3] ?? [], sortMode),
    },
    reserveHands: {
      0: parsed.reserveHands?.[0] ?? [],
      1: parsed.reserveHands?.[1] ?? [],
      2: parsed.reserveHands?.[2] ?? [],
      3: parsed.reserveHands?.[3] ?? [],
    },
    floorLoose: parsed.floorLoose ?? [],
    floorHouses: parsed.floorHouses ?? [],
    capturedByTeam: {
      A: parsed.capturedByTeam?.A ?? [],
      B: parsed.capturedByTeam?.B ?? [],
    },
    seepPointsByTeam: {
      A: parsed.seepPointsByTeam?.A ?? 0,
      B: parsed.seepPointsByTeam?.B ?? 0,
    },
    seepCountByTeam: {
      A: parsed.seepCountByTeam?.A ?? 0,
      B: parsed.seepCountByTeam?.B ?? 0,
    },
    settings: {
      ...DEFAULT_SEEP_SETTINGS,
      ...parsed.settings,
      aiSeatDifficulties: {
        ...DEFAULT_SEEP_SETTINGS.aiSeatDifficulties,
        ...(parsed.settings.aiSeatDifficulties ?? {}),
      },
    },
  };
}

export async function saveSeepGame(state: SeepState): Promise<void> {
  await saveJson(SAVED_GAME_KEY, state);
}

export async function clearSavedSeepGame(): Promise<void> {
  await removeKey(SAVED_GAME_KEY);
}
