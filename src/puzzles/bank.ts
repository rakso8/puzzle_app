// The graded puzzle bank (SPEC §3.2, §8). Each level's file becomes its own small chunk,
// loaded only when needed and precached by the service worker for offline play.
// basePuzzleId = "<level>-<line number>" (1-based). Files are append-only.

import type { Difficulty } from '../game/types';

const loaders = import.meta.glob('./*.txt', { query: '?raw', import: 'default' }) as Record<
  string,
  () => Promise<string>
>;

const cache = new Map<number, string[]>();

export async function loadLevel(level: Difficulty): Promise<string[]> {
  const hit = cache.get(level);
  if (hit) return hit;
  const load = loaders[`./${level}.txt`];
  if (!load) throw new Error(`No puzzle bank for level ${level}`);
  const lines = (await load()).split(/\r?\n/).filter((l) => l.length === 81);
  cache.set(level, lines);
  return lines;
}

/**
 * Picks a bank puzzle that has been played the fewest times: no repeats until every
 * puzzle of the level has been played, then round two, and so on.
 */
export async function pickPuzzle(
  level: Difficulty,
  playCounts: Map<string, number>,
): Promise<{ basePuzzleId: string; givens: string }> {
  const lines = await loadLevel(level);
  let min = Infinity;
  let pool: number[] = [];
  lines.forEach((_, i) => {
    const n = playCounts.get(`${level}-${i + 1}`) ?? 0;
    if (n < min) {
      min = n;
      pool = [i];
    } else if (n === min) pool.push(i);
  });
  const i = pool[Math.floor(Math.random() * pool.length)];
  return { basePuzzleId: `${level}-${i + 1}`, givens: lines[i] };
}
