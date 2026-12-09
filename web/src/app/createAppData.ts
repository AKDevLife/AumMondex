import type { SupabaseClient } from '@supabase/supabase-js';
import { InMemoryFeedbackSender, InMemoryVipService, LazyFeedbackSender, LazyVipService, LazyRepository, fetchVipPromotion, RpcFeedbackSender, StaticRepository, SupabaseRepository, type Entry } from '@core';
import { createAppRegistry } from '@core/categories/index';
import type { AppData } from './DataContext';

export type DataSource = 'static' | 'supabase';

/**
 * The ONLY place that picks a repository implementation (UI depends on EntryRepository only).
 * Both are loaded lazily (own chunks), so pages without catalog data never download them.
 * - `supabase`: read-only PostgREST client with the public (publishable) key; RLS returns published entries only.
 *   (The full Supabase client — auth, storage, realtime — is only needed by the Admin app.)
 * - `static`: seed data/*.json (tests / offline dev); feedback is kept in memory only.
 */
export function createAppData(source: DataSource = 'static', env: Record<string, string | undefined> = {}): AppData {
  const registry = createAppRegistry();
  if (source === 'supabase') {
    // Trailing slashes in the configured URL would produce `…supabase.co//rest/v1/…`; normalize once here.
    const url = env.VITE_SUPABASE_URL?.replace(/\/+$/, ''), key = env.VITE_SUPABASE_PUBLISHABLE_KEY;
    if (!url || !key) throw new Error('VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY are required for the supabase data source');
    const client = async () => {
      const { PostgrestClient } = await import('@supabase/postgrest-js');
      return new PostgrestClient(`${url}/rest/v1`, { headers: { apikey: key } });
    };
    return {
      registry,
      // PostgrestClient exposes the same `.from()` query builder SupabaseClient delegates to.
      repository: new LazyRepository(async () => new SupabaseRepository((await client()) as unknown as Pick<SupabaseClient, 'from'>)),
      // Feedback goes through the rate-limited `submit_feedback` RPC only (anon cannot touch the table).
      feedback: new LazyFeedbackSender(async () => new RpcFeedbackSender(await client())),
      // VIP needs auth (email OTP) + storage (slip upload): the full client, loaded only when VIP is used.
      vip: new LazyVipService(async () => {
        const [{ createClient }, { SupabaseVipService }] = await Promise.all([
          import('@supabase/supabase-js'), import('@core/repository/SupabaseVipService'),
        ]);
        return new SupabaseVipService(createClient(url, key, { auth: { storageKey: 'aummondex.vip.auth', detectSessionInUrl: true, flowType: 'implicit' } }));
      }, () => fetchVipPromotion(url, key)),
    };
  }
  return {
    registry,
    feedback: new InMemoryFeedbackSender(),
    vip: new InMemoryVipService(),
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
