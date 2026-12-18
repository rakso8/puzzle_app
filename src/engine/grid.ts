// Basic Sudoku geometry shared by the solver, the grader, the generator and the app.
// Cells are numbered 0..80, row by row. Digits are 1..9; 0 means empty.
// Candidate sets are 9-bit masks: bit (d-1) set = digit d still possible.

export const ALL = 0x1ff;

export const rowOf = (i: number) => (i / 9) | 0;
export const colOf = (i: number) => i % 9;
export const boxOf = (i: number) => ((rowOf(i) / 3) | 0) * 3 + ((colOf(i) / 3) | 0);

/** 27 houses: 0–8 rows, 9–17 columns, 18–26 boxes. */
export const HOUSES: number[][] = [];
for (let r = 0; r < 9; r++) HOUSES.push(Array.from({ length: 9 }, (_, c) => r * 9 + c));
for (let c = 0; c < 9; c++) HOUSES.push(Array.from({ length: 9 }, (_, r) => r * 9 + c));
for (let b = 0; b < 9; b++) {
  const r0 = ((b / 3) | 0) * 3;
  const c0 = (b % 3) * 3;
  HOUSES.push(Array.from({ length: 9 }, (_, k) => (r0 + ((k / 3) | 0)) * 9 + c0 + (k % 3)));
}

/** The three houses (row, column, box) of each cell. */
export const CELL_HOUSES: [number, number, number][] = Array.from({ length: 81 }, (_, i) => [
  rowOf(i),
  9 + colOf(i),
  18 + boxOf(i),
]);

/** The 20 peers of each cell (same row, column or box). */
export const PEERS: number[][] = Array.from({ length: 81 }, (_, i) => {
  const s = new Set<number>();
  for (const h of CELL_HOUSES[i]) for (const j of HOUSES[h]) if (j !== i) s.add(j);
  return [...s];
});

const PEER_SET: Uint8Array[] = PEERS.map((p) => {
  const a = new Uint8Array(81);
  for (const j of p) a[j] = 1;
  return a;
});
export const sees = (a: number, b: number) => PEER_SET[a][b] === 1;

/** Number of set bits for every 9-bit mask. */
export const POP = new Uint8Array(512);
for (let m = 1; m < 512; m++) POP[m] = POP[m >> 1] + (m & 1);

export const bit = (d: number) => 1 << (d - 1);

/** Digits in a mask, ascending. */
export const digitsOf = (m: number): number[] => {
  const out: number[] = [];
  for (let d = 1; d <= 9; d++) if (m & (1 << (d - 1))) out.push(d);
  return out;
};

/** The only digit in a single-bit mask. */
export const onlyDigit = (m: number) => 32 - Math.clz32(m);

export const parse = (s: string): number[] => Array.from(s, (ch) => (ch >= '1' && ch <= '9' ? +ch : 0));
export const stringify = (g: ArrayLike<number>): string => Array.from(g).join('');

/** All k-element combinations of arr. */
export function combinations<T>(arr: T[], k: number): T[][] {
  const out: T[][] = [];
  const pick: T[] = [];
  const rec = (start: number) => {
    if (pick.length === k) {
      out.push(pick.slice());
      return;
    }
    for (let i = start; i <= arr.length - (k - pick.length); i++) {
      pick.push(arr[i]);
      rec(i + 1);
      pick.pop();
    }
  };
  rec(0);
  return out;
}
