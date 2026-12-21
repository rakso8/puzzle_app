// The Duo board (SPEC §5.4, §14.12): a plain grid on the rounded board card, printed symbols on a
// shaded cell, ● (ink) and ▲ (orange), = / × clue badges on the cell edges, the ring on the last
// cell touched, Paper's clash marking, Standard's red symbols and hinted symbols.
// Drawn as one SVG; a press is reported as a cell.

import { memo, useRef } from 'react';
import { DOT, TRI, type DuoPuzzle } from '../duo/grid';
import type { DuoMarks } from '../learn/duo/steps';

const U = 100; // one cell in SVG units

/** The symbol (1 ●, 2 ▲) centred at (cx, cy) in a box of size s, as SVG elements' props. */
export function symbolShape(v: number, cx: number, cy: number, s: number, color: string, key?: string) {
  if (v === DOT) return <circle key={key} cx={cx} cy={cy} r={s * 0.42} fill={color} />;
  const h = s * 0.43,
    y0 = cy - h + s * 0.02,
    y1 = cy + h * 0.78 + s * 0.02;
  return (
    <path
      key={key}
      d={`M${cx} ${y0}L${cx + h} ${y1}L${cx - h} ${y1}Z`}
      fill={color}
      stroke={color}
      strokeWidth={s * 0.13}
      strokeLinejoin="round"
    />
  );
}

export const symbolColor = (v: number) => (v === DOT ? 'var(--text)' : 'var(--accent)');

/** A hollow symbol: one we only suppose (Learn, SPEC §14.13). */
export function hollowShape(v: number, cx: number, cy: number, s: number, color: string, key?: string) {
  if (v === DOT) return <circle key={key} cx={cx} cy={cy} r={s * 0.36} fill="none" stroke={color} strokeWidth={s * 0.12} />;
  const h = s * 0.43 * 0.82,
    y0 = cy - h + s * 0.04,
    y1 = cy + h * 0.78 + s * 0.04;
  return <path key={key} d={`M${cx} ${y0}L${cx + h} ${y1}L${cx - h} ${y1}Z`} fill="none" stroke={color} strokeWidth={s * 0.12} strokeLinejoin="round" />;
}

/** Learn: a step's highlights, plus what I've done in practice. */
export interface DuoLessonLook extends DuoMarks {
  /** practice: symbols I've rightly filled in */
  mine?: [number, number][];
  /** practice: a wrong answer (red outline) */
  wrongAt?: number | null;
}

/** A small inline symbol for text (labels, hints, legends). */
export function DuoSymbol({ v, size = 13, color }: { v: number; size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{ display: 'inline-block', verticalAlign: -2, flex: 'none' }}>
      {symbolShape(v, 12, 12, 22, color ?? symbolColor(v))}
    </svg>
  );
}

interface Props {
  puzzle: DuoPuzzle;
  /** What each cell holds (0 empty, 1 ●, 2 ▲), printed symbols included. */
  values: ArrayLike<number>;
  ring?: number | null;
  /** Standard: symbols drawn in red. */
  wrong?: Set<number>;
  /** Hinted symbols (small orange corner dot). */
  hinted?: Set<number>;
  /** Paper: printed cells and clues that light up. */
  clashCells?: Set<number>;
  clashClues?: Set<number>;
  /** Gave up: cells with a red tint (a symbol I'd got wrong, corrected). */
  redCells?: Set<number>;
  /** Gave up: symbols drawn faded (cells I hadn't filled). */
  faded?: Set<number>;
  /** Learn: cells with a soft grey shade. */
  shade?: Set<number>;
  /** Learn: show only these clues (default: all). */
  showClues?: Set<number>;
  /** Learn: a lesson step's highlights. */
  lesson?: DuoLessonLook;
  label?: string;
  onPress?: (i: number) => void;
}

