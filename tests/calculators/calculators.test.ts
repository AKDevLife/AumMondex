import { describe, expect, it } from 'vitest';
import { calculators, changeBreakdown, convertLinear, convertTemperature, evaluateExpression, findCalculator, fvAnnuity, loanPayment, parseDate, type CalcResult } from '../../src/index.js';

const run = (id: string, v: Record<string, string>, now?: Date) => findCalculator(id)!.compute(v, now);
const out = (r: CalcResult, label: string) => { if (!r.ok) throw new Error(JSON.stringify(r.errors)); return r.outputs.find((o) => o.label === label)?.value; };
const primary = (r: CalcResult) => { if (!r.ok) throw new Error(JSON.stringify(r.errors)); return r.outputs.find((o) => o.primary)!.value; };
const errs = (r: CalcResult) => (r.ok ? {} : r.errors);

describe('expression evaluator (basic calculator)', () => {
  it.each([['1+2×3', 7], ['(1+2)*3', 9], ['0.1+0.2', 0.3], ['10÷4', 2.5], ['-3+5', 2], ['50%×200', 100], ['2*-3', -6], ['1,000+1', 1001], ['2−−3', 5], ['((2))', 2]])('%s = %d', (e, v) => {
    expect(evaluateExpression(e)).toEqual({ ok: true, value: v });
  });
  it.each(['1/0', '1+', '(1', '', 'abc', '2)', '1..2'])('rejects %s', (e) => expect(evaluateExpression(e).ok).toBe(false));
});

describe('everyday', () => {
  it('percent: of / is / change + invalid', () => {
    expect(primary(run('calc-percent', { mode: 'of', a: '20', b: '150' }))).toBe('30');
    expect(primary(run('calc-percent', { mode: 'is', a: '30', b: '150' }))).toBe('20%');
    const up = run('calc-percent', { mode: 'change', a: '100', b: '120' });
    expect(out(up, 'เพิ่มขึ้น')).toBe('20%');
    expect(out(run('calc-percent', { mode: 'change', a: '100', b: '80' }), 'ลดลง')).toBe('20%');
    expect(errs(run('calc-percent', { mode: 'is', a: '1', b: '0' }))).toHaveProperty('b');
    expect(errs(run('calc-percent', { mode: 'of', a: 'x', b: '1' }))).toHaveProperty('a');
  });
  it('discount stacks multiplicatively', () => {
    const r = run('calc-discount', { price: '1000', d1: '20', d2: '10' });
    expect(primary(r)).toBe('720.00 บาท');
    expect(out(r, 'ประหยัดไป')).toBe('280.00 บาท');
    expect(out(r, 'ส่วนลดรวม')).toBe('28%');
    expect(primary(run('calc-discount', { price: '1000', d1: '0', d2: '' }))).toBe('1,000.00 บาท');
    expect(errs(run('calc-discount', { price: '1000', d1: '101' }))).toHaveProperty('d1');
  });
  it('VAT 7% add / extract', () => {
    expect(primary(run('calc-vat', { mode: 'exclusive', amount: '100', rate: '7' }))).toBe('107.00 บาท');
    const r = run('calc-vat', { mode: 'inclusive', amount: '107', rate: '7' });
    expect(primary(r)).toBe('100.00 บาท');
    expect(out(r, 'VAT 7%')).toBe('7.00 บาท');
  });
  it('split bill rounds up to the satang so the bill is covered', () => {
    const r = run('calc-split', { total: '1000', people: '3' });
    expect(primary(r)).toBe('333.34 บาท');
    expect(out(r, 'เงินที่เก็บได้รวม')).toBe('1,000.02 บาท');
    expect(errs(run('calc-split', { total: '100', people: '0' }))).toHaveProperty('people');
    expect(errs(run('calc-split', { total: '100', people: '2.5' }))).toHaveProperty('people');
  });
  it('change + Thai denominations', () => {
    expect(changeBreakdown(63)).toEqual([{ value: 50, count: 1 }, { value: 10, count: 1 }, { value: 2, count: 1 }, { value: 1, count: 1 }]);
    expect(changeBreakdown(0.75)).toEqual([{ value: 0.5, count: 1 }, { value: 0.25, count: 1 }]);
    expect(changeBreakdown(1885)).toEqual([{ value: 1000, count: 1 }, { value: 500, count: 1 }, { value: 100, count: 3 }, { value: 50, count: 1 }, { value: 20, count: 1 }, { value: 10, count: 1 }, { value: 5, count: 1 }]);
    expect(primary(run('calc-change', { price: '37', paid: '100' }))).toBe('63.00 บาท');
    expect(errs(run('calc-change', { price: '100', paid: '50' })).paid).toContain('ขาดอีก 50.00 บาท');
  });
  it('average / median', () => {
    const r = run('calc-average', { list: '4, 1\n3 2' });
    expect(primary(r)).toBe('2.5');
    expect(out(r, 'มัธยฐาน')).toBe('2.5');
    expect(out(run('calc-average', { list: '5 1 9' }), 'มัธยฐาน')).toBe('5');
    expect(errs(run('calc-average', { list: '1 a' }))).toHaveProperty('list');
    expect(errs(run('calc-average', { list: '  ' }))).toHaveProperty('list');
  });
  it('ratio simplify + solve X', () => {
    expect(primary(run('calc-ratio', { a: '10', b: '15' }))).toBe('2 : 3');
    expect(primary(run('calc-ratio', { a: '0.5', b: '1.5' }))).toBe('1 : 3');
    expect(out(run('calc-ratio', { a: '10', b: '15', c: '4' }), 'X')).toBe('6');
    expect(errs(run('calc-ratio', { a: '0', b: '1' }))).toHaveProperty('a');
  });
});

