// Starting Mines games (SPEC §5A.3). A new game has no field until the first tap (startMinesField).

import { playCounts } from '../data/repo';
import type { Difficulty, MinesActive, Mode } from '../game/types';
import { loadMinesSize, pickMinesField } from '../puzzles/mines/bank';
import { MINES_SIZES } from './field';
import { startField } from './logic';

/** A new game: all cells closed, no field picked yet. The bank is loaded now so the first tap is instant. */
export async function createMinesGame(difficulty: Difficulty, mode: Mode): Promise<MinesActive> {
  await loadMinesSize(difficulty);
  const t = new Date().toISOString();
  const { w, h } = MINES_SIZES[difficulty];
  return {
    id: 'mines',
    game: 'mines',
    gameId: crypto.randomUUID(),
    difficulty,
    mode,
    basePuzzleId: '',
    size: w,
    givens: '',
    solution: '',
    cells: '0'.repeat(w * h),
    hinted: [],
    mistakes: 0,
    hints: 0,
    elapsedMs: 0,
    startedAt: t,
    history: [],
    retryOf: null,
    updatedAt: t,
  };
}

/** The first tap: an unplayed field that starts exactly at `cell`, then that cell opens. */
export async function startMinesField(g: MinesActive, cell: number): Promise<MinesActive> {
  const { basePuzzleId, givens } = await pickMinesField(g.difficulty, await playCounts('mines', g.difficulty), cell);
  return { ...startField(g, basePuzzleId, givens, cell), startedAt: new Date().toISOString() };
}
