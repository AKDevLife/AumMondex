import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/**
 * Browser client. Uses the PUBLISHABLE key only (safe to ship; RLS protects data).
 * Never put the service-role key or any password in frontend code or env vars prefixed VITE_.
 * Session tokens live in sessionStorage (cleared when the tab closes) — never the password.
 */
export function createBrowserClient(): SupabaseClient {
  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;
  if (!url || !key) throw new Error('Missing VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY (.env.local)');
  return createClient(url, key, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'implicit', storage: window.sessionStorage },
  });
}
