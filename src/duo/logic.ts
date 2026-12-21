// Duo game rules as pure functions (SPEC §5.4–5.5, §14.12). Each move returns a new game object,
// or null when the move does nothing.
//
// Values: 0 empty, 1 ●, 2 ▲. A tap cycles empty → ● → ▲ → empty. Printed and hinted symbols are
// locked. In Standard a symbol is judged when I move on (see DuoActive.pending): a wrong one turns
// red and counts as a mistake, a right one locks.

import { MAX_MISTAKES, type DuoActive, type HistoryEntry } from '../game/types';
import { DOT, EMPTY, TRI, parseDuo, type DuoPuzzle } from './grid';
import { DuoState, findDuoStep } from './techniques';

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

// ---------------------------------------------------------------- hints

/**
 * The cell to fill as a hint (SPEC §4.6): an empty cell (Standard, when none is left: a wrong one).
 * The ringed cell if it qualifies, else the first one the technique solver fills, working from the
 * printed symbols and my correct ones only, so mistakes never steer it.
 */
export function findHint(g: DuoActive, prefer: number | null): number | null {
  const size = g.size * g.size;
  const all = [...Array(size).keys()];
  let targets = all.filter((i) => valueAt(g, i) === EMPTY);
  if (!targets.length && g.mode === 'standard') targets = all.filter((i) => valueAt(g, i) !== EMPTY && !isRight(g, i));
  if (!targets.length) return null;
  if (prefer !== null && targets.includes(prefer)) return prefer;
  const want = new Set(targets);
  const known = all.map((i) => (isRight(g, i) ? valueAt(g, i) : EMPTY));
  const s = new DuoState(puzzleOf(g), known);
  for (let guard = 0; guard < 500 && !s.solved(); guard++) {
    const step = findDuoStep(s);
    if (!step) break;
    const hit = step.place.find(([i]) => want.has(i));
    if (hit) return hit[0];
    s.apply(step);
  }
  return targets[0];
}

export function applyHint(g: DuoActive, cell: number): DuoActive {
  const base = g.pending === cell ? { ...g, pending: null } : settle(g);
  return {
    ...base,
    values: withValue(base.values, cell, rightValue(base, cell)),
    hinted: [...base.hinted, cell],
    hints: base.hints + 1,
  };
}
