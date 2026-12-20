// Technique solver: solves a puzzle the way a person would, always using the
// easiest technique that makes progress. It uses ONLY the techniques in SPEC §3.1,
// so every graded puzzle can be solved with what the Learn tab teaches.
// Used by the generator (grading) and by the app (hints).

import {
  ALL,

  HOUSES,
  PEERS,
  POP,
  bit,
  boxOf,
  colOf,
  combinations,
  digitsOf,
  onlyDigit,
  rowOf,
  sees,
} from './grid';

export type Tech =
  | 'lastFreeCell'
  | 'hiddenSingle'
  | 'nakedSingle'
  | 'nakedPair'
  | 'nakedTriple'
  | 'pointing'
  | 'claiming'
  | 'hiddenPair'
  | 'hiddenTriple'
  | 'xWing'
  | 'swordfish'
  | 'nakedQuad'
  | 'hiddenQuad'
  | 'xyWing'
  | 'simpleColoring'
  | 'xyChain';

/** Difficulty level (1 Easy … 6 Extreme) that each technique belongs to. */
export const TECH_LEVEL: Record<Tech, number> = {
  lastFreeCell: 1,
  hiddenSingle: 1,
  nakedSingle: 2,
  nakedPair: 3,
  nakedTriple: 3,
  pointing: 4,
  claiming: 4,
  hiddenPair: 4,
  hiddenTriple: 4,
  xWing: 5,
  swordfish: 5,
  nakedQuad: 5,
  hiddenQuad: 5,
  xyWing: 6,
  simpleColoring: 6,
  xyChain: 6,
};

export interface Placement {
  cell: number;
  digit: number;
}
export interface Elimination {
  cell: number;
  mask: number; // candidates removed from this cell
}
/**
 * What makes a step work, for the Learn tab's explanations (the solver itself ignores it).
 * cells: the pattern's cells (pair cells, wing cells with the pivot first, a chain in order, ...);
 * digits: the digits it is about; houses: the houses it lives in (fish: the base lines);
 * cover: fish only, the cover lines; colors: simple coloring only, the two colour groups.
 */
export interface Pattern {
  cells: number[];
  digits: number[];
  houses: number[];
  cover?: number[];
  colors?: [number[], number[]];
  rule?: 'wrap' | 'trap';
}

export interface Step {
  tech: Tech;
  place?: Placement;
  elims?: Elimination[];
  pattern?: Pattern;
}

/** A position being solved: placed values plus pencil-mark candidates. */
export class SolveState {
  values: Int8Array;
  cand: Int16Array;

  constructor(grid: ArrayLike<number>) {
    this.values = new Int8Array(81);
    this.cand = new Int16Array(81).fill(ALL);
    for (let i = 0; i < 81; i++) if (grid[i]) this.place(i, grid[i]);
  }

  place(cell: number, d: number) {
    this.values[cell] = d;
    this.cand[cell] = 0;
    const b = bit(d);
    for (const p of PEERS[cell]) this.cand[p] &= ~b;
  }

  apply(step: Step) {
    if (step.place) this.place(step.place.cell, step.place.digit);
    if (step.elims) for (const e of step.elims) this.cand[e.cell] &= ~e.mask;
  }

  solved() {
    for (let i = 0; i < 81; i++) if (!this.values[i]) return false;
    return true;
  }
}

// ---------------------------------------------------------------- singles

/** Every single available right now (used for hints, so we can pick the nicest one). */
export function allSingles(s: SolveState): (Placement & { tech: Tech })[] {
  const out: (Placement & { tech: Tech })[] = [];
  const seen = new Set<number>();
  const push = (cell: number, digit: number, tech: Tech) => {
    if (seen.has(cell)) return;
    seen.add(cell);
    out.push({ cell, digit, tech });
  };
  for (const h of HOUSES) {
    let empty = -1;
    let n = 0;
    for (const c of h) if (!s.values[c]) (n++, (empty = c));
    if (n === 1) push(empty, onlyDigit(s.cand[empty]), 'lastFreeCell');
  }
  for (const h of houseOrder) {
    for (let d = 1; d <= 9; d++) {
      const b = bit(d);
      let pos = -1;
      let n = 0;
      for (const c of HOUSES[h]) if (s.cand[c] & b) (n++, (pos = c));
      if (n === 1) push(pos, d, 'hiddenSingle');
    }
  }
  for (let i = 0; i < 81; i++) if (!s.values[i] && POP[s.cand[i]] === 1) push(i, onlyDigit(s.cand[i]), 'nakedSingle');
  return out;
}

