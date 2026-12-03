import { parseTime } from './datetime.js';
import type { CalculatorSpec } from './types.js';
import { baht, fail, fmt, parse, round } from './util.js';

export const fuelCost: CalculatorSpec = {
  id: 'calc-fuel', group: 'everyday', label: 'ค่าน้ำมันเดินทาง', icon: '⛽',
  description: 'ค่าน้ำมันของการเดินทาง จากระยะทาง อัตราสิ้นเปลือง และราคาน้ำมัน หารต่อคนได้',
  inputs: [
    { key: 'km', label: 'ระยะทาง', type: 'number', unit: 'กม.' },
    { key: 'trip', label: 'เที่ยว', type: 'select', default: 'one', options: [{ value: 'one', label: 'เที่ยวเดียว' }, { value: 'round', label: 'ไป-กลับ (×2)' }] },
    { key: 'kmpl', label: 'อัตราสิ้นเปลือง', type: 'number', unit: 'กม./ลิตร', placeholder: '15' },
    { key: 'price', label: 'ราคาน้ำมัน', type: 'number', unit: 'บาท/ลิตร', placeholder: '35' },
    { key: 'people', label: 'หารกี่คน', type: 'number', default: '1', optional: true },
  ],
  compute(v) {
    const p = parse(v, { km: { gt: 0, max: 100_000 }, kmpl: { gt: 0, max: 200 }, price: { gt: 0, max: 1000 }, people: { min: 1, max: 100, int: true, optional: true } });
    if (!p.ok) return p;
    const dist = p.v.km * (v.trip === 'round' ? 2 : 1), liters = dist / p.v.kmpl, cost = liters * p.v.price, people = p.v.people || 1;
    const outputs = [
      { label: 'ค่าน้ำมันทั้งหมด', value: baht(round(cost)), primary: true },
      { label: 'ใช้น้ำมัน', value: `${fmt(liters, 2)} ลิตร` },
      { label: 'ระยะทางรวม', value: `${fmt(dist, 1)} กม.` },
      { label: 'ต่อกิโลเมตร', value: baht(round(p.v.price / p.v.kmpl)) },
    ];
    if (people > 1) outputs.splice(1, 0, { label: `ต่อคน (${people} คน)`, value: baht(round(cost / people)) });
    return { ok: true, outputs };
  },
  formula: 'น้ำมันที่ใช้ = ระยะทางรวม ÷ อัตราสิ้นเปลือง · ค่าน้ำมัน = น้ำมันที่ใช้ × ราคาต่อลิตร',
  assumptions: ['อัตราสิ้นเปลืองจริงขึ้นกับสภาพถนน การขับ และน้ำหนักบรรทุก', 'ไม่รวมค่าทางด่วนและค่าที่จอดรถ'],
};

export const installmentVsCash: CalculatorSpec = {
  id: 'calc-installment', group: 'finance', label: 'ผ่อน 0% หรือจ่ายสด', icon: '💳',
  description: 'เทียบผ่อน 0% กับจ่ายเงินสดที่ได้ส่วนลด — คิดผลตอบแทนของเงินที่ยังไม่ต้องจ่ายด้วย',
  inputs: [
    { key: 'price', label: 'ราคาเต็ม', type: 'number', unit: 'บาท' },
    { key: 'months', label: 'ผ่อนกี่เดือน', type: 'number', unit: 'เดือน', default: '10' },
    { key: 'discount', label: 'ส่วนลดถ้าจ่ายสด', type: 'number', unit: '%', placeholder: '5' },
    { key: 'rate', label: 'ผลตอบแทนเงินฝาก/ลงทุน', type: 'number', unit: '% ต่อปี', default: '1.5', optional: true },
  ],
  compute(v) {
    const p = parse(v, { price: { gt: 0, max: 1e10 }, months: { min: 1, max: 120, int: true }, discount: { min: 0, max: 100 }, rate: { min: 0, max: 50, optional: true } });
    if (!p.ok) return p;
    const { price, months, discount, rate } = p.v;
    const monthly = price / months, cash = price * (1 - discount / 100), i = rate / 100 / 12;
    // First installment is paid today; the rest later, so they "cost" less in today's money.
    let pv = 0; for (let k = 0; k < months; k++) pv += monthly / (1 + i) ** k;
    const diff = round(Math.abs(pv - cash));
    const better = Math.abs(pv - cash) < 0.005 ? 'เท่ากัน' : pv < cash ? `ผ่อน 0% คุ้มกว่า ${baht(diff)}` : `จ่ายสดคุ้มกว่า ${baht(diff)}`;
    return {
      ok: true,
      outputs: [
        { label: 'ทางที่คุ้มกว่า', value: better, primary: true },
        { label: 'จ่ายสด', value: baht(round(cash)) },
        { label: `ผ่อน ${months} เดือน`, value: `${baht(round(monthly))} / เดือน` },
        { label: 'มูลค่าค่างวดคิดเป็นเงินวันนี้', value: baht(round(pv)) },
      ],
    };
  },
  formula: 'จ่ายสด = ราคา × (1 − ส่วนลด%) · มูลค่าค่างวดวันนี้ = Σ (ราคา ÷ n) ÷ (1 + r/12)^k, k = 0…n−1 (งวดแรกจ่ายวันนี้) · เลือกทางที่มูลค่าต่ำกว่า',
  assumptions: ['ผ่อน 0% ไม่มีค่าธรรมเนียมแฝง และจ่ายตรงเวลาทุกงวด', 'r = ผลตอบแทนที่ได้จากเงินที่ยังไม่ต้องจ่าย (เช่น ดอกเบี้ยเงินฝาก)'],
  disclaimer: 'ข้อมูลประกอบการตัดสินใจ ไม่ใช่คำแนะนำทางการเงิน',
};

