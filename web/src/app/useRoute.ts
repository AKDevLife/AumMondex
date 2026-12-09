import { useCallback, useEffect, useState } from 'react';
import type { CategoryRegistry } from '@core';
import { MOVED_TOOLS } from '@core/categories/moved';

/** Static (non-category) pages, served at `/<id>`. */
export const STATIC_PAGES = ['privacy', 'terms', 'vip', 'categories', 'favorites', 'more', 'settings'] as const;
export type StaticPage = (typeof STATIC_PAGES)[number];

export interface Route { categoryId: string; item: string | null; notFound?: boolean; page?: StaticPage }

/** Legacy `#/<id>` links (before path routing) → `/<id>` without a reload. */
function migrateHash() {
  const m = window.location.hash.match(/^#\/?([^?]*)/);
  if (m && window.location.pathname === '/') {
    history.replaceState(null, '', `/${m[1] ?? ''}${window.location.search}`);
  }
}

/** A tool merged into another menu → its new URL (mode/tab preset; the link's own query wins). */
function migrateMoved() {
  const to = MOVED_TOOLS[decodeURIComponent(window.location.pathname.replace(/^\/+|\/+$/g, ''))];
  if (!to) return;
  const [path, preset] = to.split('?') as [string, string | undefined];
  const q = new URLSearchParams(preset); new URLSearchParams(window.location.search).forEach((v, k) => q.set(k, v));
  history.replaceState(null, '', `${path}${q.size ? `?${q}` : ''}`);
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
  const [route, setRoute] = useState<Route>(() => { migrateHash(); migrateMoved(); return parse(registry); });
  useEffect(() => {
    const on = (e: PopStateEvent) => {
      migrateMoved(); setRoute(parse(registry));
      // Back/forward: return to where the visitor was on that page (lazy content may need a frame or two).
      const y = (e.state as { scroll?: number } | null)?.scroll;
      if (typeof y === 'number') requestAnimationFrame(() => requestAnimationFrame(() => window.scrollTo({ top: y })));
    };
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    window.addEventListener('popstate', on);
    return () => window.removeEventListener('popstate', on);
  }, [registry]);
  const navigate = useCallback((categoryId: string, item?: string | null) => {
    const url = `/${encodeURIComponent(categoryId)}${item ? `?item=${encodeURIComponent(item)}` : ''}`;
    if (url !== window.location.pathname + window.location.search) {
      history.replaceState({ ...(history.state ?? {}), scroll: window.scrollY }, ''); // remembered for Back
      history.pushState(null, '', url);
    }
    setRoute(parse(registry));
    if (window.scrollY > 0) window.scrollTo({ top: 0 });
  }, [registry]);
  /** Update `?item=` in place (opening/closing an entry should not add history noise). */
  const setItem = useCallback((item: string | null) => {
    const url = `${window.location.pathname}${item ? `?item=${encodeURIComponent(item)}` : ''}`;
    history.replaceState(history.state, '', url);
    setRoute(parse(registry));
  }, [registry]);
  return { route, navigate, setItem };
}
