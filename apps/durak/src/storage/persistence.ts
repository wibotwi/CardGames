import { loadJson, removeKey, saveJson } from '@card-games/core';
import { DEFAULT_DURAK_SETTINGS, sortDurakHand } from '../game/rules';
import { DurakSettings, DurakState } from '../game/types';

const SETTINGS_KEY = 'durak:settings:v1';
const SAVED_GAME_KEY = 'durak:saved_game:v1';

export async function loadDurakSettings(): Promise<DurakSettings> {
  const parsed = await loadJson<Partial<DurakSettings>>(SETTINGS_KEY);
  if (!parsed) return DEFAULT_DURAK_SETTINGS;
  return {
    ...DEFAULT_DURAK_SETTINGS,
    ...parsed,
    aiSeatDifficulties: {
      ...DEFAULT_DURAK_SETTINGS.aiSeatDifficulties,
      ...(parsed.aiSeatDifficulties ?? {}),
    },
  };
}

export async function saveDurakSettings(settings: DurakSettings): Promise<void> {
  await saveJson(SETTINGS_KEY, settings);
}

export async function loadSavedDurakGame(): Promise<DurakState | null> {
  const parsed = await loadJson<DurakState>(SAVED_GAME_KEY);
  if (!parsed || !parsed.hands || !parsed.settings || !parsed.seats) {
    return null;
  }
  const sortIfPossible = (cards: DurakState['hands'][0] | undefined) =>
    parsed.trumpSuit ? sortDurakHand(cards ?? [], parsed.trumpSuit) : cards ?? [];
  return {
    ...parsed,
    gameFormat: parsed.gameFormat ?? 'freeForAll',
    loserTeam: parsed.loserTeam ?? null,
    hands: {
      0: sortIfPossible(parsed.hands[0]),
      1: sortIfPossible(parsed.hands[1]),
      2: sortIfPossible(parsed.hands[2]),
      3: sortIfPossible(parsed.hands[3]),
      4: sortIfPossible(parsed.hands[4]),
    },
    settings: {
      ...DEFAULT_DURAK_SETTINGS,
      ...parsed.settings,
      aiSeatDifficulties: {
        ...DEFAULT_DURAK_SETTINGS.aiSeatDifficulties,
        ...(parsed.settings.aiSeatDifficulties ?? {}),
      },
    },
  };
}

export async function saveDurakGame(state: DurakState): Promise<void> {
  await saveJson(SAVED_GAME_KEY, state);
}

export async function clearSavedDurakGame(): Promise<void> {
  await removeKey(SAVED_GAME_KEY);
}
