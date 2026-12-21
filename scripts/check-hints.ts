// Checks the explaining hints (SPEC §12 Stage 9, §14.14; run with: npm run check-hints). Not part of
// the build because it plays many games. For a sample of bank puzzles of every level in all three
// games it plays the game to the end using only hints (Hint → Do it), the way the screen does, and
// checks that a hint is always there until the puzzle is solved, that every hint has a walk-through,
// that Do it always changes the board and never puts in anything wrong, and that a planted mistake
// is always found first ("Something here is wrong", the right cell) and can be cleared.
// Sudoku is played twice: without any notes, and with every note written in at the start.
// Stars is played with Auto-✕ on and off.

import { readFileSync } from 'node:fs';
import { parse, solveUnique } from '../src/engine';
import type { DuoActive, StarsActive, SudokuActive } from '../src/game/types';
import * as SL from '../src/game/logic';
import * as TL from '../src/stars/logic';
import * as DL from '../src/duo/logic';
import { basicCandidates } from '../src/learn/format';
import { notesAfter, sudokuHint } from '../src/hints/sudoku';
import { starsHint } from '../src/hints/stars';
import { duoHint } from '../src/hints/duo';
import { encodeSolution, parseStars, solutionCells } from '../src/stars/grid';
import { solveUnique as solveStars } from '../src/stars/solver';
import { parseDuo } from '../src/duo/grid';
import { solveDuoUnique } from '../src/duo/solver';

let fails = 0;
const ok = (c: boolean, m: string) => {
  if (!c) {
    fails++;
    if (fails < 30) console.log('FAIL', m);
  }
};
const lines = (f: string) => readFileSync(`src/puzzles/${f}`, 'utf8').trim().split(/\r?\n/);
const SAMPLE = Number(process.env.SAMPLE ?? 12);
const pick = (all: string[]) => Array.from({ length: SAMPLE }, (_, k) => all[Math.floor((k * all.length) / SAMPLE)]);
const base = { gameId: 'x', basePuzzleId: 'x', difficulty: 1 as const, hinted: [], mistakes: 0, hints: 0, elapsedMs: 0, startedAt: '', history: [], retryOf: null, updatedAt: '' };
const techs: Record<string, Record<string, number>> = { sudoku: {}, stars: {}, duo: {} };
const count = (g: string, t: string) => (techs[g][t] = (techs[g][t] ?? 0) + 1);

// ---------------------------------------------------------------- Sudoku
for (let lv = 1; lv <= 6; lv++) {
  for (const line of pick(lines(`sudoku/${lv}.txt`))) {
    const givens = line.slice(0, 81);
    const solution = solveUnique(parse(givens))!.join('');
    for (const withNotes of [false, true]) {
      let g: SudokuActive = {
        ...base,
        id: 'sudoku',
        game: 'sudoku',
        mode: 'paper',
        size: 9,
        givens,
        solution,
        values: givens,
        notes: withNotes ? basicCandidates(parse(givens)) : new Array(81).fill(0),
      };
      let planted = false;
      for (let guard = 0; guard < 400 && !SL.isSolved(g); guard++) {
        // once per game: a wrong number in an empty cell, which the next hint must find
        if (!planted && guard === 5) {
          planted = true;
          const i = [...g.values].findIndex((v) => v === '0');
          const wrong = (+solution[i] % 9) + 1;
          g = { ...g, values: g.values.slice(0, i) + wrong + g.values.slice(i + 1) };
          const h = sudokuHint(g, null);
          ok(h?.kind === 'wrong' && h.cell === i && h.what === 'number', `sudoku ${lv}: planted mistake found`);
          g = SL.erase(g, i)!;
        }
        const h = sudokuHint(g, null);
        if (!h || h.kind !== 'step') {
          ok(false, `sudoku ${lv} ${withNotes ? 'notes' : 'bare'}: no step (${h?.kind}) at ${g.values}`);
          break;
        }
        count('sudoku', h.tech);
        ok(h.steps.length > 0 && h.steps.every((s) => s.text.length > 0), 'sudoku: walk-through');
        const before = g;
        if (h.place) {
          ok(String(h.place.digit) === solution[h.place.cell], `sudoku ${lv}: right number`);
          g = SL.placeHinted(g, h.place.cell, h.place.digit, true);
        } else {
          const next = SL.setNotes(g, notesAfter(g, h.state, h.remove!));
          ok(!!next, `sudoku ${lv}: Do it changes the notes (${h.tech})`);
          if (!next) break;
          g = next;
          for (const [c] of h.remove!) ok((g.notes[c] & (1 << (+solution[c] - 1))) !== 0, `sudoku ${lv}: never removes the right number`);
        }
        ok(g !== before, 'sudoku: board changed');
      }
      ok(SL.isSolved(g), `sudoku ${lv} ${withNotes ? 'notes' : 'bare'}: solved by hints`);
    }
  }
}

