// Statistics: one top-level page for every game (SPEC §6.0, design/stage5-mockups.html).
// A game picker (Overview · Sudoku · Stars · Duo), the Overview comparing the games, and the
// per-game page from Stage 3 (design/stage3-mockups.html). Read-only: it never writes to the database.

import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { listFinishedGames } from '../data/repo';
import { computeStats, filterGames, gamesPerWeek, isPerfect, summarizeGames, type ModeFilter, type Stats } from '../data/stats';
import { GAMES, GAME_IDS, MAX_MISTAKES, MODE_NAMES, type Difficulty, type GameId, type GameRecord, type LastChoice } from '../game/types';
import { Icon } from '../ui/Icon';
import { WeekChart } from '../ui/WeekChart';
import { formatTime, useWide } from '../ui/common';

const SolveChart = lazy(() => import('../ui/SolveChart'));

/** What the picker shows: the Overview or one game. */
export type StatsView = 'overview' | GameId;
const MODES: [ModeFilter, string][] = [
  ['all', 'All modes'],
  ['standard', 'Standard'],
  ['paper', 'Paper'],
];
const RESULT: Record<GameRecord['result'], string> = { won: 'Won', lost: 'Lost', gaveUp: 'Gave up' };
const HISTORY_PAGE = 30;

/**
 * Per game, the filter is kept while the app is open (not stored). After a newly finished game (or a
 * new New-game level) it starts again from the New-game level with "All modes".
 */
const remembered: Partial<Record<GameId, { key: string; difficulty: Difficulty; mode: ModeFilter }>> = {};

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

/** "6 h 12 m", or "42 m" under an hour. */
function TimeSpent({ ms }: { ms: number }) {
  const total = Math.round(ms / 60000);
  const h = Math.floor(total / 60);
  const m = total % 60;
  return h ? (
    <>
      {h}
      <small>h</small>
      {m}
      <small>m</small>
    </>
  ) : (
    <>
      {m}
      <small>m</small>
    </>
  );
}

const timeText = (ms: number) => {
  const total = Math.round(ms / 60000);
  const h = Math.floor(total / 60);
  return h ? `${h} h ${total % 60} m` : `${total} m`;
};

interface Props {
  view: StatsView;
  onView: (v: StatsView) => void;
  /** Each game's last New game choice (the per-game page opens on that level). */
  last: Record<GameId, LastChoice>;
  /** Open a game's Play tab. */
  onPlay: (game: GameId) => void;
}

