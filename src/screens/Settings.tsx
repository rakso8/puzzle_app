// Settings: game switches, theme, Backup (SPEC §6, §9; design/stage2-mockups.html).

import { useCallback, useEffect, useState } from 'react';
import { buildBackup, formatBackupDate, saveBackup } from '../data/backup';
import { getLastBackupAt } from '../data/repo';
import type { Settings, ThemePref } from '../game/types';
import { Icon } from '../ui/Icon';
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

export function SettingsScreen({ settings, onChange }: { settings: Settings; onChange: (p: Partial<Settings>) => void }) {
  const [lastBackup, setLastBackup] = useState<string | undefined>();
  const [toast, setToast] = useState<string | null>(null);

  const refreshLast = useCallback(() => void getLastBackupAt().then(setLastBackup), []);
  useEffect(refreshLast, [refreshLast]);

  const onSaved = useCallback(() => {
    refreshLast();
    setToast('Backup saved');
  }, [refreshLast]);
  const exp = useExport(onSaved);
  const hideToast = useCallback(() => setToast(null), []);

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
          <button className="row act" disabled={exp.busy} onClick={() => void exp.run()}>
            <span className="row-t">Export backup</span>
            <Icon name="share" size={20} />
          </button>
          <div className="row">
            <span className="row-t">Last backup</span>
            <span className="row-v">{formatBackupDate(lastBackup)}</span>
          </div>
        </div>
        <div className="sec-f">
          Saves your finished games and settings in one file. On iPhone, choose <b className="ink">Save to Files → iCloud Drive</b>. The
          game you're playing right now isn't included.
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
      </div>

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
