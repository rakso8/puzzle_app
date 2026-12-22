# Puzzles — SPEC

> This file is the source of truth. When a decision changes, update it here first.
>
> **History:** the app started as a Sudoku-only app (`sudoku_app`, Stages 1–4, all done and live at `/sudoku_app/`). On 2026-12-20 it was redesigned as **Puzzles**: three games — **Sudoku**, **Stars** and **Duo** — in one app, at a new address with a fresh database (Stage 5 onward). Sudoku itself stays exactly as built.

## 1. Goals

- A personal, **ad-free puzzle** app for my iPhone (and Windows PC), installed as a PWA, with four games:
  - **Sudoku** (§3) — six difficulties.
  - **Stars** (§4) — a Star Battle-style puzzle: one star per row, column and region; stars never touch. Four difficulties.
  - **Duo** (§5) — a Binairo-style puzzle: two symbols, balanced rows and columns, = and × clues. Four difficulties.
  - **Mines** (§5A, from Stage 10) — a Minesweeper-style game that **never needs a guess**. Three classic sizes, no difficulty levels.
- Difficulty labels that can be trusted, graded by the solving techniques a puzzle needs (Sudoku, Stars, Duo; Mines has sizes instead).
- Two ways to play every game: **Paper** (no help, like on paper; the default) and **Standard** (mistakes shown, 3 and you lose).
- A shared **Statistics** page (§6): an overview comparing the games, and detailed numbers per game, so I can see how I'm doing and whether I'm getting faster.
- A **Learn** tab in every game (§7) that teaches the rules and every solving technique the app uses, with step-by-step examples and practice, so I can get better.
- Works fully **offline**. **My data never leaves the device.**
- Stars and Duo are **our own versions of classic puzzle types** (Star Battle, Binairo/Takuzu) with our own names, look and puzzles — not copies of LinkedIn's Queens and Tango (no names, art or levels from them; Duo's symbols are not a sun and a moon). **Mines** is likewise our own version of Minesweeper: our name and design D, not the Windows look (no grey bevels, smiley face or red digital counters).

### Non-goals

- No accounts, server, ads, push notifications, sound or vibration.
- No daily challenge for now (possible later, see Stage 12). Play is unlimited from a puzzle bank. (Hints that explain the next step come in Stage 9.)
- No backup reminder banner (see §11).
- No two-stars-per-region version of Stars (for now).

---

## 2. Fixed setup

