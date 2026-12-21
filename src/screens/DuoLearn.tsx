// Duo's Learn tab (SPEC §7, §14.12, §14.13): Basics (The rules, stepped through on a small board; How
// this app works), then the techniques by level, each with a step-by-step example and two practice
// positions (Stage 8). Loaded only when the tab is opened. Nothing here is stored.

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { DOT, TRI, parseDuo } from '../duo/grid';
import { solveDuoUnique } from '../duo/solver';
import { allDuoSteps, type DuoState, type DuoTech } from '../duo/techniques';
import { duoPositionState, parseDuoAnswer, type DuoPosition } from '../learn/duo/format';
import { DUO_LESSONS, DUO_LEVEL_NAMES, DUO_LEVEL_SIZES, type DuoLesson } from '../learn/duo/lessons';
import { DUO_POSITIONS } from '../learn/duo/positions';
import { buildDuoSteps } from '../learn/duo/steps';
import type { LearnRoute } from '../learn/route';
import { DuoBoard, DuoSymbol, type DuoLessonLook } from '../ui/DuoBoard';
import { Icon, type IconName } from '../ui/Icon';
import { BackBar as SpaceBack } from '../ui/common';
import {
  FeedbackBox,
  LessonBack,
  type FromGame,
  LessonHead,
  NextLesson,
  PracticeButtons,
  PracticeTitle,
  Rich,
  Stepper,
  TechList,
  answerText,
  useArrowKeys,
  useLevelFocus,
  usePageTop,
  type Feedback,
} from './LessonKit';

interface Props {
  route: LearnRoute;
  onRoute: (r: LearnRoute) => void;
  /** "‹ Puzzles" on the Learn list: back to the Games start screen. */
  onExit: () => void;
  /** Opened from a hint: the lesson's back button returns to the game. */
  fromGame?: FromGame;
}

export default function DuoLearnScreen({ route, onRoute, onExit, fromGame }: Props) {
  if (route.page === 'basics' && (route.id === 'rules' || route.id === 'app')) return <BasicsPage key={route.id} id={route.id} onRoute={onRoute} />;
  if (route.page === 'tech' && DUO_LESSONS.some((l) => l.tech === route.tech))
    return <TechniquePage key={route.tech} tech={route.tech as DuoTech} onRoute={onRoute} fromGame={fromGame} />;
  return <LearnHome focus={route.page === 'home' ? route.focus : undefined} nonce={route.page === 'home' ? route.nonce : undefined} onRoute={onRoute} onExit={onExit} />;
}

const BASICS: ['rules' | 'app', IconName, string, string][] = [
  ['rules', 'rules', 'The rules', 'Two symbols, no three in a row, half and half, = and ×'],
  ['app', 'phone', 'How this app works', 'Tapping, Paper and Standard, hints, pausing'],
];

let homeScroll = 0; // kept while the app is open, so Back returns to the same place

