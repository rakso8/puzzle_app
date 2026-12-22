// The Mines board (SPEC §5A.4, §14.15, cells B · shaded grid): closed cells in warm grey, open cells
// on paper with quietly coloured numbers, flags, mines, a hint's spotlight.
//
// One SVG for the cells (memoised), inside a viewport that can zoom and scroll on the phone:
// pinch to zoom, drag to move, a small map and a fit button while the field is bigger than the
// screen. A tap acts when the finger lifts; holding a cell ≈0.4 s does the other action (an orange
// ring fills meanwhile); right-click does the other action at once. Large can be drawn upright
// (16 × 30) on the phone: that only changes the drawing, the cells keep their numbers.

import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Field } from '../mines/field';
import type { MinesMarks } from '../hints/mines';
import { Icon } from './Icon';

const U = 100; // one cell in SVG units
export const HOLD_MS = 400;

interface Props {
  /** The field's own shape (Large: 30 × 16). */
  w: number;
  h: number;
  /** '0' closed, '1' open, '2' flag, '3' opened mine. */
  cells: string;
  /** The field (numbers and mines); null before the first tap. */
  field: Field | null;
  hinted?: number[];
  /** Standard: wrong flags are drawn red. */
  showWrongFlags?: boolean;
  /** End of the game: every mine shows, wrong flags are crossed out. */
  reveal?: boolean;
  ring?: number | null;
  marks?: MinesMarks;
  /** Draw the field turned upright (rows become columns). */
  upright?: boolean;
  /** Phone: pinch, drag, small map. The id keeps the zoom while the game is in progress. */
  zoomId?: string | null;
  /** Without zoom: the board's width in px (it keeps the field's shape). With zoom it fills its box. */
  width?: number;
  label?: string;
  onTap?: (i: number) => void;
  onHold?: (i: number) => void;
}

interface View {
  s: number;
  tx: number;
  ty: number;
}
const kept = new Map<string, View>();

// ---------------------------------------------------------------- drawing

function Mine({ cx, cy, col }: { cx: number; cy: number; col: string }) {
  const r = 17,
    l = 29;
  return (
    <g>
      <circle cx={cx} cy={cy} r={r} fill={col} />
      {Array.from({ length: 8 }, (_, k) => {
        const a = (k * Math.PI) / 4;
        return (
          <path
            key={k}
            d={`M${cx + Math.cos(a) * r * 0.6} ${cy + Math.sin(a) * r * 0.6}L${cx + Math.cos(a) * l} ${cy + Math.sin(a) * l}`}
            stroke={col}
            strokeWidth="7"
            strokeLinecap="round"
          />
        );
      })}
      <circle cx={cx - r * 0.35} cy={cy - r * 0.35} r={r * 0.28} fill="var(--card)" opacity=".55" />
    </g>
  );
}

function Flag({ cx, cy, pole = 'var(--text)', pen = 'var(--accent)', dash = false }: { cx: number; cy: number; pole?: string; pen?: string; dash?: boolean }) {
  const px = cx - 13,
    t = cy - 28,
    b = cy + 25;
  const pennant = `M${px} ${t}L${cx + 25} ${t + 15}L${px} ${t + 30}Z`;
  if (dash)
    return (
      <g fill="none" stroke={pen} strokeWidth="6.5" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="7 7">
        <path d={`M${px} ${t}V${b}M${px - 10} ${b}H${px + 20}`} />
        <path d={pennant} />
      </g>
    );
  return (
    <g>
      <path d={`M${px} ${t}V${b}M${px - 11} ${b}H${px + 20}`} stroke={pole} strokeWidth="6.5" strokeLinecap="round" />
      <path d={pennant} fill={pen} stroke={pen} strokeWidth="4" strokeLinejoin="round" />
    </g>
  );
}

interface SvgProps {
  w: number;
  h: number;
  cells: string;
  field: Field | null;
  hinted?: number[];
  showWrongFlags?: boolean;
  reveal?: boolean;
  ring?: number | null;
  marks?: MinesMarks;
  upright?: boolean;
  label?: string;
}

