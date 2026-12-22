// Mines' Learn tab (SPEC §5A.6, §14.15): Basics (The rules, stepped through on a small field; How
// this app works), then "Lessons coming later" (the technique lessons are Stage 11). Loaded only
// when the tab is opened. Nothing here is stored.

import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { LearnRoute } from '../learn/route';
import { fieldFromString, floodOpen, neighbours } from '../mines/field';
import { Icon, type IconName } from '../ui/Icon';
import { MinesBoard } from '../ui/MinesBoard';
import type { MinesMarks } from '../hints/mines';
import { BackBar as SpaceBack } from '../ui/common';
import { Rich, useArrowKeys } from './LessonKit';

interface Props {
  route: LearnRoute;
  onRoute: (r: LearnRoute) => void;
  /** "‹ Puzzles" on the Learn list: back to the Games start screen. */
  onExit: () => void;
}

export default function MinesLearnScreen({ route, onRoute, onExit }: Props) {
  if (route.page === 'basics' && (route.id === 'rules' || route.id === 'app')) return <BasicsPage key={route.id} id={route.id} onRoute={onRoute} />;
  return <LearnHome onRoute={onRoute} onExit={onExit} />;
}

const BASICS: ['rules' | 'app', IconName, string, string][] = [
  ['rules', 'rules', 'The rules', 'Numbers, mines, flags, and no guessing'],
  ['app', 'phone', 'How this app works', 'Open and Flag, holding a cell, zoom, Paper and Standard, hints'],
];

function LearnHome({ onRoute, onExit }: { onRoute: (r: LearnRoute) => void; onExit: () => void }) {
  return (
    <div className="screen scroll tabbed">
      <div className="col l-home">
        <SpaceBack label="Puzzles" onBack={onExit} />
        <h1 className="lt space-t">Learn</h1>
        <p className="l-intro">Start with the basics: the rules, and how Mines works in this app.</p>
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
          <span className="soon-ic">
            <Icon name="book" size={22} />
          </span>
          <div>
            <b>Lessons coming later</b>
            One lesson for each technique the hints use (Count is full, All must be mines, Overlap, Mines left, What if), with an example to step through and
            positions to try.
          </div>
        </div>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ The rules

// A small 7×7 field with 7 mines for stepping through the rules.
const W = 7;
const RULES_FIELD = ['0000010', '0000000', '0010001', '0000000', '1000100', '0000000', '0100001'].join('');

interface RuleStep {
  text: string;
  cells: string;
  marks?: MinesMarks;
}

function ruleSteps(): RuleStep[] {
  const f = fieldFromString(W, W, RULES_FIELD);
  const N = W * W;
  const nb = neighbours(W, W);
  const closed = '0'.repeat(N);
  const set = (s: string, cells: number[], ch: string) => {
    const a = [...s];
    for (const c of cells) a[c] = ch;
    return a.join('');
  };
  const one = 3 * W + 2; // a 1 next to a mine
  const flood = floodOpen(f, 0, new Uint8Array(N));
  const afterFlood = set(closed, flood, '1');
  const mines = [...Array(N).keys()].filter((i) => f.mine[i]);
  const flagged = set(afterFlood, [2 * W + 2], '2');
  const solved = set(set(closed, [...Array(N).keys()].filter((i) => !f.mine[i]), '1'), mines, '2');
  return [
    { text: 'Some of the cells hide a **mine**. Your job: open every cell that doesn’t.', cells: closed },
    {
      text: 'Open a safe cell and it shows a **number**: how many of its **8 neighbours** are mines. This 1 has exactly one mine around it.',
      cells: set(closed, [one], '1'),
      marks: { spot: [one, ...nb[one]], keys: [one] },
    },
    {
      text: 'A cell with **no mines** around it shows nothing and opens its neighbours by itself, and so on. That’s how one tap can open a whole area.',
      cells: afterFlood,
      marks: { spot: flood },
    },
    {
      text: 'Put a **flag** on a cell you’re sure is a mine. The counter shows the **mines left**: all the mines minus your flags.',
      cells: flagged,
    },
    {
      text: 'You win when **every safe cell is open**; flags aren’t needed. Every field in the app can be solved by reasoning alone from your first tap: you **never have to guess**.',
      cells: solved,
    },
  ];
}

function RulesStepper() {
  const field = useMemo(() => fieldFromString(W, W, RULES_FIELD), []);
  const steps = useMemo(ruleSteps, []);
  const [k, setK] = useState(0);
  useArrowKeys(k, steps.length, setK);
  const st = steps[k];
  const last = k === steps.length - 1;
  const width = Math.min(typeof window === 'undefined' ? 320 : window.innerWidth - 40, 340);
  return (
    <div className="lx">
      <div className="lx-head">
        <div className="l-ttl">
          <h1>The rules</h1>
        </div>
        <div className="prose">
          <p>
            Open every cell that has no mine. A <b>number</b> tells you how many of its 8 neighbours are mines.
          </p>
        </div>
        <div style={{ height: 14 }} />
      </div>
      <div className="lx-board">
        <div className="mines-lboard">
          <MinesBoard w={W} h={W} cells={st.cells} field={field} marks={st.marks} width={width} label="Mines rules" />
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
              'Sizes',
              'Mines has no levels, only three sizes: **Small** 9×9 with 10 mines, **Medium** 16×16 with 40 and **Large** 30×16 with 99. On the phone Large stands upright, 16 wide and 30 tall.',
            )}
            {sec(
              'The first tap',
              'A new game starts with every cell closed. **Tap any cell to start**: the app then picks a field where that cell opens an area, and from there the whole field can be solved without guessing. The timer starts with that tap.',
            )}
            {sec(
              'Open and Flag',
              'The **Open | Flag** switch under the board decides what a tap does. **Holding** a cell for a moment does the other one: a thin orange ring fills, then the cell is flagged (or opened). A tap acts when your finger lifts, so holding or zooming never opens a cell by mistake.',
              'Tap a **number** whose flags are all placed to open the rest of its neighbours in one go. The number on the Flag side of the switch is the **mines left**.',
              '**Undo** takes back flags. An opened cell can’t be closed again.',
            )}
            {sec(
              'Zoom',
              'On Medium and Large, pinch to zoom in and drag to move around. While you’re zoomed in, a small map in the corner shows where you are, and the round button zooms back out to the whole field.',
            )}
            {sec(
              'Paper and Standard',
              '**Paper** (the default) is the classic game: opening a mine ends the game at once. Flags are never checked.',
              '**Standard** shows a mine you open in red and lets you play on, but it counts as a mistake. A flag on a safe cell turns red and counts too. Three mistakes and the game is lost.',
            )}
            {sec(
              'Hints',
              'A **hint** shows you where to look, then explains the next step one sentence at a time, and **Do it** makes the move: it opens the safe cells or puts flags (with a small orange dot; you can’t take those away). If one of your flags is wrong, the hint tells you that first. Every hint you open is counted.',
            )}
            {sec(
              'Pausing and giving up',
              'Tap the timer to pause; the board is hidden until you continue. From the **•••** menu you can give up: the whole field is shown, with your wrong flags marked.',
            )}
            {sec(
              'On the PC',
              'A click does what the switch says and a **right-click** does the other. With the keyboard: arrow keys move the ring, **Enter** or **O** opens, **F** flags, **Ctrl+Z** undoes a flag, **H** gives a hint and **Space** pauses.',
            )}
          </>
        )}
      </div>
    </div>
  );
}
