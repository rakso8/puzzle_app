// Games: the start screen (SPEC §8.1, §14.10 direction C). One card per game with a small picture
// of its board, the name, and "Continue · Level · time" when that game has a game in progress.
// Games not built yet say "Coming soon" and can't be opened.

import { GAMES, GAME_IDS, type ActiveGame, type GameId } from '../game/types';
import { GameArt } from '../ui/GameArt';
import { formatTime } from '../ui/common';

interface Props {
  active: Partial<Record<GameId, ActiveGame>>;
  onOpen: (game: GameId) => void;
}

export function GamesHome({ active, onOpen }: Props) {
  return (
    <div className="screen scroll tabbed">
      <div className="col games-col">
        <h1 className="lt">Puzzles</h1>
        <div className="gcards">
          {GAME_IDS.map((id) => {
            const info = GAMES[id];
            const a = active[id];
            const inner = (
              <>
                <GameArt game={id} />
                <div className="gc-t">
                  <div className="gc-n">{info.name}</div>
                  {!info.built ? (
                    <div className="gc-s">
                      <span className="soon-badge">Coming soon</span>
                    </div>
                  ) : (
                    a && (
                      <div className="gc-s">
                        <b>Continue</b> · {info.levels[a.difficulty]} · {formatTime(a.elapsedMs)}
                      </div>
                    )
                  )}
                </div>
              </>
            );
            return info.built ? (
              <button key={id} className="gcard press" onClick={() => onOpen(id)}>
                {inner}
              </button>
            ) : (
              <div key={id} className="gcard soon" aria-disabled="true">
                {inner}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
