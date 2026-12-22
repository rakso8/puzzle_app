// Won / Lost / Gave up screens (SPEC §3.5–3.6, §12.6).

import { useEffect, useMemo, useState } from 'react';
import { modeStats, type ModeStats } from '../data/repo';
import { isGiven, isHinted, valueAt } from '../game/logic';
import { GAMES, MAX_MISTAKES, MODE_NAMES, type ActiveGame, type DuoActive, type GameRecord, type MinesActive, type StarsActive, type SudokuActive } from '../game/types';
import { clearedPercent, fieldOf, sizeOf } from '../mines/logic';
import { MinesBoard } from '../ui/MinesBoard';
import * as Duo from '../duo/logic';
import { DuoBoard, DuoSymbol } from '../ui/DuoBoard';
import { markAt, puzzleOf } from '../stars/logic';
import { solutionCells } from '../stars/grid';
import { StarsBoard, type CellLook } from '../ui/StarsBoard';
import { Board, type CellView } from '../ui/Board';
import { Icon } from '../ui/Icon';
import { formatTime, useWide } from '../ui/common';

interface Props {
  record: GameRecord;
  snapshot: ActiveGame;
  onNewGame: () => void;
  onHome: () => void;
  onTryAgain: () => void;
  /** "See statistics →": the Statistics page on this game. */
  onStats: () => void;
}

function StatsLink({ onClick }: { onClick: () => void }) {
  return (
    <button className="stats-link press" onClick={onClick}>
      See statistics
      <Icon name="chevR" size={15} stroke={2.2} />
    </button>
  );
}

const titleOf = (r: GameRecord) => `${GAMES[r.game].levels[r.difficulty]} · ${MODE_NAMES[r.mode]}`;

export function ResultScreen(props: Props) {
  if (props.record.result === 'won') return <WonScreen {...props} />;
  if (props.snapshot.game === 'mines') return <MinesEndScreen {...props} snapshot={props.snapshot} />;
  if (props.record.result === 'lost') return <LostScreen {...props} />;
  if (props.snapshot.game === 'stars') return <StarsGaveUpScreen {...props} snapshot={props.snapshot} />;
  if (props.snapshot.game === 'duo') return <DuoGaveUpScreen {...props} snapshot={props.snapshot} />;
  return <GaveUpScreen {...props} snapshot={props.snapshot as SudokuActive} />;
}

function WonScreen({ record, onNewGame, onHome, onStats }: Props) {
  const [stats, setStats] = useState<ModeStats | null>(null);
  useEffect(() => {
    void modeStats(record.game, record.difficulty, record.mode, record.id).then(setStats);
  }, [record]);
  const prev = stats?.previousBestMs ?? null;
  const newBest = stats !== null && prev !== null && record.durationMs < prev;
  return (
    <div className="screen scroll result slide-up">
      <div className="col">
        <div className="spacer" />
        <div className="win-ic" style={{ marginTop: 28 }}>
          <Icon name="check" size={32} stroke={2.4} />
        </div>
        <h1 className="win-h">{record.game === 'mines' ? 'Cleared' : 'Solved'}</h1>
        <div className="win-sub">{titleOf(record)}</div>
        <div className="win-time">{formatTime(record.durationMs)}</div>
        {newBest && (
          <>
            <div>
              <span className="nb">
                <Icon name="star" size={15} />
                New best time!
              </span>
            </div>
            <div className="prev">Previous best {formatTime(prev!)}</div>
          </>
        )}
        {stats && prev === null && <div className="prev">Your first win at this {record.game === 'mines' ? 'size' : 'level'} and mode.</div>}
        {stats && prev !== null && !newBest && <div className="prev">Best time {formatTime(prev)}</div>}
        <div className="card stats">
          <div className="st">
            <div className="st-k">Average time</div>
            <div className="st-v">{stats?.averageMs != null ? formatTime(stats.averageMs) : '–'}</div>
          </div>
          <div className="st">
            <div className="st-k">Win streak</div>
            <div className="st-v">{stats?.streak ?? '–'}</div>
          </div>
          <div className="st">
            <div className="st-k">Hints used</div>
            <div className="st-v">{record.hints}</div>
          </div>
          {record.mode === 'standard' && (
            <div className="st">
              <div className="st-k">Mistakes</div>
              <div className="st-v">
                {record.mistakes} / {MAX_MISTAKES}
              </div>
            </div>
          )}
        </div>
        <div className="win-foot">Average and streak count {titleOf(record)} games.</div>
        <StatsLink onClick={onStats} />
        <div className="spacer" />
        <div className="result-btns">
          <button className="btn press" onClick={onNewGame}>
            New game
          </button>
          <button className="btn2 press" onClick={onHome}>
            Home
          </button>
        </div>
      </div>
    </div>
  );
}

