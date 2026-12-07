import { useCallback, useEffect, useState } from 'react';
import type { CategoryRegistry } from '@core';

/** Static (non-category) pages, served at `/<id>`. */
export const STATIC_PAGES = ['privacy', 'terms', 'vip'] as const;
export type StaticPage = (typeof STATIC_PAGES)[number];

export interface Route { categoryId: string; item: string | null; notFound?: boolean; page?: StaticPage }

/** Legacy `#/<id>` links (before path routing) → `/<id>` without a reload. */
function migrateHash() {
  const m = window.location.hash.match(/^#\/?([^?]*)/);
  if (m && window.location.pathname === '/') {
    history.replaceState(null, '', `/${m[1] ?? ''}${window.location.search}`);
  }
}

function parse(registry: CategoryRegistry): Route {
  const id = decodeURIComponent(window.location.pathname.replace(/^\/+|\/+$/g, ''));
  const item = new URLSearchParams(window.location.search).get('item');
  if (registry.has(id)) return { categoryId: id, item };
  if ((STATIC_PAGES as readonly string[]).includes(id)) return { categoryId: '', item: null, page: id as StaticPage };
  return id ? { categoryId: '', item: null, notFound: true } : { categoryId: '', item: null };
}

/** Path routes: `/` = home, `/<categoryId>` = section/category, `?item=<entryId>` opens an entry. */
export function useRoute(registry: CategoryRegistry) {
  const [route, setRoute] = useState<Route>(() => { migrateHash(); return parse(registry); });
  useEffect(() => {
    const on = () => setRoute(parse(registry));
    window.addEventListener('popstate', on);
    return () => window.removeEventListener('popstate', on);
  }, [registry]);
  const navigate = useCallback((categoryId: string, item?: string | null) => {
    const url = `/${encodeURIComponent(categoryId)}${item ? `?item=${encodeURIComponent(item)}` : ''}`;
    if (url !== window.location.pathname + window.location.search) history.pushState(null, '', url);
    setRoute(parse(registry));
    if (window.scrollY > 0) window.scrollTo({ top: 0 });
  }, [registry]);
  /** Update `?item=` in place (opening/closing an entry should not add history noise). */
  const setItem = useCallback((item: string | null) => {
    const url = `${window.location.pathname}${item ? `?item=${encodeURIComponent(item)}` : ''}`;
    history.replaceState(null, '', url);
    setRoute(parse(registry));
  }, [registry]);
  return { route, navigate, setItem };
}
