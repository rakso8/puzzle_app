// Explaining hints for Duo (SPEC §12 Stage 9). Works from my board as it is: printed symbols and my
// symbols (all right once "mistakes first" has passed).
//
// Order: (1) a wrong symbol → "Something here is wrong". (2) the easiest technique that makes
// progress; within its level, a step that fills the ringed cell. ("What if" keeps the solver's
// choice of the try that breaks fastest.)

import type { DuoActive } from '../game/types';
import { buildDuoSteps, type DuoLessonStep } from '../learn/duo/steps';
import { EMPTY } from '../duo/grid';
import { isGiven, puzzleOf, rightValue, valueAt } from '../duo/logic';
import { DUO_TECH_LEVEL, DUO_TECH_ORDER, DuoState, allDuoSteps, findDuoStep, type DuoStep, type DuoTech } from '../duo/techniques';

export type DuoHint =
  | { kind: 'wrong'; cell: number }
  | { kind: 'step'; tech: DuoTech; steps: DuoLessonStep[]; place: [number, number][] };

export function findDuoMistake(g: DuoActive, prefer: number | null): number | null {
  const n2 = g.size * g.size;
  const order = prefer === null ? [...Array(n2).keys()] : [prefer, ...[...Array(n2).keys()].filter((i) => i !== prefer)];
  for (const i of order) if (!isGiven(g, i) && valueAt(g, i) !== EMPTY && valueAt(g, i) !== rightValue(g, i)) return i;
  return null;
}

export function duoHint(g: DuoActive, prefer: number | null): DuoHint | null {
  const m = findDuoMistake(g, prefer);
  if (m !== null) return { kind: 'wrong', cell: m };
  const n2 = g.size * g.size;
  const s = new DuoState(puzzleOf(g), Array.from({ length: n2 }, (_, i) => valueAt(g, i)));
  if (s.solved()) return null;

  let level = 0;
  let found: DuoStep[] = [];
  for (const t of DUO_TECH_ORDER) {
    if (level && DUO_TECH_LEVEL[t] > level) break;
    // "What if": only the solver's own pick (the try that breaks fastest), so the chain stays short.
    const st = t === 'whatIf' ? [findDuoStep(s)].filter((x): x is DuoStep => x?.tech === 'whatIf') : allDuoSteps(s, t);
    if (st.length) {
      level = DUO_TECH_LEVEL[t];
      found = found.concat(st);
    }
  }
  if (!found.length) return null;
  const step = (prefer !== null && found.find((st) => st.place.some(([i]) => i === prefer))) || found[0];
  return { kind: 'step', tech: step.tech, steps: buildDuoSteps(s, step), place: step.place };
}

export const DUO_MISTAKE_TEXT = 'This symbol isn’t right.';

/** Technique names, as the Learn tab has them. */
export const DUO_TECH_NAME: Record<DuoTech, string> = {
  pairs: 'Pairs',
  gaps: 'Gaps',
  clues: 'Clues',
  counting: 'Counting',
  cluePairs: 'Clue pairs',
  lineCheck: 'Line check',
  whatIf: 'What if',
};
