// The small fixed board pictures on the Games start screen (SPEC §14.10, direction C).
// They are drawings, not the live game.

import type { GameId } from '../game/types';
import { symbolColor, symbolShape } from './DuoBoard';

const STAR = 'M12 2.8l2.75 5.6 6.15.9-4.45 4.33 1.05 6.12L12 16.86l-5.5 2.9 1.05-6.12L3.1 9.3l6.15-.9Z';

/** A 5×5 corner of a Sudoku: given numbers, one soft-orange cell with a thin number and a box line. */
function SudokuArt() {
  const d = '53..7....6..195....98....6.'.split('');
  const cells = [];
  for (let r = 0; r < 5; r++)
    for (let c = 0; c < 5; c++) {
      const v = d[r * 5 + c];
      cells.push(<rect key={`c${r}${c}`} x={c * 20} y={r * 20} width="20" height="20" fill="var(--card)" stroke="var(--grid-thin)" />);
      if (v && v !== '.')
        cells.push(
          <text key={`t${r}${c}`} x={c * 20 + 10} y={r * 20 + 14.5} fontSize="12" textAnchor="middle" fill="var(--text)" fontWeight="600">
            {v}
          </text>,
        );
    }
  return (
    <>
      {cells}
      <rect x="40" y="40" width="20" height="20" fill="var(--same)" />
      <text x="50" y="54.5" fontSize="12" textAnchor="middle" fill="var(--text)" fontWeight="300">
        4
      </text>
      <path d="M60 0v100M0 60h100" stroke="var(--grid-thick)" strokeWidth="2" />
    </>
  );
}

/** A 5×5 corner of a Stars board: region tints, thick region borders, two ★ and a few ✕. */
function StarsArt() {
  const R = ['11223', '11233', '14433', '44553', '44555'];
  const out = [];
  for (let r = 0; r < 5; r++)
    for (let c = 0; c < 5; c++)
      out.push(<rect key={`c${r}${c}`} x={c * 20} y={r * 20} width="20" height="20" fill={`var(--art-r${R[r][c]})`} stroke="var(--grid-thin)" strokeWidth=".6" />);
  for (let r = 0; r < 5; r++)
    for (let c = 0; c < 5; c++) {
      if (c < 4 && R[r][c] !== R[r][c + 1]) out.push(<path key={`v${r}${c}`} d={`M${c * 20 + 20} ${r * 20}v20`} stroke="var(--text)" strokeWidth="1.8" />);
      if (r < 4 && R[r][c] !== R[r + 1][c]) out.push(<path key={`h${r}${c}`} d={`M${c * 20} ${r * 20 + 20}h20`} stroke="var(--text)" strokeWidth="1.8" />);
    }
  for (const [r, c] of [
    [0, 1],
    [2, 4],
  ])
    out.push(<path key={`s${r}${c}`} d={STAR} transform={`translate(${c * 20 + 3} ${r * 20 + 3}) scale(.58)`} fill="var(--text)" />);
  for (const [r, c] of [
    [1, 0],
    [1, 1],
    [1, 2],
    [0, 0],
    [0, 2],
  ])
    out.push(
      <path
        key={`x${r}${c}`}
        d={`M${c * 20 + 7} ${r * 20 + 7}l6 6M${c * 20 + 13} ${r * 20 + 7}l-6 6`}
        stroke="var(--text3)"
        strokeWidth="1.4"
        strokeLinecap="round"
      />,
    );
  return <>{out}</>;
}

/** A 4×4 corner of a Duo board: ● and ▲, and an = and a × clue badge (SPEC §14.12). */
function DuoArt() {
  const G = ['12.1', '.21.', '2..1', '1.2.'];
  const out = [];
  for (let r = 0; r < 4; r++)
    for (let c = 0; c < 4; c++) {
      out.push(<rect key={`c${r}${c}`} x={c * 25} y={r * 25} width="25" height="25" fill="var(--card)" stroke="var(--grid-thin)" />);
      const v = G[r][c];
      if (v !== '.') out.push(symbolShape(+v, c * 25 + 12.5, r * 25 + 12.5, 12.5, symbolColor(+v), `s${r}${c}`));
    }
  const badge = (x: number, y: number, same: boolean) => (
    <g key={`b${x}${y}`}>
      <circle cx={x} cy={y} r="5.2" fill="var(--card)" />
      <path
        d={same ? `M${x - 2.6} ${y - 1.3}h5.2M${x - 2.6} ${y + 1.3}h5.2` : `M${x - 2.1} ${y - 2.1}l4.2 4.2M${x + 2.1} ${y - 2.1}l-4.2 4.2`}
        stroke="var(--clue)"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
    </g>
  );
  return (
    <>
      {out}
      {badge(50, 37.5, true)}
      {badge(62.5, 75, false)}
    </>
  );
}

/** A 5×5 corner of a Mines field: an opened corner with coloured numbers, closed cells and one flag (SPEC §14.15). */
function MinesArt() {
  const N = [0, 0, 1, -1, -1, 0, 1, 2, -1, -1, 1, 2, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1];
  const out = [];
  for (let i = 0; i < 25; i++) {
    const x = (i % 5) * 20,
      y = Math.floor(i / 5) * 20;
    out.push(<rect key={`c${i}`} x={x} y={y} width="20" height="20" fill={N[i] < 0 ? 'var(--m-closed)' : 'var(--card)'} stroke="var(--grid-thin)" strokeWidth=".6" />);
    if (N[i] > 0)
      out.push(
        <text key={`t${i}`} x={x + 10} y={y + 14.5} fontSize="12" textAnchor="middle" fill={`var(--n${N[i]})`} fontWeight="600">
          {N[i]}
        </text>,
      );
  }
  // the flag on the cell next to the 2s
  out.push(
    <g key="flag">
      <path d="M47.4 44.4V55M45.2 55h6.2" stroke="var(--text)" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M47.4 44.4l7.6 3-7.6 3Z" fill="var(--accent)" stroke="var(--accent)" strokeWidth=".8" strokeLinejoin="round" />
    </g>,
  );
  return <>{out}</>;
}

const ART = { sudoku: SudokuArt, stars: StarsArt, duo: DuoArt, mines: MinesArt };

export function GameArt({ game, size = 100 }: { game: GameId; size?: number }) {
  const Art = ART[game];
  return (
    <svg className="art" width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
      <Art />
    </svg>
  );
}
