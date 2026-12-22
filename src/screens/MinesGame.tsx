// The Mines game screen (SPEC §5A, §14.15). Same pattern as the other games: saved after every
// move, timer and pause, the game ends Won / Lost / Gave up. The field is picked at the first tap
// (src/mines/newGame.ts); the timer starts then.

import { useCallback, useEffect, useRef, useState } from 'react';
import { clearActiveGame, finishActiveGame, saveActiveGame } from '../data/repo';
import { GAMES, MAX_MISTAKES, MODE_NAMES, type GameRecord, type MinesActive, type Result, type Settings } from '../game/types';
import { applyHint, clearFlag, fieldOf, flagAt, isLost, isWon, minesLeft, openAt, sizeOf, started, undo } from '../mines/logic';
import { startMinesField } from '../mines/newGame';
import { MINES_TECH_NAME, minesHint, minesMistakeText, type MinesHint } from '../hints/mines';
import { HintCard, hintKey, type HintActions, type HintStage, type HintView } from '../ui/HintCard';
import { Icon } from '../ui/Icon';
import { MinesBoard } from '../ui/MinesBoard';
import { Sheet, formatTime, press, useWide } from '../ui/common';

interface Props {
  initial: MinesActive;
  settings: Settings;
  onExit: () => void;
  onFinished: (record: GameRecord, snapshot: MinesActive) => void;
}

interface OpenHint {
  h: MinesHint;
  stage: HintStage;
  k: number;
}

/** The Open / Flag switch, kept per game while it's in progress. */
const flagModes = new Map<string, boolean>();

/** The board's width on the PC: Small and Medium like the other games, Large 30 wide with 28 px cells. */
function useWideBoardWidth(dw: number, dh: number): number {
  const calc = () => {
    const max = dw > dh ? 840 : 620;
    const right = dw > dh ? 300 : 340;
    return Math.max(240, Math.min(max, window.innerWidth - right - 36 * 2 - 36, ((window.innerHeight - 80) * dw) / dh));
  };
  const [w, setW] = useState(calc);
  useEffect(() => {
    const on = () => setW(calc());
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dw, dh]);
  return w;
}

