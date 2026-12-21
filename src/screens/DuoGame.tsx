// The Duo game screen (SPEC §5.4–5.5, §14.12). Same pattern as Stars: saved after every move,
// timer and pause, the game ends Won / Lost / Gave up.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { finishActiveGame, saveActiveGame } from '../data/repo';
import { DOT, TRI } from '../duo/grid';
import {
  erase,
  findClashes,
  isFull,
  isLost,
  isSolved,
  isWrong,
  placeHinted,
  puzzleOf,
  settle,
  tap,
  toggleValue,
  undo,
} from '../duo/logic';
import { GAMES, MAX_MISTAKES, MODE_NAMES, type DuoActive, type GameRecord, type Result, type Settings } from '../game/types';
import { DUO_MISTAKE_TEXT, DUO_TECH_NAME, duoHint, type DuoHint } from '../hints/duo';
import { DUO_TECH_LEVEL, type DuoTech } from '../duo/techniques';
import { DuoBoard, DuoSymbol, type DuoLessonLook } from '../ui/DuoBoard';
import { HintCard, dropKeptHint, hintKey, keepHint, keptHint, type HintActions, type HintStage, type HintView } from '../ui/HintCard';
import { Icon } from '../ui/Icon';
import { Sheet, formatTime, press, useWide } from '../ui/common';

interface Props {
  initial: DuoActive;
  settings: Settings;
  onExit: () => void;
  onFinished: (record: GameRecord, snapshot: DuoActive) => void;
  /** "Learn this technique →": open the lesson (the game is saved and paused first). */
  onLearn: (tech: DuoTech) => void;
}

/** An open hint (SPEC §12 Stage 9): what it found, how far I've read, and the ringed cell it was asked from. */
interface OpenHint {
  h: DuoHint;
  stage: HintStage;
  k: number;
  prefer: number | null;
}

/** Back from a lesson: the same hint, worked out again from the same board. */
function restoreHint(g: DuoActive): OpenHint | null {
  const kept = keptHint(g.gameId, g.hints);
  if (!kept) return null;
  const h = duoHint(g, kept.prefer);
  return h ? { h, stage: kept.stage, k: kept.k, prefer: kept.prefer } : null;
}

type SheetKind = null | 'giveUp' | 'notSolved';

