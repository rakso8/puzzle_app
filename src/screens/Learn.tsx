// Learn tab (SPEC §5, Stage 4): Basics, techniques by level, technique pages with a step-by-step
// example and "Your turn" practice. Loaded only when the tab is opened. Nothing here is stored.

import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { HOUSES, allSteps, bit, boxOf, colOf, parse, rowOf, solveUnique, type SolveState, type Tech } from '../engine';
import { parseAnswer, positionState } from '../learn/format';
import { LESSONS, LEVEL_NAMES, type Lesson } from '../learn/lessons';
import { POSITIONS, type Position } from '../learn/positions';
import type { BasicsId, LearnRoute } from '../learn/route';
import { buildSteps, houseName, noteCount, type LessonStep, type Marks } from '../learn/steps';
import { Board, type CellView } from '../ui/Board';
import { Icon, type IconName } from '../ui/Icon';
import { BackBar as SpaceBack, LevelDots } from '../ui/common';
import { LessonBack, type FromGame } from './LessonKit';

interface Props {
  route: LearnRoute;
  onRoute: (r: LearnRoute) => void;
  /** "‹ Puzzles" on the Learn list: back to the Games start screen. */
  onExit: () => void;
  /** Opened from a hint: the lesson's back button returns to the game. */
  fromGame?: FromGame;
}

export default function LearnScreen({ route, onRoute, onExit, fromGame }: Props) {
  if (route.page === 'basics') return <BasicsPage key={route.id} id={route.id} onRoute={onRoute} />;
  if (route.page === 'tech') return <TechniquePage key={route.tech} tech={route.tech as Tech} onRoute={onRoute} fromGame={fromGame} />;
  return <LearnHome focus={route.focus} nonce={route.nonce} onRoute={onRoute} onExit={onExit} />;
}

// ------------------------------------------------------------------ small pieces

/** Text with **bold** parts. */
function Rich({ text }: { text: string }) {
  const parts = text.split(/\*\*(.+?)\*\*/);
  return (
    <>
      {parts.map((p, i) => (i % 2 ? <b key={i}>{p}</b> : <Fragment key={i}>{p}</Fragment>))}
    </>
  );
}

function BackBar({ onBack }: { onBack: () => void }) {
  return (
    <div className="l-nav">
      <button className="tb-back" onClick={onBack}>
        <Icon name="chev" size={24} stroke={2} />
        Learn
      </button>
    </div>
  );
}

/** Scroll the page back to the top when a page opens. */
function usePageTop(dep: unknown) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    ref.current?.scrollTo(0, 0);
  }, [dep]);
  return ref;
}

const BASICS: [BasicsId, IconName, string, string][] = [
  ['rules', 'rules', 'The rules', 'Rows, columns and boxes'],
  ['app', 'phone', 'How this app works', 'Paper and Standard, notes, hints, giving up'],
  ['habits', 'pencil', 'Good habits', 'Scanning, and when to start notes'],
];

// ------------------------------------------------------------------ Learn home

let homeScroll = 0; // kept while the app is open, so Back returns to the same place