function LostScreen({ record, onNewGame, onHome, onTryAgain, onStats }: Props) {
  return (
    <div className="screen scroll result slide-up">
      <div className="col">
        <div className="spacer" />
        <div className="win-ic lost">
          <Icon name="x" size={30} stroke={2.4} />
        </div>
        <h1 className="win-h">Game over</h1>
        <div className="win-sub">{titleOf(record)}</div>
        <p className="lost-msg">
          {MAX_MISTAKES} mistakes, so this game is lost. Try the same puzzle again from the start, or start a new one.
        </p>
        <div className="card stats">
          <div className="st">
            <div className="st-k">Time</div>
            <div className="st-v">{formatTime(record.durationMs)}</div>
          </div>
          <div className="st">
            <div className="st-k">Hints used</div>
            <div className="st-v">{record.hints}</div>
          </div>
        </div>
        <StatsLink onClick={onStats} />
        <div className="spacer" />
        <div className="result-btns">
          <button className="btn press" onClick={onTryAgain}>
            Try again
          </button>
          <button className="btn2 press" onClick={onNewGame}>
            New game
          </button>
          <button className="link-btn" onClick={onHome}>
            Home
          </button>
        </div>
      </div>
    </div>
  );
}

function GaveUpScreen({ record, snapshot, onNewGame, onHome, onStats }: Props & { snapshot: SudokuActive }) {
  const cells: CellView[] = useMemo(
    () =>
      Array.from({ length: 81 }, (_, i) => {
        const given = isGiven(snapshot, i);
        const hinted = isHinted(snapshot, i);
        const mine = valueAt(snapshot, i);
        const right = +record.solution[i];
        let reveal: CellView['reveal'];
        if (!given && !hinted) {
          if (!mine) reveal = 'revealed';
          else if (mine !== right) reveal = 'missed';
        }
        return { value: right, given, hinted, wrong: false, notes: 0, reveal };
      }),
    [record, snapshot],
  );
  const wrongCount = cells.filter((c) => c.reveal === 'missed').length;
  const emptyCount = cells.filter((c) => c.reveal === 'revealed').length;
  return (
    <div className="screen scroll result slide-up">
      <div className="col">
        <h1 className="win-h" style={{ marginTop: 22 }}>
          Solution
        </h1>
        <div className="win-sub">
          {titleOf(record)} · Gave up · {formatTime(record.durationMs)}
        </div>
        <div className="board-box reveal-board">
          <Board cells={cells} selected={null} label="Solution" />
        </div>
        <div className="legend">
          {wrongCount > 0 && (
            <span>
              <i style={{ background: 'var(--clash-bg)' }} />
              Your wrong numbers ({wrongCount}), corrected
            </span>
          )}
          {emptyCount > 0 && (
            <span>
              <i style={{ background: 'var(--text3)' }} />
              Cells you hadn't filled ({emptyCount})
            </span>
          )}
          {wrongCount === 0 && emptyCount === 0 && <span>Everything you entered was right.</span>}
        </div>
        <StatsLink onClick={onStats} />
        <div className="spacer" />
        <div className="result-btns">
          <button className="btn press" onClick={onNewGame}>
            New game
          </button>
          <button className="btn2 press" onClick={onHome}>
            Home
          </button>
        </div>
      </div>
    </div>
  );
}

