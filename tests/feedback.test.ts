import { describe, expect, it } from 'vitest';
import { FEEDBACK_LIMITS, FeedbackRateLimitError, InMemoryFeedbackSender, LazyFeedbackSender, RpcFeedbackSender, validateFeedback } from '../src/index.js';

describe('feedback', () => {
  it('validates kind, length and contact like the server', () => {
    expect(validateFeedback({ kind: 'bug', message: 'ปุ่มกดไม่ได้' })).toBeNull();
    expect(validateFeedback({ kind: 'x' as never, message: 'hello world' })).toMatch(/หัวข้อ/);
    expect(validateFeedback({ kind: 'bug', message: '  hi  ' })).toMatch(/อย่างน้อย/);
    expect(validateFeedback({ kind: 'bug', message: 'a'.repeat(FEEDBACK_LIMITS.maxLength + 1) })).toMatch(/ไม่เกิน/);
    expect(validateFeedback({ kind: 'bug', message: 'hello world', contact: 'c'.repeat(121) })).toMatch(/ติดต่อกลับ/);
  });

  it('in-memory sender enforces the daily limit', async () => {
    const s = new InMemoryFeedbackSender(2);
    expect(await s.submit({ kind: 'other', message: 'first one' })).toEqual({ remaining: 1 });
    expect(await s.submit({ kind: 'other', message: 'second one' })).toEqual({ remaining: 0 });
    await expect(s.submit({ kind: 'other', message: 'third one' })).rejects.toBeInstanceOf(FeedbackRateLimitError);
  });

  it('rpc sender calls submit_feedback, maps PT429 to a rate-limit error and loads lazily', async () => {
    const calls: unknown[] = [];
    let reply: { data: unknown; error: { code?: string; message: string } | null } = { data: { ok: true, remaining: 7 }, error: null };
    const db = { rpc: async (fn: string, args: Record<string, unknown>) => { calls.push([fn, args]); return reply; } };
    let loads = 0;
    const s = new LazyFeedbackSender(async () => { loads++; return new RpcFeedbackSender(db); });
    expect(await s.submit({ kind: 'new_tool', message: '  แปลงสกุลเงิน ', page: '/', contact: ' ' })).toEqual({ remaining: 7 });
    expect(calls[0]).toEqual(['submit_feedback', { p_kind: 'new_tool', p_message: 'แปลงสกุลเงิน', p_page: '/', p_contact: null }]);
    reply = { data: null, error: { code: 'PT429', message: 'rate_limited' } };
    await expect(s.submit({ kind: 'bug', message: 'hello world' })).rejects.toBeInstanceOf(FeedbackRateLimitError);
    reply = { data: null, error: { code: '22023', message: 'invalid kind' } };
    await expect(s.submit({ kind: 'bug', message: 'hello world' })).rejects.toThrow('invalid kind');
    expect(loads).toBe(1);
  });
});
