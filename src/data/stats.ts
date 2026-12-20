// Statistics maths (SPEC §6). Pure functions over finished games; no database access.
// Used by both the win screen and the Statistics tab, so their numbers always agree.

import { GAME_IDS, type Difficulty, type GameId, type GameRecord, type Mode } from '../game/types';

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

/** One game's games in one level + mode filter, deleted markers left out, oldest first. */
export function filterGames(games: GameRecord[], game: GameId, difficulty: Difficulty, mode: ModeFilter): GameRecord[] {
  return games
    .filter((g) => !g.deleted && g.game === game && g.difficulty === difficulty && (mode === 'all' || g.mode === mode))
    .sort(byFinished);
}

/** Perfect win: Standard = won with 0 mistakes and 0 hints; Paper = won with 0 hints. */
export function isPerfect(g: GameRecord): boolean {
  return g.result === 'won' && g.hints === 0 && (g.mode === 'paper' || !g.mistakes);
}

/** The SPEC §6 numbers for a list of games that is already filtered (any order). Lost and Gave up are losses. */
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

// ---------------------------------------------------------------- Overview (SPEC §6.0)

export interface GameSummary {
  game: GameId;
  played: number;
  winRate: number | null;
  /** Time spent playing: every finished game's duration, won or not. */
  timeMs: number;
  bestStreak: number;
}

/** One row per game that has at least one finished game, in the fixed game order. */
export function summarizeGames(games: GameRecord[]): GameSummary[] {
  const out: GameSummary[] = [];
  for (const id of GAME_IDS) {
    const gs = games.filter((g) => !g.deleted && g.game === id);
    if (!gs.length) continue;
    // Streaks count across all levels and modes of that game.
    const s = computeStats(gs);
    out.push({ game: id, played: s.played, winRate: s.winRate, timeMs: gs.reduce((t, g) => t + g.durationMs, 0), bestStreak: s.bestStreak });
  }
  return out;
}

/** Monday 00:00 (local time) of the week `d` falls in. */
export function weekStart(d: Date): Date {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return x;
}

export interface WeekCounts {
  /** Monday of each week, oldest first; the last one is this week. */
  weeks: Date[];
  /** Finished games per week, per game (same order as `weeks`). */
  counts: Record<GameId, number[]>;
}

/** Games played per week for the last `n` weeks (this week included), split by game. */
export function gamesPerWeek(games: GameRecord[], n = 8, today = new Date()): WeekCounts {
  const last = weekStart(today);
  const weeks = Array.from({ length: n }, (_, i) => {
    const w = new Date(last);
    w.setDate(w.getDate() - 7 * (n - 1 - i));
    return w;
  });
  const counts = { sudoku: new Array<number>(n).fill(0), stars: new Array<number>(n).fill(0), duo: new Array<number>(n).fill(0) };
  for (const g of games) {
    if (g.deleted) continue;
    const ws = weekStart(new Date(g.finishedAt)).getTime();
    const i = weeks.findIndex((w) => w.getTime() === ws);
    if (i >= 0) counts[g.game][i]++;
  }
  return { weeks, counts };
}