// Boxes first: that's where people spot hidden singles most easily.
const houseOrder = [18, 19, 20, 21, 22, 23, 24, 25, 26, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17];

// Every technique is a generator that yields each step it can find, easiest-to-spot first.
// The solver only ever takes the first one; the Learn tab's checks look at all of them.

function* lastFreeCell(s: SolveState): Generator<Step> {
  for (let h = 0; h < 27; h++) {
    let empty = -1;
    let n = 0;
    for (const c of HOUSES[h]) if (!s.values[c]) (n++, (empty = c));
    if (n === 1 && s.cand[empty]) {
      const digit = onlyDigit(s.cand[empty]);
      yield { tech: 'lastFreeCell', place: { cell: empty, digit }, pattern: { cells: [empty], digits: [digit], houses: [h] } };
    }
  }
}

function* hiddenSingle(s: SolveState): Generator<Step> {
  for (const h of houseOrder) {
    for (let d = 1; d <= 9; d++) {
      const b = bit(d);
      let pos = -1;
      let n = 0;
      for (const c of HOUSES[h]) if (s.cand[c] & b) (n++, (pos = c));
      if (n === 1) yield { tech: 'hiddenSingle', place: { cell: pos, digit: d }, pattern: { cells: [pos], digits: [d], houses: [h] } };
    }
  }
}

function* nakedSingle(s: SolveState): Generator<Step> {
  for (let i = 0; i < 81; i++)
    if (!s.values[i] && POP[s.cand[i]] === 1) {
      const digit = onlyDigit(s.cand[i]);
      yield { tech: 'nakedSingle', place: { cell: i, digit }, pattern: { cells: [i], digits: [digit], houses: [] } };
    }
}

// ---------------------------------------------------------------- subsets

function* nakedSubset(s: SolveState, n: number, tech: Tech): Generator<Step> {
  for (let hi = 0; hi < 27; hi++) {
    const h = HOUSES[hi];
    const cells = h.filter((c) => !s.values[c] && POP[s.cand[c]] >= 2 && POP[s.cand[c]] <= n);
    if (cells.length < n) continue;
    for (const combo of combinations(cells, n)) {
      let union = 0;
      for (const c of combo) union |= s.cand[c];
      if (POP[union] !== n) continue;
      const elims: Elimination[] = [];
      for (const c of h) {
        if (s.values[c] || combo.includes(c)) continue;
        const m = s.cand[c] & union;
        if (m) elims.push({ cell: c, mask: m });
      }
      if (elims.length) yield { tech, elims, pattern: { cells: combo, digits: digitsOf(union), houses: [hi] } };
    }
  }
}

function* hiddenSubset(s: SolveState, n: number, tech: Tech): Generator<Step> {
  for (let hi = 0; hi < 27; hi++) {
    const h = HOUSES[hi];
    // positions (as list) of each digit still open in this house
    const digits: number[] = [];
    const posOf: number[][] = [];
    for (let d = 1; d <= 9; d++) {
      const pos = h.filter((c) => s.cand[c] & bit(d));
      if (pos.length >= 2 && pos.length <= n) {
        digits.push(d);
        posOf[d] = pos;
      }
    }
    if (digits.length < n) continue;
    for (const combo of combinations(digits, n)) {
      const cells = new Set<number>();
      let dm = 0;
      for (const d of combo) {
        dm |= bit(d);
        for (const c of posOf[d]) cells.add(c);
      }
      if (cells.size !== n) continue;
      const elims: Elimination[] = [];
      for (const c of cells) {
        const m = s.cand[c] & ~dm;
        if (m) elims.push({ cell: c, mask: m });
      }
      if (elims.length) yield { tech, elims, pattern: { cells: [...cells], digits: combo, houses: [hi] } };
    }
  }
}

