// Explaining hints for Sudoku (SPEC §12 Stage 9). Works from my board as it is: my numbers (all
// right once "mistakes first" has passed) and my notes. A cell without notes counts as "not noted
// yet": its candidates are what the numbers allow (like the Easy/Medium lesson boards).
//
// Order: (1) a wrong number, or notes missing the right number → "Something here is wrong".
// (2) a single from the numbers alone (lesson texts fit exactly). (3) a single that my notes make
// possible (own short texts). (4) the easiest elimination technique, on numbers + notes.
// Within the easiest level found, a step at the selected cell is preferred.

import {
  HOUSES,
  SolveState,
  TECH_LEVEL,
  TECH_ORDER,
  allSteps,
  bit,
  type Step,
  type Tech,
} from '../engine';
import { buildSteps, houseName, type LessonStep } from '../learn/steps';
import type { SudokuActive } from '../game/types';

export type SudokuWrong = 'number' | 'notes';

export type SudokuHint =
  | { kind: 'wrong'; cell: number; what: SudokuWrong }
  | {
      kind: 'step';
      tech: Tech;
      /** the lesson-style walk-through: [0] is the nudge, the rest is "Show why" */
      steps: LessonStep[];
      /** the board state the texts talk about (values + candidates) */
      state: SolveState;
      /** cells whose notes the board should show while the hint is open (cells without notes of my own) */
      ghostNotes: number[];
      place?: { cell: number; digit: number };
      /** notes to take out: cell → mask */
      remove?: Map<number, number>;
    };

const valueAt = (g: SudokuActive, i: number) => g.values.charCodeAt(i) - 48;

/** A wrong number, or a cell whose notes leave out the right number. The selected cell first. */
export function findSudokuMistake(g: SudokuActive, prefer: number | null): { cell: number; what: SudokuWrong } | null {
  const order = prefer === null ? [...Array(81).keys()] : [prefer, ...[...Array(81).keys()].filter((i) => i !== prefer)];
  for (const i of order) {
    const v = valueAt(g, i);
    if (v && g.values[i] !== g.solution[i]) return { cell: i, what: 'number' };
  }
  for (const i of order) {
    if (valueAt(g, i) || !g.notes[i]) continue;
    if (!(g.notes[i] & bit(+g.solution[i]))) return { cell: i, what: 'notes' };
  }
  return null;
}

const SINGLES: Tech[] = ['lastFreeCell', 'hiddenSingle', 'nakedSingle'];

/** Among one level's steps: the one that touches the selected cell, else the first. */
function pickStep(steps: Step[], prefer: number | null): Step {
  if (prefer !== null) {
    const hit = steps.find((st) => st.place?.cell === prefer || st.elims?.some((e) => e.cell === prefer));
    if (hit) return hit;
  }
  return steps[0];
}

/** The easiest level's steps among `techs`, in solver order. */
function easiest(s: SolveState, techs: Tech[]): Step[] {
  let level = 0;
  let found: Step[] = [];
  for (const t of techs) {
    if (level && TECH_LEVEL[t] > level) break;
    const st = allSteps(s, t);
    if (st.length) {
      level = TECH_LEVEL[t];
      found = found.concat(st);
    }
  }
  return found;
}

