// Duo: turns a bank puzzle into a fresh-looking one with the same difficulty (SPEC §5.3): one of
// the 8 rotations/mirrors of the square, and the two symbols swapped at random.

import { decodeDuo, encodeDuo, other } from './grid';

/** Where cell (r, c) goes under symmetry t (0–7): bit 4 = transpose, bit 1 = flip rows, bit 2 = flip columns. */
function mapCell(n: number, t: number, i: number): number {
  let r = Math.floor(i / n),
    c = i % n;
  if (t & 4) [r, c] = [c, r];
  if (t & 1) r = n - 1 - r;
  if (t & 2) c = n - 1 - c;
  return r * n + c;
}

/** The puzzle under symmetry t, with the symbols swapped if `swap`. */
export function transformDuo(s: string, t: number, swap: boolean): string {
  const { n, givens, clues } = decodeDuo(s);
  const g = new Array<number>(n * n).fill(0);
  givens.forEach((v, i) => (g[mapCell(n, t, i)] = v && swap ? other(v) : v));
  return encodeDuo(
    n,
    g,
    clues.map((c) => ({ a: mapCell(n, t, c.a), b: mapCell(n, t, c.b), same: c.same })),
  );
}

/** A solution string (n² of '1'/'2') under the same change. */
export function transformSolution(sol: string, t: number, swap: boolean): string {
  const n = Math.round(Math.sqrt(sol.length));
  const out = new Array<string>(n * n);
  for (let i = 0; i < n * n; i++) out[mapCell(n, t, i)] = swap ? String(other(+sol[i])) : sol[i];
  return out.join('');
}

/** The same puzzle under any rotation/mirror or symbol swap gets the same key (no puzzle twice in the bank). */
export function duoKey(s: string): string {
  let best = '';
  for (let t = 0; t < 8; t++)
    for (const swap of [false, true]) {
      const x = transformDuo(s, t, swap);
      if (!best || x < best) best = x;
    }
  return best;
}

export function shuffleDuo(s: string, rand: () => number = Math.random): string {
  return transformDuo(s, Math.floor(rand() * 8), rand() < 0.5);
}
