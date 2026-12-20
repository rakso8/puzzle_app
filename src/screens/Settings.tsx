// Settings, shared by every game (SPEC §8.3, §11; design/stage2-mockups.html, design/stage5-mockups.html):
// General, one group per game, Backup (export/import, one file for all games), Reset (Delete games…), About.

import { useCallback, useEffect, useRef, useState } from 'react';
import { buildBackup, formatBackupDate, saveBackup } from '../data/backup';
import { mergeIsEmpty, parseBackup, visibleCount, type BackupFile, type MergePlan } from '../data/backupFormat';
import {
  countFinishedGames,
  countGames,
  deleteGames,
  getLastBackupAt,
  mergeBackup,
  previewMerge,
  replaceAllFromBackup,
  type GameCounts,
} from '../data/repo';
import { GAMES, GAME_IDS, type GameId, type Settings, type ThemePref } from '../game/types';
import { Icon, type IconName } from '../ui/Icon';
import { Segmented, Sheet, Toast, Toggle } from '../ui/common';

/**
 * Export: build the file, hand it to the share sheet (phone) or download it (PC).
 * If the phone wants a fresh tap first, `readyFile` is set and a "Save backup" sheet asks for it.
 */
function useExport(onSaved: () => void) {
  const [busy, setBusy] = useState(false);
  const [readyFile, setReadyFile] = useState<File | null>(null);

  const run = useCallback(
    async (prebuilt?: File) => {
      setBusy(true);
      try {
        const file = prebuilt ?? (await buildBackup());
        const outcome = await saveBackup(file);
        setReadyFile(outcome === 'needsTap' ? file : null);
        if (outcome === 'saved') onSaved();
      } finally {
        setBusy(false);
      }
    },
    [onSaved],
  );
  return { busy, readyFile, clearReady: () => setReadyFile(null), run };
}

type SheetKind = null | 'choice' | 'replace' | 'delete' | 'unreadable' | 'tooNew';

interface Picked {
  name: string;
  backup: BackupFile;
}

