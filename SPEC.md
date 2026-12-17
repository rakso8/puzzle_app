# Sudoku — SPEC

> This file is the source of truth. When a decision changes, update it here first.

## 1. Goals

- A personal, **ad-free Sudoku** app for my iPhone (and Windows PC), installed as a PWA.
- **Six difficulties** whose labels can be trusted, graded by the solving techniques a puzzle needs.
- Two ways to play: **Paper** (no help, like on paper; the default) and **Standard** (mistakes shown, 3 and you lose).
- A **Statistics** tab so I can see how I'm doing and whether I'm getting faster.
- A **Learn** tab that teaches the rules and every solving technique the app uses, with step-by-step examples and practice, so I can get better.
- Works fully **offline**. **My data never leaves the device.**

### Non-goals

- No accounts, server, ads, push notifications, sound or vibration.
- No daily challenge or smart "explaining" hints in the first version (possible later, see Stage 5).
- No backup reminder banner (see §9).

---

## 2. Fixed setup

- **PWA**, installed on iPhone via Safari → Share → Add to Home Screen ("Open as Web App" on). Runs full-screen and offline.
- **Stack:** React + TypeScript + Vite, Dexie (IndexedDB) behind a small repository module, vite-plugin-pwa, Chart.js for charts.
- **Hosting:** public GitHub repo `sudoku_app` + GitHub Pages, deployed by a GitHub Actions workflow on every push to `main`. Pages source: "GitHub Actions". Vite `base` = `/sudoku_app/`. The host only serves app files.
- **Data safety:** `.gitignore` blocks `*.xlsx`, `*.csv`, `*.backup.json`, `backups/` from day one. Personal files stay outside the repo folder; the repo holds only code (and the generated puzzle bank, which is not personal).
- **Single user**, no accounts, no server, no push notifications.
- **iOS rules:**
  - The home-screen app's storage is separate from Safari's. In a normal Safari tab on iPhone/iPad, show an **"Install first"** screen instead of the app, so I never save data in the wrong place.
  - Deleting the home-screen icon deletes the data, so backups matter.
- **Two devices from the start:** `updatedAt` on every record, deleted markers instead of hard deletes, versioned backup format, **merge import** (newest wins per record, with a preview) and **replace all**.
- **Windows PC:** same app, installed from Edge/Chrome (tab and installed app share storage there), with a responsive wide layout and keyboard input.
- **Database upgrades:** only Dexie version upgrades that keep existing data. Never clear or recreate the database once the app is in use.

---

## 3. The game

### 3.1 Difficulties

Six levels, each defined by the **hardest technique** needed to solve the puzzle (graded by a solver, not by counting given numbers). A level's puzzles need at least one technique from that level and nothing from a higher level:

| # | Name | Techniques introduced at this level |
|---|---------|--------------------------|
| 1 | Easy | Last free cell, Hidden single |
| 2 | Medium | Naked single |
| 3 | Hard | Naked pair, Naked triple |
| 4 | Expert | Pointing pair/triple, Box–line (claiming), Hidden pair, Hidden triple |
| 5 | Master | X-Wing, Swordfish, Naked quad, Hidden quad |
| 6 | Extreme | XY-Wing, Simple coloring, XY-Chain |

- Every puzzle has **exactly one solution**.
- The grader uses **only these techniques**, and every one has a Learn page (§5). So no puzzle ever needs a trick the app doesn't teach.
- This is the starting list. If it starts to feel stale or too easy, techniques can be added later (new Learn page + regenerated bank).

### 3.2 Puzzle source: graded bank + shuffling

- A generator script (`scripts/generate-puzzles.ts`, run on the dev machine, not on the phone) creates and grades about **1,500 base puzzles per difficulty**. Its output is committed to the repo and shipped inside the app (≈1 MB total), cached for offline use.
- When a game starts, the chosen base puzzle is **shuffled** into a different-looking but equally hard puzzle: digit relabelling, rotate/mirror (transpose), reordering rows within a band, bands, columns within a stack, and stacks.
- **No repeats until the bank is used up:** the app picks a base puzzle for that difficulty that has not been played yet (going by finished games + the active game). Once all have been played, it starts over with fresh shuffles.
- The solution is worked out by the app when the game starts and stored with the game.

### 3.3 Modes

Picked on the **New game** screen together with the difficulty. The last choice is remembered. **Paper is the default.**

