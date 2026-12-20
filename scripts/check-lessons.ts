// Checks every Learn example and practice position (src/learn/positions.ts) with the solver:
//  - the numbers are valid and have exactly one solution, and the notes never drop the right digit;
//  - the technique applies and no easier technique does (it is what the solver would use here);
//  - the technique can be used in exactly one way, and that gives exactly the stored answer;
//  - the answer is correct (a placed number matches the solution; removed notes are all wrong).
// Also checks that every technique the grader uses has a lesson. Run by `npm run build`.

import { POP, TECH_ORDER, allSteps, bit, findStep, parse, solveUnique } from '../src/engine';
import { basicCandidates, decodeNotes, parseAnswer, positionState, stepKey } from '../src/learn/format';
import { LESSONS } from '../src/learn/lessons';
import { POSITIONS } from '../src/learn/positions';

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

if (problems.length) {
  console.error(`Lesson check FAILED (${problems.length}):\n  ` + problems.join('\n  '));
  process.exit(1);
}
console.log(`Lesson check passed: ${checked} positions, ${TECH_ORDER.length} techniques.`);
