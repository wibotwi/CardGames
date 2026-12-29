import { loadJson, removeKey, saveJson } from '@card-games/core';
import { BaaziTarget, SeepGameFormat } from '../game/types';

const STATS_KEY = 'seep:stats_history:v1';

export type SeepBaaziOutcome = 'win' | 'loss';

export interface SeepFinishedBaazi {
  id: string;
  timestamp: number;
  outcome: SeepBaaziOutcome;
  gameFormat: SeepGameFormat;
  baaziTarget: BaaziTarget;
  dealsPlayed: number;
  finalDiff: number;
  seepsByTeamA: number;
  underNineKnockout: boolean;
}

export interface SeepLifetimeStats {
  gamesPlayed: number;
  wins: number;
  losses: number;
  winRatePct: number;
  totalSeeps: number;
  currentWinStreak: number;
  bestWinStreak: number;
}

export function computeSeepStats(
  records: readonly SeepFinishedBaazi[]
): SeepLifetimeStats {
  const gamesPlayed = records.length;
  let wins = 0;
  let losses = 0;
  let totalSeeps = 0;

  for (const r of records) {
    if (r.outcome === 'win') wins++;
    else losses++;
    totalSeeps += r.seepsByTeamA ?? 0;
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

  const winRatePct =
    gamesPlayed > 0 ? Math.round((wins / gamesPlayed) * 100) : 0;

  return {
    gamesPlayed,
    wins,
    losses,
    winRatePct,
    totalSeeps,
    currentWinStreak,
    bestWinStreak,
  };
}

export async function loadSeepHistory(): Promise<SeepFinishedBaazi[]> {
  const data = await loadJson<SeepFinishedBaazi[]>(STATS_KEY);
  return Array.isArray(data) ? data : [];
}

export async function appendSeepHistory(
  record: SeepFinishedBaazi
): Promise<SeepFinishedBaazi[]> {
  const prev = await loadSeepHistory();
  const next = [record, ...prev].slice(0, 100);
  await saveJson(STATS_KEY, next);
  return next;
}

export async function clearSeepHistory(): Promise<void> {
  await removeKey(STATS_KEY);
}
