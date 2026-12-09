import { useCallback, useEffect, useMemo, useState } from 'react';
import { applyFilters, sortEntries, type CategoryDefinition, type Entry, type FilterState, type FilterValue } from '@core';
import { useAppData } from '../../app/DataContext';

type Load = { status: 'loading' } | { status: 'error'; error: string; offline: boolean } | { status: 'ready'; entries: Entry[] };

/** Network failures of the browser fetch API: Chrome "Failed to fetch", Firefox "NetworkError…", Safari "Load failed". */
const isNetworkError = (e: unknown) => e instanceof TypeError && /fetch|network|load failed/i.test(e.message);

/** Loads published entries of a category via the injected repository. */
export function useCategoryEntries(categoryId: string): Load & { retry: () => void } {
  const { repository } = useAppData();
  const [state, setState] = useState<Load>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let alive = true;
    setState({ status: 'loading' });
    repository.list({ categoryId, status: 'published' })
      .then((entries) => alive && setState({ status: 'ready', entries }))
      .catch((e: unknown) => alive && setState({
        status: 'error', error: e instanceof Error ? e.message : String(e),
        // Offline and this category was never opened online → nothing in the offline data cache (by design).
        offline: (typeof navigator !== 'undefined' && navigator.onLine === false) || isNetworkError(e),
      }));
    return () => { alive = false; };
  }, [repository, categoryId, attempt]);
  // Back online after a failed load → try again automatically.
  const failed = state.status === 'error';
  useEffect(() => {
    if (!failed) return;
    const on = () => setAttempt((n) => n + 1);
    window.addEventListener('online', on);
    return () => window.removeEventListener('online', on);
  }, [failed]);
  return { ...state, retry: () => setAttempt((n) => n + 1) };
}

/** Is a filter value doing anything? Empty values are dropped before calling the core service. */
export function isActiveFilter(v: FilterValue | undefined): v is FilterValue {
  if (!v) return false;
  switch (v.kind) {
    case 'search': return v.query.trim() !== '';
    case 'select': return v.value !== '';
    case 'multiselect': return v.values.length > 0;
    case 'range': return v.min !== undefined || v.max !== undefined;
    case 'boolean': return v.value;
  }
}

/** Filter UI state + derived results. All matching is delegated to core `applyFilters`. */
export function useFilteredEntries(category: CategoryDefinition, entries: readonly Entry[]) {
  const [state, setState] = useState<FilterState>({});
  const setFilter = useCallback((id: string, v: FilterValue) => setState((s) => ({ ...s, [id]: v })), []);
  const reset = useCallback(() => setState({}), []);
  const replace = useCallback((next: FilterState) => setState(next), []);
  const active = useMemo(() => Object.fromEntries(Object.entries(state).filter(([, v]) => isActiveFilter(v))), [state]);
  const results = useMemo(() => {
    const filtered = applyFilters(category, entries, active);
    const sort = category.display.defaultSort;
    return sort ? sortEntries(filtered, sort.field, sort.direction) : filtered;
  }, [category, entries, active]);
  return { state, setFilter, reset, replace, results, activeCount: Object.keys(active).length };
}

export const MAX_COMPARE = 3;

/** Compare selection: max 3, no duplicates. Caller resets it on category change (via `key`). */
export function useCompareSelection(max = MAX_COMPARE) {
  const [ids, setIds] = useState<string[]>([]);
  const add = useCallback((id: string) => setIds((xs) => (xs.includes(id) || xs.length >= max ? xs : [...xs, id])), [max]);
  const remove = useCallback((id: string) => setIds((xs) => xs.filter((x) => x !== id)), []);
  const clear = useCallback(() => setIds([]), []);
  return { ids, add, remove, clear, isFull: ids.length >= max, max };
}

/** Only the filters that actually constrain results (empty values dropped). */
export function activeFilters(state: FilterState): FilterState {
  return Object.fromEntries(Object.entries(state).filter(([, v]) => isActiveFilter(v)));
}

/** Matches a CSS media query; false where matchMedia is unavailable (SSR/tests → desktop layout). */
export function useMediaQuery(query: string): boolean {
  const get = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(query).matches;
  const [match, setMatch] = useState(get);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia(query);
    const on = () => setMatch(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [query]);
  return match;
}
