// Builds the step-by-step walk-through of a lesson position from what the solver found there
// (the step's pattern), so text and highlights always match the real position.

import { HOUSES, PEERS, POP, boxOf, colOf, onlyDigit, rowOf, sees, type SolveState, type Step, type Tech } from '../engine';

/** What lights up on the board for one step. Masks are 9-bit digit masks. */
export interface Marks {
  /** houses shaded warm grey */
  houses?: number[];
  /** key cells: soft orange */
  key?: number[];
  /** second colour (simple coloring, wings, chains) */
  alt?: number[];
  /** cells outlined in orange (targets) */
  ring?: number[];
  /** empty cells ruled out (faint cross) */
  cross?: number[];
  /** filled cells whose number is picked out in orange */
  nums?: number[];
  /** notes in orange */
  hl?: Map<number, number>;
  /** notes that come out (red, crossed) */
  x?: Map<number, number>;
  /** a number placed by the technique (orange) */
  place?: { cell: number; digit: number };
  /** links between cell centres */
  lines?: [number, number][];
}

export interface LessonStep {
  text: string;
  marks: Marks;
}

const BOX_NAMES = ['top-left', 'top-middle', 'top-right', 'middle-left', 'centre', 'middle-right', 'bottom-left', 'bottom-middle', 'bottom-right'];
export const houseName = (h: number) => (h < 9 ? `row ${h + 1}` : h < 18 ? `column ${h - 8}` : `the ${BOX_NAMES[h - 18]} box`);

const NUM_WORDS = ['', 'one', 'two', 'three', 'four'];

/** "1, 2 and 7" (bold digits) */
function list(ds: number[], word = 'and'): string {
  const b = ds.map((d) => `**${d}**`);
  return b.length < 2 ? b.join('') : `${b.slice(0, -1).join(', ')} ${word} ${b[b.length - 1]}`;
}

function maskMap(cells: number[], mask: number, s: SolveState): Map<number, number> {
  const m = new Map<number, number>();
  for (const c of cells) if (s.cand[c] & mask) m.set(c, s.cand[c] & mask);
  return m;
}

function elimMap(step: Step): Map<number, number> {
  const m = new Map<number, number>();
  for (const e of step.elims ?? []) m.set(e.cell, (m.get(e.cell) ?? 0) | e.mask);
  return m;
}

function merge(...maps: Map<number, number>[]): Map<number, number> {
  const m = new Map<number, number>();
  for (const x of maps) for (const [k, v] of x) m.set(k, (m.get(k) ?? 0) | v);
  return m;
}

/** "a 5", "an 8" */
const aNum = (d: number) => (d === 8 ? `an ${d}` : `a ${d}`);

const emptyCells = (h: number, s: SolveState) => HOUSES[h].filter((c) => !s.values[c]);
const bitOf = (d: number) => 1 << (d - 1);

