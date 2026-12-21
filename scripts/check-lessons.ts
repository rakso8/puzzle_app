// Checks every Learn example and practice position (src/learn/positions.ts) with the solver:
//  - the numbers are valid and have exactly one solution, and the notes never drop the right digit;
//  - the technique applies and no easier technique does (it is what the solver would use here);
//  - the technique can be used in exactly one way, and that gives exactly the stored answer;
//  - the answer is correct (a placed number matches the solution; removed notes are all wrong).
// Also checks that every technique the grader uses has a lesson. Run by `npm run build`.
// Stage 8: the same for every Stars and Duo position (src/learn/stars, src/learn/duo) against that
// game's solver, and that each walk-through can be built from what the solver found.

import { POP, TECH_ORDER, allSteps, bit, findStep, parse, solveUnique } from '../src/engine';
import { basicCandidates, decodeNotes, parseAnswer, positionState, stepKey } from '../src/learn/format';
import { LESSONS } from '../src/learn/lessons';
import { POSITIONS } from '../src/learn/positions';
import { parseStars } from '../src/stars/grid';
import { solveUnique as solveStars } from '../src/stars/solver';
import { STARS_TECH_ORDER, allStarsSteps, findStarsStep } from '../src/stars/techniques';
import { parseStarsAnswer, starsPositionState, starsStepKey } from '../src/learn/stars/format';
import { STARS_LESSONS } from '../src/learn/stars/lessons';
import { STARS_POSITIONS } from '../src/learn/stars/positions';
import { buildStarsSteps, lessonTints, namedRegions } from '../src/learn/stars/steps';
import { other, parseDuo } from '../src/duo/grid';
import { solveDuoUnique } from '../src/duo/solver';
import { DUO_TECH_ORDER, WHAT_IF_MAX_ROUNDS, allDuoSteps, findDuoStep, roundsToContradiction } from '../src/duo/techniques';
import { duoPositionState, duoStepKey, parseDuoAnswer } from '../src/learn/duo/format';
import { DUO_LESSONS } from '../src/learn/duo/lessons';
import { DUO_POSITIONS } from '../src/learn/duo/positions';
import { buildDuoSteps, traceGuess } from '../src/learn/duo/steps';

const problems: string[] = [];
let checked = 0;

for (const tech of TECH_ORDER) {
  if (!LESSONS.some((l) => l.tech === tech)) problems.push(`${tech}: no lesson`);
  const set = POSITIONS[tech];
  if (!set || set.length !== 3) {
    problems.push(`${tech}: needs an example and 2 practice positions`);
    continue;
  }
  set.forEach((pos, k) => {
    const name = `${tech} ${k === 0 ? 'example' : `practice ${k}`} (${pos.src})`;
    const bad = (msg: string) => problems.push(`${name}: ${msg}`);
    checked++;
    if (!/^[0-9]{81}$/.test(pos.values)) return bad('values must be 81 digits');
    const values = parse(pos.values);
    const sol = solveUnique(values);
    if (!sol) return bad('the numbers do not have exactly one solution');

    // notes: only digits the numbers allow, and always the right one
    const basic = basicCandidates(values);
    const notes = pos.notes ? decodeNotes(pos.notes) : basic;
    for (let i = 0; i < 81; i++) {
      if (values[i]) {
        if (notes[i]) bad(`filled cell ${i} has notes`);
        continue;
      }
      if (notes[i] & ~basic[i]) bad(`cell ${i} has a note that clashes with a number`);
      if (!(notes[i] & bit(sol[i]))) bad(`cell ${i} is missing its right digit in the notes`);
    }
    const single = tech === 'lastFreeCell' || tech === 'hiddenSingle' || tech === 'nakedSingle';
    if (single !== !pos.notes) bad(single ? 'Easy/Medium positions show no notes' : 'needs notes');

    const s = positionState(pos);
    const first = findStep(s);
    if (!first || first.tech !== tech) bad(`the solver would use ${first?.tech ?? 'nothing'} here, not ${tech}`);

    const keys = [...new Set(allSteps(s, tech).map(stepKey))];
    // singles: one cell can be a hidden single in its row and its box at once; count cells
    const ways = single ? [...new Set(keys.map((x) => x.split('=')[0]))].length : keys.length;
    if (ways !== 1) bad(`${tech} can be used in ${ways} ways here (${keys.join(' | ')}), expected exactly 1`);
    if (!keys.includes(pos.answer)) bad(`stored answer "${pos.answer}" is not what ${tech} gives (${keys.join(' | ')})`);

    const ans = parseAnswer(pos.answer);
    if (single) {
      if (!ans.place || ans.remove.size) bad('answer must be one placed number');
      else if (sol[ans.place.cell] !== ans.place.digit) bad('placed number is wrong');
    } else {
      if (ans.place || !ans.remove.size) bad('answer must be notes to remove');
      for (const [cell, mask] of ans.remove) {
        if ((s.cand[cell] & mask) !== mask) bad(`answer removes a note that isn't there (cell ${cell})`);
        if (mask & bit(sol[cell])) bad(`answer removes the right digit of cell ${cell}`);
      }
      const n = [...ans.remove.values()].reduce((a, m) => a + POP[m], 0);
      if (n > 12) bad(`${n} notes to remove is too many for practice`);
    }
  });
}

