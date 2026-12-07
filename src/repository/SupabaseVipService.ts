import type { SupabaseClient } from '@supabase/supabase-js';
import {
  VIP_LIMITS, VIP_RECHECK_MS, VipRateLimitError, normalizeEmail, validateSlip, validateVipEmail, vipStatusOf,
  type VipGift, type VipPromotion, type VipService, type VipStatus,
} from '../services/vip.js';
import { parsePack } from '../services/vipPack.js';

/**
 * VIP over Supabase with the publishable key: RPC `submit_vip_request` (rate-limited) → Storage upload to
 * the returned path (bucket policy allows only that path for 15 min) → Auth email sign-in link (magic link; the free plan's built-in mailer cannot send codes) → RLS-filtered
 * `vip_members` row of the signed-in email.
 */
export class SupabaseVipService implements VipService {
  constructor(private readonly db: Pick<SupabaseClient, 'rpc' | 'storage' | 'auth' | 'channel' | 'removeChannel'>) {}

  async promotion() {
    const { data, error } = await this.db.rpc('vip_promotion');
    if (error) throw new Error(error.message);
    return (data as VipPromotion | null) ?? null;
  }

  async gifts() {
    if (!(await this.who())) return [];
    const { data, error } = await this.db.rpc('my_vip_gifts');
    if (error) throw new Error(error.message);
    return (data as VipGift[] | null) ?? [];
  }

  async claimGift(id: number) {
    const { data, error } = await this.db.rpc('claim_vip_gift', { p_promotion_id: id });
    if (error) throw new Error(error.code === '23505' ? 'รับของขวัญนี้ไปแล้ว' : 'รับของขวัญไม่สำเร็จ ลองใหม่อีกครั้ง');
    return String(data);
  }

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

  /** Signed-in email + auth session id (the device identity the server binds VIP to). */
  private async who(): Promise<{ email: string; sid: string } | null> {
    const { data: { session } } = await this.db.auth.getSession();
    const email = session?.user.email;
    const sid = session ? sessionIdOf(session.access_token) : null;
    return email && sid ? { email: normalizeEmail(email), sid } : null;
  }

  /**
   * One device at a time, latest sign-in wins: the first check after signing in on this device claims the
   * email for this session; later checks only read. If another device claimed it since, sign out here.
   */
  async status(): Promise<VipStatus | null> {
    const me = await this.who();
    if (!me) return null;
    const fresh = readClaimed() !== me.sid;
    const { data, error } = await this.db.rpc(fresh ? 'claim_vip_device' : 'my_vip');
    if (error) throw new Error(error.message);
    if (fresh) writeClaimed(me.sid);
    const r = data as { vip_until: string | null; current: boolean; claimed: boolean };
    if (r.claimed && !r.current) return this.replaced(me.email, r.vip_until);
    return vipStatusOf(me.email, r.vip_until, r.current);
  }

  watch(onChange: (s: VipStatus | null) => void) {
    let closed = false;
    const check = () => { if (!closed) this.status().then((s) => { if (!closed) onChange(s); }).catch(() => {}); };
    const timer = setInterval(check, VIP_RECHECK_MS);
    const onVisible = () => { if (document.visibilityState === 'visible') check(); };
    document.addEventListener('visibilitychange', onVisible);
    let channel: ReturnType<SupabaseClient['channel']> | null = null;
    void this.who().then((me) => {
      if (!me || closed) return;
      // Realtime delivers the own-row UPDATE (RLS) the moment another device claims the email.
      channel = this.db.channel(`vip-${me.sid}`)
        .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'vip_members', filter: `email=eq.${me.email}` },
          (p: { new: { current_session?: string | null; vip_until?: string } }) => {
            if (closed) return;
            if (p.new.current_session && p.new.current_session !== me.sid) {
              void this.replaced(me.email, p.new.vip_until ?? null).then(onChange);
            } else check();
          })
        .subscribe();
    });
    return () => {
      closed = true;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
      if (channel) void this.db.removeChannel(channel);
    };
  }

  async pack() {
    const { data, error } = await this.db.storage.from('vip-assets').download('packs/v1.json');
    if (error || !data) return null; // not VIP / not the current device (bucket policy) / offline
    try { return parsePack(JSON.parse(await data.text())); } catch { return null; }
  }

  private async replaced(email: string, vipUntil: string | null): Promise<VipStatus> {
    await this.signOut();
    return { ...vipStatusOf(email, vipUntil, false), replaced: true };
  }

  async signOut() {
    writeClaimed(null);
    await this.db.auth.signOut({ scope: 'local' });
  }
}

const CLAIMED_KEY = 'aummondex.vip.claimed';
function readClaimed() { try { return localStorage.getItem(CLAIMED_KEY); } catch { return null; } }
function writeClaimed(sid: string | null) {
  try { if (sid) localStorage.setItem(CLAIMED_KEY, sid); else localStorage.removeItem(CLAIMED_KEY); } catch { /* private mode */ }
}

/** `session_id` claim of a Supabase access token (JWT payload, base64url). */
export function sessionIdOf(jwt: string): string | null {
  try {
    const part = jwt.split('.')[1] ?? '';
    const json = atob(part.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(part.length / 4) * 4, '='));
    const sid = (JSON.parse(json) as { session_id?: unknown }).session_id;
    return typeof sid === 'string' ? sid : null;
  } catch { return null; }
}
