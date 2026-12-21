// Builds the step-by-step walk-through of a Duo lesson position from what the solver found there
// (SPEC §7.4, §14.13), so text and highlights always match the real position.
// Text uses **bold** and [1] / [2] for ● and ▲.

import { DOT, TRI, other } from '../../duo/grid';
import { WHAT_IF_MAX_ROUNDS, allDuoSteps, type DuoState, type DuoStep, type DuoTech } from '../../duo/techniques';

/** What lights up on a Duo lesson board for one step. */
export interface DuoMarks {
  /** the line (row or column) the step talks about: warm grey */
  line?: number[];
  /** cells the reasoning starts from: soft orange */
  key?: number[];
  /** clues it uses (indexes): orange ring */
  clues?: number[];
  /** what the technique fills in: solid orange ring */
  place?: [number, number][];
  /** a symbol we only suppose: hollow, dashed orange ring */
  trial?: [number, number][];
  /** what follows from it: hollow */
  follow?: [number, number][];
  /** a broken rule: cells and clues lit red */
  bad?: number[];
  badClues?: number[];
}

export interface DuoLessonStep {
  text: string;
  marks: DuoMarks;
  /** how this step reads in the practice answer ('' = left out; default: its text) */
  sum?: string;
}

const S = (v: number) => (v === DOT ? '[1]' : '[2]');
const NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const num = (k: number) => NUM[k] ?? String(k);
const cap = (t: string) => t[0].toUpperCase() + t.slice(1);
const EASY: DuoTech[] = ['pairs', 'gaps', 'clues', 'counting', 'cluePairs'];

/** What broke after a guess: which rule, and the cells / clues to light up. */
export interface Broken {
  text: string;
  /** lit red */
  cells: number[];
  clues: number[];
  /** the cells the reasoning starts from (two steps disagreeing): soft orange */
  key?: number[];
}

/** The first broken rule in this state (three in a row, more than half, a clue), or null. */
export function findBroken(s: DuoState, only?: number): Broken | null {
  const { n, lines, clues } = s.p;
  const v = s.v;
  const name = (L: number) => (L < n ? `row ${L + 1}` : `column ${L - n + 1}`);
  for (let L = 0; L < lines.length; L++) {
    if (only !== undefined && L !== only) continue;
    const line = lines[L];
    for (let k = 2; k < n; k++) {
      const x = v[line[k]];
      if (x && x === v[line[k - 1]] && x === v[line[k - 2]])
        return { text: `Now ${name(L)} has **three ${S(x)} in a row**.`, cells: [line[k - 2], line[k - 1], line[k]], clues: [] };
    }
    for (const x of [DOT, TRI]) {
      const has = line.filter((i) => v[i] === x);
      if (has.length * 2 > n) return { text: `Now ${name(L)} has **${num(has.length)} ${S(x)}**, more than half of its ${n} cells.`, cells: has, clues: [] };
    }
  }
  for (let k = 0; k < clues.length; k++) {
    const c = clues[k];
    if (only !== undefined && !(s.p.lines[only].includes(c.a) && s.p.lines[only].includes(c.b))) continue;
    const x = v[c.a],
      y = v[c.b];
    if (x && y && (x === y) !== c.same)
      return {
        text: c.same ? `Now the **=** between these two cells is broken: one is ${S(x)}, the other ${S(y)}.` : `Now the **×** between these two cells is broken: both are ${S(x)}.`,
        cells: [c.a, c.b],
        clues: [k],
      };
  }
  return null;
}

/** A short name for the easy step that filled a cell, for "two steps disagree". */
function reason(t: DuoState, st: DuoStep): string {
  const n = t.p.n;
  const line = st.line !== undefined ? (st.line < n ? `row ${st.line + 1}` : `column ${st.line - n + 1}`) : '';
  switch (st.tech) {
    case 'pairs':
      return `the pair in ${line}`;
    case 'gaps':
      return `the gap in ${line}`;
    case 'clues':
      return `the ${t.p.clues[st.clues![0]].same ? '=' : '×'} next to it`;
    case 'counting':
      return `counting ${line}`;
    default:
      return `the clue pair in ${line}`;
  }
}

export interface Trace {
  /** what each round of easy steps fills in (a last round that only found the clash is left out) */
  rounds: [number, number][][];
  /** how many rounds it took, counted as the solver does (WHAT_IF_MAX_ROUNDS) */
  count: number;
  broken: Broken;
}

/**
 * Suppose `val` in `cell` and follow the easy steps in rounds (every easy step visible at that moment,
 * all at once) until a rule breaks, as the solver's "what if" does (src/duo/techniques.ts). With
 * `line`, only steps inside that line count (for "line check"). Null if nothing breaks within `max` rounds.
 */
