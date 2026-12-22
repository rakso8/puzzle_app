// Mines' field bank (SPEC §5A.3, §10). Each size's file becomes its own small chunk, loaded only
// when needed and precached by the service worker for offline play.
// One field per line: the mine map and its good start areas (format in src/mines/field.ts).
// basePuzzleId = "mines-<size>-<line number>" (1-based). Files are append-only.

import type { Difficulty } from '../../game/types';
import { MINES_SIZES, decodeLine, symmetries, transformMines, unmapCell, type BankField } from '../../mines/field';

const loaders = import.meta.glob('./*.txt', { query: '?raw', import: 'default' }) as Record<string, () => Promise<string>>;

const lines = new Map<number, string[]>();
const decoded = new Map<string, BankField | null>();

const puzzleId = (size: Difficulty, index: number) => `mines-${size}-${index + 1}`;

export async function loadMinesSize(size: Difficulty): Promise<string[]> {
  const hit = lines.get(size);
  if (hit) return hit;
  const load = loaders[`./${size}.txt`];
  if (!load) throw new Error(`No Mines bank for size ${size}`);
  // Keep empty or broken lines as placeholders so line numbers (the field ids) never shift.
  const all = (await load()).split(/\r?\n/);
  if (all.length && all[all.length - 1] === '') all.pop();
  lines.set(size, all);
  return all;
}

function fieldAt(size: Difficulty, all: string[], i: number): BankField | null {
  const id = puzzleId(size, i);
  if (!decoded.has(id)) decoded.set(id, decodeLine(all[i], MINES_SIZES[size]));
  return decoded.get(id)!;
}

/**
 * The field for a first tap on `cell` (SPEC §5A.3): among the fields played the fewest times (no
 * repeats until the whole size has been played), one that, turned or mirrored, has a good start
 * exactly there. Returns the field as played (w × h of 0/1).
 */
export async function pickMinesField(size: Difficulty, playCounts: Map<string, number>, cell: number): Promise<{ basePuzzleId: string; givens: string }> {
  const all = await loadMinesSize(size);
  const { w, h } = MINES_SIZES[size];
  // Fields grouped by how often they've been played, fewest first; random order within a group.
  const groups = new Map<number, number[]>();
  all.forEach((_, i) => {
    const k = playCounts.get(puzzleId(size, i)) ?? 0;
    const g = groups.get(k);
    if (g) g.push(i);
    else groups.set(k, [i]);
  });
  for (const k of [...groups.keys()].sort((a, b) => a - b)) {
    const pool = groups.get(k)!;
    for (let j = pool.length - 1; j > 0; j--) {
      const r = Math.floor(Math.random() * (j + 1));
      [pool[j], pool[r]] = [pool[r], pool[j]];
    }
    for (const i of pool) {
      const bf = fieldAt(size, all, i);
      if (!bf) continue;
      const ts = Array.from({ length: symmetries(w, h) }, (_, t) => t).sort(() => Math.random() - 0.5);
      for (const t of ts) {
        // The cell that this turn/mirror puts under the tap must be a good start.
        if (!bf.good[unmapCell(w, h, t, cell)]) continue;
        const mine = transformMines(w, h, bf.field.mine, t);
        return { basePuzzleId: puzzleId(size, i), givens: Array.from(mine, (m) => (m ? '1' : '0')).join('') };
      }
    }
  }
  throw new Error(`No Mines field of size ${size} starts at cell ${cell}`);
}
