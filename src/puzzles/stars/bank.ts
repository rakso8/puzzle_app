// Stars' graded puzzle bank (SPEC §4.3, §10). Each level's file becomes its own small chunk,
// loaded only when needed and precached by the service worker for offline play.
// One puzzle per line: the region map, n² letters a–j row by row (Easy 7×7 … Expert 10×10).
// basePuzzleId = "stars-<level>-<line number>" (1-based). Files are append-only.

import type { Difficulty } from '../../game/types';
import { isRegionMap } from '../../stars/grid';

const loaders = import.meta.glob('./*.txt', { query: '?raw', import: 'default' }) as Record<string, () => Promise<string>>;

const cache = new Map<number, string[]>();

/** Grid size per level (SPEC §4.2). */
export const STARS_SIZE: Record<number, number> = { 1: 7, 2: 8, 3: 9, 4: 10 };

const puzzleId = (level: Difficulty, index: number) => `stars-${level}-${index + 1}`;

export async function loadStarsLevel(level: Difficulty): Promise<string[]> {
  const hit = cache.get(level);
  if (hit) return hit;
  const load = loaders[`./${level}.txt`];
  if (!load) throw new Error(`No Stars puzzle bank for level ${level}`);
  // Keep empty or broken lines as placeholders so line numbers (the puzzle ids) never shift.
  const lines = (await load()).split(/\r?\n/);
  if (lines.length && lines[lines.length - 1] === '') lines.pop();
  cache.set(level, lines);
  return lines;
}

/** A bank puzzle played the fewest times: no repeats until the whole level has been played (SPEC §4.3). */
export async function pickStarsPuzzle(level: Difficulty, playCounts: Map<string, number>): Promise<{ basePuzzleId: string; regions: string }> {
  const lines = await loadStarsLevel(level);
  const n = STARS_SIZE[level];
  let min = Infinity;
  let pool: number[] = [];
  lines.forEach((line, i) => {
    if (!isRegionMap(line, n)) return;
    const k = playCounts.get(puzzleId(level, i)) ?? 0;
    if (k < min) {
      min = k;
      pool = [i];
    } else if (k === min) pool.push(i);
  });
  if (!pool.length) throw new Error(`Stars puzzle bank for level ${level} is empty`);
  const i = pool[Math.floor(Math.random() * pool.length)];
  return { basePuzzleId: puzzleId(level, i), regions: lines[i] };
}