export function traceGuess(s0: DuoState, cell: number, val: number, max: number, line?: number): Trace | null {
  const t = s0.clone();
  t.v[cell] = val;
  const p = t.p;
  const inLine = (i: number) => line === undefined || p.lines[line].includes(i);
  const rounds: [number, number][][] = [];
  for (let round = 0; ; round++) {
    const b = findBroken(t, line);
    if (b) return { rounds, count: round, broken: b };
    if (round === max) return null;
    const next = new Map<number, number>();
    const why = new Map<number, DuoStep>();
    for (const tech of EASY)
      for (const st of allDuoSteps(t, tech)) {
        if (line !== undefined) {
          const ok = st.line === line || (tech === 'clues' && st.clues!.every((k) => inLine(p.clues[k].a) && inLine(p.clues[k].b)));
          if (!ok) continue;
        }
        for (const [i, v] of st.place) {
          if (next.has(i) && next.get(i) !== v) {
            const partial = [...next.entries()].filter(([j]) => j !== i);
            if (partial.length) rounds.push(partial);
            const a = why.get(i)!;
            const [ra, rb] = [reason(t, a), reason(t, st)];
            return {
              rounds,
              count: round + 1,
              broken: {
                text: `Now this cell would have to be both: ${ra} says ${S(next.get(i)!)}, but ${rb === ra ? 'another step' : rb} says ${S(v)}.`,
                cells: [i],
                key: [...new Set([...a.cells, ...st.cells])].filter((j) => j !== i),
                clues: [...new Set([...(a.clues ?? []), ...(st.clues ?? [])])],
              },
            };
          }
          next.set(i, v);
          if (!why.has(i)) why.set(i, st);
        }
      }
    if (!next.size) return null;
    rounds.push([...next.entries()]);
    for (const [i, v] of next) t.v[i] = v;
  }
}

/** The walk-through of a guess: suppose, each round, what broke, the answer. */
function guessSteps(start: DuoMarks, intro: string, cell: number, answer: number, tr: Trace, roundWord: (r: number, k: number) => string, followSum: string): DuoLessonStep[] {
  const trial: [number, number][] = [[cell, other(answer)]];
  const out: DuoLessonStep[] = [{ text: intro, marks: { ...start, trial } }];
  let follow: [number, number][] = [];
  tr.rounds.forEach((r, j) => {
    follow = [...follow, ...r];
    out.push({ text: roundWord(j, r.length), marks: { ...start, trial, follow }, sum: j === 0 ? followSum : '' });
  });
  out.push({
    text: `${tr.broken.text} So the guess was wrong.`,
    marks: { ...start, trial, follow, bad: tr.broken.cells, badClues: tr.broken.clues, key: tr.broken.key },
  });
  out.push({ text: `So this cell must be ${S(answer)}.`, marks: { ...start, place: [[cell, answer]] } });
  return out;
}