const BoardSvg = memo(function BoardSvg({ w, h, cells, field, hinted, showWrongFlags, reveal, ring, marks, upright, label }: SvgProps) {
  const dw = upright ? h : w,
    dh = upright ? w : h;
  const pos = (i: number) => {
    const r = Math.floor(i / w),
      c = i % w;
    return upright ? { x: r * U, y: c * U } : { x: c * U, y: r * U };
  };
  const N = w * h;
  const hint = new Set(hinted ?? []);
  const isOpen = (i: number) => cells[i] === '1' || cells[i] === '3';
  const out: React.ReactNode[] = [];
  // cell backgrounds: closed cells warm grey; a wrong flag at the end on a red tint; an opened mine on a red tint
  for (let i = 0; i < N; i++) {
    const { x, y } = pos(i);
    const ch = cells[i];
    let fill: string | null = null;
    if (ch === '3') fill = 'var(--lost-bg)';
    else if (ch !== '1') fill = reveal && ch === '2' && field && !field.mine[i] ? 'var(--lost-bg)' : 'var(--m-closed)';
    if (fill) out.push(<rect key={`b${i}`} x={x} y={y} width={U} height={U} fill={fill} />);
  }
  // grid lines: thin everywhere, a little darker between two closed cells
  let thin = '';
  for (let k = 1; k < dw; k++) thin += `M${k * U} 0V${dh * U}`;
  for (let k = 1; k < dh; k++) thin += `M0 ${k * U}H${dw * U}`;
  let dark = '';
  for (let i = 0; i < N; i++) {
    if (isOpen(i)) continue;
    const r = Math.floor(i / w),
      c = i % w;
    const { x, y } = pos(i);
    // the neighbour to the right and below, in the drawing
    const right = upright ? (r + 1 < h ? i + w : -1) : c + 1 < w ? i + 1 : -1;
    const below = upright ? (c + 1 < w ? i + 1 : -1) : r + 1 < h ? i + w : -1;
    if (right >= 0 && !isOpen(right)) dark += `M${x + U} ${y}v${U}`;
    if (below >= 0 && !isOpen(below)) dark += `M${x} ${y + U}h${U}`;
  }
  out.push(<path key="thin" d={thin} stroke="var(--grid-thin)" strokeWidth="1" vectorEffect="non-scaling-stroke" fill="none" />);
  out.push(<path key="dark" d={dark} stroke="var(--m-line)" strokeWidth="1" vectorEffect="non-scaling-stroke" fill="none" />);
  // contents
  for (let i = 0; i < N; i++) {
    const { x, y } = pos(i);
    const cx = x + U / 2,
      cy = y + U / 2;
    const ch = cells[i];
    if (ch === '3') {
      out.push(<Mine key={`c${i}`} cx={cx} cy={cy} col="var(--wrong)" />);
      continue;
    }
    if (ch === '1') {
      const n = field?.num[i] ?? 0;
      if (n)
        out.push(
          <text key={`c${i}`} x={cx} y={cy + 21} fontSize="58" fontWeight="600" textAnchor="middle" fill={`var(--n${n})`}>
            {n}
          </text>,
        );
      continue;
    }
    if (ch === '2') {
      const wrong = field ? !field.mine[i] : false;
      if (reveal && wrong) {
        out.push(
          <g key={`c${i}`}>
            <Flag cx={cx} cy={cy} pole="var(--text2)" pen="var(--text2)" />
            <path d={`M${cx - 32} ${cy - 32}L${cx + 32} ${cy + 32}M${cx + 32} ${cy - 32}L${cx - 32} ${cy + 32}`} stroke="var(--wrong)" strokeWidth="7" strokeLinecap="round" />
          </g>,
        );
      } else if (showWrongFlags && wrong) out.push(<Flag key={`c${i}`} cx={cx} cy={cy} pole="var(--wrong)" pen="var(--wrong)" />);
      else {
        out.push(<Flag key={`c${i}`} cx={cx} cy={cy} />);
        if (hint.has(i)) out.push(<circle key={`h${i}`} cx={x + 84} cy={y + 16} r="7" fill="var(--accent)" />);
      }
      continue;
    }
    if (reveal && field?.mine[i]) out.push(<Mine key={`c${i}`} cx={cx} cy={cy} col="var(--text2)" />);
  }
  // a hint's highlights: the spotlight, then rings, circles and dashed flags
  if (marks) {
    if (marks.spot) {
      const spot = new Set(marks.spot);
      let veil = '';
      for (let i = 0; i < N; i++) {
        if (spot.has(i)) continue;
        const { x, y } = pos(i);
        veil += `M${x} ${y}h${U}v${U}h${-U}Z`;
      }
      out.push(<path key="veil" d={veil} fill="var(--card)" opacity=".68" />);
    }
    for (const i of marks.opens ?? []) {
      const { x, y } = pos(i);
      out.push(<circle key={`o${i}`} cx={x + U / 2} cy={y + U / 2} r="20" fill="none" stroke="var(--accent)" strokeWidth="7" />);
    }
    for (const i of marks.supSafe ?? []) {
      const { x, y } = pos(i);
      out.push(<circle key={`ss${i}`} cx={x + U / 2} cy={y + U / 2} r="20" fill="none" stroke="var(--accent)" strokeWidth="6.5" strokeDasharray="7 6" />);
    }
    for (const i of [...(marks.flags ?? []), ...(marks.supMines ?? [])]) {
      if (cells[i] === '2') continue;
      const { x, y } = pos(i);
      out.push(<Flag key={`f${i}`} cx={x + U / 2} cy={y + U / 2} dash />);
    }
    for (const i of marks.keys ?? []) {
      const { x, y } = pos(i);
      out.push(<rect key={`k${i}`} x={x + 5} y={y + 5} width={U - 10} height={U - 10} rx="20" fill="none" stroke="var(--accent)" strokeWidth="2.4" vectorEffect="non-scaling-stroke" />);
    }
    if (marks.bad != null) {
      const { x, y } = pos(marks.bad);
      out.push(<rect key="bad" x={x + 5} y={y + 5} width={U - 10} height={U - 10} rx="20" fill="none" stroke="var(--wrong)" strokeWidth="2.6" vectorEffect="non-scaling-stroke" />);
    }
  }
  if (ring != null) {
    const { x, y } = pos(ring);
    out.push(<rect key="ring" x={x + 6} y={y + 6} width={U - 12} height={U - 12} rx="16" fill="none" stroke="var(--text)" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />);
  }
  return (
    <svg className="mboard-svg" viewBox={`0 0 ${dw * U} ${dh * U}`} preserveAspectRatio="none" role="img" aria-label={label ?? 'Mines board'}>
      <rect width={dw * U} height={dh * U} fill="var(--card)" />
      {out}
    </svg>
  );
});

