// Shapes of everything stored in the database `puzzles` (SPEC §9).

export type Mode = 'paper' | 'standard';
export type Result = 'won' | 'lost' | 'gaveUp';
export type ThemePref = 'system' | 'light' | 'dark';
/** A level: 1–6 for Sudoku, 1–4 for Stars and Duo. */
export type Difficulty = 1 | 2 | 3 | 4 | 5 | 6;

/** The three games in Puzzles (SPEC §1). */
export type GameId = 'sudoku' | 'stars' | 'duo';
export const GAME_IDS: GameId[] = ['sudoku', 'stars', 'duo'];

export interface GameInfo {
  id: GameId;
  name: string;
  /** Playable in this version (Stars arrives in Stage 6, Duo in Stage 7). */
  built: boolean;
  /** Level names, index 1 = level 1. */
  levels: readonly string[];
}

export const GAMES: Record<GameId, GameInfo> = {
  sudoku: { id: 'sudoku', name: 'Sudoku', built: true, levels: ['', 'Easy', 'Medium', 'Hard', 'Expert', 'Master', 'Extreme'] },
  stars: { id: 'stars', name: 'Stars', built: false, levels: ['', 'Easy', 'Medium', 'Hard', 'Expert'] },
  duo: { id: 'duo', name: 'Duo', built: false, levels: ['', 'Easy', 'Medium', 'Hard', 'Expert'] },
};

/** Sudoku's level names (index 1 = Easy). */
export const DIFFICULTY_NAMES = GAMES.sudoku.levels;
export const MODE_NAMES: Record<Mode, string> = { paper: 'Paper', standard: 'Standard' };
export const MAX_MISTAKES = 3;

/** A finished game (table `games`, included in backups). */
export interface GameRecord {
  id: string;
  /** Which game. */
  game: GameId;
  difficulty: Difficulty;
  mode: Mode;
  /** The bank puzzle it came from, prefixed with the game: "sudoku-4-123". */
  basePuzzleId: string;
  /** Grid size: 9 for Sudoku; 7–10 Stars; 6–10 Duo. */
  size: number;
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

/**
 * The game in progress (table `activeGame`, one record per game, keyed by the game's id;
 * device-only). This is Sudoku's record; Stars and Duo add their own state in Stages 6–7.
 */
export interface ActiveGame {
  id: 'sudoku';
  game: 'sudoku';
  /** The id this game will get in `games` when it ends. */
  gameId: string;
  difficulty: Difficulty;
  mode: Mode;
  basePuzzleId: string;
  size: number;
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

/** The level and mode last picked on a game's New game screen. */
export interface LastChoice {
  difficulty: Difficulty;
  mode: Mode;
}

/** App settings (table `settings`, single record, included in backups). */
export interface Settings {
  id: 'settings';
  theme: ThemePref;
  /** Applies to every game. */
  showTimer: boolean;
  /** Sudoku. */
  highlightSameNumbers: boolean;
  autoRemoveNotes: boolean;
  /** Stars (used from Stage 6). */
  autoX: boolean;
  /** Last New game choices, per game. */
  last: Record<GameId, LastChoice>;
  updatedAt: string;
}

export const DEFAULT_SETTINGS: Settings = {
  id: 'settings',
  theme: 'system',
  showTimer: true,
  highlightSameNumbers: true,
  autoRemoveNotes: true,
  autoX: true,
  last: {
    sudoku: { difficulty: 1, mode: 'paper' },
    stars: { difficulty: 1, mode: 'paper' },
    duo: { difficulty: 1, mode: 'paper' },
  },
  updatedAt: new Date(0).toISOString(),
};
