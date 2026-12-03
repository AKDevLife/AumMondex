import { describe, expect, it } from 'vitest';
import { findCalculator, progressiveTax } from '../../src/index.js';

const run = (id: string, v: Record<string, string>) => findCalculator(id)!.compute(v);
const out = (r: ReturnType<typeof run>) => (r.ok ? Object.fromEntries(r.outputs.map((o) => [o.label, o.value])) : r.errors);

describe('Thai tax & unit price calculators', () => {
  it('progressive tax brackets', () => {
    expect(progressiveTax(150_000).tax).toBe(0);
    expect(progressiveTax(300_000).tax).toBe(7_500);
    expect(progressiveTax(1_000_000).tax).toBe(7_500 + 20_000 + 37_500 + 50_000);
    expect(progressiveTax(6_000_000)).toMatchObject({ tax: 1_265_000 + 350_000, marginal: 0.35 });
  });
  it('income tax from salary', () => {
    const o = out(run('calc-income-tax', { income: '600000', sso: '9000', other: '', withheld: '25000' }));
    expect(o['ภาษีที่ต้องเสียทั้งปี']).toBe('20,600.00 บาท'); // net 431,000
    expect(o['เงินได้สุทธิ']).toBe('431,000.00 บาท');
    expect(o['ขอคืนได้']).toBe('4,400.00 บาท');
    expect(out(run('calc-income-tax', { income: '200000' }))['ภาษีที่ต้องเสียทั้งปี']).toBe('0.00 บาท');
    expect(out(run('calc-income-tax', { income: '-1' }))).toHaveProperty('income');
  });
  it('withholding with VAT', () => {
    const o = out(run('calc-withholding', { amount: '10000', rate: '3', vat: '7' }));
    expect(o['ยอดรับสุทธิ']).toBe('10,400.00 บาท');
    expect(o['ภาษีหัก ณ ที่จ่าย 3%']).toBe('300.00 บาท');
    expect(o['ยอดรวมตามใบแจ้งหนี้']).toBe('10,700.00 บาท');
  });
  it('unit price comparison', () => {
    expect(out(run('calc-unit-price', { pa: '45', qa: '500', pb: '80', qb: '1000', pc: '', qc: '' }))['คุ้มที่สุด']).toBe('B (ถูกกว่า A 11.11%)');
    expect(out(run('calc-unit-price', { pa: '10', qa: '1', pb: '20', qb: '2', pc: '', qc: '' }))['คุ้มที่สุด']).toBe('เท่ากัน');
    expect(out(run('calc-unit-price', { pa: '10', qa: '1', pb: '20', qb: '2', pc: '5', qc: '' }))).toHaveProperty('qc');
  });
});
