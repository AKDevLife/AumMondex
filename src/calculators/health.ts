import type { CalcResult, CalculatorSpec } from './types.js';
import { fail, fmt, parse, round } from './util.js';

/** Shown with every health result (spec 3.3). */
export const HEALTH_DISCLAIMER = 'ข้อมูลเพื่อการศึกษาและประเมินเบื้องต้นเท่านั้น ไม่ใช่การวินิจฉัยโรคหรือคำแนะนำทางการแพทย์ ผลจริงแตกต่างตามแต่ละบุคคล';
const SEX = [{ value: 'male', label: 'ชาย' }, { value: 'female', label: 'หญิง' }] as const;
const H = { min: 50, max: 250 }, W = { min: 10, max: 300 }, AGE = { min: 15, max: 100, int: true };

/** WHO Asia-Pacific cut-offs (used in Thailand). */
export function bmiClass(bmi: number): string {
  if (bmi < 18.5) return 'น้ำหนักน้อย';
  if (bmi < 23) return 'ปกติ';
  if (bmi < 25) return 'น้ำหนักเกิน';
  if (bmi < 30) return 'อ้วนระดับ 1';
  return 'อ้วนระดับ 2';
}
/** Mifflin-St Jeor (1990). kg, cm, years. */
export const bmrMifflin = (w: number, hCm: number, age: number, sex: string) => 10 * w + 6.25 * hCm - 5 * age + (sex === 'female' ? -161 : 5);
export const ACTIVITY = [
  { value: '1.2', label: 'นั่งทำงาน ไม่ค่อยออกกำลังกาย (×1.2)' },
  { value: '1.375', label: 'ออกกำลังกายเบา 1–3 วัน/สัปดาห์ (×1.375)' },
  { value: '1.55', label: 'ปานกลาง 3–5 วัน/สัปดาห์ (×1.55)' },
  { value: '1.725', label: 'หนัก 6–7 วัน/สัปดาห์ (×1.725)' },
  { value: '1.9', label: 'หนักมาก / งานใช้แรง (×1.9)' },
] as const;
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
const bodyInputs = [
  { key: 'sex', label: 'เพศ (ตามที่สูตรใช้)', type: 'select', default: 'male', options: SEX },
  { key: 'age', label: 'อายุ', type: 'number', unit: 'ปี' },
  { key: 'height', label: 'ส่วนสูง', type: 'number', unit: 'ซม.' },
  { key: 'weight', label: 'น้ำหนัก', type: 'number', unit: 'กก.' },
] as const;
const STOP = 'หยุดทันทีหากเจ็บหน้าอก หน้ามืด หายใจไม่ทัน หรือมีอาการผิดปกติ';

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
    ] };
  },
  formula: 'BMI = น้ำหนัก (กก.) ÷ ส่วนสูง (ม.)² · เกณฑ์เอเชีย (WHO Asia-Pacific 2000): <18.5 น้อย · 18.5–22.9 ปกติ · 23–24.9 เกิน · 25–29.9 อ้วน 1 · ≥30 อ้วน 2',
  assumptions: ['ข้อจำกัด: BMI ไม่แยกกล้ามเนื้อกับไขมัน และไม่บอกการกระจายไขมัน — อาจไม่เหมาะกับนักกีฬา ผู้สูงอายุ หญิงตั้งครรภ์ และเด็ก (ใช้กราฟการเจริญเติบโตแทน)', 'อ้างอิง: WHO Expert Consultation, Lancet 2004;363:157–163'],
  disclaimer: HEALTH_DISCLAIMER,
};

export const bmr: CalculatorSpec = {
  id: 'health-bmr', group: 'health', label: 'BMR พลังงานพื้นฐาน', icon: '🔥',
  description: 'พลังงานที่ร่างกายใช้ขณะพักต่อวันโดยประมาณ (สูตร Mifflin-St Jeor)',
  inputs: bodyInputs,
  compute(v) {
    const p = parse(v, { age: AGE, height: H, weight: W });
    if (!p.ok) return p;
    return { ok: true, outputs: [{ label: 'BMR', value: `${kcal(bmrMifflin(p.v.weight, p.v.height, p.v.age, v.sex ?? "male"))}/วัน`, primary: true }] };
  },
  formula: 'Mifflin-St Jeor: BMR = 10×น้ำหนัก(กก.) + 6.25×ส่วนสูง(ซม.) − 5×อายุ + 5 (ชาย) หรือ − 161 (หญิง)',
  assumptions: ['สำหรับผู้ใหญ่; คลาดเคลื่อนได้ประมาณ ±10% ต่อบุคคล', 'อ้างอิง: Mifflin MD et al., Am J Clin Nutr 1990;51:241–247'],
  disclaimer: HEALTH_DISCLAIMER,
};

