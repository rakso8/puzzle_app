// Where the Learn tab is (kept by App while the app is open; never stored).
// The route is per game space: App resets it to the Learn list when a game's space opens, so a
// technique name always means that game's technique (Sudoku, Stars and Duo share some names).

import type { Tech } from '../engine';
import type { DuoTech } from '../duo/techniques';
import type { StarsTech } from '../stars/techniques';

export type BasicsId = 'rules' | 'app' | 'habits';

/** Any game's technique id. */
export type AnyTech = Tech | StarsTech | DuoTech;

export type LearnRoute =
  | { page: 'home'; /** level to scroll to and flash (from New game) */ focus?: number; nonce?: number }
  | { page: 'basics'; id: BasicsId }
  | { page: 'tech'; tech: AnyTech };

/**
 * The fixed address of a technique's lesson page in a game's Learn tab (SPEC §14.13). Stage 9's
 * "Learn this technique →" opens the game's space on Learn with this route.
 */
export const lessonRoute = (tech: AnyTech): LearnRoute => ({ page: 'tech', tech });