export function buildDuoSteps(s: DuoState, step: DuoStep): DuoLessonStep[] {
  const p = s.p;
  const n = p.n;
  const v = s.v;
  const lineName = (L: number) => (L < n ? `row ${L + 1}` : `column ${L - n + 1}`);
  const lineCells = step.line !== undefined ? p.lines[step.line] : undefined;

  switch (step.tech) {
    case 'pairs': {
      const x = v[step.cells[0]];
      const both = step.place.length === 2;
      return [
        { text: `Look at **${lineName(step.line!)}**. These two cells side by side are both ${S(x)}.`, marks: { line: lineCells, key: step.cells } },
        {
          text: `Three in a row isn’t allowed, so ${both ? 'the cells on both ends of the pair' : 'the empty cell next to the pair'} must be ${S(other(x))}.`,
          marks: { line: lineCells, key: step.cells, place: step.place },
        },
      ];
    }
    case 'gaps': {
      const x = v[step.cells[0]];
      return [
        { text: `In **${lineName(step.line!)}**, these two ${S(x)} have one empty cell between them.`, marks: { line: lineCells, key: step.cells } },
        {
          text: `If that cell were ${S(x)} too, there would be three in a row. So it is ${S(other(x))}.`,
          marks: { line: lineCells, key: step.cells, place: step.place },
        },
      ];
    }
    case 'clues': {
      const k = step.clues![0];
      const c = p.clues[k];
      const x = v[step.cells[0]];
      const [cell, val] = step.place[0];
      return [
        {
          text: c.same ? `This **=** says the two cells on either side of it hold **the same** symbol.` : `This **×** says the two cells on either side of it hold **different** symbols.`,
          marks: { key: step.cells, clues: [k] },
        },
        { text: `One of them is already ${S(x)}, so the other one is ${S(val)}.`, marks: { key: step.cells, clues: [k], place: [[cell, val]] } },
      ];
    }
    case 'counting': {
      const x = v[step.cells[0]];
      return [
        {
          text: `Look at **${lineName(step.line!)}**. It already has ${num(n / 2)} ${S(x)}: half of its ${n} cells.`,
          marks: { line: lineCells, key: step.cells },
        },
        {
          text: `So ${step.place.length === 1 ? 'the last empty cell gets' : `every empty cell left in it gets`} ${S(other(x))}.`,
          marks: { line: lineCells, key: step.cells, place: step.place },
        },
      ];
    }
    case 'cluePairs': {
      const L = step.line!;
      if (step.rule === 'next') {
        const k = step.clues![0];
        const pair = [p.clues[k].a, p.clues[k].b];
        const x = v[step.cells[0]];
        return [
          {
            text: `Look at **${lineName(L)}**. These two empty cells are joined by an **=**, so they hold the same symbol: both [1] or both [2].`,
            marks: { line: lineCells, key: pair, clues: [k] },
          },
          {
            text: `Right next to them is a ${S(x)}. If the pair were ${S(x)}${S(x)}, that would make **three ${S(x)} in a row**.`,
            marks: { line: lineCells, key: step.cells, clues: [k], trial: pair.map((i) => [i, x] as [number, number]), bad: [...pair, step.cells[0]] },
          },
          { text: `So both cells must be ${S(other(x))}.`, marks: { line: lineCells, key: step.cells, clues: [k], place: step.place } },
        ];
      }
      // counting with clue pairs
      const sym = other(step.place[0][1]);
      const have = lineCells!.filter((i) => v[i] === sym).length;
      const xs = step.clues!.filter((k) => !p.clues[k].same);
      const eqs = step.clues!.filter((k) => p.clues[k].same);
      const half = n / 2;
      const xText = xs.length ? ` Each **×** pair holds one of each, so ${xs.length === 1 ? 'that adds one more' : `that adds ${num(xs.length)} more`} ${S(sym)}.` : '';
      const first: DuoLessonStep = {
        text: `Look at **${lineName(L)}**. It needs ${num(half)} of each symbol and already has ${num(have)} ${S(sym)}.${xText}`,
        marks: { line: lineCells, key: lineCells!.filter((i) => v[i] === sym), clues: xs },
      };
      if (have + xs.length === half)
        return [
          first,
          {
            text: `That makes ${num(half)} ${S(sym)} already, so every other empty cell in ${lineName(L)} gets ${S(other(sym))}.`,
            marks: { line: lineCells, key: lineCells!.filter((i) => v[i] === sym), clues: xs, place: step.place },
          },
        ];
      return [
        first,
        {
          text: `So it needs exactly **one** more ${S(sym)}. An **=** pair holds two of the same, so it can’t give just one.`,
          marks: { line: lineCells, clues: [...xs, ...eqs] },
        },
        {
          text: `So ${eqs.length === 1 ? 'the = pair is' : 'the = pairs are'} ${S(other(sym))}${S(other(sym))}.`,
          marks: { line: lineCells, clues: eqs, place: step.place },
        },
      ];
    }
    case 'lineCheck': {
      const L = step.line!;
      const [cell, val] = step.place[0];
      const tr = traceGuess(s, cell, other(val), n, L);
      const start: DuoMarks = { line: lineCells };
      if (!tr)
        return [
          { text: `Look at **${lineName(L)}**. Try ${S(other(val))} in this cell.`, marks: { ...start, trial: [[cell, other(val)]] } },
          {
            text: `However you fill in the rest of ${lineName(L)}, a rule breaks: three in a row, not half and half, or a clue. So this cell must be ${S(val)}.`,
            marks: { ...start, place: [[cell, val]] },
          },
        ];
      return guessSteps(start, `Look at **${lineName(L)}**. Try ${S(other(val))} in this cell.`, cell, val, tr, (j, k) =>
        j === 0 ? `Then the rest of ${lineName(L)} follows: ${k === 1 ? 'this cell' : `these ${num(k)} cells`}…` : `…and then ${k === 1 ? 'this one' : `these ${num(k)}`}.`,
        `Then fill in what follows in ${lineName(L)}.`,
      );
    }
    case 'whatIf': {
      const [cell, val] = step.place[0];
      const tr = traceGuess(s, cell, other(val), WHAT_IF_MAX_ROUNDS)!;
      return guessSteps({}, `Try a symbol in this cell. Suppose it were ${S(other(val))}.`, cell, val, tr, (j, k) =>
        j === 0 ? `Then the easy steps fill in ${k === 1 ? 'this cell' : `these ${num(k)} cells`}…` : `…and then ${k === 1 ? 'this one' : `these ${num(k)}`}.`,
        'Then follow the easy steps from there.',
      );
    }
  }
}

/** How many symbols a practice position asks for. */
export const placeCount = (st: DuoStep) => st.place.length;
export { cap };
