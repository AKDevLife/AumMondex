import { describe, expect, it } from 'vitest';
import { roundToTotal, splitItemized } from '../../src/index.js';

describe('itemized bill split', () => {
  it('splits shared and personal items', () => {
    const r = splitItemized({ people: ['เอ', 'บี', 'ซี'], items: [
      { name: 'ส้มตำ', price: 90, sharedBy: [0, 1, 2] }, { name: 'ไก่ย่าง', price: 120, sharedBy: [0, 1] }, { name: 'เบียร์', price: 80, sharedBy: [2] },
    ] });
    expect(r.ok && r.people.map((p) => p.total)).toEqual([90, 90, 110]);
    expect(r.ok && r.total).toBe(290);
    expect(r.ok && r.people[0]!.items).toEqual([{ name: 'ส้มตำ', amount: 30 }, { name: 'ไก่ย่าง', amount: 60 }]);
  });
  it('service on food, VAT on food + service; totals add up exactly', () => {
    const r = splitItemized({ people: ['a', 'b', 'c'], items: [{ name: 'x', price: 100, sharedBy: [0, 1, 2] }], servicePct: 10, vatPct: 7 });
    if (!r.ok) throw new Error(r.error);
    expect(r.total).toBe(117.7); // 100 × 1.1 × 1.07
    expect(r.service).toBe(10);
    expect(r.vat).toBe(7.7);
    expect(r.people.map((p) => p.total).reduce((a, b) => a + b, 0)).toBeCloseTo(117.7, 10);
    expect(r.people.map((p) => p.total).sort()).toEqual([39.23, 39.23, 39.24]);
  });
  it('validates', () => {
    expect(splitItemized({ people: [], items: [] })).toMatchObject({ ok: false });
    expect(splitItemized({ people: ['a'], items: [{ name: 'x', price: 10, sharedBy: [] }] })).toEqual({ ok: false, error: 'x: เลือกคนที่หารอย่างน้อย 1 คน' });
    expect(splitItemized({ people: ['a'], items: [{ name: '', price: -1, sharedBy: [0] }] })).toEqual({ ok: false, error: 'รายการที่ 1: ราคาไม่ถูกต้อง' });
  });
  it('roundToTotal keeps the sum', () => {
    expect(roundToTotal([33.333, 33.333, 33.334])).toEqual([33.33, 33.33, 33.34]);
    expect(roundToTotal([10 / 3, 10 / 3, 10 / 3]).reduce((a, b) => a + b, 0)).toBeCloseTo(10, 10);
  });
});
