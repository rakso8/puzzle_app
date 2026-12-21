// Shared pieces of the Stars and Duo Learn tabs (SPEC §7.4, §14.13): text with bold parts and
// symbols, the step card with Back / Next, the techniques-by-level list, the practice feedback box
// and the "next technique" link. Sudoku's Learn tab (Learn.tsx) has its own copies from Stage 4.

import { Fragment, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { DOT, TRI } from '../duo/grid';
import type { AnyTech, LearnRoute } from '../learn/route';
import { DuoSymbol } from '../ui/DuoBoard';
import { Icon } from '../ui/Icon';
import { LevelDots } from '../ui/common';

/** Text with **bold** parts; [1] and [2] become Duo's two symbols. */
export function Rich({ text }: { text: string }) {
  const parts = text.split(/\*\*(.+?)\*\*/);
  // a run of symbols (like [2][2]) stays on one line
  const syms = (t: string) =>
    t.split(/((?:\[[12]\])+)/).map((x, j) =>
      j % 2 ? (
        <span key={j} className="nowrap">
          {x.match(/\[[12]\]/g)!.map((m, k) => (
            <DuoSymbol key={k} v={m === '[1]' ? DOT : TRI} />
          ))}
        </span>
      ) : (
        <Fragment key={j}>{x}</Fragment>
      ),
    );
  return <>{parts.map((p, i) => (i % 2 ? <b key={i}>{syms(p)}</b> : <Fragment key={i}>{syms(p)}</Fragment>))}</>;
}

export function LessonBack({ onBack, fromGame }: { onBack: () => void; fromGame?: FromGame }) {
  return (
    <>
      <div className="l-nav">
        <button className="tb-back" onClick={fromGame ? fromGame.onBack : onBack}>
          <Icon name="chev" size={24} stroke={2} />
          {fromGame ? 'Game' : 'Learn'}
        </button>
      </div>
      {fromGame && <FromGameNote level={fromGame.level} />}
    </>
  );
}

/** A lesson opened from a hint ("Learn this technique →", SPEC §14.14): its back button returns to the game. */
export interface FromGame {
  /** the game's level, for the note ("Your Medium game is paused") */
  level: string;
  onBack: () => void;
}

export function FromGameNote({ level }: { level: string }) {
  return (
    <div className="from-game">
      <span className="fg-i">
        <Icon name="pause" size={13} stroke={2.4} />
      </span>
      <span>
        Your {level} game is <b>paused</b>. Tap <b>‹ Game</b> to go back to it, right where you were.
      </span>
    </div>
  );
}

/** Scroll the page back to the top when a page opens. */
export function usePageTop(dep: unknown) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    ref.current?.scrollTo(0, 0);
  }, [dep]);
  return ref;
}

export function useArrowKeys(k: number, n: number, setK: (k: number) => void) {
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

export function StepControls({ k, n, setK }: { k: number; n: number; setK: (k: number) => void }) {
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

/** The step card: every step's text sits in the same spot, so the card is as tall as the longest and Next never moves. */
export function StepCard({ texts, k }: { texts: string[]; k: number }) {
  return (
    <div className="stepbox" aria-live="polite">
      <div className="sn">
        Step {k + 1} of {texts.length}
      </div>
      <div className="st-stack">
        {texts.map((x, j) => (
          <div key={j} className={j === k ? 'on' : ''} aria-hidden={j !== k}>
            <Rich text={x} />
          </div>
        ))}
      </div>
    </div>
  );
}

/** An example you step through: `head` (title, explanation, "Example") above, `board(k)` for step k. */
export function Stepper({ texts, head, board }: { texts: string[]; head: ReactNode; board: (k: number) => ReactNode }) {
  const [k, setK] = useState(0);
  useArrowKeys(k, texts.length, setK);
  return (
    <div className="lx">
      <div className="lx-head">{head}</div>
      <div className="lx-board">{board(k)}</div>
      <div className="lx-side">
        <StepCard texts={texts} k={k} />
        <StepControls k={k} n={texts.length} setK={setK} />
      </div>
    </div>
  );
}

export interface LessonInfo {
  tech: AnyTech;
  title: string;
  level: number;
  blurb: string;
  intro: string[];
  lookFor: string;
}

/** Title, level, explanation and Look for, then "Example". */
export function LessonHead({ lesson, levelName, size }: { lesson: LessonInfo; levelName: string; size: number }) {
  return (
    <>
      <div className="l-ttl">
        <h1>{lesson.title}</h1>
        <div className="lvline">
          <LevelDots level={lesson.level} of={4} />
          {levelName} · {size}×{size}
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
        <Rich text={lesson.lookFor} />
      </div>
      <h2 className="sec-h">Example</h2>
    </>
  );
}

/**
 * The Techniques part of a Learn tab: one header per level (name, grid size, dots, count) and a
 * card with the techniques that level adds. `focus` (from New game) scrolls to a level and flashes it.
 */
/**
 * The Learn list's scroll position: back where it was, or (from New game, `focus`) scrolled to that
 * level's header, which flashes softly. Returns the level that is flashing.
 */
export function useLevelFocus(scroller: React.RefObject<HTMLDivElement | null>, focus: number | undefined, nonce: number | undefined, saved: number) {
  const [flash, setFlash] = useState<number | null>(null);
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    if (!focus) {
      el.scrollTo(0, saved);
      return;
    }
    const h = el.querySelector<HTMLElement>(`#lv-${focus}`);
    if (h) el.scrollTo(0, Math.max(0, h.offsetTop - 8));
    setFlash(focus);
    const t = window.setTimeout(() => setFlash(null), 1600);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus, nonce]);
  return flash;
}

