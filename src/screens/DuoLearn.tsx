// Duo's Learn tab (SPEC §7, §14.12): Basics (The rules, stepped through on a small board; How this
// app works) and a "Lessons coming later" box until the technique lessons arrive in Stage 8.
// Loaded only when the tab is opened. Nothing here is stored.

import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { DOT, TRI, parseDuo } from '../duo/grid';
import { solveDuoUnique } from '../duo/solver';
import type { LearnRoute } from '../learn/route';
import { DuoBoard, DuoSymbol } from '../ui/DuoBoard';
import { Icon, type IconName } from '../ui/Icon';
import { BackBar as SpaceBack } from '../ui/common';

interface Props {
  route: LearnRoute;
  onRoute: (r: LearnRoute) => void;
  /** "‹ Puzzles" on the Learn list: back to the Games start screen. */
  onExit: () => void;
}

export default function DuoLearnScreen({ route, onRoute, onExit }: Props) {
  if (route.page === 'basics' && (route.id === 'rules' || route.id === 'app')) return <BasicsPage key={route.id} id={route.id} onRoute={onRoute} />;
  return <LearnHome onRoute={onRoute} onExit={onExit} />;
}

/** Text with **bold** parts; [1] and [2] become the two symbols. */
function Rich({ text }: { text: string }) {
  const parts = text.split(/\*\*(.+?)\*\*/);
  const syms = (t: string) =>
    t.split(/(\[[12]\])/).map((x, j) =>
      x === '[1]' ? <DuoSymbol key={j} v={DOT} /> : x === '[2]' ? <DuoSymbol key={j} v={TRI} /> : <Fragment key={j}>{x}</Fragment>,
    );
  return <>{parts.map((p, i) => (i % 2 ? <b key={i}>{syms(p)}</b> : <Fragment key={i}>{syms(p)}</Fragment>))}</>;
}

const BASICS: ['rules' | 'app', IconName, string, string][] = [
  ['rules', 'rules', 'The rules', 'Two symbols, no three in a row, half and half, = and ×'],
  ['app', 'phone', 'How this app works', 'Tapping, Paper and Standard, hints, pausing'],
];

function LearnHome({ onRoute, onExit }: { onRoute: (r: LearnRoute) => void; onExit: () => void }) {
  return (
    <div className="screen scroll tabbed">
      <div className="col l-home">
        <SpaceBack label="Puzzles" onBack={onExit} />
        <h1 className="lt space-t">Learn</h1>
        <p className="l-intro">How Duo works. Technique lessons follow in a later update.</p>
        <h2 className="sec-h">Basics</h2>
        <div className="card">
          {BASICS.map(([id, ic, t, d]) => (
            <button key={id} className="lrow press" onClick={() => onRoute({ page: 'basics', id })}>
              <span className="b-ic">
                <Icon name={ic} size={19} />
              </span>
              <span className="lrow-t">
                <span className="t1">{t}</span>
                <span className="t2">{d}</span>
              </span>
              <span className="chevr">
                <Icon name="chevR" size={18} stroke={2} />
              </span>
            </button>
          ))}
        </div>
        <h2 className="sec-h">Techniques</h2>
        <div className="soonbox">
          <span className="soon-ic duo-soon">
            <DuoSymbol v={DOT} size={16} color="currentColor" />
            <DuoSymbol v={TRI} size={16} color="currentColor" />
          </span>
          <div>
            <b>Lessons coming later</b>
            Step-by-step lessons for every technique the Duo puzzles use, level by level, with practice boards.
          </div>
        </div>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ The rules

// A small 6×6 puzzle (one solution) for stepping through the rules.
const RULES_PUZZLE = '....rk....c.r..rf.........l...f.....';

interface RuleStep {
  text: string;
  shade: number[];
  /** Cells shown filled in with their solution symbol (printed symbols always show). */
  show: number[];
  /** Clues shown (default: all). */
  clues?: number[];
}

function ruleSteps(): RuleStep[] {
  const p = parseDuo(RULES_PUZZLE);
  const n = p.n;
  const sol = solveDuoUnique(p)!;
  // A pair of the same symbol with a cell on both ends, in some row.
  let pair: number[] = [];
  for (let r = 0; r < n && !pair.length; r++)
    for (let c = 1; c < n - 2; c++) {
      const i = r * n + c;
      if (sol[i] === sol[i + 1]) {
        pair = [i - 1, i, i + 1, i + 2];
        break;
      }
    }
  const row = p.lines[2];
  const col = p.lines[n + 3];
  const eq = p.clues.findIndex((c) => c.same);
  const x = p.clues.findIndex((c) => !c.same);
  return [
    {
      text: 'Fill every empty cell with one of two symbols, [1] or [2]. The symbols on shaded cells are printed: they are part of the puzzle and never change.',
      shade: [],
      show: [],
    },
    {
      text: '**Never three of the same in a row**, across or down. So two of the same side by side always have the other symbol on both ends.',
      shade: pair,
      show: pair,
      clues: [],
    },
    {
      text: 'Every **row** and every **column** has **as many [1] as [2]**: three of each on this 6×6 board.',
      shade: [...row, ...col],
      show: [...row, ...col],
      clues: [],
    },
    {
      text: 'A small **=** on the line between two cells means they hold the **same** symbol. A **×** means they hold **different** symbols.',
      shade: [p.clues[eq].a, p.clues[eq].b, p.clues[x].a, p.clues[x].b],
      show: [p.clues[eq].a, p.clues[eq].b, p.clues[x].a, p.clues[x].b],
      clues: [eq, x],
    },
    {
      text: 'Every puzzle in the app has **exactly one solution**, and you can always reach it by reasoning. You never have to guess.',
      shade: [],
      show: sol.map((_, i) => i),
    },
  ];
}

function useArrowKeys(k: number, n: number, setK: (k: number) => void) {
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'ArrowRight' && k < n - 1) (e.preventDefault(), setK(k + 1));
      if (e.key === 'ArrowLeft' && k > 0) (e.preventDefault(), setK(k - 1));
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [k, n, setK]);
}

