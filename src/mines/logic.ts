// Mines game rules on a game in progress (SPEC §5A.1, §5A.4, §5A.5, §5A.7). Pure functions: each
// move returns the next game (or null when nothing changes).

import { MAX_MISTAKES, type MinesActive } from '../game/types';
import { MINES_SIZES, fieldFromString, floodOpen, neighbours, type Field, type MinesSize } from './field';
import { MINE, OPEN, UNKNOWN, type Board } from './solver';

export const CLOSED = '0',
  OPENED = '1',
  FLAG = '2',
  BOOM = '3';

export const sizeOf = (g: { difficulty: number }): MinesSize => MINES_SIZES[g.difficulty];
/** The first tap has picked the field. */
export const started = (g: MinesActive) => g.givens !== '';

let fieldCache: { key: string; f: Field } | null = null;
export function fieldOf(g: MinesActive): Field {
  const { w, h } = sizeOf(g);
  if (fieldCache?.key !== g.givens) fieldCache = { key: g.givens, f: fieldFromString(w, h, g.givens) };
  return fieldCache.f;
}

const setAt = (s: string, i: number, ch: string) => s.slice(0, i) + ch + s.slice(i + 1);
export const isHinted = (g: MinesActive, i: number) => g.hinted.includes(i);

/** Mines − flags − opened mines (can go below 0). */
export function minesLeft(g: MinesActive): number {
  let k = 0;
  for (const ch of g.cells) if (ch === FLAG || ch === BOOM) k++;
  return sizeOf(g).mines - k;
}

/** A flag on a safe cell. */
export const isWrongFlag = (g: MinesActive, i: number) => started(g) && g.cells[i] === FLAG && g.givens[i] === '0';

export function isWon(g: MinesActive): boolean {
  if (!started(g)) return false;
  for (let i = 0; i < g.cells.length; i++) if (g.givens[i] === '0' && g.cells[i] !== OPENED) return false;
  return true;
}

export function isLost(g: MinesActive): boolean {
  if (g.mode === 'standard') return g.mistakes >= MAX_MISTAKES;
  return g.cells.includes(BOOM);
}

/** Share of safe cells opened (0–100), for "Cleared 78%". */
export function clearedPercent(g: MinesActive): number {
  if (!started(g)) return 0;
  let safe = 0,
    open = 0;
  for (let i = 0; i < g.cells.length; i++)
    if (g.givens[i] === '0') {
      safe++;
      if (g.cells[i] === OPENED) open++;
    }
  return Math.floor((100 * open) / safe);
}

/** Open cells (closed, not flagged): the usual flood through 0s; a mine is shown (and counts as a mistake in Standard). */
function openCells(g: MinesActive, cells: number[]): MinesActive | null {
  const f = fieldOf(g);
  let s = g.cells;
  let mistakes = g.mistakes;
  const open = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) if (s[i] !== CLOSED) open[i] = 1;
  let changed = false;
  for (const c of cells) {
    if (s[c] !== CLOSED) continue;
    if (f.mine[c]) {
      s = setAt(s, c, BOOM);
      open[c] = 1;
      if (g.mode === 'standard') mistakes++;
      changed = true;
      continue;
    }
    for (const o of floodOpen(f, c, open)) {
      if (s[o] === CLOSED) s = setAt(s, o, OPENED);
      changed = true;
    }
  }
  return changed ? { ...g, cells: s, mistakes } : null;
}

/**
 * The chord: an open number whose flags (and opened mines) around it are complete opens its other
 * closed neighbours. Null if the count isn't complete or nothing is left to open.
 */
export function chord(g: MinesActive, i: number): MinesActive | null {
  if (!started(g) || g.cells[i] !== OPENED) return null;
  const f = fieldOf(g);
  const nb = neighbours(f.w, f.h)[i];
  let marked = 0;
  const closed: number[] = [];
  for (const j of nb) {
    const ch = g.cells[j];
    if (ch === FLAG || ch === BOOM) marked++;
    else if (ch === CLOSED) closed.push(j);
  }
  if (!closed.length || marked !== f.num[i]) return null;
  return openCells(g, closed);
}

/** Open: a closed cell opens; an open number chords; a flag is left alone. */
export function openAt(g: MinesActive, i: number): MinesActive | null {
  const ch = g.cells[i];
  if (ch === CLOSED) return openCells(g, [i]);
  if (ch === OPENED) return chord(g, i);
  return null;
}

/** Flag: a closed cell gets a flag, a flag goes (unless a hint put it there); an open number chords. */
export function flagAt(g: MinesActive, i: number): MinesActive | null {
  const ch = g.cells[i];
  if (ch === OPENED) return chord(g, i);
  if (ch !== CLOSED && ch !== FLAG) return null;
  if (ch === FLAG && isHinted(g, i)) return null;
  const next = ch === CLOSED ? FLAG : CLOSED;
  const wrong = next === FLAG && g.mode === 'standard' && g.givens[i] === '0';
  return {
    ...g,
    cells: setAt(g.cells, i, next),
    mistakes: g.mistakes + (wrong ? 1 : 0),
    history: [...g.history, { cells: [{ i, v: ch.charCodeAt(0) - 48, n: 0 }] }],
  };
}

/** Undo takes back flags only (an opened cell can't be closed again). */
export function undo(g: MinesActive): { game: MinesActive; cell: number } | null {
  const last = g.history[g.history.length - 1];
  if (!last) return null;
  let s = g.cells;
  for (const c of last.cells) if (!isHinted(g, c.i)) s = setAt(s, c.i, String(c.v));
  return { game: { ...g, cells: s, history: g.history.slice(0, -1) }, cell: last.cells[0].i };
}

/** Remove a wrong flag ("Clear it" on a hint), as an ordinary move that can be undone. */
export function clearFlag(g: MinesActive, i: number): MinesActive | null {
  if (g.cells[i] !== FLAG || isHinted(g, i)) return null;
  return { ...g, cells: setAt(g.cells, i, CLOSED), history: [...g.history, { cells: [{ i, v: 2, n: 0 }] }] };
}

/** A hint's Do it: flags (locked, with the hinted look) and opened safe cells. */
export function applyHint(g: MinesActive, mines: number[], safe: number[]): MinesActive {
  let s = g.cells;
  const hinted = [...g.hinted];
  for (const m of mines)
    if (s[m] === CLOSED || s[m] === FLAG) {
      s = setAt(s, m, FLAG);
      if (!hinted.includes(m)) hinted.push(m);
    }
  const next = { ...g, cells: s, hinted };
  return openCells(next, safe) ?? next;
}

/** The first tap: the field picked for it, then that cell opens. */
export function startField(g: MinesActive, basePuzzleId: string, givens: string, start: number): MinesActive {
  const next = { ...g, basePuzzleId, givens, solution: String(start) };
  return openCells(next, [start]) ?? next;
}

/** What the hint solver may use: my open cells, opened mines and my right flags (SPEC §5A.6). */
export function boardOf(g: MinesActive): Board {
  const f = fieldOf(g);
  const N = f.w * f.h;
  const st = new Uint8Array(N);
  const num = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    const ch = g.cells[i];
    if (ch === OPENED) {
      st[i] = OPEN;
      num[i] = f.num[i];
    } else if (ch === BOOM || (ch === FLAG && f.mine[i])) st[i] = MINE;
    else st[i] = UNKNOWN;
  }
  return { w: f.w, h: f.h, mines: sizeOf(g).mines, num, st };
}
