// Where the Learn tab is (kept by App while the app is open; never stored).

import type { Tech } from '../engine';

export type BasicsId = 'rules' | 'app' | 'habits';

export type LearnRoute =
  | { page: 'home'; /** level to scroll to and flash (from New game) */ focus?: number; nonce?: number }
  | { page: 'basics'; id: BasicsId }
  | { page: 'tech'; tech: Tech };
