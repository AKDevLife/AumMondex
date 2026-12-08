import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { bmiClass, findCalculator, type CalcResult } from '../../src/index.js';
import { createAppRegistry } from '../../src/categories/index.js';

const run = (id: string, v: Record<string, string>) => findCalculator(id)!.compute(v);
const out = (r: CalcResult, label: string) => { if (!r.ok) throw new Error(JSON.stringify(r.errors)); return r.outputs.find((o) => o.label === label)?.value; };
const primary = (r: CalcResult) => { if (!r.ok) throw new Error(JSON.stringify(r.errors)); return r.outputs.find((o) => o.primary)!.value; };
const errs = (r: CalcResult) => (r.ok ? {} : r.errors);

describe('health calculators', () => {
  it('BMI + Asian cut-offs + healthy range', () => {
    const r = run('health-bmi', { height: '170', weight: '65' });
    expect(primary(r)).toBe('22.5');
    expect(out(r, 'เกณฑ์')).toBe('ปกติ');
    expect(out(r, 'ช่วงน้ำหนักปกติ (BMI 18.5–22.9)')).toBe('53.5–66.2 กก.');
    expect([18.4, 18.5, 22.9, 23, 24.9, 25, 29.9, 30].map(bmiClass)).toEqual(['น้ำหนักน้อย', 'ปกติ', 'ปกติ', 'น้ำหนักเกิน', 'น้ำหนักเกิน', 'อ้วนระดับ 1', 'อ้วนระดับ 1', 'อ้วนระดับ 2']);
    expect(errs(run('health-bmi', { height: '0', weight: '65' }))).toHaveProperty('height');
    expect(errs(run('health-bmi', { height: '170', weight: 'x' }))).toHaveProperty('weight');
  });
  it('water 30–35 ml/kg', () => {
    const r = run('health-water', { weight: '60' });
    expect(primary(r)).toBe('1.8–2.1 ลิตร/วัน');
    expect(out(r, 'มิลลิลิตร')).toBe('1,800–2,100 มล.');
    expect(errs(run('health-water', { weight: '-1' }))).toHaveProperty('weight');
  });
  it('ideal weight at BMI 22 is shown with BMI', () => {
    expect(out(run('health-bmi', { height: '180', weight: '70' }), 'น้ำหนักที่เหมาะสม (BMI 22)')).toBe('71.3 กก.');
  });
  it('calorie burn = MET × kg × h', () => {
    expect(primary(run('health-calorie-burn', { activity: 'run10', weight: '70', minutes: '30' }))).toBe('343 kcal');
    expect(errs(run('health-calorie-burn', { activity: 'run10', weight: '70', minutes: '0' }))).toHaveProperty('minutes');
    expect(errs(run('health-calorie-burn', { activity: 'nope', weight: '70', minutes: '10' }))).toHaveProperty('activity');
  });
  it('steps → distance', () => {
    expect(primary(run('health-steps', { sex: 'male', height: '160', steps: '10000' }))).toBe('6.64 กม.');
    expect(errs(run('health-steps', { sex: 'male', height: '170', steps: '1.5' }))).toHaveProperty('steps');
  });
  it('every health tool shows a disclaimer and a reference', () => {
    for (const id of ['health-bmi', 'health-water', 'health-calorie-burn', 'health-steps']) {
      const c = findCalculator(id)!;
      expect(c.disclaimer).toMatch(/ไม่ใช่การวินิจฉัยโรค/);
      expect((c.assumptions ?? []).join(' ')).toMatch(/อ้างอิง/);
    }
  });
});

describe('fitness data', () => {
  const registry = createAppRegistry();
  for (const id of ['fitness-activities']) {
    it(`${id}.json passes registry validation and has a caution`, () => {
      const { entries } = JSON.parse(readFileSync(`data/${id}.json`, 'utf8'));
      expect(entries.length).toBeGreaterThan(10);
      for (const e of entries) {
        expect(e.categoryId).toBe(id);
        expect(registry.validate(id, e.fields)).toEqual([]);
        expect(e.fields.caution).toMatch(/หยุดทันที/);
      }
    });
  }
  it("health tools sit on the home page (section has too few items)", () => {
    expect(registry.has("health")).toBe(false);
    expect(registry.roots().map((c) => c.id)).toEqual(expect.arrayContaining(["health-bmi", "health-water", "health-calorie-burn", "fitness-activities"]));
  });
});