export function StatsScreen({ view, onView, last, onPlay }: Props) {
  const [games, setGames] = useState<GameRecord[] | null>(null);
  useEffect(() => {
    void listFinishedGames().then(setGames);
  }, []);

  const picker = (
    <div className="seg game-pick" role="radiogroup" aria-label="Game">
      {(['overview', ...GAME_IDS] as StatsView[]).map((v) => {
        const off = v !== 'overview' && !GAMES[v].built;
        return (
          <button
            key={v}
            role="radio"
            aria-checked={v === view}
            disabled={off}
            className={`${v === view ? 'on' : ''} ${off ? 'none' : ''}`}
            onClick={() => onView(v)}
          >
            {v === 'overview' ? 'Overview' : GAMES[v].name}
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="screen scroll tabbed">
      <div className="col stats-col">
        <h1 className="lt">Statistics</h1>
        {picker}
        {games &&
          (view === 'overview' ? (
            <Overview games={games} onPlay={() => onPlay('sudoku')} />
          ) : (
            <GameStats key={view} game={view} games={games} lastDifficulty={last[view].difficulty} onPlay={() => onPlay(view)} />
          ))}
      </div>
    </div>
  );
}

function NoGames({ text, onPlay }: { text: React.ReactNode; onPlay: () => void }) {
  return (
    <>
      <div className="stats-empty" style={{ paddingTop: 56 }}>
        <div className="e-ic">
          <Icon name="chart" size={30} stroke={1.6} />
        </div>
        {text}
      </div>
      <button className="btn press stats-start" onClick={onPlay}>
        Start a game
      </button>
    </>
  );
}

// ------------------------------------------------------------------ Overview (SPEC §6.0)

function Overview({ games, onPlay }: { games: GameRecord[]; onPlay: () => void }) {
  const wide = useWide();
  const rows = useMemo(() => summarizeGames(games), [games]);
  const weeks = useMemo(() => gamesPerWeek(games), [games]);

  if (games.length === 0)
    return (
      <NoGames
        onPlay={onPlay}
        text={
          <>
            <b>No games yet</b>
            When you finish a game, win or lose, your totals, each game's numbers and a chart of what you play show up here.
          </>
        }
      />
    );

  const shown = rows.map((r) => r.game);
  const totalMs = rows.reduce((t, r) => t + r.timeMs, 0);
  return (
    <div className="ov-grid">
      <div className="ov-main">
        <div className="card ov-tot">
          <div>
            <div className="st-k">Games played</div>
            <div className="ov-v">{games.length}</div>
          </div>
          <div>
            <div className="st-k">Time playing</div>
            <div className="ov-v">
              <TimeSpent ms={totalMs} />
            </div>
          </div>
        </div>
        <div className="card ov-rows">
          <table className="gt">
            <thead>
              <tr>
                <th>Game</th>
                <th>Played</th>
                <th>Win rate</th>
                <th>Time</th>
                <th>Best streak</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.game}>
                  <td>
                    <span className="gdot" style={{ background: `var(--game-${r.game})` }} />
                    {GAMES[r.game].name}
                  </td>
                  <td>{r.played}</td>
                  <td>{r.winRate === null ? '–' : `${r.winRate}%`}</td>
                  <td className="tm">{timeText(r.timeMs)}</td>
                  <td>{r.bestStreak}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <div className="card ov-chart">
        <div className="ch-h">
          Games per week
          {shown.length > 1 && (
            <span className="lg">
              {shown.map((g) => (
                <span key={g}>
                  <i className="sq" style={{ background: `var(--game-${g})` }} />
                  {GAMES[g].name}
                </span>
              ))}
            </span>
          )}
        </div>
        <WeekChart data={weeks} games={shown} height={wide ? 260 : 168} />
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ one game (Stage 3 page)

function GameStats({ game, games: allGames, lastDifficulty, onPlay }: { game: GameId; games: GameRecord[]; lastDifficulty: Difficulty; onPlay: () => void }) {
  const wide = useWide();
  const info = GAMES[game];
  const levels = useMemo(() => Array.from({ length: info.levels.length - 1 }, (_, i) => (i + 1) as Difficulty), [info]);
  const games = useMemo(() => allGames.filter((g) => g.game === game), [allGames, game]);
  // Same games and New-game level as last time: keep the filter picked then. (A count and the
  // latest change, not the newest finish time, so a device clock that ran ahead can't fool it.)
  const key = useMemo(() => {
    const latest = games.reduce((m, g) => (g.updatedAt > m ? g.updatedAt : m), '');
    return `${lastDifficulty}|${games.length}|${latest}`;
  }, [games, lastDifficulty]);
  const kept = remembered[game]?.key === key ? remembered[game] : undefined;
  const [difficulty, setDifficulty] = useState<Difficulty>(kept?.difficulty ?? lastDifficulty);
  const [mode, setMode] = useState<ModeFilter>(kept?.mode ?? 'all');
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    remembered[game] = { key, difficulty, mode };
    setShowAll(false);
  }, [game, key, difficulty, mode]);

  const filtered = useMemo(() => filterGames(games, game, difficulty, mode), [games, game, difficulty, mode]);
  const stats = useMemo(() => computeStats(filtered), [filtered]);
  const wins = useMemo(() => filtered.filter((g) => g.result === 'won'), [filtered]);
  const levelsWithGames = useMemo(() => new Set(games.map((g) => g.difficulty)), [games]);

  if (games.length === 0)
    return (
      <NoGames
        onPlay={onPlay}
        text={
          <>
            <b>No {info.name} games yet</b>
            When you finish a game, win or lose, your numbers, a chart of your solve times and your history show up here.
          </>
        }
      />
    );

  const level = info.levels[difficulty];
  const filters = (
    <div className="stats-filters">
      <div className="seg lv" role="radiogroup" aria-label="Level">
        {levels.map((l) => (
          <button
            key={l}
            role="radio"
            aria-checked={l === difficulty}
            className={`${l === difficulty ? 'on' : ''} ${levelsWithGames.has(l) ? '' : 'none'}`}
            onClick={() => setDifficulty(l)}
          >
            {info.levels[l]}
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
            Your solve time shows up here after your first win at this {game === 'mines' ? 'size' : 'level'}{mode === 'all' ? '' : ' and mode'}.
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
    <>
      {filters}
      {body}
    </>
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
                    {GAMES[g.game].levels[g.difficulty]} · {MODE_NAMES[g.mode]}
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
