import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createAppRegistry } from '../src/categories/index.js';
import { MOVED_TOOLS } from '../src/categories/moved.js';

describe('merged tools keep old links', () => {
  const registry = createAppRegistry();
  const vercel = JSON.parse(readFileSync(new URL('../deploy/web/vercel.json', import.meta.url), 'utf8')) as { redirects: { source: string; destination: string; permanent: boolean }[] };
  it('every old id is gone, points to a registered tool, and has the same 301 on the host', () => {
    for (const [old, to] of Object.entries(MOVED_TOOLS)) {
      expect(registry.has(old)).toBe(false);
      const target = to.slice(1).split('?')[0]!;
      expect(target === '' || registry.has(target)).toBe(true); // '' = home
      const i = vercel.redirects.findIndex((r) => r.source === `/${old}`);
      expect(vercel.redirects[i]).toEqual({ source: `/${old}`, destination: to, permanent: true });
      expect(i).toBeLessThan(vercel.redirects.findIndex((r) => r.source === '/(.*)')); // before the catch-all
    }
  });
});

describe('merged calculators (withModes)', () => {
  it('routes by mode, renames clashing keys and maps their errors back', async () => {
    const { findCalculator } = await import('../src/calculators/index.js');
    const c = findCalculator('calc-percent')!;
    expect(c.inputs.map((i) => i.key)).toContain('vat_mode');
    const r = c.compute({ calc: 'vat', vat_mode: 'inclusive', amount: '107', rate: '7' });
    expect(r.ok && r.outputs.find((o) => o.primary)?.value).toBe('100.00 บาท');
    const bad = c.compute({ calc: 'discount', price: 'x' });
    expect(!bad.ok && bad.errors).toHaveProperty('price');
    expect(findCalculator('calc-vat')?.id).toBe('calc-vat'); // old id → original spec
  });
});
