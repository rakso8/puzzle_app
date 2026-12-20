// Stars: making a new puzzle (used by scripts/generate-stars.ts on the dev machine, never on the phone).
//
// 1. A random solution: one star per row and column, no two touching.
// 2. n regions grown outwards from the n stars, smaller regions growing first, so shapes stay compact.
// 3. While the puzzle has a second solution, move one cell of that other solution into a
//    neighbouring region (keeping every region in one piece and every solution star in its own
//    region). That breaks the other solution; repeat until only ours is left.

import { REGION_LETTERS, canonicalRegions, parseStars } from './grid';
import { findSolutions } from './solver';

export type Rnd = () => number;

function shuffle<T>(a: T[], rnd: Rnd): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function randomSolution(n: number, rnd: Rnd): number[] {
  const cols: number[] = [];
  const used = new Array<boolean>(n).fill(false);
  const rec = (r: number): boolean => {
    if (r === n) return true;
    for (const c of shuffle([...Array(n).keys()], rnd)) {
      if (used[c] || (r > 0 && Math.abs(cols[r - 1] - c) <= 1)) continue;
      used[c] = true;
      cols[r] = c;
      if (rec(r + 1)) return true;
      used[c] = false;
    }
    return false;
  };
  rec(0);
  return cols;
}

function orth(n: number, i: number): number[] {
  const r = Math.floor(i / n),
    c = i % n,
    out: number[] = [];
  if (r > 0) out.push(i - n);
  if (r < n - 1) out.push(i + n);
  if (c > 0) out.push(i - 1);
  if (c < n - 1) out.push(i + 1);
  return out;
}

function grow(n: number, cols: number[], rnd: Rnd): number[] {
  const reg = new Array<number>(n * n).fill(-1);
  const size = new Array<number>(n).fill(1);
  cols.forEach((c, r) => (reg[r * n + c] = r));
  let left = n * n - n;
  while (left) {
    const frontier: number[][] = Array.from({ length: n }, () => []);
    for (let i = 0; i < n * n; i++) {
      if (reg[i] >= 0) continue;
      for (const j of orth(n, i)) if (reg[j] >= 0) frontier[reg[j]].push(i);
    }
    const cand = [...Array(n).keys()].filter((g) => frontier[g].length);
    const w = cand.map((g) => 1 / Math.pow(size[g], 1.2));
    let x = rnd() * w.reduce((a, b) => a + b, 0);
    let k = 0;
    while (k < w.length - 1 && x > w[k]) x -= w[k++];
    const g = cand[k];
    const i = frontier[g][Math.floor(rnd() * frontier[g].length)];
    reg[i] = g;
    size[g]++;
    left--;
  }
  return reg;
}

function connected(n: number, reg: number[], g: number): boolean {
  const cells: number[] = [];
  for (let i = 0; i < n * n; i++) if (reg[i] === g) cells.push(i);
  if (!cells.length) return false;
  const seen = new Set([cells[0]]);
  const stack = [cells[0]];
  while (stack.length) {
    const i = stack.pop()!;
    for (const j of orth(n, i))
      if (reg[j] === g && !seen.has(j)) {
        seen.add(j);
        stack.push(j);
      }
  }
  return seen.size === cells.length;
}

const encode = (reg: number[]) => canonicalRegions(reg.map((g) => REGION_LETTERS[g]).join(''));

/** A new n×n puzzle with exactly one solution, as a canonical region map (n² letters). */
export function makeStarsPuzzle(n: number, rnd: Rnd = Math.random): string {
  for (;;) {
    const cols = randomSolution(n, rnd);
    const reg = grow(n, cols, rnd);
    const star = new Set(cols.map((c, r) => r * n + c));
    for (let it = 0; it < 300; it++) {
      const sols = findSolutions(parseStars(encode(reg)), 2);
      if (sols.length === 1) return encode(reg);
      const other = sols.find((s) => s.some((c, r) => c !== cols[r]))!;
      const moves: [number, number][] = [];
      other.forEach((c, r) => {
        const i = r * n + c;
        if (star.has(i)) return;
        for (const j of orth(n, i)) if (reg[j] !== reg[i]) moves.push([i, reg[j]]);
      });
      let moved = false;
      for (const [i, g] of shuffle(moves, rnd)) {
        const old = reg[i];
        reg[i] = g;
        if (connected(n, reg, old)) {
          moved = true;
          break;
        }
        reg[i] = old;
      }
      if (!moved) break;
    }
  }
}