export function MinesGame({ initial, settings, onExit, onFinished }: Props) {
  const wide = useWide();
  const [game, setGame] = useState(initial);
  const { w, h } = sizeOf(game);
  const upright = !wide && w > h;
  const dw = upright ? h : w,
    dh = upright ? w : h;
  const boardW = useWideBoardWidth(w, h);

  const [ring, setRingState] = useState<number | null>(null);
  /** The ring's cell, always current; `touched` = the cell touched last (where a hint looks first). */
  const ringRef = useRef<number | null>(null);
  const touched = useRef<number | null>(null);
  const setRing = useCallback((i: number | null) => {
    ringRef.current = i;
    setRingState(i);
  }, []);
  const [flagMode, setFlagModeState] = useState(() => flagModes.get(initial.gameId) ?? false);
  const setFlagMode = (v: boolean) => {
    flagModes.set(initial.gameId, v);
    setFlagModeState(v);
  };
  const [paused, setPaused] = useState(false);
  const [sheet, setSheet] = useState<null | 'giveUp'>(null);
  const [elapsed, setElapsed] = useState(initial.elapsedMs);
  const [hint, setHint] = useState<OpenHint | null>(null);
  const [picking, setPicking] = useState(false);

  const gameRef = useRef(game);
  // The clock runs from the first tap.
  const clock = useRef<{ base: number; since: number | null }>({ base: initial.elapsedMs, since: started(initial) ? performance.now() : null });
  const saving = useRef<Promise<void>>(Promise.resolve());
  const ending = useRef(false);

  const getElapsed = () => clock.current.base + (clock.current.since !== null ? performance.now() - clock.current.since : 0);

  const persist = useCallback((g: MinesActive) => {
    if (ending.current) return;
    const snapshot = { ...g, elapsedMs: getElapsed() };
    saving.current = saving.current.then(() => saveActiveGame(snapshot)).catch((e) => console.error('save failed', e));
  }, []);

  const pauseClock = () => {
    if (clock.current.since === null) return;
    clock.current = { base: getElapsed(), since: null };
  };
  const startClock = () => {
    if (clock.current.since === null && started(gameRef.current)) clock.current.since = performance.now();
  };

  const end = useCallback(
    async (result: Result, delayMs = 0) => {
      if (ending.current) return;
      pauseClock();
      const final = { ...gameRef.current, elapsedMs: getElapsed() };
      ending.current = true;
      if (delayMs) await new Promise((r) => window.setTimeout(r, delayMs));
      await saving.current;
      const record = await finishActiveGame(final, result);
      onFinished(record, final);
    },
    [onFinished],
  );

  const commit = useCallback(
    (next: MinesActive) => {
      gameRef.current = next;
      setGame(next);
      persist(next);
      // Paper: the mine that went off shows for a moment before the result screen.
      if (isLost(next)) void end('lost', next.mode === 'paper' ? 1100 : 700);
      else if (isWon(next)) void end('won', 450);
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
    const onVis = () => {
      if (document.visibilityState === 'hidden' && clock.current.since !== null) pause();
    };
    const onHide = () => persist(gameRef.current);
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('pagehide', onHide);
    if (document.visibilityState === 'hidden' && started(gameRef.current)) pause();
    return () => {
      window.clearInterval(tick);
      window.clearInterval(autosave);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('pagehide', onHide);
    };
  }, [pause, persist]);

  // ------------------------------------------------------------ moves

  const inputBlocked = paused || sheet !== null || ending.current || picking;

  /** The first tap picks the field (one that starts exactly there), then opens it. */
  const first = useCallback(
    async (i: number) => {
      setPicking(true);
      try {
        const next = await startMinesField(gameRef.current, i);
        clock.current = { base: 0, since: performance.now() };
        commit(next);
      } catch (e) {
        console.error('Mines: no field', e);
      } finally {
        setPicking(false);
      }
    },
    [commit],
  );

  /** Do what the switch says (`other` = the other action: a long-press, right-click or F/O key). */
  const act = useCallback(
    (i: number, other: boolean) => {
      if (inputBlocked || i < 0) return;
      setHint(null); // touching the board closes the hint card, and the touch works as usual
      touched.current = i;
      const g = gameRef.current;
      // "Tap any cell to start": before the field exists, every touch opens.
      if (!started(g)) return void first(i);
      const flag = other !== flagMode;
      const next = flag ? flagAt(g, i) : openAt(g, i);
      if (next) commit(next);
    },
    [inputBlocked, flagMode, first, commit],
  );

  const onTap = useCallback((i: number) => act(i, false), [act]);
  const onHold = useCallback((i: number) => act(i, true), [act]);

  const onUndo = useCallback(() => {
    if (inputBlocked) return;
    const r = undo(gameRef.current);
    if (!r) return;
    touched.current = r.cell;
    if (ringRef.current !== null) setRing(r.cell);
    commit(r.game);
  }, [inputBlocked, commit, setRing]);

  const onHint = useCallback(() => {
    if (inputBlocked || hint) return;
    const g = gameRef.current;
    const h = minesHint(g, ringRef.current ?? touched.current);
    if (!h) return;
    commit({ ...g, hints: g.hints + 1 });
    setHint({ h, stage: 'nudge', k: 0 });
  }, [inputBlocked, hint, commit]);

  const hintActions: HintActions = {
    onClose: () => setHint(null),
    onStep: (k) => setHint((x) => (x ? { ...x, stage: 'why', k } : x)),
    onDo: () => {
      if (!hint || hint.h.kind !== 'step') return;
      const { mines, safe } = hint.h;
      setHint(null);
      commit(applyHint(gameRef.current, mines, safe));
    },
    onClear: () => {
      if (!hint || hint.h.kind !== 'wrong') return;
      const next = clearFlag(gameRef.current, hint.h.cell);
      setHint(null);
      if (next) commit(next);
    },
  };
  const hintView: HintView | null = !hint
    ? null
    : hint.h.kind === 'wrong'
      ? { kind: 'wrong', line: minesMistakeText() }
      : { kind: 'step', name: MINES_TECH_NAME[hint.h.tech], level: 0, levels: 0, texts: hint.h.steps.map((x) => x.text), stage: hint.stage, k: hint.k };
  const hintRef = useRef({ view: hintView, actions: hintActions });
  hintRef.current = { view: hintView, actions: hintActions };

  const goBack = () => {
    pauseClock();
    persist(gameRef.current);
    void saving.current.then(onExit);
  };

  /** Give up; before the first tap there is nothing to record, so the game just goes. */
  const giveUp = () => {
    if (started(gameRef.current)) return void end('gaveUp');
    ending.current = true;
    void saving.current.then(() => clearActiveGame('mines')).then(onExit);
  };

  // ------------------------------------------------------------ keyboard (SPEC §5A.4)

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
      if (sheet || ending.current) return;
      const open = hintRef.current;
      if (open.view) {
        if (hintKey(e, open.view, open.actions)) return;
        if (e.key === ' ' || e.key.toLowerCase() === 'p') {
          e.preventDefault();
          pause();
        }
        return;
      }
      const moves: Record<string, [number, number]> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
      if (moves[e.key]) {
        e.preventDefault();
        const [mx, my] = moves[e.key];
        const cur = ringRef.current ?? touched.current;
        // Move in the drawing (rows and columns swap when Large is upright).
        const toXY = (i: number) => (upright ? { x: Math.floor(i / w), y: i % w } : { x: i % w, y: Math.floor(i / w) });
        const fromXY = (x: number, y: number) => (upright ? x * w + y : y * w + x);
        if (cur === null) return setRing(fromXY(Math.floor(dw / 2), Math.floor(dh / 2)));
        const p = toXY(cur);
        setRing(fromXY((p.x + mx + dw) % dw, (p.y + my + dh) % dh));
        return;
      }
      const k = e.key.toLowerCase();
      const at = ringRef.current;
      if ((k === 'o' || e.key === 'Enter') && at !== null) {
        e.preventDefault();
        act(at, flagMode); // always opens (or chords)
      } else if (k === 'f' && at !== null) {
        e.preventDefault();
        act(at, !flagMode);
      } else if (k === 'h') {
        e.preventDefault();
        onHint();
      } else if (e.key === ' ' || k === 'p') {
        e.preventDefault();
        pause();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [paused, sheet, w, dw, dh, upright, flagMode, act, onUndo, onHint, pause, resume, setRing]);

  // ------------------------------------------------------------ view

  const field = started(game) ? fieldOf(game) : null;
  const marks = !hint ? undefined : hint.h.kind === 'wrong' ? { bad: hint.h.cell } : hint.h.steps[hint.stage === 'nudge' ? 0 : hint.k].marks;
  const title = `${GAMES.mines.levels[game.difficulty]} · ${MODE_NAMES[game.mode]}`;
  const time = formatTime(elapsed);
  const left = minesLeft(game);

  const timerBtn = (
    <button className="timer press" onClick={paused ? resume : pause} aria-label={paused ? 'Continue' : 'Pause'}>
      <Icon name={paused ? 'play' : 'pause'} size={13} />
      {settings.showTimer && <span>{time}</span>}
    </button>
  );

  const pausedBlock = (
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
  );

  const board = (
    <MinesBoard
      w={w}
      h={h}
      cells={game.cells}
      field={field}
      hinted={game.hinted}
      showWrongFlags={game.mode === 'standard'}
      ring={ring}
      marks={marks}
      upright={upright}
      zoomId={wide ? null : game.gameId}
      width={boardW}
      onTap={onTap}
      onHold={onHold}
    />
  );

  const remind = !started(game) ? 'Tap any cell to start' : flagMode ? 'Tap: flag · Hold: open' : 'Tap: open · Hold: flag';

  const switchPill = (
    <div className="mswitch" role="radiogroup" aria-label="What a tap does">
      <button role="radio" aria-checked={!flagMode} className={`press ${flagMode ? '' : 'on'}`} {...press(() => setFlagMode(false))}>
        <Icon name="openCell" size={18} stroke={2} />
        Open
      </button>
      <button role="radio" aria-checked={flagMode} className={`press ${flagMode ? 'on' : ''}`} {...press(() => setFlagMode(true))}>
        <Icon name="mflag" size={17} stroke={2} />
        Flag <small>{left}</small>
      </button>
    </div>
  );

  const controls = (
    <div className="mctrls">
      <button className="ctl press" {...press(onUndo)} disabled={!game.history.length}>
        <span className="ib">
          <Icon name="undo" />
        </span>
        Undo
      </button>
      {switchPill}
      <button className="ctl press" {...press(onHint)} disabled={!started(game)}>
        <span className="ib">
          <Icon name="bulb" />
        </span>
        Hint
      </button>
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
    <Sheet open={sheet === 'giveUp'} onClose={() => setSheet(null)}>
      {(close) => (
        <>
          <h2>Give up this game?</h2>
          <p>{started(game) ? 'It counts as a loss. You’ll see the whole field, with your wrong flags marked.' : 'You haven’t started yet, so nothing is recorded.'}</p>
          <div className="result-btns">
            <button className="btn danger press" onClick={() => close(giveUp)}>
              Give up
            </button>
            <button className="btn2 press" onClick={() => close()}>
              Keep playing
            </button>
          </div>
        </>
      )}
    </Sheet>
  );

  if (wide) {
    return (
      <div className={`screen game mines-game wide ${w > h ? 'mines-large' : ''}`}>
        <div className="wide-body">
          <div className="mines-pc-board" style={{ width: boardW, height: (boardW * dh) / dw }}>
            {paused ? pausedBlock : board}
          </div>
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
              <span>
                Mines left <b>{left}</b>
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
                  <div className="howcard">
                    <div>
                      <Icon name="mouse" size={20} />
                      <span>
                        <b>Click</b> does what the switch says ({flagMode ? 'Flag' : 'Open'})
                      </span>
                    </div>
                    <div>
                      <Icon name="mflag" size={20} />
                      <span>
                        <b>Right-click</b> does the other ({flagMode ? 'Open' : 'Flag'})
                      </span>
                    </div>
                    <div>
                      <Icon name="openCell" size={20} />
                      <span>
                        <b>Click a number</b> whose flags are complete to open the rest
                      </span>
                    </div>
                  </div>
                  {controls}
                </>
              )}
            </div>
            <div className="kbd">
              Arrow keys move the ring · <kbd>Enter</kbd> or <kbd>O</kbd> open · <kbd>F</kbd> flag · <kbd>Ctrl</kbd>+<kbd>Z</kbd> undo · <kbd>H</kbd> hint (then{' '}
              <kbd>Enter</kbd>, <kbd>←</kbd> <kbd>→</kbd>, <kbd>Esc</kbd> close) · <kbd>Space</kbd> pause
            </div>
          </div>
        </div>
        {sheets}
      </div>
    );
  }

  return (
    <div className="screen game mines-game">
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
        <div className="mines-area">{paused ? <div className="mines-paused">{pausedBlock}</div> : board}</div>
        <div className={`lower ${hintView ? 'hint-slot' : ''} ${paused ? 'dim' : ''}`}>
          <div className={hintView ? 'hint-keep' : undefined}>
            <div className="mhint">{remind}</div>
            {controls}
          </div>
          {hintView && <HintCard view={hintView} {...hintActions} />}
        </div>
      </div>
      {sheets}
    </div>
  );
}

