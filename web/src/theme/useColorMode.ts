import { useCallback, useEffect, useState } from 'react';

export type ColorMode = 'auto' | 'light' | 'dark';
export const MODES: readonly { id: ColorMode; label: string; icon: string }[] = [
  { id: 'auto', label: 'ตามเครื่อง', icon: '🖥️' }, { id: 'light', label: 'สว่าง', icon: '☀️' }, { id: 'dark', label: 'มืด', icon: '🌙' },
];
const KEY = 'aummondex.mode';
const isMode = (v: unknown): v is ColorMode => v === 'auto' || v === 'light' || v === 'dark';
// Per-device preference (like the color theme); storage may be unavailable → "auto".
export const loadMode = (): ColorMode => { try { const v = localStorage.getItem(KEY); return isMode(v) ? v : 'auto'; } catch { return 'auto'; } };
const save = (m: ColorMode) => { try { localStorage.setItem(KEY, m); } catch { /* ignore */ } };
const systemDark = () => typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches;

/** `data-mode` drives tokens.css; "auto" leaves it unset so the prefers-color-scheme rule applies. */
export function applyMode(mode: ColorMode, root: HTMLElement = document.documentElement) {
  if (mode === 'auto') delete root.dataset.mode; else root.dataset.mode = mode;
  const dark = mode === 'dark' || (mode === 'auto' && systemDark());
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0b1120' : '#1E3A8A');
}

export function useColorMode() {
  const [mode, setModeState] = useState<ColorMode>(loadMode);
  useEffect(() => {
    applyMode(mode);
    if (mode !== 'auto' || typeof matchMedia !== 'function') return;
    const mq = matchMedia('(prefers-color-scheme: dark)');
    const on = () => applyMode('auto');
    mq.addEventListener?.('change', on);
    return () => mq.removeEventListener?.('change', on);
  }, [mode]);
  const setMode = useCallback((m: ColorMode) => { setModeState(m); save(m); }, []);
  return [mode, setMode] as const;
}
