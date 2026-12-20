// Stars game rules as pure functions (SPEC §4.4–4.6, §14.11). Each move returns a new game
// object, or null when the move does nothing.
//
// Marks: 0 empty, 1 ✕, 2 ★. Auto-✕ puts ✕ on the empty cells a new star rules out and remembers
// them in `auto`; when a star goes, every Auto-✕ that no remaining star rules out goes too
// (✕ I placed myself always stay). In Standard a wrong star gets no Auto-✕.

import { MAX_MISTAKES, type HistoryEntry, type StarsActive } from '../game/types';
import { parseStars, solutionCells, type StarsPuzzle } from './grid';
import { StarsState, findStarsStep } from './techniques';

const MAX_HISTORY = 400;
export const EMPTY = 0;
export const CROSS = 1;
export const STAR = 2;

// Parsing the region map is cheap but not free; games keep the same one for a while.
const puzzleCache = new Map<string, StarsPuzzle>();
export function puzzleOf(g: Pick<StarsActive, 'givens'>): StarsPuzzle {
  let p = puzzleCache.get(g.givens);
  if (!p) {
    p = parseStars(g.givens);
    if (puzzleCache.size > 8) puzzleCache.clear();
    puzzleCache.set(g.givens, p);
  }
  return p;
}

export const markAt = (g: StarsActive, i: number) => g.marks.charCodeAt(i) - 48;
export const isHinted = (g: StarsActive, i: number) => g.hinted.includes(i);
const solutionSet = (g: StarsActive) => new Set(solutionCells(g.solution));
export const isRightCell = (g: StarsActive, i: number) => Number(g.solution[Math.floor(i / g.size)]) === i % g.size;
export const isWrongStar = (g: StarsActive, i: number) => markAt(g, i) === STAR && !isRightCell(g, i);

/** Cells I can't change: hinted stars and (Standard) stars known to be right. */
export function isLocked(g: StarsActive, i: number): boolean {
  if (isHinted(g, i)) return true;
  return g.mode === 'standard' && markAt(g, i) === STAR && isRightCell(g, i);
}

function pushHistory(g: StarsActive, entry: HistoryEntry): HistoryEntry[] {
  const h = g.history.length >= MAX_HISTORY ? g.history.slice(1) : g.history.slice();
  h.push(entry);
  return h;
}

/** A small mutable copy of the marks for building one move. */
class Draft {
  marks: number[];
  auto: Set<number>;
  entry: HistoryEntry = { cells: [] };
  private touched = new Set<number>();
  constructor(readonly g: StarsActive) {
    this.marks = [...g.marks].map(Number);
    this.auto = new Set(g.auto);
  }
  private remember(i: number) {
    if (this.touched.has(i)) return;
    this.touched.add(i);
    this.entry.cells.push({ i, v: this.marks[i], n: this.auto.has(i) ? 1 : 0 });
  }
  set(i: number, mark: number, auto = false) {
    this.remember(i);
    this.marks[i] = mark;
    if (auto) this.auto.add(i);
    else this.auto.delete(i);
  }
  /** Auto-✕ for a star at i: the empty cells it rules out. */
  autoCross(i: number) {
    for (const j of puzzleOf(this.g).kills[i]) if (this.marks[j] === EMPTY) this.set(j, CROSS, true);
  }
  /** After a star went: Auto-✕ that no remaining (counting) star rules out go too. */
  retractAuto() {
    const p = puzzleOf(this.g);
    const keep = new Set<number>();
    for (let s = 0; s < this.marks.length; s++) {
      if (this.marks[s] !== STAR) continue;
      if (this.g.mode === 'standard' && !isRightCell(this.g, s)) continue;
      for (const j of p.kills[s]) keep.add(j);
    }
    for (const j of [...this.auto]) if (!keep.has(j) && this.marks[j] === CROSS) this.set(j, EMPTY);
  }
  done(extra: Partial<StarsActive> = {}, history = true): StarsActive {
    return {
      ...this.g,
      marks: this.marks.join(''),
      auto: [...this.auto].sort((a, b) => a - b),
      history: history ? pushHistory(this.g, this.entry) : this.g.history,
      ...extra,
    };
  }
}

export interface MoveResult {
  game: StarsActive;
  mistake: boolean;
}

/** Change cell i to `mark` (with Auto-✕ and taking Auto-✕ back), as one undo step. */
export function setMark(g: StarsActive, i: number, mark: number, autoX: boolean): MoveResult | null {
  if (isLocked(g, i)) return null;
  const cur = markAt(g, i);
  if (cur === mark && !(mark === CROSS && g.auto.includes(i))) return null;
  const d = new Draft(g);
  d.set(i, mark);
  let mistake = false;
  if (mark === STAR) {
    mistake = g.mode === 'standard' && !isRightCell(g, i);
    if (autoX && !mistake) d.autoCross(i);
  }
  if (cur === STAR) d.retractAuto();
  return { game: d.done({ mistakes: g.mistakes + (mistake ? 1 : 0) }), mistake };
}

