// The hint card (SPEC §12 Stage 9, §14.14): it takes the place of the controls while a hint is open.
// A nudge ("Where to look") → Show why, step by step with ‹ › → Do it. Or "Something here is wrong"
// with Clear it. Shared by Sudoku, Stars and Duo; each game works out the hint itself (src/hints/).

import { Rich } from '../screens/LessonKit';
import { Icon } from './Icon';
import { LevelDots, press } from './common';

export type HintStage = 'nudge' | 'why';

/** What the card shows. */
export type HintView =
  | { kind: 'wrong'; line: string }
  | { kind: 'step'; name: string; level: number; levels: number; texts: string[]; stage: HintStage; k: number };

export interface HintActions {
  onClose: () => void;
  /** Nudge → Show why (or a step in Show why). */
  onStep: (k: number) => void;
  onDo: () => void;
  onClear: () => void;
  /** Learn this technique → (left out where a game has no lessons yet: Mines until Stage 11). */
  onLearn?: () => void;
}

/** The step Show why opens on: the one after the nudge (the last, for a two-step walk-through). */
export const firstWhy = (texts: string[]) => Math.min(1, texts.length - 1);

export function HintCard({ view, ...a }: { view: HintView } & HintActions) {
  const close = (
    <button className="hc-x press" onClick={a.onClose} aria-label="Close hint">
      <Icon name="x" size={15} stroke={2.4} />
    </button>
  );
  if (view.kind === 'wrong')
    return (
      <div className="hcard" role="dialog" aria-label="Something here is wrong">
        {close}
        <div className="hc-h">
          <span className="hc-bad">
            <Icon name="x" size={13} stroke={2.8} />
          </span>
          <span className="hc-t">Something here is wrong</span>
        </div>
        <div className="hc-tx">{view.line} Fix it before going on: the next step depends on it.</div>
        <div className="hc-b">
          <button className="hc-b1 press" {...press(a.onClear)}>
            Clear it
          </button>
          <button className="hc-b2 press" {...press(a.onClose)}>
            Close
          </button>
        </div>
      </div>
    );
  const { texts, k } = view;
  if (view.stage === 'nudge')
    return (
      <div className="hcard" role="dialog" aria-label="Hint">
        {close}
        <div className="hc-h">
          <span className="hc-bulb">
            <Icon name="bulb" size={14} stroke={2} />
          </span>
          Where to look
        </div>
        <div className="hc-tx big">
          <Rich text={texts[0]} />
        </div>
        <div className="hc-b">
          <button className="hc-b1 press" {...press(() => a.onStep(firstWhy(texts)))}>
            Show why
          </button>
        </div>
      </div>
    );
  const n = texts.length;
  return (
    <div className="hcard" role="dialog" aria-label={`Hint: ${view.name}`}>
      {close}
      <div className="hc-h">
        <span className="hc-bulb">
          <Icon name="bulb" size={14} stroke={2} />
        </span>
        <span className="hc-t">{view.name}</span>
        {view.levels > 0 && <LevelDots level={view.level} of={view.levels} />}
        <span className="hc-n">
          {k + 1} of {n}
        </span>
      </div>
      <div className="hc-tx">
        <Rich text={texts[k]} />
      </div>
      {a.onLearn && (
        <button className="hc-learn" onClick={a.onLearn}>
          Learn this technique
          <Icon name="chevR" size={14} stroke={2.4} />
        </button>
      )}
      <div className="hc-b">
        <button className="hc-r press" disabled={k === 0} {...press(() => k > 0 && a.onStep(k - 1))} aria-label="Back">
          <Icon name="chev" size={18} stroke={2.4} />
        </button>
        <span className="hc-dots" aria-hidden="true">
          {texts.map((_, j) => (
            <i key={j} className={j === k ? 'on' : ''} />
          ))}
        </span>
        {k < n - 1 && (
          <button className="hc-r press" {...press(() => a.onStep(k + 1))} aria-label="Next">
            <Icon name="chevR" size={18} stroke={2.4} />
          </button>
        )}
        <button className="hc-b1 press" {...press(a.onDo)}>
          Do it
        </button>
      </div>
    </div>
  );
}

/**
 * Keys while a hint is open (PC, SPEC §14.14): Enter = the card's main button, ← → step through
 * Show why, L = Learn this technique, Esc = close. Returns true when the key was used.
 */
export function hintKey(e: KeyboardEvent, view: HintView, a: HintActions): boolean {
  const key = e.key;
  if (key === 'Escape') return use(e, a.onClose);
  if (view.kind === 'wrong') return key === 'Enter' ? use(e, a.onClear) : false;
  if (key === 'Enter') return use(e, view.stage === 'nudge' ? () => a.onStep(firstWhy(view.texts)) : a.onDo);
  if (view.stage === 'why') {
    if (key === 'ArrowLeft') return use(e, () => view.k > 0 && a.onStep(view.k - 1));
    if (key === 'ArrowRight') return use(e, () => view.k < view.texts.length - 1 && a.onStep(view.k + 1));
    if (key.toLowerCase() === 'l' && a.onLearn) return use(e, a.onLearn);
  }
  return false;
}
function use(e: KeyboardEvent, f: () => unknown): true {
  e.preventDefault();
  f();
  return true;
}

/** Hints kept while I look at a lesson ("Learn this technique →"), so the game comes back with the card open. In memory only. */
export interface KeptHint {
  gameId: string;
  hints: number;
  prefer: number | null;
  stage: HintStage;
  k: number;
}
let kept: KeptHint | null = null;
export const keepHint = (h: KeptHint) => {
  kept = h;
};
/**
 * The kept hint for this game, if nothing has changed since (same game, same hint count). Only looks
 * (React may run a state initialiser twice); the screen drops it once it has started.
 */
export function keptHint(gameId: string, hints: number): KeptHint | null {
  return kept && kept.gameId === gameId && kept.hints === hints ? kept : null;
}
export const dropKeptHint = () => {
  kept = null;
};
