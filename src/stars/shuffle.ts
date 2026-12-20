// Stars: turns a bank puzzle into a fresh-looking one with the same difficulty (SPEC §4.3):
// one of the 8 rotations/mirrors of the square, and new region tints (the letters are dealt
// out again from all ten, so a 7×7 doesn't always use the same seven colours, and neighbouring
// regions avoid tints that look alike).

import { REGION_LETTERS, sizeOf } from './grid';

/** Where cell (r, c) goes under symmetry t (0–7): bit 4 = transpose, bit 1 = flip rows, bit 2 = flip columns. */
function mapCell(n: number, t: number, r: number, c: number): number {
  if (t & 4) [r, c] = [c, r];
  if (t & 1) r = n - 1 - r;
  if (t & 2) c = n - 1 - c;
  return r * n + c;
}

export function transformRegions(regions: string, t: number): string {
  const n = sizeOf(regions);
  const out = new Array<string>(n * n);
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) out[mapCell(n, t, r, c)] = regions[r * n + c];
  return out.join('');
}

/**
 * Tints that look alike (SPEC §14.11 palette, 1-based): sand/straw/stone, sage/mint, blue/mint,
 * blue/periwinkle, lilac/periwinkle, peach/rose. Neighbouring regions avoid these pairs.
 */
const ALIKE = [
  [1, 6],
  [1, 9],
  [6, 9],
  [2, 7],
  [5, 7],
  [5, 10],
  [3, 10],
  [4, 8],
].map(([a, b]) => `${a}-${b}`);
const alike = (a: number, b: number) => ALIKE.includes(a < b ? `${a}-${b}` : `${b}-${a}`);

/** Pairs of region letters that share an edge. */
function touchingRegions(regions: string): [string, string][] {
  const n = sizeOf(regions);
  const seen = new Set<string>();
  const out: [string, string][] = [];
  for (let i = 0; i < n * n; i++)
    for (const j of [i % n < n - 1 ? i + 1 : -1, i + n < n * n ? i + n : -1]) {
      if (j < 0 || regions[i] === regions[j]) continue;
      const k = [regions[i], regions[j]].sort().join('');
      if (!seen.has(k)) {
        seen.add(k);
        out.push([regions[i], regions[j]]);
      }
    }
  return out;
}

/**
 * Give the regions n different tints out of the ten, in a random order, so that neighbouring
 * regions don't get two tints that look alike (best of a few random tries).
 */
export function recolour(regions: string, rand: () => number = Math.random): string {
  const own = [...new Set(regions)];
  const touching = touchingRegions(regions);
  let best: Map<string, string> | null = null;
  let bestClashes = Infinity;
  for (let attempt = 0; attempt < 200 && bestClashes > 0; attempt++) {
    const letters = [...REGION_LETTERS];
    for (let i = letters.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [letters[i], letters[j]] = [letters[j], letters[i]];
    }
    const map = new Map(own.map((ch, k) => [ch, letters[k]]));
    const tint = (ch: string) => map.get(ch)!.charCodeAt(0) - 96;
    const clashes = touching.filter(([a, b]) => alike(tint(a), tint(b))).length;
    if (clashes < bestClashes) {
      best = map;
      bestClashes = clashes;
    }
  }
  return [...regions].map((ch) => best!.get(ch)).join('');
}

export function shuffleStars(regions: string, rand: () => number = Math.random): string {
  return recolour(transformRegions(regions, Math.floor(rand() * 8)), rand);
}
