// Dev tool for Stage 4 (Learn): searches the puzzle bank for positions that show one technique
// cleanly, so good ones can be hand-picked for src/learn/positions.ts.
// A position is the solver's state (numbers + notes) at the moment it needed that technique.
// Run: npx tsx scripts/find-lesson-positions.ts [tech ...]   (prints the best few per technique)
//      npx tsx scripts/find-lesson-positions.ts --emit       (writes the PICKS below to src/learn/positions.ts)

import { readFileSync, writeFileSync } from 'node:fs';
import { POP, SolveState, TECH_ORDER, allSteps, findStep, type Step, type Tech } from '../src/engine';
import { encodeNotes, stepKey } from '../src/learn/format';

// The hand-picked positions: [example, practice 1, practice 2] as bank puzzle ids ("level-line").
const PICKS: Record<Tech, [string, string, string]> = {
  lastFreeCell: ['2-1', '2-167', '2-226'],
  hiddenSingle: ['2-48', '2-86', '2-40'],
  nakedSingle: ['2-117', '2-249', '2-431'],
  nakedPair: ['4-218', '4-606', '4-815'],
  nakedTriple: ['4-1206', '6-1207', '6-1401'],
  pointing: ['4-799', '4-1048', '5-189'],
  claiming: ['5-773', '5-1342', '5-924'],
  hiddenPair: ['6-1133', '5-324', '5-1098'],
  hiddenTriple: ['6-1081', '6-1434', '4-207'],
  xWing: ['5-977', '6-870', '5-98'],
  swordfish: ['6-156', '6-493', '6-359'],
  nakedQuad: ['5-324', '5-1068', '5-1253'],
  hiddenQuad: ['5-334', '5-680', '5-1198'],
  xyWing: ['6-493', '6-722', '6-759'],
  simpleColoring: ['6-183', '6-934', '6-116'],
  xyChain: ['6-767', '6-809', '6-645'],
};

const emit = process.argv.includes('--emit');
const want = new Set<Tech>((process.argv.slice(2) as Tech[]).filter((t) => TECH_ORDER.includes(t)));
const targets = want.size ? want : new Set(TECH_ORDER);
const onlySrc = emit ? new Set(Object.values(PICKS).flat()) : null;
const SINGLES: Tech[] = ['lastFreeCell', 'hiddenSingle', 'nakedSingle'];

interface Found {
  tech: Tech;
  src: string;
  values: string;
  notes: string;
  answer: string;
  score: number;
  info: string;
}
const found = new Map<Tech, Found[]>();
const add = (f: Found) => {
  const l = found.get(f.tech) ?? [];
  l.push(f);
  found.set(f.tech, l);
};

const elimCount = (st: Step) => (st.elims ?? []).reduce((a, e) => a + POP[e.mask], 0);
const houseKind = (h: number) => (h < 9 ? 'row' : h < 18 ? 'col' : 'box');

/** Distinct steps of one technique (by what they change). */
function distinct(steps: Step[]): Step[] {
  const m = new Map<string, Step>();
  for (const st of steps) if (!m.has(stepKey(st))) m.set(stepKey(st), st);
  return [...m.values()];
}

function scoreStep(tech: Tech, st: Step, empties: number): number | null {
  const p = st.pattern!;
  const e = elimCount(st);
  let sc = Math.abs(empties - 40) * 0.3 + e * 2;
  switch (tech) {
    case 'nakedPair':
    case 'nakedTriple':
    case 'nakedQuad':
      if (e > 4) return null;
      break;
    case 'hiddenPair':
    case 'hiddenTriple':
      if (e > 6) return null;
      break;
    case 'hiddenQuad': // rare: allow more notes to remove
      if (e > 12) return null;
      break;
    case 'pointing':
    case 'claiming':
      if (e > 3) return null;
      break;
    case 'xWing':
      if (p.cells.length !== 4 || e > 3) return null;
      break;
    case 'swordfish':
      if (e > 3) return null;
      sc += (9 - p.cells.length) * 1.5; // a full 3x3 swordfish is easiest to see
      break;
    case 'xyWing':
      if (e > 2) return null;
      break;
    case 'simpleColoring':
      if (p.cells.length > 7 || e > 4) return null;
      sc += p.cells.length;
      break;
    case 'xyChain':
      if (p.cells.length > 5 || e > 2) return null;
      sc += p.cells.length * 2;
      break;
  }
  return sc;
}

