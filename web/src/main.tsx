import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { createAppData, type DataSource } from './app/createAppData';
import './styles/tokens.css';
import './styles/base.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode><App data={createAppData((import.meta.env.VITE_DATA_SOURCE as DataSource | undefined) ?? 'static', import.meta.env)} /></StrictMode>,
);
