// The Stars game screen (SPEC §4.4–4.6, §14.11). Same pattern as Sudoku's Game.tsx: saved after
// every move, timer and pause, the game ends Won / Lost / Gave up.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { finishActiveGame, saveActiveGame } from '../data/repo';
import { GAMES, MAX_MISTAKES, MODE_NAMES, type GameRecord, type Result, type Settings, type StarsActive } from '../game/types';
import {
  CROSS,
  STAR,
  crossCells,
  erase,
  isFull,
  isHinted,
  isLost,
  isSolved,
  isWrongStar,
  markAt,
  placeHinted,
  puzzleOf,
  tap,
  toggleCross,
  toggleStar,
  undo,
} from '../stars/logic';
import { STARS_TECH_NAME, starsHint, starsMistakeText, type StarsHint } from '../hints/stars';
import { STARS_TECH_LEVEL, type StarsTech } from '../stars/techniques';
import { HintCard, dropKeptHint, hintKey, keepHint, keptHint, type HintActions, type HintStage, type HintView } from '../ui/HintCard';
import { Icon } from '../ui/Icon';
import { STAR_PATH, StarsBoard, type CellLook, type StarsLessonLook } from '../ui/StarsBoard';
import { Sheet, formatTime, press, useWide } from '../ui/common';

interface Props {
  initial: StarsActive;
  settings: Settings;
  onExit: () => void;
  onFinished: (record: GameRecord, snapshot: StarsActive) => void;
  /** "Learn this technique →": open the lesson (the game is saved and paused first). */
  onLearn: (tech: StarsTech) => void;
}

/** An open hint (SPEC §12 Stage 9): what it found, how far I've read, and the ringed cell it was asked from. */
interface OpenHint {
  h: StarsHint;
  stage: HintStage;
  k: number;
  prefer: number | null;
}

/** Back from a lesson: the same hint, worked out again from the same board. */
function restoreHint(g: StarsActive): OpenHint | null {
  const kept = keptHint(g.gameId, g.hints);
  if (!kept) return null;
  const h = starsHint(g, kept.prefer);
  return h ? { h, stage: kept.stage, k: kept.k, prefer: kept.prefer } : null;
}

type SheetKind = null | 'giveUp' | 'notSolved';

export const StarIcon = ({ size = 13 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{ display: 'inline-block', verticalAlign: -2 }}>
    <path d={STAR_PATH} fill="currentColor" />
  </svg>
);
export const CrossIcon = ({ size = 13 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{ display: 'inline-block', verticalAlign: -2 }}>
    <path d="M7 7l10 10M17 7 7 17" stroke="var(--xmark)" strokeWidth="2.4" strokeLinecap="round" />
  </svg>
);

