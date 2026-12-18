// Statistics maths (SPEC §4). Pure functions over finished games; no database access.
// Used by both the win screen and the Statistics tab, so their numbers always agree.

import type { Difficulty, GameRecord, Mode } from '../game/types';

export type ModeFilter = Mode | 'all';

export interface Stats {
  played: number;
  wins: number;
  /** Wins ÷ played as a whole percent, or null with no games. */
  winRate: number | null;
  /** The fastest won game, or null with no wins. */
  best: GameRecord | null;
  /** Mean duration of won games, or null with no wins. */
  averageMs: number | null;
  perfect: number;
  /** Consecutive wins up to the latest finished game. */
  currentStreak: number;
  /** Longest run of consecutive wins. */
  bestStreak: number;
}

/** Oldest first, by when the game ended. */
export const byFinished = (a: GameRecord, b: GameRecord) => a.finishedAt.localeCompare(b.finishedAt);

/** Games in one difficulty + mode filter, deleted markers left out, oldest first. */
export function filterGames(games: GameRecord[], difficulty: Difficulty, mode: ModeFilter): GameRecord[] {
  return games.filter((g) => !g.deleted && g.difficulty === difficulty && (mode === 'all' || g.mode === mode)).sort(byFinished);
}

/** Perfect win: Standard = won with 0 mistakes and 0 hints; Paper = won with 0 hints. */
export function isPerfect(g: GameRecord): boolean {
  return g.result === 'won' && g.hints === 0 && (g.mode === 'paper' || !g.mistakes);
}

/** The SPEC §4 numbers for a list of games that is already filtered (any order). Lost and Gave up are losses. */
export function computeStats(games: GameRecord[]): Stats {
  const gs = games.filter((g) => !g.deleted).sort(byFinished);
  const won = gs.filter((g) => g.result === 'won');
  let best: GameRecord | null = null;
  for (const g of won) if (!best || g.durationMs < best.durationMs) best = g;
  let currentStreak = 0;
  for (let i = gs.length - 1; i >= 0 && gs[i].result === 'won'; i--) currentStreak++;
  let bestStreak = 0;
  let run = 0;
  for (const g of gs) {
    run = g.result === 'won' ? run + 1 : 0;
    if (run > bestStreak) bestStreak = run;
  }
  return {
    played: gs.length,
    wins: won.length,
    winRate: gs.length ? Math.round((won.length / gs.length) * 100) : null,
    best,
    averageMs: won.length ? won.reduce((s, g) => s + g.durationMs, 0) / won.length : null,
    perfect: won.filter(isPerfect).length,
    currentStreak,
    bestStreak,
  };
}

/** Average of each value and up to `n - 1` values before it (the chart's trend line). */
export function rollingAverage(values: number[], n = 5): number[] {
  return values.map((_, i) => {
    const part = values.slice(Math.max(0, i - n + 1), i + 1);
    return part.reduce((s, v) => s + v, 0) / part.length;
  });
}
