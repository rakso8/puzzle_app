import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { clearActiveGame, finishActiveGame, loadActiveGame, loadActiveGames, loadSettings, saveActiveGame, saveLastChoice, saveSettings } from './data/repo';
import { createGame, retryGame } from './game/newGame';
import { createStarsGame, retryStarsGame } from './stars/newGame';
import { createDuoGame, retryDuoGame } from './duo/newGame';
import { createMinesGame } from './mines/newGame';
import { started as minesStarted } from './mines/logic';
import { GAMES, type ActiveGame, type Difficulty, type GameId, type GameRecord, type LastChoice, type Mode, type Settings } from './game/types';
import { Game } from './screens/Game';
import { StarsGame } from './screens/StarsGame';
import { DuoGame } from './screens/DuoGame';
import { MinesGame } from './screens/MinesGame';
import { GamesHome } from './screens/GamesHome';
import { PlayHome } from './screens/PlayHome';
import { ResultScreen } from './screens/Results';
import { SettingsScreen } from './screens/Settings';
import { StatsScreen, type StatsView } from './screens/Statistics';
import { InstallFirst } from './screens/TabScreens';
import { lessonRoute, type AnyTech, type LearnRoute } from './learn/route';
import { SPACE_TABS, TOP_TABS, TabBar, type SpaceTab, type TopTab } from './ui/common';

// The Learn tab's content is loaded only when it is first opened.
const LearnScreen = lazy(() => import('./screens/Learn'));
const StarsLearnScreen = lazy(() => import('./screens/StarsLearn'));
const DuoLearnScreen = lazy(() => import('./screens/DuoLearn'));
const MinesLearnScreen = lazy(() => import('./screens/MinesLearn'));

type Route = { name: 'tabs' } | { name: 'game'; game: GameId } | { name: 'result'; record: GameRecord; snapshot: ActiveGame };

/**
 * iPhone/iPad Safari, not opened from the Home Screen: the home-screen app has its own
 * storage, so show install steps instead of the game (SPEC §2). `?install` forces it (for testing).
 */
function mustInstallFirst(): boolean {
  if (new URLSearchParams(location.search).has('install')) return true;
  const ua = navigator.userAgent;
  const iOS = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const standalone = (navigator as Navigator & { standalone?: boolean }).standalone === true || matchMedia('(display-mode: standalone)').matches;
  return iOS && !standalone;
}

const DARK = '#191816';
const LIGHT = '#F6F3EC';