function plural(n: number, word: string) {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

export function SettingsScreen({
  settings,
  onChange,
  onDataChanged,
}: {
  settings: Settings;
  onChange: (p: Partial<Settings>) => void;
  /** Games, settings or the active game were changed by an import or Delete all. */
  onDataChanged: () => void;
}) {
  const [lastBackup, setLastBackup] = useState<string | undefined>();
  const [toast, setToast] = useState<string | null>(null);
  const [sheet, setSheet] = useState<SheetKind>(null);
  const [picked, setPicked] = useState<Picked | null>(null);
  const [preview, setPreview] = useState<MergePlan | null>(null);
  const [counts, setCounts] = useState(0);
  const [perGame, setPerGame] = useState<Record<GameId, GameCounts> | null>(null);
  const [delWhich, setDelWhich] = useState<GameId | 'all'>('all');
  const [savedInSheet, setSavedInSheet] = useState(false);
  const [working, setWorking] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const refreshLast = useCallback(() => void getLastBackupAt().then(setLastBackup), []);
  useEffect(refreshLast, [refreshLast]);

  const onSaved = useCallback(() => {
    refreshLast();
    setSavedInSheet(true);
    setToast('Backup saved');
  }, [refreshLast]);
  const exp = useExport(onSaved);
  const hideToast = useCallback(() => setToast(null), []);

  /** Opens Replace all's confirmation with a fresh count. */
  const openReplace = async () => {
    setCounts(await countFinishedGames());
    setSavedInSheet(false);
    setSheet('replace');
  };

  /** Opens "Delete games" with fresh counts; the first game with something to delete is chosen. */
  const openDelete = async () => {
    const c = await countGames();
    setPerGame(c);
    setDelWhich(GAME_IDS.find((id) => c[id].finished > 0 || c[id].active) ?? 'all');
    setSavedInSheet(false);
    setSheet('delete');
  };

  const onFilePicked = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // so picking the same file again still fires
    if (!file) return;
    let text = '';
    try {
      text = await file.text();
    } catch {
      setSheet('unreadable');
      return;
    }
    const r = parseBackup(text);
    if (!r.ok) {
      setSheet(r.reason);
      return;
    }
    setPicked({ name: file.name, backup: r.backup });
    setSheet('choice');
  };

  const doMerge = async () => {
    if (!picked || working) return;
    setWorking(true);
    try {
      const plan = await mergeBackup(picked.backup);
      const parts = [plan.added && `${plan.added} new`, plan.updated && `${plan.updated} updated`, plan.removed && `${plan.removed} removed`].filter(Boolean);
      setToast(parts.length ? `Merged · ${parts.join(', ')}` : 'Settings updated');
      setPreview(null);
      setPicked(null);
      onDataChanged();
    } finally {
      setWorking(false);
    }
  };

  if (preview && picked) {
    return (
      <>
        <MergePreview picked={picked} plan={preview} working={working} onMerge={() => void doMerge()} onCancel={() => setPreview(null)} />
        <Toast text={toast} onDone={hideToast} />
      </>
    );
  }

  return (
    <div className="screen scroll tabbed">
      <div className="col">
        <h1 className="lt">Settings</h1>
        <h2 className="sec-h set-h">General</h2>
        <div className="card">
          <div className="row theme-row">
            <span className="row-t">Theme</span>
            <Segmented<ThemePref>
              options={[
                { value: 'system', label: 'Phone' },
                { value: 'light', label: 'Light' },
                { value: 'dark', label: 'Dark' },
              ]}
              value={settings.theme}
              onChange={(v) => onChange({ theme: v })}
            />
          </div>
          <Toggle label="Show timer" on={settings.showTimer} onChange={(v) => onChange({ showTimer: v })} />
        </div>

        <h2 className="sec-h set-h">Sudoku</h2>
        <div className="card">
          <Toggle label="Highlight same numbers" on={settings.highlightSameNumbers} onChange={(v) => onChange({ highlightSameNumbers: v })} />
          <Toggle label="Auto-remove notes" on={settings.autoRemoveNotes} onChange={(v) => onChange({ autoRemoveNotes: v })} />
        </div>

        <h2 className="sec-h set-h">Stars</h2>
        <div className="card">
          <Toggle label="Auto-✕" on={settings.autoX} onChange={(v) => onChange({ autoX: v })} />
        </div>
        <div className="sec-f">Placing a star puts ✕ on every cell that can no longer hold a star. Removing the star takes those ✕ away again.</div>

        <h2 className="sec-h set-h">Backup</h2>
        <div className="card">
          <ActionRow icon="share" label="Export backup" disabled={exp.busy} onClick={() => void exp.run()} />
          <ActionRow icon="importIc" label="Import backup" onClick={() => fileInput.current?.click()} />
          <div className="row">
            <span className="row-t">Last backup</span>
            <span className="row-v">{formatBackupDate(lastBackup)}</span>
          </div>
        </div>
        <input ref={fileInput} type="file" accept="application/json,.json" hidden onChange={(e) => void onFilePicked(e)} />

        <h2 className="sec-h set-h">Reset</h2>
        <div className="card">
          <ActionRow icon="trash" label="Delete games…" red onClick={() => void openDelete()} />
        </div>
        <div className="sec-f" style={{ paddingTop: 14 }}>
          One backup file holds every game and your settings. On iPhone, choose <b className="ink">Save to Files → iCloud Drive</b>.
          Games in progress aren't included.
        </div>

        <h2 className="sec-h set-h">About</h2>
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
      </div>

      {/* Import: Merge or Replace all */}
      <Sheet open={sheet === 'choice'} onClose={() => setSheet(null)}>
        {(close) =>
          picked && (
            <>
              <h2>Import backup</h2>
              <FileChip picked={picked} />
              <button
                className="opt press"
                onClick={() =>
                  close(() => {
                    void previewMerge(picked.backup).then(setPreview);
                  })
                }
              >
                <span className="opt-t">
                  Merge <span className="tag">RECOMMENDED</span>
                  <Icon name="chevR" size={18} stroke={2} />
                </span>
                <span className="opt-d">
                  Adds the file's games to yours. If a game is in both, the newer version wins. You see what will change before anything
                  happens.
                </span>
              </button>
              <button className="opt press" onClick={() => close(() => void openReplace())}>
                <span className="opt-t">
                  Replace all
                  <Icon name="chevR" size={18} stroke={2} />
                </span>
                <span className="opt-d">Your games and settings become exactly the ones in the file. Asks again first.</span>
              </button>
              <div className="result-btns" style={{ paddingTop: 12 }}>
                <button className="link-btn" onClick={() => close()}>
                  Cancel
                </button>
              </div>
            </>
          )
        }
      </Sheet>

      {/* Replace all: confirmation */}
      <Sheet open={sheet === 'replace'} onClose={() => setSheet(null)}>
        {(close) =>
          picked && (
            <>
              <div className="s-ic red">
                <Icon name="swap" size={26} />
              </div>
              <h2>Replace all games?</h2>
              <p>
                Your <b>{plural(counts, 'finished game')}</b> and your settings will be replaced by the{' '}
                <b>{plural(visibleCount(picked.backup.games), 'game')}</b> and settings in the file. Statistics will match the file.
              </p>
              <p>Your games in progress stay.</p>
              <div className="result-btns">
                <ExportFirst saved={savedInSheet} busy={exp.busy} onExport={() => void exp.run()} />
                <button
                  className="btn danger press"
                  disabled={working}
                  onClick={async () => {
                    setWorking(true);
                    try {
                      await replaceAllFromBackup(picked.backup);
                      setToast(`Replaced · ${plural(visibleCount(picked.backup.games), 'game')}`);
                      setPicked(null);
                      onDataChanged();
                      close();
                    } finally {
                      setWorking(false);
                    }
                  }}
                >
                  Replace all
                </button>
                <button className="link-btn" onClick={() => close()}>
                  Cancel
                </button>
              </div>
            </>
          )
        }
      </Sheet>

      {/* Delete games: which game? (SPEC §11, §14.10) */}
      <Sheet open={sheet === 'delete'} onClose={() => setSheet(null)}>
        {(close) =>
          perGame && (
            <DeleteGamesSheet
              counts={perGame}
              which={delWhich}
              onWhich={setDelWhich}
              working={working}
              exportFirst={<ExportFirst saved={savedInSheet} busy={exp.busy} onExport={() => void exp.run()} />}
              onCancel={() => close()}
              onDelete={async () => {
                setWorking(true);
                try {
                  const n = await deleteGames(delWhich);
                  setToast(delWhich === 'all' ? 'All games deleted' : n ? `${plural(n, `${GAMES[delWhich].name} game`)} deleted` : `${GAMES[delWhich].name} game deleted`);
                  onDataChanged();
                  close();
                } finally {
                  setWorking(false);
                }
              }}
            />
          )
        }
      </Sheet>

      {/* Errors */}
      <Sheet open={sheet === 'unreadable'} onClose={() => setSheet(null)}>
        {(close) => (
          <>
            <div className="s-ic">
              <Icon name="doc" size={26} />
            </div>
            <h2>Can't read this file</h2>
            <p>
              It isn't a Puzzles backup, or the file is damaged. Backups from the old Sudoku app can't be read. Pick a file whose name ends in <b>.backup.json</b>.
            </p>
            <p>Nothing was changed.</p>
            <div className="result-btns">
              <button className="btn press" onClick={() => close()}>
                OK
              </button>
            </div>
          </>
        )}
      </Sheet>
      <Sheet open={sheet === 'tooNew'} onClose={() => setSheet(null)}>
        {(close) => (
          <>
            <div className="s-ic">
              <Icon name="up" size={26} />
            </div>
            <h2>This backup is too new</h2>
            <p>It was made by a newer version of Puzzles than the one on this device.</p>
            <p>
              Update the app here first: open it while online, close it completely and open it again. Then import the file again. Nothing
              was changed.
            </p>
            <div className="result-btns">
              <button className="btn press" onClick={() => close()}>
                OK
              </button>
            </div>
          </>
        )}
      </Sheet>

      {/* The phone wanted a fresh tap before opening the share sheet */}
      <Sheet open={!!exp.readyFile} onClose={exp.clearReady}>
        {(close) => (
          <>
            <h2>Your backup is ready</h2>
            <p>Tap Save backup, then choose Save to Files → iCloud Drive.</p>
            <div className="result-btns">
              <button
                className="btn press"
                onClick={() => {
                  const f = exp.readyFile;
                  // Open the share sheet straight from this tap, then let the sheet slide away.
                  if (f) void exp.run(f);
                  close();
                }}
              >
                Save backup
              </button>
              <button className="link-btn" onClick={() => close()}>
                Cancel
              </button>
            </div>
          </>
        )}
      </Sheet>
      <Toast text={toast} onDone={hideToast} />
    </div>
  );
}