describe('finance (textbook values)', () => {
  it('annuity / loan helpers', () => {
    expect(fvAnnuity(1000, 0.01, 12)).toBeCloseTo(12682.50, 2);
    expect(fvAnnuity(1000, 0, 12)).toBe(12000);
    expect(loanPayment(100000, 0.01, 12)).toBeCloseTo(8884.88, 2);
    expect(loanPayment(1200, 0, 12)).toBe(100);
  });
  it('simple & compound interest', () => {
    expect(primary(run('calc-compound-interest', { calc: 'simple', p: '10000', r: '5', t: '2' }))).toBe('1,000.00 บาท');
    expect(primary(run('calc-compound-interest', { p: '10000', r: '5', t: '10', n: '1' }))).toBe('16,288.95 บาท');
    const m = run('calc-compound-interest', { p: '10000', r: '5', t: '10', n: '12' });
    expect(primary(m)).toBe('16,470.09 บาท');
    expect(out(m, 'อัตราผลตอบแทนที่แท้จริงต่อปี (EAR)')).toBe('5.116%');
    expect(errs(run('calc-compound-interest', { calc: 'simple', p: '-1', r: '5', t: '1' }))).toHaveProperty('p');
  });
  it('savings, goal, loan, ROI', () => {
    expect(primary(run('calc-savings-goal', { calc: 'monthly', pmt: '1000', r: '0', years: '1' }))).toBe('12,000.00 บาท');
    expect(primary(run('calc-savings-goal', { calc: 'monthly', pmt: '1000', r: '12', years: '1' }))).toBe('12,682.50 บาท');
    expect(primary(run('calc-savings-goal', { goal: '12000', years: '1', r: '0' }))).toBe('1,000.00 บาท');
    expect(primary(run('calc-savings-goal', { goal: '1000', years: '1', r: '0', initial: '5000' }))).toBe('0.00 บาท');
    expect(primary(run('calc-loan', { p: '100000', r: '12', months: '12', type: 'amortized' }))).toBe('8,884.88 บาท');
    expect(primary(run('calc-loan', { p: '100000', r: '5', months: '12', type: 'flat' }))).toBe('8,750.00 บาท');
    expect(errs(run('calc-loan', { p: '100000', r: '5', months: '0' }))).toHaveProperty('months');
    const roi = run('calc-roi', { start: '100', end: '150', years: '2' });
    expect(primary(roi)).toBe('50%');
    expect(out(roi, 'ผลตอบแทนเฉลี่ยต่อปี (CAGR)')).toBe('22.47%');
    expect(findCalculator('calc-loan')!.disclaimer).toMatch(/ไม่ใช่คำแนะนำ/);
  });
});

describe('date & time', () => {
  it('parses only real calendar dates', () => {
    expect(parseDate('2026-02-30')).toBeNull();
    expect(parseDate('2024-02-29')).not.toBeNull();
    expect(parseDate('26-1-1')).toBeNull();
  });
  it('age incl. leap-day birthday; birth after as-of rejected', () => {
    expect(primary(run('calc-age', { birth: '2000-02-29', asof: '2026-12-02' }))).toBe('26 ปี 9 เดือน 3 วัน');
    expect(primary(run('calc-age', { birth: '2000-01-15', asof: '2000-01-15' }))).toBe('0 ปี 0 เดือน 0 วัน');
    expect(errs(run('calc-age', { birth: '2030-01-01', asof: '2026-01-01' }))).toHaveProperty('birth');
  });
  it('days between (+ inclusive, business days)', () => {
    const r = run('calc-days-between', { from: '2026-01-01', to: '2026-01-31', inclusive: 'no' });
    expect(primary(r)).toBe('30 วัน');
    expect(out(r, 'วันทำการ (จ–ศ ไม่รวมวันหยุด)')).toBe('20 วัน'); // 22 weekdays − 1–2 ม.ค. (BOT)
    expect(primary(run('calc-days-between', { from: '2026-01-31', to: '2026-01-01', inclusive: 'yes' }))).toBe('31 วัน');
  });
  it('countdown relative to now', () => {
    const now = new Date(2026, 11, 2, 15, 0);
    expect(primary(run('calc-days-between', { calc: 'countdown', target: '2026-12-31' }, now))).toBe('29 วัน');
    expect(primary(run('calc-days-between', { calc: 'countdown', target: '2026-12-02' }, now))).toBe('วันนี้!');
    expect(out(run('calc-days-between', { calc: 'countdown', target: '2026-11-30' }, now), 'ผ่านมาแล้ว')).toBe('2 วัน');
  });
  it('time between crosses midnight; break validation', () => {
    expect(primary(run('calc-time-between', { start: '22:00', end: '06:30' }))).toBe('8 ชั่วโมง 30 นาที');
    expect(primary(run('calc-time-between', { start: '09:00', end: '18:00', break: '60' }))).toBe('8 ชั่วโมง 0 นาที');
    expect(errs(run('calc-time-between', { start: '09:00', end: '10:00', break: '90' }))).toHaveProperty('break');
    expect(errs(run('calc-time-between', { start: '25:00', end: '10:00' }))).toHaveProperty('start');
  });
  it('due date skips weekends in business mode', () => {
    expect(primary(run('calc-days-between', { calc: 'due', start: '2026-11-27', days: '1', mode: 'business' }))).toContain('จันทร์');
    expect(primary(run('calc-days-between', { calc: 'due', start: '2026-11-27', days: '1', mode: 'business' }))).toContain('30 พฤศจิกายน 2569');
    expect(primary(run('calc-days-between', { calc: 'due', start: '2026-12-04', days: '1', mode: 'calendar' }))).toContain('5 ธันวาคม 2569');
  });
});

