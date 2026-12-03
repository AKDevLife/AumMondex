/** Public feedback ("ส่งความคิดเห็น"): kinds, limits, validation and the sender port the UI depends on. */

export const FEEDBACK_KINDS = [
  { id: 'improve', label: 'อยากให้ปรับปรุง', icon: '🛠️', placeholder: 'เช่น หน้าคำนวณ VAT อยากให้มีปุ่มคัดลอกผลลัพธ์' },
  { id: 'new_tool', label: 'ขอเครื่องมือใหม่', icon: '💡', placeholder: 'เช่น อยากได้เครื่องมือแปลงสกุลเงิน หรือคำนวณค่าไฟ' },
  { id: 'bug', label: 'แจ้งปัญหา', icon: '🐞', placeholder: 'เกิดอะไรขึ้น ที่หน้าไหน และใช้มือถือหรือคอมพิวเตอร์' },
  { id: 'other', label: 'อื่น ๆ', icon: '💬', placeholder: 'เล่าให้เราฟังได้เลย' },
] as const;
export type FeedbackKind = (typeof FEEDBACK_KINDS)[number]['id'];

export const FEEDBACK_STATUSES = [
  { id: 'new', label: 'ใหม่' },
  { id: 'in_progress', label: 'กำลังดำเนินการ' },
  { id: 'done', label: 'เสร็จแล้ว' },
  { id: 'dismissed', label: 'ไม่ดำเนินการ' },
] as const;
export type FeedbackStatus = (typeof FEEDBACK_STATUSES)[number]['id'];

/** Mirrors supabase/migrations/*_feedback.sql (the server enforces these). */
export const FEEDBACK_LIMITS = { perDay: 10, minLength: 5, maxLength: 2000, contactMax: 120, pageMax: 200 } as const;

export interface FeedbackInput { kind: FeedbackKind; message: string; page?: string; contact?: string }
export interface FeedbackItem {
  id: number;
  createdAt: string;
  updatedAt: string;
  kind: FeedbackKind;
  message: string;
  page: string | null;
  contact: string | null;
  status: FeedbackStatus;
  adminNote: string | null;
}

export class FeedbackRateLimitError extends Error {
  constructor() { super('ส่งความคิดเห็นครบจำนวนของวันนี้แล้ว'); this.name = 'FeedbackRateLimitError'; }
}

/** What the public UI depends on; implementations: Supabase RPC (production) or in-memory (dev/tests). */
export interface FeedbackSender { submit(input: FeedbackInput): Promise<{ remaining: number }> }

export function validateFeedback(input: FeedbackInput): string | null {
  if (!FEEDBACK_KINDS.some((k) => k.id === input.kind)) return 'เลือกหัวข้อก่อนนะ';
  const n = input.message.trim().length;
  if (n < FEEDBACK_LIMITS.minLength) return `พิมพ์รายละเอียดอย่างน้อย ${FEEDBACK_LIMITS.minLength} ตัวอักษร`;
  if (n > FEEDBACK_LIMITS.maxLength) return `ยาวได้ไม่เกิน ${FEEDBACK_LIMITS.maxLength.toLocaleString('th-TH')} ตัวอักษร`;
  if ((input.contact?.trim().length ?? 0) > FEEDBACK_LIMITS.contactMax) return `ช่องติดต่อกลับยาวได้ไม่เกิน ${FEEDBACK_LIMITS.contactMax} ตัวอักษร`;
  return null;
}

/** Dev/tests: same rules and daily limit as the server, kept in memory. */
export class InMemoryFeedbackSender implements FeedbackSender {
  readonly items: FeedbackInput[] = [];
  constructor(private readonly perDay: number = FEEDBACK_LIMITS.perDay) {}
  async submit(input: FeedbackInput) {
    const err = validateFeedback(input);
    if (err) throw new Error(err);
    if (this.items.length >= this.perDay) throw new FeedbackRateLimitError();
    this.items.push({ ...input, message: input.message.trim() });
    return { remaining: this.perDay - this.items.length };
  }
}

/** Loads the real sender on first use (keeps the Supabase client out of the initial bundle). */
export class LazyFeedbackSender implements FeedbackSender {
  private p?: Promise<FeedbackSender>;
  constructor(private readonly load: () => Promise<FeedbackSender>) {}
  async submit(input: FeedbackInput) {
    this.p ??= this.load();
    return (await this.p).submit(input);
  }
}

type RpcClient = { rpc(fn: string, args: Record<string, unknown>): PromiseLike<{ data: unknown; error: { code?: string; message: string } | null }> };

/** Production: `public.submit_feedback` RPC (rate-limited per IP on the server; 429 → FeedbackRateLimitError). */
export class RpcFeedbackSender implements FeedbackSender {
  constructor(private readonly db: RpcClient) {}
  async submit(input: FeedbackInput) {
    const err = validateFeedback(input);
    if (err) throw new Error(err);
    const { data, error } = await this.db.rpc('submit_feedback', {
      p_kind: input.kind, p_message: input.message.trim(), p_page: input.page ?? null, p_contact: input.contact?.trim() || null,
    });
    if (error) {
      if (error.code === 'PT429') throw new FeedbackRateLimitError();
      throw new Error(error.message);
    }
    return { remaining: Number((data as { remaining?: number } | null)?.remaining ?? 0) };
  }
}
