import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { finishActiveGame, loadActiveGame, loadSettings, saveActiveGame, saveSettings } from './data/repo';
import { createGame, retryGame } from './game/newGame';
import type { ActiveGame, Difficulty, GameRecord, Mode, Settings } from './game/types';
import { Game } from './screens/Game';
import { PlayHome } from './screens/PlayHome';
import { ResultScreen } from './screens/Results';
import { SettingsScreen } from './screens/Settings';
import { StatsScreen } from './screens/Statistics';
import { InstallFirst } from './screens/TabScreens';
import type { LearnRoute } from './learn/route';
import { TabBar, type Tab } from './ui/common';

// The Learn tab's content is loaded only when it is first opened (SPEC §5).
const LearnScreen = lazy(() => import('./screens/Learn'));

type Route = { name: 'tabs' } | { name: 'game' } | { name: 'result'; record: GameRecord; snapshot: ActiveGame };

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

export default function App() {
  const [installFirst] = useState(mustInstallFirst);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [active, setActive] = useState<ActiveGame | undefined>(undefined);
  const [route, setRoute] = useState<Route>({ name: 'tabs' });
  const [tab, setTab] = useState<Tab>('play');
  const [learnRoute, setLearnRoute] = useState<LearnRoute>({ page: 'home' });
  const [busy, setBusy] = useState(false);

  useTheme(settings?.theme);

  useEffect(() => {
    if (installFirst) return;
    void Promise.all([loadSettings(), loadActiveGame()]).then(([s, a]) => {
      setSettings(s);
      setActive(a);
    });
  }, [installFirst]);

  const changeSettings = useCallback(async (patch: Partial<Settings>) => {
    setSettings((s) => (s ? { ...s, ...patch } : s));
    setSettings(await saveSettings(patch));
  }, []);

  const startGame = useCallback(async (g: ActiveGame) => {
    await saveActiveGame(g);
    setActive(g);
    setRoute({ name: 'game' });
  }, []);

  /** New game; an active game is recorded as Gave up first (SPEC §3.5). */
  const startNew = useCallback(
    async (difficulty: Difficulty, mode: Mode) => {
      if (busy) return;
      setBusy(true);
      try {
        const current = await loadActiveGame();
        if (current) await finishActiveGame(current, 'gaveUp');
        void changeSettings({ lastDifficulty: difficulty, lastMode: mode });
        await startGame(await createGame(difficulty, mode));
      } finally {
        setBusy(false);
      }
    },
    [busy, changeSettings, startGame],
  );

  if (installFirst) return <InstallFirst />;
  if (!settings) return null;

  if (route.name === 'game' && active) {
    return (
      <Game
        key={active.gameId}
        initial={active}
        settings={settings}
        onExit={async () => {
          setActive(await loadActiveGame());
          setTab('play');
          setRoute({ name: 'tabs' });
        }}
        onFinished={(record, snapshot) => {
          setActive(undefined);
          setRoute({ name: 'result', record, snapshot });
        }}
      />
    );
  }

  if (route.name === 'result') {
    const { record } = route;
    return (
      <ResultScreen
        record={record}
        snapshot={route.snapshot}
        onNewGame={() => void startNew(record.difficulty, record.mode)}
        onTryAgain={() => void startGame(retryGame(record))}
        onHome={() => {
          setTab('play');
          setRoute({ name: 'tabs' });
        }}
      />
    );
  }

  return (
    <>
      {tab === 'play' && (
        <PlayHome
          active={active}
          difficulty={settings.lastDifficulty}
          mode={settings.lastMode}
          onChoose={(p) => void changeSettings(p)}
          onContinue={() => setRoute({ name: 'game' })}
          onStart={(d, m) => void startNew(d, m)}
          onLearn={(d) => {
            setLearnRoute({ page: 'home', focus: d, nonce: Date.now() });
            setTab('learn');
          }}
        />
      )}
      {tab === 'learn' && (
        <Suspense fallback={<div className="screen" />}>
          <LearnScreen route={learnRoute} onRoute={setLearnRoute} />
        </Suspense>
      )}
      {tab === 'stats' && <StatsScreen lastDifficulty={settings.lastDifficulty} onPlay={() => setTab('play')} />}
      {tab === 'settings' && (
        <SettingsScreen
          settings={settings}
          onChange={(p) => void changeSettings(p)}
          onDataChanged={() =>
            void Promise.all([loadSettings(), loadActiveGame()]).then(([s, a]) => {
              setSettings(s);
              setActive(a);
            })
          }
        />
      )}
      <TabBar
        tab={tab}
        onTab={(t) => {
          // Tapping Learn again while on a lesson goes back to the Learn list (like iOS).
          if (t === 'learn' && tab === 'learn') setLearnRoute({ page: 'home' });
          setTab(t);
        }}
      />
    </>
  );
}
