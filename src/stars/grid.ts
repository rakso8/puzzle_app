// Stars (SPEC §4): the board and its rules as data.
//
// A puzzle is n×n cells (n = 7–10) split into n regions. Cells are numbered row by row (i = r*n + c).
// Encodings (SPEC §9, §10):
//   regions  — n² letters 'a'–'j', one per cell; cells with the same letter form one region.
//              In the bank the letters are in order of first appearance; in a game the letter
//              also picks the region's tint (letter a = tint 1 … j = tint 10), so recolouring
//              is just a change of letters.
//   solution — n digits: the column of the star in each row ('0'–'9').

export interface StarsPuzzle {
  n: number;
  /** Region id per cell (0–9, from the letter). */
  region: number[];
  /** The region ids that occur, in order of first appearance. */
  regionIds: number[];
  /** Every unit (row, column, region) as a list of cells: rows 0..n-1, columns n..2n-1, regions 2n..3n-1. */
  units: number[][];
  /** For each cell: the 3 units it belongs to (row, column, region). */
  unitsOf: number[][];
  /** For each cell: the up to 8 touching cells. */
  neighbours: number[][];
  /** For each cell: every other cell a star here rules out (its row, column, region and neighbours). */
  kills: number[][];
}

export const REGION_LETTERS = 'abcdefghij';

/** n from an encoded region map (n² letters). */
export function sizeOf(regions: string): number {
  return Math.round(Math.sqrt(regions.length));
}

export function isRegionMap(s: unknown, n?: number): s is string {
  if (typeof s !== 'string') return false;
  const size = sizeOf(s);
  if (size < 7 || size > 10 || size * size !== s.length || (n !== undefined && n !== size)) return false;
  if (!/^[a-j]+$/.test(s)) return false;
  return new Set(s).size === size;
}

export function parseStars(regions: string): StarsPuzzle {
  const n = sizeOf(regions);
  const region = [...regions].map((ch) => ch.charCodeAt(0) - 97);
  const regionIds: number[] = [];
  for (const g of region) if (!regionIds.includes(g)) regionIds.push(g);
  const units: number[][] = [];
  for (let r = 0; r < n; r++) units.push(Array.from({ length: n }, (_, c) => r * n + c));
  for (let c = 0; c < n; c++) units.push(Array.from({ length: n }, (_, r) => r * n + c));
  for (const g of regionIds) units.push(region.map((x, i) => (x === g ? i : -1)).filter((i) => i >= 0));
  const unitsOf = Array.from({ length: n * n }, (_, i) => [Math.floor(i / n), n + (i % n), 2 * n + regionIds.indexOf(region[i])]);
  const neighbours = Array.from({ length: n * n }, (_, i) => {
    const r = Math.floor(i / n),
      c = i % n,
      out: number[] = [];
    for (let dr = -1; dr <= 1; dr++)
      for (let dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue;
        const rr = r + dr,
          cc = c + dc;
        if (rr >= 0 && cc >= 0 && rr < n && cc < n) out.push(rr * n + cc);
      }
    return out;
  });
  const kills = Array.from({ length: n * n }, (_, i) => {
    const set = new Set<number>(neighbours[i]);
    for (const u of unitsOf[i]) for (const j of units[u]) set.add(j);
    set.delete(i);
    return [...set].sort((a, b) => a - b);
  });
  return { n, region, regionIds, units, unitsOf, neighbours, kills };
}

/** Star cells from an encoded solution (one column digit per row). */
export function solutionCells(solution: string): number[] {
  const n = solution.length;
  return [...solution].map((d, r) => r * n + Number(d));
}

export function encodeSolution(n: number, stars: number[]): string {
  const cols = new Array<number>(n).fill(0);
  for (const i of stars) cols[Math.floor(i / n)] = i % n;
  return cols.join('');
}

/** Letters relabelled in order of first appearance (the bank's canonical form). */
export function canonicalRegions(regions: string): string {
  const map = new Map<string, string>();
  let out = '';
  for (const ch of regions) {
    if (!map.has(ch)) map.set(ch, REGION_LETTERS[map.size]);
    out += map.get(ch);
  }
  return out;
}
