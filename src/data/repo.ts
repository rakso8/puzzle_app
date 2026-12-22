// The ONLY place that talks to the database (SPEC §9). Everything else calls these functions.
//
// Database `puzzles`, fresh in Stage 5 (one-time exception, SPEC §2): the Sudoku-only app's
// database `sudoku` is never opened, read or migrated; it is simply left alone.
//
// Upgrade rule: schema changes only via a new db.version(n).stores(...).upgrade(...) step
// that keeps existing data. Never delete or recreate the database.

import Dexie, { type Table } from 'dexie';
import {
  DEFAULT_SETTINGS,
  GAME_IDS,
  type ActiveGame,
  type Difficulty,
  type GameId,
  type GameRecord,
  type LastChoice,
  type Mode,
  type Result,
  type Settings,
} from '../game/types';
import { planMerge, type BackupFile, type MergePlan } from './backupFormat';
import { computeStats, filterGames } from './stats';

interface MetaRow {
  key: string;
  value: unknown;
}

class PuzzlesDB extends Dexie {
  games!: Table<GameRecord, string>;
  activeGame!: Table<ActiveGame, string>;
  settings!: Table<Settings, string>;
  meta!: Table<MetaRow, string>;

  constructor() {
    super('puzzles');
    // Version 1 — the full layout for three games from SPEC §9.
    this.version(1).stores({
      games: 'id, game, [game+difficulty], mode, result, finishedAt, basePuzzleId, updatedAt',
      activeGame: 'id', // one record per game: 'sudoku' | 'stars' | 'duo' | 'mines'
      settings: 'id',
      meta: 'key',
    });
  }
}

const db = new PuzzlesDB();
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

/** The stored settings with defaults filled in (also for per-game choices added later). */
function withDefaults(s: Partial<Settings> | undefined): Settings {
  return { ...DEFAULT_SETTINGS, ...s, last: { ...DEFAULT_SETTINGS.last, ...s?.last } };
}

export async function loadSettings(): Promise<Settings> {
  return withDefaults(await db.settings.get('settings'));
}

export async function saveSettings(patch: Partial<Omit<Settings, 'id' | 'updatedAt'>>): Promise<Settings> {
  return db.transaction('rw', db.settings, async () => {
    const cur = await loadSettings();
    const next: Settings = { ...cur, ...patch, id: 'settings', updatedAt: now() };
    await db.settings.put(next);
    return next;
  });
}

/** Remembers a game's New game choice (level and/or mode), keeping the other games' choices. */
export async function saveLastChoice(game: GameId, patch: Partial<LastChoice>): Promise<Settings> {
  return db.transaction('rw', db.settings, async () => {
    const cur = await loadSettings();
    const next: Settings = { ...cur, last: { ...cur.last, [game]: { ...cur.last[game], ...patch } }, updatedAt: now() };
    await db.settings.put(next);
    return next;
  });
}

// ---------------------------------------------------------------- games in progress (one per game)

export async function loadActiveGame(game: GameId = 'sudoku'): Promise<ActiveGame | undefined> {
  return db.activeGame.get(game);
}

/** Every game's game in progress (for the start screen). */
export async function loadActiveGames(): Promise<Partial<Record<GameId, ActiveGame>>> {
  const rows = await db.activeGame.toArray();
  const out: Partial<Record<GameId, ActiveGame>> = {};
  for (const r of rows) if (GAME_IDS.includes(r.id as GameId)) out[r.id as GameId] = r;
  return out;
}

export async function saveActiveGame(game: ActiveGame): Promise<void> {
  await db.activeGame.put({ ...game, id: game.game, updatedAt: now() } as ActiveGame);
}

/** Drops a game in progress without recording it (a Mines game left before its first tap has nothing to record). */
export async function clearActiveGame(game: GameId): Promise<void> {
  await db.activeGame.delete(game);
}

/** Ends a game in progress: records it in `games` and clears that game's `activeGame`, in one transaction. */
export async function finishActiveGame(game: ActiveGame, result: Result): Promise<GameRecord> {
  const t = now();
  const record: GameRecord = {
    id: game.gameId,
    game: game.game,
    difficulty: game.difficulty,
    mode: game.mode,
    basePuzzleId: game.basePuzzleId,
    size: game.size,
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
    await db.activeGame.delete(game.game);
  });
  return record;
}

// ---------------------------------------------------------------- finished games

/** All finished games of every game, newest first (deleted markers left out). */
export async function listFinishedGames(): Promise<GameRecord[]> {
  const all = await db.games.orderBy('finishedAt').reverse().toArray();
  return all.filter((g) => !g.deleted);
}

/** How many times each bank puzzle of one game's level has been played (finished games + that game's active one). */
export async function playCounts(game: GameId, difficulty: Difficulty): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  const games = await db.games.where('[game+difficulty]').equals([game, difficulty]).toArray();
  for (const g of games) if (!g.deleted) counts.set(g.basePuzzleId, (counts.get(g.basePuzzleId) ?? 0) + 1);
  const active = await loadActiveGame(game);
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

/** Numbers for the win screen, for one game + level + mode (SPEC §3.6, §6). */
export async function modeStats(game: GameId, difficulty: Difficulty, mode: Mode, excludeId?: string): Promise<ModeStats> {
  // Same maths as the Statistics page (src/data/stats.ts), so the two always agree.
  const rows = await db.games.where('[game+difficulty]').equals([game, difficulty]).toArray();
  const games = filterGames(rows, game, difficulty, mode);
  const all = computeStats(games);
  const previous = computeStats(games.filter((g) => g.id !== excludeId));
  return { previousBestMs: previous.best?.durationMs ?? null, averageMs: all.averageMs, streak: all.currentStreak };
}

// ---------------------------------------------------------------- backup (SPEC §11)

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
 * Merge import: per game record and for the settings, the newest `updatedAt` wins (SPEC §11).
 * The plan is worked out again inside the transaction, so it matches the data it writes.
 * Games in progress are never touched.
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
 * Replace all: games and settings become the file's (SPEC §11). This device's games that are not
 * in the file are not erased: they get deleted markers with a new `updatedAt`, so a later merge of
 * an older backup can't bring them back. Games in progress are never touched.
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
 * Delete games (SPEC §11): one game's finished games (or every game's, with 'all') get deleted
 * markers and a new `updatedAt`, and that game's game in progress is cleared. Settings are kept.
 * Nothing is hard-deleted. Returns how many finished games were deleted.
 */
export async function deleteGames(which: GameId | 'all'): Promise<number> {
  const t = now();
  const ids = which === 'all' ? GAME_IDS : [which];
  return db.transaction('rw', db.games, db.activeGame, async () => {
    const hide = (await db.games.toArray()).filter((g) => !g.deleted && ids.includes(g.game)).map((g) => deletedMarker(g, t));
    if (hide.length) await db.games.bulkPut(hide);
    await db.activeGame.bulkDelete(ids);
    return hide.length;
  });
}

export interface GameCounts {
  /** Finished games this device shows (deleted markers left out). */
  finished: number;
  /** A game in progress exists. */
  active: boolean;
}

/** Per game: finished games and whether one is in progress (for the Delete games sheet). */
export async function countGames(): Promise<Record<GameId, GameCounts>> {
  const [games, active] = await Promise.all([db.games.filter((g) => !g.deleted).toArray(), db.activeGame.toArray()]);
  const out = {} as Record<GameId, GameCounts>;
  for (const id of GAME_IDS)
    out[id] = { finished: games.filter((g) => g.game === id).length, active: active.some((a) => a.id === id) };
  return out;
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
