import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { createAppData, type DataSource } from './app/createAppData';
import './styles/tokens.css';
import './styles/base.css';
import { applyMode, loadMode } from './theme/useColorMode';
import { applyTheme, loadTheme } from './theme/useTheme';
import { startInstallCapture } from './app/install';

startInstallCapture();

// Apply saved theme + light/dark mode before the first render (no flash of the default look).
applyTheme(loadTheme() ?? '');
applyMode(loadMode());

createRoot(document.getElementById('root')!).render(
  <StrictMode><App data={createAppData((import.meta.env.VITE_DATA_SOURCE as DataSource | undefined) ?? 'static', import.meta.env)} /></StrictMode>,
);

// Offline support (PWA). Production only; the SW caches the app shell, never user input.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => { /* offline mode is optional */ }); });
}