function RulesStepper() {
  const puzzle = useMemo(() => parseDuo(RULES_PUZZLE), []);
  const sol = useMemo(() => solveDuoUnique(puzzle)!, [puzzle]);
  const steps = useMemo(ruleSteps, []);
  const [k, setK] = useState(0);
  useArrowKeys(k, steps.length, setK);
  const st = steps[k];
  const values = useMemo(() => sol.map((v, i) => (puzzle.givens[i] || st.show.includes(i) ? v : 0)), [sol, puzzle, st]);
  const shade = useMemo(() => new Set(st.shade), [st]);
  const showClues = useMemo(() => (st.clues ? new Set(st.clues) : undefined), [st]);
  const last = k === steps.length - 1;
  return (
    <div className="lx">
      <div className="lx-head">
        <div className="l-ttl">
          <h1>The rules</h1>
        </div>
        <div className="prose">
          <p>
            Fill the grid with <DuoSymbol v={DOT} /> and <DuoSymbol v={TRI} /> so that no three of the same are in a row, every row and column is half and half, and
            every <b>=</b> and <b>×</b> is true.
          </p>
        </div>
        <div style={{ height: 14 }} />
      </div>
      <div className="lx-board">
        <div className="board-box l-board">
          <DuoBoard puzzle={puzzle} values={values} shade={shade} showClues={showClues} label="Duo rules" />
        </div>
      </div>
      <div className="lx-side">
        <div className="stepbox" aria-live="polite">
          <div className="sn">
            Step {k + 1} of {steps.length}
          </div>
          <div className="st-stack">
            {steps.map((x, j) => (
              <div key={j} className={j === k ? 'on' : ''} aria-hidden={j !== k}>
                <Rich text={x.text} />
              </div>
            ))}
          </div>
        </div>
        <div className="stepctl">
          <button className="sb-btn back press" disabled={k === 0} onClick={() => setK(k - 1)}>
            <Icon name="chev" size={18} stroke={2.2} />
            Back
          </button>
          <span className="dots" aria-label={`Step ${k + 1} of ${steps.length}`}>
            {steps.map((_, j) => (
              <i key={j} className={j === k ? 'on' : ''} />
            ))}
          </span>
          <button className="sb-btn next press" onClick={() => setK(last ? 0 : k + 1)}>
            {last ? 'Start over' : 'Next'}
            {!last && <Icon name="chevR" size={18} stroke={2.2} />}
          </button>
        </div>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ Basics pages

function BasicsPage({ id, onRoute }: { id: 'rules' | 'app'; onRoute: (r: LearnRoute) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    ref.current?.scrollTo(0, 0);
  }, [id]);
  const back = () => onRoute({ page: 'home' });
  const sec = (h: string, ...ps: string[]) => (
    <section key={h} className="b-sec">
      <h2>{h}</h2>
      {ps.map((p, i) => (
        <p key={i}>
          <Rich text={p} />
        </p>
      ))}
    </section>
  );
  return (
    <div className="screen scroll tabbed" ref={ref}>
      <div className={`col l-page ${id === 'rules' ? '' : 'l-text'}`}>
        <div className="l-nav">
          <button className="tb-back" onClick={back}>
            <Icon name="chev" size={24} stroke={2} />
            Learn
          </button>
        </div>
        {id === 'rules' && <RulesStepper />}
        {id === 'app' && (
          <>
            <div className="l-ttl">
              <h1>How this app works</h1>
            </div>
            {sec(
              'Filling cells',
              'Tap an empty cell once for [1], twice for [2], and a third time to clear it. Printed symbols (on shaded cells) can’t be changed.',
              'The cell you touched last has a thin ring: **Erase** empties it. **Undo** steps back one move at a time.',
            )}
            {sec(
              'Paper and Standard',
              '**Paper** (the default) is like solving on paper: no help. The one exception: if your symbol breaks a rule against something printed on the board, that printed thing lights up red. That is three in a row with a printed symbol, or an = or × that isn’t true. When every cell is filled but something is wrong, the app tells you, without saying where.',
              '**Standard** turns a wrong symbol red as soon as you move on to another cell, and it counts as a mistake. (You can tap through [1] on the way to [2] without it counting.) Three mistakes and the game is lost. Right symbols lock.',
            )}
            {sec('Hints', 'A **hint** fills in one correct symbol: in the ringed cell if it’s empty, otherwise the easiest one to work out. Hinted symbols have a small orange dot. Use as many as you like; they’re counted for each game.')}
            {sec('Pausing and giving up', 'Tap the timer to pause; the board is hidden until you continue. From the **•••** menu you can give up at any time: the solution is shown, with your wrong symbols marked.')}
            {sec('On the PC', 'Click works like a tap. With the keyboard: arrow keys move the ring, **1** for [1], **2** for [2] (press it again to clear), **Enter** to cycle like a tap, **Backspace** to erase, **Ctrl+Z** to undo, **H** for a hint and **Space** to pause.')}
          </>
        )}
      </div>
    </div>
  );
}