// ---------------------------------------------------------------- intersections

function* pointing(s: SolveState): Generator<Step> {
  for (let b = 0; b < 9; b++) {
    const box = HOUSES[18 + b];
    for (let d = 1; d <= 9; d++) {
      const bt = bit(d);
      const pos = box.filter((c) => s.cand[c] & bt);
      if (pos.length < 2) continue;
      for (const line of [rowOf, colOf]) {
        const l = line(pos[0]);
        if (!pos.every((c) => line(c) === l)) continue;
        const hi = line === rowOf ? l : 9 + l;
        const house = HOUSES[hi];
        const elims: Elimination[] = [];
        for (const c of house) if (boxOf(c) !== b && s.cand[c] & bt) elims.push({ cell: c, mask: bt });
        if (elims.length) yield { tech: 'pointing', elims, pattern: { cells: pos, digits: [d], houses: [18 + b, hi] } };
      }
    }
  }
}

function* claiming(s: SolveState): Generator<Step> {
  for (let h = 0; h < 18; h++) {
    for (let d = 1; d <= 9; d++) {
      const bt = bit(d);
      const pos = HOUSES[h].filter((c) => s.cand[c] & bt);
      if (pos.length < 2) continue;
      const b = boxOf(pos[0]);
      if (!pos.every((c) => boxOf(c) === b)) continue;
      const elims: Elimination[] = [];
      for (const c of HOUSES[18 + b]) if (!HOUSES[h].includes(c) && s.cand[c] & bt) elims.push({ cell: c, mask: bt });
      if (elims.length) yield { tech: 'claiming', elims, pattern: { cells: pos, digits: [d], houses: [h, 18 + b] } };
    }
  }
}

// ---------------------------------------------------------------- fish

function* fish(s: SolveState, n: number, tech: Tech): Generator<Step> {
  for (let d = 1; d <= 9; d++) {
    const bt = bit(d);
    for (const byRow of [true, false]) {
      // base lines with 2..n positions; record the cross positions as a mask
      const lines: { line: number; cross: number }[] = [];
      for (let l = 0; l < 9; l++) {
        let cross = 0;
        for (let k = 0; k < 9; k++) {
          const c = byRow ? l * 9 + k : k * 9 + l;
          if (s.cand[c] & bt) cross |= 1 << k;
        }
        const p = POP[cross];
        if (p >= 2 && p <= n) lines.push({ line: l, cross });
      }
      if (lines.length < n) continue;
      for (const combo of combinations(lines, n)) {
        let union = 0;
        for (const x of combo) union |= x.cross;
        if (POP[union] !== n) continue;
        const base = new Set(combo.map((x) => x.line));
        const elims: Elimination[] = [];
        for (let k = 0; k < 9; k++) {
          if (!(union & (1 << k))) continue;
          for (let l = 0; l < 9; l++) {
            if (base.has(l)) continue;
            const c = byRow ? l * 9 + k : k * 9 + l;
            if (s.cand[c] & bt) elims.push({ cell: c, mask: bt });
          }
        }
        if (elims.length) {
          const cells: number[] = [];
          for (const l of base) for (let k = 0; k < 9; k++) {
            const c = byRow ? l * 9 + k : k * 9 + l;
            if (s.cand[c] & bt) cells.push(c);
          }
          const crossLines: number[] = [];
          for (let k = 0; k < 9; k++) if (union & (1 << k)) crossLines.push(byRow ? 9 + k : k);
          yield { tech, elims, pattern: { cells, digits: [d], houses: [...base].map((l) => (byRow ? l : 9 + l)), cover: crossLines } };
        }
      }
    }
  }
}

// ---------------------------------------------------------------- wings, coloring, chains

