// Duo: the technique solver and grader (SPEC §5.2). It solves a puzzle the way a person would,
// always using the easiest technique that makes progress, and a puzzle's level is the hardest
// technique it needed. The same code gives the hints, and later the lessons (Stage 8).
//
// The techniques, easiest first:
//   pairs     — two of the same side by side: the cells on both ends get the other symbol.
//   gaps      — the same symbol on both sides of an empty cell: the middle gets the other symbol.
//   clues     — an = or × next to a filled cell: the cell on its other side follows.
//   counting  — a row or column that already has half of one symbol: the rest get the other.
//   cluePairs — a clue between two EMPTY cells: an = pair next to a symbol must be the other
//               symbol (or it would make three); and when counting a row, an × pair holds one
//               of each and an = pair two of the same.
//   lineCheck — try each symbol in an empty cell: if the rest of that row (or column) could no
//               longer be filled in following the rules, the cell gets the other symbol.
//   whatIf    — try a symbol in an empty cell and follow the easier steps (pairs … cluePairs):
//               if that runs into a broken rule anywhere, the cell gets the other symbol.

import { DOT, EMPTY, TRI, linePatterns, other, type DuoPuzzle } from './grid';

export type DuoTech = 'pairs' | 'gaps' | 'clues' | 'counting' | 'cluePairs' | 'lineCheck' | 'whatIf';

/** The level each technique belongs to (1 Easy … 4 Expert). */
export const DUO_TECH_LEVEL: Record<DuoTech, number> = {
  pairs: 1,
  gaps: 1,
  clues: 1,
  counting: 1,
  cluePairs: 2,
  lineCheck: 3,
  whatIf: 4,
};

export const DUO_TECH_ORDER: DuoTech[] = ['pairs', 'gaps', 'clues', 'counting', 'cluePairs', 'lineCheck', 'whatIf'];

export interface DuoStep {
  tech: DuoTech;
  /** The symbols this step fills in: [cell, value]. */
  place: [number, number][];
  /** The line (rows 0..n-1, columns n..2n-1) the reasoning is about, if any. */
  line?: number;
  /** The cells the reasoning starts from (the pair, the gap's ends, the clue's filled cell, the tried cell …). */
  cells: number[];
  /** The clues the reasoning uses (indexes into the puzzle's clues). */
  clues?: number[];
  /** cluePairs only: an = pair next to a symbol ('next'), or counting a line with clue pairs ('count'). */
  rule?: 'next' | 'count';
}

export class DuoState {
  readonly p: DuoPuzzle;
  /** Per cell: 0 empty, 1 ●, 2 ▲. */
  readonly v: Uint8Array;

  constructor(p: DuoPuzzle, values?: ArrayLike<number>) {
    this.p = p;
    this.v = new Uint8Array(p.n * p.n);
    const src = values ?? p.givens;
    for (let i = 0; i < this.v.length; i++) this.v[i] = src[i];
  }

  clone(): DuoState {
    const s = Object.create(DuoState.prototype) as DuoState;
    (s as { p: DuoPuzzle }).p = this.p;
    (s as { v: Uint8Array }).v = this.v.slice();
    return s;
  }

  solved(): boolean {
    return !this.v.includes(EMPTY) && !this.broken();
  }

  /** A rule is broken: three in a row, more than half of one symbol in a line, or a clue contradicted. */
  broken(): boolean {
    const { n, lines, clues } = this.p;
    const v = this.v;
    for (const line of lines) {
      let a = 0,
        b = 0;
      for (let k = 0; k < n; k++) {
        const x = v[line[k]];
        if (x === DOT) a++;
        else if (x === TRI) b++;
        if (x && k >= 2 && x === v[line[k - 1]] && x === v[line[k - 2]]) return true;
      }
      if (a * 2 > n || b * 2 > n) return true;
    }
    for (const c of clues) {
      const x = v[c.a],
        y = v[c.b];
      if (x && y && (x === y) !== c.same) return true;
    }
    return false;
  }

  apply(step: DuoStep) {
    for (const [i, val] of step.place) this.v[i] = val;
  }
}

