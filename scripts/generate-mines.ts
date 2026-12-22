// Mines bank generator (SPEC §5A.3, §10). Run on the dev machine, not on the phone:
//
//   npm run generate-mines                    # fill every size up to 1500 fields
//   npm run generate-mines -- --target=2000   # bigger bank
//   npm run generate-mines -- --sizes=3       # only some sizes
//
// Each field: mines placed at random, then every 0-area is tried as a start: opening it, the
// technique solver (src/mines/solver.ts) must open every safe cell with no guess. Areas that open
// more than half of the safe cells at once are left out (the game would be over at the first tap).
// A field is kept if it has at least one good start area; its line lists one cell per good area.
//
// Output: src/puzzles/mines/<size>.txt, one field per line (format in src/mines/field.ts).
// The files are only ever APPENDED to: line numbers are the fields' ids (basePuzzleId), so never
// reorder or delete lines once the app is in use.

import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MINES_SIZES, decodeLine, encodeLine, floodOpen, makeField, mapCell, symmetries, transformMines, zeroAreas, type Field } from '../src/mines/field';
import { solvesFrom } from '../src/mines/solver';

const NAMES = ['', 'Small', 'Medium', 'Large'];
const SIZES = [1, 2, 3];

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, '').split('=');
    return [k, v ?? 'true'];
  }),
);
const target = Number(args.target ?? 1500);
const sizes = (args.sizes ? String(args.sizes).split(',').map(Number) : SIZES).filter((s) => SIZES.includes(s));

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'src', 'puzzles', 'mines');
mkdirSync(outDir, { recursive: true });
const file = (s: number) => join(outDir, `${s}.txt`);

/** The same field turned or mirrored gets the same key, so no field is in the bank twice. */
function keyOf(f: Field): string {
  let best = '';
  for (let t = 0; t < symmetries(f.w, f.h); t++) {
    const k = encodeLine(makeField(f.w, f.h, transformMines(f.w, f.h, f.mine, t)), []);
    if (!best || k < best) best = k;
  }
  return best;
}

for (const s of sizes) {
  const size = MINES_SIZES[s];
  const { w, h, mines } = size;
  const N = w * h;
  const seen = new Set<string>();
  let count = 0;
  /** Per cell: in how many fields (any turn/mirror) it is a good start. */
  const cover = new Uint32Array(N);
  const addCover = (good: Uint8Array) => {
    for (let t = 0; t < symmetries(w, h); t++) {
      const hit = new Uint8Array(N);
      for (let i = 0; i < N; i++) if (good[i]) hit[mapCell(w, h, t, i)] = 1;
      for (let i = 0; i < N; i++) cover[i] += hit[i];
    }
  };
  if (existsSync(file(s)))
    for (const line of readFileSync(file(s), 'utf8').split(/\r?\n/)) {
      const d = line && decodeLine(line, size);
      if (!d) continue;
      count++;
      seen.add(keyOf(d.field));
      addCover(d.good);
    }
  const start = Date.now();
  let tried = 0;
  let batch: string[] = [];
  const flush = () => {
    if (batch.length) appendFileSync(file(s), batch.map((l) => l + '\n').join(''));
    batch = [];
  };
  while (count < target) {
    tried++;
    const mine = new Uint8Array(N);
    for (let k = 0; k < mines; ) {
      const i = Math.floor(Math.random() * N);
      if (!mine[i]) {
        mine[i] = 1;
        k++;
      }
    }
    const f = makeField(w, h, mine);
    const starts: number[] = [];
    const good = new Uint8Array(N);
    for (const area of zeroAreas(f)) {
      const opened = floodOpen(f, area[0], new Uint8Array(N)).length;
      if (opened > (N - mines) / 2) continue;
      if (!solvesFrom(f, mines, area[0])) continue;
      starts.push(area[0]);
      for (const c of area) good[c] = 1;
    }
    if (!starts.length) continue;
    const key = keyOf(f);
    if (seen.has(key)) continue;
    seen.add(key);
    const line = encodeLine(f, starts);
    if (!decodeLine(line, size)) throw new Error('bad line ' + line);
    batch.push(line);
    addCover(good);
    count++;
    if (batch.length >= 50) flush();
    if (count % 250 === 0) console.log(`${NAMES[s]}: ${count} fields (${tried} tried, ${((Date.now() - start) / 1000).toFixed(0)} s)`);
  }
  flush();
  let min = Infinity;
  for (let i = 0; i < N; i++) min = Math.min(min, cover[i]);
  console.log(`${NAMES[s]} ${w}×${h}: ${count} fields. Every cell is a good start in at least ${min} of them.`);
}
