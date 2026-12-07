import type { SupabaseClient } from '@supabase/supabase-js';
import {
  VIP_LIMITS, VipRateLimitError, normalizeEmail, validateSlip, validateVipEmail, vipStatusOf,
  type VipService, type VipStatus,
} from '../services/vip.js';

/**
 * VIP over Supabase with the publishable key: RPC `submit_vip_request` (rate-limited) → Storage upload to
 * the returned path (bucket policy allows only that path for 15 min) → Auth email sign-in link (magic link; the free plan's built-in mailer cannot send codes) → RLS-filtered
 * `vip_members` row of the signed-in email.
 */
export class SupabaseVipService implements VipService {
  constructor(private readonly db: Pick<SupabaseClient, 'rpc' | 'from' | 'storage' | 'auth'>) {}

  async price() {
    const { data, error } = await this.db.rpc('vip_price');
    if (error) throw new Error(error.message);
    return Number(data);
  }

  async submitRequest(email: string, slip: Blob & { type: string }) {
    const err = validateVipEmail(email) ?? validateSlip(slip);
    if (err) throw new Error(err);
    const { data, error } = await this.db.rpc('submit_vip_request', { p_email: normalizeEmail(email), p_ext: VIP_LIMITS.types[slip.type] });
    if (error) {
      if (error.code === 'PT429' || /rate_limited/.test(error.message)) throw new VipRateLimitError();
      throw new Error('ส่งคำขอไม่สำเร็จ ลองใหม่อีกครั้ง');
    }
    const { path, remaining } = data as { path: string; remaining: number };
    const up = await this.db.storage.from('vip-slips').upload(path, slip, { contentType: slip.type, upsert: false });
    if (up.error) throw new Error('อัปโหลดสลิปไม่สำเร็จ ลองใหม่อีกครั้ง');
    return { remaining };
  }

  async sendLink(email: string, redirectTo: string) {
    const err = validateVipEmail(email);
    if (err) throw new Error(err);
    const { error } = await this.db.auth.signInWithOtp({ email: normalizeEmail(email), options: { shouldCreateUser: true, emailRedirectTo: redirectTo } });
    if (error) throw new Error(error.status === 429 ? 'ขอลิงก์บ่อยเกินไป รอสักครู่แล้วลองใหม่' : 'ส่งลิงก์ไม่สำเร็จ ลองใหม่อีกครั้ง');
  }

  async status(): Promise<VipStatus | null> {
    const { data: { session } } = await this.db.auth.getSession();
    const email = session?.user.email;
    if (!email) return null;
    const { data, error } = await this.db.from('vip_members').select('vip_until').eq('email', normalizeEmail(email)).maybeSingle();
    if (error) throw new Error(error.message);
    return vipStatusOf(normalizeEmail(email), (data as { vip_until: string } | null)?.vip_until ?? null);
  }

  async signOut() {
    await this.db.auth.signOut({ scope: 'local' });
  }
}
