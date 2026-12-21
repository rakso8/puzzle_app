// Stars: the technique solver and grader (SPEC §4.2). It solves a puzzle the way a person would,
// always using the easiest technique that makes progress, and a puzzle's level is the hardest
// technique it needed. The same code gives the hints, and later the lessons (Stage 8).
//
// The techniques, easiest first:
//   lastFreeCell  — a row, column or region with only one cell left that can hold a star.
//                   (Placing a star always rules out its row, column, region and the 8 touching cells.)
//   oneLine       — a region whose free cells are all in one row (or column) claims that row:
//                   the rest of the row is ruled out. And the reverse: a row whose free cells
//                   are all in one region rules out the rest of that region.
//   touch         — a cell that touches every free cell of some row, column or region can't hold a
//                   star (a star there would leave that row, column or region with nowhere to go).
//   pairs         — two regions whose free cells fit in two rows (or columns) claim both rows' stars,
//                   and the reverse (two rows inside two regions).
//   groups        — the same with three or four regions and rows/columns.
//   whatIf        — a cell is ruled out if a star there would leave some row, column or region
//                   with no free cell (counting everything that star rules out).

import type { StarsPuzzle } from './grid';

export type StarsTech = 'lastFreeCell' | 'oneLine' | 'touch' | 'pairs' | 'groups' | 'whatIf';

/** The level each technique belongs to (1 Easy … 4 Expert). */
export const STARS_TECH_LEVEL: Record<StarsTech, number> = {
  lastFreeCell: 1,
  oneLine: 2,
  touch: 2,
  pairs: 3,
  groups: 4,
  whatIf: 4,
};

export const STARS_TECH_ORDER: StarsTech[] = ['lastFreeCell', 'oneLine', 'touch', 'pairs', 'groups', 'whatIf'];

export interface StarsStep {
  tech: StarsTech;
  /** Stars this step places. */
  stars: number[];
  /** Cells this step rules out (not counting what a placed star rules out by itself). */
  elims: number[];
  /** The units (rows 0..n-1, columns n..2n-1, regions 2n..) that make the pattern. */
  units: number[];
  /** The cell the reasoning starts from (touch, whatIf). */
  cell?: number;
}

const FREE = 1;
const STAR = 2;

export class StarsState {
  readonly p: StarsPuzzle;
  /** Per cell: 0 ruled out, 1 free, 2 star. */
  readonly cell: Uint8Array;

  constructor(p: StarsPuzzle, stars: number[] = [], out: number[] = []) {
    this.p = p;
    this.cell = new Uint8Array(p.n * p.n).fill(FREE);
    for (const i of out) this.cell[i] = 0;
    for (const i of stars) this.placeStar(i);
  }

  clone(): StarsState {
    const s = Object.create(StarsState.prototype) as StarsState;
    (s as { p: StarsPuzzle }).p = this.p;
    (s as { cell: Uint8Array }).cell = this.cell.slice();
    return s;
  }

  placeStar(i: number) {
    this.cell[i] = STAR;
    for (const j of this.p.kills[i]) if (this.cell[j] === FREE) this.cell[j] = 0;
  }

  isFree(i: number) {
    return this.cell[i] === FREE;
  }

  hasStar(u: number) {
    return this.p.units[u].some((i) => this.cell[i] === STAR);
  }

  free(u: number): number[] {
    return this.p.units[u].filter((i) => this.cell[i] === FREE);
  }

  /** Units that still need their star. */
  openUnits(): number[] {
    const out: number[] = [];
    for (let u = 0; u < this.p.units.length; u++) if (!this.hasStar(u)) out.push(u);
    return out;
  }

  solved(): boolean {
    return this.cell.reduce((a, v) => a + (v === STAR ? 1 : 0), 0) === this.p.n && this.openUnits().length === 0;
  }

  /** A unit that needs a star but has no free cell left. */
  broken(): boolean {
    return this.openUnits().some((u) => this.free(u).length === 0);
  }

  apply(step: StarsStep) {
    for (const i of step.elims) if (this.cell[i] === FREE) this.cell[i] = 0;
    for (const i of step.stars) this.placeStar(i);
  }
}

// ---------------------------------------------------------------- the techniques

// Each technique returns the steps it finds: just the first one, or with `all` every one (used by
// the Learn lessons to check that a position can be read in exactly one way).

function lastFreeCell(s: StarsState, all = false): StarsStep[] {
  const out: StarsStep[] = [];
  for (const u of s.openUnits()) {
    const f = s.free(u);
    if (f.length === 1) {
      out.push({ tech: 'lastFreeCell', stars: [f[0]], elims: [], units: [u] });
      if (!all) break;
    }
  }
  return out;
}

type Kind = 'row' | 'col' | 'region';
const kindOf = (p: StarsPuzzle, u: number): Kind => (u < p.n ? 'row' : u < 2 * p.n ? 'col' : 'region');