// ---------------------------------------------------------------- the small map

const MiniMap = memo(function MiniMap({ w, h, cells, upright, view }: { w: number; h: number; cells: string; upright?: boolean; view: { x: number; y: number; vw: number; vh: number } }) {
  const dw = upright ? h : w,
    dh = upright ? w : h;
  const k = Math.min(3.4, 64 / Math.max(dw, dh));
  let closed = '';
  for (let i = 0; i < w * h; i++) {
    if (cells[i] === '1') continue;
    const r = Math.floor(i / w),
      c = i % w;
    const x = (upright ? r : c) * k,
      y = (upright ? c : r) * k;
    closed += `M${x} ${y}h${k}v${k}h${-k}Z`;
  }
  return (
    <div className="mmap" aria-hidden="true">
      <svg width={dw * k} height={dh * k}>
        <rect width={dw * k} height={dh * k} fill="var(--card)" />
        <path d={closed} fill="var(--text3)" />
        {/* the part on screen, kept inside the map so all four edges show */}
        <rect
          x={Math.max(0.8, view.x * k)}
          y={Math.max(0.8, view.y * k)}
          width={Math.min(dw * k - 0.8, (view.x + view.vw) * k) - Math.max(0.8, view.x * k)}
          height={Math.min(dh * k - 0.8, (view.y + view.vh) * k) - Math.max(0.8, view.y * k)}
          fill="none"
          stroke="var(--accent)"
          strokeWidth="1.6"
          rx="1.5"
        />
      </svg>
    </div>
  );
});

// ---------------------------------------------------------------- the board with touch, zoom and scroll

