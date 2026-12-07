import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { VipService, VipStatus } from '@core';

/**
 * App-wide VIP state. Visitors who never signed in for VIP never load the Supabase client: the service is
 * only asked when this device holds a VIP session (or is finishing a sign-in link), or when /vip asks.
 * The last answer is cached so VIP looks are applied before the first render (no flash), then re-checked.
 */
const CACHE_KEY = 'aummondex.vip.cache';
const SESSION_KEY = 'aummondex.vip.auth';

interface Cache { until: string | null; email: string }
const readCache = (): Cache | null => { try { return JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null') as Cache | null; } catch { return null; } };
const writeCache = (s: VipStatus | null) => {
  try { if (s?.active) localStorage.setItem(CACHE_KEY, JSON.stringify({ until: s.vipUntil, email: s.email })); else localStorage.removeItem(CACHE_KEY); } catch { /* private mode */ }
};
/** Cached "VIP on this device" (until expiry) — for applying looks before React starts. */
export function cachedVipActive(now = Date.now()): boolean {
  const c = readCache();
  return !!c?.until && Date.parse(c.until) > now;
}
function hasVipSession(): boolean {
  try { if (localStorage.getItem(SESSION_KEY)) return true; } catch { /* ignore */ }
  return /access_token=|error_description=/.test(window.location.hash);
}

interface VipState {
  /** Latest known status: undefined = not checked yet, null = not signed in. */
  status: VipStatus | null | undefined;
  active: boolean;
  /** Ask the server now (loads the client); used by /vip. */
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
}
const Ctx = createContext<VipState>({ status: null, active: false, refresh: async () => {}, signOut: async () => {} });

export function VipProvider({ vip, children }: { vip?: VipService; children: ReactNode }) {
  const [status, setStatus] = useState<VipStatus | null | undefined>(undefined);
  const [checked, setChecked] = useState(false);
  const apply = useCallback((s: VipStatus | null) => { setStatus(s); writeCache(s); }, []);

  const refresh = useCallback(async () => {
    if (!vip) { apply(null); return; }
    setChecked(true);
    try { apply(await vip.status()); } catch { /* offline: keep the cached state */ }
  }, [vip, apply]);

  useEffect(() => { if (vip && hasVipSession()) void refresh(); }, [vip, refresh]);
  useEffect(() => (vip && checked ? vip.watch(apply) : undefined), [vip, checked, apply]);

  const signOut = useCallback(async () => { await vip?.signOut(); apply(null); }, [vip, apply]);
  // Before the first answer, trust the cache (offline / slow network) so VIP looks do not flicker.
  const active = status === undefined ? cachedVipActive() : !!status?.active;
  const value = useMemo(() => ({ status, active, refresh, signOut }), [status, active, refresh, signOut]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useVip = () => useContext(Ctx);
