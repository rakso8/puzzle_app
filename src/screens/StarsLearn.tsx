// Stars' Learn tab (SPEC §7, §14.11, §14.13): Basics (The rules, stepped through on a small board; How
// this app works), then the techniques by level, each with a step-by-step example and two practice
// positions (Stage 8). Loaded only when the tab is opened. Nothing here is stored.

import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { LearnRoute } from '../learn/route';
import { parseStarsAnswer, starsPositionState, type StarsPosition } from '../learn/stars/format';
import { STARS_LESSONS, STARS_LEVEL_NAMES, STARS_LEVEL_SIZES, type StarsLesson } from '../learn/stars/lessons';
import { STARS_POSITIONS } from '../learn/stars/positions';
import { buildStarsSteps, lessonTints, namedRegions, tintLetters } from '../learn/stars/steps';
import { parseStars } from '../stars/grid';
import { solveUnique } from '../stars/solver';
import { allStarsSteps, type StarsState, type StarsTech } from '../stars/techniques';
import { Icon, type IconName } from '../ui/Icon';
import { StarsBoard, type CellLook, type StarsLessonLook } from '../ui/StarsBoard';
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

export default function StarsLearnScreen({ route, onRoute, onExit, fromGame }: Props) {
  if (route.page === 'basics' && (route.id === 'rules' || route.id === 'app')) return <BasicsPage key={route.id} id={route.id} onRoute={onRoute} />;
  if (route.page === 'tech' && STARS_LESSONS.some((l) => l.tech === route.tech))
    return <TechniquePage key={route.tech} tech={route.tech as StarsTech} onRoute={onRoute} fromGame={fromGame} />;
  return <LearnHome focus={route.page === 'home' ? route.focus : undefined} nonce={route.page === 'home' ? route.nonce : undefined} onRoute={onRoute} onExit={onExit} />;
}

