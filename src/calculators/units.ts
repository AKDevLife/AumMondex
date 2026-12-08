import { withModes } from './modes.js';
import type { CalculatorSpec } from './types.js';
import { fail, fmt, num } from './util.js';

/** Linear units as factor-to-base. Temperature is affine and handled separately. */
interface UnitDef { value: string; label: string; factor: number }
const Q: Record<string, { label: string; icon: string; base: string; units: UnitDef[] }> = {
  length: { label: 'ความยาว', icon: '📏', base: 'm', units: [
    { value: 'mm', label: 'มิลลิเมตร (mm)', factor: 0.001 }, { value: 'cm', label: 'เซนติเมตร (cm)', factor: 0.01 }, { value: 'm', label: 'เมตร (m)', factor: 1 },
    { value: 'km', label: 'กิโลเมตร (km)', factor: 1000 }, { value: 'in', label: 'นิ้ว (in)', factor: 0.0254 }, { value: 'ft', label: 'ฟุต (ft)', factor: 0.3048 },
    { value: 'yd', label: 'หลา (yd)', factor: 0.9144 }, { value: 'mi', label: 'ไมล์ (mi)', factor: 1609.344 }, { value: 'wa', label: 'วา', factor: 2 }] },
  weight: { label: 'น้ำหนัก', icon: '⚖️', base: 'kg', units: [
    { value: 'mg', label: 'มิลลิกรัม (mg)', factor: 1e-6 }, { value: 'g', label: 'กรัม (g)', factor: 0.001 }, { value: 'kg', label: 'กิโลกรัม (kg)', factor: 1 },
    { value: 't', label: 'ตัน (t)', factor: 1000 }, { value: 'oz', label: 'ออนซ์ (oz)', factor: 0.028349523125 }, { value: 'lb', label: 'ปอนด์ (lb)', factor: 0.45359237 },
    { value: 'baht', label: 'บาท (ทองคำ)', factor: 0.0152 }] },
  volume: { label: 'ปริมาตร', icon: '🧪', base: 'l', units: [
    { value: 'ml', label: 'มิลลิลิตร (ml)', factor: 0.001 }, { value: 'l', label: 'ลิตร (L)', factor: 1 }, { value: 'm3', label: 'ลูกบาศก์เมตร (m³)', factor: 1000 },
    { value: 'tsp', label: 'ช้อนชา', factor: 0.005 }, { value: 'tbsp', label: 'ช้อนโต๊ะ', factor: 0.015 }, { value: 'cup', label: 'ถ้วยตวง (240 ml)', factor: 0.24 },
    { value: 'gal', label: 'แกลลอนสหรัฐ (US gal)', factor: 3.785411784 }, { value: 'floz', label: 'ออนซ์ของเหลว (US fl oz)', factor: 0.0295735295625 }] },
  speed: { label: 'ความเร็ว', icon: '🚀', base: 'mps', units: [
    { value: 'mps', label: 'เมตร/วินาที (m/s)', factor: 1 }, { value: 'kmh', label: 'กิโลเมตร/ชั่วโมง (km/h)', factor: 1 / 3.6 },
    { value: 'mph', label: 'ไมล์/ชั่วโมง (mph)', factor: 0.44704 }, { value: 'kn', label: 'นอต (kn)', factor: 1852 / 3600 }] },
  area: { label: 'พื้นที่', icon: '🗺️', base: 'm2', units: [
    { value: 'cm2', label: 'ตารางเซนติเมตร', factor: 1e-4 }, { value: 'm2', label: 'ตารางเมตร (m²)', factor: 1 }, { value: 'km2', label: 'ตารางกิโลเมตร', factor: 1e6 },
    { value: 'ft2', label: 'ตารางฟุต', factor: 0.09290304 }, { value: 'ac', label: 'เอเคอร์', factor: 4046.8564224 }, { value: 'ha', label: 'เฮกตาร์', factor: 10000 },
    { value: 'sqwa', label: 'ตารางวา', factor: 4 }, { value: 'ngan', label: 'งาน', factor: 400 }, { value: 'rai', label: 'ไร่', factor: 1600 }] },
  time: { label: 'เวลา', icon: '⏱️', base: 's', units: [
    { value: 'ms', label: 'มิลลิวินาที', factor: 0.001 }, { value: 's', label: 'วินาที', factor: 1 }, { value: 'min', label: 'นาที', factor: 60 }, { value: 'h', label: 'ชั่วโมง', factor: 3600 },
    { value: 'd', label: 'วัน', factor: 86400 }, { value: 'wk', label: 'สัปดาห์', factor: 604800 }, { value: 'mo', label: 'เดือน (30.44 วัน)', factor: 2629746 }, { value: 'yr', label: 'ปี (365.25 วัน)', factor: 31557600 }] },
};

