import { useCallback, useEffect, useState } from 'react';
import { effectiveTheme, findTheme, themeVars } from './themes';

const KEY = 'aummondex.theme';
// Per-viewer convenience only; storage may be unavailable (private mode) → fall back silently.
export const loadTheme = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
const load = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
const save = (id: string) => { try { localStorage.setItem(KEY, id); } catch { /* ignore */ } };

/** Applies the chosen theme, or the default while VIP is not active (the choice itself is kept). */
export function applyTheme(id: string, vip = false, root: HTMLElement = document.documentElement, bgVip = vip) {
  const t = effectiveTheme(id, vip, bgVip);
  for (const [k, v] of Object.entries(themeVars(t))) root.style.setProperty(k, v);
  root.dataset.theme = t.id;
  return t.id;
}

export function useTheme(vip = false, bgVip = vip) {
  const [theme, setThemeState] = useState(() => findTheme(load()).id);
  useEffect(() => { applyTheme(theme, vip, document.documentElement, bgVip); }, [theme, vip, bgVip]);
  const setTheme = useCallback((id: string) => { setThemeState(findTheme(id).id); save(findTheme(id).id); }, []);
  return [theme, setTheme] as const;
}
