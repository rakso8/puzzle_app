# Changelog

## 2026-12-22 — Sudoku: orange number keys in Notes mode

- While **Notes** is on, the nine numbers on the number pad are orange, so it's clear that a tap writes a note. They go back to black (white in dark mode) when Notes is off. Same on the phone and the PC.

## 2026-12-22 — Stage 10: Mines

- **A fourth game, Mines** (SPEC §5A, §14.15): a Minesweeper-style game in our own look that **never needs a guess**. No levels, three sizes: **Small** 9×9 with 10 mines, **Medium** 16×16 with 40, **Large** 30×16 with 99. Paper (opening a mine ends the game) and Standard (an opened mine or a wrong flag is a mistake; three lose the game).
- **Tap any cell to start:** the board starts all closed; the first tap picks an unplayed field from the bank (turned or mirrored) where that cell opens an area, and from there the whole field can be solved by logic. The timer starts with that tap.
- **Playing:** the **Open | Flag** switch under the board (with the mines left on the Flag side); **holding** a cell ≈0.4 s does the other action (a thin orange ring fills); a tap acts when the finger lifts; tapping a number whose flags are complete opens the rest. Undo takes back flags.
- **Phone:** Medium and Large zoom with a pinch and scroll with a drag; while the field is bigger than the screen a small map shows where you are, and a round button zooms back out. **Large stands upright** (16 × 30). **PC:** a click does what the switch says, a right-click does the other; arrow keys move a ring, Enter / O open, F flag, Ctrl+Z undo, H hint, Space pause. Large is 30 wide on the PC.
- **Explaining hints** from day one: Count is full, All must be mines, Overlap, Mines left and What if, with the board's spotlight; a wrong flag is pointed out first. Do it opens the safe cells or puts locked flags with the hint dot.
- **Results:** a win says "Cleared"; a lost or given-up game shows the whole field (the mine that went off in red, mines not found in grey, wrong flags crossed out) and how much was cleared. No "Try again" in Mines.
- **Everywhere else:** a fourth card on the start screen, Mines in Statistics (soft orange in the Overview, its own page with Small · Medium · Large tabs), in Delete games and in backups (older backups still import). Learn: The rules (stepped on a small field) and How this app works; technique lessons come in Stage 11. The orange tile of the app icon now has a paper flag.
- **Bank:** 1,500 fields per size in `src/puzzles/mines/` (254 KB), made by `npm run generate-mines`; `npm run check-mines` checks every field from every good start and plays sample games to the end by hints.
- **Data:** Mines games are stored like the other games (`game: 'mines'`, `difficulty` = the size). No database change; backups from this version can hold Mines games, which an older version of the app can't read.

## 2026-12-22 — Stage 10 mockups (Mines)

- Added `design/stage10-mockups.html`: Mines in design D, light and dark: every cell state, the first tap, long-press and the chord, zoom with a small map on Medium, Large upright, Paper loss and Standard mistakes, result screens, Play home and New game with sizes, the start screen with four cards, Learn basics, Settings and Delete games, Statistics, an explaining hint and the PC layout with mouse and keys. The boards are real fields from a small prototype generator, solved by logic from the first tap.
- Added `design/stage10-decide.html`: the last two choices on small phones.
- Chosen: cells **B · shaded grid**, numbers in **B's quiet colours at A's weight**, the **A · Open | Flag** switch, Mines' colour **A · soft orange**, Settings **A · no Mines group**. Everything else approved as shown (no "Try again" after a lost Mines game, taps act on lift, ≈0.4 s long-press, right-click = the other action on the PC, a flag on the orange app-icon tile). Recorded in `SPEC.md` §14.15.
- Design only; the app is unchanged.

## 2026-12-22 — Spec: a fourth game, Mines

