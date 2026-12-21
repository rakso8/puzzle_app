// Duo game rules as pure functions (SPEC §5.4–5.5, §14.12). Each move returns a new game object,
// or null when the move does nothing.
//
// Values: 0 empty, 1 ●, 2 ▲. A tap cycles empty → ● → ▲ → empty. Printed and hinted symbols are
// locked. In Standard a symbol is judged when I move on (see DuoActive.pending): a wrong one turns
// red and counts as a mistake, a right one locks.

import { MAX_MISTAKES, type DuoActive, type HistoryEntry } from '../game/types';
import { DOT, EMPTY, TRI, parseDuo, type DuoPuzzle } from './grid';

const MAX_HISTORY = 400;

const puzzleCache = new Map<string, DuoPuzzle>();
export function puzzleOf(g: Pick<DuoActive, 'givens'>): DuoPuzzle {
  let p = puzzleCache.get(g.givens);
  if (!p) {
    p = parseDuo(g.givens);
    if (puzzleCache.size > 8) puzzleCache.clear();
    puzzleCache.set(g.givens, p);
  }
  return p;
}

export const valueAt = (g: DuoActive, i: number) => g.values.charCodeAt(i) - 48;
export const isGiven = (g: DuoActive, i: number) => puzzleOf(g).givens[i] !== EMPTY;
export const isHinted = (g: DuoActive, i: number) => g.hinted.includes(i);
export const rightValue = (g: DuoActive, i: number) => g.solution.charCodeAt(i) - 48;
const isRight = (g: DuoActive, i: number) => valueAt(g, i) === rightValue(g, i);

/** Standard: a judged symbol in the wrong cell (shown red). */
export const isWrong = (g: DuoActive, i: number) => g.mode === 'standard' && i !== g.pending && valueAt(g, i) !== EMPTY && !isRight(g, i);

/** Cells I can't change: printed, hinted, and (Standard) judged symbols that are right. */
export function isLocked(g: DuoActive, i: number): boolean {
  if (isGiven(g, i) || isHinted(g, i)) return true;
  return g.mode === 'standard' && i !== g.pending && valueAt(g, i) !== EMPTY && isRight(g, i);
}

function pushHistory(g: DuoActive, entry: HistoryEntry): HistoryEntry[] {
  const h = g.history.length >= MAX_HISTORY ? g.history.slice(1) : g.history.slice();
  h.push(entry);
  return h;
}

const withValue = (values: string, i: number, v: number) => values.slice(0, i) + v + values.slice(i + 1);

/** Standard: judge the pending symbol (a wrong one counts as a mistake). Returns the same game if nothing was pending. */
export function settle(g: DuoActive): DuoActive {
  if (g.pending === null) return g;
  const i = g.pending;
  const wrong = valueAt(g, i) !== EMPTY && !isRight(g, i);
  return { ...g, pending: null, mistakes: g.mistakes + (wrong ? 1 : 0) };
}

/**
 * Put value v in cell i, as one undo step. Anything pending in another cell is judged first.
 * `judgeNow` (keyboard 1 / 2): judge this symbol at once instead of waiting.
 */
export function setValue(g: DuoActive, i: number, v: number, judgeNow = false): DuoActive | null {
  const before = g;
  if (g.pending !== null && g.pending !== i) g = settle(g);
  const cur = valueAt(g, i);
  // Nothing to change here, but judging the pending symbol still counts.
  if (isLocked(g, i) || cur === v) return g !== before ? g : null;
  let next: DuoActive = {
    ...g,
    values: withValue(g.values, i, v),
    history: pushHistory(g, { cells: [{ i, v: cur, n: 0 }] }),
    pending: g.mode === 'standard' && v !== EMPTY ? i : null,
  };
  if (judgeNow) next = settle(next);
  return next;
}

/** A tap: empty → ● → ▲ → empty (SPEC §5.4). */
export function tap(g: DuoActive, i: number): DuoActive | null {
  const cur = valueAt(g, i);
  return setValue(g, i, cur === EMPTY ? DOT : cur === DOT ? TRI : EMPTY);
}

/** Keyboard 1 / 2: put that symbol in, or take it out again if it's already there. */
export function toggleValue(g: DuoActive, i: number, v: number): DuoActive | null {
  return setValue(g, i, valueAt(g, i) === v ? EMPTY : v, true);
}

export function erase(g: DuoActive, i: number): DuoActive | null {
  if (valueAt(g, i) === EMPTY) return null;
  return setValue(g, i, EMPTY);
}

/** Step back one move. Never touches printed or hinted cells; never lowers the mistake count. */
export function undo(g: DuoActive): { game: DuoActive; cell: number } | null {
  if (!g.history.length) return null;
  const history = g.history.slice();
  const entry = history[history.length - 1];
  // Undoing the symbol that is still pending: no judgement. Anything else pending is judged first.
  const base = g.pending !== null && entry.cells.some((c) => c.i === g.pending) ? { ...g, pending: null } : settle(g);
  history.pop();
  let values = base.values;
  for (const c of entry.cells) if (!isGiven(base, c.i) && !isHinted(base, c.i)) values = withValue(values, c.i, c.v);
  return { game: { ...base, values, history }, cell: entry.cells[0].i };
}

export const isFull = (g: DuoActive) => !g.values.includes('0');
export const isSolved = (g: DuoActive) => g.values === g.solution;
export const isLost = (g: DuoActive) => g.mode === 'standard' && g.mistakes >= MAX_MISTAKES;

// ---------------------------------------------------------------- Paper clash marking (SPEC §5.5, §14.12 option B)

export interface Clashes {
  /** Printed cells that light up. */
  cells: Set<number>;
  /** Clue indexes that light up. */
  clues: Set<number>;
}

/**
 * What lights up in Paper: three (or more) in a row that includes a printed symbol (those printed
 * symbols light up), and every broken = / × clue (the clue, plus a printed symbol next to it).
 */
export function findClashes(g: DuoActive): Clashes {
  const p = puzzleOf(g);
  const { n } = p;
  const cells = new Set<number>();
  const clues = new Set<number>();
  if (g.mode !== 'paper') return { cells, clues };
  const v = (i: number) => valueAt(g, i);
  for (const line of p.lines) {
    let k = 0;
    while (k < n) {
      const x = v(line[k]);
      let e = k;
      while (e + 1 < n && x && v(line[e + 1]) === x) e++;
      if (x && e - k >= 2) for (let j = k; j <= e; j++) if (p.givens[line[j]]) cells.add(line[j]);
      k = e + 1;
    }
  }
  p.clues.forEach((c, k) => {
    const a = v(c.a),
      b = v(c.b);
    if (!a || !b || (a === b) === c.same) return;
    clues.add(k);
    if (p.givens[c.a]) cells.add(c.a);
    if (p.givens[c.b]) cells.add(c.b);
  });
  return { cells, clues };
}

// ---------------------------------------------------------------- hints (SPEC §12 Stage 9)
// Which step a hint shows is worked out in src/hints/duo.ts; this is its "Do it". Every tap on
// Hint counts (the screen adds it, after judging anything pending).

/** Do it: the symbols a step fills in. Hinted look, locked, no undo step. */
export function placeHinted(g: DuoActive, place: [number, number][]): DuoActive {
  const base = g.pending !== null && place.some(([i]) => i === g.pending) ? { ...g, pending: null } : settle(g);
  let values = base.values;
  for (const [i, v] of place) values = withValue(values, i, v);
  return { ...base, values, hinted: [...base.hinted, ...place.map(([i]) => i)] };
}
