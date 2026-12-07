import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { createAppData, type DataSource } from './app/createAppData';
import './styles/tokens.css';
import './styles/base.css';
import { applyMode, loadMode } from './theme/useColorMode';
import { applyTheme, loadTheme } from './theme/useTheme';
import { cachedBg, cachedHas } from './app/vipState';
import { applyBg } from './theme/bgThemes';
import './styles/vipThemes.css';
import { startInstallCapture } from './app/install';
import { startSound } from './app/sound';
import { registerServiceWorker } from './app/AppRefresh';

startInstallCapture();
startSound();

// Apply saved theme + light/dark mode before the first render (no flash of the default look).
applyTheme(loadTheme() ?? '', cachedHas('colors'), document.documentElement, cachedHas('themes'));
applyBg(cachedBg(), cachedHas('themes'));
applyMode(loadMode());

createRoot(document.getElementById('root')!).render(
  <StrictMode><App data={createAppData((import.meta.env.VITE_DATA_SOURCE as DataSource | undefined) ?? 'static', import.meta.env)} /></StrictMode>,
);

const CHUNK_RELOAD_KEY = 'aummondex.chunkReload';
const CHUNK_RELOAD_DELAYS = [0, 2_000, 5_000, 10_000];

// Offline support (PWA) + "new version" notice. Production only; the SW caches the app shell, never user input.
if (import.meta.env.PROD) registerServiceWorker();

// During/after a deploy a code chunk can be missing for a moment (old chunks removed, or the new ones not yet
// on every edge; the host then answers with index.html). Reload into the current version, retrying a few times
// with a growing delay so a deploy still rolling out does not leave a blank page.
window.addEventListener('vite:preloadError', (e) => {
  e.preventDefault();
  const n = Number(sessionStorage.getItem(CHUNK_RELOAD_KEY) ?? '0');
  if (n >= CHUNK_RELOAD_DELAYS.length) return;
  sessionStorage.setItem(CHUNK_RELOAD_KEY, String(n + 1));
  setTimeout(() => location.reload(), CHUNK_RELOAD_DELAYS[n]);
});
window.addEventListener('load', () => setTimeout(() => sessionStorage.removeItem(CHUNK_RELOAD_KEY), 30_000));