function LearnHome({ focus, nonce, onRoute, onExit }: { focus?: number; nonce?: number; onRoute: (r: LearnRoute) => void; onExit: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [flash, setFlash] = useState<number | null>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (focus) {
      const h = el.querySelector<HTMLElement>(`#lv-${focus}`);
      if (h) el.scrollTo(0, Math.max(0, h.offsetTop - 8));
      setFlash(focus);
      const t = window.setTimeout(() => setFlash(null), 1600);
      return () => window.clearTimeout(t);
    }
    el.scrollTo(0, homeScroll);
  }, [focus, nonce]);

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
        <h2 className="sec-h" style={{ paddingBottom: 0 }}>
          Techniques
        </h2>
        <p className="sec-f" style={{ paddingTop: 4 }}>
          Each level adds the techniques listed under it. A puzzle never needs anything from a higher level.
        </p>
        <div className="l-levels">
          {[1, 2, 3, 4, 5, 6].map((lv) => {
            const ls = LESSONS.filter((l) => l.level === lv);
            return (
              <section key={lv} className="l-level">
                <div className={`lv-h ${flash === lv ? 'flash' : ''}`} id={`lv-${lv}`}>
                  {LEVEL_NAMES[lv]}
                  <LevelDots level={lv} />
                  <small>
                    {ls.length} technique{ls.length > 1 ? 's' : ''}
                  </small>
                </div>
                <div className="card">
                  {ls.map((l) => (
                    <button key={l.tech} className="lrow press" onClick={() => open({ page: 'tech', tech: l.tech })}>
                      <span className="lrow-t">
                        <span className="t1">{l.title}</span>
                        <span className="t2">{l.blurb}</span>
                      </span>
                      <span className="chevr">
                        <Icon name="chevR" size={18} stroke={2} />
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ lesson board

interface BoardExtra {
  gone?: Map<number, number>;
  badNote?: { cell: number; digit: number } | null;
  badCell?: number | null;
}

function has(map: Map<number, number> | undefined, i: number, d: number) {
  return !!map && ((map.get(i) ?? 0) & bit(d)) !== 0;
}

function LessonBoard({
  s,
  showNotes,
  marks,
  extra,
  selected = null,
  onSelect,
  label,
}: {
  s: SolveState;
  showNotes: boolean;
  marks: Marks;
  extra?: BoardExtra;
  selected?: number | null;
  onSelect?: (i: number) => void;
  label: string;
}) {
  const cells: CellView[] = useMemo(
    () =>
      Array.from({ length: 81 }, (_, i) => ({
        value: marks.place?.cell === i ? marks.place.digit : s.values[i],
        given: true,
        hinted: false,
        wrong: false,
        notes: showNotes ? s.cand[i] : 0,
      })),
    [s, showNotes, marks.place],
  );
  const houseSet = useMemo(() => {
    const set = new Set<number>();
    for (const h of marks.houses ?? []) for (const c of HOUSES[h]) set.add(c);
    return set;
  }, [marks.houses]);

  const cellClass = (i: number) => {
    const c: string[] = [];
    if (marks.place?.cell === i) c.push('l-ans');
    if (marks.key?.includes(i)) c.push('l-key');
    else if (marks.alt?.includes(i)) c.push('l-alt');
    else if (houseSet.has(i)) c.push('l-house');
    if (marks.ring?.includes(i)) c.push('l-ring');
    if (marks.cross?.includes(i)) c.push('l-cross');
    if (marks.nums?.includes(i)) c.push('l-num');
    if (extra?.badCell === i) c.push('l-bad');
    return c.join(' ') || undefined;
  };
  const noteClass = (i: number, d: number) => {
    if (has(marks.x, i, d)) return 'l-x';
    if (has(extra?.gone, i, d)) return 'l-gone';
    if (extra?.badNote && extra.badNote.cell === i && extra.badNote.digit === d) return 'l-badn';
    if (has(marks.hl, i, d)) return 'hl';
    return undefined;
  };
  const overlay = marks.lines?.length ? (
    <svg className="l-lines" viewBox="0 0 9 9" preserveAspectRatio="none" aria-hidden="true">
      {marks.lines.map(([a, b], k) => (
        <line key={k} x1={colOf(a) + 0.5} y1={rowOf(a) + 0.5} x2={colOf(b) + 0.5} y2={rowOf(b) + 0.5} />
      ))}
    </svg>
  ) : null;

  return (
    <div className="board-box l-board">
      <Board
        cells={cells}
        selected={selected}
        highlightSame={selected !== null}
        onSelect={onSelect}
        label={label}
        cellClass={cellClass}
        noteClass={noteClass}
        overlay={overlay}
      />
    </div>
  );
}

// ------------------------------------------------------------------ step-by-step

function StepControls({ k, n, setK }: { k: number; n: number; setK: (k: number) => void }) {
  const last = k === n - 1;
  return (
    <div className="stepctl">
      <button className="sb-btn back press" disabled={k === 0} onClick={() => setK(k - 1)}>
        <Icon name="chev" size={18} stroke={2.2} />
        Back
      </button>
      <span className="dots" aria-label={`Step ${k + 1} of ${n}`}>
        {Array.from({ length: n }, (_, j) => (
          <i key={j} className={j === k ? 'on' : ''} />
        ))}
      </span>
      <button className="sb-btn next press" onClick={() => setK(last ? 0 : k + 1)}>
        {last ? 'Start over' : 'Next'}
        {!last && <Icon name="chevR" size={18} stroke={2.2} />}
      </button>
    </div>
  );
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

/** A board you step through with Back / Next. `head` goes above (the page's intro). */
function Stepper({ s, showNotes, steps, head, label }: { s: SolveState; showNotes: boolean; steps: LessonStep[]; head: ReactNode; label: string }) {
  const [k, setK] = useState(0);
  useArrowKeys(k, steps.length, setK);
  const st = steps[k];
  return (
    <div className="lx">
      <div className="lx-head">{head}</div>
      <div className="lx-board">
        <LessonBoard s={s} showNotes={showNotes} marks={st.marks} label={label} />
      </div>
      <div className="lx-side">
        <div className="stepbox" aria-live="polite">
          <div className="sn">
            Step {k + 1} of {steps.length}
          </div>
          {/* every step's text sits in the same spot, so the box is as tall as the longest and Next never moves */}
          <div className="st-stack">
            {steps.map((x, j) => (
              <div key={j} className={j === k ? 'on' : ''} aria-hidden={j !== k}>
                <Rich text={x.text} />
              </div>
            ))}
          </div>
        </div>
        <StepControls k={k} n={steps.length} setK={setK} />
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ technique page

const SINGLES: Tech[] = ['lastFreeCell', 'hiddenSingle', 'nakedSingle'];

function lessonParts(tech: Tech, pos: Position) {
  const s = positionState(pos);
  const step = allSteps(s, tech).find((x) => x.place || x.elims)!;
  return { s, steps: buildSteps(tech, s, step) };
}

function TechniquePage({ tech, onRoute, fromGame }: { tech: Tech; onRoute: (r: LearnRoute) => void; fromGame?: FromGame }) {
  const ref = usePageTop(tech);
  const idx = LESSONS.findIndex((l) => l.tech === tech);
  const lesson = LESSONS[idx];
  const next = LESSONS[idx + 1];
  const [example, p1, p2] = POSITIONS[tech];
  const ex = useMemo(() => lessonParts(tech, example), [tech, example]);
  const [pi, setPi] = useState(0);
  const notes = !SINGLES.includes(tech);
  const back = () => onRoute({ page: 'home' });

  return (
    <div className="screen scroll tabbed" ref={ref}>
      <div className="col l-page">
        <LessonBack onBack={back} fromGame={fromGame} />
        <Stepper
          s={ex.s}
          showNotes={notes}
          steps={ex.steps}
          label={`${lesson.title} example`}
          head={
            <>
              <div className="l-ttl">
                <h1>{lesson.title}</h1>
                <div className="lvline">
                  <LevelDots level={lesson.level} />
                  {LEVEL_NAMES[lesson.level]}
                </div>
              </div>
              <div className="prose">
                {lesson.intro.map((p, i) => (
                  <p key={i}>
                    <Rich text={p} />
                  </p>
                ))}
              </div>
              <div className="look">
                <div className="k">Look for</div>
                {lesson.lookFor}
              </div>
              <h2 className="sec-h">Example</h2>
            </>
          }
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
        {next && (
          <button className="nextles press" onClick={() => onRoute({ page: 'tech', tech: next.tech })}>
            <span className="lrow-t">
              <span className="k">
                Next technique · {LEVEL_NAMES[next.level]}
              </span>
              <span className="t">{next.title}</span>
            </span>
            <span className="chevr">
              <Icon name="chevR" size={18} stroke={2} />
            </span>
          </button>
        )}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ Your turn

type Feedback =
  | { kind: 'ask' }
  | { kind: 'bad'; text: string }
  | { kind: 'good'; text: string }
  | { kind: 'done' }
  | { kind: 'shown' };

function whereIs(s: SolveState, cell: number, d: number): string | null {
  const hs = [rowOf(cell), 9 + colOf(cell), 18 + boxOf(cell)];
  const names = ['row', 'column', 'box'];
  for (let k = 0; k < 3; k++) if (HOUSES[hs[k]].some((c) => s.values[c] === d)) return names[k];
  return null;
}

function Practice({
  lesson,
  pos,
  index,
  onIndex,
  nextLabel,
  onNext,
}: {
  lesson: Lesson;
  pos: Position;
  index: number;
  onIndex: (i: number) => void;
  nextLabel: string;
  onNext: () => void;
}) {
  const tech = lesson.tech;
  const single = SINGLES.includes(tech);
  const { s, steps } = useMemo(() => lessonParts(tech, pos), [tech, pos]);
  const answer = useMemo(() => parseAnswer(pos.answer), [pos.answer]);
  const solution = useMemo(() => solveUnique(parse(pos.values)) ?? [], [pos.values]);
  const total = single ? 1 : noteCount(answer.remove);

  const [sel, setSel] = useState<number | null>(null);
  const [gone, setGone] = useState<Map<number, number>>(new Map());
  const [fb, setFb] = useState<Feedback>({ kind: 'ask' });
  const [bad, setBad] = useState<BoardExtra>({});

  const found = noteCount(gone);
  const finished = fb.kind === 'done' || fb.kind === 'shown';
  const final = steps[steps.length - 1];

  const reset = () => {
    setSel(null);
    setGone(new Map());
    setFb({ kind: 'ask' });
    setBad({});
  };

  const select = (i: number) => {
    if (finished) return;
    setSel(i);
    setBad({});
    if (fb.kind === 'bad') setFb({ kind: 'ask' });
  };

  const enter = (d: number) => {
    if (finished || sel === null || s.values[sel]) return;
    const cell = sel;
    if (single) {
      if (answer.place && answer.place.cell === cell && answer.place.digit === d) {
        setSel(null);
        setBad({});
        setFb({ kind: 'done' });
        return;
      }
      const where = whereIs(s, cell, d);
      const text = where
        ? `**${d} is already in this cell’s ${where}.** ${lesson.tip}`
        : solution[cell] === d
          ? `**${d} is right for this cell, but it isn’t the ${lesson.title.toLowerCase()} here.** Keep looking.`
          : `**Not this one.** ${lesson.tip}`;
      setBad({ badCell: cell });
      setFb({ kind: 'bad', text });
      return;
    }
    const left = (s.cand[cell] & ~(gone.get(cell) ?? 0)) & bit(d);
    if (!left) return;
    if ((answer.remove.get(cell) ?? 0) & bit(d)) {
      const g = new Map(gone);
      g.set(cell, (g.get(cell) ?? 0) | bit(d));
      setGone(g);
      setBad({});
      if (noteCount(g) === total) {
        setSel(null);
        setFb({ kind: 'done' });
      } else setFb({ kind: 'good', text: `**Right!** ${d} can’t go in this cell.` });
      return;
    }
    setBad({ badNote: { cell, digit: d } });
    setFb({
      kind: 'bad',
      text:
        solution[cell] === d
          ? `**Not this one.** ${d} could still go in this cell. ${lesson.tip}`
          : `**Not this one.** A ${lesson.title.toLowerCase()} doesn’t rule out ${d} here. ${lesson.tip}`,
    });
  };

  // keyboard digits (PC)
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const m = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
      if (m) {
        e.preventDefault();
        enter(+m[1]);
      }
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  });

  const marks: Marks = finished ? (fb.kind === 'done' && !single ? { ...final.marks, x: undefined } : final.marks) : {};
  const extra: BoardExtra = finished ? { gone: fb.kind === 'done' ? gone : undefined } : { gone, ...bad };

  const selEmpty = sel !== null && !s.values[sel];
  const usable = (d: number) => selEmpty && !finished && (single || ((s.cand[sel!] & ~(gone.get(sel!) ?? 0)) & bit(d)) !== 0);
  const padLabel = finished ? '' : !selEmpty ? 'Tap an empty cell first' : single ? 'Tap the number that goes here' : 'Tap a number to remove that note';

  let fbBox: ReactNode;
  const count = !single && !finished ? (
    <span className="cnt">
      {found} of {total} found
    </span>
  ) : null;
  switch (fb.kind) {
    case 'ask':
      fbBox = (
        <div className="fb ask">
          <span className="fi">?</span>
          <span>
            {lesson.task}
            {!single && (
              <>
                {' '}
                It removes <b>{total === 1 ? '1 note' : `${total} notes`}</b>.
              </>
            )}
            <span className="cnt">{single ? 'Tap a cell, then the number that goes there.' : found ? `${found} of ${total} found` : 'Tap a cell, then the number to remove.'}</span>
          </span>
        </div>
      );
      break;
    case 'bad':
      fbBox = (
        <div className="fb bad">
          <span className="fi">
            <Icon name="x" size={15} stroke={2.6} />
          </span>
          <span>
            <Rich text={fb.text} />
            {count}
          </span>
        </div>
      );
      break;
    case 'good':
      fbBox = (
        <div className="fb good">
          <span className="fi">
            <Icon name="check" size={15} stroke={2.8} />
          </span>
          <span>
            <Rich text={fb.text} />
            {count}
          </span>
        </div>
      );
      break;
    case 'done':
      fbBox = (
        <div className="fb done">
          <span className="fi">
            <Icon name="check" size={15} stroke={2.8} />
          </span>
          <span>
            <b>{single ? 'Right! Well done.' : total === 1 ? 'Found it. Well done!' : `All ${total} found. Well done!`}</b> <Rich text={answerText(steps)} />
          </span>
        </div>
      );
      break;
    case 'shown':
      fbBox = (
        <div className="fb ask">
          <span className="fi">
            <Icon name="eye" size={15} stroke={2} />
          </span>
          <span>
            <b>The answer:</b> <Rich text={answerText(steps)} />
          </span>
        </div>
      );
      break;
  }

  return (
    <div className="lx prac">
      <div className="lx-head">
        <h2 className="sec-h">
          Your turn
          <span className="seg sm" role="radiogroup" aria-label="Practice position">
            {[0, 1].map((i) => (
              <button key={i} role="radio" aria-checked={index === i} className={index === i ? 'on' : ''} onClick={() => onIndex(i)}>
                {i + 1}
              </button>
            ))}
          </span>
        </h2>
        <div aria-live="polite">{fbBox}</div>
      </div>
      <div className="lx-board">
        <LessonBoard s={s} showNotes={!single} marks={marks} extra={extra} selected={finished ? null : sel} onSelect={select} label={`${lesson.title} practice ${index + 1}`} />
      </div>
      <div className="lx-side">
        <div className="ppad">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => (
            <button key={d} className="press" disabled={!usable(d)} onClick={() => enter(d)} aria-label={single ? `Place ${d}` : `Remove note ${d}`}>
              {d}
            </button>
          ))}
        </div>
        <div className="pad-l">{padLabel || '\u00a0'}</div>
        <div className="pbtns">
          {finished ? (
            <>
              <button className="btn2 press" onClick={reset}>
                Try again
              </button>
              <button className="btn press" onClick={onNext}>
                {nextLabel}
                <Icon name="chevR" size={17} stroke={2.2} />
              </button>
            </>
          ) : (
            <button
              className="btn2 press"
              onClick={() => {
                setSel(null);
                setBad({});
                setFb({ kind: 'shown' });
              }}
            >
              <Icon name="eye" size={18} stroke={1.9} />
              Show answer
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/** The answer in words: the last two steps of the walk-through (why, then what it gives). */
const answerText = (steps: LessonStep[]) => steps.slice(-2).map((x) => x.text).join(' ');

// ------------------------------------------------------------------ Basics

function missingIn(s: SolveState, h: number): number[] {
  const have = new Set(HOUSES[h].map((c) => s.values[c]));
  return [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((d) => !have.has(d));
}
const listAnd = (ds: number[]) => (ds.length < 2 ? ds.join('') : `${ds.slice(0, -1).join(', ')} and ${ds[ds.length - 1]}`);

function rulesSteps(s: SolveState): LessonStep[] {
  const pick = (from: number, to: number) => {
    for (let h = from; h < to; h++) {
      const n = HOUSES[h].filter((c) => !s.values[c]).length;
      if (n >= 3 && n <= 5) return h;
    }
    return from;
  };
  const r = pick(0, 9);
  const c = pick(9, 18);
  const b = pick(18, 27);
  return [
    {
      text: `A **row** goes across the board. Every row needs each number from 1 to 9 exactly once. This one, ${houseName(r)}, still needs **${listAnd(missingIn(s, r))}**.`,
      marks: { houses: [r] },
    },
    {
      text: `A **column** goes down. Same rule: 1 to 9, once each. ${houseName(c)[0].toUpperCase() + houseName(c).slice(1)} still needs **${listAnd(missingIn(s, c))}**.`,
      marks: { houses: [c] },
    },
    {
      text: `A **box** is one of the nine 3×3 squares inside the thick lines. It needs 1 to 9 once each too. This one still needs **${listAnd(missingIn(s, b))}**.`,
      marks: { houses: [b] },
    },
    {
      text: 'The numbers you start with never change. Every puzzle in the app has **exactly one solution**, and you can always reach it by reasoning. You never have to guess.',
      marks: {},
    },
  ];
}

function BasicsPage({ id, onRoute }: { id: BasicsId; onRoute: (r: LearnRoute) => void }) {
  const ref = usePageTop(id);
  const back = () => onRoute({ page: 'home' });
  const rules = useMemo(() => {
    const s = positionState(POSITIONS.hiddenSingle[0]);
    return { s, steps: rulesSteps(s) };
  }, []);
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
        <BackBar onBack={back} />
        {id === 'rules' && (
          <Stepper
            s={rules.s}
            showNotes={false}
            steps={rules.steps}
            label="Sudoku rules"
            head={
              <>
                <div className="l-ttl">
                  <h1>The rules</h1>
                </div>
                <div className="prose">
                  <p>
                    Fill every empty cell with a number from 1 to 9 so that each <b>row</b>, each <b>column</b> and each <b>3×3 box</b> has every number
                    exactly once.
                  </p>
                </div>
                <div style={{ height: 14 }} />
              </>
            }
          />
        )}
        {id === 'app' && (
          <>
            <div className="l-ttl">
              <h1>How this app works</h1>
            </div>
            {sec(
              'Paper and Standard',
              '**Paper** (the default) is like solving on paper: no help. Only a clash with one of the starting numbers is shown, and nothing counts your mistakes. If the grid is full but wrong, the app tells you, without saying where.',
              '**Standard** turns a wrong number red straight away. Three mistakes and the game is lost.',
            )}
            {sec('Entering numbers', 'Tap a cell, then a number. Tap the same number again to take it out, or use **Erase**. **Undo** steps back one move at a time.')}
            {sec(
              'Notes',
              'Turn on **Notes** to pencil in the numbers a cell could still be. When you place a number, the app takes it out of the notes in its row, column and box (you can switch this off in Settings).',
              'Tap a number on the board to light up the same number everywhere; notes with that number turn orange.',
            )}
            {sec('Hints', 'A **hint** fills in one correct cell: the easiest one to work out, or the selected cell if it can be worked out. Hinted numbers have a small orange dot. Use as many as you like; they’re counted for each game.')}
            {sec('Pausing and giving up', 'Tap the timer to pause; the board is hidden until you continue. From the **•••** menu you can give up at any time: the full solution is shown, with your wrong numbers marked.')}
          </>
        )}
        {id === 'habits' && (
          <>
            <div className="l-ttl">
              <h1>Good habits</h1>
            </div>
            {sec(
              'Scan box by box',
              'Take the numbers 1 to 9 in turn. For each one, look at every box that doesn’t have it yet and check where it could go: that’s how you find **hidden singles**. Then do the same for rows and columns.',
            )}
            {sec(
              'Start where it’s busy',
              'Numbers that are already on the board many times are the easiest to place next. Rows, columns and boxes that are nearly full give quick **last free cells**.',
            )}
            {sec(
              'When to start notes',
              'Easy and Medium puzzles can usually be finished by scanning alone. When scanning finds nothing more, start writing notes: from **Hard** up you’ll need them.',
              'Write every possible number in every empty cell, box by box. All the techniques from Hard up are patterns in the notes.',
            )}
            {sec(
              'Keep notes tidy',
              'With **Auto-remove notes** on, placing a number clears it from the notes around it. When a technique rules a note out, remove it straight away, so the next pattern is easier to see.',
            )}
            {sec(
              'Easiest first',
              'After every number you place, look for singles again before reaching for anything harder. The levels work the same way: a puzzle always needs the easiest technique that works.',
            )}
            {sec('Stuck?', 'Take a **hint**, then work out why that number goes there. It usually points to the technique you were missing, and the Learn page for it is right here.')}
          </>
        )}
      </div>
    </div>
  );
}

