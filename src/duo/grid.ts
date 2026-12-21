// Duo (SPEC §5): the board and its rules as data.
//
// An n×n grid (n = 6, 8 or 10). Every cell gets one of two symbols: 1 = ● (ink), 2 = ▲ (orange);
// 0 = empty. No three of the same in a row (across or down), every row and column half and half,
// and some edges between two cells carry a clue: = (same symbol) or × (different symbols).
// Cells are numbered row by row (i = r*n + c).
//
// Encodings (SPEC §9, §10):
//   puzzle   — n² characters, one per cell, from CODES: code = given*9 + right*3 + down, where
//              given is 0 none / 1 ● / 2 ▲, and right / down say what is on the cell's right and
//              bottom edge: 0 nothing / 1 = / 2 ×. So '.' is an empty cell with no clue.
//   solution — n² characters '1' (●) or '2' (▲).

export const EMPTY = 0;
export const DOT = 1;
export const TRI = 2;
export const other = (v: number) => 3 - v;

export const CODES = '.abcdefghijklmnopqrstuvwxyz';

export interface DuoClue {
  /** The two cells, a < b (b = a + 1 across, a + n down). */
  a: number;
  b: number;
  /** true for =, false for ×. */
  same: boolean;
}

export interface DuoPuzzle {
  n: number;
  /** Printed symbols per cell (0 = none). */
  givens: number[];
  clues: DuoClue[];
  /** Every line as a list of cells: rows 0..n-1, then columns n..2n-1. */
  lines: number[][];
  /** For each cell: its row line and its column line. */
  linesOf: [number, number][];
  /** For each cell: the indexes of the clues it is part of. */
  cluesOf: number[][];
}

export const DUO_SIZES = [6, 8, 10];

export function sizeOf(s: string): number {
  return Math.round(Math.sqrt(s.length));
}

export function isDuoPuzzle(s: unknown, n?: number): s is string {
  if (typeof s !== 'string') return false;
  const size = sizeOf(s);
  if (!DUO_SIZES.includes(size) || size * size !== s.length || (n !== undefined && n !== size)) return false;
  for (let i = 0; i < s.length; i++) {
    const code = CODES.indexOf(s[i]);
    if (code < 0) return false;
    const right = Math.floor(code / 3) % 3,
      down = code % 3;
    if (right && i % size === size - 1) return false;
    if (down && i >= size * (size - 1)) return false;
  }
  return true;
}

export function isDuoSolution(s: unknown, n: number): s is string {
  return typeof s === 'string' && s.length === n * n && /^[12]+$/.test(s);
}

/** The puzzle's parts: given symbols and clues. */
export function decodeDuo(s: string): { n: number; givens: number[]; clues: DuoClue[] } {
  const n = sizeOf(s);
  const givens: number[] = [];
  const clues: DuoClue[] = [];
  for (let i = 0; i < n * n; i++) {
    const code = CODES.indexOf(s[i]);
    givens.push(Math.floor(code / 9));
    const right = Math.floor(code / 3) % 3,
      down = code % 3;
    if (right) clues.push({ a: i, b: i + 1, same: right === 1 });
    if (down) clues.push({ a: i, b: i + n, same: down === 1 });
  }
  clues.sort((x, y) => x.a - y.a || x.b - y.b);
  return { n, givens, clues };
}

export function encodeDuo(n: number, givens: ArrayLike<number>, clues: { a: number; b: number; same: boolean }[]): string {
  const code = Array.from({ length: n * n }, (_, i) => givens[i] * 9);
  for (const c of clues) {
    const a = Math.min(c.a, c.b),
      b = Math.max(c.a, c.b);
    code[a] += (b === a + 1 ? 3 : 1) * (c.same ? 1 : 2);
  }
  return code.map((k) => CODES[k]).join('');
}

export function buildPuzzle(n: number, givens: number[], clues: DuoClue[]): DuoPuzzle {
  const lines: number[][] = [];
  for (let r = 0; r < n; r++) lines.push(Array.from({ length: n }, (_, c) => r * n + c));
  for (let c = 0; c < n; c++) lines.push(Array.from({ length: n }, (_, r) => r * n + c));
  const linesOf = Array.from({ length: n * n }, (_, i) => [Math.floor(i / n), n + (i % n)] as [number, number]);
  const cluesOf: number[][] = Array.from({ length: n * n }, () => []);
  clues.forEach((c, k) => {
    cluesOf[c.a].push(k);
    cluesOf[c.b].push(k);
  });
  return { n, givens, clues, lines, linesOf, cluesOf };
}

export function parseDuo(s: string): DuoPuzzle {
  const { n, givens, clues } = decodeDuo(s);
  return buildPuzzle(n, givens, clues);
}

export const encodeSolution = (values: ArrayLike<number>) => Array.from(values).join('');
export const decodeSolution = (s: string) => [...s].map(Number);

// ---------------------------------------------------------------- line patterns

const patternCache = new Map<number, number[]>();

/**
 * Every valid filled line of length n as a bit mask (bit c set = ▲ in position c): half and half,
 * never three of the same in a row. 14 for n = 6, 34 for 8, 84 for 10.
 */
export function linePatterns(n: number): number[] {
  const hit = patternCache.get(n);
  if (hit) return hit;
  const out: number[] = [];
  const full = (1 << n) - 1;
  for (let m = 0; m <= full; m++) {
    let ones = 0;
    for (let k = 0; k < n; k++) if (m & (1 << k)) ones++;
    if (ones * 2 !== n) continue;
    if (m & (m >> 1) & (m >> 2)) continue;
    const z = ~m & full;
    if (z & (z >> 1) & (z >> 2)) continue;
    out.push(m);
  }
  patternCache.set(n, out);
  return out;
}

/** The value (1 ●, 2 ▲) at position k of a line pattern. */
export const patValue = (m: number, k: number) => ((m >> k) & 1 ? TRI : DOT);
