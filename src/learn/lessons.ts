// The technique lessons of the Learn tab (SPEC §5): one per technique the grader uses, in its order.
// Text may use **bold**. The boards come from positions.ts; the step-by-step text from steps.ts.

import type { Tech } from '../engine';

export interface Lesson {
  tech: Tech;
  title: string;
  level: 1 | 2 | 3 | 4 | 5 | 6;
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

export const LEVEL_NAMES = ['', 'Easy', 'Medium', 'Hard', 'Expert', 'Master', 'Extreme'] as const;

export const LESSONS: Lesson[] = [
  {
    tech: 'lastFreeCell',
    title: 'Last free cell',
    level: 1,
    blurb: 'The only empty cell left in a row, column or box',
    intro: [
      'Every row, column and box needs the numbers 1 to 9 once each. When **eight** of its cells are filled, the last empty cell must be the **one number that is missing**.',
      'It sounds too simple to need a name, but it is the first thing to check: rows, columns and boxes that are nearly full.',
    ],
    lookFor: 'A row, column or box with just one empty cell. Find which number from 1 to 9 it is missing.',
    task: 'One row, column or box has a single empty cell. Find it and fill it in.',
    tip: 'Look for a row, column or box with only one empty cell, then work out which number it is missing.',
  },
  {
    tech: 'hiddenSingle',
    title: 'Hidden single',
    level: 1,
    blurb: 'A number that fits in just one cell of a row, column or box',
    intro: [
      'Pick a box and a number it still needs, say 7. Every 7 already on the board rules out its **whole row, column and box**.',
      'If that leaves only **one cell** in the box where 7 can go, the 7 goes there. It is called hidden because the cell itself may still look like it could hold other numbers: it is the 7 that has nowhere else to go.',
      'The same works for a row or a column. This is the technique that solves most of an Easy puzzle.',
    ],
    lookFor: 'For each number, sweep across the board and see which cells of a box (or row, or column) it is ruled out of. One cell left means you have found it.',
    task: 'Find the hidden single: the one number that has only one place to go in a row, column or box.',
    tip: 'Pick a number and a box (or row, or column). Rule out every cell that already sees that number. Is there a box with only one cell left?',
  },
  {
    tech: 'nakedSingle',
    title: 'Naked single',
    level: 2,
    blurb: 'A cell where only one number fits',
    intro: [
      'This time, start from a **cell** instead of a number. Look at everything in its row, its column and its box.',
      'If between them they already contain **eight different numbers**, the cell can only be the ninth one.',
      'With notes this is easy to see: the cell has just one note left. Without notes, count what its row, column and box already have.',
    ],
    lookFor: 'A cell whose row, column and box together already hold eight different numbers, usually a cell where a busy row crosses a busy column.',
    task: 'Find the cell where only one number can go, and fill it in.',
    tip: 'Pick an empty cell where a full-looking row and column cross. List the numbers its row, column and box already have. Is only one missing?',
  },
  {
    tech: 'nakedPair',
    title: 'Naked pair',
    level: 3,
    blurb: 'Two cells that share the same two numbers',
    intro: [
      'When two cells in the same row, column or box can only be **the same two numbers**, they form a **naked pair**.',
      'One of the two cells gets the first number and the other gets the second. We don’t know which way round yet, but together they use up both numbers. So **no other cell** in that row, column or box can have them: remove them from the other notes there.',
    ],
    lookFor: 'Two cells with exactly the same two notes that share a row, column or box.',
    task: 'Find a naked pair and use it to remove notes.',
    tip: 'Look for two cells with exactly the same two notes in one row, column or box.',
  },
  {
    tech: 'nakedTriple',
    title: 'Naked triple',
    level: 3,
    blurb: 'Three cells that share three numbers',
    intro: [
      'The same idea as a naked pair, with three cells. When three cells in one row, column or box can only hold **three numbers between them**, those three numbers must go in those three cells.',
      'Not every cell needs all three notes: 1 2, 2 3 and 1 3 is a naked triple too. What matters is that together they use only three different numbers. Then no other cell in that row, column or box can have them.',
    ],
    lookFor: 'Three cells in one row, column or box whose notes, put together, are only three different numbers.',
    task: 'Find a naked triple and use it to remove notes.',
    tip: 'Look for three cells in one row, column or box whose notes together use only three numbers.',
  },
  {
    tech: 'pointing',
    title: 'Pointing pair / triple',
    level: 4,
    blurb: 'In a box, a number lines up in one row or column',
    intro: [
      'Look at one number inside one box. Sometimes all the cells where it can go in that box lie in **one row** (or one column).',
      'The box must have that number somewhere, so the row gets it from inside this box. That means the number can’t go anywhere else in that row, **outside the box**. The pair (or triple) of cells “points” along the row and clears it.',
    ],
    lookFor: 'A box where a number’s notes all sit in one row or one column.',
    task: 'Find a pointing pair or triple and use it to remove notes.',
    tip: 'Pick a box and a number. Do all its notes in that box sit in one row or one column? Then the rest of that row or column can lose that number.',
  },
  {
    tech: 'claiming',
    title: 'Box–line (claiming)',
    level: 4,
    blurb: 'In a row or column, a number stays inside one box',
    intro: [
      'The mirror image of pointing. Look at one number in one **row** (or column). Sometimes all the cells where it can go in that row lie inside **one box**.',
      'The row must have that number, so the box gets it from this row. That means the number can’t go anywhere else **in that box**. The row “claims” the number for itself.',
    ],
    lookFor: 'A row or column where a number’s notes all sit inside one box.',
    task: 'Find a box–line (claiming) pattern and use it to remove notes.',
    tip: 'Pick a row or column and a number. Do all its notes there sit inside one box? Then the rest of that box can lose that number.',
  },
  {
    tech: 'hiddenPair',
    title: 'Hidden pair',
    level: 4,
    blurb: 'Two numbers that fit only in the same two cells',
    intro: [
      'Sometimes two numbers can each go in only **the same two cells** of a row, column or box. Those two cells must hold those two numbers, one each.',
      'So neither cell has room for anything else: all their **other notes** come out. Before that, the pair is hidden among the other notes, which is where the name comes from.',
    ],
    lookFor: 'Two numbers that appear in only two cells of a row, column or box, and in the same two cells.',
    task: 'Find a hidden pair and remove the other notes from its two cells.',
    tip: 'In one row, column or box, look for two numbers that each appear in only two cells, the same two cells.',
  },
  {
    tech: 'hiddenTriple',
    title: 'Hidden triple',
    level: 4,
    blurb: 'Three numbers locked into three cells',
    intro: [
      'The hidden pair with three numbers. When three numbers in a row, column or box can only go in **the same three cells**, those cells must hold exactly those three numbers.',
      'So every **other note** in those three cells comes out. As with naked triples, each cell needn’t have all three numbers.',
    ],
    lookFor: 'Three numbers that, in one row, column or box, only appear in the same three cells.',
    task: 'Find a hidden triple and remove the other notes from its three cells.',
    tip: 'In one row, column or box, look for three numbers that only appear in the same three cells.',
  },
  {
    tech: 'xWing',
    title: 'X-Wing',
    level: 5,
    blurb: 'One number makes a rectangle across two rows',
    intro: [
      'Pick one number. Find **two rows** where it fits in only **two cells** each, and those cells are in the **same two columns**. The four cells form a rectangle.',
      'Each row needs the number once, so it goes in two opposite corners: top-left and bottom-right, or top-right and bottom-left. Either way, each of the two columns gets its number from these rows. So the number can come out of **the rest of those two columns**.',
      'It also works the other way round: two columns, with the number lined up in the same two rows.',
    ],
    lookFor: 'One number with exactly two places in each of two rows, lined up in the same two columns (or the same with rows and columns swapped).',
    task: 'Find an X-Wing and use it to remove notes.',
    tip: 'Pick a number. Find two rows (or columns) where it has exactly two places, in the same two columns (or rows).',
  },
  {
    tech: 'swordfish',
    title: 'Swordfish',
    level: 5,
    blurb: 'The X-Wing idea across three rows',
    intro: [
      'An X-Wing with three rows. Pick one number. Find **three rows** where it fits in only two or three cells each, and all those cells lie in the **same three columns**.',
      'The three rows need three of that number, and they can only put them in those three columns, one per column. So those three columns get their number from these rows: it can come out of **the rest of those columns**.',
      'As always, rows and columns can swap roles.',
    ],
    lookFor: 'One number that, in three rows, only appears in the same three columns (or in three columns, only in the same three rows).',
    task: 'Find a swordfish and use it to remove notes.',
    tip: 'Pick a number. Find three rows (or columns) where it has two or three places, all inside the same three columns (or rows).',
  },
  {
    tech: 'nakedQuad',
    title: 'Naked quad',
    level: 5,
    blurb: 'Four cells that share four numbers',
    intro: [
      'Naked pairs and triples, one size up. When **four cells** in one row, column or box can only hold **four numbers between them**, those numbers must go in those cells.',
      'So no other cell in that row, column or box can have any of the four numbers. These are hard to spot because the cells often have just two or three notes each.',
    ],
    lookFor: 'Four cells in one row, column or box whose notes, put together, are only four different numbers.',
    task: 'Find a naked quad and use it to remove notes.',
    tip: 'Look for four cells in one row, column or box whose notes together use only four numbers.',
  },
  {
    tech: 'hiddenQuad',
    title: 'Hidden quad',
    level: 5,
    blurb: 'Four numbers locked into four cells',
    intro: [
      'Hidden pairs and triples, one size up. When **four numbers** in a row, column or box can only go in **the same four cells**, those cells must hold exactly those four numbers.',
      'So every **other note** in those four cells comes out. It’s the rarest pattern in the app, and often clears a lot at once.',
    ],
    lookFor: 'Four numbers that, in one row, column or box, only appear in the same four cells.',
    task: 'Find the hidden quad and remove the other notes from its four cells.',
    tip: 'In one row, column or box, look for four numbers that only appear in the same four cells.',
  },
  {
    tech: 'xyWing',
    title: 'XY-Wing',
    level: 6,
    blurb: 'Three two-number cells that trap a number',
    intro: [
      'You need three cells with **two notes each**. The middle one, the **pivot**, is X or Y. It sees two other cells (in its row, column or box): one is X or Z, the other is Y or Z.',
      'If the pivot is X, the first of them must be Z. If the pivot is Y, the second must be Z. Either way **one of the two is Z**.',
      'So any cell that sees **both** of them can’t be Z.',
    ],
    lookFor: 'A two-note cell (XY) that sees two other two-note cells, XZ and YZ. Then look for Z in cells that see both wings.',
    task: 'Find an XY-Wing and use it to remove notes.',
    tip: 'Look for a two-note cell that sees two other two-note cells sharing one number between them.',
  },
  {
    tech: 'simpleColoring',
    title: 'Simple coloring',
    level: 6,
    blurb: 'Follow one number’s either-or links in two colours',
    intro: [
      'Pick one number. Wherever it has **exactly two places** in a row, column or box, one of the two must be that number: if one isn’t, the other is.',
      'Link those pairs into a chain and give the cells **two colours in turn**. All cells of one colour are that number and all of the other colour aren’t. We just don’t know which colour is which.',
      'That is enough. A cell that sees **both colours** can’t be the number, whichever colour wins. And if two cells of the **same colour** see each other, that colour can’t be the right one, so all its notes for that number come out.',
    ],
    lookFor: 'One number with lots of “only two places” rows, columns and boxes that link up into a chain.',
    task: 'Colour the chain and use it to remove notes.',
    tip: 'Pick a number and chain together the rows, columns and boxes where it has exactly two places. Colour the cells in turn.',
  },
  {
    tech: 'xyChain',
    title: 'XY-Chain',
    level: 6,
    blurb: 'A chain of two-number cells',
    intro: [
      'An XY-Wing stretched out. Build a chain of cells with **two notes each**, where each cell sees the next and shares a number with it.',
      'Suppose the first cell is **not** Z. Then it is its other number, which forces the next cell to be its other number, and so on down the chain, until the last cell **is** Z.',
      'So either the first cell or the last cell is Z. Any cell that sees **both ends** can’t be Z.',
    ],
    lookFor: 'Two-note cells that link up, each sharing a number with the next, starting and ending with the same number.',
    task: 'Find an XY-Chain and use it to remove notes.',
    tip: 'Start at a two-note cell and follow two-note cells it sees, each sharing a number with the one before. Do you end on the number you started with?',
  },
];
