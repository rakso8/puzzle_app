// Stars puzzle bank generator (SPEC §4.2–4.3, §10). Run on the dev machine, not on the phone:
//
//   npm run generate-stars                     # fill every level up to 1500 puzzles
//   npm run generate-stars -- --target=2000    # bigger bank
//   npm run generate-stars -- --levels=3,4     # only some levels
//   npm run generate-stars -- --workers=8      # number of CPU threads (default: cores - 2)
//
// Each puzzle: a random solution, regions grown around its stars and adjusted until the
// solution is the only one (src/stars/generate.ts), then graded by the technique solver
// (src/stars/techniques.ts). A level keeps only puzzles of its own grid size whose hardest
// technique belongs to that level; everything else (including puzzles the techniques can't
// solve) is thrown away.
//
// Output: src/puzzles/stars/<level>.txt, one puzzle per line (the region map, n² letters).
// The files are only ever APPENDED to: line numbers are the puzzles' ids (basePuzzleId),
// so never reorder or delete lines once the app is in use.

import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { makeStarsPuzzle } from '../src/stars/generate';
import { canonicalRegions, isRegionMap, parseStars } from '../src/stars/grid';
import { countSolutions } from '../src/stars/solver';
import { transformRegions } from '../src/stars/shuffle';
import { gradeStars } from '../src/stars/techniques';

const LEVEL_NAMES = ['', 'Easy', 'Medium', 'Hard', 'Expert'];
const SIZE = [0, 7, 8, 9, 10];
const LEVELS = [1, 2, 3, 4];

/** The same puzzle under any rotation/mirror gets the same key, so no puzzle is in the bank twice. */
const keyOf = (p: string) => [0, 1, 2, 3, 4, 5, 6, 7].map((t) => canonicalRegions(transformRegions(p, t))).sort()[0];

if (isMainThread) {
  const args = Object.fromEntries(
    process.argv.slice(2).map((a) => {
      const [k, v] = a.replace(/^--/, '').split('=');
      return [k, v ?? 'true'];
    }),
  );
  const target = Number(args.target ?? 1500);
  const levels = (args.levels ? String(args.levels).split(',').map(Number) : LEVELS).filter((l) => LEVELS.includes(l));
  const workers = Number(args.workers ?? Math.max(1, cpus().length - 2));

  const root = join(dirname(fileURLToPath(import.meta.url)), '..');
  const outDir = join(root, 'src', 'puzzles', 'stars');
  mkdirSync(outDir, { recursive: true });
  const file = (l: number) => join(outDir, `${l}.txt`);

  const counts = [0, 0, 0, 0, 0];
  const seen = new Set<string>();
  for (const l of LEVELS) {
    if (!existsSync(file(l))) continue;
    const lines = readFileSync(file(l), 'utf8').split(/\r?\n/).filter((x) => isRegionMap(x, SIZE[l]));
    counts[l] = lines.length;
    for (const x of lines) seen.add(keyOf(x));
  }
  const wanted = (l: number) => levels.includes(l) && counts[l] < target;
  const open = () => LEVELS.filter(wanted);
  if (!open().length) {
    console.log('All requested levels already have', target, 'puzzles.');
    process.exit(0);
  }

  console.log(`Generating Stars with ${workers} workers, target ${target} per level, levels ${levels.join(',')}`);
  const start = Date.now();
  const tried = [0, 0, 0, 0, 0];
  const hit = [0, 0, 0, 0, 0];
  const pool: Worker[] = [];

  const report = () => {
    const mins = ((Date.now() - start) / 60000).toFixed(1);
    const parts = LEVELS.map((l) => `${LEVEL_NAMES[l]} ${counts[l]}`).join(' · ');
    const rate = LEVELS.map((l) => `${SIZE[l]}×${SIZE[l]} ${((hit[l] / Math.max(1, tried[l])) * 100).toFixed(1)}%`).join(' ');
    console.log(`[${mins} min] ${parts} | kept: ${rate}`);
  };
  const timer = setInterval(report, 15000);
  const finish = () => {
    clearInterval(timer);
    report();
    for (const w of pool) void w.terminate();
    console.log('Done.');
  };

  for (let i = 0; i < workers; i++) {
    const w = new Worker(fileURLToPath(import.meta.url), { workerData: { open: open(), seed: i }, execArgv: process.execArgv });
    w.on('message', (m: { kind: 'tried'; level: number; ok: boolean } | { kind: 'puzzle'; level: number; puzzle: string }) => {
      if (m.kind === 'tried') {
        tried[m.level]++;
        if (m.ok) hit[m.level]++;
        return;
      }
      if (!wanted(m.level)) return;
      const key = keyOf(m.puzzle);
      if (seen.has(key)) return;
      seen.add(key);
      appendFileSync(file(m.level), m.puzzle + '\n');
      counts[m.level]++;
      if (!wanted(m.level)) {
        console.log(`${LEVEL_NAMES[m.level]} complete (${counts[m.level]}).`);
        for (const x of pool) x.postMessage({ open: open() });
        if (!open().length) finish();
      }
    });
    w.on('error', (e) => console.error('worker error', e));
    pool.push(w);
  }
} else {
  let open: number[] = workerData.open;
  let turn = workerData.seed as number;
  parentPort!.on('message', (m: { open: number[] }) => (open = m.open));
  const loop = () => {
    for (let k = 0; k < 3 && open.length; k++) {
      // Spread the work over the open levels; the big grids are slower and rarer, so they get more turns.
      const weighted = open.flatMap((l) => Array<number>(l).fill(l));
      const level = weighted[turn++ % weighted.length];
      const puzzle = makeStarsPuzzle(SIZE[level]);
      const p = parseStars(puzzle);
      const ok = countSolutions(p, 2) === 1 && gradeStars(p).level === level;
      parentPort!.postMessage({ kind: 'tried', level, ok });
      if (ok) parentPort!.postMessage({ kind: 'puzzle', level, puzzle });
    }
    setImmediate(loop);
  };
  loop();
}