**Paper mode (default)**
- No feedback on whether a number is right.
- **Only exception:** if a number I enter clashes with a **starting (given) number** in the same row, column or box, the clash is marked (the given number lights up). Clashes between my own numbers show nothing.
- Mistakes are **not tracked** at all.
- When all 81 cells are filled and the grid is wrong: message **"Not solved yet — something is wrong somewhere"** with **Keep going** (no clue where) or **Give up**.
- Hints only fill **empty** cells (never overwrite one of my numbers, which would reveal a mistake).
- All my numbers stay editable.

**Standard mode**
- A wrong number (compared with the solution) **turns red immediately** and counts as a mistake.
- **3 mistakes → the game ends as Lost.** Options: **Try again** (same puzzle, fresh start, saved as a new game) or **New game**.
- A red number stays until I change it. **Undo does not remove a mistake** from the count.
- Correct numbers are locked (they're known to be right).

### 3.4 Play controls (both modes)

- **Cell-first input:** tap a cell, then tap a number.
- **Notes mode:** small pencil numbers. **Auto-remove notes** (setting, default on): placing a 5 removes 5-notes from that row, column and box.
- **Undo** (step by step through moves, including note changes) and **Erase**.
- **Highlighting:** the selected cell's row, column and box; plus all cells with the same number (setting, default on).
- **Numbers-left count** on each number button; the button disappears when all nine of that number are on the board. (In Paper mode it counts every placed number, right or wrong, so it reveals nothing.)
- **Hints:** unlimited; each hint fills one correct cell (the one easiest to deduce), counted per game. Hinted cells look different and are locked.
- **Timer:** counts only while the game is visible and not paused. Shown as mm:ss (can be hidden in Settings; time is still recorded).
- **Pause:** tapping the timer / pause button pauses and **hides the board** until I continue. Leaving the app pauses automatically.

### 3.5 Game lifecycle

- **One game at a time**, saved after every move. Closing or leaving the app never loses it; it stays active.
- Every game ends in exactly one of three results:
  - **Won** — solved.
  - **Lost** — 3 mistakes in Standard mode.
  - **Gave up** — chose *Give up* (menu, any time, both modes; or from the "Not solved yet" prompt), **or started a new game while one was active** (the app asks to confirm first).
- **Lost** and **Gave up** both count as losses for win rate and streaks. There is no "abandoned" result.
- On **Give up** the full solution is shown with my wrong cells marked.

### 3.6 Win screen

- Time, hints used, mistakes (Standard only).
- **"New best time!"** badge when I beat my best for that difficulty + mode.
- **Average time** for that difficulty + mode.
- Current streak (for that difficulty + mode).
- Buttons: **New game** (same difficulty + mode) and **Home**.

---

## 4. Statistics

Definitions (always within the current filter):

- **Played** = Won + Lost + Gave up
- **Win rate** = Won ÷ Played
- **Best time** / **Average time** = fastest / mean duration of **won** games
- **Perfect win:** Standard = won with 0 mistakes and 0 hints; Paper = won with 0 hints
- **Current streak** = consecutive wins up to the latest finished game; **best streak** = longest ever. Lost and Gave up break a streak.
- Best/average times are compared **per difficulty and mode** (Paper and Standard solves aren't comparable). With mode filter "All", numbers combine both modes.

**Statistics tab (Stage 3):**
- Filters: difficulty (6 tabs) and mode (All / Standard / Paper).
- Number cards: played, wins, win rate, best time, average time, perfect wins, current streak, best streak.
- One chart (Chart.js): solve time of won games over time.
- History list: date, difficulty, mode, time, mistakes, hints, result.

**Stage 1 version:** the Statistics tab shows a simple list of finished games, proving every game is recorded.

---

## 5. Learn

A tab for learning the rules and techniques, so I can get better.

### 5.1 Contents

**Basics**
- The rules of Sudoku.
- How this app works: Paper vs Standard, notes, hints, give up.
- General habits: scanning, when to start using notes.

**Techniques**, grouped by difficulty level ("to beat Expert, learn these"), one page per technique in the §3.1 table:
- Easy: Last free cell, Hidden single
- Medium: Naked single
- Hard: Naked pair, Naked triple
- Expert: Pointing pair/triple, Box–line (claiming), Hidden pair, Hidden triple
- Master: X-Wing, Swordfish, Naked quad, Hidden quad
- Extreme: XY-Wing, Simple coloring, XY-Chain

### 5.2 A technique page

1. **Plain explanation**: what to look for and why it works, in short beginner-friendly English.
2. **Step-by-step example board**: drawn with the app's own board component (follows light/dark). Tapping **Next / Back** highlights one thing at a time ("look at this row… these two cells can only be 3 or 7… so 3 and 7 can be removed here").
3. **Your turn**: **2 practice positions**. A prompt such as "Find the cell where the hidden single is"; I tap the cell (or the candidate to remove). The app says right or wrong and can **show the answer**.

### 5.3 Rules

- Example and practice positions are **hand-picked** (found with help of the solver, then checked by hand) and ship as part of the app's code.
- Practice is **separate from games**: not recorded, not in statistics, no effect on the no-repeat puzzle selection.
- **No progress tracking**: nothing about Learn is stored in the database or the backup.
- The **New game** screen has a small **"What you need for this level →"** link per difficulty, opening that level's techniques in Learn.
- Works offline like the rest of the app.

---

## 6. Screens

Bottom tab bar: **Play · Learn · Statistics · Settings**.

1. **Play (home)** — "Continue" card when a game is active (difficulty, mode, time so far); **New game**: pick difficulty (6) and mode (Paper/Standard, last choice preselected), with a "What you need for this level →" link per difficulty (added in Stage 4).
2. **Game** — board, timer/pause, mistakes counter (Standard only), hints count, controls (Undo, Erase, Notes, Hint), number pad 1–9 with counts, menu (Give up).
3. **Win / Lost / Gave up** — results as in §3.5–3.6.
4. **Learn** — Basics and techniques by level; technique pages with step-by-step example and "Your turn" practice. See §5.
5. **Statistics** — see §4.
6. **Settings**
   - Highlight same numbers (on/off, default on)
   - Auto-remove notes (on/off, default on)
   - Show timer (on/off, default on)
   - Theme: follow phone / light / dark (default follow phone)
   - Backup: **Export**, **Import** (Merge or Replace all), date of last backup (added in Stage 2)
7. **Install first** — shown instead of the app in a normal Safari tab on iPhone/iPad, with step-by-step install instructions.
8. **Import preview** — what a merge would do (new / updated / unchanged games, settings) before confirming.

**Wide layout (Windows PC, ~900 px and wider):** board on the left, number pad and controls on the right.

**Keyboard (PC):** digits 1–9 (top row **and numpad**) enter numbers, arrow keys move, **N** toggles notes, **Backspace/Delete** erases, **Ctrl+Z** undoes.

---

## 7. Data model (Dexie, database `sudoku`)

All access goes through one repository module (`src/data/repo.ts`); the rest of the app never touches Dexie directly.

### `games` — finished games (in backup)

| Field | Type | Notes |
|---|---|---|
| `id` | string (UUID) | primary key |
| `difficulty` | 1–6 | |
| `mode` | `'paper' \| 'standard'` | |
| `basePuzzleId` | string | which bank puzzle it came from (for no-repeats) |
| `givens` | string (81 chars, `0` = empty) | the shuffled puzzle as played |
| `solution` | string (81 chars) | |
| `result` | `'won' \| 'lost' \| 'gaveUp'` | |
| `startedAt` | ISO date-time | |
| `finishedAt` | ISO date-time | |
| `durationMs` | number | active play time (pauses excluded) |
| `mistakes` | number \| null | null in Paper mode |
| `hints` | number | |
| `retryOf` | string \| null | id of the game this was a "Try again" of |
| `updatedAt` | ISO date-time | for merge |
| `deleted` | boolean | deleted marker (no delete UI planned yet) |

Indexes: `id, difficulty, mode, result, finishedAt, basePuzzleId, updatedAt`.

### `activeGame` — the game in progress (device-only, **not** in backup)

Single record `id = 'current'`: difficulty, mode, basePuzzleId, givens, solution, current values (81), notes (81 small sets), hinted cells, mistakes, hints, elapsedMs, startedAt, undo history, retryOf, updatedAt. Written after every move.

### `settings` (in backup)

Single record `id = 'settings'`: highlightSameNumbers, autoRemoveNotes, showTimer, theme, lastDifficulty, lastMode, updatedAt.

### `meta` — device-only

Key/value: `lastBackupAt`, etc.

### Upgrade rule

Schema changes only via new `db.version(n).stores(...).upgrade(...)` steps that keep existing data. Never delete or recreate the database.

---

## 8. Puzzle bank format

- `src/puzzles/<level>.txt` (or compact JSON): one base puzzle per line, 81 characters, `0` = empty; line number (with level) = `basePuzzleId`.
- Generated by `scripts/generate-puzzles.ts`, which also verifies uniqueness and grades each puzzle with the technique solver. The same solver/grader code is reused in the app for hints.
- Each level's file is loaded only when needed and precached by the service worker for offline use.

---

## 9. Backup & import

- **Export:** builds a JSON file `sudoku-YYYY-MM-DD.backup.json` and opens the **share sheet** (Web Share API) → save to iCloud Drive. On desktop it falls back to a normal download. Records `lastBackupAt`.
- **Format (versioned):**
  ```json
  {
    "app": "sudoku",
    "formatVersion": 1,
    "exportedAt": "2026-12-18T10:00:00Z",
    "games": [ ... ],
    "settings": { ... }
  }
  ```
  Contains **finished games (including deleted markers) and settings**. The active game is **not** included; each device keeps its own.
- **Import → Merge:** per record, the one with the newest `updatedAt` wins. A preview shows counts (new / updated / unchanged) before confirming.
- **Import → Replace all:** replaces all games and settings with the file's (asks for confirmation). The active game is untouched.
- Older `formatVersion` files are upgraded on import; newer unknown versions are refused with a clear message.
- **No reminder banner.** Settings shows the date of the last backup. (Losing some statistics isn't a big deal.)

---

## 10. Delivery stages

### Stage 1 — Play
- Project setup (Vite, React, TS, Dexie, PWA, `.gitignore`, GitHub Actions → Pages, `CHANGELOG.md`).
- Puzzle generator + graded bank for all 6 levels; shuffling; no-repeat selection.
- Game screen with both modes and all controls in §3.4; auto-save; pause; lifecycle and result screens.
- Play home, Install-first screen.
- Settings tab with the game toggles only: highlight same numbers, auto-remove notes, show timer, theme.
- The **full database layout from §7** (so Stage 2 adds code, not schema changes). Every finished game recorded; simple finished-games list in the Statistics tab.
- Wide layout + keyboard/numpad on PC.
- No backup yet: games played in Stage 1 have no backup until Stage 2 ships (accepted; losing some statistics isn't a big deal).
- **Done when:** verified in the browser pane, `npm run build` passes, deployed, installed on the iPhone.

### Stage 2 — Settings & backup
- Backup section in Settings per §9: Export via share sheet (download fallback on PC), last backup date.
- Import: Merge (newest wins per record) with the Import preview screen, and Replace all with confirmation; format version checks.
- Test the round trip: export on one device, merge/replace on another (iPhone ↔ PC).

### Stage 3 — Statistics
- Full Statistics tab per §4 (filters, number cards, chart, history list). Uses games recorded since Stage 1.

### Stage 4 — Learn
- Learn tab per §5: Basics, ~18 technique pages with step-by-step example boards and 2 practice positions each, "What you need for this level →" links on New game.
- Mockups for the lesson pages first, then the build.

### Stage 5 — Later ideas (not promised)
- Smart hints that explain the technique ("only one spot for 7 in row 4"), linking to the matching Learn page.
- Daily puzzle.
- Anything else that comes up.

---

## 11. Process & working rules

- One chat per step: grill → `SPEC.md`; mockups (`design/mockups.html`, 2–3 directions, iPhone size, light + dark, sample data) → **Visual design** section; build stage; later stages = mockups first, then build.
- `SPEC.md` is the source of truth; update it when decisions change.
- Ask before committing. **Every commit is pushed right away** (decided 2026-12-18). **Pushing deploys straight to the phone**, so only commit app changes after `npm run build` passes and the change is verified in the browser pane.
- Exceptions that still need a stop and a question:
  - **Data-layer changes:** before pushing, ask for a fresh backup export on the iPhone first.
  - **One-time GitHub settings** (e.g. enabling Pages): ask once.
- Commits use the GitHub account `rakso8` and its private email, never the LiU address (set in this repo's local git config).
- A `CHANGELOG.md` entry with every commit.
- Explain technical things plainly, with analogies; give a clear recommendation when asked.

---

## 12. Visual design

_To be added after the mockups step._
