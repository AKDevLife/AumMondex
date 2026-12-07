/** VIP (monthly, manual PromptPay + slip, admin approval). UI talks to `VipService` only. */
import type { VipPack } from './vipPack.js';

/** Free VIP trial for everyone (decision 2026-12-07): VIP looks unlocked without sign-in until this time; payment QR hidden meanwhile. */
export const VIP_TRIAL_UNTIL = '2027-01-07T00:00:00+07:00';
export const vipTrialActive = (now = Date.now()) => now < Date.parse(VIP_TRIAL_UNTIL);

export const VIP_LIMITS = {
  perDay: 5,
  maxBytes: 5 * 1024 * 1024,
  types: { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' } as Record<string, string>,
} as const;

/**
 * Static PromptPay Thai QR of the account that receives VIP payments (from the owner's K PLUS QR).
 * The /vip page adds the current price to it (promptPayWithAmount), so the bank app shows the amount.
 */
export const VIP_PAYMENT_QR = '00020101021129390016A000000677010111031500499904486592053037645802TH63045AD8';

export interface VipStatus {
  email: string;
  /** ISO time; null = never approved. */
  vipUntil: string | null;
  /** VIP is usable here: not expired AND this device is the email's current device. */
  active: boolean;
  /** This device was replaced by a newer sign-in elsewhere (one device at a time; it is signed out). */
  replaced?: boolean;
}

/** How often an open page re-checks the device binding when Realtime is unavailable. */
export const VIP_RECHECK_MS = 60_000;

export interface VipService {
  price(): Promise<number>;
  /** Registers the request, then uploads the slip to the path the server returned. */
  submitRequest(email: string, slip: Blob & { type: string }): Promise<{ remaining: number }>;
  /** Emails a one-time sign-in link back to `redirectTo` (creates the auth user on first use). */
  sendLink(email: string, redirectTo: string): Promise<void>;
  /** Status of the signed-in email on this device (null = not signed in). Completes a sign-in link in the URL. */
  status(): Promise<VipStatus | null>;
  /**
   * Calls `onChange` when this device's VIP status changes (Realtime push when another device takes over,
   * plus a periodic and on-focus re-check). Returns an unsubscribe function.
   */
  watch(onChange: (s: VipStatus | null) => void): () => void;
  /** VIP content pack from the private bucket — only the current VIP session can download it (else null). */
  pack(): Promise<VipPack | null>;
  signOut(): Promise<void>;
}

export class VipRateLimitError extends Error {
  constructor() { super('ส่งคำขอครบจำนวนต่อวันแล้ว ลองใหม่พรุ่งนี้'); }
}

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
export const normalizeEmail = (e: string) => e.trim().toLowerCase();

export function validateVipEmail(email: string): string | null {
  const e = normalizeEmail(email);
  if (!e) return 'กรอกอีเมลก่อนนะ';
  if (e.length > 254 || !EMAIL_RE.test(e)) return 'รูปแบบอีเมลไม่ถูกต้อง';
  return null;
}

export function validateSlip(slip: { size: number; type: string } | null | undefined): string | null {
  if (!slip) return 'แนบรูปสลิปก่อนนะ';
  if (!VIP_LIMITS.types[slip.type]) return 'รองรับเฉพาะรูป JPG, PNG หรือ WEBP';
  if (slip.size > VIP_LIMITS.maxBytes) return 'รูปสลิปต้องไม่เกิน 5 MB';
  return null;
}

export const vipStatusOf = (email: string, vipUntil: string | null, current = true, now = Date.now()): VipStatus =>
  ({ email, vipUntil, active: current && vipUntil !== null && Date.parse(vipUntil) > now });

/**
 * Dev/tests: same validation and daily limit as the server. `openLink()` simulates clicking the emailed link;
 * `signInElsewhere()` simulates the same email signing in on another device (this one is replaced).
 */
export class InMemoryVipService implements VipService {
  readonly requests: { email: string; size: number }[] = [];
  readonly members = new Map<string, string>();
  private signedIn: string | null = null;
  private linkFor: string | null = null;
  private readonly listeners = new Set<(s: VipStatus | null) => void>();
  /** Pack served to an active VIP (tests set it; the static build ships none). */
  packData: VipPack | null = null;
  async pack() { const st = await this.status(); return st?.active ? this.packData : null; }
  watch(onChange: (s: VipStatus | null) => void) { this.listeners.add(onChange); return () => { this.listeners.delete(onChange); }; }
  signInElsewhere() {
    if (!this.signedIn) return;
    const replaced: VipStatus = { ...vipStatusOf(this.signedIn, this.members.get(this.signedIn) ?? null, false), replaced: true };
    this.signedIn = null;
    this.listeners.forEach((l) => l(replaced));
  }
  async price() { return 39; }
  async submitRequest(email: string, slip: Blob & { type: string }) {
    const err = validateVipEmail(email) ?? validateSlip(slip);
    if (err) throw new Error(err);
    if (this.requests.length >= VIP_LIMITS.perDay) throw new VipRateLimitError();
    this.requests.push({ email: normalizeEmail(email), size: slip.size });
    return { remaining: VIP_LIMITS.perDay - this.requests.length };
  }
  async sendLink(email: string, _redirectTo?: string) { const err = validateVipEmail(email); if (err) throw new Error(err); this.linkFor = normalizeEmail(email); }
  openLink() { if (!this.linkFor) throw new Error('no link sent'); this.signedIn = this.linkFor; this.linkFor = null; }
  async status() { return this.signedIn ? vipStatusOf(this.signedIn, this.members.get(this.signedIn) ?? null) : null; }
  async signOut() { this.signedIn = null; }
}

/** Loads the real service on first use (keeps the Supabase client out of the initial bundle). */
export class LazyVipService implements VipService {
  private p?: Promise<VipService>;
  constructor(private readonly load: () => Promise<VipService>) {}
  private get s() { return (this.p ??= this.load()); }
  async price() { return (await this.s).price(); }
  async submitRequest(email: string, slip: Blob & { type: string }) { return (await this.s).submitRequest(email, slip); }
  async sendLink(email: string, redirectTo: string) { return (await this.s).sendLink(email, redirectTo); }
  async status() { return (await this.s).status(); }
  watch(onChange: (s: VipStatus | null) => void) {
    let stop: (() => void) | null = null, closed = false;
    void this.s.then((svc) => { if (!closed) stop = svc.watch(onChange); });
    return () => { closed = true; stop?.(); };
  }
  async pack() { return (await this.s).pack(); }
  async signOut() { return (await this.s).signOut(); }
}