function LearnHome({ focus, nonce, onRoute, onExit }: { focus?: number; nonce?: number; onRoute: (r: LearnRoute) => void; onExit: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const flash = useLevelFocus(ref, focus, nonce, homeScroll);
  const open = (r: LearnRoute) => {
    homeScroll = ref.current?.scrollTop ?? 0;
    onRoute(r);
  };
  return (
    <div className="screen scroll tabbed" ref={ref}>
      <div className="col l-home">
        <SpaceBack label="Puzzles" onBack={onExit} />
        <h1 className="lt space-t">Learn</h1>
        <p className="l-intro">Start with the basics, then learn the techniques level by level. Each one has an example to step through and two positions to try.</p>
        <h2 className="sec-h">Basics</h2>
        <div className="card">
          {BASICS.map(([id, ic, t, d]) => (
            <button key={id} className="lrow press" onClick={() => open({ page: 'basics', id })}>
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
        <TechList lessons={DUO_LESSONS} names={DUO_LEVEL_NAMES} sizes={DUO_LEVEL_SIZES} flash={flash} onOpen={open} />
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ a lesson position

function lessonParts(tech: DuoTech, pos: DuoPosition) {
  const s = duoPositionState(pos);
  const step = allDuoSteps(s, tech)[0];
  return { s, step, steps: buildDuoSteps(s, step) };
}

function LessonBoard({ s, lesson, ring, onPress, label }: { s: DuoState; lesson: DuoLessonLook; ring?: number | null; onPress?: (i: number) => void; label: string }) {
  return (
    <div className="board-box l-board">
      <DuoBoard puzzle={s.p} values={s.v} lesson={lesson} ring={ring} onPress={onPress} label={label} />
    </div>
  );
}

// ------------------------------------------------------------------ technique page

function TechniquePage({ tech, onRoute, fromGame }: { tech: DuoTech; onRoute: (r: LearnRoute) => void; fromGame?: FromGame }) {
  const ref = usePageTop(tech);
  const idx = DUO_LESSONS.findIndex((l) => l.tech === tech);
  const lesson = DUO_LESSONS[idx];
  const next = DUO_LESSONS[idx + 1];
  const [example, p1, p2] = DUO_POSITIONS[tech];
  const ex = useMemo(() => lessonParts(tech, example), [tech, example]);
  const [pi, setPi] = useState(0);
  const back = () => onRoute({ page: 'home' });

  return (
    <div className="screen scroll tabbed" ref={ref}>
      <div className="col l-page">
        <LessonBack onBack={back} fromGame={fromGame} />
        <Stepper
          texts={ex.steps.map((x) => x.text)}
          head={<LessonHead lesson={lesson} levelName={DUO_LEVEL_NAMES[lesson.level]} size={DUO_LEVEL_SIZES[lesson.level]} />}
          board={(k) => <LessonBoard s={ex.s} lesson={ex.steps[k].marks} label={`${lesson.title} example`} />}
        />
        <Practice
          key={pi}
          lesson={lesson}
          pos={pi === 0 ? p1 : p2}
          index={pi}
          onIndex={setPi}
          nextLabel={pi === 0 ? 'Practice 2' : next ? `Next: ${next.title}` : 'Back to Learn'}
          onNext={() => (pi === 0 ? setPi(1) : next ? onRoute({ page: 'tech', tech: next.tech }) : back())}
        />
        {next && <NextLesson title={next.title} levelName={DUO_LEVEL_NAMES[next.level]} onOpen={() => onRoute({ page: 'tech', tech: next.tech })} />}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ Your turn

/** Tap a cell, then ● or ▲ (SPEC §14.13, answering A). Each key press is one answer, judged at once. */
function Practice({
  lesson,
  pos,
  index,
  onIndex,
  nextLabel,
  onNext,
}: {
  lesson: DuoLesson;
  pos: DuoPosition;
  index: number;
  onIndex: (i: number) => void;
  nextLabel: string;
  onNext: () => void;
}) {
  const tech = lesson.tech;
  const { s, steps } = useMemo(() => lessonParts(tech, pos), [tech, pos]);
  const n = s.p.n;
  const answer = useMemo(() => parseDuoAnswer(pos.answer, n), [pos.answer, n]);
  const solution = useMemo(() => solveDuoUnique(parseDuo(pos.puzzle)) ?? [], [pos.puzzle]);
  const total = answer.size;

  const [sel, setSel] = useState<number | null>(null);
  const [mine, setMine] = useState<[number, number][]>([]);
  const [fb, setFb] = useState<Feedback>({ kind: 'ask' });
  const [wrongAt, setWrongAt] = useState<number | null>(null);
  const finished = fb.kind === 'done' || fb.kind === 'shown';
  const final = steps[steps.length - 1];
  const filled = (i: number) => s.v[i] !== 0 || mine.some(([j]) => j === i);

  const reset = () => {
    setSel(null);
    setMine([]);
    setFb({ kind: 'ask' });
    setWrongAt(null);
  };

  const select = (i: number) => {
    if (finished || filled(i)) return;
    setSel(i);
    setWrongAt(null);
    if (fb.kind === 'bad') setFb({ kind: 'ask' });
  };

  const enter = (v: number) => {
    if (finished || sel === null || filled(sel)) return;
    const cell = sel;
    if (answer.get(cell) === v) {
      const m: [number, number][] = [...mine, [cell, v]];
      setMine(m);
      setWrongAt(null);
      if (m.length === total) {
        setSel(null);
        setFb({ kind: 'done' });
      } else setFb({ kind: 'good', text: `**Right!** [${v}] goes here.` });
      return;
    }
    setWrongAt(cell);
    setFb({
      kind: 'bad',
      text: answer.has(cell)
        ? `**Not [${v}].** ${lesson.tip}`
        : solution[cell] === v
          ? `**[${v}] is right for this cell, but ${lesson.title.toLowerCase()} doesn’t fill it in here.** Keep looking.`
          : `**Not this one.** ${lesson.tip}`,
    });
  };

  // PC keyboard: 1 ●, 2 ▲, arrows move the ring
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || finished) return;
      if (e.code === 'Digit1' || e.code === 'Numpad1') (e.preventDefault(), enter(DOT));
      else if (e.code === 'Digit2' || e.code === 'Numpad2') (e.preventDefault(), enter(TRI));
      else if (sel !== null && e.key.startsWith('Arrow')) {
        e.preventDefault();
        const r = Math.floor(sel / n),
          c = sel % n;
        const [dr, dc] = e.key === 'ArrowUp' ? [-1, 0] : e.key === 'ArrowDown' ? [1, 0] : e.key === 'ArrowLeft' ? [0, -1] : [0, 1];
        const rr = r + dr,
          cc = c + dc;
        if (rr >= 0 && cc >= 0 && rr < n && cc < n) {
          setSel(rr * n + cc);
          setWrongAt(null);
        }
      }
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  });

  const look: DuoLessonLook = finished ? final.marks : { mine, wrongAt };
  const usable = sel !== null && !filled(sel) && !finished;
  const count = finished ? '' : mine.length ? `${mine.length} of ${total} found` : `${total === 1 ? '1 cell' : `${total} cells`} to fill · tap a cell, then a symbol`;

  return (
    <div className="lx prac steady">
      <div className="lx-head">
        <PracticeTitle index={index} onIndex={onIndex} />
        <div aria-live="polite">
          <FeedbackBox
            fb={fb}
            ask={<Rich text={lesson.task} />}
            count={count}
            doneTitle={total === 1 ? 'Right! Well done.' : `All ${total} found. Well done!`}
            answer={answerText(steps)}
          />
        </div>
      </div>
      <div className="lx-board">
        <LessonBoard s={s} lesson={look} ring={finished || wrongAt === sel ? null : sel} onPress={select} label={`${lesson.title} practice ${index + 1}`} />
      </div>
      <div className="lx-side">
        <div className="spad">
          {[DOT, TRI].map((v) => (
            <button key={v} className="press" disabled={!usable} onClick={() => enter(v)} aria-label={v === DOT ? 'Dot' : 'Triangle'}>
              <DuoSymbol v={v} size={26} />
            </button>
          ))}
        </div>
        <div className="pad-l">{finished ? '\u00a0' : usable ? 'Which symbol goes here?' : 'Tap an empty cell first'}</div>
        <PracticeButtons
          finished={finished}
          nextLabel={nextLabel}
          onReset={reset}
          onNext={onNext}
          onShow={() => {
            setSel(null);
            setWrongAt(null);
            setFb({ kind: 'shown' });
          }}
        />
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
