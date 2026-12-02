import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { bmiClass, bmrMifflin, buildRoutine, findCalculator, type CalcResult } from '../../src/index.js';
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
  it('BMR Mifflin-St Jeor (textbook values)', () => {
    expect(bmrMifflin(70, 175, 30, 'male')).toBeCloseTo(1648.75);
    expect(bmrMifflin(60, 165, 30, 'female')).toBeCloseTo(1320.25);
    expect(primary(run('health-bmr', { sex: 'male', age: '30', height: '175', weight: '70' }))).toBe('1,649 kcal/วัน');
    expect(errs(run('health-bmr', { sex: 'male', age: '30.5', height: '175', weight: '70' }))).toHaveProperty('age');
    expect(errs(run('health-bmr', { sex: 'male', age: '10', height: '175', weight: '70' }))).toHaveProperty('age');
  });
  it('TDEE = BMR × activity factor', () => {
    const r = run('health-tdee', { sex: 'male', age: '30', height: '175', weight: '70', activity: '1.55' });
    expect(primary(r)).toBe('2,556 kcal/วัน');
    expect(errs(run('health-tdee', { sex: 'male', age: '30', height: '175', weight: '70', activity: '9' }))).toHaveProperty('activity');
  });
  it('water 30–35 ml/kg', () => {
    const r = run('health-water', { weight: '60' });
    expect(primary(r)).toBe('1.8–2.1 ลิตร/วัน');
    expect(out(r, 'มิลลิลิตร')).toBe('1,800–2,100 มล.');
    expect(errs(run('health-water', { weight: '-1' }))).toHaveProperty('weight');
  });
  it('ideal weight (BMI 22, Devine)', () => {
    const r = run('health-ideal-weight', { sex: 'male', height: '180' });
    expect(primary(r)).toBe('71.3 กก.');
    expect(out(r, 'สูตร Devine')).toBe('75 กก.');
    expect(errs(run('health-ideal-weight', { sex: 'male', height: '100' }))).toHaveProperty('height');
  });
  it('heart rate zones (Tanaka, Karvonen)', () => {
    const r = run('health-heart-rate', { age: '40', rest: '' });
    expect(primary(r)).toBe('180 ครั้ง/นาที');
    expect(out(r, 'โซน 2 เบา/เผาผลาญไขมัน (60–70%)')).toBe('108–126 ครั้ง/นาที');
    const k = run('health-heart-rate', { age: '40', rest: '60' });
    expect(out(k, 'โซน 2 เบา/เผาผลาญไขมัน (60–70%)')).toBe('132–144 ครั้ง/นาที');
    expect(errs(run('health-heart-rate', { age: '0' }))).toHaveProperty('age');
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
    for (const id of ['health-bmi', 'health-bmr', 'health-tdee', 'health-water', 'health-ideal-weight', 'health-heart-rate', 'health-calorie-burn', 'health-steps', 'fitness-routine']) {
      const c = findCalculator(id)!;
      expect(c.disclaimer).toMatch(/ไม่ใช่การวินิจฉัยโรค/);
      expect((c.assumptions ?? []).join(' ')).toMatch(/อ้างอิง/);
    }
  });
});

describe('workout routine', () => {
  it('respects level/equipment and fills the time', () => {
    for (const lvl of [1, 2, 3] as const) for (const eq of [false, true]) for (const m of [5, 10, 15, 30, 45]) {
      const r = buildRoutine(lvl, eq, m);
      expect(r.moves.length).toBeGreaterThan(0);
      expect(r.moves.every((x) => x.level <= lvl && (eq || !x.equip))).toBe(true);
      expect(r.warm + r.cool + r.rounds * r.moves.length).toBeLessThanOrEqual(m);
    }
    expect(errs(run('fitness-routine', { level: '4', equip: 'none', minutes: '15' }))).toHaveProperty('level');
    expect(errs(run('fitness-routine', { level: '1', equip: 'none', minutes: '7' }))).toHaveProperty('minutes');
  });
});

describe('fitness data', () => {
  const registry = createAppRegistry();
  for (const id of ['fitness-activities', 'fitness-moves']) {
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
  it('health section structure', () => {
    expect(registry.children('health').map((c) => c.id)).toEqual(['health-calc', 'fitness-activities', 'fitness-moves', 'fitness-routine']);
    expect(registry.children('health-calc')).toHaveLength(8);
    expect(registry.children('calculators').map((c) => c.id)).not.toContain('calc-health');
  });
});
