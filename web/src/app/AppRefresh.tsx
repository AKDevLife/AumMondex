import { useEffect, useRef, useState } from 'react';
import { Button } from '../ui/Button';
import { isStandalone } from './install';
import s from './AppRefresh.module.css';

export const UPDATE_EVENT = 'aummondex:update';

/** Registers the service worker; announces a new version and re-checks whenever the app comes back to the foreground. */
export function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  const hadController = !!navigator.serviceWorker.controller;
  // The new worker activates itself (skipWaiting + clients.claim); this page still runs the old code until reloaded.
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController) window.dispatchEvent(new Event(UPDATE_EVENT)); });
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').then((reg) => {
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
    }).catch(() => { /* offline mode is optional */ });
  });
}

/** "มีเวอร์ชันใหม่" bar: one tap reloads into the new version. */
export function UpdateBanner() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const on = () => setShow(true);
    window.addEventListener(UPDATE_EVENT, on);
    return () => window.removeEventListener(UPDATE_EVENT, on);
  }, []);
  if (!show) return null;
  return (
    <div className={s.update} role="status">
      <span>✨ มีเวอร์ชันใหม่</span>
      <Button size="sm" variant="primary" icon="reset" onClick={() => location.reload()}>อัปเดต</Button>
      <Button size="sm" variant="ghost" icon="x" iconOnly onClick={() => setShow(false)}>ปิด</Button>
    </div>
  );
}

const THRESHOLD = 70, MAX = 110;
/** Skip gestures that belong to something else (dialogs, text fields, sliders, horizontal scrollers). */
const blocked = (t: EventTarget | null) =>
  document.body.style.overflow === 'hidden' ||
  (t instanceof Element && !!t.closest('[role="dialog"], textarea, input, select, [data-no-pull]'));

/**
 * Pull-to-refresh for the installed app (standalone mode has no browser reload button,
 * and iOS has no native pull-to-refresh there). Browsers keep their own gesture.
 */
export function PullToRefresh({ enabled = isStandalone() }: { enabled?: boolean }) {
  const [pull, setPull] = useState(0);
  const [loading, setLoading] = useState(false);
  const start = useRef<{ x: number; y: number } | null>(null);
  const pullRef = useRef(0);
  const set = (v: number) => { pullRef.current = v; setPull(v); };
  useEffect(() => {
    if (!enabled) return;
    const down = (e: TouchEvent) => {
      if (window.scrollY > 0 || e.touches.length !== 1 || blocked(e.target)) { start.current = null; return; }
      start.current = { x: e.touches[0]!.clientX, y: e.touches[0]!.clientY };
    };
    const move = (e: TouchEvent) => {
      if (!start.current) return;
      const dy = e.touches[0]!.clientY - start.current.y, dx = Math.abs(e.touches[0]!.clientX - start.current.x);
      if (dx > Math.abs(dy) || window.scrollY > 0) { start.current = null; set(0); return; }
      set(Math.max(0, Math.min(MAX, dy * 0.5)));
    };
    const up = () => {
      if (!start.current) return;
      start.current = null;
      if (pullRef.current >= THRESHOLD) { set(THRESHOLD); setLoading(true); setTimeout(() => location.reload(), 150); }
      else set(0);
    };
    window.addEventListener('touchstart', down, { passive: true });
    window.addEventListener('touchmove', move, { passive: true });
    window.addEventListener('touchend', up);
    window.addEventListener('touchcancel', up);
    return () => {
      window.removeEventListener('touchstart', down); window.removeEventListener('touchmove', move);
      window.removeEventListener('touchend', up); window.removeEventListener('touchcancel', up);
    };
  }, [enabled]);
  if (!enabled || (pull === 0 && !loading)) return null;
  const ready = pull >= THRESHOLD;
  return (
    <div className={s.pull} style={{ transform: `translate(-50%, ${pull - 48}px)` }} role="status" aria-live="polite">
      <span className={[s.spinner, loading && s.spinning].filter(Boolean).join(' ')} style={{ transform: loading ? undefined : `rotate(${pull * 3}deg)` }} aria-hidden="true">⟳</span>
      <span className={s.pullText}>{loading ? 'กำลังรีเฟรช…' : ready ? 'ปล่อยเพื่อรีเฟรช' : 'ดึงลงเพื่อรีเฟรช'}</span>
    </div>
  );
}
