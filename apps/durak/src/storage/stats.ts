import { loadJson, removeKey, saveJson } from '@card-games/core';
import {
  DurakDeckSize,
  DurakGameFormat,
  DurakMode,
  DurakPlayerCount,
  Seat,
} from '../game/types';

const STATS_KEY = 'durak:stats_history:v1';

export type DurakGameOutcome = 'win' | 'loss' | 'draw';

export interface DurakFinishedGame {
  id: string;
  timestamp: number;
  outcome: DurakGameOutcome;
  gameFormat?: DurakGameFormat;
  mode: DurakMode;
  deckSize: DurakDeckSize;
  playerCount: DurakPlayerCount;
  boutsPlayed: number;
  loserSeat?: Seat | null;
}

export interface DurakLifetimeStats {
  gamesPlayed: number;
  wins: number;
  losses: number;
  draws: number;
  winRatePct: number;
  currentWinStreak: number;
  bestWinStreak: number;
}

export function computeDurakStats(
  records: readonly DurakFinishedGame[]
): DurakLifetimeStats {
  const gamesPlayed = records.length;
  let wins = 0;
  let losses = 0;
  let draws = 0;

  for (const r of records) {
    if (r.outcome === 'win') wins++;
    else if (r.outcome === 'loss') losses++;
    else draws++;
  }

  let currentWinStreak = 0;
  for (const r of records) {
    if (r.outcome === 'win') currentWinStreak++;
    else break;
  }

  let bestWinStreak = 0;
  let streak = 0;
  for (let i = records.length - 1; i >= 0; i--) {
    if (records[i].outcome === 'win') {
      streak++;
      if (streak > bestWinStreak) bestWinStreak = streak;
    } else {
      streak = 0;
    }
  }

  const winRatePct = gamesPlayed > 0 ? Math.round((wins / gamesPlayed) * 100) : 0;

  return {
    gamesPlayed,
    wins,
    losses,
    draws,
    winRatePct,
    currentWinStreak,
    bestWinStreak,
  };
}

export async function loadDurakHistory(): Promise<DurakFinishedGame[]> {
  const data = await loadJson<DurakFinishedGame[]>(STATS_KEY);
  return Array.isArray(data) ? data : [];
}

export async function appendDurakHistory(
  record: DurakFinishedGame
): Promise<DurakFinishedGame[]> {
  const prev = await loadDurakHistory();
  const next = [record, ...prev].slice(0, 100);
  await saveJson(STATS_KEY, next);
  return next;
}

export async function clearDurakHistory(): Promise<void> {
  await removeKey(STATS_KEY);
}
