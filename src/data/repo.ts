// The ONLY place that talks to the database (SPEC §7). Everything else calls these functions.
//
// Upgrade rule: schema changes only via a new db.version(n).stores(...).upgrade(...) step
// that keeps existing data. Never delete or recreate the database.

import Dexie, { type Table } from 'dexie';
import {
  DEFAULT_SETTINGS,
  type ActiveGame,
  type Difficulty,
  type GameRecord,
  type Mode,
  type Result,
  type Settings,
} from '../game/types';
import { planMerge, type BackupFile, type MergePlan } from './backupFormat';

interface MetaRow {
  key: string;
  value: unknown;
}

class SudokuDB extends Dexie {
  games!: Table<GameRecord, string>;
  activeGame!: Table<ActiveGame, string>;
  settings!: Table<Settings, string>;
  meta!: Table<MetaRow, string>;

  constructor() {
    super('sudoku');
    // Version 1 — the full layout from SPEC §7.
    this.version(1).stores({
      games: 'id, difficulty, mode, result, finishedAt, basePuzzleId, updatedAt',
      activeGame: 'id',
      settings: 'id',
      meta: 'key',
    });
  }
}

const db = new SudokuDB();
const now = () => new Date().toISOString();

/**
 * A deleted marker for a game, stamped later than both now and the game's own `updatedAt`
 * (which may be in the future if another device's clock runs fast), so the marker always wins a merge.
 */
function deletedMarker(g: GameRecord, t: string): GameRecord {
  const stamp = Math.max(Date.parse(t), Date.parse(g.updatedAt) + 1);
  return { ...g, deleted: true, updatedAt: new Date(stamp).toISOString() };
}

/** Ask the browser not to evict our data under storage pressure (best effort). */
export async function requestPersistentStorage(): Promise<void> {
  try {
    if (navigator.storage?.persist && !(await navigator.storage.persisted())) await navigator.storage.persist();
  } catch {
    /* not supported: fine */
  }
}

// ---------------------------------------------------------------- settings

export async function loadSettings(): Promise<Settings> {
  const s = await db.settings.get('settings');
  return { ...DEFAULT_SETTINGS, ...s };
}

export async function saveSettings(patch: Partial<Omit<Settings, 'id' | 'updatedAt'>>): Promise<Settings> {
  return db.transaction('rw', db.settings, async () => {
    const cur = await loadSettings();
    const next: Settings = { ...cur, ...patch, id: 'settings', updatedAt: now() };
    await db.settings.put(next);
    return next;
  });
}

// ---------------------------------------------------------------- active game

export async function loadActiveGame(): Promise<ActiveGame | undefined> {
  return db.activeGame.get('current');
}

export async function saveActiveGame(game: ActiveGame): Promise<void> {
  await db.activeGame.put({ ...game, id: 'current', updatedAt: now() });
}

/** Ends the active game: records it in `games` and clears `activeGame`, in one transaction. */
export async function finishActiveGame(game: ActiveGame, result: Result): Promise<GameRecord> {
  const t = now();
  const record: GameRecord = {
    id: game.gameId,
    difficulty: game.difficulty,
    mode: game.mode,
    basePuzzleId: game.basePuzzleId,
    givens: game.givens,
    solution: game.solution,
    result,
    startedAt: game.startedAt,
    finishedAt: t,
    durationMs: Math.round(game.elapsedMs),
    mistakes: game.mode === 'standard' ? game.mistakes : null,
    hints: game.hints,
    retryOf: game.retryOf,
    updatedAt: t,
    deleted: false,
  };
  await db.transaction('rw', db.games, db.activeGame, async () => {
    await db.games.put(record);
    await db.activeGame.delete('current');
  });
  return record;
}

// ---------------------------------------------------------------- finished games

/** All finished games, newest first (deleted markers left out). */
export async function listFinishedGames(): Promise<GameRecord[]> {
  const all = await db.games.orderBy('finishedAt').reverse().toArray();
  return all.filter((g) => !g.deleted);
}

/** How many times each bank puzzle of a level has been played (finished games + the active one). */
export async function playCounts(difficulty: Difficulty): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  const games = await db.games.where('difficulty').equals(difficulty).toArray();
  for (const g of games) if (!g.deleted) counts.set(g.basePuzzleId, (counts.get(g.basePuzzleId) ?? 0) + 1);
  const active = await loadActiveGame();
  if (active && active.difficulty === difficulty)
    counts.set(active.basePuzzleId, (counts.get(active.basePuzzleId) ?? 0) + 1);
  return counts;
}

