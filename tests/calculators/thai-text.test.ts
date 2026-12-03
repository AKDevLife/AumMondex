import { describe, expect, it } from 'vitest';
import { bahtText, findCalculator, toArabicDigits, toThaiDigits } from '../../src/index.js';

describe('Thai text tools', () => {
  it('baht text (BAHTTEXT conventions)', () => {
    const cases: [number, string][] = [
      [0, 'ศูนย์บาทถ้วน'], [1, 'หนึ่งบาทถ้วน'], [11, 'สิบเอ็ดบาทถ้วน'], [21, 'ยี่สิบเอ็ดบาทถ้วน'], [101, 'หนึ่งร้อยเอ็ดบาทถ้วน'],
      [1250.5, 'หนึ่งพันสองร้อยห้าสิบบาทห้าสิบสตางค์'], [0.25, 'ยี่สิบห้าสตางค์'], [0.01, 'หนึ่งสตางค์'], [10.11, 'สิบบาทสิบเอ็ดสตางค์'],
      [1_000_000, 'หนึ่งล้านบาทถ้วน'], [1_000_001, 'หนึ่งล้านเอ็ดบาทถ้วน'], [21_000_000, 'ยี่สิบเอ็ดล้านบาทถ้วน'],
      [1_000_000_000_000, 'หนึ่งล้านล้านบาทถ้วน'], [120_000.999, 'หนึ่งแสนสองหมื่นเอ็ดบาทถ้วน'], [-5, 'ลบห้าบาทถ้วน'], [3.005, 'สามบาทหนึ่งสตางค์'],
    ];
    for (const [n, t] of cases) expect([n, bahtText(n)]).toEqual([n, t]);
  });
  it('digits', () => {
    expect(toThaiDigits('โทร 02-123')).toBe('โทร ๐๒-๑๒๓');
    expect(toArabicDigits('๑,๒๕๐ บาท')).toBe('1,250 บาท');
  });
  it('calculators', () => {
    const r = findCalculator('text-year')!.compute({ mode: 'be', year: '๒๕๖๙' });
    expect(r.ok && r.outputs[0]!.value).toBe('2026');
    const b = findCalculator('text-baht')!.compute({ amount: '1,250.50' });
    expect(b.ok && b.outputs[0]!.value).toBe('หนึ่งพันสองร้อยห้าสิบบาทห้าสิบสตางค์');
    expect(findCalculator('text-baht')!.compute({ amount: 'abc' }).ok).toBe(false);
  });
});