function ActionRow({ icon, label, onClick, disabled, red }: { icon: IconName; label: string; onClick: () => void; disabled?: boolean; red?: boolean }) {
  return (
    <button className={`row act ${red ? 'red' : ''}`} disabled={disabled} onClick={onClick}>
      <span className="row-t">{label}</span>
      <Icon name={icon} size={20} />
    </button>
  );
}

function ExportFirst({ saved, busy, onExport }: { saved: boolean; busy: boolean; onExport: () => void }) {
  if (saved)
    return (
      <button className="btn2 done" disabled>
        <Icon name="check" size={18} stroke={2.4} />
        Backup saved
      </button>
    );
  return (
    <button className="btn2 press" disabled={busy} onClick={onExport}>
      Export a backup first
    </button>
  );
}

function FileChip({ picked }: { picked: Picked }) {
  const d = new Date(picked.backup.exportedAt);
  const when = d.toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  return (
    <div className="file">
      <span className="file-doc">
        <Icon name="doc" size={20} />
      </span>
      <div>
        <div className="file-n">{picked.name}</div>
        <div className="file-s">
          Exported {when} · {plural(visibleCount(picked.backup.games), 'game')}
        </div>
      </div>
    </div>
  );
}

function MergePreview({
  picked,
  plan,
  working,
  onMerge,
  onCancel,
}: {
  picked: Picked;
  plan: MergePlan;
  working: boolean;
  onMerge: () => void;
  onCancel: () => void;
}) {
  const empty = mergeIsEmpty(plan);
  const rows: [string, string, number][] = [
    ['New', 'In the file, not on this device', plan.added],
    ['Updated', "The file's version is newer", plan.updated],
    ['Removed', 'Deleted on the other device', plan.removed],
    ['Unchanged', 'Same, or yours is newer', plan.unchanged],
  ];
  return (
    <div className="screen scroll over-tabs fade-in">
      <div className="col">
        <div className="topbar">
          <button className="tb-back" onClick={onCancel}>
            <Icon name="chev" size={24} stroke={2.2} />
            <span>Settings</span>
          </button>
        </div>
        <h1 className="lt" style={{ paddingTop: 6 }}>
          Merge preview
        </h1>
        <FileChip picked={picked} />
        <h2 className="sec-h">Games</h2>
        <div className="card">
          {rows.map(([t, s, n]) => (
            <div className="row" key={t}>
              <div className="row-t mp-row">
                <div>{t}</div>
                <div className="row-s">{s}</div>
              </div>
              <span className={`mp-count ${n === 0 ? 'z' : ''}`}>{n}</span>
            </div>
          ))}
        </div>
        <h2 className="sec-h">Settings</h2>
        <div className="card">
          <div className="row">
            <span className="row-t">{plan.settingsFromFile ? "The file's are used" : 'Yours are kept'}</span>
            <span className="row-v">{plan.settingsFromFile ? 'newer than yours' : 'same or newer'}</span>
          </div>
        </div>
        <div className="sec-f">
          {empty
            ? 'Nothing to merge: this device already has everything in the file.'
            : "The game you're playing right now isn't touched. Nothing changes until you tap Merge."}
        </div>
        <div className="result-btns" style={{ paddingBottom: 24 }}>
          {empty ? (
            <button className="btn press" onClick={onCancel}>
              Done
            </button>
          ) : (
            <>
              <button className="btn press" disabled={working} onClick={onMerge}>
                Merge
              </button>
              <button className="btn2 press" onClick={onCancel}>
                Cancel
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function DeleteGamesSheet({
  counts,
  which,
  onWhich,
  working,
  exportFirst,
  onCancel,
  onDelete,
}: {
  counts: Record<GameId, GameCounts>;
  which: GameId | 'all';
  onWhich: (w: GameId | 'all') => void;
  working: boolean;
  exportFirst: React.ReactNode;
  onCancel: () => void;
  onDelete: () => void;
}) {
  const total = GAME_IDS.reduce((n, id) => n + counts[id].finished, 0);
  const anyActive = GAME_IDS.some((id) => counts[id].active);
  const has = (w: GameId | 'all') => (w === 'all' ? total > 0 || anyActive : counts[w].finished > 0 || counts[w].active);
  const countText = (w: GameId | 'all') => {
    const n = w === 'all' ? total : counts[w].finished;
    const active = w === 'all' ? anyActive : counts[w].active;
    if (n) return plural(n, 'game');
    return active ? 'Game in progress' : 'No games';
  };
  let action: string;
  if (which === 'all') action = total ? `Delete all ${plural(total, 'game')}` : 'Delete games in progress';
  else {
    const n = counts[which].finished;
    const name = GAMES[which].name;
    action = n ? `Delete ${n} ${name} game${n === 1 ? '' : 's'}` : `Delete the ${name} game in progress`;
  }
  const rows: [GameId | 'all', string][] = [...GAME_IDS.map((id) => [id, GAMES[id].name] as [GameId, string]), ['all', 'All games']];
  const nothing = !has('all');
  return (
    <>
      <div className="s-ic red">
        <Icon name="trash" size={26} />
      </div>
      <h2>Delete games</h2>
      <p>
        {nothing
          ? 'There are no games on this device right now.'
          : 'Which games should go? They disappear from Statistics on this device. Settings and the other games stay.'}
      </p>
      <div className="card pick" role="radiogroup" aria-label="Which games">
        {rows.map(([w, label]) => {
          const ok = has(w);
          const on = ok && w === which;
          return (
            <button key={w} className={`row ${on ? 'on' : ''} ${ok ? '' : 'na'}`} role="radio" aria-checked={on} disabled={!ok} onClick={() => onWhich(w)}>
              <span className="row-t">{label}</span>
              <span className="pk-c">{countText(w)}</span>
              <span className="pk-chk">{on && <Icon name="check" size={18} stroke={2.4} />}</span>
            </button>
          );
        })}
      </div>
      <div className="result-btns" style={{ paddingTop: 16 }}>
        {exportFirst}
        <button className="btn danger press" disabled={working || nothing || !has(which)} onClick={onDelete}>
          {nothing ? 'Delete games' : action}
        </button>
        <button className="link-btn" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </>
  );
}
