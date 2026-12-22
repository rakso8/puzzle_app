// The Mines technique solver (SPEC §5A.6). Used by the generator (a field from a start cell must be
// cleared with no guess), by the hints (the next step from my board as it is) and later by the lessons.
//
// Techniques, easiest first:
//   full     Count is full — a number already touches that many mines: its other closed cells are safe.
//   all      All must be mines — a number has exactly as many closed cells left as mines it still needs.
//   overlap  Overlap — two numbers share closed cells; comparing what each still needs decides the
//            cells only one of them touches (the 1-1 and 1-2 patterns).
//   left     Mines left — the mines still to find decide closed cells (none left, all left, or
//            numbers that need exactly the mines left between them, so every other cell is safe).
//   whatif   What if — supposing a cell is a mine (or safe) leads, by the techniques above, to a
//            number that can't be right; so it's the other way round.
//
// The solver never looks at where the mines are, except to read a number when it opens a cell.

import { floodOpen, neighbours, type Field } from './field';

export type MinesTech = 'full' | 'all' | 'overlap' | 'left' | 'whatif';
export const MINES_TECHS: MinesTech[] = ['full', 'all', 'overlap', 'left', 'whatif'];

/** What the solver knows about a cell. */
export const UNKNOWN = 0,
  SAFE = 1, // known safe, not opened (only while supposing)
  OPEN = 2,
  MINE = 3;

export interface Board {
  w: number;
  h: number;
  mines: number;
  /** Numbers of open cells (others are ignored). */
  num: Uint8Array;
  st: Uint8Array;
}

const near2Cache = new Map<string, Int16Array[]>();
/** Cells within 2 steps (5×5 around, not the cell itself): the numbers that can share closed cells with it. */
function near2(w: number, h: number): Int16Array[] {
  const key = `${w}x${h}`;
  const hit = near2Cache.get(key);
  if (hit) return hit;
  const out: Int16Array[] = [];
  for (let i = 0; i < w * h; i++) {
    const x = i % w,
      y = Math.floor(i / w);
    const l: number[] = [];
    for (let dy = -2; dy <= 2; dy++)
      for (let dx = -2; dx <= 2; dx++) {
        if (!dx && !dy) continue;
        const X = x + dx,
          Y = y + dy;
        if (X >= 0 && Y >= 0 && X < w && Y < h) l.push(Y * w + X);
      }
    out.push(Int16Array.from(l));
  }
  near2Cache.set(key, out);
  return out;
}

/** A number's closed cells it still has to decide, and how many mines it still needs among them. */
export function constraintOf(b: Board, i: number): { cells: number[]; need: number } {
  const nb = neighbours(b.w, b.h)[i];
  const cells: number[] = [];
  let need = b.num[i];
  for (const j of nb) {
    const s = b.st[j];
    if (s === MINE) need--;
    else if (s === UNKNOWN) cells.push(j);
  }
  return { cells, need };
}

/** For the overlap of two numbers: `mines` and `safe` cells if comparing them decides anything (a → b direction). */
export function overlapOf(b: Board, a: number, c: number): { mines: number[]; safe: number[]; shared: number[]; na: number; nb: number } | null {
  const A = constraintOf(b, a),
    B = constraintOf(b, c);
  if (!A.cells.length || !B.cells.length) return null;
  const inA = new Set(A.cells);
  const shared = B.cells.filter((x) => inA.has(x));
  if (!shared.length) return null;
  const onlyB = B.cells.filter((x) => !inA.has(x));
  const inB = new Set(B.cells);
  const onlyA = A.cells.filter((x) => !inB.has(x));
  // The shared cells hold at most A.need of B's mines, so B's own cells hold at least B.need − A.need.
  if (B.need - A.need === onlyB.length && (onlyB.length || onlyA.length)) return { mines: onlyB, safe: onlyA, shared, na: A.need, nb: B.need };
  return null;
}

// ---------------------------------------------------------------- propagation (generator and "what if")