/** The Techniques part of a Learn tab: one header per level (name, grid size, dots, count) and a card with the techniques that level adds. */
export function TechList({
  lessons,
  names,
  sizes,
  flash,
  onOpen,
}: {
  lessons: LessonInfo[];
  names: readonly string[];
  sizes: readonly number[];
  flash: number | null;
  onOpen: (r: LearnRoute) => void;
}) {
  return (
    <>
      <h2 className="sec-h" style={{ paddingBottom: 0 }}>
        Techniques
      </h2>
      <p className="sec-f" style={{ paddingTop: 4 }}>
        Each level adds the techniques listed under it. A puzzle never needs anything from a higher level.
      </p>
      <div className="l-levels">
        {[1, 2, 3, 4].map((lv) => {
          const ls = lessons.filter((l) => l.level === lv);
          return (
            <section key={lv} className="l-level">
              <div className={`lv-h ${flash === lv ? 'flash' : ''}`} id={`lv-${lv}`}>
                {names[lv]}
                <span className="lv-sz">
                  {sizes[lv]}×{sizes[lv]}
                </span>
                <LevelDots level={lv} of={4} />
                <small>
                  {ls.length} technique{ls.length > 1 ? 's' : ''}
                </small>
              </div>
              <div className="card">
                {ls.map((l) => (
                  <button key={l.tech} className="lrow press" onClick={() => onOpen({ page: 'tech', tech: l.tech })}>
                    <span className="lrow-t">
                      <span className="t1">{l.title}</span>
                      <span className="t2">
                        <Rich text={l.blurb} />
                      </span>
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
    </>
  );
}

export type Feedback = { kind: 'ask' } | { kind: 'bad'; text: string } | { kind: 'good'; text: string } | { kind: 'done' } | { kind: 'shown' };

/** The feedback box above a practice board. */
export function FeedbackBox({ fb, ask, count, doneTitle, answer }: { fb: Feedback; ask: ReactNode; count: ReactNode; doneTitle: string; answer: string }) {
  switch (fb.kind) {
    case 'ask':
      return (
        <div className="fb ask">
          <span className="fi">?</span>
          <span>
            {ask}
            <span className="cnt">{count}</span>
          </span>
        </div>
      );
    case 'bad':
    case 'good':
      return (
        <div className={`fb ${fb.kind}`}>
          <span className="fi">
            <Icon name={fb.kind === 'bad' ? 'x' : 'check'} size={15} stroke={fb.kind === 'bad' ? 2.6 : 2.8} />
          </span>
          <span>
            <Rich text={fb.text} />
            <span className="cnt">{count}</span>
          </span>
        </div>
      );
    case 'done':
      return (
        <div className="fb done">
          <span className="fi">
            <Icon name="check" size={15} stroke={2.8} />
          </span>
          <span>
            <b>{doneTitle}</b> <Rich text={answer} />
          </span>
        </div>
      );
    case 'shown':
      return (
        <div className="fb ask">
          <span className="fi">
            <Icon name="eye" size={15} stroke={2} />
          </span>
          <span>
            <b>The answer:</b> <Rich text={answer} />
          </span>
        </div>
      );
  }
}

/** "Your turn" with the 1 / 2 switch. */
export function PracticeTitle({ index, onIndex }: { index: number; onIndex: (i: number) => void }) {
  return (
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
  );
}

/** Try again + next, or Show answer. */
export function PracticeButtons({ finished, nextLabel, onReset, onNext, onShow }: { finished: boolean; nextLabel: string; onReset: () => void; onNext: () => void; onShow: () => void }) {
  return (
    <div className="pbtns">
      {finished ? (
        <>
          <button className="btn2 press" onClick={onReset}>
            Try again
          </button>
          <button className="btn press" onClick={onNext}>
            {nextLabel}
            <Icon name="chevR" size={17} stroke={2.2} />
          </button>
        </>
      ) : (
        <button className="btn2 press" onClick={onShow}>
          <Icon name="eye" size={18} stroke={1.9} />
          Show answer
        </button>
      )}
    </div>
  );
}

export function NextLesson({ title, levelName, onOpen }: { title: string; levelName: string; onOpen: () => void }) {
  return (
    <button className="nextles press" onClick={onOpen}>
      <span className="lrow-t">
        <span className="k">Next technique · {levelName}</span>
        <span className="t">{title}</span>
      </span>
      <span className="chevr">
        <Icon name="chevR" size={18} stroke={2} />
      </span>
    </button>
  );
}

/** The answer in words: the walk-through as one short paragraph (each step's summary, or its text). */
export const answerText = (steps: { text: string; sum?: string }[]) =>
  steps
    .map((x) => x.sum ?? x.text)
    .filter(Boolean)
    .join(' ');
