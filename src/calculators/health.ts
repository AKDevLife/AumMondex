import type { CalcResult, CalculatorSpec } from './types.js';
import { fail, fmt, parse, round } from './util.js';

/** Shown with every health result (spec 3.3). */
export const HEALTH_DISCLAIMER = 'ข้อมูลเพื่อการศึกษาและประเมินเบื้องต้นเท่านั้น ไม่ใช่การวินิจฉัยโรคหรือคำแนะนำทางการแพทย์ ผลจริงแตกต่างตามแต่ละบุคคล';
const SEX = [{ value: 'male', label: 'ชาย' }, { value: 'female', label: 'หญิง' }] as const;
const H = { min: 50, max: 250 }, W = { min: 10, max: 300 };

/** WHO Asia-Pacific cut-offs (used in Thailand). */
export function bmiClass(bmi: number): string {
  if (bmi < 18.5) return 'น้ำหนักน้อย';
  if (bmi < 23) return 'ปกติ';
  if (bmi < 25) return 'น้ำหนักเกิน';
  if (bmi < 30) return 'อ้วนระดับ 1';
  return 'อ้วนระดับ 2';
}

export const bmi: CalculatorSpec = {
  id: 'health-bmi', group: 'health', label: 'BMI ดัชนีมวลกาย', icon: '⚖️',
  description: 'คำนวณ BMI และช่วงน้ำหนักตามเกณฑ์อ้างอิงสำหรับส่วนสูงของคุณ',
  inputs: [{ key: 'height', label: 'ส่วนสูง', type: 'number', unit: 'ซม.' }, { key: 'weight', label: 'น้ำหนัก', type: 'number', unit: 'กก.' }],
  compute(v) {
    const p = parse(v, { height: H, weight: W });
    if (!p.ok) return p;
    const m = p.v.height / 100, b = p.v.weight / (m * m);
    return { ok: true, outputs: [
      { label: 'BMI', value: fmt(b, 1), primary: true },
      { label: 'เกณฑ์', value: bmiClass(b) },
      { label: 'ช่วงน้ำหนักปกติ (BMI 18.5–22.9)', value: `${fmt(18.5 * m * m, 1)}–${fmt(22.9 * m * m, 1)} กก.` },
      { label: 'น้ำหนักที่เหมาะสม (BMI 22)', value: `${fmt(22 * m * m, 1)} กก.` },
    ] };
  },
  formula: 'BMI = น้ำหนัก (กก.) ÷ ส่วนสูง (ม.)² · เกณฑ์เอเชีย (WHO Asia-Pacific 2000): <18.5 น้อย · 18.5–22.9 ปกติ · 23–24.9 เกิน · 25–29.9 อ้วน 1 · ≥30 อ้วน 2',
  assumptions: ['ข้อจำกัด: BMI ไม่แยกกล้ามเนื้อกับไขมัน และไม่บอกการกระจายไขมัน — อาจไม่เหมาะกับนักกีฬา ผู้สูงอายุ หญิงตั้งครรภ์ และเด็ก (ใช้กราฟการเจริญเติบโตแทน)', 'อ้างอิง: WHO Expert Consultation, Lancet 2004;363:157–163'],
  disclaimer: HEALTH_DISCLAIMER,
};



export const water: CalculatorSpec = {
  id: 'health-water', group: 'health', label: 'ปริมาณน้ำต่อวัน', icon: '💧',
  description: 'ประมาณปริมาณน้ำดื่มต่อวันจากน้ำหนักตัว',
  inputs: [{ key: 'weight', label: 'น้ำหนัก', type: 'number', unit: 'กก.' }],
  compute(v) {
    const p = parse(v, { weight: W });
    if (!p.ok) return p;
    const lo = p.v.weight * 30, hi = p.v.weight * 35;
    return { ok: true, outputs: [
      { label: 'ประมาณ', value: `${fmt(lo / 1000, 1)}–${fmt(hi / 1000, 1)} ลิตร/วัน`, primary: true },
      { label: 'มิลลิลิตร', value: `${fmt(Math.round(lo), 0)}–${fmt(Math.round(hi), 0)} มล.` },
    ] };
  },
  formula: 'น้ำ = น้ำหนัก (กก.) × 30–35 มล. (รวมน้ำจากอาหารและเครื่องดื่มทั้งหมด)',
  assumptions: ['เป็นค่าประมาณทั่วไป ไม่ใช่ข้อกำหนดเฉพาะบุคคล — เพิ่มเมื่ออากาศร้อนหรือออกกำลังกาย', 'ผู้ที่เป็นโรคไต โรคหัวใจ หรือถูกจำกัดน้ำ ให้ปฏิบัติตามคำแนะนำของแพทย์ ไม่ใช้ค่านี้', 'อ้างอิง: แนวทาง 30–35 มล./กก./วัน สำหรับผู้ใหญ่สุขภาพดี (ESPEN guideline on hydration)'],
  disclaimer: HEALTH_DISCLAIMER,
};



export const healthCalculators: readonly CalculatorSpec[] = [bmi, water];