interface Ctx {
  b: Board;
  /** Opening mode (solving a real field): safe cells are opened and their numbers read. */
  field: Field | null;
  known: number;
  queue: number[];
  inQueue: Uint8Array;
  /** Cells decided, in order (for "what if"). */
  log: { cell: number; mine: boolean }[] | null;
  /** The number where it went wrong. */
  bad: number;
}

function push(ctx: Ctx, i: number) {
  if (!ctx.inQueue[i]) {
    ctx.inQueue[i] = 1;
    ctx.queue.push(i);
  }
}

/** Decide a cell. Returns false if that contradicts what is known. */
function setCell(ctx: Ctx, c: number, mine: boolean): boolean {
  const { b } = ctx;
  const s = b.st[c];
  if (s !== UNKNOWN) return mine ? s === MINE : s !== MINE;
  const nb = neighbours(b.w, b.h);
  if (mine) {
    b.st[c] = MINE;
    ctx.known++;
    if (ctx.known > b.mines) return false;
    ctx.log?.push({ cell: c, mine: true });
    for (const j of nb[c]) if (b.st[j] === OPEN) push(ctx, j);
    return true;
  }
  ctx.log?.push({ cell: c, mine: false });
  if (ctx.field) {
    if (ctx.field.mine[c]) throw new Error('Mines solver opened a mine');
    const open = new Uint8Array(b.w * b.h);
    for (let i = 0; i < open.length; i++) if (b.st[i] === OPEN) open[i] = 1;
    for (const o of floodOpen(ctx.field, c, open)) {
      if (b.st[o] === MINE) throw new Error('Mines solver flagged a safe cell');
      b.st[o] = OPEN;
      b.num[o] = ctx.field.num[o];
      push(ctx, o);
      for (const j of nb[o]) if (b.st[j] === OPEN) push(ctx, j);
    }
  } else {
    b.st[c] = SAFE;
    for (const j of nb[c]) if (b.st[j] === OPEN) push(ctx, j);
  }
  return true;
}

/** Count is full, All must be mines and Overlap until nothing changes. False = contradiction. */
function propagate(ctx: Ctx): boolean {
  const { b } = ctx;
  const n2 = near2(b.w, b.h);
  while (ctx.queue.length) {
    const a = ctx.queue.shift()!;
    ctx.inQueue[a] = 0;
    if (b.st[a] !== OPEN) continue;
    const A = constraintOf(b, a);
    if (A.need < 0 || A.need > A.cells.length) {
      ctx.bad = a;
      return false;
    }
    if (!A.cells.length) continue;
    if (A.need === 0 || A.need === A.cells.length) {
      for (const c of A.cells)
        if (!setCell(ctx, c, A.need > 0)) {
          ctx.bad = a;
          return false;
        }
      continue;
    }
    for (const c of n2[a]) {
      if (b.st[c] !== OPEN) continue;
      for (const [x, y] of [
        [a, c],
        [c, a],
      ]) {
        const o = overlapOf(b, x, y);
        if (!o) continue;
        for (const m of o.mines)
          if (!setCell(ctx, m, true)) {
            ctx.bad = y;
            return false;
          }
        for (const s of o.safe)
          if (!setCell(ctx, s, false)) {
            ctx.bad = y;
            return false;
          }
      }
      if (b.st[a] === OPEN && !constraintOf(b, a).cells.length) break;
    }
  }
  return true;
}

function newCtx(b: Board, field: Field | null): Ctx {
  let known = 0;
  for (let i = 0; i < b.st.length; i++) if (b.st[i] === MINE) known++;
  return { b, field, known, queue: [], inQueue: new Uint8Array(b.st.length), log: null, bad: -1 };
}

const cloneBoard = (b: Board): Board => ({ ...b, num: b.num.slice(), st: b.st.slice() });

