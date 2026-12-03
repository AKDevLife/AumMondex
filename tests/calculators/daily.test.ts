import { describe, expect, it } from 'vitest';
import { findCalculator, shareUrl, valuesFromUrl } from '../../src/index.js';

const run = (id: string, v: Record<string, string>) => findCalculator(id)!.compute(v);
const out = (r: ReturnType<typeof run>) => (r.ok ? Object.fromEntries(r.outputs.map((o) => [o.label, o.value])) : r.errors);

describe('daily calculators', () => {
  it('fuel cost, round trip, split', () => {
    const o = out(run('calc-fuel', { km: '150', trip: 'round', kmpl: '15', price: '35', people: '4' }));
    expect(o['ค่าน้ำมันทั้งหมด']).toBe('700.00 บาท'); // 300 km / 15 = 20 L × 35
    expect(o['ต่อคน (4 คน)']).toBe('175.00 บาท');
    expect(o['ใช้น้ำมัน']).toBe('20 ลิตร');
    expect(out(run('calc-fuel', { km: '0', trip: 'one', kmpl: '15', price: '35' }))).toHaveProperty('km');
  });
  it('0% installment vs cash', () => {
    expect(out(run('calc-installment', { price: '10000', months: '10', discount: '5', rate: '0' }))['ทางที่คุ้มกว่า']).toBe('จ่ายสดคุ้มกว่า 500.00 บาท');
    expect(out(run('calc-installment', { price: '10000', months: '10', discount: '0', rate: '' }))['ทางที่คุ้มกว่า']).toBe('เท่ากัน');
    const r = out(run('calc-installment', { price: '12000', months: '12', discount: '0', rate: '6' }));
    expect(r['ทางที่คุ้มกว่า']).toMatch(/^ผ่อน 0% คุ้มกว่า/);
    expect(r['ผ่อน 12 เดือน']).toBe('1,000.00 บาท / เดือน');
  });
  it('work hours and OT pay, overnight', () => {
    const o = out(run('calc-work-hours', { start: '09:00', end: '20:00', break: '60', normal: '8', wage: '400', ot: '1.5' }));
    expect(o['ชั่วโมง OT']).toBe('2 ชม. 0 นาที');
    expect(o['ค่า OT (1.5 เท่า)']).toBe('150.00 บาท'); // 50/h × 1.5 × 2
    expect(o['รวมวันนี้']).toBe('550.00 บาท');
    expect(out(run('calc-work-hours', { start: '22:00', end: '07:00', break: '60', normal: '8', wage: '', ot: '1.5' }))['ทำงานจริง']).toBe('8 ชม. 0 นาที');
    expect(out(run('calc-work-hours', { start: '09:00', end: '10:00', break: '90', normal: '8', ot: '1.5' }))).toHaveProperty('break');
  });
});

describe('shareable calculator links', () => {
  const spec = findCalculator('calc-vat')!;
  it('round-trips inputs through the URL and ignores junk', () => {
    const url = shareUrl(spec, { mode: 'inclusive', amount: '107', rate: '7', other: 'x' }, 'https://s/calc-vat');
    expect(url).toMatch(/^https:\/\/s\/calc-vat\?/);
    const back = valuesFromUrl(spec, url.slice(url.indexOf('?')));
    expect(back).toEqual({ mode: 'inclusive', amount: '107', rate: '7' });
    expect(valuesFromUrl(spec, '?mode=not-an-option')).not.toHaveProperty('mode');
    expect(shareUrl(spec, {}, 'https://s/x')).toBe('https://s/x');
  });
});
