import { useEffect, useState } from 'react';

/** Chrome/Edge/Android "Install app" prompt (not in TS's DOM lib). */
interface BeforeInstallPromptEvent extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }

// Captured at startup: the browser may fire this before React mounts.
let deferred: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((f) => f());
export function startInstallCapture() {
  if (typeof window === 'undefined') return;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e as BeforeInstallPromptEvent; notify(); });
  window.addEventListener('appinstalled', () => { deferred = null; installedNow = true; notify(); });
}
let installedNow = false;

const ua = () => (typeof navigator === 'undefined' ? '' : navigator.userAgent);
/** iPhone/iPad (iPadOS reports itself as a Mac with touch). */
export const isIOS = () => /iphone|ipad|ipod/i.test(ua()) || (/macintosh/i.test(ua()) && typeof navigator !== 'undefined' && navigator.maxTouchPoints > 1);
const isAndroid = () => /android/i.test(ua());
/** Already running as an installed app. */
export const isStandalone = () =>
  (typeof matchMedia === 'function' && matchMedia('(display-mode: standalone)').matches) ||
  (typeof navigator !== 'undefined' && (navigator as { standalone?: boolean }).standalone === true);

export type InstallMode = 'prompt' | 'ios' | 'manual' | null;

/** What the install button can do on this device; null = hide it. */
export function useInstall() {
  const [, force] = useState(0);
  useEffect(() => { const f = () => force((n) => n + 1); listeners.add(f); return () => { listeners.delete(f); }; }, []);
  const mode: InstallMode = installedNow || isStandalone() ? null : deferred ? 'prompt' : isIOS() ? 'ios' : isAndroid() ? 'manual' : null;
  const prompt = async (): Promise<boolean> => {
    if (!deferred) return false;
    const e = deferred; deferred = null; notify();
    await e.prompt();
    return (await e.userChoice).outcome === 'accepted';
  };
  return { mode, prompt };
}
