import type { SupabaseClient } from '@supabase/supabase-js';
import { LazyRepository, StaticRepository, SupabaseRepository, type Entry } from '@core';
import { createAppRegistry } from '@core/categories/index';
import type { AppData } from './DataContext';

export type DataSource = 'static' | 'supabase';

/**
 * The ONLY place that picks a repository implementation (UI depends on EntryRepository only).
 * Both are loaded lazily (own chunks), so pages without catalog data never download them.
 * - `supabase`: read-only PostgREST client with the public (publishable) key; RLS returns published entries only.
 *   (The full Supabase client — auth, storage, realtime — is only needed by the Admin app.)
 * - `static`: seed data/*.json (tests / offline dev).
 */
export function createAppData(source: DataSource = 'static', env: Record<string, string | undefined> = {}): AppData {
  const registry = createAppRegistry();
  if (source === 'supabase') {
    const url = env.VITE_SUPABASE_URL, key = env.VITE_SUPABASE_PUBLISHABLE_KEY;
    if (!url || !key) throw new Error('VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY are required for the supabase data source');
    return {
      registry,
      repository: new LazyRepository(async () => {
        const { PostgrestClient } = await import('@supabase/postgrest-js');
        const db = new PostgrestClient(`${url.replace(/\/$/, '')}/rest/v1`, { headers: { apikey: key } });
        // PostgrestClient exposes the same `.from()` query builder SupabaseClient delegates to.
        return new SupabaseRepository(db as unknown as Pick<SupabaseClient, 'from'>);
      }),
    };
  }
  return {
    registry,
    repository: new LazyRepository(async () => {
      const files = import.meta.glob<{ version: number; entries: Entry[] }>('../../../data/*.json', { import: 'default' });
      const loaded = await Promise.all(Object.values(files).map((load) => load()));
      const entries = loaded.flatMap((f) => {
        if (f.version !== 1 || !Array.isArray(f.entries)) throw new Error('Unsupported data file format');
        return f.entries;
      });
      return new StaticRepository(registry, entries);
    }),
  };
}
