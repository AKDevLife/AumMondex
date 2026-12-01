import { createClient } from '@supabase/supabase-js';
import { StaticRepository, SupabaseRepository, type Entry } from '@core';
import { createAppRegistry } from '@core/categories/index';
import type { AppData } from './DataContext';

/** Bundled seed data (data/*.json, LocalFileRepository format v1). Used for tests/offline dev. */
const files = import.meta.glob<{ version: number; entries: Entry[] }>('../../../data/*.json', { eager: true, import: 'default' });

export type DataSource = 'static' | 'supabase';

/**
 * The ONLY place that picks a repository implementation (UI depends on EntryRepository only).
 * - `supabase`: reads Supabase with the public (publishable) key; RLS returns published entries only.
 * - `static`: bundled data/*.json.
 */
export function createAppData(source: DataSource = 'static', env: Record<string, string | undefined> = {}): AppData {
  const registry = createAppRegistry();
  if (source === 'supabase') {
    const url = env.VITE_SUPABASE_URL, key = env.VITE_SUPABASE_PUBLISHABLE_KEY;
    if (!url || !key) throw new Error('VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY are required for the supabase data source');
    const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
    return { registry, repository: new SupabaseRepository(db) };
  }
  const entries = Object.values(files).flatMap((f) => {
    if (f.version !== 1 || !Array.isArray(f.entries)) throw new Error('Unsupported data file format');
    return f.entries;
  });
  return { registry, repository: new StaticRepository(registry, entries) };
}
