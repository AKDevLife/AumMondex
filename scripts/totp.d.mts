import type { SupabaseClient } from '@supabase/supabase-js';
export function totp(base32: string, now?: number): string;
export function verifyMfa(client: SupabaseClient, secret: string): Promise<void>;