describe('units', () => {
  it('linear conversions', () => {
    expect(convertLinear('length', 1, 'km', 'm')).toBe(1000);
    expect(convertLinear('length', 1, 'mi', 'km')).toBeCloseTo(1.609344, 9);
    expect(convertLinear('area', 1, 'rai', 'sqwa')).toBe(400);
    expect(convertLinear('weight', 1, 'lb', 'g')).toBeCloseTo(453.59237, 6);
    expect(convertLinear('speed', 36, 'kmh', 'mps')).toBeCloseTo(10, 9);
    expect(convertLinear('time', 1, 'd', 'h')).toBe(24);
    expect(convertLinear('length', 1, 'nope', 'm')).toBeNull();
  });
  it('temperature incl. absolute zero', () => {
    expect(convertTemperature(100, 'c', 'f')).toBe(212);
    expect(convertTemperature(-40, 'f', 'c')).toBeCloseTo(-40, 9);
    expect(convertTemperature(0, 'k', 'c')).toBeCloseTo(-273.15, 9);
    expect(convertTemperature(-300, 'c', 'k')).toBeNull();
    expect(errs(run('calc-unit-temperature', { value: '-500', from: 'c', to: 'f' }))).toHaveProperty('value');
    expect(errs(run('calc-unit-length', { value: '-1', from: 'm', to: 'km' }))).toHaveProperty('value');
  });
});

describe('every calculator', () => {
  it('has unique id, formula, valid group; never throws on empty or garbage input', () => {
    expect(new Set(calculators.map((c) => c.id)).size).toBe(calculators.length);
    expect(calculators.length).toBe(37); // 27 calculators (+ keypad = 28 tools) + 3 Thai text + 6 health + workout routine
    for (const c of calculators) {
      expect(c.formula.length).toBeGreaterThan(10);
      const empty = Object.fromEntries(c.inputs.map((i) => [i.key, '']));
      const junk = Object.fromEntries(c.inputs.map((i) => [i.key, 'abc']));
      expect(() => c.compute(empty)).not.toThrow();
      expect(() => c.compute(junk)).not.toThrow();
      if (c.id !== 'text-thai-digits') expect(c.compute(junk).ok).toBe(false); // free-text input accepts any text
    }
  });
});

describe('Thai holidays (BOT) in business-day calculators', () => {
  it('days-between excludes bank holidays: Apr 2026 has Chakri + 3 Songkran on weekdays', () => {
    const r = run('calc-days-between', { from: '2026-04-01', to: '2026-04-30', inclusive: 'yes' });
    if (!r.ok) throw new Error();
    // 22 weekdays in April 2026 − 4 holidays (6, 13, 14, 15)
    expect(r.outputs.find((o) => o.label.startsWith('วันทำการ'))?.value).toBe('18 วัน');
    expect(r.outputs.find((o) => o.label.startsWith('วันหยุดนักขัตฤกษ์'))?.value).toBe('4 วัน');
    expect(r.outputs.some((o) => o.label === 'หมายเหตุ')).toBe(false);
  });
  it('due-date skips substitution day: Fri 29 May 2026 + 1 business day → Tue 2 Jun (Mon 1 Jun = ชดเชยวิสาขบูชา)', () => {
    const r = run('calc-days-between', { calc: 'due', start: '2026-05-29', days: '1', mode: 'business' });
    if (!r.ok) throw new Error();
    expect(r.outputs[0]!.value).toContain('อังคาร');
    expect(r.outputs[0]!.value).toContain('2 มิถุนายน 2569');
    expect(r.outputs[1]!.value).toContain('ชดเชยวันวิสาขบูชา');
  });
  it('warns when a year has no holiday data', () => {
    const r = run('calc-days-between', { from: '2030-01-01', to: '2030-01-10', inclusive: 'no' });
    if (!r.ok) throw new Error();
    expect(r.outputs.find((o) => o.label === 'หมายเหตุ')?.value).toContain('2573');
  });
});