function bivalueCells(s: SolveState): number[] {
  const out: number[] = [];
  for (let i = 0; i < 81; i++) if (!s.values[i] && POP[s.cand[i]] === 2) out.push(i);
  return out;
}

function elimSeeingBoth(s: SolveState, a: number, b: number, bt: number, exclude: number[]): Elimination[] {
  const elims: Elimination[] = [];
  for (const c of PEERS[a]) {
    if (exclude.includes(c) || !(s.cand[c] & bt) || !sees(c, b)) continue;
    elims.push({ cell: c, mask: bt });
  }
  return elims;
}

function* xyWing(s: SolveState): Generator<Step> {
  const bv = bivalueCells(s);
  for (const p of bv) {
    const pm = s.cand[p];
    const wings = bv.filter((c) => c !== p && sees(c, p) && POP[s.cand[c] & pm] === 1);
    for (let i = 0; i < wings.length; i++) {
      for (let j = i + 1; j < wings.length; j++) {
        const a = wings[i];
        const b = wings[j];
        const am = s.cand[a];
        const bm = s.cand[b];
        if ((am & pm) === (bm & pm)) continue; // must use different pivot digits
        const z = am & ~pm;
        if (z !== (bm & ~pm) || POP[z] !== 1) continue;
        const elims = elimSeeingBoth(s, a, b, z, [p, a, b]);
        if (elims.length) yield { tech: 'xyWing', elims, pattern: { cells: [p, a, b], digits: digitsOf(pm | am | bm), houses: [] } };
      }
    }
  }
}

function* simpleColoring(s: SolveState): Generator<Step> {
  for (let d = 1; d <= 9; d++) {
    const bt = bit(d);
    // conjugate pairs: houses where d has exactly two places
    const adj = new Map<number, number[]>();
    for (const h of HOUSES) {
      const pos = h.filter((c) => s.cand[c] & bt);
      if (pos.length !== 2) continue;
      const [x, y] = pos;
      if (!adj.has(x)) adj.set(x, []);
      if (!adj.has(y)) adj.set(y, []);
      adj.get(x)!.push(y);
      adj.get(y)!.push(x);
    }
    const color = new Map<number, number>();
    for (const start of adj.keys()) {
      if (color.has(start)) continue;
      const comp: number[] = [];
      color.set(start, 0);
      const queue = [start];
      while (queue.length) {
        const c = queue.shift()!;
        comp.push(c);
        for (const n of adj.get(c)!) {
          if (!color.has(n)) {
            color.set(n, 1 - color.get(c)!);
            queue.push(n);
          }
        }
      }
      if (comp.length < 3) continue;
      const groups = [comp.filter((c) => color.get(c) === 0), comp.filter((c) => color.get(c) === 1)];
      // Rule 1 (color wrap): two cells of one colour see each other -> that colour is false.
      for (const g of groups) {
        let clash = false;
        for (let i = 0; i < g.length && !clash; i++) for (let j = i + 1; j < g.length; j++) if (sees(g[i], g[j])) { clash = true; break; }
        if (clash)
          yield { tech: 'simpleColoring', elims: g.map((c) => ({ cell: c, mask: bt })), pattern: { cells: comp, digits: [d], houses: [], colors: [groups[0], groups[1]], rule: 'wrap' } };
      }
      // Rule 2 (color trap): a cell that sees both colours can't be d.
      const inComp = new Set(comp);
      const elims: Elimination[] = [];
      for (let c = 0; c < 81; c++) {
        if (inComp.has(c) || !(s.cand[c] & bt)) continue;
        if (groups[0].some((x) => sees(x, c)) && groups[1].some((x) => sees(x, c))) elims.push({ cell: c, mask: bt });
      }
      if (elims.length) yield { tech: 'simpleColoring', elims, pattern: { cells: comp, digits: [d], houses: [], colors: [groups[0], groups[1]], rule: 'trap' } };
    }
  }
}

/** Longest XY-Chain (in cells) the grader will look for, so chains stay findable by eye. */
const MAX_CHAIN = 8;