export const tdee: CalculatorSpec = {
  id: 'health-tdee', group: 'health', label: 'TDEE พลังงานต่อวัน', icon: '🏃',
  description: 'พลังงานที่ใช้ต่อวันโดยประมาณ จาก BMR × ระดับกิจกรรม',
  inputs: [...bodyInputs, { key: 'activity', label: 'ระดับกิจกรรม', type: 'select', default: '1.2', options: ACTIVITY }],
  compute(v) {
    const p = parse(v, { age: AGE, height: H, weight: W });
    if (!p.ok) return p;
    const f = ACTIVITY.find((a) => a.value === v.activity);
    if (!f) return fail({ activity: 'เลือกระดับกิจกรรม' });
    const b = bmrMifflin(p.v.weight, p.v.height, p.v.age, v.sex ?? "male"), t = b * Number(f.value);
    return { ok: true, outputs: [{ label: 'TDEE', value: `${kcal(t)}/วัน`, primary: true }, { label: 'BMR', value: `${kcal(b)}/วัน` }] };
  },
  formula: 'TDEE = BMR (Mifflin-St Jeor) × ตัวคูณกิจกรรม',
  assumptions: ['ตัวคูณกิจกรรม 1.2 / 1.375 / 1.55 / 1.725 / 1.9 — อ้างอิง: McArdle, Katch & Katch, Exercise Physiology — ประเมินกิจกรรมสูงเกินจริงจะได้ค่าสูงเกิน'],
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

export const idealWeight: CalculatorSpec = {
  id: 'health-ideal-weight', group: 'health', label: 'น้ำหนักที่เหมาะสม', icon: '🎯',
  description: 'ประมาณน้ำหนักที่เหมาะสมจากส่วนสูง (BMI 22 และสูตร Devine)',
  inputs: [{ key: 'sex', label: 'เพศ (ตามที่สูตรใช้)', type: 'select', default: 'male', options: SEX }, { key: 'height', label: 'ส่วนสูง', type: 'number', unit: 'ซม.' }],
  compute(v) {
    const p = parse(v, { height: { min: 130, max: 250 } });
    if (!p.ok) return p;
    const m = p.v.height / 100, inch = p.v.height / 2.54;
    const devine = (v.sex === 'female' ? 45.5 : 50) + 2.3 * Math.max(0, inch - 60);
    return { ok: true, outputs: [
      { label: 'ที่ BMI 22', value: `${fmt(22 * m * m, 1)} กก.`, primary: true },
      { label: 'ช่วง BMI 18.5–22.9', value: `${fmt(18.5 * m * m, 1)}–${fmt(22.9 * m * m, 1)} กก.` },
      { label: 'สูตร Devine', value: `${fmt(devine, 1)} กก.` },
    ] };
  },
  formula: 'BMI 22: 22 × ส่วนสูง(ม.)² · Devine: 50 (ชาย) / 45.5 (หญิง) + 2.3 × (ส่วนสูงเป็นนิ้ว − 60)',
  assumptions: ['เป็นค่าอ้างอิงคร่าวๆ ไม่คำนึงถึงมวลกล้ามเนื้อ โครงสร้างร่างกาย หรืออายุ', 'อ้างอิง: Devine BJ, Drug Intell Clin Pharm 1974;8:650–655; WHO Asia-Pacific BMI cut-offs'],
  disclaimer: HEALTH_DISCLAIMER,
};

export const heartRate: CalculatorSpec = {
  id: 'health-heart-rate', group: 'health', label: 'โซนอัตราการเต้นหัวใจ', icon: '❤️',
  description: 'ชีพจรสูงสุดโดยประมาณและโซนการออกกำลังกาย 5 โซน',
  inputs: [{ key: 'age', label: 'อายุ', type: 'number', unit: 'ปี' }, { key: 'rest', label: 'ชีพจรขณะพัก (ถ้ารู้)', type: 'number', unit: 'ครั้ง/นาที', optional: true }],
  compute(v) {
    const p = parse(v, { age: { min: 10, max: 100, int: true }, rest: { min: 30, max: 120, optional: true } });
    if (!p.ok) return p;
    const max = 208 - 0.7 * p.v.age, rest = p.v.rest;
    if (rest && rest >= max) return fail({ rest: 'ชีพจรขณะพักต้องต่ำกว่าชีพจรสูงสุด' });
    const at = (pct: number) => Math.round(rest ? rest + (max - rest) * pct : max * pct);
    const zones: [string, number, number][] = [['โซน 1 เบามาก (50–60%)', 0.5, 0.6], ['โซน 2 เบา/เผาผลาญไขมัน (60–70%)', 0.6, 0.7], ['โซน 3 ปานกลาง/แอโรบิก (70–80%)', 0.7, 0.8], ['โซน 4 หนัก (80–90%)', 0.8, 0.9], ['โซน 5 หนักมาก (90–100%)', 0.9, 1]];
    return { ok: true, outputs: [
      { label: 'ชีพจรสูงสุดโดยประมาณ', value: `${Math.round(max)} ครั้ง/นาที`, primary: true },
      ...zones.map(([label, a, b]) => ({ label, value: `${at(a)}–${at(b)} ครั้ง/นาที` })),
    ] };
  },
  formula: 'ชีพจรสูงสุด = 208 − 0.7 × อายุ (Tanaka) · โซน = % ของชีพจรสูงสุด หรือถ้ากรอกชีพจรขณะพัก ใช้สูตร Karvonen: พัก + (สูงสุด − พัก) × %',
  assumptions: ['ชีพจรสูงสุดจริงต่างกันได้ ±10–12 ครั้ง/นาที; ยาบางชนิด (เช่น beta-blocker) ทำให้ใช้ไม่ได้', 'โซน 4–5 เหมาะกับผู้ที่ฝึกมาแล้ว — ผู้มีโรคหัวใจหรือความดันควรปรึกษาแพทย์ก่อน', 'อ้างอิง: Tanaka H et al., J Am Coll Cardiol 2001;37:153–156; Karvonen MJ 1957'],
  disclaimer: `${HEALTH_DISCLAIMER} · ${STOP}`,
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

/* ---------- Workout routine generator (deterministic, no data entry needed) ---------- */
interface Move { name: string; level: 1 | 2 | 3; equip: boolean; caution?: string }
const MOVES: Move[] = [
  { name: 'สควอท', level: 1, equip: false }, { name: 'วอลล์พุชอัพ', level: 1, equip: false }, { name: 'สะพานก้น (Glute bridge)', level: 1, equip: false },
  { name: 'แพลงก์', level: 1, equip: false, caution: 'เกร็งท้อง อย่าแอ่นหลัง' }, { name: 'ย่ำเท้ายกเข่า', level: 1, equip: false }, { name: 'ลันจ์ถอยหลัง', level: 2, equip: false },
  { name: 'พุชอัพ (คุกเข่าได้)', level: 2, equip: false }, { name: 'เมาน์เทนไคลม์เบอร์', level: 2, equip: false }, { name: 'จัมปิงแจ็ค', level: 2, equip: false, caution: 'งดกระโดดหากเจ็บเข่า' },
  { name: 'เบอร์พี', level: 3, equip: false, caution: 'ท่าแรงกระแทกสูง — ทำช้าลงได้' }, { name: 'จัมป์สควอท', level: 3, equip: false, caution: 'ลงน้ำหนักเบาๆ งดหากเจ็บเข่า' },
  { name: 'ดัมเบลโรว์', level: 1, equip: true }, { name: 'ดัมเบลเพรสเหนือศีรษะ', level: 2, equip: true }, { name: 'กอบเล็ตสควอท', level: 2, equip: true },
  { name: 'ดึงยางยืดออกด้านข้าง', level: 1, equip: true }, { name: 'โรมาเนียนเดดลิฟต์ดัมเบล', level: 3, equip: true, caution: 'หลังตรงตลอด เริ่มจากน้ำหนักเบา' },
];
const LEVELS = [{ value: '1', label: 'เริ่มต้น' }, { value: '2', label: 'ปานกลาง' }, { value: '3', label: 'สูง' }] as const;
const DURS = ['5', '10', '15', '30', '45'] as const;

export function buildRoutine(level: 1 | 2 | 3, equip: boolean, minutes: number) {
  const pool = MOVES.filter((m) => m.level <= level && (equip || !m.equip));
  const work = level === 1 ? 30 : level === 2 ? 40 : 45, rest = 60 - work;
  const warm = minutes >= 15 ? 3 : 1, cool = minutes >= 15 ? 3 : 1;
  const main = minutes - warm - cool;
  const perRound = Math.min(pool.length, main, minutes <= 10 ? 4 : 6);
  const rounds = Math.max(1, Math.floor(main / perRound));
  const picked = [...pool].sort((a, b) => b.level - a.level || a.name.localeCompare(b.name, 'th')).slice(0, perRound);
  return { warm, cool, rounds, work, rest, moves: picked };
}

export const workout: CalculatorSpec = {
  id: 'fitness-routine', group: 'health', label: 'สร้าง Workout Routine', icon: '🏋️',
  description: 'สร้างตารางออกกำลังกายแบบวงจรตามระดับ อุปกรณ์ และเวลาที่มี',
  inputs: [
    { key: 'level', label: 'ระดับ', type: 'select', default: '1', options: LEVELS },
    { key: 'equip', label: 'อุปกรณ์', type: 'select', default: 'none', options: [{ value: 'none', label: 'ไม่ใช้อุปกรณ์' }, { value: 'yes', label: 'มีดัมเบล/ยางยืด' }] },
    { key: 'minutes', label: 'ระยะเวลา', type: 'select', default: '15', options: DURS.map((d) => ({ value: d, label: `${d} นาที` })) },
  ],
  compute(v): CalcResult {
    const level = Number(v.level) as 1 | 2 | 3, minutes = Number(v.minutes);
    if (![1, 2, 3].includes(level)) return fail({ level: 'เลือกระดับ' });
    if (!DURS.includes(v.minutes as (typeof DURS)[number])) return fail({ minutes: 'เลือกระยะเวลา' });
    const r = buildRoutine(level, v.equip === 'yes', minutes);
    return { ok: true, outputs: [
      { label: 'รูปแบบ', value: `${r.rounds} รอบ × ${r.moves.length} ท่า (ทำ ${r.work} วิ / พัก ${r.rest} วิ)`, primary: true },
      { label: `อบอุ่นร่างกาย ${r.warm} นาที`, value: 'ย่ำเท้าอยู่กับที่ หมุนไหล่ หมุนสะโพก' },
      ...r.moves.map((m, i) => ({ label: `ท่าที่ ${i + 1}`, value: m.caution ? `${m.name} — ${m.caution}` : m.name })),
      { label: `คูลดาวน์ ${r.cool} นาที`, value: 'เดินช้าๆ หายใจลึก ยืดต้นขา น่อง ไหล่' },
    ] };
  },
  formula: 'วงจร (circuit): แต่ละนาทีทำ 1 ท่าแล้วพัก · ระดับเริ่มต้น 30/30 วิ · ปานกลาง 40/20 · สูง 45/15 · จำนวนรอบ = (เวลาทั้งหมด − อบอุ่น − คูลดาวน์) ÷ จำนวนท่า',
  assumptions: ['อ้างอิงหลักการ: ACSM Guidelines for Exercise Testing and Prescription (อบอุ่นร่างกาย–ช่วงหลัก–คูลดาวน์)', 'ผู้มีโรคประจำตัว ตั้งครรภ์ หรือไม่ได้ออกกำลังกายนาน ควรปรึกษาแพทย์ก่อน'],
  disclaimer: `${HEALTH_DISCLAIMER} · ${STOP}`,
};

export const healthCalculators: readonly CalculatorSpec[] = [bmi, bmr, tdee, water, idealWeight, heartRate, calorieBurn, steps];
export const fitnessTools: readonly CalculatorSpec[] = [workout];