// ------------------------------------------------------------------ Stars (Stage 8)
let starsChecked = 0;
for (const tech of STARS_TECH_ORDER) {
  if (!STARS_LESSONS.some((l) => l.tech === tech)) problems.push(`stars ${tech}: no lesson`);
  const set = STARS_POSITIONS[tech];
  if (!set || set.length !== 3) {
    problems.push(`stars ${tech}: needs an example and 2 practice positions`);
    continue;
  }
  set.forEach((pos, k) => {
    const name = `stars ${tech} ${k === 0 ? 'example' : `practice ${k}`} (${pos.src})`;
    const bad = (msg: string) => problems.push(`${name}: ${msg}`);
    starsChecked++;
    const p = parseStars(pos.regions);
    const n = p.n;
    if (pos.marks.length !== n * n || !/^[012]+$/.test(pos.marks)) return bad('marks must be n² characters 0/1/2');
    const sol = solveStars(p);
    if (!sol) return bad('the regions do not have exactly one solution');
    const solSet = new Set(sol);
    for (let i = 0; i < n * n; i++) {
      if (pos.marks[i] === '2' && !solSet.has(i)) bad(`star in cell ${i} is not in the solution`);
      if (pos.marks[i] === '1' && solSet.has(i)) bad(`cell ${i} is ruled out but holds a star in the solution`);
      if (pos.marks[i] === '2') for (const j of p.kills[i]) if (pos.marks[j] !== '1') bad(`cell ${j} should be ruled out by the star in ${i}`);
    }
    const s = starsPositionState(pos);
    const first = findStarsStep(s);
    if (!first || first.tech !== tech) bad(`the solver would use ${first?.tech ?? 'nothing'} here, not ${tech}`);
    const keys = [...new Set(allStarsSteps(s, tech).map((x) => starsStepKey(x, n)))];
    if (keys.length !== 1) bad(`${tech} can be used in ${keys.length} ways here (${keys.join(' | ')}), expected exactly 1`);
    if (!keys.includes(pos.answer)) bad(`stored answer "${pos.answer}" is not what ${tech} gives (${keys.join(' | ')})`);
    const ans = parseStarsAnswer(pos.answer, n);
    if (tech === 'lastFreeCell') {
      if (ans.star === undefined || ans.out.length) bad('answer must be one star');
      else if (!solSet.has(ans.star)) bad('the star is not in the solution');
    } else {
      if (ans.star !== undefined || !ans.out.length) bad('answer must be cells to rule out');
      for (const i of ans.out) {
        if (!s.isFree(i)) bad(`answer rules out cell ${i}, which isn't free`);
        if (solSet.has(i)) bad(`answer rules out cell ${i}, which holds a star in the solution`);
      }
      if (ans.out.length > 6) bad(`${ans.out.length} cells to rule out is too many for practice`);
    }
    const step = allStarsSteps(s, tech)[0];
    if (step) {
      const steps = buildStarsSteps(s, step, lessonTints(p, namedRegions(p, step)));
      if (steps.length < 2 || steps.some((x) => !x.text)) bad('the walk-through could not be built');
    }
  });
}

