// Starting Duo games (SPEC §5.3, §4.6).

import { playCounts } from '../data/repo';
import type { Difficulty, DuoActive, GameRecord, Mode } from '../game/types';
import { pickDuoPuzzle } from '../puzzles/duo/bank';
import { encodeSolution, parseDuo, sizeOf } from './grid';
import { shuffleDuo } from './shuffle';
import { solveDuoUnique } from './solver';

function fresh(difficulty: Difficulty, mode: Mode, basePuzzleId: string, givens: string, solution: string, retryOf: string | null): DuoActive {
  const t = new Date().toISOString();
  const p = parseDuo(givens);
  return {
    id: 'duo',
    game: 'duo',
    gameId: crypto.randomUUID(),
    difficulty,
    mode,
    basePuzzleId,
    size: sizeOf(givens),
    givens,
    solution,
    values: p.givens.join(''),
    pending: null,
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

/** A new game: an unplayed bank puzzle, rotated/mirrored and maybe with the symbols swapped, with its solution worked out. */
export async function createDuoGame(difficulty: Difficulty, mode: Mode): Promise<DuoActive> {
  const { basePuzzleId, puzzle } = await pickDuoPuzzle(difficulty, await playCounts('duo', difficulty));
  const givens = shuffleDuo(puzzle);
  const sol = solveDuoUnique(parseDuo(givens));
  if (!sol) throw new Error(`Puzzle ${basePuzzleId} has no unique solution`);
  return fresh(difficulty, mode, basePuzzleId, givens, encodeSolution(sol), null);
}

/** "Try again" after a loss: the same puzzle as played, from the start, as a new game. */
export function retryDuoGame(lost: GameRecord): DuoActive {
  return fresh(lost.difficulty, lost.mode, lost.basePuzzleId, lost.givens, lost.solution, lost.id);
}