function* combinations(items: number[], k: number, start = 0, acc: number[] = []): Generator<number[]> {
  if (acc.length === k) {
    yield acc.slice();
    return;
  }
  for (let i = start; i <= items.length - (k - acc.length); i++) {
    acc.push(items[i]);
    yield* combinations(items, k, i + 1, acc);
    acc.pop();
  }
}

/** The pairs of unit kinds a confinement can link: k units of the first kind inside k of the second. */
const LINKS: [Kind, Kind][] = [
  ['region', 'row'],
  ['region', 'col'],
  ['row', 'region'],
  ['col', 'region'],
  ['row', 'col'],
  ['col', 'row'],
];

/**
 * k open units of one kind whose free cells all lie inside k units of another kind: those k units'
 * stars are all inside the first k, so the rest of the second k units is ruled out.
 */
function confinement(s: StarsState, k: number, tech: StarsTech, all = false): StarsStep[] {
  const out: StarsStep[] = [];
  const p = s.p;
  const open = s.openUnits();
  const byKind: Record<Kind, number[]> = { row: [], col: [], region: [] };
  for (const u of open) byKind[kindOf(p, u)].push(u);
  for (const [a, b] of LINKS) {
    if (k === 1 && a !== 'region' && b !== 'region') continue; // a row inside one column is a last free cell
    for (const group of combinations(byKind[a], k)) {
      const inside = new Set<number>();
      for (const u of group) for (const i of s.free(u)) inside.add(i);
      if (!inside.size) continue;
      const targets = new Set<number>();
      for (const i of inside) {
        const t = p.unitsOf[i].find((x) => kindOf(p, x) === b)!;
        targets.add(t);
        if (targets.size > k) break;
      }
      if (targets.size !== k) continue;
      const elims: number[] = [];
      for (const t of targets) for (const i of s.free(t)) if (!inside.has(i)) elims.push(i);
      if (elims.length) {
        out.push({ tech, stars: [], elims: elims.sort((x, y) => x - y), units: [...group, ...targets] });
        if (!all) return out;
      }
    }
  }
  return out;
}

/** A free cell that touches (or, for whatIf, rules out) every free cell of some open unit. */
function ruleOut(s: StarsState, tech: 'touch' | 'whatIf', all = false): StarsStep[] {
  const p = s.p;
  const open = s.openUnits();
  const out: StarsStep[] = [];
  for (let x = 0; x < p.n * p.n; x++) {
    if (!s.isFree(x)) continue;
    const hit = new Set(tech === 'touch' ? p.neighbours[x] : p.kills[x]);
    for (const u of open) {
      if (p.unitsOf[x].includes(u)) continue;
      const f = s.free(u);
      if (f.length && f.every((i) => hit.has(i))) {
        out.push({ tech, stars: [], elims: [x], units: [u], cell: x });
        if (!all) return out;
      }
    }
  }
  return out;
}

/** The easiest step that makes progress, or null when the solver is stuck. */
export function findStarsStep(s: StarsState): StarsStep | null {
  return (
    lastFreeCell(s)[0] ??
    confinement(s, 1, 'oneLine')[0] ??
    ruleOut(s, 'touch')[0] ??
    confinement(s, 2, 'pairs')[0] ??
    confinement(s, 3, 'groups')[0] ??
    confinement(s, 4, 'groups')[0] ??
    ruleOut(s, 'whatIf')[0] ??
    null
  );
}

/** Every step one technique can make in this position (Learn: a lesson position must allow exactly one). */
export function allStarsSteps(s: StarsState, tech: StarsTech): StarsStep[] {
  switch (tech) {
    case 'lastFreeCell':
      return lastFreeCell(s, true);
    case 'oneLine':
      return confinement(s, 1, 'oneLine', true);
    case 'touch':
      return ruleOut(s, 'touch', true);
    case 'pairs':
      return confinement(s, 2, 'pairs', true);
    case 'groups':
      return [...confinement(s, 3, 'groups', true), ...confinement(s, 4, 'groups', true)];
    case 'whatIf':
      return ruleOut(s, 'whatIf', true);
  }
}

export interface StarsGrade {
  /** 1–4, or 0 if the techniques above can't solve it. */
  level: number;
  /** How often each technique was used. */
  used: Partial<Record<StarsTech, number>>;
  /** The stars in the order the solver found them. */
  order: number[];
}

export function gradeStars(p: StarsPuzzle): StarsGrade {
  const s = new StarsState(p);
  const used: Partial<Record<StarsTech, number>> = {};
  const order: number[] = [];
  let level = 1;
  for (let guard = 0; guard < 2000 && !s.solved(); guard++) {
    if (s.broken()) return { level: 0, used, order };
    const step = findStarsStep(s);
    if (!step) return { level: 0, used, order };
    used[step.tech] = (used[step.tech] ?? 0) + 1;
    level = Math.max(level, STARS_TECH_LEVEL[step.tech]);
    order.push(...step.stars);
    s.apply(step);
  }
  return s.solved() ? { level, used, order } : { level: 0, used, order };
}
