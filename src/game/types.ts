// Shapes of everything stored in the database `puzzles` (SPEC §9).

export type Mode = 'paper' | 'standard';
export type Result = 'won' | 'lost' | 'gaveUp';
export type ThemePref = 'system' | 'light' | 'dark';
/** A level: 1–6 for Sudoku, 1–4 for Stars and Duo; for Mines the size, 1–3 (SPEC §5A.2). */
export type Difficulty = 1 | 2 | 3 | 4 | 5 | 6;

/** The games in Puzzles (SPEC §1). */
export type GameId = 'sudoku' | 'stars' | 'duo' | 'mines';
export const GAME_IDS: GameId[] = ['sudoku', 'stars', 'duo', 'mines'];

export interface GameInfo {
  id: GameId;
  name: string;
  /** Playable in this version. */
  built: boolean;
  /** Level names, index 1 = level 1 (Mines: its sizes). */
  levels: readonly string[];
}

export const GAMES: Record<GameId, GameInfo> = {
  sudoku: { id: 'sudoku', name: 'Sudoku', built: true, levels: ['', 'Easy', 'Medium', 'Hard', 'Expert', 'Master', 'Extreme'] },
  stars: { id: 'stars', name: 'Stars', built: true, levels: ['', 'Easy', 'Medium', 'Hard', 'Expert'] },
  duo: { id: 'duo', name: 'Duo', built: true, levels: ['', 'Easy', 'Medium', 'Hard', 'Expert'] },
  mines: { id: 'mines', name: 'Mines', built: true, levels: ['', 'Small', 'Medium', 'Large'] },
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
  /** Grid size: 9 for Sudoku; 7–10 Stars; 6–10 Duo; Mines: the width (9, 16, 30). */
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

/** What every game in progress has (table `activeGame`, one record per game, keyed by the game's id; device-only). */
interface ActiveBase {
  /** The id this game will get in `games` when it ends. */
  gameId: string;
  difficulty: Difficulty;
  mode: Mode;
  basePuzzleId: string;
  size: number;
  givens: string;
  solution: string;
  /** Cells filled by a hint (locked). */
  hinted: number[];
  mistakes: number;
  hints: number;
  elapsedMs: number;
  startedAt: string;
  history: HistoryEntry[];
  retryOf: string | null;
  updatedAt: string;
}

/** Sudoku's game in progress. */
export interface SudokuActive extends ActiveBase {
  id: 'sudoku';
  game: 'sudoku';
  /** 81 chars, '0' = empty. Includes givens and hinted cells. */
  values: string;
  /** 81 candidate bitmasks (bit d-1 = pencil mark d). */
  notes: number[];
}

/**
 * Stars' game in progress (SPEC §4.4, §9). `givens` = the region map as played (n² letters,
 * the letter also picks the tint), `solution` = the star's column in each row.
 * History entries store per cell v = the mark and n = 1 if that ✕ came from Auto-✕.
 */
export interface StarsActive extends ActiveBase {
  id: 'stars';
  game: 'stars';
  /** n² chars: '0' empty, '1' ✕, '2' ★. */
  marks: string;
  /** Cells whose ✕ was put there by Auto-✕ (they go again when no star rules them out any more). */
  auto: number[];
}

/**
 * Duo's game in progress (SPEC §5.4, §9). `givens` = the puzzle as played (n² characters: printed
 * symbols and = / × clues, src/duo/grid.ts), `solution` = n² of '1' (●) / '2' (▲).
 * History entries store per cell v = its value before the move.
 */
export interface DuoActive extends ActiveBase {
  id: 'duo';
  game: 'duo';
  /** n² chars: '0' empty, '1' ●, '2' ▲. Includes printed and hinted symbols. */
  values: string;
  /**
   * Standard mode: the cell changed last, not judged yet. Tapping cycles through both symbols, so a
   * symbol is only judged (red + mistake, or locked when right) once I move on to another cell or
   * button, or the board is full. Always null in Paper.
   */
  pending: number | null;
}

/**
 * Mines' game in progress (SPEC §5A, §9). Before the first tap there is no field yet: `givens` and
 * `solution` are '' (and `basePuzzleId` too). After it, `givens` = the field as played (w × h of
 * '0' / '1' = mine, row by row, Large 30 wide) and `solution` = the start cell, as a number.
 * History entries (flags only) store per cell v = its state before the move.
 */
export interface MinesActive extends ActiveBase {
  id: 'mines';
  game: 'mines';
  /** w × h chars: '0' closed, '1' open, '2' flag, '3' an opened mine (shown; counts as found). */
  cells: string;
}

export type ActiveGame = SudokuActive | StarsActive | DuoActive | MinesActive;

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
  /** Stars: Auto-✕ (SPEC §4.4). */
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
    mines: { difficulty: 1, mode: 'paper' },
  },
  updatedAt: new Date(0).toISOString(),
};
