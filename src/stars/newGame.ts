// Starting Stars games (SPEC §4.3, §4.6).

import { playCounts } from '../data/repo';
import type { Difficulty, GameRecord, Mode, StarsActive } from '../game/types';
import { pickStarsPuzzle } from '../puzzles/stars/bank';
import { encodeSolution, parseStars, sizeOf } from './grid';
import { shuffleStars } from './shuffle';
import { solveUnique } from './solver';

function fresh(difficulty: Difficulty, mode: Mode, basePuzzleId: string, givens: string, solution: string, retryOf: string | null): StarsActive {
  const t = new Date().toISOString();
  const n = sizeOf(givens);
  return {
    id: 'stars',
    game: 'stars',
    gameId: crypto.randomUUID(),
    difficulty,
    mode,
    basePuzzleId,
    size: n,
    givens,
    solution,
    marks: '0'.repeat(n * n),
    auto: [],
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

/** A new game: an unplayed bank puzzle, rotated/mirrored and recoloured, with its solution worked out. */
export async function createStarsGame(difficulty: Difficulty, mode: Mode): Promise<StarsActive> {
  const { basePuzzleId, regions } = await pickStarsPuzzle(difficulty, await playCounts('stars', difficulty));
  const givens = shuffleStars(regions);
  const stars = solveUnique(parseStars(givens));
  if (!stars) throw new Error(`Puzzle ${basePuzzleId} has no unique solution`);
  return fresh(difficulty, mode, basePuzzleId, givens, encodeSolution(sizeOf(givens), stars), null);
}

/** "Try again" after a loss: the same puzzle as played (same look), from the start, as a new game. */
export function retryStarsGame(lost: GameRecord): StarsActive {
  return fresh(lost.difficulty, lost.mode, lost.basePuzzleId, lost.givens, lost.solution, lost.id);
}
