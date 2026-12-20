// The game screen (SPEC §3.3–3.5, §6.2, §12.4–12.6).

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { finishActiveGame, saveActiveGame } from '../data/repo';
import {
  applyHint,
  clashingGivens,
  erase,
  findHint,
  isFull,
  isGiven,
  isHinted,
  isLost,
  isSolved,
  isWrong,
  numbersLeft,
  setNumber,
  toggleNote,
  undo,
  valueAt,
} from '../game/logic';
import { DIFFICULTY_NAMES, MAX_MISTAKES, MODE_NAMES, type SudokuActive, type GameRecord, type Result, type Settings } from '../game/types';
import { Board, type CellView } from '../ui/Board';
import { Icon } from '../ui/Icon';
import { Sheet, formatTime, press, useWide } from '../ui/common';

interface Props {
  initial: SudokuActive;
  settings: Settings;
  onExit: () => void;
  onFinished: (record: GameRecord, snapshot: SudokuActive) => void;
}

type SheetKind = null | 'giveUp' | 'notSolved';

export function Game({ initial, settings, onExit, onFinished }: Props) {
  const wide = useWide();
  const [game, setGame] = useState(initial);
  const [selected, setSelected] = useState<number | null>(null);
  const [notesMode, setNotesMode] = useState(false);
  const [paused, setPaused] = useState(false);
  const [sheet, setSheet] = useState<SheetKind>(null);
  const [elapsed, setElapsed] = useState(initial.elapsedMs);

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

  const onHint = useCallback(() => {
    if (inputBlocked) return;
    const g = gameRef.current;
    const h = findHint(g, selected);
    if (!h) return;
    setSelected(h.cell);
    commit(applyHint(g, h.cell, h.digit, settings.autoRemoveNotes));
  }, [inputBlocked, selected, settings.autoRemoveNotes, commit]);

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
        onUndo();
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
      if (e.key === 'n' || e.key === 'N') {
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
  }, [paused, sheet, onNumber, onErase, onUndo, pause, resume]);

  // ------------------------------------------------------------ view

  const cells: CellView[] = useMemo(
    () =>
      Array.from({ length: 81 }, (_, i) => ({
        value: valueAt(game, i),
        given: isGiven(game, i),
        hinted: isHinted(game, i),
        wrong: game.mode === 'standard' && !isGiven(game, i) && isWrong(game, i),
        notes: game.notes[i],
      })),
    [game],
  );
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
        <Board cells={cells} selected={selected} clashes={clashes} highlightSame={settings.highlightSameNumbers} onSelect={setSelected} />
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
    <div className="pad">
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
                Hints <b>{game.hints}</b>
              </span>
              {game.mode === 'standard' && (
                <span>
                  Mistakes <b className="mis">{game.mistakes}/{MAX_MISTAKES}</b>
                </span>
              )}
            </div>
            <div className={`lower ${paused ? 'dim' : ''}`}>
              {pad}
              {controls}
            </div>
            <div className="kbd">
              <kbd>1</kbd>–<kbd>9</kbd> enter (number row or numpad) · arrow keys move · <kbd>N</kbd> notes · <kbd>Backspace</kbd> erase ·{' '}
              <kbd>Ctrl</kbd>+<kbd>Z</kbd> undo · <kbd>Space</kbd> pause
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
            <div className="inf-v">{game.hints}</div>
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
        <div className={`lower ${paused ? 'dim' : ''}`}>
          {/* Numbers right under the board: shortest thumb path between a cell and its number */}
          {pad}
          {controls}
        </div>
      </div>
      {sheets}
    </div>
  );
}
