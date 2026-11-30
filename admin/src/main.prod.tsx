import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createAppRegistry } from '@core/categories/index';
import { ToastProvider } from '../../web/src/ui/Toast';
import { AuthGate } from './supabase/AuthGate';
import { createBrowserClient } from './supabase/client';
import '../../web/src/styles/tokens.css';
import '../../web/src/styles/base.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode><ToastProvider><AuthGate db={createBrowserClient()} registry={createAppRegistry()} /></ToastProvider></StrictMode>,
);
