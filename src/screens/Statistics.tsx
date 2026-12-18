// Statistics tab (SPEC §4, design/stage3-mockups.html). Read-only: it never writes to the database.

import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { listFinishedGames } from '../data/repo';
import { computeStats, filterGames, isPerfect, type ModeFilter, type Stats } from '../data/stats';
import { DIFFICULTY_NAMES, MAX_MISTAKES, MODE_NAMES, type Difficulty, type GameRecord } from '../game/types';
import { Icon } from '../ui/Icon';
import { formatTime, useWide } from '../ui/common';

const SolveChart = lazy(() => import('../ui/SolveChart'));

const LEVELS: Difficulty[] = [1, 2, 3, 4, 5, 6];
const MODES: [ModeFilter, string][] = [
  ['all', 'All modes'],
  ['standard', 'Standard'],
  ['paper', 'Paper'],
];
const RESULT: Record<GameRecord['result'], string> = { won: 'Won', lost: 'Lost', gaveUp: 'Gave up' };
const HISTORY_PAGE = 30;

/**
 * The filter is kept while the app is open (not stored). After a newly finished game (or a new
 * New-game level) it starts again from the New-game level with "All modes".
 */
let remembered: { key: string; difficulty: Difficulty; mode: ModeFilter } | null = null;

function dayLabel(d: Date): string {
  const today = new Date();
  const start = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((start(today) - start(d)) / 86400000);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: d.getFullYear() === today.getFullYear() ? undefined : 'numeric' });
}

function shortDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' });
}

const anA = (word: string) => (/^[AEIOU]/.test(word) ? 'an' : 'a');

interface Props {
  /** The level last chosen on the New game screen. */
  lastDifficulty: Difficulty;
  /** Go to the Play tab. */
  onPlay: () => void;
}

export function StatsScreen({ lastDifficulty, onPlay }: Props) {
  const wide = useWide();
  const [games, setGames] = useState<GameRecord[] | null>(null);
  const [difficulty, setDifficulty] = useState<Difficulty>(lastDifficulty);
  const [mode, setMode] = useState<ModeFilter>('all');
  const [showAll, setShowAll] = useState(false);
  const [key, setKey] = useState<string | null>(null);

  useEffect(() => {
    void listFinishedGames().then((gs) => {
      // Same games and New-game level as last time: keep the filter picked then. (A count and the
      // latest change, not the newest finish time, so a device clock that ran ahead can't fool it.)
      const latest = gs.reduce((m, g) => (g.updatedAt > m ? g.updatedAt : m), '');
      const k = `${lastDifficulty}|${gs.length}|${latest}`;
      if (remembered?.key === k) {
        setDifficulty(remembered.difficulty);
        setMode(remembered.mode);
      }
      setKey(k);
      setGames(gs);
    });
  }, [lastDifficulty]);
  useEffect(() => {
    if (key) remembered = { key, difficulty, mode };
    setShowAll(false);
  }, [key, difficulty, mode]);

  const filtered = useMemo(() => (games ? filterGames(games, difficulty, mode) : []), [games, difficulty, mode]);
  const stats = useMemo(() => computeStats(filtered), [filtered]);
  const wins = useMemo(() => filtered.filter((g) => g.result === 'won'), [filtered]);
  const levelsWithGames = useMemo(() => new Set(games?.map((g) => g.difficulty)), [games]);

  if (!games) return <div className="screen scroll tabbed" />;

  if (games.length === 0) {
    return (
      <div className="screen scroll tabbed">
        <div className="col">
          <h1 className="lt">Statistics</h1>
          <div className="stats-empty" style={{ paddingTop: 70 }}>
            <div className="e-ic">
              <Icon name="chart" size={30} stroke={1.6} />
            </div>
            <b>No games yet</b>
            When you finish a game, win or lose, your numbers, a chart of your solve times and your history show up here.
          </div>
          <button className="btn press stats-start" onClick={onPlay}>
            Start a game
          </button>
        </div>
      </div>
    );
  }

  const level = DIFFICULTY_NAMES[difficulty];
  const filters = (
    <div className="stats-filters">
      <div className="seg lv" role="radiogroup" aria-label="Level">
        {LEVELS.map((l) => (
          <button
            key={l}
            role="radio"
            aria-checked={l === difficulty}
            className={`${l === difficulty ? 'on' : ''} ${levelsWithGames.has(l) ? '' : 'none'}`}
            onClick={() => setDifficulty(l)}
          >
            {DIFFICULTY_NAMES[l]}
          </button>
        ))}
      </div>
      <div className="seg md" role="radiogroup" aria-label="Mode">
        {MODES.map(([m, label]) => (
          <button key={m} role="radio" aria-checked={m === mode} className={m === mode ? 'on' : ''} onClick={() => setMode(m)}>
            {label}
          </button>
        ))}
      </div>
    </div>
  );

  let body: React.ReactNode;
  if (filtered.length === 0) {
    body = (
      <div className="stats-empty">
        <b>No {level} games yet</b>
        Finish {anA(level)} {level} game{mode === 'all' ? '' : ` in ${MODE_NAMES[mode]} mode`} and its numbers, a chart of your times and your history
        show up here.
      </div>
    );
  } else {
    const chart = (
      <div className="card chart">
        <div className="ch-h">
          Solve times
          {wins.length > 0 && (
            <span className="lg">
              {mode === 'all' && (
                <>
                  <span>
                    <i className="f" />
                    Standard
                  </span>
                  <span>
                    <i className="o" />
                    Paper
                  </span>
                </>
              )}
              <span>
                <i className="ln" />
                Average
              </span>
            </span>
          )}
        </div>
        {wins.length === 0 ? (
          <div className="ch-empty">
            <b>No wins yet</b>
            Your solve time shows up here after your first win at this level{mode === 'all' ? '' : ' and mode'}.
          </div>
        ) : (
          <>
            <div className="ch-box">
              <Suspense fallback={<div style={{ height: wide ? 300 : 180 }} />}>
                <SolveChart wins={wins} markModes={mode === 'all'} height={wide ? 300 : 180} />
              </Suspense>
            </div>
            <div className="ch-f">Each dot is a win, oldest on the left. Lower is faster. The line is your average over the last 5 wins.</div>
          </>
        )}
      </div>
    );
    body = (
      <div className="stats-grid">
        <div className="stats-main">
          <Numbers s={stats} />
          {chart}
        </div>
        <div className="stats-side">
          <History games={filtered} showAll={showAll} onShowAll={() => setShowAll(true)} />
        </div>
      </div>
    );
  }

  return (
    <div className="screen scroll tabbed">
      <div className="col stats-col">
        <h1 className="lt">Statistics</h1>
        {filters}
        {body}
      </div>
    </div>
  );
}