export function StarsGame({ initial, settings, onExit, onFinished, onLearn }: Props) {
  const wide = useWide();
  const [game, setGame] = useState(initial);
  const [ring, setRingState] = useState<number | null>(null);
  /** The ring's cell, always current (keys can arrive faster than re-renders). */
  const ringRef = useRef<number | null>(null);
  const setRing = useCallback((i: number | null) => {
    ringRef.current = i;
    setRingState(i);
  }, []);
  const [paused, setPaused] = useState(false);
  const [sheet, setSheet] = useState<SheetKind>(null);
  const [elapsed, setElapsed] = useState(initial.elapsedMs);
  const [hint, setHint] = useState<OpenHint | null>(() => restoreHint(initial));
  useEffect(dropKeptHint, []);

  const gameRef = useRef(game);
  const clock = useRef<{ base: number; since: number | null }>({ base: initial.elapsedMs, since: performance.now() });
  const saving = useRef<Promise<void>>(Promise.resolve());
  const ending = useRef(false);
  /** While a finger is down: the game before that press, and whether it has turned into a drag. */
  const gesture = useRef<{ before: StarsActive; start: number; dragging: boolean } | null>(null);

  const puzzle = puzzleOf(game);
  const n = game.size;
  const getElapsed = () => clock.current.base + (clock.current.since !== null ? performance.now() - clock.current.since : 0);

  const persist = useCallback((g: StarsActive) => {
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
      if (delayMs) await new Promise((r) => window.setTimeout(r, delayMs));
      await saving.current;
      const record = await finishActiveGame(final, result);
      onFinished(record, final);
    },
    [onFinished],
  );

  /** `check` = look for the end of the game (not while a drag is still going on). */
  const commit = useCallback(
    (next: StarsActive, check = true) => {
      gameRef.current = next;
      setGame(next);
      persist(next);
      if (!check) return;
      if (isLost(next)) void end('lost', 700);
      else if (isFull(next)) {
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

  /** Touch-down on a cell: it reacts at once, like a tap (SPEC §14.8). */
  const onPress = useCallback(
    (i: number) => {
      if (inputBlocked) return;
      setHint(null); // tapping the board closes the hint card, and the tap works as usual
      const before = gameRef.current;
      gesture.current = { before, start: i, dragging: false };
      setRing(i);
      const r = tap(before, i, settings.autoX);
      if (r) commit(r.game, false);
    },
    [inputBlocked, settings.autoX, commit, setRing],
  );

  /**
   * The finger moved on: it's a drag. The first cell's tap is taken back (a drag only adds ✕),
   * then ✕ go on every empty cell passed, all in one undo step.
   */
  const onDrag = useCallback(
    (cells: number[]) => {
      const gst = gesture.current;
      if (!gst || inputBlocked) return;
      let g = gameRef.current;
      let merge = true;
      if (!gst.dragging) {
        gst.dragging = true;
        g = gst.before;
        const first = crossCells(g, [gst.start], false);
        if (first) g = first;
        else merge = false;
      }
      const next = crossCells(g, cells, merge);
      setRing(cells[cells.length - 1]);
      if (next) commit(next, false);
      else if (g !== gameRef.current) commit(g, false);
    },
    [inputBlocked, commit, setRing],
  );

  const onRelease = useCallback(() => {
    if (!gesture.current) return;
    gesture.current = null;
    commit(gameRef.current);
  }, [commit]);

  const onErase = useCallback(() => {
    const at = ringRef.current;
    if (inputBlocked || at === null) return;
    const next = erase(gameRef.current, at);
    if (next) commit(next);
  }, [inputBlocked, commit]);

  const onUndo = useCallback(() => {
    if (inputBlocked) return;
    const r = undo(gameRef.current);
    if (!r) return;
    setRing(r.cell);
    commit(r.game);
  }, [inputBlocked, commit, setRing]);

  /** Every tap on Hint counts as one hint; the card then shows the nudge (or a mistake). */
  const onHint = useCallback(() => {
    if (inputBlocked || hint) return;
    const g = gameRef.current;
    const prefer = ringRef.current;
    const h = starsHint(g, prefer);
    if (!h) return;
    commit({ ...g, hints: g.hints + 1 });
    if (h.kind === 'wrong') setRing(h.cell);
    setHint({ h, stage: 'nudge', k: 0, prefer });
  }, [inputBlocked, hint, commit, setRing]);

  const hintActions: HintActions = {
    onClose: () => setHint(null),
    onStep: (k) => setHint((x) => (x ? { ...x, stage: 'why', k } : x)),
    onDo: () => {
      if (!hint || hint.h.kind !== 'step') return;
      const g = gameRef.current;
      const { star, elims } = hint.h;
      setHint(null);
      if (star !== undefined) {
        setRing(star);
        commit(placeHinted(g, star, settings.autoX));
      } else {
        const next = crossCells(g, elims, false);
        if (elims.length) setRing(elims[0]);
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
      ? { kind: 'wrong', line: starsMistakeText(hint.h.what) }
      : {
          kind: 'step',
          name: STARS_TECH_NAME[hint.h.tech],
          level: STARS_TECH_LEVEL[hint.h.tech],
          levels: 4,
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

  // ------------------------------------------------------------ keyboard (SPEC §4.4)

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
      const moves: Record<string, [number, number]> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
      if (moves[e.key]) {
        e.preventDefault();
        const [dr, dc] = moves[e.key];
        const cur = ringRef.current;
        const from = cur ?? Math.floor(n / 2) * n + Math.floor(n / 2);
        const to = cur === null ? from : ((Math.floor(from / n) + dr + n) % n) * n + (((from % n) + dc + n) % n);
        setRing(to);
        // Shift + arrows: ✕ on each empty cell the ring passes (the keyboard's drag).
        if (e.shiftKey) {
          const next = crossCells(gameRef.current, [from, to], false);
          if (next) commit(next);
        }
        return;
      }
      const k = e.key.toLowerCase();
      const at = ringRef.current;
      if (k === 'x' && at !== null) {
        e.preventDefault();
        const r = toggleCross(gameRef.current, at, settings.autoX);
        if (r) commit(r.game);
      } else if ((k === 's' || e.key === 'Enter') && at !== null) {
        e.preventDefault();
        const r = toggleStar(gameRef.current, at, settings.autoX);
        if (r) commit(r.game);
      } else if (e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault();
        onErase();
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
  }, [paused, sheet, n, settings.autoX, onErase, onUndo, onHint, pause, resume, commit, setRing]);

  // ------------------------------------------------------------ view

  const look: CellLook[] = useMemo(
    () =>
      Array.from({ length: n * n }, (_, i) => {
        const m = markAt(game, i);
        if (m === STAR) {
          if (isHinted(game, i)) return 'hint';
          if (game.mode === 'standard' && isWrongStar(game, i)) return 'wrong';
          return 'star';
        }
        return m === CROSS ? 'cross' : null;
      }),
    [game, n],
  );
  /** The board while a hint is open: the step's highlights (spotlight, red ✕ …), or the wrong cell. */
  const hintLook: StarsLessonLook | undefined = !hint
    ? undefined
    : hint.h.kind === 'wrong'
      ? { bad: hint.h.cell }
      : { ...hint.h.steps[hint.stage === 'nudge' ? 0 : hint.k].marks, implied: hint.h.implied };
  const title = `${GAMES.stars.levels[game.difficulty]} · ${MODE_NAMES[game.mode]}`;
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
        <StarsBoard puzzle={puzzle} tints={game.givens} look={look} ring={ring} lesson={hintLook} onPress={onPress} onDrag={onDrag} onRelease={onRelease} />
      )}
    </div>
  );

  const controls = (
    <div className="ctrls stars-ctrls">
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
      <button className="ctl press" {...press(onHint)}>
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
    <>
      <Sheet open={sheet === 'giveUp'} onClose={() => setSheet(null)}>
        {(close) => (
          <>
            <h2>Give up this game?</h2>
            <p>It counts as a loss. You'll see the solution with your wrong stars marked.</p>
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
      <div className="screen game stars-game wide">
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
            {hintView ? (
              <div className={`lower ${paused ? 'dim' : ''}`}>
                <HintCard view={hintView} {...hintActions} />
              </div>
            ) : (
            <div className={`lower ${paused ? 'dim' : ''}`}>
              <div className="howcard">
                <div>
                  <CrossIcon size={18} />
                  <span>
                    <b>Click</b> once for ✕, twice for <StarIcon />, three times to clear
                  </span>
                </div>
                <div>
                  <CrossIcon size={18} />
                  <span>
                    <b>Drag</b> with the mouse to put ✕ on many cells
                  </span>
                </div>
              </div>
              {controls}
            </div>
            )}
            <div className="kbd">
              Arrow keys move the ring · <kbd>X</kbd> ✕ · <kbd>S</kbd> or <kbd>Enter</kbd> ★ · <kbd>Shift</kbd>+arrows ✕ as you go ·{' '}
              <kbd>Backspace</kbd> erase · <kbd>Ctrl</kbd>+<kbd>Z</kbd> undo · <kbd>H</kbd> hint (then <kbd>Enter</kbd>, <kbd>←</kbd> <kbd>→</kbd>, <kbd>L</kbd> learn, <kbd>Esc</kbd> close) · <kbd>Space</kbd> pause
            </div>
          </div>
        </div>
        {sheets}
      </div>
    );
  }

  return (
    <div className="screen game stars-game">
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
          <div className={hintView ? 'hint-keep' : undefined}>
            <div className="mhint">
              Tap: <CrossIcon /> → <StarIcon size={12} /> → empty · Drag: <CrossIcon />
            </div>
            {controls}
          </div>
          {hintView && <HintCard view={hintView} {...hintActions} />}
        </div>
      </div>
      {sheets}
    </div>
  );
}
