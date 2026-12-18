// Backup files (SPEC §9): building the file and handing it to the share sheet or a download.
// No database access here: the data comes from repo.ts.

import type { GameRecord, Settings } from '../game/types';
import { readBackupData, setLastBackupAt } from './repo';

export const BACKUP_APP = 'sudoku';
/** The newest backup format this version of the app can read and writes. */
export const FORMAT_VERSION = 1;

export interface BackupFile {
  app: typeof BACKUP_APP;
  formatVersion: number;
  exportedAt: string;
  games: GameRecord[];
  settings: Settings;
}

/** `sudoku-YYYY-MM-DD.backup.json`, using the local date. */
export function backupFileName(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `sudoku-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}.backup.json`;
}

/** Builds the backup file from the database (finished games + settings; never the active game). */
export async function buildBackup(): Promise<File> {
  const { games, settings } = await readBackupData();
  const now = new Date();
  const data: BackupFile = { app: BACKUP_APP, formatVersion: FORMAT_VERSION, exportedAt: now.toISOString(), games, settings };
  return new File([JSON.stringify(data, null, 1)], backupFileName(now), { type: 'application/json' });
}

/**
 * - `saved`: shared (iPhone share sheet finished) or downloaded (PC); `lastBackupAt` is recorded.
 * - `cancelled`: the share sheet was closed without saving; nothing recorded.
 * - `needsTap`: the phone wants a fresh tap before it opens the share sheet (call `saveBackup` again from a button).
 */
export type SaveOutcome = 'saved' | 'cancelled' | 'needsTap';

/** Phones and tablets use the share sheet; computers download the file. */
function pickShareFile(file: File): File | null {
  if (!matchMedia('(pointer: coarse)').matches || !navigator.canShare) return null;
  if (navigator.canShare({ files: [file] })) return file;
  // Some browsers only share a few file types: offer the same JSON as plain text, keeping the name.
  const asText = new File([file], file.name, { type: 'text/plain' });
  return navigator.canShare({ files: [asText] }) ? asText : null;
}

function download(file: File) {
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Hands a built backup to the share sheet (phone) or downloads it (PC), and records the backup time. */
export async function saveBackup(file: File): Promise<SaveOutcome> {
  const shareFile = pickShareFile(file);
  if (shareFile) {
    try {
      await navigator.share({ files: [shareFile] });
    } catch (e) {
      const name = (e as Error)?.name;
      if (name === 'AbortError') return 'cancelled';
      if (name === 'NotAllowedError') return 'needsTap';
      // Share sheet not usable after all: fall back to a download.
      download(file);
    }
  } else {
    download(file);
  }
  await setLastBackupAt(new Date().toISOString());
  return 'saved';
}

/** "Never", "Today, 21:40", "Yesterday, 09:12", "18 Dec 2026". */
export function formatBackupDate(iso: string | undefined): string {
  if (!iso) return 'Never';
  const d = new Date(iso);
  const today = new Date();
  const start = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((start(today) - start(d)) / 86400000);
  const time = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  if (diff === 0) return `Today, ${time}`;
  if (diff === 1) return `Yesterday, ${time}`;
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}
