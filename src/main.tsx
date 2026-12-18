import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App';
import { requestPersistentStorage } from './data/repo';
import './styles.css';

// Offline support: the service worker caches the whole app (including the puzzle bank)
// and quietly updates itself when a new version is deployed.
registerSW({ immediate: true });
void requestPersistentStorage();

// iOS: stop pinch/double-tap zoom gestures from moving the board around.
document.addEventListener('gesturestart', (e) => e.preventDefault());

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