// ------------------------------------------------------------------ Duo (Stage 8)
let duoChecked = 0;
for (const tech of DUO_TECH_ORDER) {
  if (!DUO_LESSONS.some((l) => l.tech === tech)) problems.push(`duo ${tech}: no lesson`);
  const set = DUO_POSITIONS[tech];
  if (!set || set.length !== 3) {
    problems.push(`duo ${tech}: needs an example and 2 practice positions`);
    continue;
  }
  set.forEach((pos, k) => {
    const name = `duo ${tech} ${k === 0 ? 'example' : `practice ${k}`} (${pos.src})`;
    const bad = (msg: string) => problems.push(`${name}: ${msg}`);
    duoChecked++;
    const p = parseDuo(pos.puzzle);
    const n = p.n;
    if (pos.values.length !== n * n || !/^[012]+$/.test(pos.values)) return bad('values must be n² characters 0/1/2');
    const sol = solveDuoUnique(p);
    if (!sol) return bad('the puzzle does not have exactly one solution');
    for (let i = 0; i < n * n; i++) {
      const v = +pos.values[i];
      if (p.givens[i] && v !== p.givens[i]) bad(`printed symbol in cell ${i} is missing`);
      if (v && v !== sol[i]) bad(`symbol in cell ${i} is not the solution's`);
    }
    const s = duoPositionState(pos);
    if (s.broken()) return bad('the position breaks a rule');
    const first = findDuoStep(s);
    if (!first || first.tech !== tech) bad(`the solver would use ${first?.tech ?? 'nothing'} here, not ${tech}`);
    const keys = [...new Set(allDuoSteps(s, tech).map((x) => duoStepKey(x, n)))];
    if (keys.length !== 1) bad(`${tech} can be used in ${keys.length} ways here (${keys.join(' | ')}), expected exactly 1`);
    if (!keys.includes(pos.answer)) bad(`stored answer "${pos.answer}" is not what ${tech} gives (${keys.join(' | ')})`);
    const ans = parseDuoAnswer(pos.answer, n);
    for (const [i, v] of ans) {
      if (s.v[i]) bad(`answer fills cell ${i}, which isn't empty`);
      if (sol[i] !== v) bad(`answer puts the wrong symbol in cell ${i}`);
    }
    if (ans.size > 4) bad(`${ans.size} cells to fill is too many for practice`);
    const step = allDuoSteps(s, tech)[0];
    if (step) {
      if (tech === 'lineCheck' || tech === 'whatIf') {
        const [c, v] = step.place[0];
        const tr = traceGuess(s, c, other(v), tech === 'whatIf' ? WHAT_IF_MAX_ROUNDS : n, tech === 'lineCheck' ? step.line : undefined);
        if (!tr) bad('the guess in the walk-through does not lead to a broken rule');
        else if (tech === 'whatIf') {
          const t = s.clone();
          t.v[c] = other(v);
          if (tr.count !== roundsToContradiction(t, WHAT_IF_MAX_ROUNDS)) bad('the walk-through does not follow the solver’s rounds');
        }
      }
      const steps = buildDuoSteps(s, step);
      if (steps.length < 2 || steps.some((x) => !x.text)) bad('the walk-through could not be built');
    }
  });
}

if (problems.length) {
  console.error(`Lesson check FAILED (${problems.length}):\n  ` + problems.join('\n  '));
  process.exit(1);
}
console.log(
  `Lesson check passed: Sudoku ${checked} positions (${TECH_ORDER.length} techniques), Stars ${starsChecked} (${STARS_TECH_ORDER.length}), Duo ${duoChecked} (${DUO_TECH_ORDER.length}).`,
);
