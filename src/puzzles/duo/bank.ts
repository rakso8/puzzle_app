// Duo's graded puzzle bank (SPEC §5.3, §10). Each level's file becomes its own small chunk,
// loaded only when needed and precached by the service worker for offline play.
// One puzzle per line: n² characters, the given symbols and = / × clues (src/duo/grid.ts) (Easy 6×6, Medium 6×6, Hard 8×8, Expert 10×10).
// basePuzzleId = "duo-<level>-<line number>" (1-based). Files are append-only.

import type { Difficulty } from '../../game/types';
import { isDuoPuzzle } from '../../duo/grid';

const loaders = import.meta.glob('./*.txt', { query: '?raw', import: 'default' }) as Record<string, () => Promise<string>>;

const cache = new Map<number, string[]>();

/** Grid size per level (SPEC §5.2). */
export const DUO_SIZE: Record<number, number> = { 1: 6, 2: 6, 3: 8, 4: 10 };

const puzzleId = (level: Difficulty, index: number) => `duo-${level}-${index + 1}`;

export async function loadDuoLevel(level: Difficulty): Promise<string[]> {
  const hit = cache.get(level);
  if (hit) return hit;
  const load = loaders[`./${level}.txt`];
  if (!load) throw new Error(`No Duo puzzle bank for level ${level}`);
  // Keep empty or broken lines as placeholders so line numbers (the puzzle ids) never shift.
  const lines = (await load()).split(/\r?\n/);
  if (lines.length && lines[lines.length - 1] === '') lines.pop();
  cache.set(level, lines);
  return lines;
}

/** A bank puzzle played the fewest times: no repeats until the whole level has been played (SPEC §5.3). */
export async function pickDuoPuzzle(level: Difficulty, playCounts: Map<string, number>): Promise<{ basePuzzleId: string; puzzle: string }> {
  const lines = await loadDuoLevel(level);
  const n = DUO_SIZE[level];
  let min = Infinity;
  let pool: number[] = [];
  lines.forEach((line, i) => {
    if (!isDuoPuzzle(line, n)) return;
    const k = playCounts.get(puzzleId(level, i)) ?? 0;
    if (k < min) {
      min = k;
      pool = [i];
    } else if (k === min) pool.push(i);
  });
  if (!pool.length) throw new Error(`Duo puzzle bank for level ${level} is empty`);
  const i = pool[Math.floor(Math.random() * pool.length)];
  return { basePuzzleId: puzzleId(level, i), puzzle: lines[i] };
}