function DuoBoardImpl({ puzzle, values, ring, wrong, hinted, clashCells, clashClues, redCells, faded, shade, showClues, lesson, label, onPress }: Props) {
  const { n, givens, clues } = puzzle;
  const S = n * U;
  const svgRef = useRef<SVGSVGElement>(null);

  const onPointerDown = onPress
    ? (e: React.PointerEvent<SVGSVGElement>) => {
        if (e.button !== 0) return;
        e.preventDefault();
        const r = svgRef.current!.getBoundingClientRect();
        const c = Math.floor(((e.clientX - r.left) / r.width) * n);
        const rr = Math.floor(((e.clientY - r.top) / r.height) * n);
        if (c < 0 || rr < 0 || c >= n || rr >= n) return;
        onPress(rr * n + c);
      }
    : undefined;

  const fills = [];
  const marks = [];
  // Learn: lesson highlights and the symbols a step adds (drawn instead of what the cell holds)
  const lLine = new Set(lesson?.line ?? []),
    lKey = new Set(lesson?.key ?? []),
    lBad = new Set(lesson?.bad ?? []);
  const lClues = new Set(lesson?.clues ?? []),
    lBadClues = new Set(lesson?.badClues ?? []);
  const over = new Map<number, [number, 'place' | 'mine' | 'trial' | 'follow']>();
  for (const [i, v] of lesson?.mine ?? []) over.set(i, [v, 'mine']);
  for (const [i, v] of lesson?.place ?? []) over.set(i, [v, 'place']);
  for (const [i, v] of lesson?.follow ?? []) over.set(i, [v, 'follow']);
  for (const [i, v] of lesson?.trial ?? []) over.set(i, [v, 'trial']);
  for (let i = 0; i < n * n; i++) {
    const x = (i % n) * U,
      y = Math.floor(i / n) * U;
    const bg = lBad.has(i)
      ? 'var(--clash-bg)'
      : lKey.has(i)
        ? 'var(--same)'
        : lLine.has(i)
          ? 'var(--l-house)'
          : clashCells?.has(i)
            ? 'var(--clash-bg)'
            : redCells?.has(i)
              ? 'var(--lost-bg)'
              : givens[i]
                ? 'var(--given-bg)'
                : null;
    if (bg) fills.push(<rect key={`f${i}`} x={x} y={y} width={U} height={U} fill={bg} />);
    if (shade?.has(i)) fills.push(<rect key={`s${i}`} x={x} y={y} width={U} height={U} fill="var(--text)" opacity={0.08} />);
    const o = over.get(i);
    if (o) {
      const [v, kind] = o;
      const color = lBad.has(i) ? 'var(--clash-fg)' : symbolColor(v);
      const cx = x + U / 2,
        cy = y + U / 2;
      marks.push(kind === 'trial' || kind === 'follow' ? hollowShape(v, cx, cy, U / 2, color, `m${i}`) : symbolShape(v, cx, cy, U / 2, color, `m${i}`));
      if (kind === 'place' || kind === 'trial')
        marks.push(
          <rect
            key={`r${i}`}
            x={x + 7}
            y={y + 7}
            width={U - 14}
            height={U - 14}
            rx={16}
            fill="none"
            stroke="var(--accent)"
            strokeWidth={2.4}
            strokeDasharray={kind === 'trial' ? '5 4' : undefined}
            vectorEffect="non-scaling-stroke"
          />,
        );
      continue;
    }
    const v = values[i];
    if (v !== DOT && v !== TRI) continue;
    const color = clashCells?.has(i) || lBad.has(i) ? 'var(--clash-fg)' : wrong?.has(i) ? 'var(--wrong)' : symbolColor(v);
    const shape = symbolShape(v, x + U / 2, y + U / 2, U / 2, color, `m${i}`);
    marks.push(
      faded?.has(i) ? (
        <g key={`m${i}`} opacity={0.28}>
          {shape}
        </g>
      ) : (
        shape
      ),
    );
    if (hinted?.has(i)) marks.push(<circle key={`d${i}`} cx={x + 85} cy={y + 15} r={6.5} fill="var(--hint-dot)" />);
  }

  let lines = '';
  for (let k = 1; k < n; k++) lines += `M${k * U} 0V${S}M0 ${k * U}H${S}`;

  const badges = [];
  for (let k = 0; k < clues.length; k++) {
    if (showClues && !showClues.has(k)) continue;
    const { a, b, same } = clues[k];
    const bad = clashClues?.has(k) || lBadClues.has(k);
    const lit = !bad && lClues.has(k);
    const cx = ((a % n) + (b % n)) / 2 * U + U / 2;
    const cy = (Math.floor(a / n) + Math.floor(b / n)) / 2 * U + U / 2;
    const r = (n >= 10 ? 20 : 17) * (bad ? 1.3 : lit ? 1.2 : 1);
    const fg = bad ? 'var(--clash-fg)' : lit ? 'var(--accent)' : 'var(--clue)';
    const w = r * (bad ? 0.24 : 0.2);
    const d = same ? `M${cx - r * 0.5} ${cy - r * 0.24}H${cx + r * 0.5}M${cx - r * 0.5} ${cy + r * 0.24}H${cx + r * 0.5}` : `M${cx - r * 0.4} ${cy - r * 0.4}L${cx + r * 0.4} ${cy + r * 0.4}M${cx + r * 0.4} ${cy - r * 0.4}L${cx - r * 0.4} ${cy + r * 0.4}`;
    badges.push(
      <g key={`c${k}`}>
        <circle
          cx={cx}
          cy={cy}
          r={r}
          fill={bad ? 'var(--clash-bg)' : 'var(--card)'}
          stroke={lit ? 'var(--accent)' : undefined}
          strokeWidth={lit ? 1.8 : undefined}
          vectorEffect="non-scaling-stroke"
        />
        <path d={d} stroke={fg} strokeWidth={w} strokeLinecap="round" />
      </g>,
    );
  }

  return (
    <svg ref={svgRef} className="sboard dboard" viewBox={`0 0 ${S} ${S}`} role="grid" aria-label={label ?? `Duo board, ${n} by ${n}`} onPointerDown={onPointerDown}>
      <rect width={S} height={S} fill="var(--card)" />
      {fills}
      <path d={lines} stroke="var(--grid-thin)" strokeWidth={1} vectorEffect="non-scaling-stroke" />
      {marks}
      {badges}
      {lesson?.wrongAt != null && (
        <rect
          x={(lesson.wrongAt % n) * U + 5}
          y={Math.floor(lesson.wrongAt / n) * U + 5}
          width={U - 10}
          height={U - 10}
          rx={14}
          fill="none"
          stroke="var(--wrong)"
          strokeWidth={2.4}
          vectorEffect="non-scaling-stroke"
        />
      )}
      {ring != null && (
        <rect
          x={(ring % n) * U + 5}
          y={Math.floor(ring / n) * U + 5}
          width={U - 10}
          height={U - 10}
          rx={14}
          fill="none"
          stroke="var(--text)"
          strokeWidth={2.5}
          vectorEffect="non-scaling-stroke"
        />
      )}
    </svg>
  );
}

export const DuoBoard = memo(DuoBoardImpl);
