import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createCatalogRegistry } from '@core/categories/catalog';
import { ToastProvider } from '../../web/src/ui/Toast';
import { AuthGate } from './supabase/AuthGate';
import { createBrowserClient } from './supabase/client';
import '../../web/src/styles/tokens.css';
import '../../web/src/styles/base.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode><ToastProvider><AuthGate db={createBrowserClient()} registry={createCatalogRegistry()} /></ToastProvider></StrictMode>,
);
