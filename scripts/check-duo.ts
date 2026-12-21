// Checks the Duo engine and bank (run with: npm run check-duo). Not part of the build because
// grading a sample of the bank takes a few seconds. It checks that the encoding round-trips, that
// reshuffling keeps one solution and the level, that tapping, undo, hints, Standard's judging and
// Paper's clash marking follow SPEC §5.4–5.5 and §14.12, and that a sample of each level's bank
// puzzles is unique, the right size and graded at its level.

import { readFileSync } from 'node:fs';
import { decodeDuo, encodeDuo, encodeSolution, isDuoPuzzle, parseDuo } from '../src/duo/grid';
import { countDuoSolutions, solveDuoUnique } from '../src/duo/solver';
import { duoKey, shuffleDuo, transformDuo } from '../src/duo/shuffle';
import { gradeDuo } from '../src/duo/techniques';
import * as L from '../src/duo/logic';
import { duoHint } from '../src/hints/duo';
import type { DuoActive } from '../src/game/types';

let fails = 0;
const ok = (c: boolean, m: string) => {
  if (!c) {
    fails++;
    console.log('FAIL', m);
  }
};
const SIZE = [0, 6, 6, 8, 10];
const bank = (lv: number) => readFileSync(`src/puzzles/duo/${lv}.txt`, 'utf8').trim().split(/\r?\n/);

// encoding round-trip and symmetry keys
for (const lv of [1, 4]) {
  const s = bank(lv)[0];
  const d = decodeDuo(s);
  ok(encodeDuo(d.n, d.givens, d.clues) === s, 'encode round-trip');
  ok(duoKey(s) === duoKey(transformDuo(s, 5, true)), 'key ignores rotation + swap');
}

// reshuffling keeps one solution and the grade
for (const lv of [1, 2, 3, 4]) {
  for (const s of bank(lv).slice(0, lv === 4 ? 10 : 25)) {
    const t = shuffleDuo(s);
    const p = parseDuo(t);
    ok(isDuoPuzzle(t, SIZE[lv]), 'shuffled is valid');
    ok(countDuoSolutions(p) === 1, 'unique after shuffle');
    ok(gradeDuo(p).level === lv, `grade kept at ${lv}`);
  }
}

function mk(mode: 'paper' | 'standard', lv = 1): DuoActive {
  const givens = shuffleDuo(bank(lv)[3]);
  const p = parseDuo(givens);
  const sol = solveDuoUnique(p)!;
  return {
    id: 'duo', game: 'duo', gameId: 'x', difficulty: lv as 1, mode, basePuzzleId: `duo-${lv}-4`, size: p.n, givens,
    solution: encodeSolution(sol), values: p.givens.join(''), pending: null, hinted: [], mistakes: 0, hints: 0,
    elapsedMs: 0, startedAt: '', history: [], retryOf: null, updatedAt: '',
  };
}

// Paper: tap cycle, printed cells locked, undo
let g = mk('paper');
const empty = [...Array(g.size * g.size).keys()].filter((i) => L.valueAt(g, i) === 0);
const given = [...Array(g.size * g.size).keys()].find((i) => L.isGiven(g, i))!;
const e0 = empty[0];
g = L.tap(g, e0)!; ok(L.valueAt(g, e0) === 1, 'tap -> dot');
g = L.tap(g, e0)!; ok(L.valueAt(g, e0) === 2, 'tap -> triangle');
g = L.tap(g, e0)!; ok(L.valueAt(g, e0) === 0, 'tap -> empty');
ok(L.tap(g, given) === null, 'printed cell locked');
g = L.undo(g)!.game; ok(L.valueAt(g, e0) === 2, 'undo');
ok(g.pending === null && g.mistakes === 0, 'paper never pending');
g = L.erase(g, e0)!; ok(L.valueAt(g, e0) === 0, 'erase');

