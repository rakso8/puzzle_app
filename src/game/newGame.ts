// Starting Sudoku games (SPEC §3.2, §3.5).

import { parse, shufflePuzzle, solveUnique, stringify } from '../engine';
import { pickPuzzle } from '../puzzles/sudoku/bank';
import { playCounts } from '../data/repo';
import type { SudokuActive, Difficulty, GameRecord, Mode } from './types';

function fresh(
  difficulty: Difficulty,
  mode: Mode,
  basePuzzleId: string,
  givens: string,
  solution: string,
  retryOf: string | null,
): SudokuActive {
  const t = new Date().toISOString();
  return {
    id: 'sudoku',
    game: 'sudoku',
    gameId: crypto.randomUUID(),
    difficulty,
    mode,
    basePuzzleId,
    size: 9,
    givens,
    solution,
    values: givens,
    notes: new Array<number>(81).fill(0),
    hinted: [],
    mistakes: 0,
    hints: 0,
    elapsedMs: 0,
    startedAt: t,
    history: [],
    retryOf,
    updatedAt: t,
  };
}

/** A new game: an unplayed bank puzzle, freshly shuffled, with its solution worked out. */
export async function createGame(difficulty: Difficulty, mode: Mode): Promise<SudokuActive> {
  const { basePuzzleId, givens: base } = await pickPuzzle(difficulty, await playCounts('sudoku', difficulty));
  const givens = shufflePuzzle(base);
  const solution = solveUnique(parse(givens));
  if (!solution) throw new Error(`Puzzle ${basePuzzleId} has no unique solution`);
  return fresh(difficulty, mode, basePuzzleId, givens, stringify(solution), null);
}

/** "Try again" after a loss: the same puzzle as played, from the start, as a new game. */
export function retryGame(lost: GameRecord): SudokuActive {
  return fresh(lost.difficulty, lost.mode, lost.basePuzzleId, lost.givens, lost.solution, lost.id);
}