function* xyChain(s: SolveState): Generator<Step> {
  const bv = bivalueCells(s);
  if (bv.length < 3) return;
  for (const a of bv) {
    for (const z of digitsOf(s.cand[a])) {
      const zb = bit(z);
      // Suppose a is not z: then a is its other digit ("on").
      const startOn = s.cand[a] & ~zb;
      const seen = new Set<number>([a * 16 + onlyDigit(startOn)]);
      const prev = new Map<number, number>(); // chain link -> the link before it (for the Learn tab)
      const queue: [number, number, number][] = [[a, startOn, 1]];
      while (queue.length) {
        const [c, on, len] = queue.shift()!;
        if (len >= MAX_CHAIN) continue;
        for (const n of bv) {
          if (n === a || !(s.cand[n] & on) || !sees(n, c)) continue;
          const nOn = s.cand[n] & ~on; // n can't be `on`, so it is its other digit
          const key = n * 16 + onlyDigit(nOn);
          if (seen.has(key)) continue;
          seen.add(key);
          prev.set(key, c * 16 + onlyDigit(on));
          if (nOn === zb) {
            const elims = elimSeeingBoth(s, a, n, zb, [a, n]);
            if (elims.length) {
              const cells: number[] = [];
              for (let k: number | undefined = key; k !== undefined; k = prev.get(k)) cells.unshift(k >> 4);
              yield { tech: 'xyChain', elims, pattern: { cells, digits: [z], houses: [] } };
            }
          }
          queue.push([n, nOn, len + 1]);
        }
      }
    }
  }
}

// ---------------------------------------------------------------- driver

const TECHNIQUES: ((s: SolveState) => Generator<Step>)[] = [
  lastFreeCell,
  hiddenSingle,
  nakedSingle,
  (s) => nakedSubset(s, 2, 'nakedPair'),
  (s) => nakedSubset(s, 3, 'nakedTriple'),
  pointing,
  claiming,
  (s) => hiddenSubset(s, 2, 'hiddenPair'),
  (s) => hiddenSubset(s, 3, 'hiddenTriple'),
  (s) => fish(s, 2, 'xWing'),
  (s) => fish(s, 3, 'swordfish'),
  (s) => nakedSubset(s, 4, 'nakedQuad'),
  (s) => hiddenSubset(s, 4, 'hiddenQuad'),
  xyWing,
  simpleColoring,
  xyChain,
];

/** Techniques in the order the solver tries them (easiest first). */
export const TECH_ORDER: Tech[] = [
  'lastFreeCell',
  'hiddenSingle',
  'nakedSingle',
  'nakedPair',
  'nakedTriple',
  'pointing',
  'claiming',
  'hiddenPair',
  'hiddenTriple',
  'xWing',
  'swordfish',
  'nakedQuad',
  'hiddenQuad',
  'xyWing',
  'simpleColoring',
  'xyChain',
];

/** The easiest step that makes progress, or null if stuck. */
export function findStep(s: SolveState): Step | null {
  for (const t of TECHNIQUES) {
    const r = t(s).next();
    if (!r.done) return r.value;
  }
  return null;
}

/** Every step one technique can make right now (used by the Learn tab's position checks). */
export function allSteps(s: SolveState, tech: Tech): Step[] {
  return [...TECHNIQUES[TECH_ORDER.indexOf(tech)](s)];
}

export interface Grade {
  /** 1–6, or 0 if the puzzle can't be solved with the app's techniques. */
  level: number;
  /** How often each technique was used. */
  used: Partial<Record<Tech, number>>;
}

export function grade(grid: ArrayLike<number>): Grade {
  const s = new SolveState(grid);
  const used: Partial<Record<Tech, number>> = {};
  let level = 1;
  while (!s.solved()) {
    const step = findStep(s);
    if (!step) return { level: 0, used };
    used[step.tech] = (used[step.tech] ?? 0) + 1;
    level = Math.max(level, TECH_LEVEL[step.tech]);
    s.apply(step);
  }
  return { level, used };
}

