import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createAppRegistry } from '@core/categories/index';
import { ToastProvider } from '../../web/src/ui/Toast';
import { AdminApp } from './AdminApp';
import { ApiRepository } from './ApiRepository';
import '../../web/src/styles/tokens.css';
import '../../web/src/styles/base.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode><ToastProvider><AdminApp registry={createAppRegistry()} api={new ApiRepository()} /></ToastProvider></StrictMode>,
);
