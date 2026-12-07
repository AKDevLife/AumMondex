/** VIP (monthly, manual PromptPay + slip, admin approval). UI talks to `VipService` only. */

export const VIP_LIMITS = {
  perDay: 5,
  maxBytes: 5 * 1024 * 1024,
  types: { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' } as Record<string, string>,
} as const;

/** Placeholder PromptPay payload until the real account is set (the QR just encodes this text). */
export const VIP_PAYMENT_QR = 'test';

export interface VipStatus {
  email: string;
  /** ISO time; null = never approved. */
  vipUntil: string | null;
  active: boolean;
}

export interface VipService {
  price(): Promise<number>;
  /** Registers the request, then uploads the slip to the path the server returned. */
  submitRequest(email: string, slip: Blob & { type: string }): Promise<{ remaining: number }>;
  /** Emails a one-time sign-in link back to `redirectTo` (creates the auth user on first use). */
  sendLink(email: string, redirectTo: string): Promise<void>;
  /** Status of the signed-in email on this device (null = not signed in). Completes a sign-in link in the URL. */
  status(): Promise<VipStatus | null>;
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

export const vipStatusOf = (email: string, vipUntil: string | null, now = Date.now()): VipStatus =>
  ({ email, vipUntil, active: vipUntil !== null && Date.parse(vipUntil) > now });

/** Dev/tests: same validation and daily limit as the server; `openLink()` simulates clicking the emailed link. */
export class InMemoryVipService implements VipService {
  readonly requests: { email: string; size: number }[] = [];
  readonly members = new Map<string, string>();
  private signedIn: string | null = null;
  private linkFor: string | null = null;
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
  async signOut() { return (await this.s).signOut(); }
}
