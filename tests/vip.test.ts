import { describe, expect, it } from 'vitest';
import { InMemoryVipService, LazyVipService, VipRateLimitError, VIP_LIMITS, validateSlip, validateVipEmail, vipStatusOf } from '../src/services/vip.js';

const img = (type = 'image/png', size = 1000) => new Blob([new Uint8Array(size)], { type });

describe('VIP validation', () => {
  it('emails', () => {
    expect(validateVipEmail('  A@B.co ')).toBeNull();
    expect(validateVipEmail('')).toMatch(/กรอกอีเมล/);
    expect(validateVipEmail('nope')).toMatch(/รูปแบบ/);
  });
  it('slips', () => {
    expect(validateSlip(null)).toMatch(/แนบ/);
    expect(validateSlip({ type: 'application/pdf', size: 1 })).toMatch(/JPG/);
    expect(validateSlip({ type: 'image/jpeg', size: VIP_LIMITS.maxBytes + 1 })).toMatch(/5 MB/);
    expect(validateSlip({ type: 'image/webp', size: 10 })).toBeNull();
  });
  it('status from expiry', () => {
    expect(vipStatusOf('a@b.co', null).active).toBe(false);
    expect(vipStatusOf('a@b.co', '2026-01-02T00:00:00Z', Date.parse('2026-01-01')).active).toBe(true);
    expect(vipStatusOf('a@b.co', '2026-01-02T00:00:00Z', Date.parse('2026-01-03')).active).toBe(false);
  });
});

describe('InMemoryVipService (+ Lazy wrapper)', () => {
  it('submits up to the daily limit, normalizes email', async () => {
    const m = new InMemoryVipService();
    const s = new LazyVipService(async () => m);
    expect(await s.price()).toBe(39);
    for (let i = 0; i < VIP_LIMITS.perDay; i++) await s.submitRequest(' X@Y.co ', img());
    expect(m.requests[0]!.email).toBe('x@y.co');
    await expect(s.submitRequest('x@y.co', img())).rejects.toBeInstanceOf(VipRateLimitError);
    await expect(new InMemoryVipService().submitRequest('x@y.co', img('text/plain'))).rejects.toThrow(/JPG/);
  });
  it('email link sign-in shows own status; sign-out clears it', async () => {
    const m = new InMemoryVipService();
    m.members.set('x@y.co', new Date(Date.now() + 86400000).toISOString());
    expect(await m.status()).toBeNull();
    await expect(m.sendLink('bad', '/vip')).rejects.toThrow();
    await m.sendLink('X@y.co', '/vip');
    expect(await m.status()).toBeNull();
    m.openLink();
    expect((await m.status())?.active).toBe(true);
    expect((await m.status())?.email).toBe('x@y.co');
    await m.signOut();
    expect(await m.status()).toBeNull();
  });
});
