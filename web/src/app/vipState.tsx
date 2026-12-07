import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { packChoice, packOptions, type PackItem, type PackKind, type VipPack, type VipService, type VipStatus, vipTrialActive } from '@core';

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
  if (vipTrialActive(now)) return true;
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
  /** VIP content pack (null until downloaded, or when not VIP). */
  pack: VipPack | null;
  /** Saved per-device choices (pack kind or 'bg' → id). */
  choices: Partial<Record<PackKind | 'bg', string>>;
  choose: (kind: PackKind | 'bg', id: string) => void;
}
const Ctx = createContext<VipState>({ status: null, active: false, refresh: async () => {}, signOut: async () => {}, pack: null, choices: {}, choose: () => {} });

const CHOICE_KEY = 'aummondex.vip.choices';
const readChoices = (): Partial<Record<PackKind | 'bg', string>> => { try { return JSON.parse(localStorage.getItem(CHOICE_KEY) ?? '{}') as Partial<Record<PackKind | 'bg', string>>; } catch { return {}; } };
/** Saved VIP background (for applying before the first render). */
export const cachedBg = () => readChoices().bg ?? 'default';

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
  const active = vipTrialActive() || (status === undefined ? cachedVipActive() : !!status?.active);

  const [pack, setPack] = useState<VipPack | null>(null);
  const confirmed = !!status?.active;
  useEffect(() => {
    if (!vip || !confirmed) { setPack(null); return; }
    let live = true;
    vip.pack().then((p) => live && setPack(p), () => live && setPack(null));
    return () => { live = false; };
  }, [vip, confirmed]);
  const [choices, setChoices] = useState(readChoices);
  const choose = useCallback((kind: PackKind | 'bg', id: string) => {
    setChoices((c) => { const n = { ...c, [kind]: id }; try { localStorage.setItem(CHOICE_KEY, JSON.stringify(n)); } catch { /* ignore */ } return n; });
  }, []);
  const value = useMemo(() => ({ status, active, refresh, signOut, pack: active ? pack : null, choices, choose }), [status, active, refresh, signOut, pack, choices, choose]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useVip = () => useContext(Ctx);

/** The item to use for a pack kind (VIP choice when the pack is loaded, else the free default) + picker data. */
export function useVipItem<K extends PackKind>(kind: K) {
  const { pack, choices, choose, active } = useContext(Ctx);
  return {
    item: packChoice(kind, choices[kind], pack) as PackItem<K>,
    options: packOptions(kind, pack) as PackItem<K>[],
    selected: packChoice(kind, choices[kind], pack).id,
    choose: (id: string) => choose(kind, id),
    vip: active, loaded: !!pack,
  };
}
