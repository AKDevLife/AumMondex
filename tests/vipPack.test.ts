import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FREE_PACK, packChoice, packOptions, parsePack } from '../src/services/vipPack.js';
import { promoActive } from '../src/services/vip.js';

const pack = parsePack(JSON.parse(readFileSync('supabase/vip-assets/packs/v1.json', 'utf8')));

describe('VIP content pack', () => {
  it('the uploaded pack file is valid and adds VIP items to every kind', () => {
    expect(pack).not.toBeNull();
    for (const k of ['music', 'clicks', 'dice', 'wheels', 'coins', 'bills', 'icons'] as const) {
      expect(pack![k].length, k).toBeGreaterThanOrEqual(4);
      expect(new Set(pack![k].map((i) => i.id)).size, k).toBe(pack![k].length);
      expect(pack![k].some((i) => i.id === 'default'), k).toBe(false);
    }
  });
  it('music presets are playable (chords, positive bar, known waveforms)', () => {
    for (const m of pack!.music) {
      expect(m.bar).toBeGreaterThan(0.5);
      expect(m.chords.every((c) => c.length >= 3 && c.every((f) => f > 50 && f < 2000))).toBe(true);
      expect(['sine', 'triangle', 'square', 'sawtooth']).toContain(m.wave);
    }
  });
  it('free users get one free item per kind; a saved VIP choice falls back without the pack', () => {
    expect(packOptions('dice', null)).toEqual(FREE_PACK.dice);
    expect(packChoice('dice', 'gold', null).id).toBe('default');
    expect(packChoice('dice', 'gold', pack).id).toBe('gold');
    expect(packOptions('music', pack)[0]!.id).toBe('default');
  });
  it('rejects malformed packs', () => {
    expect(parsePack(null)).toBeNull();
    expect(parsePack({ version: 2 })).toBeNull();
    expect(parsePack({ ...pack, dice: [{ id: 1 }] })).toBeNull();
  });
});

describe('VIP promotion', () => {
  it('is active only before its end', () => {
    const p = { perks: ['colors' as const], until: '2027-01-07T00:00:00+07:00', hidePayment: true };
    expect(promoActive(p, Date.parse(p.until) - 1)).toBe(true);
    expect(promoActive(p, Date.parse(p.until))).toBe(false);
    expect(promoActive(null)).toBe(false);
  });
});

describe('emoji support', () => {
  // Emoji from the "Symbols and Pictographs Extended-A" block (U+1FA70–U+1FAFF, Emoji 12+) show as empty boxes
  // on older Windows/browsers: keep icons to widely supported emoji.
  it('pack and app sources use no Extended-A emoji', () => {
    const files = ['supabase/vip-assets/packs/v1.json', 'src/services/vipPack.ts', 'src/categories/randomNumber.ts', 'src/categories/fitness.ts'];
    for (const f of files) expect(readFileSync(f, 'utf8'), f).not.toMatch(/[\u{1FA70}-\u{1FAFF}]/u);
  });
});