/** Closed cells next to an open number. */
function frontier(b: Board): number[] {
  const nb = neighbours(b.w, b.h);
  const out: number[] = [];
  for (let i = 0; i < b.st.length; i++) if (b.st[i] === UNKNOWN && nb[i].some((j) => b.st[j] === OPEN)) out.push(i);
  return out;
}

/** Supposing cell c is a mine (or safe): the cells that follows for, and where it breaks (bad ≥ 0) if it does. */
export function suppose(b: Board, c: number, mine: boolean): { log: { cell: number; mine: boolean }[]; bad: number } {
  const t = cloneBoard(b);
  const ctx = newCtx(t, null);
  ctx.log = [];
  let ok = setCell(ctx, c, mine);
  if (ok) ok = propagate(ctx);
  // The mines still to find can't go below 0 or above the closed cells left.
  if (ok) {
    let closed = 0;
    for (let i = 0; i < t.st.length; i++) if (t.st[i] === UNKNOWN) closed++;
    if (ctx.known + closed < t.mines) ok = false;
  }
  // bad: the number that breaks, or −2 when it's the count of mines left that can't be right.
  return { log: ctx.log, bad: ok ? -1 : ctx.bad >= 0 ? ctx.bad : -2 };
}

/**
 * Mines left: numbers whose closed cells don't overlap and that need exactly the mines still to find
 * between them; every other closed cell is then safe. Also: no mines left (all safe) or as many mines
 * as closed cells (all mines). Returns the numbers used, and the cells decided.
 */
export function minesLeftStep(b: Board): { nums: number[]; safe: number[]; mines: number[]; left: number } | null {
  let known = 0;
  const closed: number[] = [];
  for (let i = 0; i < b.st.length; i++) {
    if (b.st[i] === MINE) known++;
    else if (b.st[i] === UNKNOWN) closed.push(i);
  }
  if (!closed.length) return null;
  const left = b.mines - known;
  if (left === 0) return { nums: [], safe: closed, mines: [], left };
  if (left === closed.length) return { nums: [], safe: [], mines: closed, left };
  // Numbers with something left to decide, biggest need first.
  const cons: { i: number; cells: number[]; need: number }[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < b.st.length; i++) {
    if (b.st[i] !== OPEN) continue;
    const c = constraintOf(b, i);
    if (!c.cells.length || c.need <= 0) continue;
    const key = c.cells.join(',');
    if (seen.has(key)) continue;
    seen.add(key);
    cons.push({ i, ...c });
  }
  if (cons.length > 40) return null;
  cons.sort((x, y) => y.need - x.need);
  const used = new Uint8Array(b.st.length);
  const pick: number[] = [];
  let nodes = 0;
  const dfs = (k: number, sum: number): boolean => {
    if (sum === left) return true;
    if (k >= cons.length || ++nodes > 20000) return false;
    const c = cons[k];
    if (sum + c.need <= left && c.cells.every((x) => !used[x])) {
      for (const x of c.cells) used[x] = 1;
      pick.push(k);
      if (dfs(k + 1, sum + c.need)) return true;
      pick.pop();
      for (const x of c.cells) used[x] = 0;
    }
    return dfs(k + 1, sum);
  };
  if (!dfs(0, 0)) return null;
  const safe = closed.filter((x) => !used[x]);
  if (!safe.length) return null;
  return { nums: pick.map((k) => cons[k].i), safe, mines: [], left };
}

/**
 * Solve a field from a start cell with the techniques alone. True if every safe cell gets opened,
 * i.e. the field needs no guess from that start.
 */
