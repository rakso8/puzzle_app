// The game screen (SPEC §3.3–3.5, §6.2, §12.4–12.6).

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { finishActiveGame, saveActiveGame } from '../data/repo';
import {
  clashingGivens,
  erase,
  isFull,
  isGiven,
  isHinted,
  isLost,
  isSolved,
  isWrong,
  numbersLeft,
  placeHinted,
  setNotes,
  setNumber,
  toggleNote,
  undo,
  valueAt,
} from '../game/logic';
import { DIFFICULTY_NAMES, MAX_MISTAKES, MODE_NAMES, type SudokuActive, type GameRecord, type Result, type Settings } from '../game/types';
import { HOUSES, TECH_LEVEL, bit, colOf, rowOf, type Tech } from '../engine';
import { SUDOKU_TECH_NAME, notesAfter, sudokuHint, sudokuMistakeText, type SudokuHint } from '../hints/sudoku';
import { Board, type CellView } from '../ui/Board';
import { HintCard, dropKeptHint, hintKey, keepHint, keptHint, type HintActions, type HintStage, type HintView } from '../ui/HintCard';
import { Icon } from '../ui/Icon';
import { Sheet, formatTime, press, useWide } from '../ui/common';

interface Props {
  initial: SudokuActive;
  settings: Settings;
  onExit: () => void;
  onFinished: (record: GameRecord, snapshot: SudokuActive) => void;
  /** "Learn this technique →": open the lesson (the game is saved and paused first). */
  onLearn: (tech: Tech) => void;
}

/** An open hint (SPEC §12 Stage 9): what it found, how far I've read, and the selected cell it was asked from. */
interface OpenHint {
  h: SudokuHint;
  stage: HintStage;
  k: number;
  prefer: number | null;
}

/** Back from a lesson: the same hint, worked out again from the same board. */
function restoreHint(g: SudokuActive): OpenHint | null {
  const kept = keptHint(g.gameId, g.hints);
  if (!kept) return null;
  const h = sudokuHint(g, kept.prefer);
  return h ? { h, stage: kept.stage, k: kept.k, prefer: kept.prefer } : null;
}

const has = (m: Map<number, number> | undefined, i: number, d: number) => !!m && ((m.get(i) ?? 0) & bit(d)) !== 0;

type SheetKind = null | 'giveUp' | 'notSolved';

