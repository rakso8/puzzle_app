// Checks the Mines bank and hints (SPEC §5A.3, §5A.6):
//
//   npm run check-mines              # every line of every size, plus 200 games per size played by hints
//   npm run check-mines -- --games=50
//
// 1. Every line decodes, has the size's number of mines, and from each good start area the solver
//    clears the whole field with no guess.
// 2. Games played to the end using only hints, from random good starts (turned / mirrored like the
//    app does): every step's safe cells are safe and its mines are mines, the texts read well, and a
//    planted wrong flag is caught first.

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { MinesActive } from '../src/game/types';
import { MINES_SIZES, decodeLine, mineString, makeField, transformMines, symmetries, zeroAreas } from '../src/mines/field';
import { applyHint, isWon, startField } from '../src/mines/logic';
import { solvesFrom } from '../src/mines/solver';
import { minesHint } from '../src/hints/mines';

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, '').split('=');
    return [k, v ?? 'true'];
  }),
);
const GAMES = Number(args.games ?? 200);
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
let failed = 0;
const fail = (msg: string) => {
  failed++;
  if (failed < 30) console.log('FAIL', msg);
};

const techCount: Record<string, number> = {};

for (const s of [1, 2, 3]) {
  const size = MINES_SIZES[s];
  const lines = readFileSync(join(root, 'src', 'puzzles', 'mines', `${s}.txt`), 'utf8').split(/\r?\n/).filter(Boolean);
  const t0 = Date.now();
  const bank = lines.map((l, i) => {
    const d = decodeLine(l, size);
    if (!d) fail(`size ${s} line ${i + 1} doesn't decode`);
    return d;
  });
  // 1. every good area solves
  bank.forEach((d, i) => {
    if (!d) return;
    for (const area of zeroAreas(d.field)) {
      if (!d.good[area[0]]) continue;
      if (!solvesFrom(d.field, size.mines, area[0])) fail(`size ${s} line ${i + 1}: start ${area[0]} needs a guess`);
    }
  });
  // 2. games by hints
  let steps = 0;
  for (let k = 0; k < GAMES; k++) {
    const li = Math.floor(Math.random() * bank.length);
    const d = bank[li];
    if (!d) continue;
    const t = Math.floor(Math.random() * symmetries(size.w, size.h));
    const f = makeField(size.w, size.h, transformMines(size.w, size.h, d.field.mine, t));
    // a good start in the turned field: a 0-cell whose area holds a good cell of the original
    const goodT = new Uint8Array(size.w * size.h);
    const orig = d.field;
    for (const area of zeroAreas(orig)) if (d.good[area[0]]) for (const c of area) goodT[mapT(size.w, size.h, t, c)] = 1;
    const starts = [...goodT.keys()].filter((i) => goodT[i]);
    const start = starts[Math.floor(Math.random() * starts.length)];
    let g: MinesActive = {
      id: 'mines',
      game: 'mines',
      gameId: 'check',
      difficulty: s as 1 | 2 | 3,
      mode: k % 2 ? 'standard' : 'paper',
      basePuzzleId: `mines-${s}-${li + 1}`,
      size: size.w,
      givens: '',
      solution: '',
      cells: '0'.repeat(size.w * size.h),
      hinted: [],
      mistakes: 0,
      hints: 0,
      elapsedMs: 0,
      startedAt: '',
      history: [],
      retryOf: null,
      updatedAt: '',
    };
    g = startField(g, 'x', mineString(f), start);
    let planted = false;
    for (let guard = 0; !isWon(g) && guard < 2000; guard++) {
      // Now and then plant a wrong flag: the hint must catch it first.
      if (!planted && Math.random() < 0.05) {
        const safeClosed = [...g.cells].map((ch, i) => (ch === '0' && f.mine[i] === 0 ? i : -1)).filter((i) => i >= 0);
        if (safeClosed.length) {
          const c = safeClosed[Math.floor(Math.random() * safeClosed.length)];
          g = { ...g, cells: g.cells.slice(0, c) + '2' + g.cells.slice(c + 1) };
          const h = minesHint(g, null);
          if (h?.kind !== 'wrong' || h.cell !== c) fail(`size ${s}: planted wrong flag at ${c} not caught`);
          g = { ...g, cells: g.cells.slice(0, c) + '0' + g.cells.slice(c + 1) };
          planted = true;
        }
      }
      const h = minesHint(g, Math.random() < 0.5 ? Math.floor(Math.random() * g.cells.length) : null);
      if (!h || h.kind !== 'step') {
        fail(`size ${s} line ${li + 1}: no step at move ${guard}`);
        break;
      }
      steps++;
      techCount[h.tech] = (techCount[h.tech] ?? 0) + 1;
      for (const c of h.safe) if (f.mine[c]) fail(`size ${s}: ${h.tech} says ${c} is safe, it's a mine`);
      for (const c of h.mines) if (!f.mine[c]) fail(`size ${s}: ${h.tech} says ${c} is a mine, it's safe`);
      if (!h.safe.length && !h.mines.length) fail(`size ${s}: ${h.tech} decides nothing`);
      for (const st of h.steps) if (/undefined|NaN|\[object/.test(st.text)) fail(`size ${s}: bad text "${st.text}"`);
      g = applyHint(g, h.mines, h.safe);
      if (g.cells.includes('3')) {
        fail(`size ${s}: a hint opened a mine`);
        break;
      }
    }
    if (!isWon(g)) fail(`size ${s} line ${li + 1}: not won by hints`);
  }
  console.log(`size ${s}: ${bank.length} fields checked, ${GAMES} games by hints (${steps} steps) in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
}
console.log('Techniques used by hints:', techCount);
if (failed) {
  console.log(`${failed} problem(s).`);
  process.exit(1);
}
console.log('All good.');

function mapT(w: number, h: number, t: number, i: number) {
  let r = Math.floor(i / w),
    c = i % w;
  if (t & 4) [r, c] = [c, r];
  if (t & 1) r = h - 1 - r;
  if (t & 2) c = w - 1 - c;
  return r * w + c;
}
