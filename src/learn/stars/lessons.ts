// The Stars technique lessons (SPEC §7, §14.13): one per technique the grader uses, in its order
// (SPEC §4.2). Text may use **bold**. The boards come from positions.ts; the step-by-step text from steps.ts.

import type { StarsTech } from '../../stars/techniques';

export interface StarsLesson {
  tech: StarsTech;
  title: string;
  level: 1 | 2 | 3 | 4;
  /** one line for the Learn tab list */
  blurb: string;
  /** what it is and why it works */
  intro: string[];
  lookFor: string;
  /** practice prompt */
  task: string;
  /** shown after a wrong tap */
  tip: string;
}

export const STARS_LEVEL_NAMES = ['', 'Easy', 'Medium', 'Hard', 'Expert'] as const;
export const STARS_LEVEL_SIZES = [0, 7, 8, 9, 10] as const;

export const STARS_LESSONS: StarsLesson[] = [
  {
    tech: 'lastFreeCell',
    title: 'Last free cell',
    level: 1,
    blurb: 'A row, column or region with one free cell left',
    intro: [
      'Every row, column and region needs exactly one star. Each star you place rules out a lot of cells: the rest of its row, its column and its region, and the cells around it.',
      'Sooner or later a row, column or region has **only one free cell** left. Its star must go there.',
      'This is the technique that solves an Easy puzzle, and the first thing to look for at every level.',
    ],
    lookFor: 'A row, column or region that still needs its star and has just one cell without a ✕.',
    task: 'One row, column or region has just **one free cell** left. Tap the cell that gets the star.',
    tip: 'Look for a row, column or region that still needs a star and has only one cell without a ✕.',
  },
  {
    tech: 'oneLine',
    title: 'One row or column',
    level: 2,
    blurb: 'A region whose free cells sit in one row claims it',
    intro: [
      'A region needs exactly one star. If all its free cells lie in **one row**, its star must be in that row. A row only gets one star too, so that row’s star is the region’s: the **rest of the row** can’t hold a star.',
      'It also works the other way round: when all of a row’s free cells lie inside one region, the rest of that region can’t hold a star. And the same with columns.',
    ],
    lookFor: 'A region whose free cells all sit in one row or column, or a row or column whose free cells all sit in one region.',
    task: 'Use **one row or column** to rule out cells. Tap each cell that can’t hold a star.',
    tip: 'Look for a region whose free cells all sit in one row or column, or a row or column whose free cells all sit in one region.',
  },
  {
    tech: 'touch',
    title: 'Touching all',
    level: 2,
    blurb: 'A cell that touches every free cell of a region',
    intro: [
      'Stars may never touch, not even corner to corner. So a star rules out the cells around it.',
      'Now look at a region (or a row, or a column) with only a few free cells left, close together. If one cell **touches every one of them**, a star there would rule them all out, and that region would have nowhere left for its star.',
      'So that cell can’t hold a star. It often sits right next to the region, or even inside a different region.',
    ],
    lookFor: 'A row, column or region whose few free cells sit close together, and a cell next to all of them.',
    task: 'Find the cell that **touches every free cell** of a row, column or region. Tap it to rule it out.',
    tip: 'Pick a row, column or region with two or three free cells close together. Which cell touches all of them?',
  },
  {
    tech: 'pairs',
    title: 'Two by two',
    level: 3,
    blurb: 'Two regions inside two rows claim both rows',
    intro: [
      'The same idea as **one row or column**, with two at once. When two regions have all their free cells inside **two rows**, their two stars are in those two rows.',
      'Two rows only hold two stars, so both are taken by these regions: the **rest of both rows** can’t hold a star.',
      'It works the other way round too (two rows whose free cells lie inside two regions), with columns, and even with two rows whose free cells lie in two columns.',
    ],
    lookFor: 'Two regions that together only have free cells in two rows or two columns (or the same the other way round).',
    task: 'Use **two by two** to rule out cells. Tap each cell that can’t hold a star.',
    tip: 'Look for two regions whose free cells all lie in the same two rows (or columns), or two rows whose free cells all lie in two regions.',
  },
  {
    tech: 'groups',
    title: 'Bigger groups',
    level: 4,
    blurb: 'The same with three or four regions',
    intro: [
      'Two by two, one size up. When **three regions** have all their free cells inside **three rows**, those three rows get all three of their stars from these regions. So the **rest of those rows** can’t hold a star.',
      'The same works with four, with columns, and the other way round (three rows whose free cells lie inside three regions). These are harder to spot: look for regions squeezed into a band of rows or columns.',
    ],
    lookFor: 'Three (or four) regions whose free cells all fit inside the same three (or four) rows or columns.',
    task: 'Find the **bigger group** and use it to rule out cells. Tap each cell that can’t hold a star.',
    tip: 'Look for three regions whose free cells all lie inside a band of three rows or three columns.',
  },
  {
    tech: 'whatIf',
    title: 'What if',
    level: 4,
    blurb: 'A star here would leave a region with no room',
    intro: [
      'Pick a free cell and **suppose** it had a star. That star would rule out its row, its column, its region and the cells around it.',
      'If that would leave some other row, column or region with **no free cell at all**, the star can’t go there: the cell gets ✕.',
      'It is the same check as touching all, but counting everything a star rules out, not just the cells around it.',
    ],
    lookFor: 'A row, column or region with only a few free cells, and a cell elsewhere whose row, column, region and neighbours cover all of them.',
    task: 'Find the cell where a star would leave a row, column or region **with no room**. Tap it to rule it out.',
    tip: 'Pick a row, column or region with two or three free cells. Is there a cell that shares a row, column or region with each of them, or touches them?',
  },
];
