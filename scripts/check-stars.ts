// Checks the Stars engine and bank (run with: npm run check-stars). Not part of the build because
// grading a sample of the bank takes a few seconds. It checks that reshuffling keeps one solution and
// the level, that tapping, Auto-✕ (adding and taking back), dragging, undo, hints and Standard mode
// follow SPEC §4.4–4.6, and that a sample of each level's bank puzzles is unique, the right size and
// graded at its level.

import { readFileSync } from 'node:fs';
import { parseStars, encodeSolution, solutionCells } from '../src/stars/grid';
import { solveUnique, countSolutions } from '../src/stars/solver';
import { shuffleStars } from '../src/stars/shuffle';
import { gradeStars } from '../src/stars/techniques';
import * as L from '../src/stars/logic';
import { starsHint } from '../src/hints/stars';
import type { StarsActive } from '../src/game/types';
let fails = 0;
const ok = (c: boolean, m: string) => { if (!c) { fails++; console.log('FAIL', m); } };
const lines = readFileSync('src/puzzles/stars/2.txt', 'utf8').trim().split('\n');
// shuffle keeps uniqueness and grade
for (const l of lines.slice(0, 40)) {
  const g0 = gradeStars(parseStars(l)).level;
  const s = shuffleStars(l);
  const p = parseStars(s);
  ok(countSolutions(p) === 1, 'unique after shuffle');
  ok(gradeStars(p).level === g0 && g0 === 2, 'grade kept ' + g0);
}
function mk(mode: 'paper' | 'standard'): StarsActive {
  const givens = shuffleStars(lines[0]);
  const p = parseStars(givens);
  const sol = solveUnique(p)!;
  const n = p.n;
  return { id: 'stars', game: 'stars', gameId: 'x', difficulty: 2, mode, basePuzzleId: 'stars-2-1', size: n, givens, solution: encodeSolution(n, sol),
    marks: '0'.repeat(n * n), auto: [], hinted: [], mistakes: 0, hints: 0, elapsedMs: 0, startedAt: '', history: [], retryOf: null, updatedAt: '' };
}
let g = mk('paper');
const sol = solutionCells(g.solution);
const s0 = sol[0];
let r = L.tap(g, s0, true)!; g = r.game; ok(L.markAt(g, s0) === 1, 'tap -> X');
r = L.tap(g, s0, true)!; g = r.game; ok(L.markAt(g, s0) === 2, 'tap -> star');
const kills = L.puzzleOf(g).kills[s0];
ok(kills.every((j) => L.markAt(g, j) === 1) && g.auto.length === kills.length, 'auto-X placed');
// manual X somewhere not killed
const free = [...Array(g.size * g.size).keys()].find((i) => i !== s0 && !kills.includes(i))!;
g = L.tap(g, free, true)!.game;
r = L.tap(g, s0, true)!; g = r.game; ok(L.markAt(g, s0) === 0, 'tap -> empty');
ok(kills.every((j) => L.markAt(g, j) === 0) && g.auto.length === 0 && L.markAt(g, free) === 1, 'auto-X retracted, manual kept');
// undo restores star + auto
g = L.undo(g)!.game; ok(L.markAt(g, s0) === 2 && g.auto.length === kills.length, 'undo restores star and auto');
// two stars sharing a killed cell: removing one keeps shared ones
const s1 = sol.find((i) => i !== s0)!;
g = L.toggleStar(g, s1, true)!.game;
const shared = L.puzzleOf(g).kills[s1].filter((j) => kills.includes(j));
g = L.erase(g, s0)!;
ok(shared.every((j) => L.markAt(g, j) === 1), 'shared auto kept');
ok(kills.filter((j) => !shared.includes(j) && j !== s1 && j !== free).every((j) => L.markAt(g, j) === 0), 'others gone');
// drag merge
const h0 = g.history.length;
const empties = [...Array(g.size * g.size).keys()].filter((i) => L.markAt(g, i) === 0).slice(0, 4);
g = L.crossCells(g, empties.slice(0, 2), false)!;
g = L.crossCells(g, empties.slice(2), true)!;
ok(g.history.length === h0 + 1 && empties.every((i) => L.markAt(g, i) === 1), 'drag one step');
g = L.undo(g)!.game; ok(empties.every((i) => L.markAt(g, i) === 0), 'drag undone');
// solve via hints
let guard = 0;
while (!L.isSolved(g) && guard++ < 200) { const h = starsHint(g, null); if (!h || h.kind !== 'step') break; g = h.star !== undefined ? L.placeHinted(g, h.star, true) : L.crossCells(g, h.elims, false)!; }
ok(L.isSolved(g), 'solved by hints');
// standard: wrong star counts mistake, no auto
let st = mk('standard');
const wrong = [...Array(st.size * st.size).keys()].find((i) => !solutionCells(st.solution).includes(i))!;
const rr = L.toggleStar(st, wrong, true)!; st = rr.game;
ok(rr.mistake && st.mistakes === 1 && st.auto.length === 0, 'standard wrong star');
st = L.undo(st)!.game; ok(st.mistakes === 1 && L.markAt(st, wrong) === 0, 'undo keeps mistakes');
const right = solutionCells(st.solution)[2];
st = L.toggleStar(st, right, true)!.game; ok(L.isLocked(st, right) && L.tap(st, right, true) === null, 'correct star locks');
// grader solves every bank puzzle at its level
for (const lv of [1, 2, 3, 4]) {
  const ls = readFileSync(`src/puzzles/stars/${lv}.txt`, 'utf8').trim().split('\n');
  let bad = 0;
  for (const l of ls.slice(0, 60)) { const p = parseStars(l); if (countSolutions(p) !== 1 || gradeStars(p).level !== lv || p.n !== 6 + lv) bad++; }
  ok(bad === 0, `level ${lv}: ${bad} bad`);
}
console.log(fails ? `${fails} failures` : 'all checks passed');
