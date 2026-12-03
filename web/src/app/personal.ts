import { useCallback, useMemo, useState } from 'react';
import { Favorites, PickHistory, memoryStore, type KeyValueStore } from '@core';

/** localStorage-backed store; falls back to memory (private mode / blocked storage). */
function browserStore(): KeyValueStore {
  try {
    const t = '__aum_test__'; localStorage.setItem(t, '1'); localStorage.removeItem(t);
    return { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } } };
  } catch { return memoryStore(); }
}

export function useFavorites(categoryId: string) {
  const fav = useMemo(() => new Favorites(browserStore()), []);
  const [ids, setIds] = useState(() => fav.ids(categoryId));
  const toggle = useCallback((entryId: string) => { fav.toggle(categoryId, entryId); setIds(fav.ids(categoryId)); }, [fav, categoryId]);
  return { ids, toggle };
}

/** All favorites across categories (read once per mount). */
export function useAllFavorites() {
  return useMemo(() => new Favorites(browserStore()).all(), []);
}

export function usePickHistory(categoryId: string) {
  const hist = useMemo(() => new PickHistory(browserStore()), []);
  const [items, setItems] = useState(() => hist.all(categoryId));
  const add = useCallback((entryId: string) => { hist.add(categoryId, entryId); setItems(hist.all(categoryId)); }, [hist, categoryId]);
  const clear = useCallback(() => { hist.clear(categoryId); setItems([]); }, [hist, categoryId]);
  return { items, add, clear };
}

/** Web Share API when available, otherwise copy the link. Returns what happened. */
export async function shareLink(title: string, url: string): Promise<'shared' | 'copied' | 'failed'> {
  try {
    if (typeof navigator.share === 'function') { await navigator.share({ title, url }); return 'shared'; }
    await navigator.clipboard.writeText(url); return 'copied';
  } catch (e) {
    if ((e as Error).name === 'AbortError') return 'shared'; // user closed the share sheet
    return 'failed';
  }
}
