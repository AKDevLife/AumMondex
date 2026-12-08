import { withModes } from './modes.js';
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
/** MET values — Compendium of Physical Activities (Ainsworth et al.). */
export const METS = [
  { value: 'walk', label: 'เดินปกติ (~5 กม./ชม.)', met: 3.5 },
  { value: 'brisk', label: 'เดินเร็ว (~6.4 กม./ชม.)', met: 5.0 },
  { value: 'run8', label: 'วิ่ง (~8 กม./ชม.)', met: 8.3 },
  { value: 'run10', label: 'วิ่ง (~10 กม./ชม.)', met: 9.8 },
  { value: 'bike', label: 'ปั่นจักรยานสบายๆ (16–19 กม./ชม.)', met: 6.8 },
  { value: 'swim', label: 'ว่ายน้ำปานกลาง', met: 5.8 },
  { value: 'rope', label: 'กระโดดเชือก (ปานกลาง)', met: 11.8 },
  { value: 'aerobic', label: 'แอโรบิก / เต้น', met: 7.3 },
  { value: 'body', label: 'บอดี้เวท (ปานกลาง)', met: 3.8 },
  { value: 'weights', label: 'ยกน้ำหนัก (ทั่วไป)', met: 3.5 },
  { value: 'yoga', label: 'โยคะ / ยืดเหยียด', met: 2.5 },
  { value: 'badminton', label: 'แบดมินตัน (ทั่วไป)', met: 5.5 },
  { value: 'football', label: 'ฟุตบอล (ทั่วไป)', met: 7.0 },
  { value: 'house', label: 'ทำงานบ้าน', met: 3.3 },
] as const;
const kcal = (n: number) => `${fmt(Math.round(n), 0)} kcal`;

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



export const calorieBurn: CalculatorSpec = {
  id: 'health-calorie-burn', group: 'health', label: 'พลังงานที่เผาผลาญ', icon: '⚡',
  description: 'ประมาณแคลอรีที่ใช้จากประเภทกิจกรรม น้ำหนัก และระยะเวลา (ค่า MET)',
  inputs: [
    { key: 'activity', label: 'กิจกรรม', type: 'select', default: 'walk', options: METS.map(({ value, label }) => ({ value, label })) },
    { key: 'weight', label: 'น้ำหนัก', type: 'number', unit: 'กก.' },
    { key: 'minutes', label: 'ระยะเวลา', type: 'number', unit: 'นาที' },
  ],
  compute(v) {
    const p = parse(v, { weight: W, minutes: { gt: 0, max: 600 } });
    if (!p.ok) return p;
    const a = METS.find((m) => m.value === v.activity);
    if (!a) return fail({ activity: 'เลือกกิจกรรม' });
    return { ok: true, outputs: [{ label: 'พลังงานโดยประมาณ', value: kcal(a.met * p.v.weight * (p.v.minutes / 60)), primary: true }, { label: 'ค่า MET', value: fmt(a.met, 1) }] };
  },
  formula: 'kcal ≈ MET × น้ำหนัก (กก.) × ระยะเวลา (ชั่วโมง)',
  assumptions: ['ค่าประมาณ — แตกต่างตามความหนัก อายุ เพศ และสมรรถภาพของแต่ละบุคคล', 'อ้างอิงค่า MET: Ainsworth BE et al., 2011 Compendium of Physical Activities (Med Sci Sports Exerc 2011;43:1575–1581)'],
  disclaimer: HEALTH_DISCLAIMER,
};

export const steps: CalculatorSpec = {
  id: 'health-steps', group: 'health', label: 'ก้าวเดินและระยะทาง', icon: '👟',
  description: 'แปลงจำนวนก้าวเป็นระยะทางและเวลาโดยประมาณ จากส่วนสูง',
  inputs: [
    { key: 'sex', label: 'เพศ (ตามที่สูตรใช้)', type: 'select', default: 'male', options: SEX },
    { key: 'height', label: 'ส่วนสูง', type: 'number', unit: 'ซม.' },
    { key: 'steps', label: 'จำนวนก้าว', type: 'number', unit: 'ก้าว', default: '10000' },
  ],
  compute(v) {
    const p = parse(v, { height: H, steps: { min: 1, max: 200000, int: true } });
    if (!p.ok) return p;
    const stride = (p.v.height / 100) * (v.sex === 'female' ? 0.413 : 0.415);
    const km = (p.v.steps * stride) / 1000;
    return { ok: true, outputs: [
      { label: 'ระยะทาง', value: `${fmt(round(km, 2), 2)} กม.`, primary: true },
      { label: 'ความยาวก้าว', value: `${fmt(stride * 100, 0)} ซม.` },
      { label: 'เวลาเดินโดยประมาณ (100 ก้าว/นาที)', value: `${fmt(Math.round(p.v.steps / 100), 0)} นาที` },
    ] };
  },
  formula: 'ความยาวก้าว ≈ ส่วนสูง × 0.415 (ชาย) / 0.413 (หญิง) · ระยะทาง = ก้าว × ความยาวก้าว',
  assumptions: ['ความยาวก้าวจริงขึ้นกับความเร็วและรูปแบบการเดิน', 'อ้างอิง: ตัวคูณความยาวก้าวตามส่วนสูงที่ใช้ทั่วไป (ACSM); 100 ก้าว/นาที ≈ เดินระดับปานกลาง (Tudor-Locke C et al., 2018)'],
  disclaimer: HEALTH_DISCLAIMER,
};
export const energy = withModes({ id: 'health-calorie-burn', group: 'health', label: 'แคลอรีที่เผาผลาญ / ก้าวเดิน', icon: '⚡',
  description: 'พลังงานที่ใช้จากกิจกรรม หรือแปลงจำนวนก้าวเป็นระยะทางและแคลอรี' }, 'คำนวณจาก', [
  { value: 'activity', label: 'กิจกรรม', spec: calorieBurn },
  { value: 'steps', label: 'จำนวนก้าว', spec: steps },
]);

export const healthCalculators: readonly CalculatorSpec[] = [bmi, water, energy];