// ---------------------------------------------------------------- level 1
// Each technique returns the steps it finds: just the first one, or with `all` every one (used to
// follow the easy steps in rounds for "what if").

type Finder = (s: DuoState, all: boolean) => DuoStep[];

const pairs: Finder = (s, all) => {
  const { n, lines } = s.p;
  const v = s.v;
  const out: DuoStep[] = [];
  for (let L = 0; L < lines.length; L++) {
    const line = lines[L];
    for (let k = 0; k < n - 1; k++) {
      const x = v[line[k]];
      if (!x || v[line[k + 1]] !== x) continue;
      const place: [number, number][] = [];
      if (k > 0 && !v[line[k - 1]]) place.push([line[k - 1], other(x)]);
      if (k + 2 < n && !v[line[k + 2]]) place.push([line[k + 2], other(x)]);
      if (place.length) {
        out.push({ tech: 'pairs', place, line: L, cells: [line[k], line[k + 1]] });
        if (!all) return out;
      }
    }
  }
  return out;
};

const gaps: Finder = (s, all) => {
  const { n, lines } = s.p;
  const v = s.v;
  const out: DuoStep[] = [];
  for (let L = 0; L < lines.length; L++) {
    const line = lines[L];
    for (let k = 0; k < n - 2; k++) {
      const x = v[line[k]];
      if (x && !v[line[k + 1]] && v[line[k + 2]] === x) {
        out.push({ tech: 'gaps', place: [[line[k + 1], other(x)]], line: L, cells: [line[k], line[k + 2]] });
        if (!all) return out;
      }
    }
  }
  return out;
};

const clues: Finder = (s, all) => {
  const v = s.v;
  const cl = s.p.clues;
  const out: DuoStep[] = [];
  for (let k = 0; k < cl.length; k++) {
    const { a, b, same } = cl[k];
    const x = v[a],
      y = v[b];
    if (x && !y) out.push({ tech: 'clues', place: [[b, same ? x : other(x)]], cells: [a], clues: [k] });
    else if (y && !x) out.push({ tech: 'clues', place: [[a, same ? y : other(y)]], cells: [b], clues: [k] });
    else continue;
    if (!all) return out;
  }
  return out;
};

const counting: Finder = (s, all) => {
  const { n, lines } = s.p;
  const v = s.v;
  const out: DuoStep[] = [];
  for (let L = 0; L < lines.length; L++) {
    const line = lines[L];
    let a = 0,
      b = 0;
    for (const i of line) {
      if (v[i] === DOT) a++;
      else if (v[i] === TRI) b++;
    }
    if (a + b === n) continue;
    const full = a * 2 === n ? DOT : b * 2 === n ? TRI : 0;
    if (!full) continue;
    const place = line.filter((i) => !v[i]).map((i) => [i, other(full)] as [number, number]);
    out.push({ tech: 'counting', place, line: L, cells: line.filter((i) => v[i] === full) });
    if (!all) return out;
  }
  return out;
};

// ---------------------------------------------------------------- level 2

/** Per puzzle: the clue (index) between two neighbouring cells, keyed a * n² + b with a < b. */
const clueMaps = new WeakMap<DuoPuzzle, Map<number, number>>();
function clueBetween(p: DuoPuzzle, x: number, y: number): number {
  let m = clueMaps.get(p);
  if (!m) {
    m = new Map(p.clues.map((c, k) => [c.a * p.n * p.n + c.b, k]));
    clueMaps.set(p, m);
  }
  const a = Math.min(x, y),
    b = Math.max(x, y);
  return m.get(a * p.n * p.n + b) ?? -1;
}

