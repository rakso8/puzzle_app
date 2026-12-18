// Turns a bank puzzle into a different-looking but equally hard puzzle (SPEC §3.2):
// relabel digits, maybe transpose (mirror on the diagonal), reorder rows within each band,
// the bands, columns within each stack, and the stacks. None of these change which
// techniques are needed.

const perm3 = (rand: () => number) => {
  const a = [0, 1, 2];
  for (let i = 2; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

/** 9 indices: a random band order, and a random order inside each band. */
const lineOrder = (rand: () => number) => {
  const bands = perm3(rand);
  const out: number[] = [];
  for (const b of bands) for (const k of perm3(rand)) out.push(b * 3 + k);
  return out;
};

export function shufflePuzzle(givens: string, rand: () => number = Math.random): string {
  const digits = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  for (let i = 8; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [digits[i], digits[j]] = [digits[j], digits[i]];
  }
  const rows = lineOrder(rand);
  const cols = lineOrder(rand);
  const transpose = rand() < 0.5;
  let out = '';
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const sr = rows[r];
      const sc = cols[c];
      const src = transpose ? sc * 9 + sr : sr * 9 + sc;
      const d = +givens[src];
      out += d ? digits[d - 1] : '0';
    }
  }
  return out;
}
