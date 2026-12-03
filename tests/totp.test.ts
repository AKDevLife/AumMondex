import { describe, expect, it, vi } from 'vitest';
import { totp, verifyMfa } from '../scripts/totp.mjs';

const SECRET = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ'; // RFC 6238 SHA-1 test key "12345678901234567890"

describe('TOTP (RFC 6238 vectors, 6 digits)', () => {
  it.each([[59, '287082'], [1111111109, '081804'], [1111111111, '050471'], [1234567890, '005924'], [2000000000, '279037']])('T=%i → %s', (t, code) => {
    expect(totp(SECRET, t * 1000)).toBe(code);
  });
  it('rejects a non-base32 secret', () => expect(() => totp('not-base32!')).toThrow());
});

describe('verifyMfa', () => {
  it('verifies with the verified TOTP factor', async () => {
    const challengeAndVerify = vi.fn().mockResolvedValue({ error: null });
    const c = { auth: { mfa: { listFactors: vi.fn().mockResolvedValue({ data: { totp: [{ id: 'u', status: 'unverified' }, { id: 'v', status: 'verified' }] }, error: null }), challengeAndVerify } } };
    await verifyMfa(c as never, SECRET);
    expect(challengeAndVerify).toHaveBeenCalledWith({ factorId: 'v', code: expect.stringMatching(/^\d{6}$/) });
  });
  it('fails clearly without a verified factor', async () => {
    const c = { auth: { mfa: { listFactors: vi.fn().mockResolvedValue({ data: { totp: [] }, error: null }) } } };
    await expect(verifyMfa(c as never, SECRET)).rejects.toThrow(/no verified TOTP factor/);
  });
});