const cluePairs: Finder = (s, all) => {
  const p = s.p;
  const { n, lines } = p;
  const v = s.v;
  const out: DuoStep[] = [];
  // (a) An = between two empty cells, next to a symbol along the same line: both get the other symbol.
  for (let k = 0; k < p.clues.length; k++) {
    const { a, b, same } = p.clues[k];
    if (!same || v[a] || v[b]) continue;
    const across = b === a + 1;
    const before = across ? (a % n > 0 ? a - 1 : -1) : a >= n ? a - n : -1;
    const after = across ? (b % n < n - 1 ? b + 1 : -1) : b + n < n * n ? b + n : -1;
    const x = [before, after].find((c) => c >= 0 && v[c]);
    if (x === undefined) continue;
    const line = across ? Math.floor(a / n) : n + (a % n);
    out.push({ tech: 'cluePairs', place: [[a, other(v[x])], [b, other(v[x])]], line, cells: [x], clues: [k], rule: 'next' });
    if (!all) return out;
  }
  // (b) Counting a line with clue pairs: an × pair holds one of each, an = pair two of the same.
  // Only pairs that don't share a cell with another clue pair in the line count (so it reads the same both ways).
  for (let L = 0; L < lines.length; L++) {
    const line = lines[L];
    const cnt = [0, 0, 0];
    for (const i of line) cnt[v[i]]++;
    if (!cnt[EMPTY]) continue;
    const pairAt: number[] = []; // pairAt[k] = clue between line[k] and line[k+1] when both are empty, else -1
    for (let k = 0; k < n - 1; k++) pairAt.push(!v[line[k]] && !v[line[k + 1]] ? clueBetween(p, line[k], line[k + 1]) : -1);
    const inX = new Set<number>();
    const eqCells: number[] = [];
    const used: number[] = [];
    let xPairs = 0;
    for (let k = 0; k < n - 1; k++) {
      const c = pairAt[k];
      if (c < 0 || (k > 0 && pairAt[k - 1] >= 0) || (k < n - 2 && pairAt[k + 1] >= 0)) continue;
      used.push(c);
      if (p.clues[c].same) eqCells.push(line[k], line[k + 1]);
      else {
        xPairs++;
        inX.add(line[k]).add(line[k + 1]);
      }
    }
    if (!used.length) continue;
    for (const sym of [DOT, TRI]) {
      const need = n / 2 - cnt[sym] - xPairs;
      let targets: number[] = [];
      if (need === 0 && xPairs) targets = line.filter((i) => !v[i] && !inX.has(i));
      else if (need === 1 && eqCells.length) targets = eqCells;
      if (!targets.length) continue;
      out.push({ tech: 'cluePairs', place: targets.map((i) => [i, other(sym)] as [number, number]), line: L, cells: line.filter((i) => v[i] === sym), clues: used, rule: 'count' });
      if (!all) return out;
      break;
    }
  }
  return out;
};

// ---------------------------------------------------------------- level 3

/** The filled lines that still fit line L: its known symbols and the clues inside it. */
function lineOptions(s: DuoState, L: number): number[] {
  const p = s.p;
  const { n } = p;
  const line = p.lines[L];
  let mask = 0,
    val = 0,
    eq = 0,
    xx = 0;
  for (let k = 0; k < n; k++) {
    const x = s.v[line[k]];
    if (x) {
      mask |= 1 << k;
      if (x === TRI) val |= 1 << k;
    }
    if (k < n - 1) {
      const c = clueBetween(p, line[k], line[k + 1]);
      if (c >= 0) {
        if (p.clues[c].same) eq |= 1 << k;
        else xx |= 1 << k;
      }
    }
  }
  return linePatterns(n).filter((m) => {
    if ((m & mask) !== val) return false;
    const d = m ^ (m >> 1);
    return (d & eq) === 0 && (~d & xx) === 0;
  });
}

const lineCheck: Finder = (s, all) => {
  const { n, lines } = s.p;
  const out: DuoStep[] = [];
  for (let L = 0; L < lines.length; L++) {
    const line = lines[L];
    if (!line.some((i) => !s.v[i])) continue;
    const opts = lineOptions(s, L);
    if (!opts.length) continue;
    let all1 = (1 << n) - 1,
      all0 = (1 << n) - 1;
    for (const m of opts) {
      all1 &= m;
      all0 &= ~m;
    }
    const place: [number, number][] = [];
    for (let k = 0; k < n; k++) {
      if (s.v[line[k]]) continue;
      if (all1 & (1 << k)) place.push([line[k], TRI]);
      else if (all0 & (1 << k)) place.push([line[k], DOT]);
    }
    if (place.length) {
      out.push({ tech: 'lineCheck', place, line: L, cells: place.map(([i]) => i) });
      if (!all) return out;
    }
  }
  return out;
};

