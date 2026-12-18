// Backup file format (SPEC §9): checking a file, upgrading old formats, planning a merge.
// Pure functions only: no database access (repo.ts does the reading and writing).

import { DEFAULT_SETTINGS, type GameRecord, type Settings } from '../game/types';

export const BACKUP_APP = 'sudoku';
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

/** A checked copy of one game (only the known fields), or null if anything is wrong. */
function checkGame(g: unknown): GameRecord | null {
  if (!isObj(g)) return null;
  const ok =
    typeof g.id === 'string' &&
    g.id.length > 0 &&
    [1, 2, 3, 4, 5, 6].includes(g.difficulty as number) &&
    (g.mode === 'paper' || g.mode === 'standard') &&
    typeof g.basePuzzleId === 'string' &&
    isGrid(g.givens) &&
    isGrid(g.solution) &&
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
    difficulty: g.difficulty as GameRecord['difficulty'],
    mode: g.mode as GameRecord['mode'],
    basePuzzleId: g.basePuzzleId as string,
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

/** A checked copy of the settings, or null if anything is wrong. */
function checkSettings(s: unknown): Settings | null {
  if (!isObj(s)) return null;
  const ok =
    typeof s.highlightSameNumbers === 'boolean' &&
    typeof s.autoRemoveNotes === 'boolean' &&
    typeof s.showTimer === 'boolean' &&
    (s.theme === 'system' || s.theme === 'light' || s.theme === 'dark') &&
    [1, 2, 3, 4, 5, 6].includes(s.lastDifficulty as number) &&
    (s.lastMode === 'paper' || s.lastMode === 'standard') &&
    isDate(s.updatedAt);
  if (!ok) return null;
  return {
    ...DEFAULT_SETTINGS,
    highlightSameNumbers: s.highlightSameNumbers as boolean,
    autoRemoveNotes: s.autoRemoveNotes as boolean,
    showTimer: s.showTimer as boolean,
    theme: s.theme as Settings['theme'],
    lastDifficulty: s.lastDifficulty as Settings['lastDifficulty'],
    lastMode: s.lastMode as Settings['lastMode'],
    updatedAt: s.updatedAt as string,
  };
}

/**
 * Older formats are upgraded here, one step at a time, before checking (SPEC §9).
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

/** What a merge would do: per game and for the settings, the newest `updatedAt` wins (SPEC §9). */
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
