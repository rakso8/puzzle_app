// Fast brute-force solver (bitmasks + "fewest options first").
// Used to check that a puzzle has exactly one solution, to work out the
// solution when a game starts, and by the generator to make full grids.

import { ALL, POP, boxOf, colOf, rowOf } from './grid';

const ROW = Array.from({ length: 81 }, (_, i) => rowOf(i));
const COL = Array.from({ length: 81 }, (_, i) => colOf(i));
const BOX = Array.from({ length: 81 }, (_, i) => boxOf(i));

/**
 * Counts solutions up to `limit`. If `out` is given, the first solution found is copied into it.
 * `order` (optional) shuffles digit order, used to make random full grids.
 */
export function countSolutions(
  grid: ArrayLike<number>,
  limit = 2,
  out?: number[],
  order?: number[],
): number {
  const v = new Int8Array(81);
  const rowM = new Int16Array(9);
  const colM = new Int16Array(9);
  const boxM = new Int16Array(9);
  for (let i = 0; i < 81; i++) {
    const d = grid[i];
    if (!d) continue;
    const b = 1 << (d - 1);
    if ((rowM[ROW[i]] | colM[COL[i]] | boxM[BOX[i]]) & b) return 0; // clash in the givens
    v[i] = d;
    rowM[ROW[i]] |= b;
    colM[COL[i]] |= b;
    boxM[BOX[i]] |= b;
  }
  const digits = order ?? [1, 2, 3, 4, 5, 6, 7, 8, 9];
  let count = 0;

  const rec = (): boolean => {
    let best = -1;
    let bestMask = 0;
    let bestCount = 10;
    for (let i = 0; i < 81; i++) {
      if (v[i]) continue;
      const m = ~(rowM[ROW[i]] | colM[COL[i]] | boxM[BOX[i]]) & ALL;
      const c = POP[m];
      if (c === 0) return false;
      if (c < bestCount) {
        best = i;
        bestMask = m;
        bestCount = c;
        if (c === 1) break;
      }
    }
    if (best === -1) {
      count++;
      if (out && count === 1) for (let i = 0; i < 81; i++) out[i] = v[i];
      return count >= limit;
    }
    const r = ROW[best];
    const c = COL[best];
    const bx = BOX[best];
    for (const d of digits) {
      const b = 1 << (d - 1);
      if (!(bestMask & b)) continue;
      v[best] = d;
      rowM[r] |= b;
      colM[c] |= b;
      boxM[bx] |= b;
      if (rec()) return true;
      rowM[r] &= ~b;
      colM[c] &= ~b;
      boxM[bx] &= ~b;
    }
    v[best] = 0;
    return false;
  };

  rec();
  return count;
}

/** The unique solution, or null if there is none or more than one. */
export function solveUnique(grid: ArrayLike<number>): number[] | null {
  const out = new Array<number>(81).fill(0);
  return countSolutions(grid, 2, out) === 1 ? out : null;
}

/** A random complete, valid grid. */
export function randomFullGrid(rand: () => number = Math.random): number[] {
  const shuffled = () => {
    const a = [1, 2, 3, 4, 5, 6, 7, 8, 9];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  // The three boxes on the diagonal don't touch each other, so fill them at random,
  // then complete the grid with a shuffled digit order.
  const g = new Array<number>(81).fill(0);
  for (const b of [0, 4, 8]) {
    const ds = shuffled();
    const r0 = ((b / 3) | 0) * 3;
    const c0 = (b % 3) * 3;
    for (let k = 0; k < 9; k++) g[(r0 + ((k / 3) | 0)) * 9 + c0 + (k % 3)] = ds[k];
  }
  const out = new Array<number>(81).fill(0);
  countSolutions(g, 1, out, shuffled());
  return out;
}