/** Stars: the solution, with the stars I'd found in ink, the ones I'd missed faded, and my wrong stars as red outlines on a red tint (SPEC §14.11). */
function StarsGaveUpScreen({ record, snapshot, onNewGame, onHome, onStats }: Props & { snapshot: StarsActive }) {
  const puzzle = puzzleOf(snapshot);
  const { look, wrong, found, missed } = useMemo(() => {
    const sol = new Set(solutionCells(record.solution));
    const look: CellLook[] = [];
    const wrong: number[] = [];
    let found = 0,
      missed = 0;
    for (let i = 0; i < snapshot.size * snapshot.size; i++) {
      const star = markAt(snapshot, i) === 2;
      if (sol.has(i)) {
        look.push(star ? 'star' : 'missed');
        if (star) found++;
        else missed++;
      } else if (star) {
        look.push('wrongStar');
        wrong.push(i);
      } else look.push(null);
    }
    return { look, wrong, found, missed };
  }, [record, snapshot]);
  return (
    <div className="screen scroll result slide-up">
      <div className="col">
        <h1 className="win-h" style={{ marginTop: 22 }}>
          Solution
        </h1>
        <div className="win-sub">
          {titleOf(record)} · Gave up · {formatTime(record.durationMs)}
        </div>
        <div className="board-box reveal-board">
          <StarsBoard puzzle={puzzle} tints={record.givens} look={look} redCells={wrong} label="Solution" />
        </div>
        <div className="legend">
          {found > 0 && (
            <span>
              <i className="lg-star" />
              Stars you found ({found})
            </span>
          )}
          {missed > 0 && (
            <span>
              <i className="lg-star missed" />
              Missed ({missed})
            </span>
          )}
          {wrong.length > 0 && (
            <span>
              <i className="lg-star wrong" />
              Wrong stars ({wrong.length})
            </span>
          )}
        </div>
        <StatsLink onClick={onStats} />
        <div className="spacer" />
        <div className="result-btns">
          <button className="btn press" onClick={onNewGame}>
            New game
          </button>
          <button className="btn2 press" onClick={onHome}>
            Home
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Duo: the solution, with my symbols as they were, the cells I hadn't filled faded, and cells I'd got
 * wrong showing the right symbol on a red tint (SPEC §14.12).
 */
function DuoGaveUpScreen({ record, snapshot, onNewGame, onHome, onStats }: Props & { snapshot: DuoActive }) {
  const puzzle = Duo.puzzleOf(snapshot);
  const { values, red, faded, hinted } = useMemo(() => {
    const values = [...record.solution].map(Number);
    const red = new Set<number>();
    const faded = new Set<number>();
    for (let i = 0; i < values.length; i++) {
      if (Duo.isGiven(snapshot, i) || Duo.isHinted(snapshot, i)) continue;
      const mine = Duo.valueAt(snapshot, i);
      if (!mine) faded.add(i);
      else if (mine !== values[i]) red.add(i);
    }
    return { values, red, faded, hinted: new Set(snapshot.hinted) };
  }, [record, snapshot]);
  return (
    <div className="screen scroll result slide-up">
      <div className="col">
        <h1 className="win-h" style={{ marginTop: 22 }}>
          Solution
        </h1>
        <div className="win-sub">
          {titleOf(record)} · Gave up · {formatTime(record.durationMs)}
        </div>
        <div className="board-box reveal-board">
          <DuoBoard puzzle={puzzle} values={values} redCells={red} faded={faded} hinted={hinted} label="Solution" />
        </div>
        <div className="legend">
          {red.size > 0 && (
            <span>
              <i style={{ background: 'var(--lost-bg)' }} />
              Your wrong symbols ({red.size}), corrected
            </span>
          )}
          {faded.size > 0 && (
            <span>
              <span style={{ opacity: 0.3, display: 'inline-flex' }}>
                <DuoSymbol v={1} size={12} />
              </span>
              Cells you hadn't filled ({faded.size})
            </span>
          )}
          <span>
            <i style={{ background: 'var(--given-bg)' }} />
            Printed
          </span>
        </div>
        <StatsLink onClick={onStats} />
        <div className="spacer" />
        <div className="result-btns">
          <button className="btn press" onClick={onNewGame}>
            New game
          </button>
          <button className="btn2 press" onClick={onHome}>
            Home
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Mines, lost or given up (SPEC §14.15): the whole field, with the mine that went off in red, the
 * mines I hadn't found in grey and my wrong flags crossed out; how much I'd cleared. No Try again:
 * once the mines are seen, the same field is no puzzle any more.
 */
function MinesEndScreen({ record, snapshot, onNewGame, onHome, onStats }: Props & { snapshot: MinesActive }) {
  const wide = useWide();
  const { w, h } = sizeOf(snapshot);
  const upright = !wide && w > h;
  const field = fieldOf(snapshot);
  const { found, missed, wrong } = useMemo(() => {
    let found = 0,
      missed = 0,
      wrong = 0;
    for (let i = 0; i < w * h; i++) {
      const ch = snapshot.cells[i];
      if (field.mine[i]) {
        if (ch === '2') found++;
        else if (ch !== '3') missed++;
      } else if (ch === '2') wrong++;
    }
    return { found, missed, wrong };
  }, [snapshot, field, w, h]);
  const lost = record.result === 'lost';
  const width = Math.min(window.innerWidth - 40, upright ? 340 : wide ? (w > h ? 640 : 420) : 360);
  return (
    <div className="screen scroll result slide-up">
      <div className="col">
        {lost && (
          <div className="win-ic lost" style={{ marginTop: 22 }}>
            <Icon name="x" size={30} stroke={2.4} />
          </div>
        )}
        <h1 className="win-h" style={lost ? undefined : { marginTop: 22 }}>
          {lost ? 'Game over' : 'Field'}
        </h1>
        <div className="win-sub">
          {titleOf(record)} · {lost ? formatTime(record.durationMs) : `Gave up · ${formatTime(record.durationMs)}`}
        </div>
        {lost && (
          <p className="lost-msg">
            {record.mode === 'paper' ? 'You opened a mine.' : `${MAX_MISTAKES} mistakes, so this game is lost.`} Cleared {clearedPercent(snapshot)}% of the field.
          </p>
        )}
        {!lost && <div className="prev">Cleared {clearedPercent(snapshot)}% of the field.</div>}
        <div className="mines-end-board">
          <MinesBoard w={w} h={h} cells={snapshot.cells} field={field} hinted={snapshot.hinted} reveal upright={upright} width={width} label="The field" />
        </div>
        <div className="legend">
          {found > 0 && <span>Mines you flagged ({found})</span>}
          {missed > 0 && (
            <span>
              <i style={{ background: 'var(--text2)', borderRadius: 99 }} />
              Mines not found ({missed})
            </span>
          )}
          {wrong > 0 && (
            <span>
              <i style={{ background: 'var(--lost-bg)' }} />
              Wrong flags ({wrong})
            </span>
          )}
        </div>
        <StatsLink onClick={onStats} />
        <div className="spacer" />
        <div className="result-btns">
          <button className="btn press" onClick={onNewGame}>
            New game
          </button>
          <button className="btn2 press" onClick={onHome}>
            Home
          </button>
        </div>
      </div>
    </div>
  );
}
