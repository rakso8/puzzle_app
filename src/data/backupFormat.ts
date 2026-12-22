// Backup file format (SPEC §11): checking a file, upgrading old formats, planning a merge.
// Pure functions only: no database access (repo.ts does the reading and writing).
//
// Puzzles' own format (from Stage 5): "app": "puzzles", one file for every game. Backups from the
// Sudoku-only app ("app": "sudoku") are not read: they get "Can't read this file" (SPEC §11).

import { DEFAULT_SETTINGS, GAMES, GAME_IDS, type Difficulty, type GameId, type GameRecord, type LastChoice, type Settings } from '../game/types';
import { isRegionMap } from '../stars/grid';
import { isDuoPuzzle, isDuoSolution } from '../duo/grid';
import { MINES_SIZES, isMineString } from '../mines/field';

export const BACKUP_APP = 'puzzles';
/** The newest backup format this version of the app writes and can read. */
export const FORMAT_VERSION = 1;

export interface BackupFile {
  app: typeof BACKUP_APP;
  formatVersion: number;
  exportedAt: string;
  games: GameRecord[];
  settings: Settings;
}

export type ParseResult = { ok: true; backup: BackupFile } | { ok: false; reason: 'unreadable' | 'tooNew' };

// ---------------------------------------------------------------- checking

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const isDate = (x: unknown): x is string => typeof x === 'string' && !Number.isNaN(Date.parse(x));
const isGrid = (x: unknown): x is string => typeof x === 'string' && /^[0-9]{81}$/.test(x);
const isCount = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x) && x >= 0;

const isGameId = (x: unknown): x is GameId => GAME_IDS.includes(x as GameId);
const isMode = (x: unknown) => x === 'paper' || x === 'standard';
/** A level that exists for this game (1–6 Sudoku, 1–4 Stars and Duo, sizes 1–3 Mines). */
const isLevel = (game: GameId, x: unknown) => Number.isInteger(x) && (x as number) >= 1 && (x as number) < GAMES[game].levels.length;

/** Grid size and puzzle strings that fit the game (SPEC §9). */
function fitsGame(game: GameId, difficulty: unknown, size: unknown, givens: unknown, solution: unknown): boolean {
  if (game === 'sudoku') return size === 9 && isGrid(givens) && isGrid(solution);
  // Stars: the region map (n² letters a–j) and the star's column in each row (n digits).
  if (game === 'stars')
    return Number.isInteger(size) && isRegionMap(givens, size as number) && typeof solution === 'string' && new RegExp(`^[0-9]{${size}}$`).test(solution);
  // Mines: the field as played (w × h of 0/1, the size's number of mines) and the start cell, a safe cell.
  if (game === 'mines') {
    const sz = MINES_SIZES[difficulty as number];
    if (!sz || size !== sz.w || !isMineString(givens, sz.w, sz.h, sz.mines) || typeof solution !== 'string' || !/^[0-9]+$/.test(solution)) return false;
    const start = Number(solution);
    return start < sz.w * sz.h && givens[start] === '0';
  }
  // Duo: printed symbols + clues (n² characters) and the full grid (n² of 1/2).
  return Number.isInteger(size) && isDuoPuzzle(givens, size as number) && isDuoSolution(solution, size as number);
}

/** A checked copy of one game record (only the known fields), or null if anything is wrong. */
function checkGame(g: unknown): GameRecord | null {
  if (!isObj(g) || !isGameId(g.game)) return null;
  const game = g.game;
  const ok =
    typeof g.id === 'string' &&
    g.id.length > 0 &&
    isLevel(game, g.difficulty) &&
    isMode(g.mode) &&
    typeof g.basePuzzleId === 'string' &&
    g.basePuzzleId.startsWith(`${game}-`) &&
    fitsGame(game, g.difficulty, g.size, g.givens, g.solution) &&
    (g.result === 'won' || g.result === 'lost' || g.result === 'gaveUp') &&
    isDate(g.startedAt) &&
    isDate(g.finishedAt) &&
    isCount(g.durationMs) &&
    (g.mistakes === null || isCount(g.mistakes)) &&
    isCount(g.hints) &&
    (g.retryOf === null || typeof g.retryOf === 'string') &&
    isDate(g.updatedAt) &&
    typeof g.deleted === 'boolean';
  if (!ok) return null;
  return {
    id: g.id as string,
    game,
    difficulty: g.difficulty as Difficulty,
    mode: g.mode as GameRecord['mode'],
    basePuzzleId: g.basePuzzleId as string,
    size: g.size as number,
    givens: g.givens as string,
    solution: g.solution as string,
    result: g.result as GameRecord['result'],
    startedAt: g.startedAt as string,
    finishedAt: g.finishedAt as string,
    durationMs: g.durationMs as number,
    mistakes: g.mistakes as number | null,
    hints: g.hints as number,
    retryOf: g.retryOf as string | null,
    updatedAt: g.updatedAt as string,
    deleted: g.deleted as boolean,
  };
}