- New `SPEC.md` §5A **Mines**: a Minesweeper-style game in our own name and look that **never needs a guess**. No difficulty levels, only the three classic sizes (Small 9×9 / 10 mines, Medium 16×16 / 40, Large 30×16 / 99). Fields come from a **puzzle bank** like the other games (1,500 per size, made on the PC, offline, no repeats), and **the first tap can be anywhere**: each field knows its good start cells, and after the first tap the app picks a field (turned or mirrored) that starts exactly there, so the game can be solved by logic alone from that tap.
- Open / Flag switch plus long-press for the other action, and tapping a number opens its neighbours when its flags are complete. Pinch-zoom on the bigger sizes; Large stands upright on the phone.
- Paper: opening a mine ends the game. Standard: a mine or a wrong flag counts as a mistake, and 3 lose the game. Explaining hints from day one.
- New stages: **10 Mines**, **11 Lessons for Mines**; later ideas move to Stage 12.
- Spec only; the app is unchanged.

## 2026-12-22 — Stage 9: explaining hints

- **Hints explain the next step** in Sudoku, Stars and Duo (SPEC §12 Stage 9, §14.14). The first tap on Hint gives a **nudge**: where to look, with one short line, and the board lights up that part. **Show why** walks through the step one sentence at a time (‹ ›), with the board showing what each sentence talks about, the technique's name and level, and **Learn this technique →**. **Do it** makes the move; or tap the board, close the card and make it yourself.
- The step comes from your board as it is (your numbers, stars, symbols, ✕ marks and notes): always the easiest kind of step, at the selected or ringed cell if possible. It is built from each game's technique solver and the same walk-throughs as the Learn lessons, so the text always matches the board.
- **Mistakes first:** a wrong number, star or symbol, a ✕ on a cell that needs a star, or Sudoku notes that leave out the right number → "Something here is wrong", with the cell marked and **Clear it** (an ordinary move you can undo). One mistake at a time, also in Paper mode.
- **Counting:** every tap on Hint counts as one hint (the counter shows orange while the card is open); Show why and Do it never count again. Results and statistics are otherwise unchanged.
- **Do it:** numbers, stars and symbols get the hint look and are locked; ✕ marks and note changes look like your own and can be undone. Sudoku without notes: the hint shows the notes it reasons about faintly, and Do it writes notes only into the cells the step changes.
- **Learn this technique →** opens the lesson with a "‹ Game" back button; the game is paused meanwhile and comes back with the hint card where you left it.
- **The card** takes the place of the number pad and controls (on the PC, in the right-hand column). PC keys: **H** hint (now in Sudoku too), then **Enter** = the card's main button, **← →** step, **L** learn, **Esc** close.
- New `npm run check-hints`: plays a sample of bank puzzles of every level of all three games to the end using only hints (Sudoku with and without notes, Stars with Auto-✕ on and off, Duo in Standard), with planted mistakes. `check-stars` and `check-duo` now solve by the new hints.
- No data changes: nothing new in the database or the backup (an open hint lives in memory only).

## 2026-12-22 — Stage 9 mockups (explaining hints)

- Added `design/stage9-mockups.html`: explaining hints in Sudoku, Stars and Duo — the nudge, Show why, the board after Do it, "Something here is wrong", a step that only rules things out, a Sudoku step on cells without notes, "Learn this technique →" and the PC layout, in light and dark. Every board and hint text is a real bank position run through the new hint code.
- Chosen: the hint card sits **B · in place of the controls**, Show why reads **B · step by step**, and Sudoku without notes **A** (Do it writes notes only where the step changes something). Everything else approved as shown. Recorded in `SPEC.md` §14.14.
- Design only; the app is unchanged.

## 2026-12-21 — Stage 8: lessons for Stars and Duo

