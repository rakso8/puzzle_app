// Puzzle bank generator (SPEC §3.2, §8). Run on the dev machine, not on the phone:
//
//   npm run generate                     # fill every level up to 1500 puzzles
//   npm run generate -- --target=2000    # bigger bank
//   npm run generate -- --levels=5,6     # only some levels
//   npm run generate -- --workers=8      # number of CPU threads (default: cores - 2)
//
// Each puzzle: a random full grid, numbers removed one by one as long as the puzzle
// keeps exactly one solution, then graded by the technique solver (only the techniques
// in SPEC §3.1). Puzzles that need anything else are thrown away. Easy and Medium get
// some numbers added back so they feel friendlier (they stay at their level).
//
// Output: src/puzzles/sudoku/<level>.txt, one puzzle per line (81 chars, 0 = empty).
// The file is only ever APPENDED to: line numbers are the puzzles' ids (basePuzzleId),
// so never reorder or delete lines once the app is in use.

import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { countSolutions, randomFullGrid } from '../src/engine/solver';
import { grade } from '../src/engine/techniques';
import { stringify } from '../src/engine/grid';

const LEVEL_NAMES = ['', 'Easy', 'Medium', 'Hard', 'Expert', 'Master', 'Extreme'];
/** Numbers shown at the start for the two friendliest levels (others stay minimal). */
const GIVENS_RANGE: Record<number, [number, number]> = { 1: [36, 40], 2: [30, 34] };

function shuffled(n: number): number[] {
  const a = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Remove numbers in random order while the solution stays unique. */
function dig(full: number[]): number[] {
  const p = full.slice();
  for (const c of shuffled(81)) {
    const keep = p[c];
    p[c] = 0;
    if (countSolutions(p, 2) !== 1) p[c] = keep;
  }
  return p;
}

/** Add numbers from the solution until the target count, keeping the same level. */
function addClues(p: number[], full: number[], level: number): number[] {
  const [lo, hi] = GIVENS_RANGE[level];
  const target = lo + Math.floor(Math.random() * (hi - lo + 1));
  const q = p.slice();
  let count = q.filter(Boolean).length;
  for (const c of shuffled(81)) {
    if (count >= target) break;
    if (q[c]) continue;
    q[c] = full[c];
    if (grade(q).level === level) count++;
    else q[c] = 0;
  }
  return q;
}

if (isMainThread) {
  const args = Object.fromEntries(
    process.argv.slice(2).map((a) => {
      const [k, v] = a.replace(/^--/, '').split('=');
      return [k, v ?? 'true'];
    }),
  );
  const target = Number(args.target ?? 1500);
  const levels = (args.levels ? String(args.levels).split(',').map(Number) : [1, 2, 3, 4, 5, 6]).filter((l) => l >= 1 && l <= 6);
  const workers = Number(args.workers ?? Math.max(1, cpus().length - 2));

  const root = join(dirname(fileURLToPath(import.meta.url)), '..');
  const outDir = join(root, 'src', 'puzzles', 'sudoku');
  mkdirSync(outDir, { recursive: true });
  const file = (l: number) => join(outDir, `${l}.txt`);

  const counts: number[] = [0, 0, 0, 0, 0, 0, 0];
  const seen = new Set<string>();
  for (let l = 1; l <= 6; l++) {
    if (!existsSync(file(l))) continue;
    const lines = readFileSync(file(l), 'utf8').split(/\r?\n/).filter((x) => x.length === 81);
    counts[l] = lines.length;
    for (const x of lines) seen.add(x);
  }
  const wanted = (l: number) => levels.includes(l) && counts[l] < target;
  const fullLevels = () => [1, 2, 3, 4, 5, 6].filter((l) => !wanted(l));
  if (levels.every((l) => !wanted(l))) {
    console.log('All requested levels already have', target, 'puzzles.');
    process.exit(0);
  }

  console.log(`Generating with ${workers} workers, target ${target} per level, levels ${levels.join(',')}`);
  const start = Date.now();
  let tried = 0;
  let unsolvable = 0;
  const graded = [0, 0, 0, 0, 0, 0, 0];
  const pool: Worker[] = [];

  const report = () => {
    const mins = ((Date.now() - start) / 60000).toFixed(1);
    const parts = [1, 2, 3, 4, 5, 6].map((l) => `${LEVEL_NAMES[l]} ${counts[l]}`).join(' · ');
    const mix = [1, 2, 3, 4, 5, 6].map((l) => ((graded[l] / Math.max(1, tried)) * 100).toFixed(1) + '%').join(' ');
    console.log(`[${mins} min] ${parts} | tried ${tried}, outside technique set ${((unsolvable / Math.max(1, tried)) * 100).toFixed(1)}%, mix ${mix}`);
  };
  const timer = setInterval(report, 15000);

  const finish = () => {
    clearInterval(timer);
    report();
    for (const w of pool) w.terminate();
    console.log('Done.');
  };

  for (let i = 0; i < workers; i++) {
    const w = new Worker(fileURLToPath(import.meta.url), { workerData: { full: fullLevels() }, execArgv: process.execArgv });
    w.on('message', (m: { kind: 'tried'; level: number } | { kind: 'puzzle'; level: number; puzzle: string }) => {
      if (m.kind === 'tried') {
        tried++;
        if (m.level === 0) unsolvable++;
        else graded[m.level]++;
        return;
      }
      if (!wanted(m.level) || seen.has(m.puzzle)) return;
      seen.add(m.puzzle);
      appendFileSync(file(m.level), m.puzzle + '\n');
      counts[m.level]++;
      if (!wanted(m.level)) {
        console.log(`${LEVEL_NAMES[m.level]} complete (${counts[m.level]}).`);
        for (const x of pool) x.postMessage({ full: fullLevels() });
        if (levels.every((l) => !wanted(l))) finish();
      }
    });
    w.on('error', (e) => console.error('worker error', e));
    pool.push(w);
  }
} else {
  let full = new Set<number>(workerData.full as number[]);
  parentPort!.on('message', (m: { full: number[] }) => (full = new Set(m.full)));
  const loop = () => {
    // Work in small batches so messages from the main thread get through.
    for (let k = 0; k < 5; k++) {
      const solution = randomFullGrid();
      let p = dig(solution);
      const { level } = grade(p);
      parentPort!.postMessage({ kind: 'tried', level });
      if (level === 0 || full.has(level)) continue;
      if (GIVENS_RANGE[level]) p = addClues(p, solution, level);
      parentPort!.postMessage({ kind: 'puzzle', level, puzzle: stringify(p) });
    }
    setImmediate(loop);
  };
  loop();
}
