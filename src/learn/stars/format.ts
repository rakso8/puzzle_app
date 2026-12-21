// Stars lessons (SPEC §7, Stage 8): how positions and answers are written down in positions.ts.
// Shared by the app, the position check (scripts/check-lessons.ts) and the finder script.
//
// A position is a bank puzzle's region map plus the solver's marks at that moment, n² characters
// in the game's own encoding (SPEC §9): '0' free, '1' ruled out (✕), '2' star.
// An answer is "r3c4*" (the cell that gets a star) or "r1c2x r1c5x" (the cells ruled out, by cell order).

import { parseStars, type StarsPuzzle } from '../../stars/grid';
import { StarsState, type StarsStep } from '../../stars/techniques';

export interface StarsPosition {
  /** bank puzzle it came from ("level-line") */
  src: string;
  /** the region map (n² letters) */
  regions: string;
  /** n² characters: '0' free, '1' ✕, '2' ★ */
  marks: string;
  /** what the technique gives: "r3c4*" (a star) or "r1c2x r1c5x" (cells ruled out) */
  answer: string;
}

export function encodeMarks(s: StarsState): string {
  return Array.from(s.cell, (v) => (v === 2 ? '2' : v === 1 ? '0' : '1')).join('');
}

/** The solver state a lesson position stands for. */
export function starsPositionState(pos: { regions: string; marks: string }): StarsState {
  const p = parseStars(pos.regions);
  const s = new StarsState(p);
  for (let i = 0; i < pos.marks.length; i++) s.cell[i] = pos.marks[i] === '2' ? 2 : pos.marks[i] === '1' ? 0 : 1;
  return s;
}

export const starsCellName = (n: number, i: number) => `r${Math.floor(i / n) + 1}c${(i % n) + 1}`;

export function starsStepKey(st: Pick<StarsStep, 'stars' | 'elims'>, n: number): string {
  if (st.stars.length) return st.stars.map((i) => `${starsCellName(n, i)}*`).join(' ');
  return [...st.elims].sort((a, b) => a - b).map((i) => `${starsCellName(n, i)}x`).join(' ');
}

export interface StarsAnswer {
  star?: number;
  out: number[];
}

export function parseStarsAnswer(key: string, n: number): StarsAnswer {
  const out: number[] = [];
  let star: number | undefined;
  for (const tok of key.trim().split(/\s+/)) {
    const m = /^r(\d+)c(\d+)([*x])$/.exec(tok);
    if (!m) throw new Error(`bad answer "${tok}"`);
    const i = (+m[1] - 1) * n + (+m[2] - 1);
    if (m[3] === '*') star = i;
    else out.push(i);
  }
  return { star, out };
}

export type { StarsPuzzle };
