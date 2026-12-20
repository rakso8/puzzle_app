// Sudoku's Play home (SPEC §8.2): "‹ Puzzles", Continue card + New game (difficulty and mode).

import { useState } from 'react';
import { DIFFICULTY_NAMES, MODE_NAMES, type ActiveGame, type Difficulty, type LastChoice, type Mode } from '../game/types';
import { Icon } from '../ui/Icon';
import { BackBar, LevelDots, Segmented, Sheet, formatTime } from '../ui/common';

interface Props {
  active: ActiveGame | undefined;
  difficulty: Difficulty;
  mode: Mode;
  onChoose: (patch: Partial<LastChoice>) => void;
  onContinue: () => void;
  /** Starts a new game; if one is active it is recorded as Gave up first. */
  onStart: (difficulty: Difficulty, mode: Mode) => void;
  /** Opens Learn at this level's techniques (SPEC §5.4). */
  onLearn: (difficulty: Difficulty) => void;
  /** "‹ Puzzles": back to the Games start screen. */
  onBack: () => void;
}

const MODE_NOTES: Record<Mode, string> = {
  paper: 'Paper: no help, just like on paper. Only clashes with the starting numbers are shown.',
  standard: 'Standard: wrong numbers turn red right away. Three mistakes and the game is lost.',
};

export function PlayHome({ active, difficulty, mode, onChoose, onContinue, onStart, onLearn, onBack }: Props) {
  const [confirm, setConfirm] = useState(false);
  const filled = active ? [...active.values].filter((c) => c !== '0').length : 0;

  const start = () => (active ? setConfirm(true) : onStart(difficulty, mode));

  return (
    <div className="screen scroll tabbed">
      <div className="col">
        <BackBar label="Puzzles" onBack={onBack} />
        <h1 className="lt space-t">Sudoku</h1>
        {active && (
          <button className="cont press" onClick={onContinue}>
            <div className="cont-txt">
              <div className="eyebrow">Continue</div>
              <div className="cont-title">
                {DIFFICULTY_NAMES[active.difficulty]} · {MODE_NAMES[active.mode]}
              </div>
              <div className="cont-sub">
                {formatTime(active.elapsedMs)} · {filled} of 81 cells filled
              </div>
            </div>
            <div className="cont-go">
              <Icon name="play" size={20} />
            </div>
          </button>
        )}
        <h2 className="sec-h">New game</h2>
        <div className="dlist" role="radiogroup" aria-label="Difficulty">
          {([1, 2, 3, 4, 5, 6] as Difficulty[]).map((d) => (
            <button
              key={d}
              className={`row ${d === difficulty ? 'on' : ''}`}
              role="radio"
              aria-checked={d === difficulty}
              onClick={() => onChoose({ difficulty: d })}
            >
              <span className="row-t">{DIFFICULTY_NAMES[d]}</span>
              <LevelDots level={d} />
              <span className="row-chk">{d === difficulty && <Icon name="check" size={19} stroke={2.2} />}</span>
            </button>
          ))}
        </div>
        <button className="need press" onClick={() => onLearn(difficulty)}>
          What you need for <b>{DIFFICULTY_NAMES[difficulty]}</b>
          <Icon name="chevR" size={15} stroke={2.2} />
        </button>
        <div style={{ height: 12 }} />
        <Segmented
          options={[
            { value: 'paper', label: 'Paper' },
            { value: 'standard', label: 'Standard' },
          ]}
          value={mode}
          onChange={(m) => onChoose({ mode: m })}
        />
        <div className="seg-note">{MODE_NOTES[mode]}</div>
        <div className="spacer" style={{ minHeight: 16 }} />
        <button className="btn press" onClick={start}>
          Start {DIFFICULTY_NAMES[difficulty]} game
        </button>
      </div>

      <Sheet open={confirm} onClose={() => setConfirm(false)}>
        {(close) => (
          <>
            <h2>Start a new game?</h2>
            <p>
              Your {active ? `${DIFFICULTY_NAMES[active.difficulty]} · ${MODE_NAMES[active.mode]}` : ''} game in progress will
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
