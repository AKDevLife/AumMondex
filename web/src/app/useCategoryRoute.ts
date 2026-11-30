import { useCallback, useEffect, useState } from 'react';
import type { CategoryRegistry } from '@core';

const read = () => decodeURIComponent(window.location.hash.replace(/^#\/?/, ''));

/** Hash-based route `#/<categoryId>`; falls back to the first registered category. */
export function useCategoryRoute(registry: CategoryRegistry) {
  const resolve = useCallback((id: string) => (registry.has(id) ? id : registry.list()[0]?.id ?? ''), [registry]);
  const [id, setId] = useState(() => resolve(read()));
  useEffect(() => {
    const on = () => setId(resolve(read()));
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, [resolve]);
  const navigate = useCallback((next: string) => {
    window.location.hash = `/${encodeURIComponent(next)}`;
    setId(resolve(next));
    if (window.scrollY > 0) window.scrollTo({ top: 0 });
  }, [resolve]);
  return [id, navigate] as const;
}
