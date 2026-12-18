// Learn (placeholder until Stage 4), Install first.
// Settings lives in Settings.tsx, Statistics in Statistics.tsx.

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
