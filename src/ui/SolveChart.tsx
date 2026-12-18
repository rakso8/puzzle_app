// Solve-time chart for the Statistics tab (SPEC §4, chart option A), drawn with Chart.js.
// Loaded lazily, so the game screens don't carry Chart.js. Only the parts used here are registered.

import { useEffect, useRef } from 'react';
import {
  Chart,
  LineController,
  LineElement,
  LinearScale,
  PointElement,
  Tooltip,
  type ChartDataset,
  type Plugin,
} from 'chart.js';
import { rollingAverage } from '../data/stats';
import { MODE_NAMES, type GameRecord } from '../game/types';
import { formatTime } from './common';

Chart.register(LineController, LineElement, PointElement, LinearScale, Tooltip);

interface Props {
  /** Won games, oldest first. */
  wins: GameRecord[];
  /** Fill Standard dots and leave Paper dots hollow (mode filter "All"). */
  markModes: boolean;
  height: number;
}

const css = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const shortDate = (iso: string) => {
  const d = new Date(iso);
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: d.getFullYear() === new Date().getFullYear() ? undefined : '2-digit' });
};
/** Minutes on the axis as m:ss (7.5 → "7:30"). */
const axisTime = (min: number) => {
  const s = Math.round(min * 60);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

export default function SolveChart({ wins, markModes, height }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!canvas.current || !wins.length) return;
    let chart: Chart | null = null;

    const build = () => {
      chart?.destroy();
      const c = {
        text: css('--text'),
        text2: css('--text2'),
        sep: css('--sep'),
        card: css('--card'),
        accent: css('--accent'),
        best: css('--nb-fg'),
      };
      const font = getComputedStyle(document.body).fontFamily;
      const mins = wins.map((g) => g.durationMs / 60000);
      const avg = rollingAverage(mins, 5);
      let bi = 0;
      mins.forEach((m, i) => {
        if (m < mins[bi]) bi = i;
      });
      const n = wins.length;
      const lo = Math.min(...mins);
      const hi = Math.max(...mins);
      // Round axis bounds to a tidy step (1, 2, 5, 10 … minutes), so grid lines sit on whole times.
      const pad = Math.max((hi - lo) * 0.08, 0.25);
      const step = [0.5, 1, 2, 5, 10, 15, 20, 30, 60].find((s) => (hi - lo + 2 * pad) / s <= 4) ?? 60;
      const yMin = Math.max(0, Math.floor((lo - pad) / step) * step);
      const yMax = Math.ceil((hi + pad) / step) * step;

      const dots: ChartDataset<'line'> = {
        data: mins.map((y, x) => ({ x, y })),
        showLine: false,
        clip: false, // dots on the chart's edge stay whole
        pointRadius: 3.4,
        pointHoverRadius: 5,
        pointBorderWidth: 1.5,
        pointBorderColor: c.text2,
        pointBackgroundColor: wins.map((g) => (markModes && g.mode === 'paper' ? c.card : c.text2)),
        order: 3,
      };
      const line: ChartDataset<'line'> = {
        data: avg.map((y, x) => ({ x, y })),
        borderColor: c.text,
        borderWidth: 2.25,
        borderCapStyle: 'round',
        borderJoinStyle: 'round',
        pointRadius: 0,
        pointHitRadius: 0,
        tension: 0.25,
        order: 2,
      };
      const best: ChartDataset<'line'> = {
        data: [{ x: bi, y: mins[bi] }],
        showLine: false,
        clip: false,
        pointRadius: 5,
        pointHoverRadius: 6,
        pointBackgroundColor: c.accent,
        pointBorderColor: c.card,
        pointBorderWidth: 2,
        order: 1,
      };

      /** Writes "Best mm:ss" under the orange dot. */
      const bestLabel: Plugin<'line'> = {
        id: 'bestLabel',
        afterDatasetsDraw(ch) {
          const p = ch.getDatasetMeta(2).data[0];
          if (!p) return;
          const ctx = ch.ctx;
          const label = `Best ${formatTime(wins[bi].durationMs)}`;
          ctx.save();
          ctx.font = `600 11px ${font}`;
          const w = ctx.measureText(label).width;
          const area = ch.chartArea;
          const x = Math.min(Math.max(p.x, area.left + w / 2), area.right - w / 2);
          const below = p.y + 18 <= area.bottom + 4;
          ctx.fillStyle = c.best;
          ctx.textAlign = 'center';
          ctx.fillText(label, x, below ? p.y + 18 : p.y - 10);
          ctx.restore();
        },
      };

      chart = new Chart(canvas.current!, {
        type: 'line',
        data: { datasets: [dots, line, best] },
        plugins: [bestLabel],
        options: {
          animation: false,
          responsive: true,
          maintainAspectRatio: false,
          layout: { padding: { top: 6, right: 6 } },
          interaction: { mode: 'nearest', intersect: false, axis: 'x' },
          plugins: {
            legend: { display: false },
            tooltip: {
              filter: (item) => item.datasetIndex === 0,
              displayColors: false,
              backgroundColor: c.text,
              titleColor: c.card,
              bodyColor: c.card,
              titleFont: { family: font, size: 12, weight: 600 },
              bodyFont: { family: font, size: 12 },
              padding: 8,
              cornerRadius: 10,
              callbacks: {
                title: (items) => {
                  const g = wins[items[0].dataIndex];
                  return `${shortDate(g.finishedAt)} · ${MODE_NAMES[g.mode]}`;
                },
                label: (item) => formatTime(wins[item.dataIndex].durationMs),
              },
            },
          },
          scales: {
            x: {
              type: 'linear',
              // A little room at both ends so the first and last dots aren't cut off.
              min: n === 1 ? -1 : -Math.max(0.3, (n - 1) * 0.02),
              max: n === 1 ? 1 : n - 1 + Math.max(0.3, (n - 1) * 0.02),
              grid: { display: false },
              border: { display: false },
              afterBuildTicks: (axis) => {
                const at = n === 1 ? [0] : [...new Set([0, Math.round((n - 1) / 3), Math.round((2 * (n - 1)) / 3), n - 1])];
                axis.ticks = at.map((value) => ({ value }));
              },
              ticks: {
                color: c.text2,
                font: { family: font, size: 11 },
                maxRotation: 0,
                autoSkip: false,
                callback: (v) => (wins[Number(v)] ? shortDate(wins[Number(v)].finishedAt) : ''),
              },
            },
            y: {
              type: 'linear',
              min: yMin,
              max: yMax,
              grid: { color: c.sep, lineWidth: 1 },
              border: { display: false },
              ticks: {
                color: c.text2,
                font: { family: font, size: 11 },
                stepSize: step,
                padding: 6,
                callback: (v) => axisTime(Number(v)),
              },
            },
          },
        },
      });
    };

    build();
    // Redraw in the new colours when the theme changes.
    const obs = new MutationObserver(build);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => {
      obs.disconnect();
      chart?.destroy();
    };
  }, [wins, markModes]);

  return (
    <div style={{ position: 'relative', height }}>
      <canvas ref={canvas} role="img" aria-label={`Solve times of ${wins.length} won games`} />
    </div>
  );
}
