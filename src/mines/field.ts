// Mines fields (SPEC §5A): sizes, neighbours, numbers, turning/mirroring and the bank line format.
//
// A field is stored row by row in its canonical shape: Small 9×9, Medium 16×16, Large 30 wide ×
// 16 tall. (On the phone Large is drawn upright, 16 × 30; that is only a view, src/ui/MinesBoard.tsx.)
//
// Bank line (SPEC §10): "<mines> <starts>"
//   <mines>  the mine map, 6 cells per character (base64url, first cell = highest bit), row by row
//   <starts> one cell per good start area, 2 base-36 characters each: every cell of the 0-area that
//            cell belongs to is a good start (opening it lets the solver clear the field with no guess)

export interface MinesSize {
  w: number;
  h: number;
  mines: number;
}

/** Size 1–3 (stored as the game's `difficulty`, SPEC §5A.2). */
export const MINES_SIZES: Record<number, MinesSize> = {
  1: { w: 9, h: 9, mines: 10 },
  2: { w: 16, h: 16, mines: 40 },
  3: { w: 30, h: 16, mines: 99 },
};

export interface Field {
  w: number;
  h: number;
  /** 1 = mine, row by row. */
  mine: Uint8Array;
  /** Mines around each cell (0–8). */
  num: Uint8Array;
}

const nbCache = new Map<string, Int16Array[]>();

/** The (up to 8) neighbours of every cell. */
export function neighbours(w: number, h: number): Int16Array[] {
  const key = `${w}x${h}`;
  const hit = nbCache.get(key);
  if (hit) return hit;
  const out: Int16Array[] = [];
  for (let i = 0; i < w * h; i++) {
    const x = i % w,
      y = Math.floor(i / w);
    const list: number[] = [];
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const X = x + dx,
          Y = y + dy;
        if (X >= 0 && Y >= 0 && X < w && Y < h) list.push(Y * w + X);
      }
    out.push(Int16Array.from(list));
  }
  nbCache.set(key, out);
  return out;
}

export function makeField(w: number, h: number, mine: Uint8Array): Field {
  const nb = neighbours(w, h);
  const num = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    let k = 0;
    for (const j of nb[i]) k += mine[j];
    num[i] = k;
  }
  return { w, h, mine, num };
}

/** "0101…" (the game record's `givens`) ⇄ field. */
export const mineString = (f: Field) => Array.from(f.mine, (m) => (m ? '1' : '0')).join('');
export function fieldFromString(w: number, h: number, s: string): Field {
  return makeField(w, h, Uint8Array.from(s, (ch) => (ch === '1' ? 1 : 0)));
}
export const isMineString = (s: unknown, w: number, h: number, mines: number): s is string =>
  typeof s === 'string' && s.length === w * h && /^[01]+$/.test(s) && [...s].filter((c) => c === '1').length === mines;

// ---------------------------------------------------------------- turning and mirroring

/** How many ways a field of this shape can be turned/mirrored and keep its shape: 8 for a square, 4 otherwise. */
export const symmetries = (w: number, h: number) => (w === h ? 8 : 4);

/** Where cell i goes under symmetry t: bit 1 = flip rows, bit 2 = flip columns, bit 4 = swap rows and columns (squares only). */
export function mapCell(w: number, h: number, t: number, i: number): number {
  let r = Math.floor(i / w),
    c = i % w;
  if (t & 4) [r, c] = [c, r];
  if (t & 1) r = h - 1 - r;
  if (t & 2) c = w - 1 - c;
  return r * w + c;
}

/** The cell that symmetry t sends to i. */
export function unmapCell(w: number, h: number, t: number, i: number): number {
  let r = Math.floor(i / w),
    c = i % w;
  if (t & 2) c = w - 1 - c;
  if (t & 1) r = h - 1 - r;
  if (t & 4) [r, c] = [c, r];
  return r * w + c;
}

export function transformMines(w: number, h: number, mine: Uint8Array, t: number): Uint8Array {
  const out = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) if (mine[i]) out[mapCell(w, h, t, i)] = 1;
  return out;
}

// ---------------------------------------------------------------- 0-areas and the first opening

/** Cells opened by opening `start` (it and, through every 0, the usual flood). */
export function floodOpen(f: Field, start: number, open: Uint8Array): number[] {
  const nb = neighbours(f.w, f.h);
  const out: number[] = [];
  const stack = [start];
  while (stack.length) {
    const c = stack.pop()!;
    if (open[c] || f.mine[c]) continue;
    open[c] = 1;
    out.push(c);
    if (f.num[c] === 0) for (const j of nb[c]) if (!open[j]) stack.push(j);
  }
  return out;
}

/** The 0-cells connected to the 0-cell `start` (its 0-area). */
export function zeroArea(f: Field, start: number): number[] {
  const nb = neighbours(f.w, f.h);
  const seen = new Uint8Array(f.w * f.h);
  const out: number[] = [];
  const stack = [start];
  seen[start] = 1;
  while (stack.length) {
    const c = stack.pop()!;
    out.push(c);
    for (const j of nb[c])
      if (!seen[j] && f.num[j] === 0 && !f.mine[j]) {
        seen[j] = 1;
        stack.push(j);
      }
  }
  return out;
}

/** Every 0-area of the field (a list of cells each). */
export function zeroAreas(f: Field): number[][] {
  const done = new Uint8Array(f.w * f.h);
  const out: number[][] = [];
  for (let i = 0; i < f.w * f.h; i++) {
    if (done[i] || f.mine[i] || f.num[i] !== 0) continue;
    const a = zeroArea(f, i);
    for (const c of a) done[c] = 1;
    out.push(a);
  }
  return out;
}

// ---------------------------------------------------------------- bank lines

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

export function encodeLine(f: Field, starts: number[]): string {
  let s = '';
  for (let i = 0; i < f.w * f.h; i += 6) {
    let v = 0;
    for (let k = 0; k < 6; k++) v = (v << 1) | (f.mine[i + k] ?? 0);
    s += B64[v];
  }
  return s + ' ' + starts.map((c) => c.toString(36).padStart(2, '0')).join('');
}

export interface BankField {
  field: Field;
  /** Good start cells: 1 = opening it lets the solver clear the field. */
  good: Uint8Array;
}

/** A bank line, or null if it doesn't fit the size. */
export function decodeLine(line: string, size: MinesSize): BankField | null {
  const { w, h, mines } = size;
  const N = w * h;
  const [m, st] = line.trim().split(' ');
  if (!m || !st || m.length !== Math.ceil(N / 6) || st.length % 2) return null;
  const mine = new Uint8Array(N);
  for (let k = 0; k < m.length; k++) {
    const v = B64.indexOf(m[k]);
    if (v < 0) return null;
    for (let b = 0; b < 6; b++) {
      const i = k * 6 + b;
      if (i < N) mine[i] = (v >> (5 - b)) & 1;
    }
  }
  if (mine.reduce((a, b) => a + b, 0) !== mines) return null;
  const field = makeField(w, h, mine);
  const good = new Uint8Array(N);
  for (let k = 0; k < st.length; k += 2) {
    const c = parseInt(st.slice(k, k + 2), 36);
    if (!(c >= 0 && c < N) || mine[c] || field.num[c] !== 0) return null;
    for (const z of zeroArea(field, c)) good[z] = 1;
  }
  return { field, good };
}