export interface ModeStats {
  /** Best time among won games, not counting `excludeId`. */
  previousBestMs: number | null;
  averageMs: number | null;
  /** Consecutive wins up to the latest finished game. */
  streak: number;
}

/** Numbers for the win screen, for one difficulty + mode (SPEC §3.6, §4). */
export async function modeStats(difficulty: Difficulty, mode: Mode, excludeId?: string): Promise<ModeStats> {
  const games = (await db.games.where('difficulty').equals(difficulty).toArray())
    .filter((g) => !g.deleted && g.mode === mode)
    .sort((a, b) => a.finishedAt.localeCompare(b.finishedAt));
  const won = games.filter((g) => g.result === 'won');
  const others = won.filter((g) => g.id !== excludeId);
  const previousBestMs = others.length ? Math.min(...others.map((g) => g.durationMs)) : null;
  const averageMs = won.length ? won.reduce((s, g) => s + g.durationMs, 0) / won.length : null;
  let streak = 0;
  for (let i = games.length - 1; i >= 0 && games[i].result === 'won'; i--) streak++;
  return { previousBestMs, averageMs, streak };
}

// ---------------------------------------------------------------- backup (SPEC §9)

/** Everything that goes into a backup: all finished games (deleted markers included) and settings. Read-only. */
export async function readBackupData(): Promise<{ games: GameRecord[]; settings: Settings }> {
  return db.transaction('r', db.games, db.settings, async () => ({
    games: await db.games.toArray(),
    settings: await loadSettings(),
  }));
}

/** When the last backup was saved on this device (ISO date-time), if ever. */
export async function getLastBackupAt(): Promise<string | undefined> {
  return getMeta<string>('lastBackupAt');
}

export async function setLastBackupAt(at: string): Promise<void> {
  await setMeta('lastBackupAt', at);
}

/** What merging this backup would do (for the Import preview). Read-only. */
export async function previewMerge(backup: BackupFile): Promise<MergePlan> {
  const { games, settings } = await readBackupData();
  return planMerge(games, settings, backup);
}

/**
 * Merge import: per game and for the settings, the newest `updatedAt` wins (SPEC §9).
 * The plan is worked out again inside the transaction, so it matches the data it writes.
 * The active game is never touched.
 */
export async function mergeBackup(backup: BackupFile): Promise<MergePlan> {
  return db.transaction('rw', db.games, db.settings, async () => {
    const plan = planMerge(await db.games.toArray(), await loadSettings(), backup);
    if (plan.toWrite.length) await db.games.bulkPut(plan.toWrite);
    if (plan.settingsFromFile) await db.settings.put({ ...backup.settings, id: 'settings' });
    return plan;
  });
}

/**
 * Replace all: games and settings become the file's (SPEC §9). This device's games that are not
 * in the file are not erased: they get deleted markers with a new `updatedAt`, so a later merge of
 * an older backup can't bring them back. The active game is never touched.
 */
export async function replaceAllFromBackup(backup: BackupFile): Promise<void> {
  const t = now();
  await db.transaction('rw', db.games, db.settings, async () => {
    const inFile = new Set(backup.games.map((g) => g.id));
    const hide = (await db.games.toArray()).filter((g) => !inFile.has(g.id) && !g.deleted).map((g) => deletedMarker(g, t));
    await db.games.bulkPut([...hide, ...backup.games]);
    await db.settings.put({ ...backup.settings, id: 'settings' });
  });
}

/**
 * Delete all games (SPEC §9): every finished game gets a deleted marker and a new `updatedAt`,
 * and the game in progress is cleared. Settings are kept. Nothing is hard-deleted.
 */
export async function deleteAllGames(): Promise<void> {
  const t = now();
  await db.transaction('rw', db.games, db.activeGame, async () => {
    const hide = (await db.games.toArray()).filter((g) => !g.deleted).map((g) => deletedMarker(g, t));
    if (hide.length) await db.games.bulkPut(hide);
    await db.activeGame.delete('current');
  });
}

/** How many finished games this device shows (deleted markers left out). */
export async function countFinishedGames(): Promise<number> {
  return db.games.filter((g) => !g.deleted).count();
}

// ---------------------------------------------------------------- meta (device-only key/value)

export async function getMeta<T>(key: string): Promise<T | undefined> {
  return (await db.meta.get(key))?.value as T | undefined;
}

export async function setMeta(key: string, value: unknown): Promise<void> {
  await db.meta.put({ key, value });
}