export function DuoGame({ initial, settings, onExit, onFinished, onLearn }: Props) {
  const wide = useWide();
  // A symbol left pending when the game was last closed is judged now (the ring is gone).
  const [game, setGame] = useState(() => settle(initial));
  const [ring, setRingState] = useState<number | null>(null);
  const ringRef = useRef<number | null>(null);
  const setRing = useCallback((i: number | null) => {
    ringRef.current = i;
    setRingState(i);
  }, []);
  const [paused, setPaused] = useState(false);
  const [sheet, setSheet] = useState<SheetKind>(null);
  const [elapsed, setElapsed] = useState(initial.elapsedMs);
  const [hint, setHint] = useState<OpenHint | null>(() => restoreHint(settle(initial)));
  useEffect(dropKeptHint, []);

  const gameRef = useRef(game);
  const clock = useRef<{ base: number; since: number | null }>({ base: initial.elapsedMs, since: performance.now() });
  const saving = useRef<Promise<void>>(Promise.resolve());
  const ending = useRef(false);

  const puzzle = puzzleOf(game);
  const n = game.size;
  const getElapsed = () => clock.current.base + (clock.current.since !== null ? performance.now() - clock.current.since : 0);

  const persist = useCallback((g: DuoActive) => {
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

  const commit = useCallback(
    (next: DuoActive) => {
      // A full board: judge the last symbol at once.
      if (isFull(next)) next = settle(next);
      gameRef.current = next;
      setGame(next);
      persist(next);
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

  /** Touch-down on a cell: it reacts at once (SPEC §14.8). */
  const onPress = useCallback(
    (i: number) => {
      if (inputBlocked) return;
      setHint(null); // tapping the board closes the hint card, and the tap works as usual
      setRing(i);
      const next = tap(gameRef.current, i);
      if (next) commit(next);
    },
    [inputBlocked, commit, setRing],
  );

  /** Judge a pending symbol (Standard) before doing something else. */
  const settleNow = useCallback(() => {
    const g = gameRef.current;
    if (g.pending !== null) commit(settle(g));
  }, [commit]);

  const onErase = useCallback(() => {
    const at = ringRef.current;
    if (inputBlocked || at === null) return;
    const g = gameRef.current;
    const next = erase(g, at);
    if (next) commit(next);
    else if (g.pending !== null && g.pending !== at) commit(settle(g));
  }, [inputBlocked, commit]);

  const onUndo = useCallback(() => {
    if (inputBlocked) return;
    const r = undo(gameRef.current);
    if (!r) return;
    setRing(r.cell);
    commit(r.game);
  }, [inputBlocked, commit, setRing]);

  /** Every tap on Hint counts as one hint (a pending symbol is judged first); the card then shows the nudge (or a mistake). */
  const onHint = useCallback(() => {
    if (inputBlocked || hint) return;
    const g = settle(gameRef.current);
    const prefer = ringRef.current;
    const h = duoHint(g, prefer);
    if (!h) {
      if (g !== gameRef.current) commit(g);
      return;
    }
    const next = { ...g, hints: g.hints + 1 };
    commit(next);
    if (isLost(next)) return;
    if (h.kind === 'wrong') setRing(h.cell);
    setHint({ h, stage: 'nudge', k: 0, prefer });
  }, [inputBlocked, hint, commit, setRing]);

  const hintActions: HintActions = {
    onClose: () => setHint(null),
    onStep: (k) => setHint((x) => (x ? { ...x, stage: 'why', k } : x)),
    onDo: () => {
      if (!hint || hint.h.kind !== 'step') return;
      const place = hint.h.place;
      setHint(null);
      setRing(place[0][0]);
      commit(placeHinted(gameRef.current, place));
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
      ? { kind: 'wrong', line: DUO_MISTAKE_TEXT }
      : {
          kind: 'step',
          name: DUO_TECH_NAME[hint.h.tech],
          level: DUO_TECH_LEVEL[hint.h.tech],
          levels: 4,
          texts: hint.h.steps.map((x) => x.text),
          stage: hint.stage,
          k: hint.k,
        };
  const hintRef = useRef({ view: hintView, actions: hintActions });
  hintRef.current = { view: hintView, actions: hintActions };

  const onPause = useCallback(() => {
    settleNow();
    pause();
  }, [settleNow, pause]);

  const goBack = () => {
    pauseClock();
    persist(gameRef.current);
    void saving.current.then(onExit);
  };

  // ------------------------------------------------------------ keyboard (SPEC §5.4)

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
          onPause();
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
        if (to !== cur) settleNow();
        setRing(to);
        return;
      }
      const at = ringRef.current;
      const k = e.key.toLowerCase();
      if ((e.key === '1' || e.key === '2') && at !== null) {
        e.preventDefault();
        const next = toggleValue(gameRef.current, at, e.key === '1' ? DOT : TRI);
        if (next) commit(next);
      } else if (e.key === 'Enter' && at !== null) {
        e.preventDefault();
        const next = tap(gameRef.current, at);
        if (next) commit(next);
      } else if (e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault();
        onErase();
      } else if (k === 'h') {
        e.preventDefault();
        onHint();
      } else if (e.key === ' ' || k === 'p') {
        e.preventDefault();
        onPause();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [paused, sheet, n, onErase, onUndo, onHint, onPause, resume, commit, setRing, settleNow]);

  // ------------------------------------------------------------ view

  const values = useMemo(() => [...game.values].map(Number), [game.values]);
  const wrong = useMemo(() => {
    const s = new Set<number>();
    if (game.mode === 'standard') for (let i = 0; i < n * n; i++) if (isWrong(game, i)) s.add(i);
    return s;
  }, [game, n]);
  const hinted = useMemo(() => new Set(game.hinted), [game.hinted]);
  const clashes = useMemo(() => findClashes(game), [game]);

  /** The board while a hint is open: the step's highlights, or the wrong cell. */
  const hintLook: DuoLessonLook | undefined = !hint
    ? undefined
    : hint.h.kind === 'wrong'
      ? { wrongAt: hint.h.cell }
      : hint.h.steps[hint.stage === 'nudge' ? 0 : hint.k].marks;
  const hintRed = useMemo(() => (hint?.h.kind === 'wrong' ? new Set([hint.h.cell]) : undefined), [hint]);
  const title = `${GAMES.duo.levels[game.difficulty]} · ${MODE_NAMES[game.mode]}`;
  const time = formatTime(elapsed);

  const timerBtn = (
    <button className="timer press" onClick={paused ? resume : onPause} aria-label={paused ? 'Continue' : 'Pause'}>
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
        <DuoBoard
          puzzle={puzzle}
          values={values}
          ring={ring}
          wrong={wrong}
          hinted={hinted}
          clashCells={clashes.cells}
          clashClues={clashes.clues}
          redCells={hintRed}
          lesson={hintLook}
          onPress={onPress}
        />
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
    <button
      className="tb-more"
      onClick={() => {
        settleNow();
        setSheet('giveUp');
      }}
      aria-label="Game menu"
    >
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
            <p>It counts as a loss. You'll see the solution with your wrong symbols marked.</p>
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
      <div className="screen game stars-game duo-game wide">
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
                  <span className="hc-syms">
                    <DuoSymbol v={DOT} size={16} />
                    <DuoSymbol v={TRI} size={16} />
                  </span>
                  <span>
                    <b>Click</b> once for <DuoSymbol v={DOT} />, twice for <DuoSymbol v={TRI} />, three times to clear
                  </span>
                </div>
              </div>
              {controls}
            </div>
            )}
            <div className="kbd">
              Arrow keys move the ring · <kbd>1</kbd> <DuoSymbol v={DOT} size={11} /> · <kbd>2</kbd> <DuoSymbol v={TRI} size={11} /> · <kbd>Enter</kbd> cycle ·{' '}
              <kbd>Backspace</kbd> erase · <kbd>Ctrl</kbd>+<kbd>Z</kbd> undo · <kbd>H</kbd> hint (then <kbd>Enter</kbd>, <kbd>←</kbd> <kbd>→</kbd>, <kbd>L</kbd> learn, <kbd>Esc</kbd> close) · <kbd>Space</kbd> pause
            </div>
          </div>
        </div>
        {sheets}
      </div>
    );
  }

  return (
    <div className="screen game stars-game duo-game">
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
              Tap: <DuoSymbol v={DOT} /> → <DuoSymbol v={TRI} /> → empty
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