// ---------------------------------------------------------------- level 4

const BASIC: Finder[] = [pairs, gaps, clues, counting, cluePairs];

/**
 * The most rounds of easier steps a "what if" may follow before it hits a broken rule, so the
 * reasoning stays short enough to follow in your head. One round = every easy step that can be
 * seen at that moment, all at once (so the count doesn't depend on which way the board is turned).
 */
export const WHAT_IF_MAX_ROUNDS = 4;

/** After trying a symbol: in how many rounds of easy steps a rule breaks, or -1 if none does (within `max`). */
export function roundsToContradiction(t: DuoState, max: number): number {
  for (let round = 0; ; round++) {
    if (t.broken()) return round;
    if (round === max) return -1;
    const next = new Map<number, number>();
    for (const f of BASIC)
      for (const step of f(t, true))
        for (const [i, val] of step.place) {
          if (next.has(i) && next.get(i) !== val) return round + 1; // two easy steps disagree
          next.set(i, val);
        }
    if (!next.size) return -1;
    for (const [i, val] of next) t.v[i] = val;
  }
}

/**
 * The empty cell where trying one symbol breaks a rule in the fewest rounds of easy steps; it gets the
 * other symbol. With `all`: every cell where a try breaks within WHAT_IF_MAX_ROUNDS, fastest first.
 */
const whatIf: Finder = (s, all) => {
  const size = s.v.length;
  if (all) {
    const found: [number, DuoStep][] = [];
    for (let i = 0; i < size; i++) {
      if (s.v[i]) continue;
      for (const sym of [DOT, TRI]) {
        const t = s.clone();
        t.v[i] = sym;
        const k = roundsToContradiction(t, WHAT_IF_MAX_ROUNDS);
        if (k >= 0) found.push([k, { tech: 'whatIf', place: [[i, other(sym)]], cells: [i] }]);
      }
    }
    return found.sort((a, b) => a[0] - b[0]).map(([, st]) => st);
  }
  let best: DuoStep | null = null;
  let bestRounds = WHAT_IF_MAX_ROUNDS + 1;
  for (let i = 0; i < size && bestRounds > 1; i++) {
    if (s.v[i]) continue;
    for (const sym of [DOT, TRI]) {
      const t = s.clone();
      t.v[i] = sym;
      const k = roundsToContradiction(t, bestRounds - 1);
      if (k >= 0 && k < bestRounds) {
        bestRounds = k;
        best = { tech: 'whatIf', place: [[i, other(sym)]], cells: [i] };
      }
    }
  }
  return best ? [best] : [];
};

const ALL: Finder[] = [pairs, gaps, clues, counting, cluePairs, lineCheck, whatIf];

/** Every step one technique can make in this position (Learn: a lesson position must allow exactly one). */
export function allDuoSteps(s: DuoState, tech: DuoTech): DuoStep[] {
  return ALL[DUO_TECH_ORDER.indexOf(tech)](s, true);
}

/** The easiest step that makes progress, or null when the solver is stuck. */
export function findDuoStep(s: DuoState): DuoStep | null {
  for (const f of ALL) {
    const found = f(s, false);
    if (found.length) return found[0];
  }
  return null;
}

export interface DuoGrade {
  /** 1–4, or 0 if the techniques above can't solve it. */
  level: number;
  /** How often each technique was used. */
  used: Partial<Record<DuoTech, number>>;
}

export function gradeDuo(p: DuoPuzzle, values?: ArrayLike<number>): DuoGrade {
  const s = new DuoState(p, values);
  const used: Partial<Record<DuoTech, number>> = {};
  let level = 1;
  for (let guard = 0; guard < 1000 && !s.solved(); guard++) {
    if (s.broken()) return { level: 0, used };
    const step = findDuoStep(s);
    if (!step) return { level: 0, used };
    used[step.tech] = (used[step.tech] ?? 0) + 1;
    level = Math.max(level, DUO_TECH_LEVEL[step.tech]);
    s.apply(step);
  }
  return s.solved() ? { level, used } : { level: 0, used };
}
