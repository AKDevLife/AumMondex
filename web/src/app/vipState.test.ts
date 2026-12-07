// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
// Tests cover paid VIP behaviour; the free trial is tested separately.
vi.mock('@core', async (orig) => ({ ...(await orig<typeof import('@core')>()), vipTrialActive: () => false }));

import { cachedVipActive } from './vipState';

afterEach(() => localStorage.clear());

describe('cached VIP state', () => {
  it('is active only until the cached expiry', () => {
    expect(cachedVipActive()).toBe(false);
    localStorage.setItem('aummondex.vip.cache', JSON.stringify({ until: '2026-02-01T00:00:00Z', email: 'a@b.co' }));
    expect(cachedVipActive(Date.parse('2026-01-15'))).toBe(true);
    expect(cachedVipActive(Date.parse('2026-02-02'))).toBe(false);
    localStorage.setItem('aummondex.vip.cache', '{bad');
    expect(cachedVipActive()).toBe(false);
  });
});
