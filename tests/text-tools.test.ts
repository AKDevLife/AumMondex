import { describe, expect, it } from 'vitest';
import { countText, generatePassword, passwordEntropy, seededRng, strengthLabel, validatePassword, PASSWORD_SETS } from '../src/index.js';
import { qrMatrix, qrSvgPath } from '../src/services/qr.js';
import { readdirSync } from 'node:fs';
import { appCategories } from '../src/categories/index.js';
import { pageHead, serviceWorker } from '../scripts/sitemap-plugin.js';

describe('password generator', () => {
  const rng = seededRng(7);
  it('respects length, includes every chosen set, avoids ambiguous chars', () => {
    for (let i = 0; i < 50; i++) {
      const pw = generatePassword({ length: 12, sets: ['lower', 'upper', 'digits', 'symbols'], avoidAmbiguous: true }, rng);
      expect(pw).toHaveLength(12);
      for (const set of Object.values(PASSWORD_SETS)) expect([...pw].some((c) => set.includes(c))).toBe(true);
      expect(pw).not.toMatch(/[l1IO0]/);
    }
    expect(generatePassword({ length: 8, sets: ['digits'], avoidAmbiguous: false }, rng)).toMatch(/^\d{8}$/);
  });
  it('validates and rates strength', () => {
    expect(validatePassword({ length: 5, sets: ['lower'], avoidAmbiguous: true })).toMatch('ความยาว');
    expect(validatePassword({ length: 10, sets: [], avoidAmbiguous: true })).toMatch('อย่างน้อย 1');
    expect(strengthLabel(passwordEntropy({ length: 6, sets: ['digits'], avoidAmbiguous: true })).level).toBe(0);
    expect(strengthLabel(passwordEntropy({ length: 16, sets: ['lower', 'upper', 'digits', 'symbols'], avoidAmbiguous: true })).level).toBe(3);
  });
});

describe('text counter', () => {
  it('counts English and Thai words', () => {
    expect(countText('')).toMatchObject({ chars: 0, words: 0, lines: 0, sentences: 0 });
    expect(countText('Hello world.\nSecond line!')).toMatchObject({ words: 4, lines: 2, sentences: 2, charsNoSpace: 22 });
    const th = countText('ฉันกินข้าว');
    expect(th.words).toBeGreaterThanOrEqual(2); // no spaces, still segmented
    expect(countText('ก่า').chars).toBe(2); // grapheme clusters (tone mark joins its base)
  });
});

describe('QR', () => {
  it('encodes ASCII and Thai (UTF-8); rejects empty/too long', () => {
    const m = qrMatrix('https://aum-mon-dex.vercel.app')!;
    expect(m.length).toBeGreaterThanOrEqual(21);
    expect(m[0]!.slice(0, 7).every(Boolean)).toBe(true); // finder pattern
    expect(qrMatrix('สวัสดีครับ', 'H')!.length).toBeGreaterThanOrEqual(21);
    expect(qrMatrix('')).toBeNull();
    expect(qrMatrix('x'.repeat(5000))).toBeNull();
    expect(qrSvgPath([[true, false], [false, true]]).size).toBe(10);
  });
});

describe('SEO + PWA build output', () => {
  it('every page has a share image (run `npm run og:images` after adding categories)', () => {
    const have = new Set(readdirSync('web/public/og'));
    const missing = ['home', ...appCategories.map((c) => c.id)].filter((id) => !have.has(`${id}.jpg`));
    expect(missing).toEqual([]);
  });
  it('page head escapes text and sets canonical/OG', () => {
    const h = pageHead('https://s', 'calc-vat', 'A "B" <C>', 'd & e');
    expect(h).toContain('<title>A &quot;B&quot; &lt;C&gt; | AumMondex</title>');
    expect(h).toContain('<link rel="canonical" href="https://s/calc-vat" />');
    expect(h).toContain('og:description" content="d &amp; e"');
    expect(h).toContain('og:image" content="https://s/og/calc-vat.jpg"');
    expect(pageHead('https://s', '', null, 'x')).toContain('og/home.jpg');
  });
  it('service worker only handles same-origin GET and versions its cache', () => {
    const sw = serviceWorker('abc', ['/', '/assets/x.js']);
    expect(sw).toContain("const CACHE = 'aummondex-abc'");
    expect(sw).toContain("if (req.method !== 'GET') return;");
    expect(sw).toContain('const DATA_ORIGIN = null;');
    expect(serviceWorker('abc', [], 'https://x.supabase.co')).toContain('const DATA_ORIGIN = "https://x.supabase.co";');
  });
});
