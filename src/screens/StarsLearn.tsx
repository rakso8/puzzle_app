// Stars' Learn tab (SPEC §7, §14.11): Basics (The rules, stepped through on a small board; How this
// app works) and a "Lessons coming later" box until the technique lessons arrive in Stage 8.
// Loaded only when the tab is opened. Nothing here is stored.

import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { LearnRoute } from '../learn/route';
import { parseStars } from '../stars/grid';
import { solveUnique } from '../stars/solver';
import { Icon, type IconName } from '../ui/Icon';
import { StarsBoard, type CellLook } from '../ui/StarsBoard';
import { BackBar as SpaceBack } from '../ui/common';
import { StarIcon } from './StarsGame';

interface Props {
  route: LearnRoute;
  onRoute: (r: LearnRoute) => void;
  /** "‹ Puzzles" on the Learn list: back to the Games start screen. */
  onExit: () => void;
}

export default function StarsLearnScreen({ route, onRoute, onExit }: Props) {
  if (route.page === 'basics' && (route.id === 'rules' || route.id === 'app')) return <BasicsPage key={route.id} id={route.id} onRoute={onRoute} />;
  return <LearnHome onRoute={onRoute} onExit={onExit} />;
}

/** Text with **bold** parts. */
function Rich({ text }: { text: string }) {
  const parts = text.split(/\*\*(.+?)\*\*/);
  return <>{parts.map((p, i) => (i % 2 ? <b key={i}>{p}</b> : <Fragment key={i}>{p}</Fragment>))}</>;
}

const BASICS: ['rules' | 'app', IconName, string, string][] = [
  ['rules', 'rules', 'The rules', 'Rows, columns, regions, and no touching'],
  ['app', 'phone', 'How this app works', 'Marking ✕ and ★, Auto-✕, Paper and Standard, hints'],
];

function LearnHome({ onRoute, onExit }: { onRoute: (r: LearnRoute) => void; onExit: () => void }) {
  return (
    <div className="screen scroll tabbed">
      <div className="col l-home">
        <SpaceBack label="Puzzles" onBack={onExit} />
        <h1 className="lt space-t">Learn</h1>
        <p className="l-intro">How Stars works. Technique lessons follow in a later update.</p>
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
            <StarIcon size={22} />
          </span>
          <div>
            <b>Lessons coming later</b>
            Step-by-step lessons for every technique the Stars puzzles use, level by level, with practice boards.
          </div>
        </div>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ The rules

// A small 7×7 puzzle (one solution) for stepping through the rules; the letters pick the tints.
const RULES_REGIONS = 'caaaabbcaaaaabcccddbbcddddddccddeedfeeeegdfffgggd';
const RULES_TINTS = [...RULES_REGIONS].map((ch) => 'bdfcage'['abcdefg'.indexOf(ch)]).join('');

interface RuleStep {
  text: string;
  shade: number[];
  stars: number[];
  crosses?: number[];
}

function ruleSteps(): { steps: RuleStep[]; n: number } {
  const p = parseStars(RULES_REGIONS);
  const n = p.n;
  const sol = solveUnique(p)!;
  const starIn = (u: number) => sol.find((i) => p.unitsOf[i].includes(u))!;
  const row = 2,
    col = n + 4,
    reg = 2 * n + p.regionIds.indexOf(p.region[24]);
  const centre = starIn(4); // the star in row 5
  return {
    n,
    steps: [
      { text: 'Every **row** needs exactly **one star**.', shade: p.units[row], stars: [starIn(row)] },
      { text: 'Every **column** needs exactly one star too.', shade: p.units[col], stars: [starIn(col)] },
      {
        text: 'The board is split into coloured **regions**, inside the thick lines. Every region needs exactly one star as well. A 7×7 board has 7 regions, so 7 stars in all.',
        shade: p.units[reg],
        stars: [starIn(reg)],
      },
      {
        text: 'Stars may never touch, **not even corner to corner**. So a star rules out the 8 cells around it, as well as the rest of its row, column and region.',
        shade: p.neighbours[centre],
        stars: [centre],
        crosses: p.neighbours[centre],
      },
      {
        text: 'Every puzzle in the app has **exactly one solution**, and you can always reach it by reasoning. You never have to guess.',
        shade: [],
        stars: sol,
      },
    ],
  };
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
  const puzzle = useMemo(() => parseStars(RULES_REGIONS), []);
  const { steps, n } = useMemo(ruleSteps, []);
  const [k, setK] = useState(0);
  useArrowKeys(k, steps.length, setK);
  const st = steps[k];
  const look: CellLook[] = useMemo(
    () => Array.from({ length: n * n }, (_, i) => (st.stars.includes(i) ? 'star' : st.crosses?.includes(i) ? 'cross' : null)),
    [st, n],
  );
  const shade = useMemo(() => new Set(st.shade), [st]);
  const last = k === steps.length - 1;
  return (
    <div className="lx">
      <div className="lx-head">
        <div className="l-ttl">
          <h1>The rules</h1>
        </div>
        <div className="prose">
          <p>
            Place stars so that every <b>row</b>, every <b>column</b> and every coloured <b>region</b> has exactly one, and no two stars touch.
          </p>
        </div>
        <div style={{ height: 14 }} />
      </div>
      <div className="lx-board">
        <div className="board-box l-board">
          <StarsBoard puzzle={puzzle} tints={RULES_TINTS} look={look} shade={shade} label="Stars rules" />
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
              'Marking cells',
              'Tap a cell once for **✕** ("no star here"), twice for a **★**, and a third time to clear it. Drag your finger across cells to put ✕ on all the empty ones at once; dragging never removes anything.',
              'The cell you touched last has a thin ring: **Erase** empties it. **Undo** steps back one move at a time (a whole drag counts as one move).',
            )}
            {sec(
              'Auto-✕',
              'When you place a star, the app puts ✕ on every cell that can no longer hold a star: the rest of its row, column and region, and the 8 cells around it. Take the star away and those ✕ go too; the ✕ you placed yourself stay. It only follows the rules from your own star, so it never tells you whether the star is right. You can switch it off in Settings.',
            )}
            {sec(
              'Paper and Standard',
              '**Paper** (the default) is like solving on paper: no help at all. When all the stars are placed but something is wrong, the app tells you, without saying where.',
              '**Standard** turns a star in a wrong cell red straight away, and it counts as a mistake. Three mistakes and the game is lost. ✕ marks are your own notes and never count as mistakes.',
            )}
            {sec('Hints', 'A **hint** places one correct star: the one in the ringed cell if there is one, otherwise the easiest one to work out. Hinted stars have a small orange dot. Use as many as you like; they’re counted for each game.')}
            {sec('Pausing and giving up', 'Tap the timer to pause; the board is hidden until you continue. From the **•••** menu you can give up at any time: the solution is shown, with your wrong stars marked.')}
            {sec('On the PC', 'Click works like a tap and dragging with the mouse puts ✕. With the keyboard: arrow keys move the ring, **X** for ✕, **S** or **Enter** for ★, **Shift** + arrows to put ✕ as you go, **Backspace** to erase, **Ctrl+Z** to undo, **H** for a hint and **Space** to pause.')}
          </>
        )}
      </div>
    </div>
  );
}