export function MinesBoard(props: Props) {
  const { w, h, upright, zoomId, onTap, onHold } = props;
  const dw = upright ? h : w,
    dh = upright ? w : h;
  const box = useRef<HTMLDivElement>(null);
  const vpRef = useRef<HTMLDivElement>(null);
  const [area, setArea] = useState({ w: 0, h: 0 });

  useLayoutEffect(() => {
    const el = box.current;
    if (!el || !zoomId) return;
    const ro = new ResizeObserver(() => setArea({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    setArea({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, [zoomId]);

  // Cell size at "fit": the whole field (or, upright Large, the full width) fits the box.
  const cs = zoomId ? (upright ? area.w / dw : Math.min(area.w / dw, area.h / dh)) : (props.width ?? 300) / dw;
  const vpW = zoomId ? Math.min(area.w, dw * cs) : dw * cs;
  const vpH = zoomId ? Math.min(area.h, dh * cs) : dh * cs;
  const maxS = Math.max(1, 46 / Math.max(cs, 1));

  const [view, setViewState] = useState<View>(() => (zoomId && kept.get(zoomId)) || { s: 1, tx: 0, ty: 0 });
  const viewRef = useRef(view);
  const clamp = useCallback(
    (v: View): View => {
      const s = Math.min(maxS, Math.max(1, v.s));
      const cw = dw * cs * s,
        ch = dh * cs * s;
      const tx = cw <= vpW ? (vpW - cw) / 2 : Math.min(0, Math.max(vpW - cw, v.tx));
      const ty = ch <= vpH ? (vpH - ch) / 2 : Math.min(0, Math.max(vpH - ch, v.ty));
      return { s, tx, ty };
    },
    [maxS, dw, dh, cs, vpW, vpH],
  );
  const setView = useCallback(
    (v: View) => {
      const c = clamp(v);
      viewRef.current = c;
      setViewState(c);
      if (zoomId) kept.set(zoomId, c);
    },
    [clamp, zoomId],
  );
  // Keep the view inside the board when the box changes size.
  useEffect(() => {
    if (cs > 0) setView(viewRef.current);
  }, [cs, vpW, vpH, setView]);

  /** The cell under a point on the screen, or −1. */
  const cellAt = useCallback(
    (clientX: number, clientY: number): number => {
      const el = vpRef.current;
      if (!el) return -1;
      const r = el.getBoundingClientRect();
      const v = viewRef.current;
      const x = Math.floor((clientX - r.left - v.tx) / (cs * v.s));
      const y = Math.floor((clientY - r.top - v.ty) / (cs * v.s));
      if (x < 0 || y < 0 || x >= dw || y >= dh) return -1;
      return upright ? x * w + y : y * w + x;
    },
    [cs, dw, dh, upright, w],
  );

  // iPhone: a pinch or drag on the board zooms the board, never the whole page.
  useEffect(() => {
    const el = vpRef.current;
    if (!el) return;
    const stop = (e: Event) => e.preventDefault();
    el.addEventListener('gesturestart', stop);
    el.addEventListener('touchmove', stop, { passive: false });
    return () => {
      el.removeEventListener('gesturestart', stop);
      el.removeEventListener('touchmove', stop);
    };
  }, [area.w]);

  // ---- pointers
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const g = useRef<{
    cell: number;
    x0: number;
    y0: number;
    view0: View;
    moved: boolean;
    held: boolean;
    timer: number;
    pinch: { d0: number; mx: number; my: number; view0: View } | null;
  } | null>(null);
  const [press, setPress] = useState<{ cell: number; key: number } | null>(null);

  const cancelHold = () => {
    if (g.current) window.clearTimeout(g.current.timer);
    setPress(null);
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (!onTap && !onHold) return;
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      /* not a live pointer (tests): fine */
    }
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2 && zoomId) {
      // A second finger: pinch. The press of the first finger is cancelled.
      cancelHold();
      const [a, b] = [...pointers.current.values()];
      const r = vpRef.current!.getBoundingClientRect();
      g.current = {
        cell: -1,
        x0: 0,
        y0: 0,
        view0: viewRef.current,
        moved: true,
        held: true,
        timer: 0,
        pinch: { d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, mx: (a.x + b.x) / 2 - r.left, my: (a.y + b.y) / 2 - r.top, view0: viewRef.current },
      };
      return;
    }
    if (pointers.current.size > 1) return;
    const cell = cellAt(e.clientX, e.clientY);
    if (e.pointerType === 'mouse' && e.button === 2) {
      if (cell >= 0) onHold?.(cell);
      g.current = null;
      return;
    }
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const timer = window.setTimeout(() => {
      const cur = g.current;
      if (!cur || cur.moved || cur.cell < 0) return;
      cur.held = true;
      setPress(null);
      onHold?.(cur.cell);
    }, HOLD_MS);
    g.current = { cell, x0: e.clientX, y0: e.clientY, view0: viewRef.current, moved: false, held: false, timer, pinch: null };
    if (cell >= 0) setPress({ cell, key: Date.now() });
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const cur = g.current;
    if (!cur) return;
    if (cur.pinch && pointers.current.size >= 2) {
      const [a, b] = [...pointers.current.values()];
      const r = vpRef.current!.getBoundingClientRect();
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const mx = (a.x + b.x) / 2 - r.left,
        my = (a.y + b.y) / 2 - r.top;
      const p = cur.pinch;
      const s = Math.min(maxS, Math.max(1, (p.view0.s * d) / p.d0));
      // The point under the fingers stays under them.
      const px = (p.mx - p.view0.tx) / p.view0.s,
        py = (p.my - p.view0.ty) / p.view0.s;
      setView({ s, tx: mx - px * s, ty: my - py * s });
      return;
    }
    const dx = e.clientX - cur.x0,
      dy = e.clientY - cur.y0;
    if (!cur.moved && Math.hypot(dx, dy) > 8) {
      cur.moved = true;
      cancelHold();
    }
    if (cur.moved && zoomId) setView({ ...cur.view0, tx: cur.view0.tx + dx, ty: cur.view0.ty + dy });
  };

  const onPointerUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    const cur = g.current;
    if (!cur) return;
    if (cur.pinch) {
      // Lifting one finger of a pinch: carry on as a drag with the other, never a tap.
      if (pointers.current.size === 1) {
        const [p] = [...pointers.current.values()];
        g.current = { ...cur, pinch: null, x0: p.x, y0: p.y, view0: viewRef.current };
      } else g.current = null;
      return;
    }
    window.clearTimeout(cur.timer);
    setPress(null);
    g.current = null;
    if (e.type === 'pointercancel' || cur.moved || cur.held || cur.cell < 0) return;
    onTap?.(cur.cell);
  };

  // ---- view helpers
  const zoomed = view.s > 1.01;
  const bigger = !!zoomId && (dw * cs * view.s > vpW + 1 || dh * cs * view.s > vpH + 1);
  const mapView = { x: -view.tx / (cs * view.s), y: -view.ty / (cs * view.s), vw: vpW / (cs * view.s), vh: vpH / (cs * view.s) };

  // Bring a hint's cells into view when they are off screen.
  const focus = props.marks ? [...(props.marks.keys ?? []), ...(props.marks.opens ?? []), ...(props.marks.flags ?? []), ...(props.marks.supMines ?? []), ...(props.marks.supSafe ?? [])] : [];
  const focusKey = focus.join(',');
  useEffect(() => {
    if (!zoomId || !focus.length || cs <= 0) return;
    const v = viewRef.current;
    const pts = focus.map((i) => {
      const r = Math.floor(i / w),
        c = i % w;
      return upright ? { x: r, y: c } : { x: c, y: r };
    });
    const x0 = Math.min(...pts.map((p) => p.x)),
      x1 = Math.max(...pts.map((p) => p.x)) + 1;
    const y0 = Math.min(...pts.map((p) => p.y)),
      y1 = Math.max(...pts.map((p) => p.y)) + 1;
    const k = cs * v.s;
    const inside = x0 * k + v.tx >= 0 && x1 * k + v.tx <= vpW && y0 * k + v.ty >= 0 && y1 * k + v.ty <= vpH;
    if (!inside) setView({ s: v.s, tx: vpW / 2 - ((x0 + x1) / 2) * k, ty: vpH / 2 - ((y0 + y1) / 2) * k });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusKey, zoomId, cs]);

  const pressPos = press && props.cells[press.cell] !== '1' ? (() => {
    const r = Math.floor(press.cell / w),
      c = press.cell % w;
    return upright ? { x: r, y: c } : { x: c, y: r };
  })() : null;

  const board = (
    <div
      ref={vpRef}
      className="mvp"
      style={{ width: vpW, height: vpH }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className="mcontent" style={{ width: dw * cs, height: dh * cs, transform: `translate(${view.tx}px, ${view.ty}px) scale(${view.s})` }}>
        <BoardSvg {...props} />
        {pressPos && (
          <div key={press!.key} className="mpress" style={{ left: pressPos.x * cs, top: pressPos.y * cs, width: cs, height: cs }}>
            {onHold && (
              <svg className="mpress-ring" viewBox="0 0 100 100" aria-hidden="true">
                <circle cx="50" cy="50" r="46" pathLength="100" />
              </svg>
            )}
          </div>
        )}
      </div>
      {bigger && <MiniMap w={w} h={h} cells={props.cells} upright={upright} view={mapView} />}
      {zoomed && (
        <button
          className="mfit press"
          aria-label="Show the whole field"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => setView({ s: 1, tx: 0, ty: 0 })}
        >
          <Icon name="fit" size={18} stroke={2} />
        </button>
      )}
    </div>
  );

  if (!zoomId) return board;
  return (
    <div ref={box} className="mbox">
      {area.w > 0 && board}
    </div>
  );
}