export function sudokuHint(g: SudokuActive, prefer: number | null): SudokuHint | null {
  const m = findSudokuMistake(g, prefer);
  if (m) return { kind: 'wrong', ...m };

  const values = Array.from({ length: 81 }, (_, i) => valueAt(g, i));
  if (!values.includes(0)) return null;
  const pref = prefer !== null && values[prefer] === 0 ? prefer : null;

  // (2) singles from the numbers alone
  const s0 = new SolveState(values);
  const plain = easiest(s0, SINGLES);
  if (plain.length) {
    const step = pickStep(plain, pref);
    return { kind: 'step', tech: step.tech, steps: buildSteps(step.tech, s0, step), state: s0, ghostNotes: [], place: step.place };
  }

  // numbers + my notes
  const s1 = new SolveState(values);
  for (let i = 0; i < 81; i++) if (!values[i] && g.notes[i]) s1.cand[i] &= g.notes[i];
  const noNotes = [...Array(81).keys()].filter((i) => !values[i] && !g.notes[i]);

  // (3) singles my notes make possible
  const noted = easiest(s1, SINGLES);
  if (noted.length) {
    const step = pickStep(noted, pref);
    const about = new Set<number>([step.place!.cell, ...(step.pattern?.houses ?? []).flatMap((h) => HOUSES[h])]);
    return { kind: 'step', tech: step.tech, steps: notedSingleSteps(s1, step), state: s1, ghostNotes: noNotes.filter((i) => about.has(i)), place: step.place };
  }

  // (4) eliminations
  const elimSteps = easiest(s1, TECH_ORDER.filter((t) => !SINGLES.includes(t)));
  if (!elimSteps.length) return null;
  const step = pickStep(elimSteps, pref);
  const remove = new Map<number, number>();
  for (const e of step.elims ?? []) remove.set(e.cell, (remove.get(e.cell) ?? 0) | e.mask);
  // Show the notes the reasoning uses in every empty cell it talks about that has none of mine.
  const about = new Set<number>([...(step.pattern?.cells ?? []), ...remove.keys()]);
  for (const h of step.pattern?.houses ?? []) for (const c of HOUSES[h]) about.add(c);
  for (const h of step.pattern?.cover ?? []) for (const c of HOUSES[h]) about.add(c);
  const ghostNotes = noNotes.filter((i) => about.has(i));
  return { kind: 'step', tech: step.tech, steps: buildSteps(step.tech, s1, step), state: s1, ghostNotes, remove };
}

/** Texts for a single that only my notes make possible (the lesson texts count numbers only). */
function notedSingleSteps(s: SolveState, step: Step): LessonStep[] {
  const { cell, digit } = step.place!;
  if (step.tech === 'nakedSingle') {
    return [
      { text: 'Look at this cell and its notes.', marks: { key: [cell], hl: new Map([[cell, s.cand[cell]]]) } },
      {
        text: `With the numbers around it and your notes, **${digit}** is the only number it can still be. That’s a naked single.`,
        marks: { key: [cell], hl: new Map([[cell, s.cand[cell]]]) },
      },
      { text: `So this cell is **${digit}**.`, marks: { place: step.place } },
    ];
  }
  const h = step.pattern!.houses[0];
  const b = bit(digit);
  const hl = new Map<number, number>();
  for (const c of HOUSES[h]) if (!s.values[c] && s.cand[c] & b) hl.set(c, b);
  return [
    { text: `Where can **${digit}** go in ${houseName(h)}?`, marks: { houses: [h] } },
    {
      text: `Your notes and the numbers leave only one cell in ${houseName(h)} that can still be **${digit}**. That’s a hidden single.`,
      marks: { houses: [h], key: [cell], hl },
    },
    { text: `So **${digit}** goes here.`, marks: { houses: [h], place: step.place } },
  ];
}

/**
 * "Do it" for an elimination: the notes after the step. A cell with notes of mine loses the notes
 * that go; a cell without any gets the notes the reasoning used, minus the ones that go.
 */
export function notesAfter(g: SudokuActive, state: SolveState, remove: Map<number, number>): number[] {
  const notes = g.notes.slice();
  for (const [c, mask] of remove) notes[c] = (notes[c] || state.cand[c]) & ~mask;
  return notes;
}

export const sudokuMistakeText = (what: SudokuWrong) =>
  what === 'number' ? 'This number isn’t right.' : 'The right number isn’t among this cell’s notes.';

/** Technique names, as the Learn tab has them. */
export const SUDOKU_TECH_NAME: Record<Tech, string> = {
  lastFreeCell: 'Last free cell',
  hiddenSingle: 'Hidden single',
  nakedSingle: 'Naked single',
  nakedPair: 'Naked pair',
  nakedTriple: 'Naked triple',
  pointing: 'Pointing pair / triple',
  claiming: 'Box–line (claiming)',
  hiddenPair: 'Hidden pair',
  hiddenTriple: 'Hidden triple',
  xWing: 'X-Wing',
  swordfish: 'Swordfish',
  nakedQuad: 'Naked quad',
  hiddenQuad: 'Hidden quad',
  xyWing: 'XY-Wing',
  simpleColoring: 'Simple coloring',
  xyChain: 'XY-Chain',
};
