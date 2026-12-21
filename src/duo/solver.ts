// Duo: brute-force solving, for checking that a puzzle has exactly one solution (SPEC §5.1).
// Row by row: each row is one of the few valid line patterns (src/duo/grid.ts) that fits the
// row's known symbols and its = / × clues; the columns are checked as rows are added (no three
// in a column, never more than half of one symbol, the clues between two rows).

import { DOT, TRI, linePatterns, patValue, type DuoPuzzle } from './grid';

export type Rnd = () => number;

/**
 * Solutions up to `limit`, each as n² values (1 ●, 2 ▲). `known` (optional) gives the symbols
 * already fixed per cell (0 = free); by default the puzzle's printed symbols. With `rnd` the
 * patterns are tried in a random order (used to make random solutions).
 */
export function findDuoSolutions(p: DuoPuzzle, limit = 2, known: ArrayLike<number> = p.givens, rnd?: Rnd): number[][] {
  const { n } = p;
  const full = (1 << n) - 1;
  const half = n / 2;
  const pats = linePatterns(n);
  // Per row: masks of the clues inside it (bit c = pair (c, c+1)); per row r: clues down to row r+1.
  const eqH = new Array<number>(n).fill(0),
    xH = new Array<number>(n).fill(0),
    eqV = new Array<number>(n).fill(0),
    xV = new Array<number>(n).fill(0);
  for (const cl of p.clues) {
    const r = Math.floor(cl.a / n),
      c = cl.a % n;
    if (cl.b === cl.a + 1) {
      if (cl.same) eqH[r] |= 1 << c;
      else xH[r] |= 1 << c;
    } else if (cl.same) eqV[r] |= 1 << c;
    else xV[r] |= 1 << c;
  }
  const cand: number[][] = [];
  for (let r = 0; r < n; r++) {
    let mask = 0,
      val = 0;
    for (let c = 0; c < n; c++) {
      const v = known[r * n + c];
      if (v === DOT || v === TRI) {
        mask |= 1 << c;
        if (v === TRI) val |= 1 << c;
      }
    }
    let list = pats.filter((m) => {
      if ((m & mask) !== val) return false;
      const d = m ^ (m >> 1);
      return (d & eqH[r]) === 0 && (~d & xH[r]) === 0;
    });
    if (rnd) {
      list = list.slice();
      for (let i = list.length - 1; i > 0; i--) {
        const j = Math.floor(rnd() * (i + 1));
        [list[i], list[j]] = [list[j], list[i]];
      }
    }
    if (!list.length) return [];
    cand.push(list);
  }

  const out: number[][] = [];
  const rows = new Array<number>(n).fill(0);
  const ones = new Array<number>(n).fill(0);
  const rec = (r: number) => {
    if (r === n) {
      const sol: number[] = [];
      for (let rr = 0; rr < n; rr++) for (let c = 0; c < n; c++) sol.push(patValue(rows[rr], c));
      out.push(sol);
      return;
    }
    const a = r >= 2 ? rows[r - 2] : -1,
      b = r >= 1 ? rows[r - 1] : -1;
    for (const m of cand[r]) {
      if (r >= 1) {
        const d = m ^ b;
        if (d & eqV[r - 1] || ~d & xV[r - 1] & full) continue;
      }
      if (r >= 2 && ((a & b & m) | (~a & ~b & ~m & full))) continue;
      let ok = true;
      for (let c = 0; c < n; c++) {
        const o = ones[c] + ((m >> c) & 1);
        if (o > half || r + 1 - o > half) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;
      for (let c = 0; c < n; c++) ones[c] += (m >> c) & 1;
      rows[r] = m;
      rec(r + 1);
      for (let c = 0; c < n; c++) ones[c] -= (m >> c) & 1;
      if (out.length >= limit) return;
    }
  };
  rec(0);
  return out;
}

export function countDuoSolutions(p: DuoPuzzle, limit = 2, known?: ArrayLike<number>): number {
  return findDuoSolutions(p, limit, known).length;
}

/** The one solution (n² values), or null if there are none or several. */
export function solveDuoUnique(p: DuoPuzzle): number[] | null {
  const s = findDuoSolutions(p, 2);
  return s.length === 1 ? s[0] : null;
}
