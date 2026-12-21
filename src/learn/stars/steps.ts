// Builds the step-by-step walk-through of a Stars lesson position from what the solver found there
// (SPEC §7.4, §14.13), so text and highlights always match the real position. Also picks the board's
// region tints, so the regions the text names get colours that are easy to tell apart and to name.

import type { StarsPuzzle } from '../../stars/grid';
import type { StarsState, StarsStep } from '../../stars/techniques';

/** What lights up on a Stars lesson board for one step (spotlight, SPEC §14.13). */
export interface StarsMarks {
  /** cells the step talks about: they keep their tint, everything else fades back */
  focus?: number[];
  /** key cells: thin orange ring */
  key?: number[];
  /** cells this step rules out: red ✕ */
  x?: number[];
  /** the star this step places: orange */
  star?: number;
  /** a star we only suppose: dashed orange outline */
  ghost?: number;
  /** cells that supposed star would rule out: orange ✕ */
  hit?: number[];
}

export interface StarsLessonStep {
  text: string;
  marks: StarsMarks;
  /** how this step reads in the practice answer ('' = left out; default: its text) */
  sum?: string;
}

/** Tint (1–10, SPEC §14.11) → its name in the lesson text. */
export const TINT_NAMES = ['', 'sand', 'green', 'lilac', 'peach', 'blue', 'yellow', 'teal', 'pink', 'grey', 'violet'];
/** Tints for regions the text names, most nameable first. */
const NAMED_TINTS = [5, 2, 8, 6, 3, 7];
/** Tints that look alike (they shouldn't touch, least of all a named region). */
const ALIKE: number[][] = [
  [1, 4, 6, 9],
  [3, 10, 8],
  [2, 7],
  [5, 10],
];
const alike = (a: number, b: number) => a === b || ALIKE.some((g) => g.includes(a) && g.includes(b));

/**
 * The tint per region (index into the puzzle's regionIds) for a lesson board: the regions in `named`
 * get blue, green, pink … in that order; the others get the remaining tints, avoiding look-alike
 * neighbours where possible (named neighbours count most). Deterministic.
 */
export function lessonTints(p: StarsPuzzle, named: number[]): number[] {
  const n = p.n;
  const k = p.regionIds.length;
  const idx = (i: number) => p.regionIds.indexOf(p.region[i]);
  const nb: Set<number>[] = Array.from({ length: k }, () => new Set());
  for (let i = 0; i < n * n; i++)
    for (const j of p.neighbours[i]) {
      const a = idx(i),
        b = idx(j);
      if (a !== b) nb[a].add(b);
    }
  const tint = new Array<number>(k).fill(0);
  named.forEach((g, j) => (tint[g] = NAMED_TINTS[j]));
  const free = () => [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].filter((t) => !tint.includes(t));
  const order = [...Array(k).keys()].filter((g) => !tint[g]).sort((a, b) => nb[b].size - nb[a].size || a - b);
  for (const g of order) {
    let best = 0,
      bestCost = Infinity;
    for (const t of free()) {
      let cost = 0;
      for (const h of nb[g]) if (tint[h] && alike(t, tint[h])) cost += named.includes(h) ? 10 : 1;
      if (cost < bestCost) (best = t), (bestCost = cost);
    }
    tint[g] = best;
  }
  return tint;
}

/** The region map with letters that pick those tints (a = tint 1 … j = tint 10), for StarsBoard. */
export function tintLetters(p: StarsPuzzle, tints: number[]): string {
  return p.region.map((r) => String.fromCharCode(96 + tints[p.regionIds.indexOf(r)])).join('');
}

/** The regions (indexes) a step's text names, in the order it names them. */
export function namedRegions(p: StarsPuzzle, step: StarsStep): number[] {
  return step.units.filter((u) => u >= 2 * p.n).map((u) => u - 2 * p.n);
}

const NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const num = (k: number) => NUM[k] ?? String(k);
const cap = (t: string) => t[0].toUpperCase() + t.slice(1);
const cells = (k: number) => `${k === 1 ? 'this cell gets' : `these **${num(k)} cells** get`} ✕`;

type Kind = 'row' | 'col' | 'region';

