// Shapes of everything stored in the database (SPEC §7).

export type Mode = 'paper' | 'standard';
export type Result = 'won' | 'lost' | 'gaveUp';
export type ThemePref = 'system' | 'light' | 'dark';
export type Difficulty = 1 | 2 | 3 | 4 | 5 | 6;

export const DIFFICULTY_NAMES = ['', 'Easy', 'Medium', 'Hard', 'Expert', 'Master', 'Extreme'] as const;
export const MODE_NAMES: Record<Mode, string> = { paper: 'Paper', standard: 'Standard' };
export const MAX_MISTAKES = 3;

/** A finished game (table `games`, included in backups). */
export interface GameRecord {
  id: string;
  difficulty: Difficulty;
  mode: Mode;
  basePuzzleId: string;
  givens: string;
  solution: string;
  result: Result;
  startedAt: string;
  finishedAt: string;
  durationMs: number;
  mistakes: number | null;
  hints: number;
  retryOf: string | null;
  updatedAt: string;
  deleted: boolean;
}

/** One undo step: the state of every cell it changed, from before the move. */
export interface HistoryEntry {
  cells: { i: number; v: number; n: number }[];
}

/** The game in progress (table `activeGame`, single record, device-only). */
export interface ActiveGame {
  id: 'current';
  /** The id this game will get in `games` when it ends. */
  gameId: string;
  difficulty: Difficulty;
  mode: Mode;
  basePuzzleId: string;
  givens: string;
  solution: string;
  /** 81 chars, '0' = empty. Includes givens and hinted cells. */
  values: string;
  /** 81 candidate bitmasks (bit d-1 = pencil mark d). */
  notes: number[];
  hinted: number[];
  mistakes: number;
  hints: number;
  elapsedMs: number;
  startedAt: string;
  history: HistoryEntry[];
  retryOf: string | null;
  updatedAt: string;
}

/** App settings (table `settings`, single record, included in backups). */
export interface Settings {
  id: 'settings';
  highlightSameNumbers: boolean;
  autoRemoveNotes: boolean;
  showTimer: boolean;
  theme: ThemePref;
  lastDifficulty: Difficulty;
  lastMode: Mode;
  updatedAt: string;
}

export const DEFAULT_SETTINGS: Settings = {
  id: 'settings',
  highlightSameNumbers: true,
  autoRemoveNotes: true,
  showTimer: true,
  theme: 'system',
  lastDifficulty: 1,
  lastMode: 'paper',
  updatedAt: new Date(0).toISOString(),
};
