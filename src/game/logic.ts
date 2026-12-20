// Game rules as pure functions (SPEC §3.3–3.4). Each move returns a new game object,
// or null when the move does nothing.

import { PEERS, SolveState, allSingles, findStep, type Tech } from '../engine';
import { MAX_MISTAKES, type SudokuActive, type HistoryEntry } from './types';

const MAX_HISTORY = 400;

export const valueAt = (g: SudokuActive, i: number) => g.values.charCodeAt(i) - 48;
export const isGiven = (g: SudokuActive, i: number) => g.givens[i] !== '0';
export const isHinted = (g: SudokuActive, i: number) => g.hinted.includes(i);
export const isWrong = (g: SudokuActive, i: number) => valueAt(g, i) !== 0 && g.values[i] !== g.solution[i];

/** Cells the player can't change: givens, hints and (Standard) numbers known to be right. */
export function isLocked(g: SudokuActive, i: number): boolean {
  if (isGiven(g, i) || isHinted(g, i)) return true;
  return g.mode === 'standard' && valueAt(g, i) !== 0 && !isWrong(g, i);
}

const setChar = (s: string, i: number, d: number) => s.slice(0, i) + String(d) + s.slice(i + 1);

function pushHistory(g: SudokuActive, entry: HistoryEntry): HistoryEntry[] {
  const h = g.history.length >= MAX_HISTORY ? g.history.slice(1) : g.history.slice();
  h.push(entry);
  return h;
}

export interface MoveResult {
  game: SudokuActive;
  mistake: boolean;
}

/** Put digit d in cell i (or take it out again if it's already there). */
export function setNumber(g: SudokuActive, i: number, d: number, autoRemoveNotes: boolean): MoveResult | null {
  if (isLocked(g, i)) return null;
  const cur = valueAt(g, i);
  if (cur === d) {
    const game = erase(g, i);
    return game ? { game, mistake: false } : null;
  }
  const entry: HistoryEntry = { cells: [{ i, v: cur, n: g.notes[i] }] };
  const values = setChar(g.values, i, d);
  const notes = g.notes.slice();
  notes[i] = 0;
  if (autoRemoveNotes) {
    const b = 1 << (d - 1);
    for (const p of PEERS[i]) {
      if (notes[p] & b) {
        entry.cells.push({ i: p, v: valueAt(g, p), n: notes[p] });
        notes[p] &= ~b;
      }
    }
  }
  const mistake = g.mode === 'standard' && String(d) !== g.solution[i];
  return {
    game: { ...g, values, notes, mistakes: g.mistakes + (mistake ? 1 : 0), history: pushHistory(g, entry) },
    mistake,
  };
}

/** Add or remove pencil mark d in an empty cell. */
export function toggleNote(g: SudokuActive, i: number, d: number): SudokuActive | null {
  if (valueAt(g, i) !== 0) return null;
  const notes = g.notes.slice();
  notes[i] ^= 1 << (d - 1);
  return { ...g, notes, history: pushHistory(g, { cells: [{ i, v: 0, n: g.notes[i] }] }) };
}

/** Clear a cell's number, or its pencil marks if it has no number. */
export function erase(g: SudokuActive, i: number): SudokuActive | null {
  if (isLocked(g, i)) return null;
  const v = valueAt(g, i);
  if (!v && !g.notes[i]) return null;
  const entry: HistoryEntry = { cells: [{ i, v, n: g.notes[i] }] };
  const notes = g.notes.slice();
  let values = g.values;
  if (v) values = setChar(values, i, 0);
  else notes[i] = 0;
  return { ...g, values, notes, history: pushHistory(g, entry) };
}

