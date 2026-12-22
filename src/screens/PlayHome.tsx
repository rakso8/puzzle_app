// A game's Play home (SPEC §8.2): "‹ Puzzles", Continue card + New game (level and mode).
// Every game shares it; Stars and Duo show each level's grid size. Mines has sizes instead of levels
// (grid and mines, no dots, no "What you need" link: SPEC §5A.2). The other games have the Learn link.

import { useState } from 'react';
import { GAMES, MODE_NAMES, type ActiveGame, type Difficulty, type GameId, type LastChoice, type Mode } from '../game/types';
import { STARS_SIZE } from '../puzzles/stars/bank';
import { DUO_SIZE } from '../puzzles/duo/bank';
import { MINES_SIZES } from '../mines/field';
import { clearedPercent, started } from '../mines/logic';
import { Icon } from '../ui/Icon';
import { BackBar, LevelDots, Segmented, Sheet, formatTime } from '../ui/common';

interface Props {
  game: GameId;
  active: ActiveGame | undefined;
  difficulty: Difficulty;
  mode: Mode;
  onChoose: (patch: Partial<LastChoice>) => void;
  onContinue: () => void;
  /** Starts a new game; if one is active it is recorded as Gave up first. */
  onStart: (difficulty: Difficulty, mode: Mode) => void;
  /** Opens Learn at this level's techniques (SPEC §7.4, §14.13). */
  onLearn?: (difficulty: Difficulty) => void;
  /** "‹ Puzzles": back to the Games start screen. */
  onBack: () => void;
}

const MODE_NOTES: Record<GameId, Record<Mode, string>> = {
  sudoku: {
    paper: 'Paper: no help, just like on paper. Only clashes with the starting numbers are shown.',
    standard: 'Standard: wrong numbers turn red right away. Three mistakes and the game is lost.',
  },
  stars: {
    paper: 'Paper: no help, just like on paper.',
    standard: 'Standard: a star in a wrong cell turns red right away. Three mistakes and the game is lost.',
  },
  duo: {
    paper: 'Paper: no help, just like on paper. Only rules broken against the printed symbols and clues are shown.',
    standard: 'Standard: a wrong symbol turns red when you move on. Three mistakes and the game is lost.',
  },
  mines: {
    paper: 'Paper: opening a mine ends the game at once, like the classic game. Flags are never checked.',
    standard: 'Standard: opening a mine or a wrong flag counts as a mistake, and you play on. Three mistakes and the game is lost.',
  },
};

/** "34 of 81 cells filled" / "3 of 8 stars placed". */
function progress(a: ActiveGame): string {
  if (a.game === 'stars') return `${[...a.marks].filter((c) => c === '2').length} of ${a.size} stars placed`;
  if (a.game === 'mines') return started(a) ? `${clearedPercent(a)}% cleared` : 'Not started yet';
  if (a.game === 'duo') return `${[...a.values].filter((c) => c !== '0').length} of ${a.size * a.size} cells filled`;
  return `${[...a.values].filter((c) => c !== '0').length} of 81 cells filled`;
}

export function PlayHome({ game, active, difficulty, mode, onChoose, onContinue, onStart, onLearn, onBack }: Props) {
  const [confirm, setConfirm] = useState(false);
  const info = GAMES[game];
  const NAMES = info.levels;
  const levels = Array.from({ length: NAMES.length - 1 }, (_, k) => (k + 1) as Difficulty);

  // A Mines game not started yet (no first tap) has nothing to give up: it just goes.
  const start = () => (active && !(active.game === 'mines' && !started(active)) ? setConfirm(true) : onStart(difficulty, mode));

  return (
    <div className="screen scroll tabbed">
      <div className="col">
        <BackBar label="Puzzles" onBack={onBack} />
        <h1 className="lt space-t">{info.name}</h1>
        {active && (
          <button className="cont press" onClick={onContinue}>
            <div className="cont-txt">
              <div className="eyebrow">Continue</div>
              <div className="cont-title">
                {NAMES[active.difficulty]} · {MODE_NAMES[active.mode]}
              </div>
              <div className="cont-sub">
                {formatTime(active.elapsedMs)} · {progress(active)}
              </div>
            </div>
            <div className="cont-go">
              <Icon name="play" size={20} />
            </div>
          </button>
        )}
        <h2 className="sec-h">New game</h2>
        <div className="dlist" role="radiogroup" aria-label={game === 'mines' ? 'Size' : 'Difficulty'}>
          {levels.map((d) => (
            <button
              key={d}
              className={`row ${d === difficulty ? 'on' : ''}`}
              role="radio"
              aria-checked={d === difficulty}
              onClick={() => onChoose({ difficulty: d })}
            >
              <span className="row-t">{NAMES[d]}</span>
              {game === 'mines' && (
                <span className="row-sz">
                  {MINES_SIZES[d].w}×{MINES_SIZES[d].h} · {MINES_SIZES[d].mines} mines
                </span>
              )}
              {(game === 'stars' || game === 'duo') && (
                <span className="row-sz">
                  {(game === 'stars' ? STARS_SIZE : DUO_SIZE)[d]}×{(game === 'stars' ? STARS_SIZE : DUO_SIZE)[d]}
                </span>
              )}
              {game !== 'mines' && <LevelDots level={d} of={levels.length} />}
              <span className="row-chk">{d === difficulty && <Icon name="check" size={19} stroke={2.2} />}</span>
            </button>
          ))}
        </div>
        {onLearn && game !== 'mines' ? (
          <button className="need press" onClick={() => onLearn(difficulty)}>
            What you need for <b>{NAMES[difficulty]}</b>
            <Icon name="chevR" size={15} stroke={2.2} />
          </button>
        ) : (
          <div style={{ height: 8 }} />
        )}
        <div style={{ height: 12 }} />
        <Segmented
          options={[
            { value: 'paper', label: 'Paper' },
            { value: 'standard', label: 'Standard' },
          ]}
          value={mode}
          onChange={(m) => onChoose({ mode: m })}
        />
        <div className="seg-note">{MODE_NOTES[game][mode]}</div>
        <div className="spacer" style={{ minHeight: 16 }} />
        <button className="btn press" onClick={start}>
          Start {NAMES[difficulty]} game
        </button>
      </div>

      <Sheet open={confirm} onClose={() => setConfirm(false)}>
        {(close) => (
          <>
            <h2>Start a new game?</h2>
            <p>
              Your {active ? `${NAMES[active.difficulty]} · ${MODE_NAMES[active.mode]}` : ''} game in progress will
              count as Gave up.
            </p>
            <div className="result-btns">
              <button className="btn press" onClick={() => close(() => onStart(difficulty, mode))}>
                Start new game
              </button>
              <button className="btn2 press" onClick={() => close()}>
                Cancel
              </button>
            </div>
          </>
        )}
      </Sheet>
    </div>
  );
}