/** One game's last New game choice, or null if it doesn't fit that game. */
function checkLast(game: GameId, x: unknown): LastChoice | null {
  if (!isObj(x) || !isLevel(game, x.difficulty) || !isMode(x.mode)) return null;
  return { difficulty: x.difficulty as Difficulty, mode: x.mode as LastChoice['mode'] };
}

/** A checked copy of the settings, or null if anything is wrong. */
function checkSettings(s: unknown): Settings | null {
  if (!isObj(s) || !isObj(s.last)) return null;
  const ok =
    (s.theme === 'system' || s.theme === 'light' || s.theme === 'dark') &&
    typeof s.showTimer === 'boolean' &&
    typeof s.highlightSameNumbers === 'boolean' &&
    typeof s.autoRemoveNotes === 'boolean' &&
    typeof s.autoX === 'boolean' &&
    isDate(s.updatedAt);
  if (!ok) return null;
  const last = { ...DEFAULT_SETTINGS.last };
  for (const id of GAME_IDS) {
    // A backup from before a game existed has no choice for it: keep the default.
    if (s.last[id] === undefined) continue;
    const c = checkLast(id, s.last[id]);
    if (!c) return null;
    last[id] = c;
  }
  return {
    ...DEFAULT_SETTINGS,
    theme: s.theme as Settings['theme'],
    showTimer: s.showTimer as boolean,
    highlightSameNumbers: s.highlightSameNumbers as boolean,
    autoRemoveNotes: s.autoRemoveNotes as boolean,
    autoX: s.autoX as boolean,
    last,
    updatedAt: s.updatedAt as string,
  };
}

/**
 * Older formats are upgraded here, one step at a time, before checking (SPEC §11).
 * Format 1 is the first one, so there is nothing to upgrade yet. A future format 2 would add
 * `if (version === 1) { data = upgrade1to2(data); version = 2; }`.
 */
function upgrade(data: Record<string, unknown>, version: number): Record<string, unknown> {
  void version;
  return data;
}

/** Reads and checks a backup file's text. Nothing is accepted unless all of it is valid. */
export function parseBackup(text: string): ParseResult {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'unreadable' };
  }
  if (!isObj(data) || data.app !== BACKUP_APP) return { ok: false, reason: 'unreadable' };
  const version = data.formatVersion;
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) return { ok: false, reason: 'unreadable' };
  if (version > FORMAT_VERSION) return { ok: false, reason: 'tooNew' };

  const d = upgrade(data, version);
  if (!isDate(d.exportedAt) || !Array.isArray(d.games)) return { ok: false, reason: 'unreadable' };
  const settings = checkSettings(d.settings);
  if (!settings) return { ok: false, reason: 'unreadable' };

  // If a game appears twice, keep its newest copy.
  const byId = new Map<string, GameRecord>();
  for (const raw of d.games) {
    const g = checkGame(raw);
    if (!g) return { ok: false, reason: 'unreadable' };
    const prev = byId.get(g.id);
    if (!prev || newer(g.updatedAt, prev.updatedAt)) byId.set(g.id, g);
  }
  return {
    ok: true,
    backup: { app: BACKUP_APP, formatVersion: FORMAT_VERSION, exportedAt: d.exportedAt, games: [...byId.values()], settings },
  };
}

// ---------------------------------------------------------------- merging

/** True if date-time `a` is later than `b`. */
export function newer(a: string, b: string): boolean {
  return Date.parse(a) > Date.parse(b);
}

export interface MergePlan {
  /** In the file, not on this device (and not deleted). */
  added: number;
  /** The file's copy is newer. */
  updated: number;
  /** The file's newer copy is a deleted marker for a game this device still shows. */
  removed: number;
  /** Same, or this device's copy is newer (also hidden deleted markers that change nothing visible). */
  unchanged: number;
  /** The game records to write (the file's copies that win). */
  toWrite: GameRecord[];
  /** The file's settings win (they are newer). */
  settingsFromFile: boolean;
}

/** What a merge would do: per game record and for the settings, the newest `updatedAt` wins (SPEC §11). */
export function planMerge(local: GameRecord[], localSettings: Settings, backup: BackupFile): MergePlan {
  const mine = new Map(local.map((g) => [g.id, g]));
  const plan: MergePlan = { added: 0, updated: 0, removed: 0, unchanged: 0, toWrite: [], settingsFromFile: false };
  for (const f of backup.games) {
    const l = mine.get(f.id);
    if (!l) {
      plan.toWrite.push(f);
      if (f.deleted) plan.unchanged++;
      else plan.added++;
    } else if (newer(f.updatedAt, l.updatedAt)) {
      plan.toWrite.push(f);
      if (f.deleted && !l.deleted) plan.removed++;
      else if (f.deleted && l.deleted) plan.unchanged++;
      else plan.updated++;
    } else {
      plan.unchanged++;
    }
  }
  plan.settingsFromFile = newer(backup.settings.updatedAt, localSettings.updatedAt);
  return plan;
}

/** True when a merge would change nothing at all. */
export function mergeIsEmpty(p: MergePlan): boolean {
  return p.toWrite.length === 0 && !p.settingsFromFile;
}

/** Games a backup shows (deleted markers left out). */
export function visibleCount(games: GameRecord[]): number {
  return games.filter((g) => !g.deleted).length;
}