export function buildSteps(tech: Tech, s: SolveState, step: Step): LessonStep[] {
  const p = step.pattern!;
  const elims = elimMap(step);
  const elimCells = [...elims.keys()];

  switch (tech) {
    case 'lastFreeCell': {
      const h = p.houses[0];
      const { cell, digit } = step.place!;
      return [
        { text: `Look at ${houseName(h)}. Eight of its nine cells are already filled.`, marks: { houses: [h] } },
        { text: `It has every number from 1 to 9 except **${digit}**.`, marks: { houses: [h], key: [cell] } },
        { text: `So the empty cell must be **${digit}**. That’s the last free cell.`, marks: { houses: [h], place: step.place } },
      ];
    }

    case 'hiddenSingle': {
      const h = p.houses[0];
      const { cell, digit } = step.place!;
      const others = emptyCells(h, s).filter((c) => c !== cell);
      const blockers: number[] = [];
      for (let c = 0; c < 81; c++) if (s.values[c] === digit && others.some((o) => sees(o, c))) blockers.push(c);
      return [
        { text: `Where can **${digit}** go in ${houseName(h)}? It doesn’t have one yet.`, marks: { houses: [h] } },
        {
          text: `These ${digit}s are already on the board. Each one rules out its own row, column and box.`,
          marks: { houses: [h], nums: blockers },
        },
        {
          text: `That rules out every other empty cell in ${houseName(h)}. Only one cell is left for ${digit}.`,
          marks: { houses: [h], nums: blockers, cross: others, key: [cell] },
        },
        { text: `So **${digit}** goes here. That’s a hidden single.`, marks: { houses: [h], cross: others, place: step.place } },
      ];
    }

    case 'nakedSingle': {
      const { cell, digit } = step.place!;
      const hs = [rowOf(cell), 9 + colOf(cell), 18 + boxOf(cell)];
      const filled = PEERS[cell].filter((c) => s.values[c]);
      const have = [...new Set(filled.map((c) => s.values[c]))].sort();
      return [
        { text: 'Look at this cell, and at its row, its column and its box.', marks: { houses: hs, key: [cell] } },
        { text: `Between them they already have ${list(have)}.`, marks: { houses: hs, key: [cell], nums: filled } },
        { text: `The only number missing is **${digit}**, so this cell must be **${digit}**. That’s a naked single.`, marks: { houses: hs, place: step.place } },
      ];
    }

    case 'nakedPair':
    case 'nakedTriple':
    case 'nakedQuad': {
      const h = p.houses[0];
      const n = p.cells.length;
      const dm = p.digits.reduce((m, d) => m | bitOf(d), 0);
      const inCells = maskMap(p.cells, dm, s);
      const name = tech === 'nakedPair' ? 'pair' : tech === 'nakedTriple' ? 'triple' : 'quad';
      const second =
        n === 2
          ? `These two cells can only be ${list(p.digits, 'or')}. Nothing else fits in either of them.`
          : `Put the notes of these ${NUM_WORDS[n]} cells together and you get only ${NUM_WORDS[n]} numbers: ${list(p.digits)}.`;
      const third =
        n === 2
          ? `One of them will be **${p.digits[0]}** and the other **${p.digits[1]}**. So no other cell in ${houseName(h)} can be ${p.digits[0]} or ${p.digits[1]}.`
          : `${NUM_WORDS[n][0].toUpperCase() + NUM_WORDS[n].slice(1)} cells, ${NUM_WORDS[n]} numbers: each of these numbers must go in one of these cells. So no other cell in ${houseName(h)} can have them.`;
      return [
        { text: `Look at ${houseName(h)}.`, marks: { houses: [h] } },
        { text: second, marks: { houses: [h], key: p.cells, hl: inCells } },
        { text: third, marks: { houses: [h], key: p.cells, hl: merge(inCells, elims) } },
        { text: `So these notes come out. That’s the naked ${name}.`, marks: { houses: [h], key: p.cells, hl: inCells, x: elims } },
      ];
    }

    case 'hiddenPair':
    case 'hiddenTriple':
    case 'hiddenQuad': {
      const h = p.houses[0];
      const n = p.cells.length;
      const dm = p.digits.reduce((m, d) => m | bitOf(d), 0);
      const name = tech === 'hiddenPair' ? 'pair' : tech === 'hiddenTriple' ? 'triple' : 'quad';
      return [
        { text: `Look at ${houseName(h)} and the numbers ${list(p.digits)}.`, marks: { houses: [h], hl: maskMap(HOUSES[h], dm, s) } },
        {
          text: `In ${houseName(h)}, ${list(p.digits)} only fit in these ${NUM_WORDS[n]} cells, nowhere else.`,
          marks: { houses: [h], key: p.cells, hl: maskMap(p.cells, dm, s) },
        },
        {
          text: `So these ${NUM_WORDS[n]} cells must hold ${list(p.digits)} between them. That leaves no room for anything else, so their other notes come out. That’s the hidden ${name}.`,
          marks: { houses: [h], key: p.cells, hl: maskMap(p.cells, dm, s), x: elims },
        },
      ];
    }

    case 'pointing': {
      const [box, line] = p.houses;
      const d = p.digits[0];
      const b = bitOf(d);
      const ln = houseName(line);
      return [
        { text: `Look at **${d}** in ${houseName(box)}.`, marks: { houses: [box], hl: maskMap(HOUSES[box], b, s) } },
        {
          text: `In this box, ${d} can only go in these ${NUM_WORDS[p.cells.length]} cells, and they’re ${p.cells.length === 2 ? 'both' : 'all'} in ${ln}.`,
          marks: { houses: [box], key: p.cells, hl: maskMap(p.cells, b, s) },
        },
        {
          text: `The box needs ${aNum(d)}, so ${ln} gets its ${d} from one of these cells. No other cell in ${ln} can be ${d}.`,
          marks: { houses: [box, line], key: p.cells, hl: merge(maskMap(p.cells, b, s), elims) },
        },
        { text: `So **${d}** comes out of the rest of ${ln}. That’s a pointing ${p.cells.length === 2 ? 'pair' : 'triple'}.`, marks: { houses: [box, line], key: p.cells, hl: maskMap(p.cells, b, s), x: elims } },
      ];
    }

    case 'claiming': {
      const [line, box] = p.houses;
      const d = p.digits[0];
      const b = bitOf(d);
      const ln = houseName(line);
      const bn = houseName(box);
      return [
        { text: `Look at **${d}** in ${ln}.`, marks: { houses: [line], hl: maskMap(HOUSES[line], b, s) } },
        { text: `In ${ln}, ${d} can only go in these ${NUM_WORDS[p.cells.length]} cells, and they’re ${p.cells.length === 2 ? 'both' : 'all'} inside ${bn}.`, marks: { houses: [line], key: p.cells, hl: maskMap(p.cells, b, s) } },
        {
          text: `${ln[0].toUpperCase() + ln.slice(1)} needs ${aNum(d)}, so it takes the box’s ${d} too: one of these cells. No other cell in ${bn} can be ${d}.`,
          marks: { houses: [line, box], key: p.cells, hl: merge(maskMap(p.cells, b, s), elims) },
        },
        { text: `So **${d}** comes out of the rest of the box.`, marks: { houses: [line, box], key: p.cells, hl: maskMap(p.cells, b, s), x: elims } },
      ];
    }

    case 'xWing':
    case 'swordfish': {
      const d = p.digits[0];
      const b = bitOf(d);
      const byRow = p.houses[0] < 9;
      const [lines, cross] = byRow ? ['rows', 'columns'] : ['columns', 'rows'];
      const num = (h: number) => (h < 9 ? h + 1 : h - 8);
      const nameOf = (hs: number[], word: string) => `${word} ${hs.map(num).sort((a, c) => a - c).join(hs.length === 2 ? ' and ' : ', ').replace(/, (\d)$/, ' and $1')}`;
      const base = nameOf(p.houses, lines);
      const cover = nameOf(p.cover!, cross);
      const baseCells = p.houses.flatMap((h) => HOUSES[h]);
      const second =
        tech === 'xWing'
          ? `In each of these ${lines}, ${d} fits in only two cells, and they’re in the same two ${cross}: the corners of a rectangle.`
          : `In each of these ${lines}, ${d} fits in only two or three cells, and all of them are in the same three ${cross}: ${cover}.`;
      const third =
        tech === 'xWing'
          ? `Each of the ${lines} needs one ${d}: either in two opposite corners or in the other two. Both ways, ${cover} get their ${d} from these cells.`
          : `These three ${lines} need three ${d}s, and they can only put them in ${cover}, one in each. So those ${cross} get their ${d} from these cells.`;
      return [
        { text: `Look at **${d}** in ${base}.`, marks: { houses: p.houses, hl: maskMap(baseCells, b, s) } },
        { text: second, marks: { houses: p.houses, key: p.cells, hl: maskMap(p.cells, b, s) } },
        { text: third, marks: { houses: p.cover, key: p.cells, hl: merge(maskMap(p.cells, b, s), elims) } },
        { text: `So **${d}** comes out of the rest of ${cover}. That’s ${tech === 'xWing' ? 'an X-Wing' : 'a swordfish'}.`, marks: { houses: p.cover, key: p.cells, hl: maskMap(p.cells, b, s), x: elims } },
      ];
    }

    case 'xyWing': {
      let [pv, a, w] = p.cells;
      if (onlyDigit(s.cand[pv] & s.cand[a]) > onlyDigit(s.cand[pv] & s.cand[w])) [a, w] = [w, a];
      const x = onlyDigit(s.cand[pv] & s.cand[a]);
      const y = onlyDigit(s.cand[pv] & s.cand[w]);
      const z = onlyDigit(s.cand[a] & s.cand[w]);
      const zb = bitOf(z);
      const lines: [number, number][] = [
        [pv, a],
        [pv, w],
      ];
      const base = { key: [pv], alt: [a, w], lines };
      return [
        { text: 'Look at these three cells. Each one has just two notes.', marks: { ...base, hl: new Map([[pv, s.cand[pv]], [a, s.cand[a]], [w, s.cand[w]]]) } },
        {
          text: `The orange one, the pivot, is **${x}** or **${y}**. It shares a row, column or box with each of the other two.`,
          marks: { ...base, hl: new Map([[pv, s.cand[pv]]]) },
        },
        {
          text: `If the pivot is **${x}**, this cell must be **${z}**. If it’s **${y}**, that one must be **${z}**. Either way, one of the two grey cells is **${z}**.`,
          marks: { ...base, hl: new Map([[pv, s.cand[pv]], [a, zb], [w, zb]]) },
        },
        {
          text: `So **${z}** can’t go in any cell that sees both grey cells. That’s the XY-Wing.`,
          marks: { ...base, hl: new Map([[a, zb], [w, zb]]), ring: elimCells, x: elims },
        },
      ];
    }

    case 'simpleColoring': {
      const d = p.digits[0];
      const b = bitOf(d);
      const [g0, g1] = p.colors!;
      const inComp = new Set(p.cells);
      const lines: [number, number][] = [];
      const seen = new Set<string>();
      for (const h of HOUSES) {
        const pos = h.filter((c) => s.cand[c] & b);
        if (pos.length !== 2 || !inComp.has(pos[0]) || !inComp.has(pos[1])) continue;
        const k = `${pos[0]}-${pos[1]}`;
        if (!seen.has(k)) (seen.add(k), lines.push([pos[0], pos[1]]));
      }
      const hl = maskMap(p.cells, b, s);
      const first: LessonStep[] = [
        {
          text: `Look at **${d}**. Wherever it has only two places in a row, column or box, one of the two must be ${d}. The lines join these pairs into a chain.`,
          marks: { hl, lines },
        },
        {
          text: `Colour the chain in turn: orange, grey, orange… Either every orange cell is ${d}, or every grey one is. We don’t know which yet.`,
          marks: { key: g0, alt: g1, hl, lines },
        },
      ];
      if (p.rule === 'trap') {
        const one = elimCells.length === 1;
        return [
          ...first,
          {
            text: `${one ? 'This cell sees' : 'These cells see'} an orange cell and a grey cell. Whichever colour is right, one of those is ${d}, so ${one ? 'it' : 'they'} can’t be ${d}.`,
            marks: { key: g0, alt: g1, hl: merge(hl, elims), lines, ring: elimCells },
          },
          { text: `So **${d}** comes out. That’s simple coloring.`, marks: { key: g0, alt: g1, hl, lines, ring: elimCells, x: elims } },
        ];
      }
      const wrong = elimCells.every((c) => g0.includes(c)) ? g0 : g1;
      const colour = wrong === g0 ? 'orange' : 'grey';
      const clash: number[] = [];
      for (let i = 0; i < wrong.length && !clash.length; i++)
        for (let j = i + 1; j < wrong.length; j++)
          if (sees(wrong[i], wrong[j])) {
            clash.push(wrong[i], wrong[j]);
            break;
          }
      return [
        ...first,
        {
          text: `But these two ${colour} cells share a row, column or box, so they can’t both be ${d}. That means ${colour} is the wrong colour.`,
          marks: { key: g0, alt: g1, hl, lines, ring: clash },
        },
        {
          text: `So **${d}** comes out of every ${colour} cell (and every ${colour === 'orange' ? 'grey' : 'orange'} cell is ${d}). That’s simple coloring.`,
          marks: { key: g0, alt: g1, hl, lines, x: elims },
        },
      ];
    }

    case 'xyChain': {
      const z = p.digits[0];
      const zb = bitOf(z);
      const chain = p.cells;
      const ends = [chain[0], chain[chain.length - 1]];
      const lines: [number, number][] = chain.slice(1).map((c, i) => [chain[i], c]);
      const on: number[] = [];
      let prev = zb;
      for (const c of chain) {
        const o = s.cand[c] & ~prev;
        on.push(onlyDigit(o));
        prev = o;
      }
      const all = new Map(chain.map((c) => [c, s.cand[c]] as [number, number]));
      const mid = chain.slice(1, -1);
      return [
        {
          text: `Look at this chain of ${chain.length} cells with two notes each. Each one shares a row, column or box with the next, and a number too.`,
          marks: { key: ends, alt: mid, lines, hl: all },
        },
        {
          text: `Suppose the first cell is **not ${z}**. Then it is ${on[0]}, so the next must be ${on[1]}, and so on: ${on.map((d) => `**${d}**`).join(' → ')}. The last cell is then **${z}**.`,
          marks: { key: ends, alt: mid, lines, hl: new Map(chain.map((c, i) => [c, bitOf(on[i])] as [number, number])) },
        },
        {
          text: `So either the first cell is ${z} or the last one is. A cell that sees both ends can’t be ${z}.`,
          marks: { key: ends, alt: mid, lines, hl: merge(new Map(ends.map((c) => [c, zb] as [number, number])), elims), ring: elimCells },
        },
        { text: `So **${z}** comes out. That’s an XY-Chain.`, marks: { key: ends, alt: mid, lines, hl: new Map(ends.map((c) => [c, zb] as [number, number])), ring: elimCells, x: elims } },
      ];
    }
  }
}

/** How many notes an elimination answer removes. */
export const noteCount = (remove: Map<number, number>) => [...remove.values()].reduce((a, m) => a + POP[m], 0);