/** Step back one move. Never touches givens or hinted cells; never lowers the mistake count. */
export function undo(g: SudokuActive): { game: SudokuActive; cell: number } | null {
  if (!g.history.length) return null;
  const history = g.history.slice();
  const entry = history.pop()!;
  let values = g.values;
  const notes = g.notes.slice();
  for (const c of entry.cells) {
    if (isGiven(g, c.i) || isHinted(g, c.i)) continue;
    values = setChar(values, c.i, c.v);
    notes[c.i] = c.n;
  }
  return { game: { ...g, values, notes, history }, cell: entry.cells[0].i };
}

export function isFull(g: SudokuActive) {
  return !g.values.includes('0');
}
export function isSolved(g: SudokuActive) {
  return g.values === g.solution;
}
export function isLost(g: SudokuActive) {
  return g.mode === 'standard' && g.mistakes >= MAX_MISTAKES;
}

/** How many of each digit are still to place (index 1..9). Paper counts every number, right or wrong. */
export function numbersLeft(g: SudokuActive): number[] {
  const left = [0, 9, 9, 9, 9, 9, 9, 9, 9, 9];
  for (let i = 0; i < 81; i++) {
    const v = valueAt(g, i);
    if (!v) continue;
    if (g.mode === 'standard' && isWrong(g, i)) continue;
    left[v]--;
  }
  return left;
}

/** Paper mode: given cells that one of my numbers clashes with (same row, column or box). */
export function clashingGivens(g: SudokuActive): Set<number> {
  const out = new Set<number>();
  if (g.mode !== 'paper') return out;
  for (let i = 0; i < 81; i++) {
    if (isGiven(g, i) || isHinted(g, i)) continue;
    const v = g.values[i];
    if (v === '0') continue;
    for (const p of PEERS[i]) if (isGiven(g, p) && g.givens[p] === v) out.add(p);
  }
  return out;
}

// ---------------------------------------------------------------- hints

const TECH_RANK: Partial<Record<Tech, number>> = { lastFreeCell: 0, hiddenSingle: 1, nakedSingle: 2 };

/**
 * The easiest cell to deduce right now (SPEC §3.4). Works from the givens plus the numbers
 * that are right, so my wrong numbers never steer it. Only fills empty cells; in Standard
 * mode a wrong cell may be fixed when no empty cell is left.
 */
export function findHint(g: SudokuActive, preferCell: number | null): { cell: number; digit: number } | null {
  const known = Array.from({ length: 81 }, (_, i) => (isWrong(g, i) ? 0 : valueAt(g, i)));
  const empties = known.map((v, i) => (v === 0 && valueAt(g, i) === 0 ? i : -1)).filter((i) => i >= 0);
  const targets = new Set<number>(
    empties.length ? empties : g.mode === 'standard' ? known.map((v, i) => (v === 0 ? i : -1)).filter((i) => i >= 0) : [],
  );
  if (!targets.size) return null;
  const s = new SolveState(known);
  for (let guard = 0; guard < 200 && !s.solved(); guard++) {
    const singles = allSingles(s).filter((x) => targets.has(x.cell));
    if (singles.length) {
      const pick =
        singles.find((x) => x.cell === preferCell) ??
        singles.sort((a, b) => (TECH_RANK[a.tech] ?? 9) - (TECH_RANK[b.tech] ?? 9))[0];
      return { cell: pick.cell, digit: pick.digit };
    }
    const step = findStep(s);
    if (!step) break;
    s.apply(step);
  }
  // Fallback (shouldn't happen with a graded puzzle): any target cell.
  const cell = targets.has(preferCell ?? -1) ? preferCell! : [...targets][0];
  return { cell, digit: +g.solution[cell] };
}

export function applyHint(g: SudokuActive, cell: number, digit: number, autoRemoveNotes: boolean): SudokuActive {
  const notes = g.notes.slice();
  notes[cell] = 0;
  if (autoRemoveNotes) for (const p of PEERS[cell]) notes[p] &= ~(1 << (digit - 1));
  return {
    ...g,
    values: setChar(g.values, cell, digit),
    notes,
    hinted: [...g.hinted, cell],
    hints: g.hints + 1,
  };
}