export function buildStarsSteps(s: StarsState, step: StarsStep, tints: number[]): StarsLessonStep[] {
  const p = s.p;
  const n = p.n;
  const kind = (u: number): Kind => (u < n ? 'row' : u < 2 * n ? 'col' : 'region');
  const unitName = (u: number) => (u < n ? `row ${u + 1}` : u < 2 * n ? `column ${u - n + 1}` : `the ${TINT_NAMES[tints[u - 2 * n]]} region`);
  /** "the blue and green regions", "rows 4 and 6", "columns 2, 5 and 7" */
  const groupName = (us: number[]) => {
    const k = kind(us[0]);
    const and = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
    if (k === 'region') return `the ${and(us.map((u) => `**${TINT_NAMES[tints[u - 2 * n]]}**`))} regions`;
    const nums = [...us].sort((a, b) => a - b).map((u) => String(k === 'row' ? u + 1 : u - n + 1));
    return `${k === 'row' ? 'rows' : 'columns'} ${and(nums)}`;
  };
  const free = (us: number[]) => us.flatMap((u) => s.free(u));
  const all = (us: number[]) => [...new Set(us.flatMap((u) => p.units[u]))];
  const bold = (t: string) => (t.startsWith('the ') ? `the **${t.slice(4)}**` : `**${t}**`);

  switch (step.tech) {
    case 'lastFreeCell': {
      const u = step.units[0];
      const star = step.stars[0];
      const out = p.kills[star].filter((i) => s.isFree(i));
      return [
        { text: `Look at ${bold(unitName(u))}. It still needs its star.`, marks: { focus: p.units[u] } },
        {
          text: `Every one of its cells but one is already ruled out. Only this cell is still free.`,
          marks: { focus: p.units[u], key: [star] },
        },
        {
          text: `So the star goes here. It rules out the rest of its row, column and region and the cells around it.`,
          marks: { focus: p.units[u], key: [star], star, x: out },
        },
      ];
    }

    case 'oneLine': {
      const [g, t] = step.units;
      const fg = s.free(g);
      const focus1 = p.units[g];
      const focus2 = all([g, t]);
      const G = unitName(g),
        T = unitName(t);
      const whereIn = kind(t) === 'region' ? `inside ${bold(T)}` : `in ${bold(T)}`;
      return [
        { text: `Look at ${bold(G)}. It still needs its star, and only **${num(fg.length)}** of its cells are free.`, marks: { focus: focus1, key: fg } },
        {
          text: `All of them are ${whereIn}. So wherever ${G}’s star goes, it is ${kind(t) === 'region' ? 'inside' : 'in'} ${T}.`,
          marks: { focus: focus2, key: fg },
        },
        {
          text: `${cap(T)} only gets one star, and it will be ${G}’s. So the rest of ${T} can’t hold a star: ${cells(step.elims.length)}.`,
          marks: { focus: focus2, key: fg, x: step.elims },
        },
      ];
    }

    case 'touch':
    case 'whatIf': {
      const u = step.units[0];
      const x = step.cell!;
      const fu = s.free(u);
      const U = unitName(u);
      const focus = [...p.units[u], x];
      const hitAll = p.kills[x].filter((i) => s.isFree(i));
      if (step.tech === 'touch')
        return [
          { text: `Look at ${bold(U)}. Only **${num(fu.length)}** of its cells can still hold its star.`, marks: { focus: p.units[u], key: fu } },
          {
            text: `Suppose this cell had a star. It touches ${fu.length === 2 ? 'both' : `all ${num(fu.length)}`} of them, and stars can’t touch, so it would rule them all out.`,
            marks: { focus, key: fu, ghost: x, hit: fu },
          },
          { text: `Then ${U} would have nowhere left for its star. So this cell can’t hold a star: it gets ✕.`, marks: { focus, key: fu, x: [x] } },
        ];
      return [
        { text: `Look at ${bold(U)}. Only **${num(fu.length)}** of its cells are still free.`, marks: { focus: p.units[u], key: fu } },
        {
          text: `Suppose this cell had a star. It would rule out its row, its column, its region and the cells around it…`,
          marks: { focus, ghost: x, hit: hitAll },
          sum: `A star in this cell would rule out its row, its column, its region and the cells around it, and with them every free cell of ${U}.`,
        },
        {
          text: `…and that includes every free cell of ${U}. ${cap(U)} would have nowhere left for its star.`,
          marks: { focus, key: fu, ghost: x, hit: fu },
          sum: '',
        },
        { text: `So this cell can’t hold a star: it gets ✕.`, marks: { focus, key: fu, x: [x] } },
      ];
    }

    case 'pairs':
    case 'groups': {
      const k = step.units.length / 2;
      const G = step.units.slice(0, k),
        T = step.units.slice(k);
      const fg = free(G);
      const gName = groupName(G),
        tName = groupName(T);
      const focus1 = all(G),
        focus2 = all([...G, ...T]);
      const inT = kind(T[0]) === 'region' ? 'inside' : 'in';
      return [
        { text: `Look at ${gName}. Each of them still needs its star.`, marks: { focus: focus1, key: fg } },
        {
          text: `All their free cells lie ${inT} ${tName}. So ${k === 2 ? 'both their stars are' : `all ${num(k)} of their stars are`} ${inT} ${tName}.`,
          marks: { focus: focus2, key: fg },
        },
        {
          text: `${cap(tName)} need exactly ${num(k)} stars between them, and ${gName} take them all. So the rest of ${tName} can’t hold a star: ${cells(step.elims.length)}.`,
          marks: { focus: focus2, key: fg, x: step.elims },
        },
      ];
    }
  }
}
