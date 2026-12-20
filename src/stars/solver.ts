// Stars: brute-force solving, for checking that a puzzle has exactly one solution (SPEC §4.1).
// Row by row: one star per row, in a free column and a free region, not touching the star above.

import type { StarsPuzzle } from './grid';

/**
 * All solutions up to `limit`, each as the star's column per row. `allowed` (optional) marks the
 * cells that may still hold a star (used by the game to check a position).
 */
export function findSolutions(p: StarsPuzzle, limit = 2, allowed?: ArrayLike<number>): number[][] {
  const { n, region } = p;
  const out: number[][] = [];
  const cols = new Array<number>(n).fill(-1);
  const rec = (r: number, usedC: number, usedR: number) => {
    if (out.length >= limit) return;
    if (r === n) {
      out.push(cols.slice());
      return;
    }
    const prev = r > 0 ? cols[r - 1] : -10;
    for (let c = 0; c < n; c++) {
      if (usedC & (1 << c)) continue;
      if (c >= prev - 1 && c <= prev + 1) continue;
      const i = r * n + c;
      if (allowed && !allowed[i]) continue;
      const g = 1 << region[i];
      if (usedR & g) continue;
      cols[r] = c;
      rec(r + 1, usedC | (1 << c), usedR | g);
      if (out.length >= limit) return;
    }
  };
  rec(0, 0, 0);
  return out;
}

export function countSolutions(p: StarsPuzzle, limit = 2): number {
  return findSolutions(p, limit).length;
}

/** The star cells of the one solution, or null if there are none or several. */
export function solveUnique(p: StarsPuzzle): number[] | null {
  const s = findSolutions(p, 2);
  if (s.length !== 1) return null;
  return s[0].map((c, r) => r * p.n + c);
}
