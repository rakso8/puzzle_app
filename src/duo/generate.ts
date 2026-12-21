// Duo: making a new puzzle (used by scripts/generate-duo.ts on the dev machine, never on the phone).
//
// 1. A random solution (a random valid grid).
// 2. A handful of = / × clues on random edges, read off that solution.
// 3. Start from the full grid as printed symbols and take them away one by one, in a random order,
//    as long as the puzzle keeps exactly one solution.
// 4. Grade it. If it needs a harder technique than the level wanted, put printed symbols back one
//    at a time (each one makes it easier) until it grades exactly at the level; otherwise give up.

import { EMPTY, buildPuzzle, encodeDuo, type DuoClue } from './grid';
import { countDuoSolutions, findDuoSolutions, type Rnd } from './solver';
import { gradeDuo } from './techniques';

function shuffle<T>(a: T[], rnd: Rnd): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** How many clues a puzzle of this size gets: [fewest, most]. */
export const CLUE_RANGE: Record<number, [number, number]> = { 6: [4, 9], 8: [6, 12], 10: [8, 16] };

export function randomSolution(n: number, rnd: Rnd): number[] {
  const empty = buildPuzzle(n, new Array<number>(n * n).fill(EMPTY), []);
  return findDuoSolutions(empty, 1, empty.givens, rnd)[0];
}

/** A puzzle (encoded) graded exactly at `level`, or null if this attempt didn't get there. */
export function makeDuoPuzzle(n: number, level: number, rnd: Rnd = Math.random): string | null {
  const sol = randomSolution(n, rnd);
  const edges: [number, number][] = [];
  for (let i = 0; i < n * n; i++) {
    if (i % n < n - 1) edges.push([i, i + 1]);
    if (i + n < n * n) edges.push([i, i + n]);
  }
  const [lo, hi] = CLUE_RANGE[n];
  const k = lo + Math.floor(rnd() * (hi - lo + 1));
  const clues: DuoClue[] = shuffle(edges, rnd)
    .slice(0, k)
    .map(([a, b]) => ({ a, b, same: sol[a] === sol[b] }))
    .sort((x, y) => x.a - y.a || x.b - y.b);

  const givens = sol.slice();
  const p = buildPuzzle(n, givens, clues); // shares `givens`, so it follows the changes below
  for (const i of shuffle([...Array(n * n).keys()], rnd)) {
    const keep = givens[i];
    givens[i] = EMPTY;
    if (countDuoSolutions(p, 2, givens) !== 1) givens[i] = keep;
  }

  let g = gradeDuo(p).level;
  if (g === level) return encodeDuo(n, givens, clues);
  if (g !== 0 && g < level) return null;
  for (const i of shuffle([...Array(n * n).keys()].filter((x) => givens[x] === EMPTY), rnd)) {
    givens[i] = sol[i];
    g = gradeDuo(p).level;
    if (g === level) return encodeDuo(n, givens, clues);
    if (g !== 0 && g < level) return null;
  }
  return null;
}