export function convertLinear(quantity: string, value: number, from: string, to: string): number | null {
  const q = Q[quantity]; const f = q?.units.find((u) => u.value === from); const t = q?.units.find((u) => u.value === to);
  return f && t ? (value * f.factor) / t.factor : null;
}
const TEMP = [{ value: 'c', label: 'เซลเซียส (°C)' }, { value: 'f', label: 'ฟาเรนไฮต์ (°F)' }, { value: 'k', label: 'เคลวิน (K)' }];
export function convertTemperature(value: number, from: string, to: string): number | null {
  const c = from === 'c' ? value : from === 'f' ? (value - 32) * 5 / 9 : from === 'k' ? value - 273.15 : NaN;
  if (Number.isNaN(c) || c < -273.15 - 1e-9) return null;
  return to === 'c' ? c : to === 'f' ? c * 9 / 5 + 32 : to === 'k' ? c + 273.15 : null;
}

function converter(quantity: string): CalculatorSpec {
  const q = Q[quantity]!;
  const opts = q.units.map(({ value, label }) => ({ value, label }));
  return {
    id: `calc-unit-${quantity}`, group: 'units', label: `แปลงหน่วย${q.label}`, icon: q.icon,
    description: `แปลงหน่วย${q.label} ${q.units.slice(0, 4).map((u) => u.label.split(' ')[0]).join(' ')} และอื่น ๆ`,
    inputs: [{ key: 'value', label: 'ค่า', type: 'number', default: '1' }, { key: 'from', label: 'จาก', type: 'select', default: opts[1]!.value, options: opts }, { key: 'to', label: 'เป็น', type: 'select', default: opts[2]!.value, options: opts }],
    compute(v) {
      const x = num(v.value);
      if (x === null) return fail({ value: 'ต้องเป็นตัวเลข' });
      if (x < 0) return fail({ value: 'ต้องไม่ติดลบ' });
      const r = convertLinear(quantity, x, v.from ?? '', v.to ?? '');
      if (r === null) return fail({ from: 'เลือกหน่วย' });
      const lbl = (k?: string) => opts.find((o) => o.value === k)?.label ?? '';
      return { ok: true, outputs: [{ label: lbl(v.to), value: fmt(r, 6), primary: true }, { label: 'ทั้งหมด', value: q.units.filter((u) => u.value !== v.from).slice(0, 5).map((u) => `${fmt(convertLinear(quantity, x, v.from!, u.value)!, 4)} ${u.label.split(' ')[0]}`).join(' · ') }] };
    },
    formula: `ผลลัพธ์ = ค่า × (ตัวคูณของหน่วยต้นทาง ÷ ตัวคูณของหน่วยปลายทาง) โดยเทียบกับหน่วยฐาน · ${q.units.map((u) => `1 ${u.label.split(' ')[0]} = ${fmt(u.factor, 10)} ${q.base}`).join(', ')}`,
  };
}

export const temperature: CalculatorSpec = {
  id: 'calc-unit-temperature', group: 'units', label: 'แปลงหน่วยอุณหภูมิ', icon: '🌡️',
  description: 'แปลงองศาเซลเซียส ฟาเรนไฮต์ และเคลวิน',
  inputs: [{ key: 'value', label: 'ค่า', type: 'number', default: '25' }, { key: 'from', label: 'จาก', type: 'select', default: 'c', options: TEMP }, { key: 'to', label: 'เป็น', type: 'select', default: 'f', options: TEMP }],
  compute(v) {
    const x = num(v.value);
    if (x === null) return fail({ value: 'ต้องเป็นตัวเลข' });
    const r = convertTemperature(x, v.from ?? '', v.to ?? '');
    if (r === null) return fail({ value: 'ต่ำกว่าศูนย์สัมบูรณ์ (−273.15 °C) ไม่ได้' });
    return { ok: true, outputs: [{ label: TEMP.find((t) => t.value === v.to)?.label ?? '', value: fmt(r, 2), primary: true }] };
  },
  formula: '°F = °C × 9/5 + 32 · °C = (°F − 32) × 5/9 · K = °C + 273.15',
};

const QUANTITIES = ['length', 'weight', 'temperature', 'volume', 'speed', 'area', 'time'] as const;
export const unitConverter = withModes({ id: 'calc-unit-converter', group: 'units', label: 'แปลงหน่วย', icon: '📐',
  description: 'แปลงหน่วยความยาว น้ำหนัก อุณหภูมิ ปริมาตร ความเร็ว พื้นที่ และเวลา ในเมนูเดียว' }, 'ประเภท',
  QUANTITIES.map((q) => {
    const spec = q === 'temperature' ? temperature : converter(q);
    return { value: q, label: spec.label.replace('แปลงหน่วย', ''), spec };
  }));

export const unitCalculators = [unitConverter];
