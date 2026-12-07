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

// Offline support (PWA) + "new version" notice. Production only; the SW caches the app shell, never user input.
if (import.meta.env.PROD) registerServiceWorker();

// A new deploy removed this page's old code chunks (lazy page failed to load → blank screen): reload once into the new version.
window.addEventListener('vite:preloadError', (e) => {
  const KEY = 'aummondex.chunkReload';
  if (sessionStorage.getItem(KEY)) return;
  sessionStorage.setItem(KEY, '1');
  e.preventDefault();
  location.reload();
});
window.addEventListener('load', () => setTimeout(() => sessionStorage.removeItem('aummondex.chunkReload'), 10_000));