export function Game({ initial, settings, onExit, onFinished, onLearn }: Props) {
  const wide = useWide();
  const [game, setGame] = useState(initial);
  const [selected, setSelected] = useState<number | null>(null);
  const [notesMode, setNotesMode] = useState(false);
  const [paused, setPaused] = useState(false);
  const [sheet, setSheet] = useState<SheetKind>(null);
  const [elapsed, setElapsed] = useState(initial.elapsedMs);
  const [hint, setHint] = useState<OpenHint | null>(() => restoreHint(initial));
  useEffect(dropKeptHint, []);
  /** Selecting a cell closes the hint card (the tap works as usual, SPEC §14.14). */
  const select = useCallback((i: number) => {
    setHint(null);
    setSelected(i);
  }, []);

  const gameRef = useRef(game);
  const clock = useRef<{ base: number; since: number | null }>({ base: initial.elapsedMs, since: performance.now() });
  const saving = useRef<Promise<void>>(Promise.resolve());
  const ending = useRef(false);

  const getElapsed = () => clock.current.base + (clock.current.since !== null ? performance.now() - clock.current.since : 0);

  /** Save to the database, in order, after every move (SPEC §3.5). */
  const persist = useCallback((g: SudokuActive) => {
    if (ending.current) return;
    const snapshot = { ...g, elapsedMs: getElapsed() };
    saving.current = saving.current.then(() => saveActiveGame(snapshot)).catch((e) => console.error('save failed', e));
  }, []);

  const pauseClock = () => {
    if (clock.current.since === null) return;
    clock.current = { base: getElapsed(), since: null };
  };
  const startClock = () => {
    if (clock.current.since === null) clock.current.since = performance.now();
  };

  const end = useCallback(
    async (result: Result, delayMs = 0) => {
      if (ending.current) return;
      pauseClock();
      const final = { ...gameRef.current, elapsedMs: getElapsed() };
      ending.current = true;
      // A short beat so the last number can be seen before the result slides up.
      if (delayMs) await new Promise((r) => window.setTimeout(r, delayMs));
      await saving.current;
      const record = await finishActiveGame(final, result);
      onFinished(record, final);
    },
    [onFinished],
  );

  const commit = useCallback(
    (next: SudokuActive) => {
      gameRef.current = next;
      setGame(next);
      persist(next);
      if (isLost(next)) {
        void end('lost', 700);
      } else if (isFull(next)) {
        if (isSolved(next)) void end('won', 450);
        else if (next.mode === 'paper') setSheet('notSolved');
      }
    },
    [persist, end],
  );

  // ------------------------------------------------------------ pause & timer

  const pause = useCallback(() => {
    pauseClock();
    setPaused(true);
    setElapsed(getElapsed());
    persist(gameRef.current);
  }, [persist]);

  const resume = useCallback(() => {
    startClock();
    setPaused(false);
  }, []);

  useEffect(() => {
    const tick = window.setInterval(() => setElapsed(getElapsed()), 250);
    const autosave = window.setInterval(() => {
      if (clock.current.since !== null) persist(gameRef.current);
    }, 5000);
    // Leaving the app pauses automatically (SPEC §3.4).
    const onVis = () => {
      if (document.visibilityState === 'hidden' && clock.current.since !== null) pause();
    };
    const onHide = () => persist(gameRef.current);
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('pagehide', onHide);
    if (document.visibilityState === 'hidden') pause();
    return () => {
      window.clearInterval(tick);
      window.clearInterval(autosave);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('pagehide', onHide);
    };
  }, [pause, persist]);

  // ------------------------------------------------------------ moves

  const inputBlocked = paused || sheet !== null || ending.current;

  const onNumber = useCallback(
    (d: number) => {
      if (inputBlocked || selected === null) return;
      const g = gameRef.current;
      if (notesMode) {
        if (isGiven(g, selected) || isHinted(g, selected)) return;
        const next = toggleNote(g, selected, d);
        if (next) commit(next);
      } else {
        const r = setNumber(g, selected, d, settings.autoRemoveNotes);
        if (r) commit(r.game);
      }
    },
    [inputBlocked, selected, notesMode, settings.autoRemoveNotes, commit],
  );

  const onErase = useCallback(() => {
    if (inputBlocked || selected === null) return;
    const next = erase(gameRef.current, selected);
    if (next) commit(next);
  }, [inputBlocked, selected, commit]);

  const onUndo = useCallback(() => {
    if (inputBlocked) return;
    const r = undo(gameRef.current);
    if (!r) return;
    setSelected(r.cell);
    commit(r.game);
  }, [inputBlocked, commit]);

  /** Every tap on Hint counts as one hint; the card then shows the nudge (or a mistake). */
  const onHint = useCallback(() => {
    if (inputBlocked || hint) return;
    const g = gameRef.current;
    const h = sudokuHint(g, selected);
    if (!h) return;
    commit({ ...g, hints: g.hints + 1 });
    if (h.kind === 'wrong') setSelected(h.cell);
    setHint({ h, stage: 'nudge', k: 0, prefer: selected });
  }, [inputBlocked, hint, selected, commit]);

  const hintActions: HintActions = {
    onClose: () => setHint(null),
    onStep: (k) => setHint((x) => (x ? { ...x, stage: 'why', k } : x)),
    onDo: () => {
      if (!hint || hint.h.kind !== 'step') return;
      const g = gameRef.current;
      const h = hint.h;
      setHint(null);
      if (h.place) {
        setSelected(h.place.cell);
        commit(placeHinted(g, h.place.cell, h.place.digit, settings.autoRemoveNotes));
      } else if (h.remove) {
        const next = setNotes(g, notesAfter(g, h.state, h.remove));
        if (next) commit(next);
      }
    },
    onClear: () => {
      if (!hint || hint.h.kind !== 'wrong') return;
      const next = erase(gameRef.current, hint.h.cell);
      setHint(null);
      if (next) commit(next);
    },
    onLearn: () => {
      if (!hint || hint.h.kind !== 'step') return;
      const tech = hint.h.tech;
      keepHint({ gameId: gameRef.current.gameId, hints: gameRef.current.hints, prefer: hint.prefer, stage: hint.stage, k: hint.k });
      pauseClock();
      persist(gameRef.current);
      void saving.current.then(() => onLearn(tech));
    },
  };
  const hintView: HintView | null = !hint
    ? null
    : hint.h.kind === 'wrong'
      ? { kind: 'wrong', line: sudokuMistakeText(hint.h.what) }
      : {
          kind: 'step',
          name: SUDOKU_TECH_NAME[hint.h.tech],
          level: TECH_LEVEL[hint.h.tech],
          levels: 6,
          texts: hint.h.steps.map((x) => x.text),
          stage: hint.stage,
          k: hint.k,
        };
  const hintRef = useRef({ view: hintView, actions: hintActions });
  hintRef.current = { view: hintView, actions: hintActions };

  const goBack = () => {
    pauseClock();
    persist(gameRef.current);
    void saving.current.then(onExit);
  };

  // ------------------------------------------------------------ keyboard (SPEC §6)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (!hintRef.current.view) onUndo();
        return;
      }
      if (e.ctrlKey || e.metaKey) return;
      if (paused) {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          resume();
        }
        return;
      }
      if (sheet) return;
      // While a hint is open its keys come first; the board's keys wait until it's closed.
      const open = hintRef.current;
      if (open.view) {
        if (hintKey(e, open.view, open.actions)) return;
        if (e.key === ' ' || e.key.toLowerCase() === 'p') {
          e.preventDefault();
          pause();
        }
        return;
      }
      const m = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
      const digit = m ? +m[1] : /^[1-9]$/.test(e.key) ? +e.key : 0;
      if (digit) {
        e.preventDefault();
        onNumber(digit);
        return;
      }
      const moves: Record<string, [number, number]> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
      if (moves[e.key]) {
        e.preventDefault();
        const [dr, dc] = moves[e.key];
        setSelected((s) => {
          if (s === null) return 40;
          const r = (Math.floor(s / 9) + dr + 9) % 9;
          const c = ((s % 9) + dc + 9) % 9;
          return r * 9 + c;
        });
        return;
      }
      if (e.key === 'h' || e.key === 'H') {
        e.preventDefault();
        onHint();
      } else if (e.key === 'n' || e.key === 'N') {
        e.preventDefault();
        setNotesMode((v) => !v);
      } else if (e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault();
        onErase();
      } else if (e.key === ' ' || e.key === 'p' || e.key === 'P') {
        e.preventDefault();
        pause();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [paused, sheet, onNumber, onErase, onUndo, onHint, pause, resume]);

  // ------------------------------------------------------------ view

  // While a hint is open the board shows the step's highlights (like a lesson board, SPEC §7.4):
  // houses, key cells, notes in orange, notes that go in red, the number it places; or the wrong cell.
  const step = hint && hint.h.kind === 'step' ? hint.h : null;
  const marks = step ? step.steps[hint!.stage === 'nudge' ? 0 : hint!.k].marks : null;
  const ghost = useMemo(() => new Set(step?.ghostNotes ?? []), [step]);
  const cells: CellView[] = useMemo(
    () =>
      Array.from({ length: 81 }, (_, i) => ({
        value: marks?.place?.cell === i ? marks.place.digit : valueAt(game, i),
        given: isGiven(game, i),
        hinted: isHinted(game, i),
        wrong: game.mode === 'standard' && !isGiven(game, i) && isWrong(game, i),
        notes: game.notes[i] || (step && ghost.has(i) ? step.state.cand[i] : 0),
      })),
    [game, marks, step, ghost],
  );
  const houseSet = useMemo(() => {
    const set = new Set<number>();
    for (const h of marks?.houses ?? []) for (const c of HOUSES[h]) set.add(c);
    return set;
  }, [marks]);
  const badCell = hint?.h.kind === 'wrong' ? hint.h.cell : null;
  const cellClass = hint
    ? (i: number) => {
        if (badCell !== null) return i === badCell ? 'h-bad' : undefined;
        const c: string[] = [];
        if (marks?.place?.cell === i) c.push('l-ans');
        if (marks?.key?.includes(i)) c.push('l-key');
        else if (marks?.alt?.includes(i)) c.push('l-alt');
        else if (houseSet.has(i)) c.push('l-house');
        if (marks?.ring?.includes(i)) c.push('l-ring');
        if (marks?.cross?.includes(i)) c.push('l-cross');
        if (marks?.nums?.includes(i)) c.push('l-num');
        if (ghost.has(i)) c.push('h-ghost');
        return c.join(' ') || undefined;
      }
    : undefined;
  const noteClass = marks
    ? (i: number, d: number) => (has(marks.x, i, d) ? 'l-x' : has(marks.hl, i, d) ? 'hl' : undefined)
    : undefined;
  const overlay = marks?.lines?.length ? (
    <svg className="l-lines" viewBox="0 0 9 9" preserveAspectRatio="none" aria-hidden="true">
      {marks.lines.map(([a, b], k) => (
        <line key={k} x1={colOf(a) + 0.5} y1={rowOf(a) + 0.5} x2={colOf(b) + 0.5} y2={rowOf(b) + 0.5} />
      ))}
    </svg>
  ) : null;
  const clashes = useMemo(() => clashingGivens(game), [game]);
  const left = useMemo(() => numbersLeft(game), [game]);
  const title = `${DIFFICULTY_NAMES[game.difficulty]} · ${MODE_NAMES[game.mode]}`;
  const time = formatTime(elapsed);

  const timerBtn = (
    <button className="timer press" onClick={paused ? resume : pause} aria-label={paused ? 'Continue' : 'Pause'}>
      <Icon name={paused ? 'play' : 'pause'} size={13} />
      {settings.showTimer && <span>{time}</span>}
    </button>
  );

  const boardBlock = (
    <div className="board-box">
      {paused ? (
        <div className="paused" onClick={resume}>
          <button className="pbtn press" aria-label="Continue" onClick={resume}>
            <Icon name="play" size={30} />
          </button>
          <div className="p-t">Paused</div>
          <div className="p-s">
            {title}
            {settings.showTimer ? ` · ${time}` : ''}
          </div>
        </div>
      ) : (
        <Board
          cells={cells}
          selected={hint ? null : selected}
          clashes={clashes}
          highlightSame={settings.highlightSameNumbers}
          onSelect={select}
          cellClass={cellClass}
          noteClass={noteClass}
          overlay={overlay}
        />
      )}
    </div>
  );

  const controls = (
    <div className="ctrls">
      <button className="ctl press" {...press(onUndo)} disabled={!game.history.length}>
        <span className="ib">
          <Icon name="undo" />
        </span>
        Undo
      </button>
      <button className="ctl press" {...press(onErase)}>
        <span className="ib">
          <Icon name="erase" />
        </span>
        Erase
      </button>
      <button className={`ctl press ${notesMode ? 'on' : ''}`} {...press(() => setNotesMode((v) => !v))} aria-pressed={notesMode}>
        <span className="ib">
          <Icon name="pencil" />
        </span>
        Notes
        {notesMode && <span className="bdg">ON</span>}
      </button>
      <button className="ctl press" {...press(onHint)}>
        <span className="ib">
          <Icon name="bulb" />
        </span>
        Hint
      </button>
    </div>
  );

  const pad = (
    <div className={`pad ${notesMode ? 'note-mode' : ''}`}>
      {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) =>
        left[d] <= 0 ? (
          <div key={d} className="key gone" />
        ) : (
          <button key={d} className="key press" {...press(() => onNumber(d))} aria-label={`${d}, ${left[d]} left`}>
            <b>{d}</b>
            <small>{left[d]}</small>
          </button>
        ),
      )}
    </div>
  );

  const backBtn = (
    <button className="tb-back" onClick={goBack}>
      <Icon name="chev" size={24} stroke={2.2} />
      <span>Play</span>
    </button>
  );
  const moreBtn = (
    <button className="tb-more" onClick={() => setSheet('giveUp')} aria-label="Game menu">
      <span>
        <Icon name="more" size={20} />
      </span>
    </button>
  );

  const sheets = (
    <>
      <Sheet open={sheet === 'giveUp'} onClose={() => setSheet(null)}>
        {(close) => (
          <>
            <h2>Give up this game?</h2>
            <p>It counts as a loss. You'll see the full solution with your wrong numbers marked.</p>
            <div className="result-btns">
              <button className="btn danger press" onClick={() => close(() => void end('gaveUp'))}>
                Give up
              </button>
              <button className="btn2 press" onClick={() => close()}>
                Keep playing
              </button>
            </div>
          </>
        )}
      </Sheet>
      <Sheet open={sheet === 'notSolved'} onClose={() => setSheet(null)}>
        {(close) => (
          <>
            <h2>Not solved yet</h2>
            <p>Something is wrong somewhere.</p>
            <div className="result-btns">
              <button className="btn press" onClick={() => close()}>
                Keep going
              </button>
              <button className="btn2 press" onClick={() => close(() => void end('gaveUp'))}>
                Give up
              </button>
            </div>
          </>
        )}
      </Sheet>
    </>
  );

  if (wide) {
    return (
      <div className="screen game wide">
        <div className="wide-body">
          {boardBlock}
          <div className="wide-right">
            <div className="wide-head">
              {backBtn}
              {moreBtn}
            </div>
            <div className="wide-head">
              <span className="tb-title">{title}</span>
              {timerBtn}
            </div>
            <div className="wide-info">
              <span>
                Hints <b className={hint ? 'hint-on' : ''}>{game.hints}</b>
              </span>
              {game.mode === 'standard' && (
                <span>
                  Mistakes <b className="mis">{game.mistakes}/{MAX_MISTAKES}</b>
                </span>
              )}
            </div>
            <div className={`lower ${paused ? 'dim' : ''}`}>
              {hintView ? (
                <HintCard view={hintView} {...hintActions} />
              ) : (
                <>
                  {pad}
                  {controls}
                </>
              )}
            </div>
            <div className="kbd">
              <kbd>1</kbd>–<kbd>9</kbd> enter (number row or numpad) · arrow keys move · <kbd>N</kbd> notes · <kbd>Backspace</kbd> erase ·{' '}
              <kbd>Ctrl</kbd>+<kbd>Z</kbd> undo · <kbd>H</kbd> hint (then <kbd>Enter</kbd>, <kbd>←</kbd>{' '}
              <kbd>→</kbd>, <kbd>L</kbd> learn, <kbd>Esc</kbd> close) · <kbd>Space</kbd> pause
            </div>
          </div>
        </div>
        {sheets}
      </div>
    );
  }

  return (
    <div className="screen game">
      <div className="game-inner">
        <div className="topbar">
          {backBtn}
          <span className="tb-title">{title}</span>
          {moreBtn}
        </div>
        <div className="info">
          <div className="inf">
            <div>Hints</div>
            <div className={`inf-v ${hint ? 'hint-on' : ''}`}>{game.hints}</div>
          </div>
          {timerBtn}
          <div className="inf r">
            {game.mode === 'standard' && (
              <>
                <div>Mistakes</div>
                <div className="inf-v mis">
                  {game.mistakes}/{MAX_MISTAKES}
                </div>
              </>
            )}
          </div>
        </div>
        <div className="board-area">{boardBlock}</div>
        <div className={`lower ${hintView ? 'hint-slot' : ''} ${paused ? 'dim' : ''}`}>
          {/* Numbers right under the board: shortest thumb path between a cell and its number */}
          <div className={hintView ? 'hint-keep' : undefined}>
            {pad}
            {controls}
          </div>
          {hintView && <HintCard view={hintView} {...hintActions} />}
        </div>
      </div>
      {sheets}
    </div>
  );
}