const OT_RATES = [
  { value: '1.5', label: 'OT วันทำงาน (1.5 เท่า)' }, { value: '2', label: 'ทำงานวันหยุด (2 เท่า)' }, { value: '3', label: 'OT วันหยุด (3 เท่า)' },
] as const;

export const workPay: CalculatorSpec = {
  id: 'calc-work-hours', group: 'finance', label: 'ชั่วโมงทำงานและค่า OT', icon: '🕘',
  description: 'คิดชั่วโมงทำงานจริง ชั่วโมง OT และค่าแรงจากเวลาเข้า-ออก (รองรับข้ามเที่ยงคืน)',
  inputs: [
    { key: 'start', label: 'เวลาเข้า', type: 'time', default: '09:00' },
    { key: 'end', label: 'เวลาออก', type: 'time', default: '20:00' },
    { key: 'break', label: 'พัก', type: 'number', unit: 'นาที', default: '60', optional: true },
    { key: 'normal', label: 'ชั่วโมงทำงานปกติต่อวัน', type: 'number', unit: 'ชม.', default: '8' },
    { key: 'wage', label: 'ค่าจ้างต่อวัน (ถ้าต้องการคิดเงิน)', type: 'number', unit: 'บาท', optional: true },
    { key: 'ot', label: 'อัตรา OT', type: 'select', default: '1.5', options: OT_RATES },
  ],
  compute(v) {
    const s = parseTime(v.start), e = parseTime(v.end);
    if (s === null) return fail({ start: 'กรุณาเลือกเวลา' });
    if (e === null) return fail({ end: 'กรุณาเลือกเวลา' });
    const p = parse(v, { break: { min: 0, max: 720, optional: true }, normal: { gt: 0, max: 24 }, wage: { min: 0, max: 1e6, optional: true } });
    if (!p.ok) return p;
    let mins = e - s; if (mins <= 0) mins += 1440;
    mins -= p.v.break;
    if (mins <= 0) return fail({ break: 'เวลาพักมากกว่าช่วงเวลาทำงาน' });
    const hours = mins / 60, normal = Math.min(hours, p.v.normal), ot = Math.max(0, hours - p.v.normal);
    const rate = Number(OT_RATES.find((r) => r.value === v.ot)?.value ?? '1.5');
    const hm = (h: number) => `${Math.floor(h)} ชม. ${Math.round((h % 1) * 60)} นาที`;
    const outputs = [
      { label: 'ชั่วโมง OT', value: hm(ot), primary: true },
      { label: 'ทำงานจริง', value: hm(hours) },
      { label: 'ชั่วโมงปกติ', value: hm(normal) },
    ];
    if (p.v.wage > 0) {
      const hourly = p.v.wage / p.v.normal, otPay = ot * hourly * rate;
      outputs.push({ label: 'ค่าจ้างต่อชั่วโมง', value: baht(round(hourly)) }, { label: `ค่า OT (${rate} เท่า)`, value: baht(round(otPay)) },
        { label: 'รวมวันนี้', value: baht(round(p.v.wage + otPay)) });
    }
    return { ok: true, outputs };
  },
  formula: 'ทำงานจริง = เวลาออก − เวลาเข้า − พัก · OT = ส่วนที่เกินชั่วโมงปกติ · ค่าจ้างต่อชั่วโมง = ค่าจ้างต่อวัน ÷ ชั่วโมงปกติ · ค่า OT = ชั่วโมง OT × ค่าจ้างต่อชั่วโมง × อัตรา',
  assumptions: ['อัตราตาม พ.ร.บ.คุ้มครองแรงงาน: OT วันทำงาน ≥ 1.5 เท่า, ทำงานวันหยุด ≥ 1–2 เท่า, OT วันหยุด ≥ 3 เท่า — ตรวจสอบสัญญาจ้างจริง', 'ไม่หักภาษีและประกันสังคม'],
};
