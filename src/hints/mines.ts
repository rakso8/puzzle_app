// Explaining hints for Mines (SPEC §5A.6, §12 Stage 9, §14.15). Works from my board as it is: my
// open cells, opened mines and my flags (all right once "mistakes first" has passed).
//
// Order: (1) a wrong flag → "Something here is wrong". (2) the easiest technique that makes progress,
// near the cell I touched last. The walk-through text and highlights are built from what the solver
// found (buildMinesSteps, reused by the lessons in Stage 11).

import type { MinesActive } from '../game/types';
import { neighbours } from '../mines/field';
import { boardOf, isWrongFlag, started } from '../mines/logic';
import { MINE, OPEN, UNKNOWN, constraintOf, findStep, type Board, type MinesStep, type MinesTech } from '../mines/solver';

/** What the board shows for one sentence of a walk-through (SPEC §14.15: the spotlight). */
export interface MinesMarks {
  /** Cells that stay bright; the rest fades back. */
  spot?: number[];
  /** Numbers the sentence reads (orange ring). */
  keys?: number[];
  /** Cells to open (orange circle) and to flag (dashed flag). */
  opens?: number[];
  flags?: number[];
  /** "What if": cells only supposed, as mines (dashed flag) or safe (dashed circle). */
  supMines?: number[];
  supSafe?: number[];
  /** The number that can't be right (red ring), or a wrong flag. */
  bad?: number | null;
}

export interface MinesLessonStep {
  text: string;
  marks: MinesMarks;
}

export type MinesHint =
  | { kind: 'wrong'; cell: number }
  | { kind: 'step'; tech: MinesTech; steps: MinesLessonStep[]; safe: number[]; mines: number[] };

export const MINES_TECH_NAME: Record<MinesTech, string> = {
  full: 'Count is full',
  all: 'All must be mines',
  overlap: 'Overlap',
  left: 'Mines left',
  whatif: 'What if',
};

export const minesMistakeText = () => 'This flag isn’t right.';

const plural = (k: number, one: string, many: string) => (k === 1 ? one : many);
const mineWord = (k: number) => `${k} ${plural(k, 'mine', 'mines')}`;
const cellWord = (k: number) => `${k} closed ${plural(k, 'cell', 'cells')}`;

/** A number and the closed cells it still has to decide (and its found mines). */
function around(b: Board, a: number): number[] {
  return [a, ...[...neighbours(b.w, b.h)[a]].filter((j) => b.st[j] === UNKNOWN || b.st[j] === MINE)];
}
const uniq = (xs: number[]) => [...new Set(xs)];

