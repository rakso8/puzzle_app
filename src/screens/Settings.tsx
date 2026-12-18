// Settings: game switches, theme, Backup (export/import), Reset (SPEC §6, §9; design/stage2-mockups.html).

import { useCallback, useEffect, useRef, useState } from 'react';
import { buildBackup, formatBackupDate, saveBackup } from '../data/backup';
import { mergeIsEmpty, parseBackup, visibleCount, type BackupFile, type MergePlan } from '../data/backupFormat';
import {
  countFinishedGames,
  deleteAllGames,
  getLastBackupAt,
  loadActiveGame,
  mergeBackup,
  previewMerge,
  replaceAllFromBackup,
} from '../data/repo';
import type { Settings, ThemePref } from '../game/types';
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
  const [counts, setCounts] = useState({ games: 0, active: false });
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

  /** Opens a confirmation sheet with fresh counts. */
  const openConfirm = async (kind: 'replace' | 'delete') => {
    const [games, active] = await Promise.all([countFinishedGames(), loadActiveGame()]);
    setCounts({ games, active: !!active });
    setSavedInSheet(false);
    setSheet(kind);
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

        <h2 className="sec-h">Backup</h2>
        <div className="card">
          <ActionRow icon="share" label="Export backup" disabled={exp.busy} onClick={() => void exp.run()} />
          <ActionRow icon="importIc" label="Import backup" onClick={() => fileInput.current?.click()} />
          <div className="row">
            <span className="row-t">Last backup</span>
            <span className="row-v">{formatBackupDate(lastBackup)}</span>
          </div>
        </div>
        <div className="sec-f">
          Saves your finished games and settings in one file. On iPhone, choose <b className="ink">Save to Files → iCloud Drive</b>. The
          game you're playing right now isn't included.
        </div>
        <input ref={fileInput} type="file" accept="application/json,.json" hidden onChange={(e) => void onFilePicked(e)} />

        <h2 className="sec-h">Reset</h2>
        <div className="card">
          <ActionRow icon="trash" label="Delete all games" red onClick={() => void openConfirm('delete')} />
        </div>
        <div className="sec-f">Removes every finished game and the game in progress from this device. Settings are kept.</div>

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
              <button className="opt press" onClick={() => close(() => void openConfirm('replace'))}>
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
                Your <b>{plural(counts.games, 'finished game')}</b> and your settings will be replaced by the{' '}
                <b>{plural(visibleCount(picked.backup.games), 'game')}</b> and settings in the file. Statistics will match the file.
              </p>
              <p>The game you're playing right now stays.</p>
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

      {/* Delete all games: confirmation */}
      <Sheet open={sheet === 'delete'} onClose={() => setSheet(null)}>
        {(close) => (
          <>
            <div className="s-ic red">
              <Icon name="trash" size={26} />
            </div>
            <h2>Delete all games?</h2>
            <p>
              {counts.games === 0 && !counts.active ? (
                <>There are no games on this device right now.</>
              ) : (
                <>
                  {counts.games > 0 && (
                    <>
                      All <b>{plural(counts.games, 'finished game')}</b>
                      {counts.active ? ' and the game in progress' : ''}
                    </>
                  )}
                  {counts.games === 0 && counts.active && <>The game in progress</>} will be deleted from this device. Statistics start
                  from zero. Settings are kept.
                </>
              )}
            </p>
            <p>
              Only a backup can bring them back. Last backup: <b>{formatBackupDate(lastBackup)}</b>.
            </p>
            <div className="result-btns">
              <ExportFirst saved={savedInSheet} busy={exp.busy} onExport={() => void exp.run()} />
              <button
                className="btn danger press"
                disabled={working}
                onClick={async () => {
                  setWorking(true);
                  try {
                    await deleteAllGames();
                    setToast('All games deleted');
                    onDataChanged();
                    close();
                  } finally {
                    setWorking(false);
                  }
                }}
              >
                Delete all games
              </button>
              <button className="link-btn" onClick={() => close()}>
                Cancel
              </button>
            </div>
          </>
        )}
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
              It isn't a Sudoku backup, or the file is damaged. Pick a file whose name ends in <b>.backup.json</b>.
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
            <p>It was made by a newer version of Sudoku than the one on this device.</p>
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