/** Applies the theme (follow phone / light / dark) with an eased change. */
function useTheme(pref: Settings['theme'] | undefined) {
  useEffect(() => {
    const mq = matchMedia('(prefers-color-scheme: dark)');
    let first = true;
    const apply = () => {
      const dark = pref === 'dark' || (pref !== 'light' && mq.matches);
      const html = document.documentElement;
      const next = dark ? 'dark' : 'light';
      if (html.dataset.theme === next) return;
      if (!first && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        html.classList.add('theme-anim');
        window.setTimeout(() => html.classList.remove('theme-anim'), 350);
      }
      html.dataset.theme = next;
      document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', dark ? DARK : LIGHT));
    };
    apply();
    first = false;
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [pref]);
}

/**
 * Two levels (SPEC §8.1): the top level (Games · Statistics · Settings) and, after tapping a game's
 * card, that game's own space (Play · Learn, "‹ Puzzles" back).
 */
export default function App() {
  const [installFirst] = useState(mustInstallFirst);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [actives, setActives] = useState<Partial<Record<GameId, ActiveGame>>>({});
  const [route, setRoute] = useState<Route>({ name: 'tabs' });
  const [top, setTop] = useState<TopTab>('games');
  const [space, setSpace] = useState<GameId | null>(null);
  const [spaceTab, setSpaceTab] = useState<SpaceTab>('play');
  const [statsView, setStatsView] = useState<StatsView>('overview');
  const [learnRoute, setLearnRoute] = useState<LearnRoute>({ page: 'home' });
  const [busy, setBusy] = useState(false);
  /** A lesson opened from a hint: the game to go back to (SPEC §14.14). */
  const [returnTo, setReturnTo] = useState<GameId | null>(null);

  useTheme(settings?.theme);

  const reload = useCallback(
    () =>
      Promise.all([loadSettings(), loadActiveGames()]).then(([s, a]) => {
        setSettings(s);
        setActives(a);
      }),
    [],
  );

  useEffect(() => {
    if (installFirst) return;
    void reload();
  }, [installFirst, reload]);

  const changeSettings = useCallback(async (patch: Partial<Settings>) => {
    setSettings((s) => (s ? { ...s, ...patch } : s));
    setSettings(await saveSettings(patch));
  }, []);

  const chooseLast = useCallback(async (game: GameId, patch: Partial<LastChoice>) => {
    setSettings((s) => (s ? { ...s, last: { ...s.last, [game]: { ...s.last[game], ...patch } } } : s));
    setSettings(await saveLastChoice(game, patch));
  }, []);

  const startGame = useCallback(async (g: ActiveGame) => {
    await saveActiveGame(g);
    setActives((a) => ({ ...a, [g.game]: g }));
    setRoute({ name: 'game', game: g.game });
  }, []);

  /** A new game of one kind; one in progress is recorded as Gave up first (SPEC §3.5). */
  const startNew = useCallback(
    async (game: GameId, difficulty: Difficulty, mode: Mode) => {
      if (busy) return;
      setBusy(true);
      try {
        const current = await loadActiveGame(game);
        // A Mines game before its first tap has no field: nothing to record.
        if (current?.game === 'mines' && !minesStarted(current)) await clearActiveGame('mines');
        else if (current) await finishActiveGame(current, 'gaveUp');
        void chooseLast(game, { difficulty, mode });
        await startGame(
          game === 'stars'
            ? await createStarsGame(difficulty, mode)
            : game === 'duo'
              ? await createDuoGame(difficulty, mode)
              : game === 'mines'
                ? await createMinesGame(difficulty, mode)
                : await createGame(difficulty, mode),
        );
      } finally {
        setBusy(false);
      }
    },
    [busy, chooseLast, startGame],
  );

  /** Open a game's space on its Play tab. */
  const openSpace = useCallback((game: GameId) => {
    setSpace(game);
    setSpaceTab('play');
    setLearnRoute({ page: 'home' });
    setReturnTo(null);
    setRoute({ name: 'tabs' });
  }, []);

  /** "‹ Puzzles": back to the Games start screen. */
  const leaveSpace = useCallback(() => {
    setSpace(null);
    setReturnTo(null);
    setTop('games');
  }, []);

  if (installFirst) return <InstallFirst />;
  if (!settings) return null;

  if (route.name === 'game') {
    const g = actives[route.game];
    const onExit = async () => {
      const a = await loadActiveGame(route.game);
      setActives((x) => ({ ...x, [route.game]: a }));
      setSpaceTab('play');
      setRoute({ name: 'tabs' });
    };
    /** "Learn this technique →": the game (already saved and paused) waits while its lesson opens. */
    const onLearn = async (tech: AnyTech) => {
      const game = route.game;
      const a = await loadActiveGame(game);
      setActives((x) => ({ ...x, [game]: a }));
      setSpace(game);
      setSpaceTab('learn');
      setLearnRoute(lessonRoute(tech));
      setReturnTo(game);
      setRoute({ name: 'tabs' });
    };
    const onFinished = (record: GameRecord, snapshot: ActiveGame) => {
      setActives((x) => ({ ...x, [record.game]: undefined }));
      setRoute({ name: 'result', record, snapshot });
    };
    if (g?.game === 'sudoku') return <Game key={g.gameId} initial={g} settings={settings} onExit={onExit} onFinished={onFinished} onLearn={onLearn} />;
    if (g?.game === 'stars') return <StarsGame key={g.gameId} initial={g} settings={settings} onExit={onExit} onFinished={onFinished} onLearn={onLearn} />;
    if (g?.game === 'duo') return <DuoGame key={g.gameId} initial={g} settings={settings} onExit={onExit} onFinished={onFinished} onLearn={onLearn} />;
    if (g?.game === 'mines') return <MinesGame key={g.gameId} initial={g} settings={settings} onExit={onExit} onFinished={onFinished} />;
  }

  if (route.name === 'result') {
    const { record } = route;
    return (
      <ResultScreen
        record={record}
        snapshot={route.snapshot}
        onNewGame={() => void startNew(record.game, record.difficulty, record.mode)}
        // Mines has no Try again (SPEC §14.15): its result screens don't offer it.
        onTryAgain={() =>
          record.game !== 'mines' && void startGame(record.game === 'stars' ? retryStarsGame(record) : record.game === 'duo' ? retryDuoGame(record) : retryGame(record))
        }
        onHome={() => openSpace(record.game)}
        onStats={() => {
          setSpace(null);
          setTop('stats');
          setStatsView(record.game);
          setRoute({ name: 'tabs' });
        }}
      />
    );
  }

  if (space) {
    const game = space;
    const last = settings.last[game];
    const waiting = returnTo === game ? actives[game] : undefined;
    const backToGame = () => {
      setReturnTo(null);
      setRoute({ name: 'game', game });
    };
    const fromGame = waiting ? { level: GAMES[game].levels[waiting.difficulty], onBack: backToGame } : undefined;
    return (
      <>
        {spaceTab === 'play' && (
          <PlayHome
            game={game}
            active={actives[game]}
            difficulty={last.difficulty}
            mode={last.mode}
            onChoose={(p) => void chooseLast(game, p)}
            onContinue={() => setRoute({ name: 'game', game })}
            onStart={(d, m) => void startNew(game, d, m)}
            onLearn={(d) => {
              setLearnRoute({ page: 'home', focus: d, nonce: Date.now() });
              setSpaceTab('learn');
            }}
            onBack={leaveSpace}
          />
        )}
        {spaceTab === 'learn' && (
          <Suspense fallback={<div className="screen" />}>
            {game === 'sudoku' ? (
              <LearnScreen route={learnRoute} onRoute={setLearnRoute} onExit={leaveSpace} fromGame={fromGame} />
            ) : game === 'stars' ? (
              <StarsLearnScreen route={learnRoute} onRoute={setLearnRoute} onExit={leaveSpace} fromGame={fromGame} />
            ) : game === 'mines' ? (
              <MinesLearnScreen route={learnRoute} onRoute={setLearnRoute} onExit={leaveSpace} />
            ) : (
              <DuoLearnScreen route={learnRoute} onRoute={setLearnRoute} onExit={leaveSpace} fromGame={fromGame} />
            )}
          </Suspense>
        )}
        <TabBar
          tabs={SPACE_TABS}
          tab={spaceTab}
          onTab={(t) => {
            // Tapping Learn again while on a lesson goes back to the Learn list (like iOS).
            if (t === 'learn' && spaceTab === 'learn') setLearnRoute({ page: 'home' });
            // From a lesson opened by a hint, Play goes straight back to the waiting game.
            if (t === 'play' && waiting) return backToGame();
            setSpaceTab(t);
          }}
        />
      </>
    );
  }

  return (
    <>
      {top === 'games' && <GamesHome active={actives} onOpen={openSpace} />}
      {top === 'stats' && <StatsScreen view={statsView} onView={setStatsView} last={settings.last} onPlay={openSpace} />}
      {top === 'settings' && <SettingsScreen settings={settings} onChange={(p) => void changeSettings(p)} onDataChanged={() => void reload()} />}
      <TabBar
        tabs={TOP_TABS}
        tab={top}
        onTab={(t) => {
          // Statistics opens on Overview (SPEC §6.0).
          if (t === 'stats' && top !== 'stats') setStatsView('overview');
          setTop(t);
        }}
      />
    </>
  );
}
