// The Duo technique lessons (SPEC §7, §14.13): one per technique the grader uses, in its order
// (SPEC §5.2). Text may use **bold**, and [1] / [2] for the two symbols (● and ▲).
// The boards come from positions.ts; the step-by-step text from steps.ts.

import type { DuoTech } from '../../duo/techniques';

export interface DuoLesson {
  tech: DuoTech;
  title: string;
  level: 1 | 2 | 3 | 4;
  /** one line for the Learn tab list */
  blurb: string;
  intro: string[];
  lookFor: string;
  /** practice prompt */
  task: string;
  /** shown after a wrong answer */
  tip: string;
}

export const DUO_LEVEL_NAMES = ['', 'Easy', 'Medium', 'Hard', 'Expert'] as const;
export const DUO_LEVEL_SIZES = [0, 6, 6, 8, 10] as const;

export const DUO_LESSONS: DuoLesson[] = [
  {
    tech: 'pairs',
    title: 'Pairs',
    level: 1,
    blurb: '[1][1] side by side: [2] on both ends',
    intro: [
      'Never three of the same in a row. So when **two of the same** sit side by side, the cells on **both ends** of the pair must be the other symbol.',
      'This works across and down, and it is the first thing to look for on any board.',
    ],
    lookFor: 'Two of the same symbol next to each other, with an empty cell at one end or both.',
    task: 'Use a **pair** to fill in cells.',
    tip: 'Look for two of the same symbol side by side, across or down. What can the cells at their ends not be?',
  },
  {
    tech: 'gaps',
    title: 'Gaps',
    level: 1,
    blurb: '[1] _ [1]: [2] in the middle',
    intro: [
      'The same rule from the other side. When two of the same have **one empty cell between them**, that cell can’t be the same symbol too, or there would be three in a row.',
      'So the gap gets the other symbol.',
    ],
    lookFor: 'Two of the same symbol with exactly one empty cell between them.',
    task: 'Fill in the **gap**.',
    tip: 'Look for two of the same symbol with one empty cell between them, across or down.',
  },
  {
    tech: 'clues',
    title: 'Clues',
    level: 1,
    blurb: 'An = or × next to a filled cell',
    intro: [
      'An **=** between two cells means they hold the same symbol; an **×** means they are different.',
      'So as soon as one of the two cells is filled, the other one follows: the same symbol across an =, the other symbol across an ×.',
    ],
    lookFor: 'An = or × with a symbol on one side and an empty cell on the other.',
    task: 'Use a **clue** to fill in a cell.',
    tip: 'Look for an = or × that has a symbol on one side and an empty cell on the other.',
  },
  {
    tech: 'counting',
    title: 'Counting',
    level: 1,
    blurb: 'Half of one symbol: the rest get the other',
    intro: [
      'Every row and every column is **half and half**: on a 6×6 board, three of each.',
      'So when a row already has its **full half** of one symbol, every empty cell left in it gets the other symbol. The same for columns.',
    ],
    lookFor: 'A row or column that already has half its cells of one symbol.',
    task: 'Use **counting** to fill in cells.',
    tip: 'Count the symbols in each row and column. Does one already have half of one symbol?',
  },
  {
    tech: 'cluePairs',
    title: 'Clue pairs',
    level: 2,
    blurb: 'An = or × between two empty cells',
    intro: [
      'A clue between two **empty** cells already tells you something. An **=** pair is two of the same, so when a symbol sits right next to the pair in the same line, the pair must be the **other** symbol, or there would be three in a row.',
      'Clue pairs help with counting too: an **×** pair always holds one of each, and an = pair two of the same. Count them in before you count what is left.',
    ],
    lookFor: 'An = between two empty cells with a symbol right next to them in the same line, or a row or column whose clue pairs settle the count.',
    task: 'Use a **clue pair** to fill in cells.',
    tip: 'Look at the = and × between two empty cells. Is there a symbol right next to an = pair, or a row where counting the pairs settles it?',
  },
  {
    tech: 'lineCheck',
    title: 'Line check',
    level: 3,
    blurb: 'Try a symbol: can the row still be filled?',
    intro: [
      'When the easy steps run out, pick a row or column that is nearly full and an empty cell in it. **Try** one symbol there and see if the rest of that line could still be filled in by the rules: no three in a row, half and half, and its clues.',
      'If it can’t, the cell must be the **other** symbol. You only ever look at that one line, so you can do it in your head.',
    ],
    lookFor: 'A row or column with only a few empty cells left, where one symbol would squeeze the rest.',
    task: 'Use a **line check** to fill in a cell.',
    tip: 'Pick a row or column with only a few empty cells. Try a symbol in one of them: can the rest of that line still be filled in?',
  },
  {
    tech: 'whatIf',
    title: 'What if',
    level: 4,
    blurb: 'Try a symbol and follow it until a rule breaks',
    intro: [
      'The Expert step. **Suppose** an empty cell has one symbol, then follow the easy steps from there: pairs, gaps, clues, counting and clue pairs.',
      'If that soon runs into a broken rule (three in a row, too many of one symbol, or a clue that doesn’t hold), the guess was wrong and the cell gets the **other** symbol.',
      'The puzzles only ever need a few rounds of this, so the chain stays short enough to follow.',
    ],
    lookFor: 'A crowded spot where one symbol would set off a chain of easy steps.',
    task: 'Find the cell where one symbol leads to a **broken rule**, and fill in the other.',
    tip: 'Pick an empty cell in a crowded spot. Suppose it is one symbol and follow the easy steps: does a rule break?',
  },
];