// ---------------------------------------------------------------- Stars
for (let lv = 1; lv <= 4; lv++) {
  for (const regions of pick(lines(`stars/${lv}.txt`))) {
    const p = parseStars(regions);
    const solution = encodeSolution(p.n, solveStars(p)!);
    const sol = new Set(solutionCells(solution));
    for (const autoX of [true, false]) {
      let g: StarsActive = { ...base, id: 'stars', game: 'stars', mode: 'paper', size: p.n, givens: regions, solution, marks: '0'.repeat(p.n * p.n), auto: [] };
      let planted = false;
      for (let guard = 0; guard < 400 && !TL.isSolved(g); guard++) {
        if (!planted && guard === 3) {
          planted = true;
          const i = [...sol].find((c) => TL.markAt(g, c) === 0)!;
          g = TL.crossCells(g, [i], false)!;
          const h = starsHint(g, null);
          ok(h?.kind === 'wrong' && h.cell === i && h.what === 'cross', `stars ${lv}: planted ✕ found`);
          g = TL.erase(g, i)!;
        }
        const h = starsHint(g, null);
        if (!h || h.kind !== 'step') {
          ok(false, `stars ${lv}: no step (${h?.kind})`);
          break;
        }
        count('stars', h.tech);
        ok(h.steps.length > 0 && h.steps.every((s) => s.text.length > 0 && !s.text.includes('undefined')), 'stars: walk-through');
        if (h.star !== undefined) {
          ok(sol.has(h.star), `stars ${lv}: right star`);
          g = TL.placeHinted(g, h.star, autoX);
        } else {
          ok(h.elims.every((c) => !sol.has(c)), `stars ${lv}: never rules out a star`);
          const next = TL.crossCells(g, h.elims, false);
          ok(!!next, `stars ${lv}: Do it puts ✕ (${h.tech})`);
          if (!next) break;
          g = next;
        }
      }
      ok(TL.isSolved(g), `stars ${lv} autoX ${autoX}: solved by hints`);
    }
  }
}

// ---------------------------------------------------------------- Duo
for (let lv = 1; lv <= 4; lv++) {
  for (const puzzle of pick(lines(`duo/${lv}.txt`))) {
    const p = parseDuo(puzzle);
    const solution = solveDuoUnique(p)!.join('');
    let g: DuoActive = { ...base, id: 'duo', game: 'duo', mode: 'standard', size: p.n, givens: puzzle, solution, values: Array.from(p.givens).join(''), pending: null };
    let planted = false;
    for (let guard = 0; guard < 400 && !DL.isSolved(g); guard++) {
      if (!planted && guard === 2) {
        planted = true;
        const i = [...g.values].findIndex((v) => v === '0');
        g = DL.setValue(g, i, 3 - +solution[i])!;
        const h = duoHint(DL.settle(g), null);
        ok(h?.kind === 'wrong' && h.cell === i, `duo ${lv}: planted mistake found`);
        g = DL.erase(DL.settle(g), i)!;
      }
      const h = duoHint(g, null);
      if (!h || h.kind !== 'step') {
        ok(false, `duo ${lv}: no step (${h?.kind})`);
        break;
      }
      count('duo', h.tech);
      ok(h.steps.length > 0 && h.steps.every((s) => s.text.length > 0), 'duo: walk-through');
      ok(h.place.length > 0 && h.place.every(([i, v]) => String(v) === solution[i]), `duo ${lv}: right symbols`);
      g = DL.placeHinted(g, h.place);
    }
    ok(DL.isSolved(g), `duo ${lv}: solved by hints`);
  }
}

for (const [game, t] of Object.entries(techs)) console.log(game.padEnd(7), Object.entries(t).map(([k, v]) => `${k} ${v}`).join(' · '));
console.log(fails ? `${fails} check(s) failed` : 'All hint checks passed');
process.exit(fails ? 1 : 0);
