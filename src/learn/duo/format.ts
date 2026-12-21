// Duo lessons (SPEC §7, Stage 8): how positions and answers are written down in positions.ts.
// Shared by the app, the position check (scripts/check-lessons.ts) and the finder script.
//
// A position is a bank puzzle (printed symbols + clues, the bank's encoding, SPEC §10) plus the
// symbols filled in at that moment, n² characters '0' empty, '1' ●, '2' ▲ (printed ones included).
// An answer is the symbols the technique fills in: "r2c3=1 r2c5=2", by cell order.

import { parseDuo } from '../../duo/grid';
import { DuoState, type DuoStep } from '../../duo/techniques';

export interface DuoPosition {
  /** bank puzzle it came from ("level-line") */
  src: string;
  /** the puzzle: printed symbols and clues (bank encoding) */
  puzzle: string;
  /** n² characters: '0' empty, '1' ●, '2' ▲ */
  values: string;
  /** what the technique gives: "r2c3=1 r2c5=2" */
  answer: string;
}

export function duoPositionState(pos: { puzzle: string; values: string }): DuoState {
  return new DuoState(parseDuo(pos.puzzle), Array.from(pos.values, Number));
}

export const duoCellName = (n: number, i: number) => `r${Math.floor(i / n) + 1}c${(i % n) + 1}`;

export function duoStepKey(st: Pick<DuoStep, 'place'>, n: number): string {
  return [...st.place]
    .sort((a, b) => a[0] - b[0])
    .map(([i, v]) => `${duoCellName(n, i)}=${v}`)
    .join(' ');
}

/** cell -> symbol */
export function parseDuoAnswer(key: string, n: number): Map<number, number> {
  const m = new Map<number, number>();
  for (const tok of key.trim().split(/\s+/)) {
    const x = /^r(\d+)c(\d+)=([12])$/.exec(tok);
    if (!x) throw new Error(`bad answer "${tok}"`);
    m.set((+x[1] - 1) * n + (+x[2] - 1), +x[3]);
  }
  return m;
}
