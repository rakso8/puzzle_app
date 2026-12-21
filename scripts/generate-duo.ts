// Duo puzzle bank generator (SPEC §5.2–5.3, §10). Run on the dev machine, not on the phone:
//
//   npm run generate-duo                     # fill every level up to 1500 puzzles
//   npm run generate-duo -- --target=2000    # bigger bank
//   npm run generate-duo -- --levels=3,4     # only some levels
//   npm run generate-duo -- --workers=8      # number of CPU threads (default: cores - 2)
//
// Each puzzle: a random solution, a few = / × clues, printed symbols taken away while the solution
// stays the only one, then graded by the technique solver and, if too hard, made easier by putting
// printed symbols back (src/duo/generate.ts). A level keeps only puzzles of its own grid size whose
// hardest technique belongs to that level, in every rotation/mirror and with the symbols swapped.
//
// Output: src/puzzles/duo/<level>.txt, one puzzle per line (n² characters, see src/duo/grid.ts).
// The files are only ever APPENDED to: line numbers are the puzzles' ids (basePuzzleId),
// so never reorder or delete lines once the app is in use.

import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { makeDuoPuzzle } from '../src/duo/generate';
import { isDuoPuzzle, parseDuo } from '../src/duo/grid';
import { duoKey, transformDuo } from '../src/duo/shuffle';
import { countDuoSolutions } from '../src/duo/solver';
import { gradeDuo } from '../src/duo/techniques';

const LEVEL_NAMES = ['', 'Easy', 'Medium', 'Hard', 'Expert'];
const SIZE = [0, 6, 6, 8, 10];
const LEVELS = [1, 2, 3, 4];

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
  const outDir = join(root, 'src', 'puzzles', 'duo');
  mkdirSync(outDir, { recursive: true });
  const file = (l: number) => join(outDir, `${l}.txt`);

  const counts = [0, 0, 0, 0, 0];
  // Easy and Medium are both 6×6: a puzzle may be in only one of them, so one shared set of keys.
  const seen = new Set<string>();
  for (const l of LEVELS) {
    if (!existsSync(file(l))) continue;
    const lines = readFileSync(file(l), 'utf8').split(/\r?\n/).filter((x) => isDuoPuzzle(x, SIZE[l]));
    counts[l] = lines.length;
    for (const x of lines) seen.add(duoKey(x));
  }
  const wanted = (l: number) => levels.includes(l) && counts[l] < target;
  const open = () => LEVELS.filter(wanted);
  if (!open().length) {
    console.log('All requested levels already have', target, 'puzzles.');
    process.exit(0);
  }

  console.log(`Generating Duo with ${workers} workers, target ${target} per level, levels ${levels.join(',')}`);
  const start = Date.now();
  const pool: Worker[] = [];
  const report = () => {
    const mins = ((Date.now() - start) / 60000).toFixed(1);
    console.log(`[${mins} min] ${LEVELS.map((l) => `${LEVEL_NAMES[l]} ${counts[l]}`).join(' · ')}`);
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
    w.on('message', (m: { level: number; puzzle: string }) => {
      if (!wanted(m.level)) return;
      const key = duoKey(m.puzzle);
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
    for (let k = 0; k < 5 && open.length; k++) {
      // Spread the work over the open levels; the big grids are slower, so they get more turns.
      const weighted = open.flatMap((l) => Array<number>(l * l).fill(l));
      const level = weighted[turn++ % weighted.length];
      const puzzle = makeDuoPuzzle(SIZE[level], level);
      if (!puzzle) continue;
      const p = parseDuo(puzzle);
      if (countDuoSolutions(p, 2) !== 1 || gradeDuo(p).level !== level) continue;
      // The game turns and mirrors puzzles and may swap the symbols: the level must be the same every way.
      let same = true;
      for (let t = 0; t < 8 && same; t++)
        for (const swap of [false, true]) if (gradeDuo(parseDuo(transformDuo(puzzle, t, swap))).level !== level) same = false;
      if (same) parentPort!.postMessage({ level, puzzle });
    }
    setImmediate(loop);
  };
  loop();
}