- **PWA**, installed on iPhone via Safari → Share → Add to Home Screen ("Open as Web App" on). Runs full-screen and offline.
- **Stack:** React + TypeScript + Vite, Dexie (IndexedDB) behind a small repository module, vite-plugin-pwa, Chart.js for charts.
- **Hosting:** public GitHub repo **`puzzle_app`** (renamed from `sudoku_app` at the start of Stage 5) + GitHub Pages, deployed by a GitHub Actions workflow on every push to `main`. Pages source: "GitHub Actions". Vite `base` = **`/puzzle_app/`** → `https://rakso8.github.io/puzzle_app/`. The host only serves app files. The old address `/sudoku_app/` stops working at the rename (GitHub doesn't forward Pages addresses); the old home-screen icon is deleted and the app reinstalled from the new address. Local folder: `puzzle_app` (renamed after the Puzzles SPEC commit).
- **App name:** **"Puzzles"** (home screen, manifest `name`/`short_name`, inside the app).
- **Data safety:** `.gitignore` blocks `*.xlsx`, `*.csv`, `*.backup.json`, `backups/` from day one. Personal files stay outside the repo folder; the repo holds only code (and the generated puzzle bank, which is not personal).
- **Single user**, no accounts, no server, no push notifications.
- **iOS rules:**
  - The home-screen app's storage is separate from Safari's. In a normal Safari tab on iPhone/iPad, show an **"Install first"** screen instead of the app, so I never save data in the wrong place.
  - Deleting the home-screen icon deletes the data, so backups matter.
- **Two devices from the start:** `updatedAt` on every record, deleted markers instead of hard deletes, versioned backup format, **merge import** (newest wins per record, with a preview) and **replace all**.
- **Windows PC:** same app, installed from Edge/Chrome (tab and installed app share storage there), with a responsive wide layout and keyboard input.
- **Database upgrades:** only Dexie version upgrades that keep existing data. Never clear or recreate the database once the app is in use.
  - **One-time exception (decided 2026-12-20):** Puzzles starts with a **fresh database** (`puzzles`, §9) designed for three games, and a fresh backup format. Nothing from the Sudoku-only app is kept (only two games had been played) and old Sudoku backups are not read. The rule above applies again from Puzzles' first install onward.

---

## 3. Sudoku

> Sudoku works exactly as built in Stages 1–4; inside Puzzles it lives in its own game space (§8). Everything in this section is Sudoku-specific unless it says otherwise. Stars and Duo reuse the shared parts (modes, lifecycle, result screens), see §4.6.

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
- The grader uses **only these techniques**, and every one has a Learn page (§7). So no puzzle ever needs a trick the app doesn't teach.
- This is the starting list. If it starts to feel stale or too easy, techniques can be added later (new Learn page + regenerated bank).

### 3.2 Puzzle source: graded bank + shuffling

- A generator script (`scripts/generate-puzzles.ts`, run on the dev machine, not on the phone) creates and grades about **1,500 base puzzles per difficulty**. Its output is committed to the repo and shipped inside the app (≈1 MB total), cached for offline use.
- How a puzzle is made (decided during the Stage 1 build): a random full grid, numbers removed one by one while the solution stays unique, then graded. Hard and up stay minimal (≈24 starting numbers). **Easy and Medium get numbers added back** (Easy ≈36–40, Medium ≈30–34) so they feel friendlier; every added number is re-graded so the level doesn't change.
- The grader only looks for **XY-Chains of up to 8 cells**, so Extreme chains stay findable by eye.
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
- Hints (from Stage 9) point out a mistake only when I ask for a hint ("Something here is wrong", §14.14); otherwise Paper shows none.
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
- **Numbers-left count** on each number button; the button disappears when all nine of that number are on the board. (In Paper mode it counts every placed number, right or wrong, so it reveals nothing. In Standard mode red numbers don't count.)
- Tapping the number a cell already has takes it out again.
- **Hints:** unlimited; each hint fills one correct cell (the one easiest to deduce), counted per game. Hinted cells look different and are locked. The hint works from the starting numbers plus my *correct* numbers (so my mistakes never steer it) and prefers the selected cell if it can be deduced. Hints fill empty cells; only in Standard mode, when no empty cell is left, a hint may fix a red cell. A hint can't be undone, and Undo never changes a hinted cell. **From Stage 9 hints explain the next step instead (§12 Stage 9, §14.14); the paragraph above describes the old hints.**
- **Timer:** counts only while the game is visible and not paused. Shown as mm:ss (can be hidden in Settings; time is still recorded).
- **Pause:** tapping the timer / pause button pauses and **hides the board** until I continue. Leaving the app pauses automatically.

### 3.5 Game lifecycle

- **One game at a time per game type**, saved after every move. Closing or leaving the app never loses it; it stays active. (In Puzzles each game keeps its own game in progress, so an unfinished Sudoku and an unfinished Stars game can exist at the same time.)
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
- Buttons: **New game** (same difficulty + mode) and **Home** (the game's Play screen).
- A small **"See statistics →"** link that opens the Statistics page (§6) on this game (added in Stage 5, since game spaces no longer have their own Statistics tab).

---

## 4. Stars

A **Star Battle-style** puzzle (one star per region version). Our own name and look; not LinkedIn's Queens.

### 4.1 Rules

- An n×n grid split into **n coloured regions**.
- Place **one star** in every **row**, every **column** and every **region**.
- **Stars may not touch**, not even diagonally.
- Every puzzle has **exactly one solution**.

### 4.2 Difficulties and grid sizes

Four levels, each graded by the **hardest technique** the solver needs (same approach as Sudoku §3.1); the grid grows with the level:

| # | Level | Grid |
|---|---|---|
| 1 | Easy | 7×7 |
| 2 | Medium | 8×8 |
| 3 | Hard | 9×9 |
| 4 | Expert | 10×10 |

**Techniques** (fixed when the grader was built in Stage 6, `src/stars/techniques.ts`; every technique gets a lesson in Stage 8). A level's puzzles need at least one technique from that level and nothing from a higher one; the solver always uses the easiest technique that makes progress:

| Level | Techniques introduced |
|---|---|
| 1 Easy (7×7) | **Last free cell** — a row, column or region with only one cell left that can hold a star. Placing a star always rules out its row, column, region and the 8 touching cells (**Neighbours**). |
| 2 Medium (8×8) | **One row or column** — a region whose free cells all lie in one row (or column) claims it: the rest of that row is ruled out; and the reverse, a row (or column) whose free cells all lie in one region rules out the rest of that region. **Touching all** — a cell that touches every free cell of some row, column or region can't hold a star. |
| 3 Hard (9×9) | **Two by two** — two regions whose free cells fit in two rows (or columns) claim both rows' stars, so the rest of those rows is ruled out; and the reverse (two rows inside two regions; also two rows inside two columns). |
| 4 Expert (10×10) | **Bigger groups** — the same with three or four. **What if** — a cell is ruled out if a star there would leave some row, column or region with no free cell. |

- The grader uses **only these techniques**; puzzles that need anything else are thrown away by the generator (about 1 in 10).
- "Touching all" was added to the draft list while building: it is the most common small step after a star, and putting it in Medium gives each grid size a healthy share of puzzles at its own level (Easy 7×7 ≈ 2 %, Medium 8×8 ≈ 36 %, Hard 9×9 ≈ 32 %, Expert 10×10 ≈ 37 % of generated puzzles).

### 4.3 Puzzle bank

- A generator script makes and grades **1,500 puzzles per level** (unique solution, graded), committed to the repo and shipped in the app, like Sudoku (§3.2, §10).
- A generator script (`scripts/generate-stars.ts`, `npm run generate-stars`, run on the dev machine) makes them: a random solution, regions grown around its stars and adjusted until that solution is the only one, then graded (§4.2). Bank format: §10.
- At game start a puzzle is **reshuffled**: rotated/mirrored (8 ways) and **recoloured**: n of the 10 tints dealt to the regions at random, with neighbouring regions avoiding tints that look alike (best of up to 200 random tries; on 10×10, which uses all ten tints, a near pair can occasionally still touch).
- **No repeats** per level until every base puzzle has been played (same rule as Sudoku).

### 4.4 Marking cells

- **Tap** a cell to cycle **empty → ✕ → ★ → empty**. ✕ means "no star here" (like pencil marks).
- **Drag** a finger across cells to put **✕ on many cells at once** (dragging only adds ✕ on empty cells; it never removes stars).
- **Auto-✕** (setting, **on** by default): placing a star puts ✕ on every cell that can no longer hold a star — the rest of its row, column and region and the 8 touching cells. It only follows the rules from *my* star, so in Paper mode it reveals nothing about whether the star is right. Removing the star takes back the ✕ marks it added (✕ I placed myself stay).
- **Erase** empties the cell touched last (it has a thin ring; decided at the Stage 6 mockups, §14.11).
- Keyboard on PC: arrow keys move the ring, **X** toggles ✕, **S** or **Enter** toggles ★, **Shift + arrows** puts ✕ on each empty cell the ring passes, **Backspace/Delete** erases, **Ctrl+Z** undoes, **H** hint, **Space** pauses. Mouse: click = tap, drag = drag (§14.11).

### 4.5 Modes

- **Paper** (default) and **Standard**, as in Sudoku (§3.3).
- **Paper:** no feedback. Stars has nothing printed on the board, so there is **no clash marking at all**. A full board (n stars placed) that is wrong → "Not solved yet — something is wrong somewhere" with **Keep going** / **Give up**. Mistakes are not tracked.
- **Standard:** a star in a wrong cell (compared with the solution) turns **red** and counts as a mistake; **3 mistakes → Lost**. ✕ marks are never mistakes (they're my notes). Undo doesn't remove a mistake; correct stars lock.

### 4.6 Shared with Sudoku (Stars and Duo)

- **Undo** and **Erase**.
- **Hints:** unlimited, counted; a hint places one correct star (Stars) or one correct symbol (Duo), working from the printed clues plus my *correct* placements. In Paper mode hints only go into **empty** cells. Hinted cells look different and are locked. **From Stage 9 hints explain the next step instead (§12 Stage 9, §14.14).**
- **Timer** and **Pause** (hides the board), **Give up** (shows the solution with my wrong cells marked), lifecycle and results **Won / Lost / Gave up** exactly as §3.5; starting a new game mid-game = **Gave up** (with confirm).
- **Win / Lost / Gave up screens** as §3.6 (best time, average, streak for that game + level + mode; "See statistics →").
- **One game in progress per game type**, saved after every move.
- **New game** screen per game: level list + Paper/Standard (Paper preselected, last choice remembered) + "What you need for this level →" link (Stars and Duo since Stage 8).

---

## 5. Duo

A **Binairo-style** (Takuzu) puzzle. Our own name and look; not LinkedIn's Tango.

### 5.1 Rules

- An n×n grid (n even). Fill every cell with one of **two symbols**.
- **No three of the same symbol in a row**, across or down.
- Every row and every column has **equally many of each symbol**.
- Some cell edges carry a clue: **=** (the two cells hold the same symbol) or **×** (different symbols).
- There is **no** "no two identical rows/columns" rule.
- Every puzzle has **exactly one solution** (given symbols + clues).

### 5.2 Difficulties and grid sizes

Four levels, graded by the hardest technique needed:

| # | Level | Grid |
|---|---|---|
| 1 | Easy | 6×6 |
| 2 | Medium | 6×6 (harder deductions) |
| 3 | Hard | 8×8 |
| 4 | Expert | 10×10 |

10×10 is the comfortable maximum for tapping on an iPhone.

**Techniques** (fixed when the grader was built in Stage 7, `src/duo/techniques.ts`; every technique gets a lesson in Stage 8). A level's puzzles need at least one technique from that level and nothing from a higher one; the solver always uses the easiest technique that makes progress:

| Level | Techniques introduced |
|---|---|
| 1 Easy (6×6) | **Pairs** — two of the same side by side → the other symbol on both ends. **Gaps** — same _ same → the other symbol in the middle. **Clues** — an = or × next to a filled cell → the cell on its other side follows. **Counting** — a row or column that already has half of one symbol → the rest get the other. |
| 2 Medium (6×6) | **Clue pairs** — a clue between two *empty* cells: an = pair next to a symbol (along the same line) must be the other symbol, or it would make three; and when counting a row or column, an × pair holds one of each and an = pair two of the same (only clue pairs that don't overlap another clue pair count). |
| 3 Hard (8×8) | **Line check** (the draft's "advanced counting") — try a symbol in an empty cell: if the rest of that row or column could no longer be filled in following the rules and its clues, the cell gets the other symbol. |
| 4 Expert (10×10) | **What if** — try a symbol in an empty cell and follow the Easy and Medium steps: if a rule breaks within **4 rounds** (one round = every easy step visible at that moment, all at once), the cell gets the other symbol. The solver picks the try that breaks fastest, so the chains stay short enough to follow in your head. |

- The grader uses **only these techniques**. The generator makes a puzzle with a few clues and as few printed symbols as keep the solution unique, grades it, and if it is harder than wanted puts printed symbols back one at a time until it grades exactly at the level (otherwise it is thrown away).
- Every bank puzzle grades at its level **in all 8 rotations/mirrors and with the symbols swapped**, so the reshuffled game is always the same level.
- Typical puzzle: Easy ≈ 5 printed symbols and 4–9 clues on 6×6, Medium ≈ 3, Hard (8×8, 6–12 clues) ≈ 6, Expert (10×10, 8–16 clues) ≈ 9.

### 5.3 Puzzle bank

- **1,500 puzzles per level**, generated and graded like the others, shipped in the app. Generator: `scripts/generate-duo.ts` (`npm run generate-duo`); checks: `npm run check-duo`. Easy and Medium (both 6×6) never share a puzzle. Bank format: §10.
- At game start a puzzle is **reshuffled**: rotated/mirrored (8 ways) and the two **symbols swapped** at random.
- **No repeats** per level until every base puzzle has been played.

### 5.4 Filling cells

- **Tap** a cell to cycle **empty → symbol 1 → symbol 2 → empty**. Printed (given) symbols can't be changed.
- The two symbols are **simple, clearly different shapes in design D's colours (ink and orange)** — **not a sun and a moon**: an **ink dot ●** (first symbol) and an **orange triangle ▲** (second), picked at the Stage 7 mockups (§14.12).
- **Erase** empties the cell touched last (thin ring), as in Stars.
- Keyboard on PC (Stage 7 mockups): arrow keys move the ring, **1** puts ● and **2** puts ▲ in the ringed cell (top row or numpad; the same key again empties it), **Enter** cycles like a tap, **Backspace/Delete** erases, **Ctrl+Z** undoes, **H** hint, **Space** pauses. Mouse: click = tap.

### 5.5 Modes

- **Paper** (default) and **Standard**, as in Sudoku (§3.3).
- **Paper:** no feedback, except a placement that breaks a rule **against what's printed on the board** is marked — e.g. it makes three in a row with printed symbols, or contradicts an = / × clue next to a printed symbol (the printed symbol or clue lights up). **A broken clue always lights up, also between two of my own symbols**, because the clue itself is printed (decided at the Stage 7 mockups, option B). Three in a row made only of my own symbols, or a row with too many of one symbol, shows nothing. Full but wrong board → "Not solved yet" with Keep going / Give up.
- **Standard:** a wrong symbol (compared with the solution) turns **red**, counts as a mistake; **3 mistakes → Lost**. Because a tap cycles ● → ▲, a symbol is **judged when I move on** (tap another cell, move the ring with the keys, press Erase/Hint/Undo/pause or the menu) or when the board is full, not while I'm still tapping that cell; so tapping through ● on the way to ▲ is never a mistake (decided while building Stage 7). Keyboard **1** / **2** are judged at once. A right symbol locks once judged. Undoing a symbol that hasn't been judged yet counts nothing.
- Everything else as §4.6.

## 5A. Mines

A **Minesweeper-style** game, added 2026-12-22 (grilled after Stage 9). Our own name and look (§1). Built in Stage 10, lessons in Stage 11.

### 5A.1 Rules

- A grid of closed cells; some hide a **mine**. Opening a safe cell shows a **number**: how many of its 8 neighbours are mines. A cell with 0 opens its neighbours automatically (and so on, the usual flood).
- Put a **flag** on a cell I think is a mine. A counter shows **mines left = mines − flags** (it can go negative).
- **Won** when every safe cell is open (flags are not needed to win).
- **No guessing, ever:** every field can be solved by logic alone from the first opened area.

### 5A.2 Sizes (no difficulty levels)

Mines has **no difficulty levels, only sizes** (decided 2026-12-22). The classic three:

| # | Size | Grid | Mines |
|---|---|---|---|
| 1 | Small | 9×9 | 10 |
| 2 | Medium | 16×16 | 40 |
| 3 | Large | 30×16 | 99 |

- The **New game** screen offers the three sizes (with grid and mine count, no level dots) and Paper / Standard. There is no "What you need for this level →" link.
- Best time, average, streaks and the Statistics filters are **per size** (and mode), in place of levels. Exact names and labels can be tuned at the Stage 10 mockups.

### 5A.3 How a field is made

Decided 2026-12-22: **a bank, and my first tap can be anywhere.**

- **Puzzle bank** like the other games (§10): a generator script on the dev machine makes about **1,500 fields per size**, each checked with the Mines technique solver (§5A.6). The bank ships in the app, works offline and follows the **no repeats** rule per size.
- Each field is stored with its **good start cells**: cells whose opening (the cell and its neighbours are never mines, so it opens an area) lets the solver open every safe cell **without guessing**.
- **The first tap can be anywhere.** Before it, the board is just closed cells. After it, the app picks an unplayed field for that size and a turn/mirror of it (Small and Medium: 8 ways; Large: 4, keeping its shape) in which **the tapped cell is a good start**, then opens from there. This is instant; nothing is built on the phone. The generator makes sure every cell of the board is a good start in enough fields, so a match is always found.
- The field as played is stored with the game, so Give up, the result screens and the backup can show it. The timer starts at the first tap.

### 5A.4 Input

- An **Open / Flag switch** under the board decides what a **tap** does; a **long-press** always does the other one.
- Tapping an **opened number** that already has exactly that many flags around it **opens its other closed neighbours** (the classic "chord").
- **Zoom:** pinch to zoom and drag to scroll on Medium and Large on the iPhone (Small fits without zoom). **Large is shown upright on the iPhone: 16 wide × 30 tall** (decided 2026-12-22), and 30 wide on the PC.
- Keyboard and mouse on PC: click = tap, **right-click = the other action** (like a long-press), clicking a number whose flags are complete = chord; arrow keys move a ring, **Enter / O** open (or chord), **F** flag, **Ctrl+Z** undo a flag, **H** hint, **Space** pause (decided at the Stage 10 mockups, §14.15).

### 5A.5 Modes

- **Paper** (default): **opening a mine ends the game at once as Lost** (classic; also when a chord opens a mine). Flags are never checked. The result screen shows all mines, with my wrong flags marked.
- **Standard:** opening a mine **shows it, counts as a mistake, and I play on**; a **wrong flag turns red** and counts as a mistake too; **3 mistakes → Lost**.
- (So in Mines, unlike the other games, Paper can end as Lost.)

### 5A.6 Techniques, hints and Learn

- A **technique solver** for Mines (`src/mines/solver.ts`), used to check that a field (from each good start cell) needs no guess, for the hints and for the lessons. **Final list** (Stage 10), easiest first:
  - **Count is full** — a number that already touches that many found mines (flags, or mines opened in Standard): its other closed neighbours are safe.
  - **All must be mines** — a number with exactly as many closed neighbours left as mines it still needs: they are all mines.
  - **Overlap** — two numbers (at most 2 cells apart) share closed cells. If B still needs as many more mines than A as B has cells A doesn't touch, those cells are all mines and A's own other cells are safe. This covers the 1-1 case (one number's closed cells all lie inside another's) and the 1-2 pattern.
  - **Mines left** — the mines still to find decide closed cells: none left (all safe), as many as closed cells (all mines), or numbers that don't share closed cells and need exactly the mines left between them (every other closed cell is safe).
  - **What if** — supposing a closed cell next to a number is a mine (or safe) leads, by the first three techniques, to a number with too many mines or too few cells left (or to a mine count that can't be right); so it's the other way round. Only one supposition at a time.
  The solver is not used to grade levels (there are none), only to guarantee "no guessing" and to explain.
- **Hints:** the **explaining hints** of Stage 9 from day one (nudge → Show why → Do it; mistakes first; every hint opened counts). "Do it" opens a safe cell or puts a flag; a flag placed by "Do it" gets the hinted look and is locked.
- **Learn:** Basics (rules, how Mines works in the app) in Stage 10; technique lessons in Stage 11. Techniques are listed in order from easiest, not by level. Until then the Mines hint card has no "Learn this technique →" and no level dots.

### 5A.7 Shared with the other games

- **Undo** takes back flags only (an opened cell can't be closed again). No Erase.
- **Timer** and **Pause** (hides the board), **Give up** (shows the field with my wrong flags marked), results **Won / Lost / Gave up** and result screens as §3.5–3.6 (best time, average, streak for that size + mode; "See statistics →"). Starting a new game mid-game = Gave up (with confirm). One game in progress, saved after every move.
- **Settings:** **no Mines group** (decided at the Stage 10 mockups, §14.15); a long-press always takes about 0.4 s. The Backup footnote and the Delete games sheet name Mines too.
- **Statistics:** Mines appears in the Overview with a **fourth game colour, soft orange** (chosen at the Stage 10 mockups, §14.15); its own page has **size tabs** instead of level tabs.
- **Start screen:** a fourth card, **Mines**, with a small picture of its field (§14.10 style).

---

## 6. Statistics

### 6.0 The Statistics page in Puzzles (from Stage 5)

Statistics is a **top-level page** (tab bar: Games · **Statistics** · Settings, §8). The game spaces have **no** Statistics tab.

1. **Game picker** at the top: **Overview** · Sudoku · Stars · Duo. Opens on **Overview**; "See statistics →" on a result screen opens it on that game.
2. **Overview** (compares the games):
   - **Totals:** games played and **time spent playing**, all games together.
   - **One row per game:** games played, win rate, total time played, best streak.
   - **One chart:** **games played per week, split by game** (three bars side by side per week), so I can see what I've been playing most.
   - Each game has one fixed colour wherever games are compared: **Sudoku = ink, Stars = orange, Duo = a soft middle grey** (`g3`, §14.2; decided at the Stage 5 mockups, colours option 1).
   - No combined numbers across games for times (times from different games aren't comparable).
3. **Choosing a game** shows the per-game view described below (filters, eight numbers, solve-time chart, history), for that game only. Level filter tabs follow the game (Sudoku 6 levels, Stars/Duo 4).
4. Stars and Duo show up in the Overview automatically once they exist (Stages 6–7).

The definitions and the per-game view below were written for Sudoku in Stage 3 and apply **to every game**. "Mistakes" only exist in Standard mode in all games.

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

**Decided at the Stage 3 mockups** (`design/stage3-mockups.html`, chart option A):
- The tab opens on the **level last chosen on the New game screen**, mode **All**, again after every newly finished game. Between games the filter you picked is kept while the app is open, but not stored (Statistics never writes to the database). (Refined while building.)
- Level tabs for levels with no games are shown in light grey.
- Number order, in pairs: Played / Wins, Win rate / Perfect wins, Best time (with the date it was set) / Average time (with "of n wins"), Current streak / Best streak. No value yet = "–". Win rate is rounded to a whole percent.
- **Chart:** every won game in the filter, oldest on the left, evenly spaced (one step per win, not per day), y axis = solve time in minutes (lower is faster). A faint dot per win and a bold line for the **average of the last 5 wins** (fewer at the start). With mode "All", Standard wins are filled dots and Paper wins hollow ones. The **best time** is the one orange dot, labelled "Best mm:ss". Tapping a dot shows its date and time. No wins in the filter → "No wins yet" placeholder.
- **History:** newest first, grouped by day (Today, Yesterday, "Wed 16 Dec"); each row: level · mode, time of day, hints ("No hints") and mistakes `n/3` (Standard only), solve time, result pill. Perfect wins say **Perfect** (orange text) instead of hints/mistakes. The 30 newest are shown; **Show all n games** loads the rest.
- **Empty states:** no finished games at all → a message and a **Start a game** button (opens Play), no filters. A filter with no games → filters stay, one line "No *Level* games yet". Games but no wins → numbers shown, times "–", chart placeholder.
- The win screen (§3.6) and the Statistics tab use **one shared stats module**, so their best time, average and streak always agree.

---

## 7. Learn

A tab for learning the rules and techniques, so I can get better.

**In Puzzles every game has its own Learn tab** (game space tab bar: Play · Learn, §8), in the same lesson format: Basics (rules + how this game works in the app), then techniques by level, each with a step-by-step example board and 2 practice positions, checked automatically against that game's solver. Sudoku's lessons (below) are from Stage 4. **Stars and Duo got their lessons in Stage 8**, one per technique in their graders' lists (§4.2, §5.2); how they look and how practice works for them was decided at the Stage 8 mockups (§14.13). The sections below describe Sudoku's Learn tab; Stars and Duo follow it with the additions in §14.13.

### 7.1 Contents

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

### 7.2 A technique page

1. **Plain explanation**: what to look for and why it works, in short beginner-friendly English.
2. **Step-by-step example board**: drawn with the app's own board component (follows light/dark). Tapping **Next / Back** highlights one thing at a time ("look at this row… these two cells can only be 3 or 7… so 3 and 7 can be removed here").
3. **Your turn**: **2 practice positions**. A prompt such as "Find the cell where the hidden single is"; I tap the cell (or the candidate to remove). The app says right or wrong and can **show the answer**.

### 7.3 Rules

- Example and practice positions are **hand-picked** (found with help of the solver, then checked by hand) and ship as part of the app's code.
- Practice is **separate from games**: not recorded, not in statistics, no effect on the no-repeat puzzle selection.
- **No progress tracking**: nothing about Learn is stored in the database or the backup.
- The **New game** screen has a small **"What you need for this level →"** link per difficulty, opening that level's techniques in Learn.
- Works offline like the rest of the app.

### 7.4 Decided at the Stage 4 mockups

From `design/stage4-mockups.html` (approved 2026-12-20, link option B):
- **Learn tab:** a short intro line, **Basics** (three pages: *The rules*, *How this app works*, *Good habits*), then **Techniques** with one small header per level (name + level dots + "n techniques") and a card listing only the techniques that level adds, each with a one-line description, in the grader's order. Pages open inside the Learn tab ("‹ Learn" back); the tab bar stays.
- **The rules** page steps through a board like a lesson (row, column, box, then "the starting numbers never change; one solution"). *How this app works* and *Good habits* are plain text.
- **Technique page:** title + level dots, a few sentences of explanation, a **Look for** line, then **Example**: the board, a step card ("Step n of m" + text) and **Back / dots / Next** (the last Next becomes **Start over**). Highlights: houses in a warm grey (a little stronger than `peer`: `#EBE4D6` / `#302D29`), key cells in `same` soft orange, key notes in `note-hl` orange, notes that come out in red and crossed, a placed answer number in orange. Extreme lessons also use a second colour (`#E2DCCF` / `#3D3A34`) and thin connecting lines. The walk-through text and highlights are built from what the solver found in that position, so they always match it.
- **Positions** are real solver states from the puzzle bank (values + notes as the solver has them at that moment) taken when the solver needed exactly that technique. Easy/Medium boards show **no notes** (candidates come from the numbers only); Hard and up show every note.
- **Your turn:** two practice positions (a **1 / 2** switch). Like the game: **tap a cell, then a number**. Easy/Medium: place the number. Hard and up: the pad offers only that cell's notes and tapping one removes it; the prompt says how many notes there are to find ("1 of 2 found"). A wrong tap explains why and changes nothing; a right one crosses the note out. **Show answer** lights up the pattern and what goes. When done: **Try again** and **Practice 2 →** / **Next: <technique> →**.
- **New game link (option B):** one line under the level list, "What you need for **<level>** →", following the chosen level. It opens Learn scrolled to that level's section, which flashes softly.
- **PC wide:** explanation and step card on the left, a large board on the right; ← → step through the example; digits work in practice.
- An automated check (`npm run check-lessons`, also run by `npm run build`) re-runs every example and practice position through the solver: the technique applies, no easier technique does, and the expected answer is exactly what the technique gives.

---

## 8. Screens

### 8.1 Structure (Puzzles, from Stage 5)

Two levels, like a building: the lobby has its own signs, each room has its own.

- **Top level** — bottom tab bar **Games · Statistics · Settings**.
  - **Games** (the start screen): big cards — **Sudoku, Stars, Duo** (and **Mines** from Stage 10) — each with a **small picture of that game's board** (Stage 5 mockups, direction C), the game's name, and **"Continue · Level · 4:12"** when that game has a game in progress. Nothing more on the cards.
  - **Statistics**: the shared page (§6.0).
  - **Settings**: shared (§8.3).
- **Game space** — tapping a card opens that game's own space with a bottom tab bar **Play · Learn** and a **"‹ Puzzles"** back button at the top.
  - **Play**: the game's home (Continue card + New game) → the game screen → result screens.
  - **Learn**: that game's lessons (§7).

### 8.2 Screens inside a game space (Sudoku as built; Stars and Duo follow the same pattern)

1. **Play (home)** — "Continue" card when a game is active (difficulty, mode, time so far); **New game**: pick difficulty and mode (Paper/Standard, last choice preselected), with a "What you need for this level →" link (Sudoku since Stage 4, Stars and Duo since Stage 8).
2. **Game** — board, timer/pause, mistakes counter (Standard only), hints count, controls (Sudoku: Undo, Erase, Notes, Hint; Stars/Duo: Undo, Erase, Hint), input (Sudoku: number pad 1–9 with counts; Stars/Duo: tapping cells, §4.4/§5.4), menu (Give up).
3. **Win / Lost / Gave up** — results as in §3.5–3.6 (with "See statistics →").
4. **Learn** — Basics and techniques by level; technique pages with step-by-step example and "Your turn" practice. See §7.

### 8.3 Shared screens

1. **Statistics** — see §6.
2. **Settings**
   - **General:** Theme (follow phone / light / dark, default follow phone), Show timer (on/off, default on; applies to all games)
   - **Sudoku:** Highlight same numbers (default on), Auto-remove notes (default on)
   - **Stars:** Auto-✕ (default on)
   - **Backup:** **Export**, **Import** (Merge or Replace all), date of last backup — **one file holds all three games** (§11)
   - **Delete games:** the confirmation asks **which game to delete: Sudoku, Stars, Duo or all** (§11)
3. **Install first** — shown instead of the app in a normal Safari tab on iPhone/iPad ("Install Puzzles"), with step-by-step install instructions.
4. **Import preview** — what a merge would do (new / updated / removed / unchanged games, settings) before confirming.

**Wide layout (Windows PC, ~900 px and wider):** board on the left, input and controls on the right (per game); the top level uses the width for cards side by side.

**Keyboard (PC), Sudoku:** digits 1–9 (top row **and numpad**) enter numbers, arrow keys move, **N** toggles notes, **Backspace/Delete** erases, **Ctrl+Z** undoes, **H** hint (from Stage 9; the hint card's keys in §14.14), **Space** pauses/continues. **Stars** (Stage 6 mockups): see §4.4. **Duo** (Stage 7 mockups): see §5.4.

---

## 9. Data model (Dexie, database `puzzles`)

**From Stage 5:** a **fresh database named `puzzles`**, version 1, designed for three games (one-time exception, §2). The Sudoku-only app's database (`sudoku`) is not read or migrated; on the PC (same web origin) it is simply left alone. The tables below are the Sudoku-only design with the changes for three games marked **[Puzzles]**; the exact encoding of Stars and Duo puzzles/states is fixed in Stages 6–7, but the tables and fields that hold them exist from Stage 5 so those stages add code, not schema.

All access goes through one repository module (`src/data/repo.ts`); the rest of the app never touches Dexie directly.

### `games` — finished games (in backup)

| Field | Type | Notes |
|---|---|---|
| `id` | string (UUID) | primary key |
| `game` | `'sudoku' \| 'stars' \| 'duo' \| 'mines'` | **[Puzzles]** which game (`'mines'` from Stage 10) |
| `difficulty` | 1–6 (Sudoku) / 1–4 (Stars, Duo) / 1–3 = size (Mines: Small, Medium, Large) | |
| `mode` | `'paper' \| 'standard'` | |
| `basePuzzleId` | string | which bank puzzle it came from (for no-repeats); **[Puzzles]** prefixed with the game, e.g. `"sudoku-4-123"`, `"stars-2-17"` |
| `size` | number | **[Puzzles]** grid size (9 for Sudoku; 7–10 Stars; 6–10 Duo; Mines: the width, 9 / 16 / 30) |
| `givens` | string | the shuffled puzzle as played. Sudoku: 81 chars, `0` = empty. **[Puzzles]** Stars: the region map, n² letters `a`–`j` row by row; the letter is also the region's tint (a = tint 1 … j = tint 10). Duo (Stage 7): n² characters, one per cell, from `.abcdefghijklmnopqrstuvwxyz` with code = given·9 + right·3 + down (given 0 none / 1 ● / 2 ▲; right/down = the clue on the cell's right/bottom edge, 0 none / 1 = / 2 ×), so `.` is an empty cell with no clue. Mines (Stage 10): the field as played, w × h of `0` / `1` (= mine) row by row, Large 30 wide (also when it was drawn upright) |
| `solution` | string | Sudoku: 81 chars. Stars: n digits, the star's column in each row; Duo: n² chars, `1` ● / `2` ▲; Mines: the start cell (the first tap), as a number |
| `result` | `'won' \| 'lost' \| 'gaveUp'` | |
| `startedAt` | ISO date-time | |
| `finishedAt` | ISO date-time | |
| `durationMs` | number | active play time (pauses excluded) |
| `mistakes` | number \| null | null in Paper mode |
| `hints` | number | |
| `retryOf` | string \| null | id of the game this was a "Try again" of |
| `updatedAt` | ISO date-time | for merge |
| `deleted` | boolean | deleted marker (no delete UI planned yet) |

Indexes: `id, game, [game+difficulty], mode, result, finishedAt, basePuzzleId, updatedAt`.

### `activeGame` — the game in progress (device-only, **not** in backup)

**[Puzzles]** **One record per game**, `id = 'sudoku' | 'stars' | 'duo' | 'mines'` (so each game keeps its own game in progress). **Mines** (Stage 10): `cells` w × h chars `0` closed / `1` open / `2` flag / `3` an opened mine, plus hinted (flags placed by a hint), mistakes, hints and history (flags only; per cell its state before the move). Before the first tap there is no field yet: `givens`, `solution` and `basePuzzleId` are empty; such a game is never recorded (starting another or giving up just drops it). Same fields for every game, with game-specific state (Sudoku below; **Stars** (Stage 6): `marks` n² chars `0` empty / `1` ✕ / `2` ★, `auto` = the cells whose ✕ came from Auto-✕, plus hinted, mistakes, hints and history, where each undo step stores per cell its mark and whether that ✕ was automatic; **Duo** (Stage 7): `values` n² chars `0` empty / `1` ● / `2` ▲ (printed and hinted symbols included), `pending` = the cell changed last and not judged yet in Standard (null in Paper, §5.5), plus hinted, mistakes, hints and history (per cell its value before the move)). Sudoku record: gameId (the id it will get in `games`), difficulty, mode, basePuzzleId, givens, solution, current values (81), notes (81 small sets), hinted cells, mistakes, hints, elapsedMs, startedAt, undo history, retryOf, updatedAt. Written after every move (and every few seconds while the timer runs).

### `settings` (in backup)

Single record `id = 'settings'`: theme, showTimer, **Sudoku:** highlightSameNumbers, autoRemoveNotes; **[Puzzles] Stars:** autoX; **last choices per game:** lastDifficulty and lastMode for each of sudoku / stars / duo / mines; updatedAt. (A backup from before a game existed has no choice for it; import keeps the default.)

### `meta` — device-only

Key/value: `lastBackupAt`, etc.

### Upgrade rule

Schema changes only via new `db.version(n).stores(...).upgrade(...)` steps that keep existing data. Never delete or recreate the database. (Applies to `puzzles` from its first install; the move from `sudoku` to `puzzles` was the one-time exception in §2.)

---

## 10. Puzzle bank format

- **[Puzzles]** One folder per game: `src/puzzles/sudoku/`, `src/puzzles/stars/`, `src/puzzles/duo/` (and `src/puzzles/mines/` from Stage 10, one file per size, each field with its good start cells), one file per level. `basePuzzleId` = `"<game>-<level>-<line number>"`. Each game has its own generator + grader script (Stars in Stage 6, Duo in Stage 7); the line formats are written here (Duo's in Stage 7).
- **Stars** (Stage 6): `src/puzzles/stars/<level>.txt`, levels 1–4 (Easy 7×7 … Expert 10×10), 1,500 lines each. One puzzle per line: the **region map**, n² letters `a`–`j` row by row, in order of first appearance (cell 0 is always `a`). No solution in the file: the app works it out at game start. `basePuzzleId` = `"stars-<level>-<line number>"`. Generated by `scripts/generate-stars.ts` (append-only; no puzzle twice, also not as a rotation or mirror of another). `npm run check-stars` re-checks the engine and a sample of the bank. Same rules for all: append-only files, uniqueness verified, graded by technique, solver reused for hints and lessons, loaded per level when needed and precached for offline use. The Sudoku notes below still apply (paths move into `sudoku/`).
- **Duo** (Stage 7): `src/puzzles/duo/<level>.txt`, levels 1–4 (Easy 6×6, Medium 6×6, Hard 8×8, Expert 10×10), 1,500 lines each. One puzzle per line in the `givens` encoding of §9 (n² characters: printed symbols and clues). No solution in the file: the app works it out at game start. `basePuzzleId` = `"duo-<level>-<line number>"`. Generated by `scripts/generate-duo.ts` (append-only; no puzzle twice, also not as a rotation, mirror or symbol swap of another). `npm run check-duo` re-checks the engine and a sample of the bank.
- **Mines** (Stage 10): `src/puzzles/mines/<size>.txt`, sizes 1–3 (Small 9×9 / 10, Medium 16×16 / 40, Large 30×16 / 99), 1,500 lines each. One field per line: `<mines> <starts>`. `<mines>` = the mine map, 6 cells per character in base64url (`A–Z a–z 0–9 - _`, the first cell is the highest bit), row by row; `<starts>` = one cell per good start area, 2 base-36 characters each (`00`–`zz`): every cell of the 0-area that cell lies in is a good start. `basePuzzleId` = `"mines-<size>-<line number>"`. Generated by `scripts/generate-mines.ts` (append-only; no field twice, also not turned or mirrored): random mines, then every 0-area that doesn't open more than half the safe cells at once is tried as a start with the technique solver; a field is kept if at least one area clears it with no guess. In the first bank every cell of every size is a good start in hundreds of fields (Small ≥ 664, Medium ≥ 2,064, Large ≥ 398, counting turns and mirrors). `npm run check-mines` re-checks every line and plays sample games to the end by hints.
- Sudoku: `src/puzzles/<level>.txt`: one base puzzle per line, 81 characters, `0` = empty; `basePuzzleId` = `"<level>-<line number>"` (1-based), e.g. `"4-123"`. The files are **append-only**: never reorder or delete lines once the app is in use, or the no-repeat history breaks.
- Generated by `scripts/generate-puzzles.ts`, which also verifies uniqueness and grades each puzzle with the technique solver. The same solver/grader code is reused in the app for hints.
- Each level's file is loaded only when needed and precached by the service worker for offline use.

---

## 11. Backup & import

**[Puzzles] changes (from Stage 5):**
- **One backup file holds all three games** (every game record carries its `game` field) plus the shared settings. File name `puzzles-YYYY-MM-DD.backup.json`, `"app": "puzzles"`, `"formatVersion": 1` (a fresh format; the rules below about newer/older versions apply from here).
- **Old Sudoku-app backups (`"app": "sudoku"`) are not read** — they get "Can't read this file" (decided 2026-12-20; nothing needed to be kept).
- Each device keeps its own games in progress (one per game); none are in the backup.
- **Delete all games → "Delete games":** the confirmation asks **which game: Sudoku, Stars, Duo or all**. Only that game's finished games get deleted markers and only that game's game in progress is cleared; the no-repeat selection for that game starts fresh. Settings are kept.
- Merge, Replace all, the preview and the error messages work as below, across all games at once.

The rest of this section was written for the Sudoku-only app and still applies:

- **Export:** builds a JSON file (Sudoku-only app: `sudoku-YYYY-MM-DD.backup.json`; Puzzles: see above) and opens the **share sheet** (Web Share API) → save to iCloud Drive. On desktop it falls back to a normal download. Records `lastBackupAt`.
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
- **Import → Merge:** per record, the one with the newest `updatedAt` wins. A preview shows counts before confirming: **new** (in the file, not on this device), **updated** (the file's copy is newer), **removed** (deleted on the other device, i.e. the file's newer copy is a deleted marker) and **unchanged** (same, or this device's copy is newer), plus whether the file's settings or this device's are kept. If nothing would change, the preview says so and only offers Done. (The "removed" count was added at the Stage 2 mockups.)
- **Import → Replace all:** replaces all games and settings with the file's (asks for confirmation, with an "Export a backup first" button, like Delete all games). The active game is untouched. Games on this device that are not in the file are **not hard-deleted**: they get `deleted: true` and a new `updatedAt`, so a later merge of an older backup can't bring them back. (Decided at the Stage 2 mockups.)
- **Before anything is imported** the file is checked (it must be a backup of this app — Puzzles from Stage 5 — with valid games). An unreadable file gets "Can't read this file"; a newer `formatVersion` gets "This backup is too new" (update the app first). In both cases nothing changes.
- Older `formatVersion` files are upgraded on import; newer unknown versions are refused with a clear message.
- **Delete all games** (Settings, Stage 2): a reset on this device. Asks for confirmation, with an "Export a backup first" button next to it. Every finished game gets `deleted: true` and a new `updatedAt` (deleted markers, not hard deletes, so a later merge import of an old backup doesn't bring them back; the new `updatedAt` is always later than the game's own, even if another device's clock ran fast — same for Replace all); any game in progress is cleared. Settings are kept. Statistics then start from zero. The no-repeat puzzle selection ignores deleted games, so the whole bank becomes fresh again.
- **Export on iPhone** uses the share sheet; `lastBackupAt` is recorded only when the share finishes (cancelling records nothing), then a short "Backup saved" note shows. **On the PC** (no touch screen) Export downloads the file straight to Downloads.
- **No reminder banner.** Settings shows the date of the last backup. (Losing some statistics isn't a big deal.)

---

## 12. Delivery stages

Stages 1–4 built the Sudoku-only app (all done, live at `/sudoku_app/` until the Stage 5 rename). Stages 5–8 turn it into Puzzles, Stage 9 adds explaining hints to all three games, Stages 10–11 add a fourth game, Mines, and Stage 12 collects later ideas. Every stage starts with mockups, then the build.

### Stage 1 — Play
- Project setup (Vite, React, TS, Dexie, PWA, `.gitignore`, GitHub Actions → Pages, `CHANGELOG.md`).
- Puzzle generator + graded bank for all 6 levels; shuffling; no-repeat selection.
- Game screen with both modes and all controls in §3.4; auto-save; pause; lifecycle and result screens.
- Play home, Install-first screen.
- Settings tab with the game toggles only: highlight same numbers, auto-remove notes, show timer, theme.
- The **full database layout from §9** (so Stage 2 adds code, not schema changes). Every finished game recorded; simple finished-games list in the Statistics tab.
- Wide layout + keyboard/numpad on PC.
- No backup yet: games played in Stage 1 have no backup until Stage 2 ships (accepted; losing some statistics isn't a big deal).
- **Done when:** verified in the browser pane, `npm run build` passes, deployed, installed on the iPhone.

### Stage 2 — Settings & backup
- Backup section in Settings per §11: Export via share sheet (download fallback on PC), last backup date.
- Import: Merge (newest wins per record) with the Import preview screen, and Replace all with confirmation; format version checks.
- **Delete all games** in Settings per §11 (deleted markers + clears the active game, with confirmation and a backup-first button).
- Test the round trip: export on one device, merge/replace on another (iPhone ↔ PC), including a merge after Delete all games.

### Stage 3 — Statistics
- Full Statistics tab per §6 (filters, number cards, chart, history list). Uses games recorded since Stage 1.

### Stage 4 — Learn
- Learn tab per §7: Basics, ~18 technique pages with step-by-step example boards and 2 practice positions each, "What you need for this level →" links on New game.
- Mockups for the lesson pages first, then the build.

### Stage 5 — Puzzles shell
- Mockups first: start screen (Games cards), game space navigation (Play · Learn, "‹ Puzzles"), the Statistics page with game picker + Overview, the reorganised Settings (incl. the "which game" delete sheet), new app icon and Install-first screen.
- **Rename the repo** `sudoku_app` → `puzzle_app` (a one-time GitHub setting: ask first) **in the same step** as changing Vite `base` to `/puzzle_app/`, the manifest/app name to "Puzzles" and the deploy; check the new address works. **Done first, before the mockups (decided 2026-12-20)**: the Sudoku app runs at the new address under the name "Puzzles" until the build; games played there in between are not kept (fresh database, §2).
- The **fresh `puzzles` database** (§9) with every table and field for three games, and the new backup format (§11) incl. "Delete games" per game.
- Top level (Games · Statistics · Settings) and game spaces (Play · Learn); **Sudoku moved into its space, otherwise unchanged** (Play, game, results, Learn).
- Statistics page with game picker and **Overview** (§6.0) — at first only Sudoku; result screens get "See statistics →".
- Stars and Duo cards can show "Coming soon" until their stages.
- **Done when:** verified in the browser pane, `npm run build` passes, deployed at the new address, **old icon deleted and Puzzles installed on the iPhone** (walk me through it), and on the PC.

### Stage 6 — Stars
- Mockups first (board with region tints + thick borders, ✕ and ★, drag-marking, auto-✕, Standard red star, Paper "Not solved yet", result screens, PC layout + keyboard).
- Generator + technique grader (final technique list → §4.2), 1,500 puzzles per level, reshuffling, no repeats.
- Play: both modes, marking, auto-✕, undo/erase/hints/timer/pause/give up, results; recorded games; appears in Statistics (overview + per-game view).
- Learn tab: rules (Basics) + "Lessons coming later".

### Stage 7 — Duo
- Mockups first (the two symbols — not sun/moon —, = and × clues, Paper clash with printed symbols/clues, Standard red, PC layout + keyboard); then redraw Duo's start-screen picture and the Duo tile in the app icon with the chosen symbol (§14.10).
- Generator + technique grader (final list → §5.2), 1,500 puzzles per level, reshuffling (incl. symbol swap), no repeats.
- Play, results, statistics and Learn Basics as for Stars.

### Stage 8 — Lessons for Stars and Duo
- Mockups first; then Learn per §7 for both games: technique pages with step-by-step example boards and 2 practice positions each, checked automatically against each game's solver; "What you need for this level →" links on their New game screens.
- Mockups approved 2026-12-21 (§14.13): Stars highlights **B · spotlight**, Duo answering **A · cell, then symbol**.
- **Built 2026-12-21:** 6 Stars and 7 Duo lessons, each with an example and 2 practice positions, all re-checked by `npm run check-lessons`; the New game links for both games.

### Stage 9 — Explaining hints (all three games)

Decided 2026-12-21 (grilled after Stage 7; first raised for Stars, whose hint today just places a missing star). Today's hints (§3.4, §4.6) only give an answer; from Stage 9 a hint in **Sudoku, Stars and Duo** shows **how to get to the next step and why**, using the same technique solver that grades the puzzles and builds the lessons. Our own design (not a copy of LinkedIn's or any other app's hints). Mockups first, then the build.

- **Two levels per hint:**
  1. **Nudge** (the first tap on Hint): only *where to look*. The board lights up the rows, columns, boxes or regions that make the pattern, with one short line, e.g. "Look at the green region." Nothing is placed or ruled out yet.
  2. **Show why** (a button on the nudge): the full explanation in plain words, e.g. "The green region only has free cells in row 4, so its star must be in row 4. That rules out the rest of row 4." The cells the step affects are marked (cells to rule out, or the cell that gets a star / number / symbol).
- **Do it** (a button on the explanation): the app makes the move for you (puts the ✕ marks, places the star / number / symbol, or removes the Sudoku notes). Or close the hint and make the move yourself.
- **The step shown** is the next step the technique solver finds from **my board as it is** (my correct stars / numbers / symbols and my ✕ marks or notes), always the easiest technique that makes progress. A step may only rule cells out; that is fine and often the point. The selected / ringed cell is preferred when a step can be found for it (as today).
- **Mistakes first:** if my board has a mistake (a wrong star / number / symbol, a ✕ on a cell that needs a star, a Sudoku note that removed the right number), the hint says **"Something here is wrong"** and marks the wrong cell, so I can fix it before going on. In Paper mode this reveals a mistake, but only when I ask for a hint.
- **Counting:** every tap on Hint counts as **one hint**, also if I only looked at the nudge. Opening "Show why" or "Do it" for the same hint doesn't count again. (So a perfect win still means no hint opened.)
- **Look of "Do it" moves:** stars, numbers and symbols placed by "Do it" get today's **hinted look** (small orange dot) and are **locked** (can't be changed or undone). ✕ marks and removed notes from "Do it" look like my own. Moves I make myself after reading a hint are just my own.
- **"Learn this technique →"** under the explanation opens that technique's Learn page (Sudoku since Stage 4, Stars and Duo from Stage 8); the game pauses until I come back.
- The text and highlights are built from what the solver found, so they always match the board (same rule as the lesson walk-throughs, §7.4).
- Layout, colours and where the hint card sits (under the board, in place of the controls, or as a sheet) are decided at the Stage 9 mockups.
- **Built 2026-12-22:** explaining hints in all three games (`src/hints/` works out the step from each game's technique solver and reuses the lesson walk-throughs; `src/ui/HintCard.tsx` is the card). `npm run check-hints` plays a sample of bank puzzles of every level to the end using only hints, with planted mistakes. No data change.
- Mockups approved 2026-12-22 (§14.14): the card sits **B · in place of the controls**, Show why reads **B · step by step**, and a Sudoku step on cells without notes uses **A · Do it writes notes only where the step changes something**.

### Stage 10 — Mines
- Mockups first: the start screen with four cards, the Mines board in design D (closed / open / number / flag / mine cells, zoom and scrolling on Medium and Large, Large upright on the phone), the Open / Flag switch and long-press, Paper loss and Standard mistakes, result screens, New game with sizes, the fourth game colour, Settings (if any), PC layout + keyboard/mouse.
- The Mines technique solver (final list → §5A.6) and the generator: **1,500 fields per size**, each with its good start cells, **no guessing ever**; first tap anywhere, matched to a field at game start (§5A.3); no repeats per size.
- Play: both modes, chord, flags, undo, timer, pause, give up, results; recorded games (`game: 'mines'`, `difficulty` = size); appears in Statistics (overview + per-size page) and in backups (import accepts Mines games).
- **Explaining hints** from day one (Stage 9 system).
- Learn tab: rules (Basics) + "Lessons coming later".
- A data-layer change (a fourth game in games, active game and backups): **ask for a fresh iPhone backup before pushing** (§13).
- **Built 2026-12-22:** `src/mines/` (field and bank line format, solver, rules, new game), `src/puzzles/mines/` (1,500 fields per size, 254 KB in all), `src/screens/MinesGame.tsx`, `src/ui/MinesBoard.tsx` (zoom, scroll, hold), `src/hints/mines.ts` (explaining hints; `buildMinesSteps` is meant for the Stage 11 lessons too), `src/screens/MinesLearn.tsx`; Results, Statistics, Play home, the start screen, backups and the app icon know Mines. `npm run check-mines` passes (every field from every good start, and games played to the end by hints). The first tap picks a field among the least-played ones that, turned or mirrored, has a good start exactly there.
- Mockups approved 2026-12-22 (§14.15): cells **B · shaded grid**, numbers in **B's quiet colours at A's weight**, switch **A · Open | Flag pill**, Mines' colour **A · soft orange**, Settings **A · no Mines group**.

### Stage 11 — Lessons for Mines
- Mockups first; then Learn per §7 for Mines: one lesson per technique (listed from easiest, no levels) with a step-by-step example board and 2 practice positions, checked automatically against the Mines solver; the Stage 9 hint "Learn this technique →" links to them.

### Stage 12 — Later ideas (not promised)
- Daily puzzle (for any of the games).
- Two-stars-per-region Stars.
- Anything else that comes up.

---

## 13. Process & working rules

- One chat per step: grill → `SPEC.md`; mockups (`design/mockups.html`, 2–3 directions, iPhone size, light + dark, sample data) → **Visual design** section; build stage; later stages = mockups first, then build.
- `SPEC.md` is the source of truth; update it when decisions change.
- Ask before committing. **Every commit is pushed right away** (decided 2026-12-18). **Pushing deploys straight to the phone**, so only commit app changes after `npm run build` passes and the change is verified in the browser pane.
- Exceptions that still need a stop and a question:
  - **Data-layer changes:** before pushing, ask for a fresh backup export on the iPhone first.
  - **One-time GitHub settings** (e.g. enabling Pages, **renaming the repo** in Stage 5): ask once.
  - (Stage 5's move to the fresh `puzzles` database needs no backup first — nothing is kept, decided 2026-12-20. From Puzzles' first install the backup-first rule applies again.)
- Commits use the GitHub account `rakso8` and its private email, never the LiU address (set in this repo's local git config).
- A `CHANGELOG.md` entry with every commit.
- Explain technical things plainly, with analogies; give a clear recommendation when asked.

---

## 14. Visual design

Chosen 2026-12-18 from `design/mockups.html` → option **D · Mix** (the reference for every screen in light and dark). In short: **graphite style** (ink black on paper, one orange accent, thin numbers, solid selected cell) + **a classic fine-line board on a rounded card** + **a warm paper background**. Calm, minimal, Apple-like.

### 14.1 Principles

- **Ink and paper, one accent.** Almost everything is warm black, warm greys and off-white. **Orange** is rare and always means something: same-number highlight, notes matching the selected number, hint dot, Notes-on badge, switches, "New best time!", the Continue button, the active-tab dot.
- **Red only for problems:** clashes (Paper) and wrong numbers (Standard).
- Follows the phone's light/dark setting by default (Settings can force one). Dark mode is warm near-black, not pure black.
- System font only; no web fonts (works offline, looks native).

### 14.2 Colour tokens

| Token | Light | Dark | Used for |
|---|---|---|---|
| `bg` | `#F6F3EC` | `#191816` | page background (warm paper) |
| `card` | `#FFFDF8` | `#23211E` | board cells, cards, number keys, selected list row |
| `chip` | `#ECE7DC` | `#2D2B27` | control circles, segmented track, secondary button, "Gave up" pill |
| `text` (ink) | `#141311` | `#F2EEE6` | text, given numbers, primary button, selected cell |
| `text2` | `#857F73` | `#9C968A` | secondary text, labels |
| `text3` | `#BDB6A8` | `#5F5A52` | counts on number keys, empty level dots |
| `sep` | `#E6E0D3` | `#34312C` | hairlines |
| `accent` (orange) | `#FF6A00` | `#FF8A33` | see 14.1 |
| `grid-thick` | `#A9A396` | `#6A655C` | 3×3 box lines |
| `grid-thin` | `#E8E3D8` | `#34312C` | cell lines |
| `peer` | `#F3EEE4` | `#2A2824` | selected cell's row, column, box |
| `same` | `#FCDCC0` | `#4E2F16` | other cells with the selected number (soft orange) |
| `sel` / `sel-fg` | `#141311` / `#FFFDF8` | `#F2EEE6` / `#141311` | selected cell (solid, inverted) |
| `user` | `#5E5A53` | `#ABA597` | my numbers |
| `note` / `note-hl` | `#9A9488` / `#E85F00` | `#807A6F` / `#FF8A33` | pencil marks / pencil mark equal to the selected number |
| `wrong` | `#E0362C` | `#FF5A4F` | wrong number (Standard), mistakes counter |
| `wrong-on-sel` | `#FF8A80` | `#D42D24` | wrong number while its cell is selected |
| `clash-bg` / `clash-fg` | `#F5C9C4` / `#CC2F25` | `#5C1D19` / `#FF7B6E` | given number that my number clashes with (Paper) |
| `hint` / `hint-dot` | `#9A9488` / `#FF6A00` | `#807A6F` / `#FF8A33` | hinted number / its corner dot |
| `toggle-off` | `#E3DDD0` | `#3A3732` | switch off (on = `accent`) |
| `bar` | `rgba(246,243,236,.86)` | `rgba(25,24,22,.84)` | translucent tab bar (blur 20px, saturate 180%) |
| `new-best` bg / fg | `#FFEBDA` / `#C24C00` | `#3E2612` / `#FFA05C` | "New best time!" badge |
| `g3` | `#B5AEA1` | `#7D776D` | soft middle grey: Duo's colour where games are compared (Stage 5) |
| `lost` bg / fg | `#F8DCD6` / `#B82A21` | `#4B2520` / `#FF7B6E` | "Lost" pill (Won pill = ink, inverted) |

### 14.3 Typography

- **Font:** system UI (SF Pro on iPhone/Mac; Segoe UI on Windows). Digits always **lining + tabular** (`font-variant-numeric: lining-nums tabular-nums`) so times and counts don't jump.
- Large screen titles: **32 px, weight 600, tracking −0.025em**.
- Section headers: 20 px, 600, ink (not small caps).
- List rows: 17 px; secondary lines and footnotes 13 px in `text2`.
- **Board numbers 25 px: given = weight 600 ink, mine = weight 300 `user` grey** (told apart by weight and colour).
- Notes: 10 px, weight 500, in a 3×3 mini-grid per cell (1 top-left … 9 bottom-right).
- Timer: 22 px, weight 300, no background. Win-screen time: 64 px, weight 300, tracking −0.03em.
- Number keys: 27 px, weight 300; remaining count 10.5 px in `text3` below.

### 14.4 Board

- Full width minus **12 px** each side (≈369 px on a 393 px iPhone), square.
- A **rounded card (14 px corners)** with a soft shadow in light mode (`0 1px 2px` + `0 4px 14px −6px`, warm-tinted), no shadow in dark.
- **2 px** box lines (`grid-thick`), **1 px** cell lines (`grid-thin`), no extra outer border (the card edge is the border).
- **PC wide layout (≥ ~900 px):** board ≈620 px on the left; on the right the title + timer, a **3×3 number pad** (keys 88 px tall), the controls, and a one-line keyboard hint.

### 14.5 Cell states (priority top → bottom when several apply)

| State | Look |
|---|---|
| Selected | solid `sel` fill, number in `sel-fg` |
| Clash (Paper) | the **given** number lights up: `clash-bg` fill, `clash-fg` number |
| Wrong (Standard) | number in `wrong` (red), stays until changed |
| Same number | `same` soft orange fill (setting "Highlight same numbers") |
| Row / column / box of selection | `peer` warm grey fill |
| Given | ink, weight 600 |
| Mine | `user` grey, weight 300 |
| Hinted | `hint` grey number + 5 px orange dot in the top-right corner; locked |
| Notes | small `note` digits; the selected number's digit in `note-hl` orange, bold |

### 14.6 Components

- **Order under the board (iPhone):** number pad first, right under the board, then the controls (changed 2026-12-18 after use on the phone, so the thumb travels less between a cell and its number). The board is centred in the space between the top bar and the number pad.
- **Number pad (iPhone):** one row of 9 **pill keys** (66 px tall, 5 px gaps, `card` fill, hairline shadow in light). When all nine of a number are placed, its key disappears but **its slot stays empty** so the other keys don't move.
- **Controls:** Undo, Erase, Notes, Hint as **52 px circles** (`chip` fill, ink icon) with an 11.5 px label below. Notes on = inverted circle + small orange **ON** badge, and the digits on all number pad keys turn `note-hl` orange until Notes is off again (added 2026-12-22; the small counts stay grey).
- **Game top bar:** "‹ Play" back on the left, "Difficulty · Mode" centred, a round "⋯" menu (Give up) on the right. Below: Hints (left), timer with pause icon (centre, tap to pause), Mistakes `n/3` in red (right, Standard only).
- **Paused:** the board is replaced by a `card` square with a large round play button, "Paused" and "Difficulty · Mode · time"; controls and pad dimmed to ~30 %.
- **Buttons:** pill-shaped, 52 px tall. Primary = ink fill, paper text (inverted in dark). Secondary = `chip` fill, ink text.
- **Continue card (Play home):** inverted (ink card, paper text), 24 px corners, orange "CONTINUE" label, orange round play button.
- **Difficulty list:** no separators; each row shows the name and six small round level dots (orange up to that level); the chosen row gets a `card` fill (14 px corners) and an orange check.
- **Segmented control** (Paper/Standard, Theme): pill track in `chip`, selected option = ink pill with paper text.
- **Switches:** iOS-style, orange when on.
- **Settings/Statistics groups:** `card` blocks with 20 px corners, no separators between rows.
- **Settings order (Stage 2, `design/stage2-mockups.html`):** Game, Appearance, **Backup** (Export backup ⇪, Import backup ⇩, Last backup "Never" / "Today, 21:40"; action rows weight 500 with a grey icon on the right), **Reset** (a single red "Delete all games" row with a bin icon, alone in its group), About.
- **Toast:** a short ink pill at the top with an orange check ("Backup saved", "Merged…"), fades after ~2 s.
- **Confirmation sheets** (Replace all, Delete all games): a red-tint round icon, title, plain explanation with the counts in bold, then "Export a backup first" (secondary; turns into a greyed "✓ Backup saved" after exporting), the red action button, and a plain Cancel link. Error sheets (can't read / too new) use a grey round icon and a single OK.
- **Import choice sheet:** the file (name, export date, number of games), then two big option cards: **Merge** with an orange "RECOMMENDED" tag, and **Replace all**; Cancel link. **Merge preview** is a full screen ("‹ Settings" back) with the file, a Games card (New / Updated / Removed / Unchanged, counts in thin numbers, zero in light grey), a Settings card, and Merge (primary) + Cancel.
- **Result pills (Statistics):** Won = ink pill; Lost = red tint; Gave up = `chip`.
- **Statistics (Stage 3, `design/stage3-mockups.html`):** two segmented controls (levels at 13 px, then modes), a `card` with the eight numbers in a 2-column grid (label 13 px `text2`, value 26 px weight 300, small `text2` line under Best/Average time), the chart `card` ("Solve times" + legend; grid lines `sep`, labels 11 px `text2`, dots `text2`, average line `text` 2.25 px, best dot `accent`, best label `new-best` fg), then "History" with 13 px day labels above `card` groups. **PC wide:** both filters on one line, numbers 4 × 2, a taller chart on the left and the history in a 400 px column on the right.
- **Learn (Stage 4, `design/stage4-mockups.html`):** see §7.4. Lesson rows = 17 px title + 13 px `text2` line + grey chevron in `card` groups; level headers 17 px 600 with level dots. Step card and feedback box = `card`, 16 px corners. Feedback icons: neutral `chip` "?", right = ink circle with orange check, wrong = `lost` tint ✕, all found = `new-best` tint with an orange check. Practice pad = 9 pill keys (52 px), keys a cell can't use faded.
- **Win screen:** ink check circle, "Solved", "Difficulty · Mode", big time, orange "★ New best time!" pill + "Previous best", a 2×2 card (Average time, Win streak, Hints used, Mistakes — Standard only), then New game (primary) and Home (secondary).
- **Tab bar:** translucent `bar` material with a hairline top edge, content scrolls under it; icons 25 px + 10 px labels; active tab = ink with a small orange dot below.
- **Install first:** app icon (ink square, 3×3 grid, orange centre cell), "Install Sudoku" (Puzzles: see 14.9), four numbered steps (Share → Add to Home Screen → keep "Open as Web App" on → open from Home Screen), a short "why"; the Share icon in step 1 gets a soft pulsing ring. Adding `?install` to the address shows this screen anywhere (for testing).
- **Lost screen** (not in the mockups): red-tint round ✕, "Game over", "Difficulty · Mode", a short line, a card with Time and Hints used, then Try again (primary), New game (secondary) and a plain Home link. The solution is **not** shown, so Try again stays fair.
- **Gave up screen** (not in the mockups): "Solution", "Difficulty · Mode · Gave up · time", the solved board: my wrong numbers replaced by the right ones on a red tint, cells I hadn't filled in light grey, a one-line legend, then New game and Home.

### 14.7 Spacing & shape

- Screen side margin 16 px for cards/buttons, 12 px for board and pad, 20 px for titles.
- Corner radii: board 14, list rows 14, cards 20, Continue card 24, buttons/keys/segments fully round.
- Touch targets ≥ 44 px (cells are ≈40 px but sit edge-to-edge, which is fine for a grid).
- Respect safe areas (status bar/Dynamic Island on top, home indicator at the bottom).

### 14.8 Motion & feedback

- **Instant response:** cell selection, highlights and number entry change on **press-down**, with no animation delay. Buttons/keys shrink slightly while pressed (scale 0.97, ~100 ms).
- Other movement uses **springs with no bounce** (critically damped, response ≈0.3–0.4 s), interruptible. No bounce anywhere (no flick gestures in this app).
- Sheets/overlays (Win, Lost, "Not solved yet", Give-up confirmation) come up from the bottom and leave the same way.
- Pause/continue: the board cross-fades (~200 ms).
- Theme changes are eased, never an abrupt flash.
- **Reduced motion:** only short cross-fades. **Reduced transparency:** solid tab bar. **Increased contrast:** darker grid lines and borders.
- No sound or vibration (see Non-goals).

### 14.9 Puzzles additions (from Stage 5; details at each stage's mockups)

- **Same design D for all three games**: ink and paper, one orange accent, the same components, type and motion. Stars and Duo boards use the same rounded board card, grid lines and cell states where they apply (selected, hinted, wrong in Standard, clash in Paper).
- **Start screen (Games):** three big cards (game name, small icon, "Continue · Level · time" when a game is in progress); calm, nothing more. Top-level tab bar Games · Statistics · Settings; game spaces get Play · Learn and a "‹ Puzzles" back button.
- **Game colours where games are compared** (Statistics overview chart and rows): **ink, orange and a soft middle grey** — one per game, always the same; no new bright colours. Assignment fixed at the Stage 5 mockups.
- **Stars regions:** up to 10 **soft, quiet region tints** that work in light and dark, plus **thick borders between regions** so regions can be told apart without relying on colour. Orange keeps its usual meaning (never a region colour). ★ in ink; ✕ as a light grey mark.
- **Duo symbols:** two simple, clearly different shapes in ink and orange — **not a sun and a moon**; = and × clues as small marks on the cell edges. Picked at the Stage 7 mockups: ● and ▲ (§14.12).
- **App icon and Install first:** a new "Puzzles" icon in the same style (ink square, orange detail), "Install Puzzles". Designed at the Stage 5 mockups.

### 14.10 Decided at the Stage 5 mockups

From `design/stage5-mockups.html` (approved 2026-12-20: start screen **C**, colours **1**, icon **C**; everything else as proposed):
- **Games start screen (C · board pictures):** title "Puzzles", then one `card` per game (22 px corners, soft shadow in light): a **100 px picture of a small piece of that game's board** on the left (Sudoku: a 5×5 corner with given numbers, one soft-orange cell with a thin number and a box line; Stars: a 5×5 corner with region tints, thick region borders, two ★ and a few ✕; Duo: a 4×4 corner with both symbols and an = and a × clue), and on the right the name (24 px, 600) and below it **"Continue · Level · time"** (Continue in orange) or nothing. Games not built yet: picture at half opacity, grey name, "COMING SOON" (12 px caps, `text3`), not tappable. The pictures are fixed drawings (not the live game). Duo's picture uses placeholder symbols until the Stage 7 mockups pick the real ones; then the picture is redrawn.
- **Game space:** "‹ Puzzles" back at the top, the big title "Sudoku" on Play, the tab bar **Play · Learn** (two tabs). Everything else in the space as today.
- **Statistics:** a small segmented **game picker** (Overview · Sudoku · Stars · Duo; games not built yet greyed and not tappable). **Overview:** a totals card (Games played · Time playing, as "6 h 12 m"), a card with one row per game (colour dot + name, Played, Win rate, Time, Best streak), and a **Games per week** chart card: the last 8 weeks, bars side by side per week in the game colours, y axis = games, a legend when more than one game has games. A game shows up in the rows, chart and legend once it has a finished game. Choosing a game shows today's per-game page with the picker above it.
- **Game colours (option 1):** Sudoku = `text` (ink), Stars = `accent` (orange), Duo = `g3` (grey).
- **Settings:** groups **General** (Theme, Show timer), **Sudoku** (Highlight same numbers, Auto-remove notes), **Stars** (Auto-✕, from Stage 6), **Backup** (Export, Import, Last backup), **Reset** (red **Delete games…**), then About. A footnote under Backup/Reset: one backup file holds every game and the settings.
- **Delete games sheet:** red-tint bin icon, "Delete games", one line of explanation, a `card` list **Sudoku / Stars / Duo / All games** with each one's number of finished games (rows with no games greyed and not selectable; the chosen row in `peer` with an orange check), then "Export a backup first", a red button that names what happens ("Delete 24 Sudoku games" / "Delete all 24 games") and Cancel.
- **App icon (C · the games):** ink square with four rounded dark tiles (`#2D2B27`): a paper-coloured **7**, a paper **★**, a paper Duo symbol (placeholder circle until Stage 7, then the real symbol) and one **orange** tile. Same drawing for the favicon, the home-screen icons and Install first.
- **PC wide:** the three game cards side by side; Statistics Overview with totals and rows on the left and the chart on the right.

### 14.11 Decided at the Stage 6 mockups

From `design/stage6-mockups.html` (approved 2026-12-20: board **B**, Erase **A**; everything else as proposed):
- **Board (B · stronger tints, grey borders):** each region gets one of 10 tints, never orange; at game start the tints are dealt to the regions in a random order (the recolouring of §4.3). Region borders **2 px in `grid-thick`** (like Sudoku's box lines), cell lines a faint 1 px. Same rounded board card as Sudoku (14 px corners, shadow in light).

  | Tint | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
  |---|---|---|---|---|---|---|---|---|---|---|
  | Light | `#E9D8B8` | `#CDE0C8` | `#DDCDE8` | `#EFCFC4` | `#C8D9EA` | `#E4E0B2` | `#C2E0DA` | `#EECAD6` | `#D8D3C7` | `#CFCDEE` |
  | Dark | `#4C4030` | `#34473A` | `#463A52` | `#503A33` | `#31445A` | `#4A4730` | `#2E4A46` | `#4E3341` | `#3E3B35` | `#3B3A5A` |

- **Marks:** ★ in ink, about two thirds of the cell. ✕ as a thin grey cross (`xmark`: `#A39D90` light / `#7A746A` dark). ✕ added by Auto-✕ look exactly like my own.
- **Ring + Erase (A):** the cell touched (or moved to with the keyboard) last gets a thin ink ring (2.5 px, rounded); **Erase** empties it. The ring is the keyboard cursor on the PC.
- **Under the board (iPhone):** a quiet one-line reminder "Tap: ✕ → ★ → empty · Drag: ✕", then **Undo · Erase · Hint** as the usual 52 px circles. No number pad.
- **Marking:** tap reacts on touch-down. Dragging puts ✕ on every empty cell it passes and never changes a star or a ✕. Undo takes back a whole drag, or a star together with the ✕ its Auto-✕ added, in one step. A star placed by a hint gets Auto-✕ too.
- **Standard:** a wrong star is red, counts as a mistake, stays until tapped away and gets **no Auto-✕**. Correct stars lock. ✕ are never mistakes.
- **Hint:** one correct star in an empty cell, in `hint` grey with the small orange corner dot; locked.
- **Paper:** no feedback; when n stars are placed and the board is wrong, the "Not solved yet" sheet (Keep going / Give up).
- **Result screens** as Sudoku's. **Gave up** shows the solution: stars I'd found in ink, stars I'd missed faded, a star I'd put in a wrong cell as a red outline on a `lost` tint, with a one-line legend.
- **Play home:** Continue card, then **New game**: Easy 7×7 · Medium 8×8 · Hard 9×9 · Expert 10×10, each row with its grid size in grey and **four** level dots; Paper / Standard; "Start <level> game". No "What you need for this level" link until Stage 8.
- **Start screen:** the Stars card becomes playable: its picture at full strength, name in ink, "Continue · Level · time" when a Stars game is in progress. The picture keeps its drawing from §14.10, using the chosen tints.
- **Learn:** an intro line, **Basics** with two pages, *The rules* (stepped through on a small board: row, column, region, no touching, one solution) and *How this app works* (plain text: marking, Auto-✕, Paper and Standard, hints, pausing and giving up), then **Techniques** with a dashed "Lessons coming later" box.
- **Settings:** a **Stars** group with **Auto-✕** (default on) and the footnote "Placing a star puts ✕ on every cell that can no longer hold a star. Removing the star takes those ✕ away again."
- **Statistics:** Stars appears in the Overview (rows, weekly chart, legend) in orange once it has a finished game; its own page has four level tabs.
- **PC wide:** the board (≈620 px) on the left; on the right "‹ Play" and the menu, the title and timer, hints/mistakes, a small card on marking with the mouse (click once ✕, twice ★, three times clear; drag for ✕), Undo · Erase · Hint, and the keyboard line (§4.4).

### 14.12 Decided at the Stage 7 mockups

From `design/stage7-mockups.html` (approved 2026-12-21: symbols **B**, Paper clash **B**; everything else as proposed):
- **Symbols (B · dot and triangle):** the first symbol is a filled **ink dot ●**, the second a filled **orange triangle ▲** with softly rounded corners, both about half the cell. Round against pointed tells them apart even without colour (red in Standard, lit up in Paper, small on 10×10).
- **Board:** a plain grid on the same rounded board card as Sudoku (14 px corners, shadow in light), 1 px `grid-thin` cell lines, no thick lines. **Printed symbols** sit on a softly shaded cell (`given-bg`: `#EEE9DF` light / `#2E2C28` dark) and are locked; my symbols are the same shapes on plain `card`.
- **Clues:** a small round badge (`card` fill, about a third of a cell across) centred on the line between the two cells, cutting the grid line, with a grey (`text2`) **=** or **×**.
- **Tapping** cycles empty → ● → ▲ → empty on touch-down; tapping a printed cell does nothing. No dragging. **Ring + Erase** as in Stars (§14.11).
- **Under the board (iPhone):** the line "Tap: ● → ▲ → empty", then **Undo · Erase · Hint** as 52 px circles.
- **Paper clash (B):** three in a row that includes a printed symbol → that printed symbol lights up (`clash-bg` cell, symbol in `clash-fg`); a broken = / × clue → the clue badge lights up (larger, `clash-bg` fill, `clash-fg` mark), plus the printed symbol next to it if there is one. A broken clue lights up **also between two of my own symbols** (the clue is printed). Three in a row of only my own symbols and row/column balance show nothing. Not used in Standard.
- **Standard:** a wrong symbol is drawn in `wrong` red, counts as a mistake and stays until tapped to something else; correct symbols lock.
- **Hint:** fills one correct symbol into an empty cell with the small orange corner dot, locked. A hinted symbol **keeps its own colour** (in Duo the colour is part of the symbol).
- **Paper "Not solved yet"** when every cell is filled and the board is wrong (Keep going / Give up).
- **Result screens** as Sudoku's. **Gave up** shows the solution: my symbols as they were, cells I hadn't filled faded, cells I'd got wrong with the right symbol on a `lost` tint, printed cells shaded, and a one-line legend.
- **Play home:** Continue card, then **New game**: Easy 6×6 · Medium 6×6 · Hard 8×8 · Expert 10×10, each with its grid size and four level dots; Paper / Standard; "Start <level> game". No "What you need for this level" link until Stage 8.
- **Start screen:** the Duo card becomes playable; its picture (a 4×4 corner with ● and ▲ and an = and a × badge) is redrawn with the chosen symbols.
- **App icon:** Duo's tile shows a **paper ● and ▲ side by side** (replacing the placeholder circle of §14.10).
- **Standard judging** (added while building): a symbol is judged when I move on, not while I'm still tapping its cell (§5.5).
- **Learn:** an intro line, **Basics** with *The rules* (stepped through on a small board: two symbols, no three in a row, half and half, = and ×, one solution) and *How this app works* (plain text), then **Techniques** with the dashed "Lessons coming later" box.
- **Settings:** no Duo group (Duo has no options of its own).
- **Statistics:** Duo appears in the Overview (rows, weekly chart, legend) in `g3` grey once it has a finished game; its own page has four level tabs.
- **PC wide:** the board (≈620 px) on the left; on the right "‹ Play" and the menu, title and timer, hints/mistakes, a small card on clicking (once ●, twice ▲, three times clear), Undo · Erase · Hint and the keyboard line (§5.4).

### 14.13 Decided at the Stage 8 mockups

From `design/stage8-mockups.html` (approved 2026-12-21: Stars highlights **B · spotlight**, Duo answering **A · tap a cell, then a symbol**; everything else as proposed). The Stars and Duo lessons follow Sudoku's lesson format (§7.2–7.4) with these additions:
- **Learn tab** (both games): the intro line "Start with the basics, then learn the techniques level by level…", **Basics** (the pages from Stages 6–7), then **Techniques**: one small header per level with the level's name, **grid size** (in `text2`), level dots (four) and "n techniques", and a card listing only the techniques that level adds, in the solver's order, each with a one-line description (Duo's use the real ● and ▲). The "Lessons coming later" box goes away.
- **Technique page** as Sudoku's: title + level dots + "Level · grid size", a few sentences, a **Look for** line, then **Example** (the board as it is at that moment, a step card, Back / dots / Next, the last Next = Start over). Stars boards show the solver's stars and ✕ marks; Duo boards show the printed symbols (shaded) and the symbols filled in so far (plain).
- **Positions:** real solver states from each game's bank, taken from the level the technique belongs to (Stars: Easy 7×7 … Expert 10×10; Duo: Easy and Medium 6×6, Hard 8×8, Expert 10×10), at a moment when the solver needed exactly that technique and it can be used in exactly one way. Duo "What if" positions are picked so the chain is short (about 2 rounds).
- **Stars highlights (B · spotlight):** everything the step doesn't talk about fades back towards paper (a `card` veil at about 70 %), so the rows, columns and regions it does talk about keep their full tint; key cells get a thin orange ring. Cells the technique rules out get a **red ✕**; a star it places is **orange**. A star we only **suppose** (What if, Touching all) is a **dashed orange outline**, and the cells it would rule out get an orange ✕. Each lesson board's tints are chosen so the regions the text names are easy to tell apart and name ("the blue region").
- **Duo highlights:** the line the step talks about in Sudoku's warm grey (`#EBE4D6` / `#302D29`), the cells it starts from in `same` soft orange, the clue it uses with an orange ring. A symbol we only **suppose** is drawn **hollow**, the first one with a dashed orange ring; "What if" follows the easy steps **one round per step** until a rule breaks; a broken rule lights up like Paper's clash marking (`clash-bg`, clue badge in clash colours). The answer gets a solid orange ring.
- **Your turn, Stars:** one tap = one answer (no cycling through ✕ and ★). **Last free cell:** tap the cell that gets the ★. Every other technique: tap each cell that can't hold a star; the prompt says how many ("3 cells to find", "1 of 3 found"). A wrong tap explains why and changes nothing; a right one puts an ink ✕ (or the orange ★). **Show answer** lights up the pattern and the cells that go.
- **Your turn, Duo (A · cell, then symbol):** tap a cell (it gets the ring), then one of two big pill keys under the board, **●** or **▲** (faded until a cell is picked). Each key press is one answer, judged at once; the prompt says how many cells to fill. On the PC, **1** / **2** (and arrows move the ring).
- **New game link:** "What you need for **<level>** →" under the level list on the Stars and Duo New game screens (as Sudoku's, option B); it opens that game's Learn at that level's section, which flashes softly.
- **Stable addresses:** every technique page has a fixed route inside the app (game + technique), so Stage 9's "Learn this technique →" can open it.
- **PC wide:** as Sudoku's lessons: text and step card on the left, a large board on the right; ← → step through the example; practice uses a click as a tap.
- **Checks:** `npm run check-lessons` (also run by `npm run build`) re-checks every Stars and Duo example and practice position against that game's solver, as for Sudoku.
- **Added while building:**
  - The positions are picked with `scripts/find-stars-lessons.ts` and `scripts/find-duo-lessons.ts` (like Sudoku's finder; `--emit` writes `src/learn/stars/positions.ts` and `src/learn/duo/positions.ts`). To check "exactly one way", both solvers can now list every step a technique allows (`allStarsSteps`, `allDuoSteps`); how puzzles are graded is unchanged.
  - **Duo "What if" and "Line check"** walk-throughs suppose the other symbol and follow the easy steps one round per step (Line check: only steps inside that line) until a rule breaks. When two easy steps disagree about a cell, the text names both ("the pair in row 3 says ●, but the = next to it says ▲"): that cell lights up red and the cells the two steps start from soft orange. Lesson positions break within 2 rounds.
  - **The practice answer** ("Well done!" / Show answer) is the whole walk-through as one short paragraph, not just its last steps.
  - In Stars and Duo practice the feedback box keeps its height, so the board doesn't jump between taps. Duo practice on the PC: arrows move the ring, **1** / **2** answer. Stars practice: a click is a tap.
  - The lesson pages' route is `{ page: 'tech', tech }` inside a game's Learn tab (`src/learn/route.ts`, `lessonRoute`); Stage 9 opens the game's space on Learn with it.

### 14.14 Decided at the Stage 9 mockups

From `design/stage9-mockups.html` (approved 2026-12-22: card **B · in place of the controls**, Show why **B · step by step**, Sudoku without notes **A**; everything else as proposed). Applies to Sudoku, Stars and Duo alike:
- **The hint card (B):** while a hint is open, a `card` block (22 px corners) takes the place of the number pad and controls (Sudoku) or the reminder line and controls (Stars, Duo). The board keeps its size; when the card is taller than the controls it moves up a little. A ✕ in the card's corner closes it and the controls come back. **Tapping the board closes the card and the tap works as usual** (Sudoku: that cell is selected and the pad is back), so I can make the move myself.
- **Nudge:** a small orange bulb + "Where to look", the first sentence of the technique's walk-through ("Look at the teal region. It still needs its star, and only two of its cells are free."), and **Show why**. The board shows that sentence's highlights (Sudoku: the house in warm grey; Stars: the spotlight; Duo: the line, the cells and the clue). The technique is not named yet.
- **Show why (B · step by step):** the card header shows the technique's name and level dots and "n of m"; one sentence at a time, the board lighting up exactly what that sentence says (the same walk-through and highlights as the technique's Learn page, §7.4 / §14.13), with **‹ ›** and dots to step, and **Do it** on every step. **Learn this technique →** (orange) under the sentence.
- **The Hints counter** goes up on the first tap and shows orange while the card is open; Show why, stepping and Do it never count again.
- **Do it:** a placed number / star / symbol gets the hinted look (grey or own colour, small orange corner dot) and is locked (can't be undone; a Stars star gets Auto-✕ if that setting is on); ✕ marks and removed notes look like my own and are one undo step. A Duo step may fill two or more cells at once; all of them are hinted. Then the card closes.
- **Sudoku without notes (A):** a cell without notes counts as "not noted yet" (its candidates are what the numbers allow). When a step removes notes from such cells, the board shows the notes it reasons about **faintly** while the card is open; **Do it** writes notes only into the cells the step changes (their candidates minus the ones that go). Nothing else on the board changes. Singles are found from the numbers alone first; a single that only my notes make possible gets its own short text ("With the numbers around it and your notes, 7 is the only number it can still be").
- **Stars:** a star of mine rules out its row, column, region and the 8 touching cells even where I haven't put ✕ (Auto-✕ off); those cells count as ruled out in the hint.
- **Something here is wrong:** a red-tint ✕ icon, "Something here is wrong", one line saying what ("This number isn't right." · "The right number isn't among this cell's notes." · "This star doesn't belong here." · "This ✕ isn't right." · "This symbol isn't right."), **Clear it** (empties that cell, or its notes, as an ordinary move I can undo) and **Close**. The cell gets a red ring on a `lost` tint. **One mistake at a time** (the selected / ringed cell first, else the first in reading order), so Paper mode gives away as little as possible.
- **Which step:** the easiest level of technique that has a step; among that level's steps, one at the selected / ringed cell if there is one, else the solver's first. (Duo "What if" keeps the solver's pick: the try that breaks fastest.)
- **Learn this technique →** opens that game's Learn tab on the technique's page; the game pauses (timer stops). The page's back button says **‹ Game** and a small card says the game is paused; ‹ Game (or the Play tab) goes back to the game, which continues with the hint card open where I left it.
- **PC:** the card takes the place of the number pad / clicking card and controls in the right-hand column. Keys: **H** opens a hint (Sudoku too, new); while it's open **Enter** presses the card's main button (Show why → Do it; Clear it), **← →** step through Show why, **L** opens Learn this technique, **Esc** closes it. Clicking the board closes it. The keyboard line under the controls mentions H.
- **No data change:** an open hint lives in memory only (not in the database or the backup); the hint count and hinted cells use the existing fields.

### 14.15 Decided at the Stage 10 mockups

From `design/stage10-mockups.html` and `design/stage10-decide.html` (approved 2026-12-22: cells **B**, numbers **B's colours at A's weight**, switch **A**, colour **A**, Settings **A**; everything else as proposed):
- **Cells (B · shaded grid):** the board is a flat grid with thin `grid-thin` lines like Sudoku and Duo, no box lines. **Closed** cells are a warm grey (`--m-closed` light `#E6E0D3` / dark `#36332E`); a **pressed** cell (finger down) is a shade darker (`#D5CEC0` / `#45413B`); **open** cells are `card`. Empty open cells (0) are plain card.
- **Numbers (B's colours, A's weight):** each number has its own quiet colour, in weight 600 like Sudoku's printed numbers. Light: 1 `#3F68A8` slate blue, 2 `#3E7F4C` green, 3 `#B0472F` brick, 4 `#6E4A93` plum, 5 `#8A5527` brown, 6 `#2F7F7B` teal, 7 `#141311` ink, 8 `#857F73` grey. Dark: 1 `#8FB0E8`, 2 `#8CC79A`, 3 `#F0907A`, 4 `#BFA0E4`, 5 `#D9A26E`, 6 `#7FCFC9`, 7 `#F2EEE6`, 8 `#9C968A`.
- **Flags and mines:** a flag is an ink pole with an orange pennant. A flag placed by a hint's Do it has the small orange corner dot and is locked. A wrong flag in Standard is drawn all red (`wrong`). A mine is a round spiky ink shape. At the end of a game (lost, gave up): the mine that went off is red on a `lost` tint, mines I hadn't found are grey, and a wrong flag is a grey flag with a red ✕ on a `lost` tint.
- **The switch (A · Open | Flag pill):** one wide pill between **Undo** and **Hint**, two halves "Open" and "Flag"; the chosen half is ink with card text. The Flag half shows **mines left** (mines − flags, can go negative). A short line above it says what a long-press does ("Hold a cell to flag" / "Hold a cell to open").
- **Taps act on lift:** in Mines a tap acts when the finger lifts (unlike the other games), so a long-press or pinch never opens a cell by mistake. **Long-press ≈ 0.4 s:** a thin orange ring fills around the finger, then the other action happens; moving the finger cancels.
- **Chord:** tapping an open number whose flags are complete opens its other closed neighbours (also in Flag mode).
- **First tap:** before it the board is all closed with "Tap any cell to start"; the timer starts at the first tap.
- **Zoom (phone):** Small fits. Medium opens fitted (cells ≈23 px); pinch to zoom up to ≈46 px cells, drag to scroll. While zoomed in, a **small map** in a corner shows the whole field (closed cells darker) with the visible part outlined in orange, and a round **fit** button zooms back out. **Large stands upright** (16 × 30), fitted to the width, and scrolls up and down; pinch zoom works there too. The zoom is kept per game while it's in progress.
- **Paper loss:** opening a mine ends the game at once: the board shows the mine that went off for a moment, then the result screen.
- **Standard mistakes:** an opened mine shows red on a `lost` tint and counts as a found mine (it stays and counts in mines left); a wrong flag turns red; Mistakes n/3 in the info row; 3 → Lost.
- **Results:** Won says **"Cleared"** with the time (best time, average, streak for that size + mode). Lost and Gave up show the whole field (as above) and how much was cleared ("Cleared 78%"). **No "Try again" in Mines** (once the mines are seen the field is no puzzle any more): only **New game** and **Home**.
- **Play home / New game:** the Continue card, then the three sizes ("Small · 9×9 · 10 mines" etc., no dots), Paper / Standard (Paper preselected, last choice remembered), "Start Small game". No "What you need" link.
- **Start screen:** a fourth card **Mines** with a small picture of a field corner (numbers, closed cells and a flag) in the chosen look; four cards fit without scrolling. **App icon:** the orange tile gets a small paper flag.
- **Learn:** Basics with *The rules* (stepped on a small board) and *How this app works*, then "Lessons coming later" (Stage 11).
- **Settings (A):** no Mines group. The Backup footnote names all four games; the Delete games sheet lists Mines.
- **Mines' colour (A · soft orange):** `--game-mines` light `#F5B07A` / dark `#A55F2C`, used for the dot in the Overview table and Mines' bar in "Games per week". The Mines statistics page has **size tabs** Small · Medium · Large.
- **Hints:** as §14.14, with the Stars-style **spotlight**: the numbers and cells the sentence talks about stay bright, the rest of the board fades back; the key numbers get an orange ring, cells to open an orange circle, mines a dashed flag. Do it opens the safe cells or puts locked hinted flags. "Something here is wrong" for a wrong flag: "This flag isn't right." (Clear it removes the flag).
- **PC:** the wide layout of the other games. Medium board 620 px (cells ≈39 px); **Large 30 × 16** (cells 28 px) with a narrower right column; no zoom. Right column: title and timer, Hints / Mines left / Mistakes, a small card on the mouse, the switch with Undo and Hint, the keyboard line. Mouse and keys as §5A.4.
