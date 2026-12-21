// Explaining hints for Stars (SPEC §12 Stage 9). Works from my board as it is: my stars (all right
// once "mistakes first" has passed) and my ✕ marks. A star rules out its row, column, region and the
// 8 cells around it even where I haven't put ✕ (the board shows those faintly while a hint is open).
//
// Order: (1) a wrong star, or a ✕ on a cell that needs a star → "Something here is wrong".
// (2) the easiest technique that makes progress; within its level, a step at the ringed cell.

import type { StarsActive } from '../game/types';
import { buildStarsSteps, type StarsLessonStep } from '../learn/stars/steps';
import { solutionCells } from '../stars/grid';
import { CROSS, STAR, markAt, puzzleOf } from '../stars/logic';
import { STARS_TECH_LEVEL, STARS_TECH_ORDER, StarsState, allStarsSteps, type StarsStep, type StarsTech } from '../stars/techniques';

export type StarsWrong = 'star' | 'cross';

export type StarsHint =
  | { kind: 'wrong'; cell: number; what: StarsWrong }
  | {
      kind: 'step';
      tech: StarsTech;
      steps: StarsLessonStep[];
      /** cells a star of mine rules out that have no ✕ yet (drawn faintly during the hint) */
      implied: number[];
      /** the star "Do it" places, or the cells it puts ✕ on */
      star?: number;
      elims: number[];
    };

/** The tint (1–10) of each region, by region index: the game's letters pick them (a = 1 … j = 10). */
export const gameTints = (g: StarsActive) => puzzleOf(g).regionIds.map((r) => r + 1);

export function findStarsMistake(g: StarsActive, prefer: number | null): { cell: number; what: StarsWrong } | null {
  const sol = new Set(solutionCells(g.solution));
  const n2 = g.size * g.size;
  const order = prefer === null ? [...Array(n2).keys()] : [prefer, ...[...Array(n2).keys()].filter((i) => i !== prefer)];
  for (const i of order) if (markAt(g, i) === STAR && !sol.has(i)) return { cell: i, what: 'star' };
  for (const i of order) if (markAt(g, i) === CROSS && sol.has(i)) return { cell: i, what: 'cross' };
  return null;
}

export function starsHint(g: StarsActive, prefer: number | null): StarsHint | null {
  const m = findStarsMistake(g, prefer);
  if (m) return { kind: 'wrong', ...m };
  const p = puzzleOf(g);
  const n2 = g.size * g.size;
  const stars: number[] = [];
  const crosses: number[] = [];
  for (let i = 0; i < n2; i++) {
    const k = markAt(g, i);
    if (k === STAR) stars.push(i);
    else if (k === CROSS) crosses.push(i);
  }
  const s = new StarsState(p, stars, crosses);
  if (s.solved()) return null;
  const implied = [...Array(n2).keys()].filter((i) => markAt(g, i) === 0 && s.cell[i] === 0);

  let level = 0;
  let found: StarsStep[] = [];
  for (const t of STARS_TECH_ORDER) {
    if (level && STARS_TECH_LEVEL[t] > level) break;
    const st = allStarsSteps(s, t);
    if (st.length) {
      level = STARS_TECH_LEVEL[t];
      found = found.concat(st);
    }
  }
  if (!found.length) return null;
  const step = (prefer !== null && found.find((st) => st.stars.includes(prefer) || st.elims.includes(prefer) || st.cell === prefer)) || found[0];
  return {
    kind: 'step',
    tech: step.tech,
    steps: buildStarsSteps(s, step, gameTints(g)),
    implied,
    star: step.stars[0],
    elims: step.elims,
  };
}

export const starsMistakeText = (what: StarsWrong) => (what === 'star' ? 'This star doesn’t belong here.' : 'This ✕ isn’t right.');

/** Technique names, as the Learn tab has them. */
export const STARS_TECH_NAME: Record<StarsTech, string> = {
  lastFreeCell: 'Last free cell',
  oneLine: 'One row or column',
  touch: 'Touching all',
  pairs: 'Two by two',
  groups: 'Bigger groups',
  whatIf: 'What if',
};
