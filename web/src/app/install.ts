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

export type InstallMode = 'prompt' | 'ios' | 'manual' | 'inapp' | null;

/** What the install button can do on this device; null = hide it. */
export function useInstall() {
  const [, force] = useState(0);
  useEffect(() => { const f = () => force((n) => n + 1); listeners.add(f); return () => { listeners.delete(f); }; }, []);
  const mode: InstallMode = installedNow || isStandalone() ? null : inAppBrowser() ? 'inapp' : deferred ? 'prompt' : isIOS() ? 'ios' : isAndroid() ? 'manual' : null;
  const prompt = async (): Promise<boolean> => {
    if (!deferred) return false;
    const e = deferred; deferred = null; notify();
    await e.prompt();
    return (await e.userChoice).outcome === 'accepted';
  };
  return { mode, prompt };
}

/** In-app browsers (social apps) can't install or use the system share sheet well. Name to show, or null. */
export function inAppBrowser(agent = ua()): string | null {
  if (/Instagram/i.test(agent)) return 'Instagram';
  if (/Barcelona/i.test(agent)) return 'Threads';
  if (/MESSENGER|MessengerForiOS/i.test(agent)) return 'Messenger';
  if (/FBAN|FBAV|FB_IAB|FBIOS/i.test(agent)) return 'Facebook';
  if (/\bLine\//i.test(agent)) return 'LINE';
  if (/musical_ly|BytedanceWebview|TikTok/i.test(agent)) return 'TikTok';
  if (/Twitter/i.test(agent)) return 'X';
  return null;
}

/**
 * Where to send the user to reach the real browser. LINE honours `openExternalBrowser=1`; Android opens Chrome via an
 * intent (falls back to the page); iOS has no official way — `x-safari-https:` works on recent iOS, otherwise nothing
 * happens, so iOS also gets the manual steps.
 */
export function externalUrl(href: string, agent = ua()): { url: string | null; manual: boolean } {
  const url = new URL(href);
  if (/\bLine\//i.test(agent)) { url.searchParams.set('openExternalBrowser', '1'); return { url: url.toString(), manual: false }; }
  if (/android/i.test(agent)) {
    return { url: `intent://${url.host}${url.pathname}${url.search}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(url.toString())};end`, manual: false };
  }
  if (/iphone|ipad|ipod/i.test(agent)) return { url: `x-safari-${url.toString()}`, manual: true };
  return { url: null, manual: true };
}
export function openInBrowser(): 'opened' | 'manual' {
  const { url, manual } = externalUrl(location.href);
  if (url) location.href = url;
  return manual ? 'manual' : 'opened';
}

/** Clipboard with a fallback for webviews that block the async Clipboard API. */
export async function copyText(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* fall through */ }
  const t = Object.assign(document.createElement('textarea'), { value: text });
  t.setAttribute('readonly', ''); t.style.position = 'fixed'; t.style.opacity = '0';
  document.body.appendChild(t); t.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { ok = false; }
  t.remove();
  return ok;
}