function Numbers({ s }: { s: Stats }) {
  const v = (x: React.ReactNode | null, zero = false) => <div className={`st-v ${x === null || zero ? 'z' : ''}`}>{x ?? '–'}</div>;
  return (
    <div className="card nums">
      <div className="st">
        <div className="st-k">Played</div>
        {v(s.played)}
      </div>
      <div className="st">
        <div className="st-k">Wins</div>
        {v(s.wins, s.wins === 0)}
      </div>
      <div className="st">
        <div className="st-k">Win rate</div>
        {v(
          s.winRate === null ? null : (
            <>
              {s.winRate}
              <small>%</small>
            </>
          ),
        )}
      </div>
      <div className="st">
        <div className="st-k">Perfect wins</div>
        {v(s.perfect, s.perfect === 0)}
      </div>
      <div className="st">
        <div className="st-k">Best time</div>
        {v(s.best && formatTime(s.best.durationMs))}
        {s.best && <div className="st-s">{shortDate(s.best.finishedAt)}</div>}
      </div>
      <div className="st">
        <div className="st-k">Average time</div>
        {v(s.averageMs === null ? null : formatTime(s.averageMs))}
        {s.averageMs !== null && (
          <div className="st-s">
            of {s.wins} win{s.wins === 1 ? '' : 's'}
          </div>
        )}
      </div>
      <div className="st">
        <div className="st-k">Current streak</div>
        {v(s.currentStreak, s.currentStreak === 0)}
      </div>
      <div className="st">
        <div className="st-k">Best streak</div>
        {v(s.bestStreak, s.bestStreak === 0)}
      </div>
    </div>
  );
}

function History({ games, showAll, onShowAll }: { games: GameRecord[]; showAll: boolean; onShowAll: () => void }) {
  const newest = [...games].reverse();
  const shown = showAll ? newest : newest.slice(0, HISTORY_PAGE);
  const groups: [string, GameRecord[]][] = [];
  for (const g of shown) {
    const label = dayLabel(new Date(g.finishedAt));
    const last = groups[groups.length - 1];
    if (last && last[0] === label) last[1].push(g);
    else groups.push([label, [g]]);
  }
  return (
    <>
      <h2 className="sec-h hist-h">
        History
        <small>
          {games.length} game{games.length === 1 ? '' : 's'}
        </small>
      </h2>
      {groups.map(([day, rows]) => (
        <div key={day}>
          <div className="day">{day}</div>
          <div className="card">
            {rows.map((g) => (
              <div className="row" key={g.id}>
                <div className="gm">
                  <div className="gm-t">
                    {DIFFICULTY_NAMES[g.difficulty]} · {MODE_NAMES[g.mode]}
                  </div>
                  <div className="gm-s">
                    {new Date(g.finishedAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
                    {' · '}
                    {isPerfect(g) ? (
                      <span className="pf">Perfect</span>
                    ) : (
                      <>
                        {g.hints ? `${g.hints} hint${g.hints > 1 ? 's' : ''}` : 'No hints'}
                        {g.mode === 'standard' && ` · ${g.mistakes ?? 0}/${MAX_MISTAKES} mistakes`}
                      </>
                    )}
                  </div>
                </div>
                <span className="gm-time">{formatTime(g.durationMs)}</span>
                <span className={`res ${g.result}`}>{RESULT[g.result]}</span>
              </div>
            ))}
          </div>
        </div>
      ))}
      {newest.length > shown.length && (
        <div className="hist-more">
          <button className="btn2 press" onClick={onShowAll}>
            Show all {newest.length} games
          </button>
        </div>
      )}
    </>
  );
}
