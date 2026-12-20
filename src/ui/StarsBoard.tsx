// The Stars board (SPEC §4.4, §14.11, board B): region tints, faint cell lines, grey region
// borders, ★ and ✕, the ring on the last cell touched, hinted and wrong stars.
// Drawn as one SVG so region borders are exact at every size; touch and drag are handled
// here and reported as cells.

import { memo, useMemo, useRef } from 'react';
import type { StarsPuzzle } from '../stars/grid';

export const STAR_PATH = 'M12 2.8l2.75 5.6 6.15.9-4.45 4.33 1.05 6.12L12 16.86l-5.5 2.9 1.05-6.12L3.1 9.3l6.15-.9Z';
const U = 100; // one cell in SVG units

export type CellLook = 'star' | 'cross' | 'hint' | 'wrong' | 'missed' | 'wrongStar' | null;

interface Props {
  puzzle: StarsPuzzle;
  /** The region map as played: its letter picks each region's tint. */
  tints: string;
  /** What each cell shows. */
  look: CellLook[];
  ring?: number | null;
  /** Cells with a red tint (Gave up: a wrong star). */
  redCells?: number[];
  /** Cells with a soft grey shade (Learn: the units a step talks about). */
  shade?: Set<number>;
  label?: string;
  /** A finger/mouse went down on a cell. */
  onPress?: (i: number) => void;
  /** While pressed, the pointer moved on to more cells (in order, gaps filled in). */
  onDrag?: (cells: number[]) => void;
  onRelease?: () => void;
}

/** The cells on a straight line between two cells, without the first (so fast drags skip nothing). */
function lineCells(n: number, from: number, to: number): number[] {
  const r0 = Math.floor(from / n),
    c0 = from % n;
  const r1 = Math.floor(to / n),
    c1 = to % n;
  const out: number[] = [];
  const steps = Math.max(Math.abs(r1 - r0), Math.abs(c1 - c0));
  for (let k = 1; k <= steps; k++) {
    const r = Math.round(r0 + ((r1 - r0) * k) / steps);
    const c = Math.round(c0 + ((c1 - c0) * k) / steps);
    const i = r * n + c;
    if (out[out.length - 1] !== i) out.push(i);
  }
  return out;
}

function StarsBoardImpl({ puzzle, tints, look, ring, redCells, shade, label, onPress, onDrag, onRelease }: Props) {
  const { n, region } = puzzle;
  const S = n * U;
  const svgRef = useRef<SVGSVGElement>(null);
  const last = useRef<number | null>(null);

  const borders = useMemo(() => {
    let d = '';
    for (let r = 0; r < n; r++)
      for (let c = 0; c < n; c++) {
        const i = r * n + c;
        if (c < n - 1 && region[i] !== region[i + 1]) d += `M${(c + 1) * U} ${r * U}V${(r + 1) * U}`;
        if (r < n - 1 && region[i] !== region[i + n]) d += `M${c * U} ${(r + 1) * U}H${(c + 1) * U}`;
      }
    return d;
  }, [n, region]);
  const lines = useMemo(() => {
    let d = '';
    for (let k = 1; k < n; k++) d += `M${k * U} 0V${S}M0 ${k * U}H${S}`;
    return d;
  }, [n, S]);

  const cellAt = (e: React.PointerEvent) => {
    const r = svgRef.current!.getBoundingClientRect();
    const c = Math.floor(((e.clientX - r.left) / r.width) * n);
    const rr = Math.floor(((e.clientY - r.top) / r.height) * n);
    if (c < 0 || rr < 0 || c >= n || rr >= n) return null;
    return rr * n + c;
  };

  const handlers = onPress
    ? {
        onPointerDown: (e: React.PointerEvent<SVGSVGElement>) => {
          if (e.button !== 0) return;
          e.preventDefault();
          const i = cellAt(e);
          if (i === null) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          last.current = i;
          onPress(i);
        },
        onPointerMove: (e: React.PointerEvent<SVGSVGElement>) => {
          if (last.current === null) return;
          const i = cellAt(e);
          if (i === null || i === last.current) return;
          const cells = lineCells(n, last.current, i);
          last.current = i;
          onDrag?.(cells);
        },
        onPointerUp: () => {
          if (last.current === null) return;
          last.current = null;
          onRelease?.();
        },
        onPointerCancel: () => {
          if (last.current === null) return;
          last.current = null;
          onRelease?.();
        },
      }
    : {};

  const cells = [];
  const marks = [];
  for (let i = 0; i < n * n; i++) {
    const x = (i % n) * U,
      y = Math.floor(i / n) * U;
    const tint = tints.charCodeAt(i) - 96;
    cells.push(<rect key={i} x={x} y={y} width={U} height={U} fill={`var(--st${tint})`} />);
    const l = look[i];
    if (!l) continue;
    const star = (fill: string, extra: React.SVGProps<SVGPathElement> = {}) => (
      <path key={`m${i}`} d={STAR_PATH} transform={`translate(${x + 18} ${y + 18}) scale(${64 / 24})`} fill={fill} {...extra} />
    );
    if (l === 'star') marks.push(star('var(--text)'));
    else if (l === 'wrong') marks.push(star('var(--wrong)'));
    else if (l === 'missed') marks.push(star('var(--text)', { opacity: 0.28 }));
    else if (l === 'wrongStar') marks.push(star('none', { stroke: 'var(--lost-fg)', strokeWidth: 1.6, vectorEffect: 'non-scaling-stroke' }));
    else if (l === 'hint') {
      marks.push(star('var(--hint)'));
      marks.push(<circle key={`d${i}`} cx={x + 84} cy={y + 16} r={6.5} fill="var(--hint-dot)" />);
    } else if (l === 'cross')
      marks.push(
        <path
          key={`m${i}`}
          d={`M${x + 37} ${y + 37}L${x + 63} ${y + 63}M${x + 63} ${y + 37}L${x + 37} ${y + 63}`}
          stroke="var(--xmark)"
          strokeWidth={1.8}
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />,
      );
  }

  return (
    <svg
      ref={svgRef}
      className="sboard"
      viewBox={`0 0 ${S} ${S}`}
      role="grid"
      aria-label={label ?? `Stars board, ${n} by ${n}`}
      {...handlers}
    >
      {cells}
      {redCells?.map((i) => (
        <rect key={`red${i}`} x={(i % n) * U} y={Math.floor(i / n) * U} width={U} height={U} fill="var(--lost-bg)" />
      ))}
      {shade &&
        [...shade].map((i) => <rect key={`sh${i}`} x={(i % n) * U} y={Math.floor(i / n) * U} width={U} height={U} fill="var(--text)" opacity={0.1} />)}
      <path d={lines} stroke="var(--cell-line)" strokeWidth={1} vectorEffect="non-scaling-stroke" />
      <path d={borders} stroke="var(--grid-thick)" strokeWidth={2} strokeLinecap="square" vectorEffect="non-scaling-stroke" />
      {marks}
      {ring != null && (
        <rect
          x={(ring % n) * U + 5}
          y={Math.floor(ring / n) * U + 5}
          width={U - 10}
          height={U - 10}
          rx={13}
          fill="none"
          stroke="var(--text)"
          strokeWidth={2.5}
          vectorEffect="non-scaling-stroke"
        />
      )}
    </svg>
  );
}

export const StarsBoard = memo(StarsBoardImpl);