const BASICS: ['rules' | 'app', IconName, string, string][] = [
  ['rules', 'rules', 'The rules', 'Rows, columns, regions, and no touching'],
  ['app', 'phone', 'How this app works', 'Marking ✕ and ★, Auto-✕, Paper and Standard, hints'],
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
        <TechList lessons={STARS_LESSONS} names={STARS_LEVEL_NAMES} sizes={STARS_LEVEL_SIZES} flash={flash} onOpen={open} />
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ a lesson position

/** Everything a board needs for one lesson position: the solver state, its step, the walk-through and the tints. */
function lessonParts(tech: StarsTech, pos: StarsPosition) {
  const s = starsPositionState(pos);
  const p = s.p;
  const step = allStarsSteps(s, tech)[0];
  const tints = lessonTints(p, namedRegions(p, step));
  return { s, step, steps: buildStarsSteps(s, step, tints), letters: tintLetters(p, tints) };
}

const looks = (s: StarsState): CellLook[] => Array.from(s.cell, (v) => (v === 2 ? 'star' : v === 0 ? 'cross' : null));

function LessonBoard({ s, letters, lesson, onPress, label }: { s: StarsState; letters: string; lesson: StarsLessonLook; onPress?: (i: number) => void; label: string }) {
  const look = useMemo(() => looks(s), [s]);
  return (
    <div className="board-box l-board">
      <StarsBoard puzzle={s.p} tints={letters} look={look} lesson={lesson} onPress={onPress} label={label} />
    </div>
  );
}

// ------------------------------------------------------------------ technique page

function TechniquePage({ tech, onRoute, fromGame }: { tech: StarsTech; onRoute: (r: LearnRoute) => void; fromGame?: FromGame }) {
  const ref = usePageTop(tech);
  const idx = STARS_LESSONS.findIndex((l) => l.tech === tech);
  const lesson = STARS_LESSONS[idx];
  const next = STARS_LESSONS[idx + 1];
  const [example, p1, p2] = STARS_POSITIONS[tech];
  const ex = useMemo(() => lessonParts(tech, example), [tech, example]);
  const [pi, setPi] = useState(0);
  const back = () => onRoute({ page: 'home' });
  const texts = ex.steps.map((x) => x.text);

  return (
    <div className="screen scroll tabbed" ref={ref}>
      <div className="col l-page">
        <LessonBack onBack={back} fromGame={fromGame} />
        <Stepper
          texts={texts}
          head={<LessonHead lesson={lesson} levelName={STARS_LEVEL_NAMES[lesson.level]} size={STARS_LEVEL_SIZES[lesson.level]} />}
          board={(k) => <LessonBoard s={ex.s} letters={ex.letters} lesson={ex.steps[k].marks} label={`${lesson.title} example`} />}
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
        {next && <NextLesson title={next.title} levelName={STARS_LEVEL_NAMES[next.level]} onOpen={() => onRoute({ page: 'tech', tech: next.tech })} />}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ Your turn

/** One tap = one answer: the cell that gets the star (Last free cell), or each cell that can't hold one. */
function Practice({
  lesson,
  pos,
  index,
  onIndex,
  nextLabel,
  onNext,
}: {
  lesson: StarsLesson;
  pos: StarsPosition;
  index: number;
  onIndex: (i: number) => void;
  nextLabel: string;
  onNext: () => void;
}) {
  const tech = lesson.tech;
  const { s, steps, letters } = useMemo(() => lessonParts(tech, pos), [tech, pos]);
  const n = s.p.n;
  const answer = useMemo(() => parseStarsAnswer(pos.answer, n), [pos.answer, n]);
  const solution = useMemo(() => new Set(solveUnique(parseStars(pos.regions)) ?? []), [pos.regions]);
  const isStar = answer.star !== undefined;
  const total = isStar ? 1 : answer.out.length;

  const [found, setFound] = useState<number[]>([]);
  const [fb, setFb] = useState<Feedback>({ kind: 'ask' });
  const [bad, setBad] = useState<number | null>(null);
  const finished = fb.kind === 'done' || fb.kind === 'shown';
  const final = steps[steps.length - 1];

  const reset = () => {
    setFound([]);
    setFb({ kind: 'ask' });
    setBad(null);
  };

  const tap = (i: number) => {
    if (finished || !s.isFree(i) || found.includes(i)) return;
    if (isStar ? i === answer.star : answer.out.includes(i)) {
      const f = [...found, i];
      setFound(f);
      setBad(null);
      if (f.length === total) setFb({ kind: 'done' });
      else setFb({ kind: 'good', text: '**Right!** This cell can’t hold a star.' });
      return;
    }
    setBad(i);
    setFb({
      kind: 'bad',
      text: isStar
        ? solution.has(i)
          ? `**This cell does get a star, but not from the last free cell yet.** ${lesson.tip}`
          : `**Not this one.** ${lesson.tip}`
        : `**Not this one.** ${lesson.title} doesn’t rule out this cell. ${lesson.tip}`,
    });
  };

  const look: StarsLessonLook = finished
    ? fb.kind === 'done' && !isStar
      ? { ...final.marks, x: undefined, found }
      : final.marks
    : { found: isStar ? [] : found, bad };
  const count = !isStar && !finished ? (found.length ? `${found.length} of ${total} found` : `${total === 1 ? '1 cell' : `${total} cells`} to find`) : 'Tap a cell';

  return (
    <div className="lx prac steady">
      <div className="lx-head">
        <PracticeTitle index={index} onIndex={onIndex} />
        <div aria-live="polite">
          <FeedbackBox
            fb={fb}
            ask={<Rich text={lesson.task} />}
            count={count}
            doneTitle={isStar ? 'Right! Well done.' : total === 1 ? 'Found it. Well done!' : `All ${total} found. Well done!`}
            answer={answerText(steps)}
          />
        </div>
      </div>
      <div className="lx-board">
        <LessonBoard s={s} letters={letters} lesson={look} onPress={tap} label={`${lesson.title} practice ${index + 1}`} />
      </div>
      <div className="lx-side">
        <div className="pad-l">{finished ? '\u00a0' : isStar ? 'Tap the cell that gets the star' : 'Tap each cell that can’t hold a star'}</div>
        <PracticeButtons
          finished={finished}
          nextLabel={nextLabel}
          onReset={reset}
          onNext={onNext}
          onShow={() => {
            setBad(null);
            setFb({ kind: 'shown' });
          }}
        />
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
