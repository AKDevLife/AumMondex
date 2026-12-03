import { useCallback, useEffect, useState } from 'react';
import { findTheme, themeVars } from './themes';

const KEY = 'aummondex.theme';
// Per-viewer convenience only; storage may be unavailable (private mode) → fall back silently.
export const loadTheme = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
const load = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
const save = (id: string) => { try { localStorage.setItem(KEY, id); } catch { /* ignore */ } };

export function applyTheme(id: string, root: HTMLElement = document.documentElement) {
  const t = findTheme(id);
  for (const [k, v] of Object.entries(themeVars(t))) root.style.setProperty(k, v);
  root.dataset.theme = t.id;
  return t.id;
}

export function useTheme() {
  const [theme, setThemeState] = useState(() => findTheme(load()).id);
  useEffect(() => { applyTheme(theme); }, [theme]);
  const setTheme = useCallback((id: string) => { setThemeState(findTheme(id).id); save(findTheme(id).id); }, []);
  return [theme, setTheme] as const;
}