/** A tap: empty → ✕ → ★ → empty (SPEC §4.4). A wrong red star in Standard goes straight back to empty. */
export function tap(g: StarsActive, i: number, autoX: boolean): MoveResult | null {
  const cur = markAt(g, i);
  const next = cur === EMPTY ? CROSS : cur === CROSS ? STAR : EMPTY;
  return setMark(g, i, next, autoX);
}

/** Keyboard X: ✕ on, or off again. */
export const toggleCross = (g: StarsActive, i: number, autoX: boolean) =>
  setMark(g, i, markAt(g, i) === CROSS ? EMPTY : CROSS, autoX);
/** Keyboard S / Enter: ★ on, or off again. */
export const toggleStar = (g: StarsActive, i: number, autoX: boolean) =>
  setMark(g, i, markAt(g, i) === STAR ? EMPTY : STAR, autoX);

export function erase(g: StarsActive, i: number): StarsActive | null {
  if (markAt(g, i) === EMPTY) return null;
  return setMark(g, i, EMPTY, false)?.game ?? null;
}

/**
 * Dragging: ✕ on each of these cells that is empty (never touches a star or a ✕). With `merge`
 * the cells join the previous undo step, so a whole drag is undone at once.
 */
export function crossCells(g: StarsActive, cells: number[], merge: boolean): StarsActive | null {
  const d = new Draft(g);
  for (const i of cells) if (d.marks[i] === EMPTY && !isLocked(g, i)) d.set(i, CROSS);
  if (!d.entry.cells.length) return null;
  if (merge && g.history.length) {
    const history = g.history.slice();
    const last = history[history.length - 1];
    history[history.length - 1] = { cells: [...last.cells, ...d.entry.cells] };
    return d.done({ history }, false);
  }
  return d.done();
}

/** Step back one move. Never touches hinted stars; never lowers the mistake count. */
export function undo(g: StarsActive): { game: StarsActive; cell: number } | null {
  if (!g.history.length) return null;
  const history = g.history.slice();
  const entry = history.pop()!;
  const marks = [...g.marks].map(Number);
  const auto = new Set(g.auto);
  for (const c of entry.cells) {
    if (isHinted(g, c.i)) continue;
    marks[c.i] = c.v;
    if (c.n) auto.add(c.i);
    else auto.delete(c.i);
  }
  return {
    game: { ...g, marks: marks.join(''), auto: [...auto].sort((a, b) => a - b), history },
    cell: entry.cells[0].i,
  };
}

export const starCount = (g: StarsActive) => [...g.marks].filter((c) => c === '2').length;
export const isFull = (g: StarsActive) => starCount(g) >= g.size;
export function isSolved(g: StarsActive): boolean {
  if (starCount(g) !== g.size) return false;
  const sol = solutionSet(g);
  for (let i = 0; i < g.marks.length; i++) if (g.marks[i] === '2' && !sol.has(i)) return false;
  return true;
}
export const isLost = (g: StarsActive) => g.mode === 'standard' && g.mistakes >= MAX_MISTAKES;

// ---------------------------------------------------------------- hints

/**
 * The star to give as a hint (SPEC §4.6): worked out from my correct stars only, so wrong stars
 * never steer it. The ringed cell if it holds a hidden star, else the first star the technique
 * solver finds. Never a cell that already has a correct star.
 */
export function findHint(g: StarsActive, prefer: number | null): number | null {
  const sol = solutionCells(g.solution);
  const right = sol.filter((i) => markAt(g, i) === STAR);
  const open = sol.filter((i) => markAt(g, i) !== STAR);
  if (!open.length) return null;
  if (prefer !== null && open.includes(prefer)) return prefer;
  const s = new StarsState(puzzleOf(g), right);
  for (let guard = 0; guard < 500 && !s.solved(); guard++) {
    const step = findStarsStep(s);
    if (!step) break;
    const star = step.stars.find((i) => open.includes(i));
    if (star !== undefined) return star;
    s.apply(step);
  }
  return open[0];
}

export function applyHint(g: StarsActive, cell: number, autoX: boolean): StarsActive {
  const d = new Draft(g);
  const wasStar = markAt(g, cell) === STAR;
  d.set(cell, STAR);
  if (autoX) d.autoCross(cell);
  if (wasStar) d.retractAuto();
  return d.done({ hinted: [...g.hinted, cell], hints: g.hints + 1 }, false);
}
