// Game rules as pure functions (SPEC §3.3–3.4). Each move returns a new game object,
// or null when the move does nothing.

import { PEERS } from '../engine';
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

// ---------------------------------------------------------------- hints (SPEC §12 Stage 9)
// Which step a hint shows is worked out in src/hints/sudoku.ts; these are its "Do it" moves.
// Every tap on Hint counts (the screen adds it), so none of these change the hint count.

/** Do it: a number from a hint. Hinted look, locked, no undo step. */
export function placeHinted(g: SudokuActive, cell: number, digit: number, autoRemoveNotes: boolean): SudokuActive {
  const notes = g.notes.slice();
  notes[cell] = 0;
  if (autoRemoveNotes) for (const p of PEERS[cell]) notes[p] &= ~(1 << (digit - 1));
  return { ...g, values: setChar(g.values, cell, digit), notes, hinted: [...g.hinted, cell] };
}

/** Do it: notes a step takes out (or writes in, for cells that had none), as one undo step like my own edit. */
export function setNotes(g: SudokuActive, notes: number[]): SudokuActive | null {
  const entry: HistoryEntry = { cells: [] };
  for (let i = 0; i < 81; i++) if (notes[i] !== g.notes[i]) entry.cells.push({ i, v: valueAt(g, i), n: g.notes[i] });
  if (!entry.cells.length) return null;
  return { ...g, notes: notes.slice(), history: pushHistory(g, entry) };
}