export function solvesFrom(field: Field, mines: number, start: number): boolean {
  const N = field.w * field.h;
  const b: Board = { w: field.w, h: field.h, mines, num: new Uint8Array(N), st: new Uint8Array(N) };
  const ctx = newCtx(b, field);
  if (field.mine[start]) return false;
  setCell(ctx, start, false);
  const safeTotal = N - mines;
  const opened = () => {
    let k = 0;
    for (let i = 0; i < N; i++) if (b.st[i] === OPEN) k++;
    return k;
  };
  for (;;) {
    if (!propagate(ctx)) throw new Error('Mines solver: contradiction on a real field');
    if (opened() === safeTotal) return true;
    const ml = minesLeftStep(b);
    if (ml) {
      for (const c of ml.mines) setCell(ctx, c, true);
      for (const c of ml.safe) setCell(ctx, c, false);
      continue;
    }
    let progress = false;
    for (const c of frontier(b)) {
      if (b.st[c] !== UNKNOWN) continue;
      if (suppose(b, c, true).bad !== -1) {
        setCell(ctx, c, false);
        progress = true;
        break;
      }
      if (suppose(b, c, false).bad !== -1) {
        setCell(ctx, c, true);
        progress = true;
        break;
      }
    }
    if (!progress) return false;
  }
}

// ---------------------------------------------------------------- one step at a time (hints, lessons)

export interface MinesStep {
  tech: MinesTech;
  /** The numbers the step reads (ringed). */
  nums: number[];
  /** Cells it shows are safe / are mines. */
  safe: number[];
  mines: number[];
  /** overlap: the cells both numbers touch, and what each still needs (nums[0] → nums[1]). */
  shared?: number[];
  na?: number;
  nb?: number;
  /** left: mines still to find. */
  left?: number;
  /** whatif: the cell supposed, which way, what follows, and the number that breaks. */
  cell?: number;
  supposeMine?: boolean;
  follows?: { cell: number; mine: boolean }[];
  bad?: number;
}

/** Cells in reading order, those near `prefer` first. */
function order(b: Board, cells: number[], prefer: number | null): number[] {
  if (prefer === null) return cells;
  const px = prefer % b.w,
    py = Math.floor(prefer / b.w);
  const d = (i: number) => Math.max(Math.abs((i % b.w) - px), Math.abs(Math.floor(i / b.w) - py));
  return [...cells].sort((x, y) => d(x) - d(y) || x - y);
}

/** The easiest next step on a board, near `prefer` if possible. Null if there is none (or nothing left). */
export function findStep(b: Board, prefer: number | null = null): MinesStep | null {
  const nums: number[] = [];
  for (let i = 0; i < b.st.length; i++) if (b.st[i] === OPEN && b.num[i] > 0) nums.push(i);
  const ordered = order(b, nums, prefer);
  for (const a of ordered) {
    const c = constraintOf(b, a);
    if (c.cells.length && c.need === 0) return { tech: 'full', nums: [a], safe: c.cells, mines: [] };
  }
  for (const a of ordered) {
    const c = constraintOf(b, a);
    if (c.cells.length && c.need === c.cells.length) return { tech: 'all', nums: [a], safe: [], mines: c.cells };
  }
  const n2 = near2(b.w, b.h);
  for (const a of ordered)
    for (const c of n2[a]) {
      if (b.st[c] !== OPEN) continue;
      const o = overlapOf(b, a, c);
      if (o) return { tech: 'overlap', nums: [a, c], safe: o.safe, mines: o.mines, shared: o.shared, na: o.na, nb: o.nb };
    }
  const ml = minesLeftStep(b);
  if (ml) return { tech: 'left', nums: ml.nums, safe: ml.safe, mines: ml.mines, left: ml.left };
  // What if: the supposition that breaks fastest.
  let best: MinesStep | null = null;
  for (const c of order(b, frontier(b), prefer))
    for (const m of [true, false]) {
      const r = suppose(b, c, m);
      if (r.bad === -1) continue;
      if (!best || r.log.length < best.follows!.length + 1) {
        const ns = r.bad >= 0 ? [r.bad] : [];
        best = { tech: 'whatif', nums: ns, safe: m ? [c] : [], mines: m ? [] : [c], cell: c, supposeMine: m, follows: r.log.slice(1), bad: r.bad };
      }
      if (best.follows!.length <= 1) return best;
    }
  return best;
}