// Paper clash: a broken clue between my own symbols lights up; three in a row with a printed symbol lights it up
{
  const p = L.puzzleOf(g);
  const k = p.clues.findIndex((c) => !p.givens[c.a] && !p.givens[c.b]);
  if (k >= 0) {
    const c = p.clues[k];
    let h = L.setValue(g, c.a, 1)!;
    h = L.setValue(h, c.b, c.same ? 2 : 1)!;
    const cl = L.findClashes(h);
    ok(cl.clues.has(k) && !cl.cells.has(c.a) && !cl.cells.has(c.b), 'broken clue between my symbols lights up (option B)');
  }
  // find a printed cell with two empty cells after it in its row
  const n = p.n;
  const start = [...Array(n * n).keys()].find((i) => p.givens[i] && i % n <= n - 3 && !p.givens[i + 1] && !p.givens[i + 2]);
  if (start !== undefined) {
    let h = L.setValue(g, start + 1, p.givens[start])!;
    h = L.setValue(h, start + 2, p.givens[start])!;
    ok(L.findClashes(h).cells.has(start), 'three in a row lights up the printed symbol');
  }
}

// solve by hints
let guard = 0;
while (!L.isSolved(g) && guard++ < 100) {
  const h = duoHint(g, null);
  if (!h || h.kind !== 'step') break;
  g = L.placeHinted(g, h.place);
}
ok(L.isSolved(g), 'solved by hints');

// Standard: cycling through a wrong symbol on the way to the right one is no mistake
let st = mk('standard');
const cells = [...Array(st.size * st.size).keys()].filter((i) => L.valueAt(st, i) === 0);
const a = cells.find((i) => L.rightValue(st, i) === 2)!;
st = L.tap(st, a)!; // ● (wrong, pending)
ok(st.pending === a && !L.isWrong(st, a), 'pending not red');
st = L.tap(st, a)!; // ▲ (right)
const b = cells.find((i) => i !== a)!;
st = L.tap(st, b)!; // moving on judges a
ok(st.mistakes === 0 && L.isLocked(st, a), 'right symbol locks, no mistake');
// a wrong symbol counts once judged
const bWrong = L.rightValue(st, b) !== 1;
const c2 = cells.find((i) => i !== a && i !== b)!;
st = L.tap(st, c2)!;
ok(st.mistakes === (bWrong ? 1 : 0) && L.isWrong(st, b) === bWrong, 'wrong symbol judged on moving on');
// undo of a pending symbol: no judgement
const before = st.mistakes + (L.rightValue(st, c2) !== 1 ? 1 : 0); // tapping c3 judges c2
const c3 = cells.find((i) => i !== a && i !== b && i !== c2 && L.rightValue(st, i) === 2)!;
st = L.tap(st, c3)!; // ● wrong, pending
st = L.undo(st)!.game;
ok(L.valueAt(st, c3) === 0 && st.pending === null && st.mistakes === before, 'pending undone without a mistake for it');
// keyboard placement is judged at once
const c4 = cells.find((i) => L.valueAt(st, i) === 0 && L.rightValue(st, i) === 1)!;
const m0 = st.mistakes;
st = L.toggleValue(st, c4, 2)!;
ok(st.mistakes === m0 + 1 && L.isWrong(st, c4), 'keyboard wrong symbol counts at once');

// a sample of each level's bank
for (const lv of [1, 2, 3, 4]) {
  const ls = bank(lv);
  ok(ls.length >= 1500, `level ${lv}: ${ls.length} puzzles`);
  ok(new Set(ls.map(duoKey)).size === ls.length, `level ${lv}: no repeats`);
  let bad = 0;
  for (const s of ls.slice(0, lv === 4 ? 40 : 80)) {
    const p = parseDuo(s);
    if (!isDuoPuzzle(s, SIZE[lv]) || countDuoSolutions(p) !== 1 || gradeDuo(p).level !== lv) bad++;
  }
  ok(bad === 0, `level ${lv}: ${bad} bad`);
}
{
  const k1 = new Set(bank(1).map(duoKey));
  ok(!bank(2).some((s) => k1.has(duoKey(s))), 'Easy and Medium share no puzzle');
}
console.log(fails ? `${fails} failures` : 'all checks passed');
process.exit(fails ? 1 : 0);
