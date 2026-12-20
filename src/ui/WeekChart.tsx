// "Games per week" on the Statistics Overview (SPEC §6.0, §14.10): the last 8 weeks, one bar per
// game side by side, in the game colours. Drawn as a plain SVG at the card's real width, like the
// Stage 5 mockup.

import { useEffect, useRef, useState } from 'react';
import type { WeekCounts } from '../data/stats';
import { GAMES, type GameId } from '../game/types';

interface Props {
  data: WeekCounts;
  /** Games that have finished games, in the fixed order: one bar each per week. */
  games: GameId[];
  height: number;
}

const weekLabel = (d: Date) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

/** Axis top and step: grid lines at 0, step and 2 × step (0 / 5 / 10 for small counts). */
function axis(max: number): number {
  return [5, 10, 20, 25, 50, 100, 200, 500, 1000].find((s) => 2 * s >= max) ?? Math.ceil(max / 2);
}

export function WeekChart({ data, games, height }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    setW(el.clientWidth);
    return () => ro.disconnect();
  }, []);

  const max = Math.max(0, ...games.flatMap((g) => data.counts[g]));
  const step = axis(max);
  const top = 10;
  const bot = 24;
  const left = 26;
  const right = 4;
  const iw = Math.max(0, w - left - right);
  const ih = height - top - bot;
  const gw = iw / data.weeks.length;
  const n = games.length;
  const bw = n === 1 ? 12 : 7;
  const gap = 2;
  const tot = n * bw + (n - 1) * gap;
  const y = (v: number) => top + ih - (ih * v) / (2 * step);

  return (
    <div ref={box} className="wk" style={{ height }}>
      {w > 0 && (
        <svg width={w} height={height} role="img" aria-label="Games played per week, last 8 weeks">
          {[0, step, 2 * step].map((v) => (
            <g key={v}>
              <path d={`M${left} ${y(v)}H${w - right}`} stroke="var(--sep)" />
              <text x={left - 7} y={y(v) + 4} fontSize="11" textAnchor="end" fill="var(--text2)">
                {v}
              </text>
            </g>
          ))}
          {data.weeks.map((wk, i) => {
            const x0 = left + gw * i + (gw - tot) / 2;
            return (
              <g key={wk.getTime()}>
                {games.map((g, j) => {
                  const v = data.counts[g][i];
                  if (!v) return null;
                  const bh = (ih * v) / (2 * step);
                  return (
                    <rect key={g} x={x0 + j * (bw + gap)} y={top + ih - bh} width={bw} height={bh} rx="2" fill={`var(--game-${g})`}>
                      <title>
                        {GAMES[g].name}: {v} game{v === 1 ? '' : 's'}, week of {weekLabel(wk)}
                      </title>
                    </rect>
                  );
                })}
                {i % 2 === 0 && (
                  <text x={left + gw * i + gw / 2} y={height - 6} fontSize="11" textAnchor="middle" fill="var(--text2)">
                    {weekLabel(wk)}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      )}
    </div>
  );
}
