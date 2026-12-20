// Small helpers for Learn positions: how notes and answers are written down in src/learn/positions.ts.
// Shared by the app, the position check (scripts/check-lessons.ts) and the finder script.

import { ALL, PEERS, SolveState, bit, digitsOf, parse, type Step } from '../engine';

/** Notes as 81 comma-separated entries: the cell's candidate digits, empty for filled cells. */
export function encodeNotes(cand: ArrayLike<number>, values: ArrayLike<number>): string {
  return Array.from({ length: 81 }, (_, i) => (values[i] ? '' : digitsOf(cand[i]).join(''))).join(',');
}

export function decodeNotes(notes: string): number[] {
  const parts = notes.split(',');
  if (parts.length !== 81) throw new Error(`notes need 81 entries, got ${parts.length}`);
  return parts.map((p) => {
    let m = 0;
    for (const ch of p) m |= bit(+ch);
    return m;
  });
}

/** Candidates from the numbers alone (what Easy/Medium boards mean, since they show no notes). */
export function basicCandidates(values: ArrayLike<number>): number[] {
  return Array.from({ length: 81 }, (_, i) => {
    if (values[i]) return 0;
    let m = ALL;
    for (const p of PEERS[i]) if (values[p]) m &= ~bit(values[p]);
    return m;
  });
}

export const cellName = (i: number) => `r${Math.floor(i / 9) + 1}c${(i % 9) + 1}`;

/** "r2c8=1" for a placement, "r2c8-1 r2c9-7" for eliminations (sorted by cell). */
export function stepKey(st: Pick<Step, 'place' | 'elims'>): string {
  if (st.place) return `${cellName(st.place.cell)}=${st.place.digit}`;
  const m = new Map<number, number>();
  for (const e of st.elims ?? []) m.set(e.cell, (m.get(e.cell) ?? 0) | e.mask);
  return [...m.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([c, mask]) => `${cellName(c)}-${digitsOf(mask).join('')}`)
    .join(' ');
}

export interface Answer {
  place?: { cell: number; digit: number };
  /** cell -> mask of notes that come out */
  remove: Map<number, number>;
}

export function parseAnswer(key: string): Answer {
  const remove = new Map<number, number>();
  let place: Answer['place'];
  for (const tok of key.trim().split(/\s+/)) {
    const m = /^r([1-9])c([1-9])([=-])([1-9]+)$/.exec(tok);
    if (!m) throw new Error(`bad answer "${tok}"`);
    const cell = (+m[1] - 1) * 9 + (+m[2] - 1);
    if (m[3] === '=') place = { cell, digit: +m[4] };
    else {
      let mask = 0;
      for (const ch of m[4]) mask |= bit(+ch);
      remove.set(cell, (remove.get(cell) ?? 0) | mask);
    }
  }
  return { place, remove };
}

/** The solver state a lesson position stands for: its numbers, plus its notes (or, without notes, the basic candidates). */
export function positionState(pos: { values: string; notes?: string }): SolveState {
  const s = new SolveState(parse(pos.values));
  const cand = pos.notes ? decodeNotes(pos.notes) : basicCandidates(s.values);
  for (let i = 0; i < 81; i++) s.cand[i] = s.values[i] ? 0 : cand[i];
  return s;
}
