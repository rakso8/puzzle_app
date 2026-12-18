// Settings (Stage 1: game toggles + theme), Statistics (Stage 1: finished-games list),
// Learn (placeholder until Stage 4).

import { useEffect, useState } from 'react';
import { listFinishedGames } from '../data/repo';
import { DIFFICULTY_NAMES, MODE_NAMES, type GameRecord, type Settings, type ThemePref } from '../game/types';
import { Segmented, Toggle, formatTime } from '../ui/common';

export function SettingsScreen({ settings, onChange }: { settings: Settings; onChange: (p: Partial<Settings>) => void }) {
  return (
    <div className="screen scroll tabbed">
      <div className="col">
        <h1 className="lt">Settings</h1>
        <h2 className="sec-h">Game</h2>
        <div className="card">
          <Toggle label="Highlight same numbers" on={settings.highlightSameNumbers} onChange={(v) => onChange({ highlightSameNumbers: v })} />
          <Toggle label="Auto-remove notes" on={settings.autoRemoveNotes} onChange={(v) => onChange({ autoRemoveNotes: v })} />
          <Toggle label="Show timer" on={settings.showTimer} onChange={(v) => onChange({ showTimer: v })} />
        </div>
        <div className="sec-f">
          Auto-remove notes: placing a 5 removes the 5-notes from its row, column and box. With the timer hidden, your time is still
          recorded.
        </div>
        <h2 className="sec-h">Appearance</h2>
        <div className="card">
          <div className="row">
            <span className="row-t">Theme</span>
          </div>
          <div style={{ padding: '0 0 14px' }}>
            <Segmented<ThemePref>
              options={[
                { value: 'system', label: 'Follow phone' },
                { value: 'light', label: 'Light' },
                { value: 'dark', label: 'Dark' },
              ]}
              value={settings.theme}
              onChange={(v) => onChange({ theme: v })}
            />
          </div>
        </div>
        <h2 className="sec-h">About</h2>
        <div className="card">
          <div className="row">
            <span className="row-t">Version</span>
            <span className="row-v">{__APP_VERSION__}</span>
          </div>
          <div className="row">
            <span className="row-t">Your data</span>
            <span className="row-v">Stays on this device</span>
          </div>
        </div>
        <div className="sec-f">Backup and restore arrive in a later update.</div>
      </div>
    </div>
  );
}

const LABEL: Record<GameRecord['result'], string> = { won: 'Won', lost: 'Lost', gaveUp: 'Gave up' };

function dayLabel(d: Date): string {
  const today = new Date();
  const start = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((start(today) - start(d)) / 86400000);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: d.getFullYear() === today.getFullYear() ? undefined : 'numeric' });
}

export function StatsScreen() {
  const [games, setGames] = useState<GameRecord[] | null>(null);
  useEffect(() => {
    void listFinishedGames().then(setGames);
  }, []);

  const groups: [string, GameRecord[]][] = [];
  for (const g of games ?? []) {
    const label = dayLabel(new Date(g.finishedAt));
    const last = groups[groups.length - 1];
    if (last && last[0] === label) last[1].push(g);
    else groups.push([label, [g]]);
  }

  return (
    <div className="screen scroll tabbed">
      <div className="col">
        <h1 className="lt">Statistics</h1>
        {games && <div className="sec-f" style={{ paddingTop: 0, marginTop: -6 }}>Finished games · {games.length}</div>}
        {games && games.length === 0 && <div className="empty">No finished games yet. Every game you win, lose or give up shows up here.</div>}
        {groups.map(([day, rows]) => (
          <div key={day}>
            <h2 className="sec-h">{day}</h2>
            <div className="card">
              {rows.map((g) => (
                <div className="row" key={g.id}>
                  <div className="gm">
                    <div className="gm-t">
                      {DIFFICULTY_NAMES[g.difficulty]} · {MODE_NAMES[g.mode]}
                    </div>
                    <div className="gm-s">
                      {new Date(g.finishedAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
                      {g.hints ? ` · ${g.hints} hint${g.hints > 1 ? 's' : ''}` : ''}
                      {g.mistakes ? ` · ${g.mistakes} mistake${g.mistakes > 1 ? 's' : ''}` : ''}
                    </div>
                  </div>
                  <span className="gm-time">{formatTime(g.durationMs)}</span>
                  <span className={`res ${g.result}`}>{LABEL[g.result]}</span>
                </div>
              ))}
            </div>
          </div>
        ))}
        <div className="sec-f" style={{ paddingTop: 24 }}>
          Totals, filters and a chart of your solve times come in a later update.
        </div>
      </div>
    </div>
  );
}

export function LearnScreen() {
  return (
    <div className="screen scroll tabbed">
      <div className="col">
        <h1 className="lt">Learn</h1>
        <div className="card" style={{ padding: '18px 18px 20px' }}>
          <div style={{ fontSize: 17, fontWeight: 600 }}>Coming later</div>
          <div className="gm-s" style={{ fontSize: 15, lineHeight: 1.45, marginTop: 6 }}>
            The rules of Sudoku and every solving technique the app uses, from hidden singles to XY-Chains, each with a step-by-step
            example and two practice positions.
          </div>
        </div>
      </div>
    </div>
  );
}

export function InstallFirst() {
  return (
    <div className="screen scroll inst">
      <div className="col">
        <div className="appicon" aria-hidden="true">
          <div className="ig">
            {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((k) => (
              <i key={k} className={k === 4 ? 'a' : ''} />
            ))}
          </div>
        </div>
        <h1>Install Sudoku</h1>
        <p>Sudoku runs as an app from your Home Screen. Your games are saved there, so add it before you play.</p>
        <div className="card steps" style={{ padding: '4px 16px' }}>
          <InstallStep n={1}>
            Tap <b>Share</b>{' '}
            <span className="share-ic">
              <ShareIcon />
            </span>{' '}
            in Safari. On newer iPhones it's inside the <b>•••</b> menu.
          </InstallStep>
          <InstallStep n={2}>
            Scroll down and tap <b>Add to Home Screen</b>.
          </InstallStep>
          <InstallStep n={3}>
            Keep <b>Open as Web App</b> on, then tap <b>Add</b>.
          </InstallStep>
          <InstallStep n={4}>
            Open <b>Sudoku</b> from your Home Screen.
          </InstallStep>
        </div>
        <div className="why">Games played here in Safari would be saved in a different place, so this page doesn't let you play.</div>
      </div>
    </div>
  );
}

function InstallStep({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <div className="step">
      <span className="num">{n}</span>
      <span>{children}</span>
    </div>
  );
}

function ShareIcon() {
  return (
    <svg className="ic" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" style={{ display: 'inline-block', verticalAlign: -3 }}>
      <path d="M12 3v12" />
      <path d="m8 7 4-4 4 4" />
      <path d="M8 10H6.5A1.5 1.5 0 0 0 5 11.5v8A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5v-8A1.5 1.5 0 0 0 17.5 10H16" />
    </svg>
  );
}
