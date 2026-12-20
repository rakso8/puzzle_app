// Small shared pieces: press handling, switches, segmented control, tab bar, sheets, formatting.

import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Icon, type IconName } from './Icon';

/**
 * Act on press-down (SPEC §12.8: instant response), but still work with the keyboard
 * (Enter/Space fire a click with detail 0).
 */
export function press(fn: () => void) {
  return {
    onPointerDown: (e: React.PointerEvent) => {
      if (e.button !== 0) return;
      e.preventDefault();
      fn();
    },
    onClick: (e: React.MouseEvent) => {
      if (e.detail === 0) fn();
    },
  };
}

export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button className="row" role="switch" aria-checked={on} onClick={() => onChange(!on)}>
      <span className="row-t">{label}</span>
      <span className={`tg ${on ? 'on' : ''}`} />
    </button>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="seg" role="radiogroup">
      {options.map((o) => (
        <button key={o.value} role="radio" aria-checked={o.value === value} className={o.value === value ? 'on' : ''} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Top level (SPEC §8.1). */
export type TopTab = 'games' | 'stats' | 'settings';
export const TOP_TABS: [TopTab, IconName, string][] = [
  ['games', 'games', 'Games'],
  ['stats', 'chart', 'Statistics'],
  ['settings', 'gear', 'Settings'],
];
/** Inside a game space. */
export type SpaceTab = 'play' | 'learn';
export const SPACE_TABS: [SpaceTab, IconName, string][] = [
  ['play', 'playTab', 'Play'],
  ['learn', 'book', 'Learn'],
];

export function TabBar<T extends string>({ tabs, tab, onTab }: { tabs: [T, IconName, string][]; tab: T; onTab: (t: T) => void }) {
  return (
    <nav className="tabbar">
      {tabs.map(([k, ic, label]) => (
        <button key={k} className={`tab ${k === tab ? 'on' : ''}`} onClick={() => onTab(k)} aria-current={k === tab ? 'page' : undefined}>
          <Icon name={ic} size={25} stroke={1.7} />
          <span>{label}</span>
        </button>
      ))}
    </nav>
  );
}

/** "‹ Puzzles" (or another label) at the top of a screen. */
export function BackBar({ label, onBack }: { label: string; onBack: () => void }) {
  return (
    <div className="topbar">
      <button className="tb-back" onClick={onBack}>
        <Icon name="chev" size={24} stroke={2.2} />
        <span>{label}</span>
      </button>
    </div>
  );
}

/** A bottom sheet with a dimmed background. It animates out before onClose fires. */
export function Sheet({ open, onClose, children }: { open: boolean; onClose: () => void; children: (close: (then?: () => void) => void) => ReactNode }) {
  const [shown, setShown] = useState(open);
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    if (open) {
      setShown(true);
      setLeaving(false);
    }
  }, [open]);
  if (!shown) return null;
  const close = (then?: () => void) => {
    setLeaving(true);
    window.setTimeout(() => {
      setShown(false);
      setLeaving(false);
      onClose();
      then?.();
    }, 230);
  };
  // Rendered at the end of <body> so it sits above the tab bar.
  return createPortal(
    <>
      <div className={`scrim ${leaving ? 'out' : ''}`} onClick={() => close()} />
      <div className={`sheet ${leaving ? 'out' : ''}`} role="dialog" aria-modal="true">
        {children(close)}
      </div>
    </>,
    document.body,
  );
}

/** mm:ss, or h:mm:ss after an hour. */
export function formatTime(ms: number): string {
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(sec).padStart(2, '0');
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

export function LevelDots({ level, of = 6 }: { level: number; of?: number }) {
  return (
    <span className="lvl" aria-hidden="true">
      {Array.from({ length: of }, (_, i) => i + 1).map((k) => (
        <i key={k} className={k <= level ? 'f' : ''} />
      ))}
    </span>
  );
}

/** True on wide screens (PC layout, SPEC §6). */
export function useWide(): boolean {
  const q = '(min-width: 900px) and (min-height: 560px)';
  const [wide, setWide] = useState(() => window.matchMedia(q).matches);
  useEffect(() => {
    const m = window.matchMedia(q);
    const on = () => setWide(m.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return wide;
}

/** A short note at the top ("Backup saved") that fades after ~2 s (SPEC §12.6). */
export function Toast({ text, onDone }: { text: string | null; onDone: () => void }) {
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    if (!text) return;
    setLeaving(false);
    const t1 = window.setTimeout(() => setLeaving(true), 1900);
    const t2 = window.setTimeout(onDone, 2200);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [text, onDone]);
  if (!text) return null;
  return createPortal(
    <div className={`toast ${leaving ? 'out' : ''}`} role="status">
      <span className="toast-ck">
        <Icon name="check" size={14} stroke={2.6} />
      </span>
      {text}
    </div>,
    document.body,
  );
}