/** The walk-through of a step, one sentence at a time with its highlights. The first sentence is the nudge. */
export function buildMinesSteps(b: Board, s: MinesStep): MinesLessonStep[] {
  const nbs = neighbours(b.w, b.h);
  const openThem = (k: number) => (k === 1 ? 'Open it.' : 'Open them.');
  const flagThem = (k: number) => (k === 1 ? 'Flag it.' : 'Flag them.');
  const doneMarks = { opens: s.safe, flags: s.mines };

  if (s.tech === 'full' || s.tech === 'all') {
    const a = s.nums[0];
    const N = b.num[a];
    const c = constraintOf(b, a);
    const found = N - c.need;
    const spot = around(b, a);
    const look = { spot, keys: [a] };
    if (s.tech === 'full')
      return [
        { text: `Look at this **${N}**. It already touches ${mineWord(N)} you’ve found.`, marks: look },
        { text: `So its count is full: its other ${cellWord(c.cells.length)} ${plural(c.cells.length, 'is', 'are')} safe. ${openThem(c.cells.length)}`, marks: { ...look, ...doneMarks } },
      ];
    const first = found
      ? `Look at this **${N}**. It still needs ${mineWord(c.need)}, and has exactly ${cellWord(c.cells.length)} left around it.`
      : `Look at this **${N}**. It has exactly ${cellWord(c.cells.length)} around it.`;
    return [
      { text: first, marks: look },
      { text: `So ${c.cells.length === 1 ? 'it is a mine' : `all ${c.cells.length} are mines`}. ${flagThem(c.cells.length)}`, marks: { ...look, ...doneMarks } },
    ];
  }

  if (s.tech === 'overlap') {
    const [a, c] = s.nums;
    const A = b.num[a],
      B = b.num[c];
    const na = s.na!,
      nb = s.nb!;
    const nameA = `the **${A}**`;
    const nameB = A === B ? `the other **${B}**` : `the **${B}**`;
    const spot = uniq([...around(b, a), ...around(b, c)]);
    const look = { spot, keys: [a, c] };
    const sharedLook = { spot: uniq([a, c, ...s.shared!]), keys: [a, c] };
    const first = { text: A === B ? `Look at these two **${A}**s together.` : `Look at the **${A}** and the **${B}** together.`, marks: look };
    const k = s.mines.length,
      z = s.safe.length;
    if (k && !z)
      return [
        first,
        {
          text: `Every closed cell of ${nameA} also touches ${nameB}, and ${nameA} still needs ${mineWord(na)}. So ${na} of ${nameB}’s mines are in those shared cells.`,
          marks: sharedLook,
        },
        {
          text: `${cap(nameB)} needs ${nb}, so its other ${cellWord(k)} ${k === 1 ? 'is a mine' : 'are all mines'}. ${flagThem(k)}`,
          marks: { ...look, ...doneMarks },
        },
      ];
    if (z && !k)
      return [
        first,
        { text: `Every closed cell of ${nameB} also touches ${nameA}, and ${nameB} still needs ${mineWord(nb)} there.`, marks: sharedLook },
        {
          text: `That’s all ${nameA} needs too, so its other ${cellWord(z)} ${plural(z, 'is', 'are')} safe. ${openThem(z)}`,
          marks: { ...look, ...doneMarks },
        },
      ];
    return [
      first,
      {
        text: `${cap(nameB)} still needs ${mineWord(nb)}. The cells it shares with ${nameA} can hold only ${na}, so its other ${cellWord(k)} must ${k === 1 ? 'be a mine' : 'all be mines'}.`,
        marks: { ...sharedLook, flags: s.mines },
      },
      {
        text: `Then ${nameA}’s ${na === 1 ? 'mine is' : 'mines are'} in the shared cells, so its other ${cellWord(z)} ${plural(z, 'is', 'are')} safe. Flag the mines and open the safe ${plural(z, 'cell', 'cells')}.`,
        marks: { ...look, ...doneMarks },
      },
    ];
  }

  if (s.tech === 'left') {
    const left = s.left!;
    const closed = [...Array(b.st.length).keys()].filter((i) => b.st[i] === UNKNOWN);
    if (!s.nums.length) {
      const look = { spot: closed };
      if (left === 0)
        return [
          { text: 'Look at the mine counter: every mine has been found.', marks: look },
          { text: `So the last ${cellWord(closed.length)} ${plural(closed.length, 'is', 'are')} safe. ${openThem(closed.length)}`, marks: { ...look, ...doneMarks } },
        ];
      return [
        { text: `Look at the mine counter: ${mineWord(left)} to find, and exactly ${cellWord(closed.length)} left.`, marks: look },
        { text: `So they’re all mines. ${flagThem(closed.length)}`, marks: { ...look, ...doneMarks } },
      ];
    }
    const spot = uniq(s.nums.flatMap((a) => around(b, a)));
    return [
      { text: `Look at the mine counter: ${mineWord(left)} left to find.`, marks: { spot: closed } },
      {
        text: `These numbers still need ${left} between them, and they don’t share any closed cells. So all ${mineWord(left)} are next to them.`,
        marks: { spot, keys: s.nums },
      },
      { text: `Every other closed cell is safe. ${openThem(s.safe.length)}`, marks: { spot: uniq([...spot, ...s.safe]), keys: s.nums, ...doneMarks } },
    ];
  }

  // What if
  const c = s.cell!;
  const m = s.supposeMine!;
  const follows = s.follows!;
  const fm = follows.filter((x) => x.mine).map((x) => x.cell);
  const fs = follows.filter((x) => !x.mine).map((x) => x.cell);
  const nearNums = (cells: number[]) => uniq(cells.flatMap((x) => [...nbs[x]].filter((j) => b.st[j] === OPEN)));
  const sup = m ? { supMines: [c] } : { supSafe: [c] };
  const chain = [c, ...fm, ...fs];
  const spot = uniq([...chain, ...nearNums(chain), ...(s.bad! >= 0 ? around(b, s.bad!) : [])]);
  const steps: MinesLessonStep[] = [
    { text: 'Look at this closed cell and the numbers around it.', marks: { spot: uniq([c, ...nearNums([c])]), keys: nearNums([c]) } },
    { text: m ? 'Suppose it is a mine.' : 'Suppose it is safe.', marks: { spot: uniq([c, ...nearNums([c])]), ...sup } },
  ];
  if (follows.length) {
    const parts = [fm.length ? `${fm.length} more ${plural(fm.length, 'mine', 'mines')}` : '', fs.length ? `${fs.length} safe ${plural(fs.length, 'cell', 'cells')}` : ''].filter(Boolean);
    steps.push({
      text: `Then the numbers around it decide more cells: ${parts.join(' and ')}.`,
      marks: { spot, supMines: m ? [c, ...fm] : fm, supSafe: m ? fs : [c, ...fs] },
    });
  }
  // Why it breaks: the number with too many mines or too few cells left (or the mine counter).
  const t: Board = { ...b, st: b.st.slice() };
  t.st[c] = m ? MINE : 1;
  for (const x of follows) t.st[x.cell] = x.mine ? MINE : 1;
  let why: string;
  if (s.bad! >= 0) {
    const N = b.num[s.bad!];
    const k = constraintOf(t, s.bad!);
    why = k.need < 0 ? `But then this **${N}** would have too many mines around it.` : `But then this **${N}** wouldn’t have enough closed cells left for its mines.`;
  } else {
    let known = 0;
    for (const v of t.st) if (v === MINE) known++;
    why = known > b.mines ? 'But then there would be more mines than the counter has left.' : 'But then there wouldn’t be enough closed cells left for the mines still to find.';
  }
  steps.push({
    text: why,
    marks: { spot, supMines: m ? [c, ...fm] : fm, supSafe: m ? fs : [c, ...fs], bad: s.bad! >= 0 ? s.bad! : null },
  });
  steps.push({
    text: m ? 'So it can’t be a mine: it’s safe. Open it.' : 'So it can’t be safe: it’s a mine. Flag it.',
    marks: { spot: uniq([c, ...nearNums([c])]), ...doneMarks },
  });
  return steps;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function findMinesMistake(g: MinesActive, prefer: number | null): number | null {
  if (prefer !== null && isWrongFlag(g, prefer)) return prefer;
  for (let i = 0; i < g.cells.length; i++) if (isWrongFlag(g, i)) return i;
  return null;
}

export function minesHint(g: MinesActive, prefer: number | null): MinesHint | null {
  if (!started(g)) return null;
  const wrong = findMinesMistake(g, prefer);
  if (wrong !== null) return { kind: 'wrong', cell: wrong };
  const b = boardOf(g);
  const s = findStep(b, prefer);
  if (!s) return null;
  return { kind: 'step', tech: s.tech, steps: buildMinesSteps(b, s), safe: s.safe, mines: s.mines };
}