- **Stars and Duo have technique lessons** in their Learn tabs (SPEC §7, §14.13): the techniques grouped by level (with each level's grid size), one page per technique with a short explanation, a "Look for" line, an example board you step through with Back / Next, and two practice positions. Stars: Last free cell · One row or column, Touching all · Two by two · Bigger groups, What if. Duo: Pairs, Gaps, Clues, Counting · Clue pairs · Line check · What if. The "Lessons coming later" boxes are gone.
- **Real positions:** every board is a position from the game's own puzzle bank at the moment the solver needed exactly that technique, from the level it belongs to (Stars 7×7 to 10×10, Duo 6×6 to 10×10). The walk-through text and highlights are built from what the solver found there.
- **Stars boards** point things out with a spotlight (what a step doesn't talk about fades back), orange rings on key cells, a red ✕ on cells a technique rules out, an orange star for a star it places, and a dashed star for one we only suppose. Each lesson board gets colours so the regions it names ("the blue region") are easy to find.
- **Duo boards** shade the line in warm grey, the cells the step starts from in soft orange and the clue it uses with an orange ring; supposed symbols are hollow, a broken rule lights up red, the answer gets an orange ring. "What if" and "Line check" follow a guess round by round until a rule breaks.
- **Practice:** Stars — tap the cell that gets the star, or each cell that can't hold one. Duo — tap a cell, then ● or ▲ (keys 1 / 2 on the PC). A wrong answer explains why; Show answer explains the whole step. Nothing is saved and practice is never a game.
- **"What you need for this level →"** under the level list on the Stars and Duo New game screens opens Learn at that level, which flashes softly.
- `npm run check-lessons` (also run by `npm run build`) now re-checks every Stars and Duo position against that game's solver too: the technique applies, no easier one does, it can be used in exactly one way, and the stored answer is exactly what it gives (and right). New dev tools `scripts/find-stars-lessons.ts` and `scripts/find-duo-lessons.ts` pick the positions.
- Engine: the Stars and Duo solvers can list every step a technique allows (for the checks); grading is unchanged (`check-stars`, `check-duo` pass).
- No data changes: nothing new in the database or the backup.

## 2026-12-21 — Stage 8 mockups (lessons for Stars and Duo)

- Added `design/stage8-mockups.html`: the Stars and Duo Learn tabs with the techniques by level, a technique page for each game (Stars "One row or column", Duo "Clue pairs") with the step-by-step example, "Your turn" practice for both games, the two "What if" lessons (a star or symbol we only suppose), the "What you need for this level →" link on both New game screens, and the PC layout. Every board is a real position from the puzzle bank.
- Chosen: Stars highlights **B** (spotlight: what the step doesn't talk about fades back) and Duo answering **A** (tap a cell, then ● or ▲). Everything else approved as shown. Recorded in `SPEC.md` §14.13.
- Design only; the app is unchanged.

## 2026-12-21 — Spec: explaining hints become Stage 9

- `SPEC.md` §12: **Stage 9 is now "Explaining hints" for Sudoku, Stars and Duo.** A hint first gives a nudge (where to look), then "Show why" explains the step in plain words and marks the cells it affects, and "Do it" makes the move for you. If the board has a mistake, the hint points it out first. Every hint opened counts as one; moves made by "Do it" get the hinted look and are locked; a "Learn this technique →" link opens the lesson.
- Stage 8 (lessons for Stars and Duo) is unchanged. The other later ideas (daily puzzle, two-stars-per-region Stars) move to a new Stage 10.
- Spec only; the app is unchanged.

## 2026-12-21 — Stage 7: Duo

- **Duo is playable** (SPEC §5): fill every cell with ● or ▲, never three of the same in a row, every row and column half and half, and the = / × clues on the cell edges true. Four levels: **Easy 6×6, Medium 6×6, Hard 8×8, Expert 10×10**, in Paper and Standard.
- **Filling cells:** tap cycles empty → ● → ▲ → empty; printed symbols sit on a shaded cell and can't change. The last cell touched has a thin ring and **Erase** empties it. **Undo** steps back one move. **Hints** fill one correct symbol (keeps its colour, with the orange dot).
- **Paper:** no feedback, except that a rule broken against the board lights up in red: three in a row with a printed symbol, and any broken = or × clue (also between two of my own symbols, option B). A full but wrong board says "Not solved yet".
- **Standard:** a wrong symbol turns red and counts as a mistake, judged once you move on to another cell or button, so tapping through ● on the way to ▲ never counts. 3 mistakes and the game is lost; right symbols lock. Result screens as for the other games; **Gave up** shows the solution with your wrong symbols corrected on a red tint and unfilled cells faded.
- **Puzzle bank:** 1,500 puzzles per level in `src/puzzles/duo/`, each with exactly one solution and graded by the hardest technique it needs (Pairs, Gaps, Clues, Counting · Clue pairs · Line check · What if; SPEC §5.2), the same level in every rotation, mirror and symbol swap. Made by the new `npm run generate-duo`. At game start each puzzle is rotated/mirrored and the symbols may swap. No repeats per level until the bank is used up. Precached for offline play.
- **Duo Play home** (four levels with grid sizes and level dots, Paper/Standard), **Duo Learn** (The rules, stepped through on a board; How this app works; "Lessons coming later").
- **Start screen and icon:** the Duo card is playable, and its picture and the Duo tile in the app icon now show the real ● and ▲ (icons regenerated).
- **Statistics:** Duo games are recorded with `game: 'duo'` and appear in the Overview and on their own page (four level tabs), in grey.
- **PC:** big board on the left, a clicking card, Undo · Erase · Hint and the keyboard line on the right. Keyboard: arrows move the ring, 1 ●, 2 ▲ (again to clear), Enter cycles, Backspace erase, Ctrl+Z undo, H hint, Space pause.
- **Data:** no new tables or database version. Duo games and the Duo game in progress use the fields that have existed since Stage 5 (encodings in SPEC §9). Backup import now checks that Duo games have a valid puzzle and solution.
- `npm run check-duo` checks the Duo rules and a sample of the bank.

## 2026-12-21 — Stage 7 mockups (Duo)

- Added `design/stage7-mockups.html`: three options for Duo's two symbols (with the start-screen picture and app icon for each), the board with = and × clue badges and shaded printed symbols, tap cycling, ring + Erase, Paper's clash marking, Standard's red symbol, hints, "Not solved yet", the result screens, the Duo Play home and New game (Easy 6×6, Medium 6×6, Hard 8×8, Expert 10×10), the start screen with Duo playable, the Duo Learn tab (Basics + "Lessons coming later"), Duo in Statistics, and the PC layout with the keyboard.
- Chosen: symbols **B** (an ink dot and an orange triangle) and Paper clash **B** (a broken = or × clue always lights up, also between two of my own symbols). Everything else approved as shown. Recorded in `SPEC.md` §14.12; the Duo keyboard is written into §5.4 and the clash rule into §5.5.
- Design only; the app is unchanged.

## 2026-12-20 — Stage 6: Stars

- **Stars is playable** (SPEC §4): one ★ in every row, column and coloured region, and stars never touch. Four levels: **Easy 7×7, Medium 8×8, Hard 9×9, Expert 10×10**, in Paper and Standard.
- **Marking:** tap cycles empty → ✕ → ★ → empty; drag a finger to put ✕ on every empty cell it passes; **Auto-✕** (Settings → Stars, on by default) crosses out what a new star rules out and takes those ✕ back when the star goes. The last cell touched has a thin ring and **Erase** empties it. **Undo** takes back a whole drag, or a star with its Auto-✕, in one step. **Hints** place one correct star (grey, with the orange dot).
- **Standard:** a star in a wrong cell turns red and counts as a mistake (no Auto-✕ around it); 3 mistakes and the game is lost. **Paper:** no feedback; a full but wrong board says "Not solved yet". Result screens as for Sudoku; **Gave up** shows the solution with found stars in ink, missed ones faded and wrong ones as red outlines.
- **Puzzle bank:** 1,500 puzzles per level in `src/puzzles/stars/`, each with exactly one solution and graded by the hardest technique it needs (Last free cell · One row or column, Touching all · Two by two · Bigger groups, What if; SPEC §4.2). Made by the new `npm run generate-stars`. At game start each puzzle is rotated/mirrored and gets new region tints, with neighbouring regions avoiding tints that look alike. No repeats per level until the bank is used up. Precached for offline play.
- **Board look B:** ten stronger region tints with grey region borders (SPEC §14.11). The Stars picture on the start screen uses the same tints, and its card is now playable with "Continue · Level · time".
- **Stars Play home** (four levels with grid sizes and level dots, Paper/Standard), **Stars Learn** (The rules, stepped through on a board; How this app works; "Lessons coming later"), **Settings → Stars → Auto-✕**.
- **Statistics:** Stars games are recorded with `game: 'stars'` and appear in the Overview and on their own page (four level tabs), in orange.
- **PC:** big board on the left, marking help, Undo · Erase · Hint and the keyboard line on the right. Keyboard: arrows move the ring, X ✕, S or Enter ★, Shift + arrows ✕ as you go, Backspace erase, Ctrl+Z undo, H hint, Space pause.
- **Data:** no new tables or database version. Stars games and the Stars game in progress use the fields that have existed since Stage 5 (encodings in SPEC §9). Backup import now checks that Stars games have a valid region map and solution.
- `npm run check-stars` checks the Stars rules and a sample of the bank.

## 2026-12-20 — Stage 6 mockups (Stars)

- Added `design/stage6-mockups.html`: the Stars board, marking cells (tap cycling, drag for ✕, Auto-✕), Standard mode's red star, hints, Paper's "Not solved yet", the result screens, the Stars Play home and New game (four levels with grid sizes), the start-screen card once Stars is playable, the Stars Learn tab (Basics + "Lessons coming later"), the Settings Stars group (Auto-✕), Stars in Statistics, and the PC layout with the keyboard.
- Chosen: board **B** (stronger region tints, grey region borders) and Erase **A** (a thin ring on the last cell touched; Erase empties it). Everything else approved as shown. Recorded in `SPEC.md` §14.11; the Stars keyboard is written into §4.4 and §8.3.
- Design only; the app is unchanged.

## 2026-12-20 — Stage 5: the Puzzles shell

- **New start screen "Puzzles"** with three game cards (direction C): each shows a small picture of its board and, when a game is in progress, "Continue · Level · time" in orange. Stars and Duo say **Coming soon** and can't be opened yet.
- **New layout in two levels.** The bottom tab bar is now **Games · Statistics · Settings**. Tapping Sudoku opens its own space with **"‹ Puzzles"** at the top, the title "Sudoku" and the tabs **Play · Learn**. Sudoku itself (the game, results and lessons) is unchanged.
- **Statistics is shared by every game:** a picker (**Overview** · Sudoku · Stars · Duo; Stars and Duo greyed until they exist). The **Overview** shows games played and time playing, one row per game (played, win rate, time, best streak) and a **Games per week** chart for the last 8 weeks, in each game's own colour (Sudoku ink, Stars orange, Duo grey). Picking a game shows the same page as before for that game. Result screens get a **"See statistics ›"** link that opens it on that game.
- **Settings regrouped:** General (theme, show timer), Sudoku (highlight same numbers, auto-remove notes), Backup, Reset, About. **Delete games…** now asks which game to delete (Sudoku, Stars, Duo or all), shows how many each has, and names exactly what the red button will do.
- **New app icon** (direction C, "the games"): an ink square with four tiles — a 7, a star, a circle for Duo (until Duo's real symbol is chosen in Stage 7) and one orange tile. Used for the favicon, home-screen icons and Install first.
- **PC wide layout:** the three game cards side by side; the Overview with totals and rows on the left and the chart on the right.
- **Data:** a **fresh database named `puzzles`** built for three games (each game keeps its own game in progress, its own last level/mode, and records say which game they belong to; puzzle ids now look like `sudoku-4-123`). The old `sudoku` database is not read or changed. Nothing from the Sudoku-only app carries over (decided 2026-12-20, so no backup was needed before this change). From now on the backup-first rule applies again.
- **New backup format:** one file for every game, named `puzzles-YYYY-MM-DD.backup.json` (`"app": "puzzles"`, format 1). Backups from the old Sudoku app get "Can't read this file".
- The Sudoku puzzle bank moved to `src/puzzles/sudoku/` (files unchanged, still append-only). The `g3` grey colour was added.

## 2026-12-20 — Stage 5 mockups

- Added `design/stage5-mockups.html`: the Games start screen, Sudoku's own space (Play · Learn, "‹ Puzzles"), the shared Statistics page with game picker and Overview, the reorganised Settings with a "Delete games" sheet that asks which game, the new app icon, Install first and the PC view.
- Chosen: start screen **C** (each game card shows a small picture of its board), game colours **1** (Sudoku ink, Stars orange, Duo soft grey), app icon **C** (four tiles: a 7, a star, a Duo shape and orange). Recorded in `SPEC.md` §14.10, with the new `g3` grey in §14.2.
- Design only; the app is unchanged.

## 2026-12-20 — Stage 5 begins: new address and name

- The GitHub repo is renamed `sudoku_app` → **`puzzle_app`**, and the app now lives at **https://rakso8.github.io/puzzle_app/**. The old address `/sudoku_app/` stops working (GitHub doesn't forward it), so the old Sudoku icon on the iPhone must be deleted and the app installed again from the new address.
- App name is now **"Puzzles"** (home screen, browser tab, Install first screen). Inside it is still the Sudoku app from Stages 1–4; the Puzzles start screen, new icon, shared Statistics and fresh `puzzles` database follow later in Stage 5.
- Done before the Stage 5 mockups (decided 2026-12-20) instead of together with the build. Games played at the new address before the Puzzles build will not be kept, because that build starts a fresh database (SPEC §2).
- No database change.

## 2026-12-20 — Spec: Sudoku becomes Puzzles

- `SPEC.md` reworked for **Puzzles**: one app with three games — **Sudoku** (unchanged), **Stars** (Star Battle-style: one star per row, column and region, no touching; 7×7–10×10) and **Duo** (Binairo-style: two symbols, balanced rows/columns, = and × clues; 6×6–10×10). Our own names and look, not copies of LinkedIn's Queens/Tango.
- New structure: top level **Games · Statistics · Settings**; each game has its own space with **Play · Learn**. Statistics is one shared page with an **Overview** comparing the games plus a per-game view.
- New address and name: the repo becomes `puzzle_app` (`/puzzle_app/`) in Stage 5, app name "Puzzles", fresh `puzzles` database and backup format (one-time exception; nothing kept from the Sudoku-only app). Reinstall on the iPhone.
- New stage plan: 5 Puzzles shell, 6 Stars, 7 Duo, 8 lessons for Stars and Duo, 9 later ideas. Sections renumbered (Stars §4, Duo §5; Statistics §6 … Visual design §14).

## 2026-12-20 — Stage 4: Learn

- The **Learn** tab is complete (SPEC §5):
  - **Basics:** *The rules* (stepped through on a board: row, column, box), *How this app works* (Paper and Standard, entering numbers, notes, hints, pausing and giving up) and *Good habits* (scanning, when to start notes, keeping notes tidy).
  - **16 technique lessons**, grouped by level, one for every technique the puzzle grader uses (Easy: Last free cell, Hidden single · Medium: Naked single · Hard: Naked pair, Naked triple · Expert: Pointing, Box–line, Hidden pair, Hidden triple · Master: X-Wing, Swordfish, Naked quad, Hidden quad · Extreme: XY-Wing, Simple coloring, XY-Chain).
  - Each lesson: a short explanation, a **Look for** line, a **step-by-step example** on the game's own board (Back / Next light up one thing at a time; ← → on the PC), and **Your turn** with 2 practice positions: tap a cell, then a number (Easy/Medium: place it; Hard and up: remove the note the pattern rules out). Right / wrong straight away, **Show answer**, then on to the next technique.
  - **New game** screen: a "What you need for *level* →" line under the levels opens Learn at that level, which flashes softly.
  - PC wide layout: text on the left, a big board on the right.
- Every example and practice board is a **real position from the puzzle bank**, taken at the moment the solver needed that technique. A new check (`npm run check-lessons`, also run on every build) re-checks all 48 with the solver: the technique applies, no easier one does, it can be used in exactly one way, and the answer the app expects is exactly what it gives. If any lesson were wrong, the build (and so the deploy) would stop.
- The solver's techniques can now list every way they apply and say which cells make the pattern (used by the lessons). Checked on all 9,000 bank puzzles: the solver takes exactly the same steps as before, so grading and hints are unchanged.
- Nothing about Learn is saved: no database change (still Dexie version 1), nothing in backups, practice is not a game and never shows in Statistics. Learn loads only when first opened (its own file, precached for offline).
- Added `design/stage4-mockups.html` (link option B chosen) and `scripts/find-lesson-positions.ts` (the tool used to pick the positions). `SPEC.md` §5.4 and §12.6 record the Learn decisions.

## 2026-12-20 — Security: build-tool update

- **Security:** the build tools' helper `glob` (inside the offline/PWA tool) is pinned to a newer, fixed version via `overrides` in `package.json`. This clears GitHub's Dependabot alerts. Build tools only: the finished app files are identical, so nothing changes on the phone and no data is touched.

## 2026-12-18 — Stage 3: Statistics

- The **Statistics** tab is complete (SPEC §4):
  - **Filters:** level (6 tabs; levels with no games in light grey) and mode (All / Standard / Paper). It opens on the level last chosen for a new game, with All modes; between games it keeps the filter you picked.
  - **Eight numbers:** played, wins, win rate, perfect wins, best time (with its date), average time, current streak, best streak, using exactly the SPEC §4 rules (Lost and Gave up are losses and break streaks; times from won games only).
  - **Chart of solve times** (Chart.js): one dot per win, a line for the average of the last 5 wins, the best time in orange; filled dots = Standard, hollow = Paper. Tap a dot for its date and time. Works in light and dark.
  - **History:** every game in the filter, newest first, grouped by day, with time of day, hints, mistakes (Standard), solve time and result; wins without help say "Perfect". The 30 newest show first, "Show all" loads the rest.
  - **Empty states** for no games at all (with a Start a game button), a level with no games, and games without a win.
  - **PC wide layout:** filters on one line, numbers 4 × 2, bigger chart, history on the right.
- The win screen and the Statistics tab now share one stats module (`src/data/stats.ts`), so best time, average and streak always agree.
- Statistics only reads the database: no schema change (still Dexie version 1), nothing written. Deleted games are left out everywhere.
- Chart.js is loaded only when Statistics opens (its own file, precached for offline), so the game itself doesn't get heavier.
- Added `design/stage3-mockups.html` (chart option A chosen). `SPEC.md` §4 and §12.6 record the Statistics decisions.

## 2026-12-18 — Stage 2, part B: Import and Delete all games

- **Import backup** (Settings → Backup): pick a `.backup.json` file; it is checked first ("Can't read this file" for anything that isn't a valid Sudoku backup, "This backup is too new" for a newer format; nothing changes in either case). Then choose:
  - **Merge** (recommended): the **Merge preview** shows New / Updated / Removed / Unchanged games and whether the file's settings or yours are kept, before anything changes. Per game and for the settings, the newest version wins.
  - **Replace all**: asks first (with "Export a backup first"); games and settings become the file's. This device's other games are hidden with deleted markers, not erased.
- **Delete all games** (Settings → Reset): asks first, shows the last backup date and offers "Export a backup first"; every finished game gets a deleted marker, the game in progress is cleared, settings are kept.
- The game in progress is never touched by an import. Deleted markers are always stamped later than the game's own time, so an old backup can't bring deleted games back even if a device clock was ahead.
- Code: `src/data/backupFormat.ts` (checking, format upgrades, merge plan), new functions in `src/data/repo.ts` (`previewMerge`, `mergeBackup`, `replaceAllFromBackup`, `deleteAllGames`). No schema change: still Dexie version 1.

## 2026-12-18 — Stage 2, part A: Export backup

- Settings has a new **Backup** section: **Export backup** saves all finished games and settings in one file, `sudoku-YYYY-MM-DD.backup.json` (format version 1; the game in progress is not included). On iPhone it opens the share sheet (Save to Files → iCloud Drive); on the PC it downloads the file. **Last backup** shows when the last one was saved, and a short "Backup saved" note confirms it. Cancelling the share sheet records nothing.
- Export only reads the database (plus the backup date in `meta`); no schema change (still Dexie version 1).
- Added `design/stage2-mockups.html`: Settings with Backup and Reset, Import choice, Merge preview, Replace-all and Delete-all confirmations, error messages (light + dark).
- `SPEC.md` §9 and §12.6: "Removed" count in the Merge preview, "Export a backup first" on Replace all too, Replace all marks this device's other games as deleted instead of erasing them, Export details (share sheet on iPhone, download on PC), and the look of the new Settings sections, sheets and toast.
- Import and Delete all games follow in part B.

## 2026-12-18 — Board back in the middle

- Game screen on the phone: the board is centred again (in the space between the top bar and the number pad) instead of sitting low; the number pad stays right below it.

## 2026-12-18 — Numbers closer to the board

- Game screen on the phone: the number pad now sits right under the board, with Undo, Erase, Notes and Hint below it, and the board sits lower, so the thumb travels less between a cell and its number. (`SPEC.md` §12.6 updated.)
- `SPEC.md`: planned a **Delete all games** button in Settings for Stage 2 (§6, §9, §10). Until then, removing the Home Screen icon and reinstalling is the way to reset.

## 2026-12-18 — Stage 1: Play

- The app itself: React + TypeScript + Vite, works offline as a home-screen app (vite-plugin-pwa), served from `/sudoku_app/`. Deployed to GitHub Pages by `.github/workflows/deploy.yml` on every push to `main`.
- Puzzle engine (`src/engine/`): fast solver for uniqueness, and a technique solver that uses only the 16 techniques in SPEC §3.1. It grades puzzles and gives hints.
- Puzzle bank: `scripts/generate-puzzles.ts` made 1,500 puzzles for each of the six levels (`src/puzzles/1.txt`–`6.txt`, append-only). Easy and Medium get extra starting numbers; harder levels are minimal. Each game shuffles its puzzle and never repeats one until the level's bank is used up.
- Game screen: Paper (default) and Standard modes, notes with auto-remove, undo, erase, hints, same-number highlighting, numbers-left counts, timer with pause (board hidden), auto-save after every move, auto-pause when leaving the app.
- Result screens: Solved (with best time, average and streak), Game over (Try again / New game), Gave up (solution with wrong numbers marked). Starting a new game mid-game counts as Gave up, after a confirmation.
- Play home with Continue card, Install-first screen for iPhone/iPad Safari, Settings (game switches + theme), Statistics (list of finished games), Learn placeholder.
- Database (Dexie, version 1) with the full layout from SPEC §7, all access through `src/data/repo.ts`.
- Wide PC layout (board left, 3×3 pad right) and keyboard: 1–9 / numpad, arrows, N, Backspace/Delete, Ctrl+Z, Space.
- `SPEC.md`: noted the decisions made while building (extra numbers for Easy/Medium, XY-Chain length limit, hint details, `gameId` in the active game, append-only bank, Lost and Gave-up screen designs).

## 2026-12-18 — Visual design

- Added `design/mockups.html`: four style directions (A Paper, B Clear, C Graphite, D Mix) for every Stage 1 screen at iPhone size in light and dark, plus the wide PC layout. Sample data only.
- Picked **D · Mix**: graphite style with one orange accent, a fine-line board on a rounded card, warm paper background. Same-number highlight is a soft orange tint.
- `SPEC.md` §12 Visual design now describes it: colour tokens (light/dark), typography, board, cell states, components, spacing, motion.

## 2026-12-18 — Push rule

- `SPEC.md` working rules: every commit is now pushed right away (after build + browser check for app changes). Data-layer changes still wait for a fresh iPhone backup; one-time GitHub settings still need a yes.
- Commits use the GitHub account, not the LiU address.

## 2026-12-18 — Spec

- Added `SPEC.md`: goals, fixed setup, game rules (6 difficulties, Paper/Standard modes), statistics, Learn tab, screens, data model, backup format and delivery stages (Play → Settings & backup → Statistics → Learn → later ideas).
- Added `.gitignore` that keeps personal files (`*.xlsx`, `*.csv`, `*.backup.json`, `backups/`) out of the repo from day one.