for (let level = 1; level <= 6; level++) {
  const lines = readFileSync(`src/puzzles/sudoku/${level}.txt`, 'utf8').split(/\r?\n/).filter((l) => l.length === 81);
  lines.forEach((line, li) => {
    if (onlySrc && !onlySrc.has(`${level}-${li + 1}`)) return;
    const s = new SolveState(Array.from(line, Number));
    const seenTech = new Set<Tech>();
    for (;;) {
      const st = findStep(s);
      if (!st) break;
      const empties = [...s.values].filter((v) => !v).length;
      const values = [...s.values].join('');
      const src = `${level}-${li + 1}`;

      // Singles are shown without notes: judge them on the numbers alone.
      if (level >= 2 && SINGLES.some((t) => targets.has(t)) && empties >= 28 && empties <= 52) {
        const basic = new SolveState(s.values);
        const first = findStep(basic);
        if (first && SINGLES.includes(first.tech) && targets.has(first.tech)) {
          const t = first.tech;
          const steps = distinct(allSteps(basic, t)).filter((x, i, a) => a.findIndex((y) => y.place!.cell === x.place!.cell) === i);
          const lfc = distinct(allSteps(basic, 'lastFreeCell')).length;
          const hs = distinct(allSteps(basic, 'hiddenSingle')).length;
          if (steps.length === 1 && (t !== 'lastFreeCell' || lfc === 1)) {
            const pl = steps[0].place!;
            add({
              tech: t,
              src,
              values,
              notes: '',
              answer: `r${Math.floor(pl.cell / 9) + 1}c${(pl.cell % 9) + 1}=${pl.digit}`,
              score: Math.abs(empties - 40) * 0.5 + (t === 'lastFreeCell' ? hs : 0) * 0.2,
              info: `empties ${empties} ${t === 'hiddenSingle' ? houseKind(steps[0].pattern!.houses[0]) : ''} hs=${hs}`,
            });
          }
        }
      }

      if (targets.has(st.tech) && !SINGLES.includes(st.tech) && !seenTech.has(st.tech)) {
        seenTech.add(st.tech);
        const steps = distinct(allSteps(s, st.tech));
        if (steps.length === 1) {
          const sc = scoreStep(st.tech, steps[0], empties);
          if (sc !== null) {
            const p = steps[0].pattern!;
            add({
              tech: st.tech,
              src,
              values,
              notes: encodeNotes(s.cand, s.values),
              answer: stepKey(steps[0]),
              score: sc,
              info: `empties ${empties} cells ${p.cells.length} digits ${p.digits.join('')} houses ${p.houses.map(houseKind).join('/')}${p.rule ? ' ' + p.rule : ''}`,
            });
          }
        }
      }
      s.apply(st);
    }
  });
}

if (emit) {
  const out: string[] = [
    '// GENERATED by scripts/find-lesson-positions.ts --emit from its hand-picked PICKS. Do not edit by hand.',
    '// Each position is the solver state (numbers + notes) at the moment it needed that technique.',
    '// scripts/check-lessons.ts re-checks every one of them on each build.',
    '',
    "import type { Tech } from '../engine';",
    '',
    'export interface Position {',
    '  /** bank puzzle it came from ("level-line") */',
    '  src: string;',
    '  /** 81 digits, 0 = empty */',
    '  values: string;',
    '  /** notes per cell (see format.ts); absent = no notes shown (Easy/Medium) */',
    '  notes?: string;',
    '  /** what the technique gives: "r4c3=7" (place) or "r2c8-1 r2c9-7" (notes that come out) */',
    '  answer: string;',
    '}',
    '',
    'export const POSITIONS: Record<Tech, [example: Position, practice1: Position, practice2: Position]> = {',
  ];
  for (const t of TECH_ORDER) {
    out.push(`  ${t}: [`);
    for (const src of PICKS[t]) {
      const f = (found.get(t) ?? []).filter((x) => x.src === src).sort((a, b) => a.score - b.score)[0];
      if (!f) throw new Error(`${t}: ${src} is not a usable position`);
      out.push(`    {`, `      src: '${src}',`, `      values: '${f.values}',`);
      if (f.notes) out.push(`      notes: '${f.notes}',`);
      out.push(`      answer: '${f.answer}',`, `    },`);
    }
    out.push(`  ],`);
  }
  out.push('};', '');
  writeFileSync('src/learn/positions.ts', out.join('\n'));
  console.log('wrote src/learn/positions.ts');
  process.exit(0);
}

for (const t of TECH_ORDER) {
  if (!targets.has(t)) continue;
  const l = (found.get(t) ?? []).sort((a, b) => a.score - b.score);
  console.log(`\n## ${t}: ${l.length} candidates`);
  const shown = [...l.slice(0, 6), ...(t === 'simpleColoring' ? l.filter((f) => f.info.includes('wrap')).slice(0, 4) : [])];
  for (const f of shown) {
    console.log(`${f.src}  score ${f.score.toFixed(1)}  ${f.info}  answer ${f.answer}`);
    console.log(`  values: '${f.values}',`);
    if (f.notes) console.log(`  notes: '${f.notes}',`);
  }
}
