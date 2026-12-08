import { withModes } from './modes.js';
import type { CalculatorSpec } from './types.js';
import { baht, fail, fmt, parse, round } from './util.js';

const FIN_NOTE = 'ผลลัพธ์เป็นการประมาณจากสมมติฐานที่ระบุ ไม่ใช่คำแนะนำการลงทุนหรือสินเชื่อ';
const COMPOUND = [{ value: '12', label: 'รายเดือน' }, { value: '4', label: 'รายไตรมาส' }, { value: '1', label: 'รายปี' }, { value: '365', label: 'รายวัน' }];

/** Future value of a level payment at the END of each period: PMT × ((1+i)^n − 1) / i (i = 0 → PMT × n). */
export const fvAnnuity = (pmt: number, i: number, n: number) => (i === 0 ? pmt * n : pmt * ((1 + i) ** n - 1) / i);
/** Level loan payment: P × i / (1 − (1+i)^−n) (i = 0 → P / n). */
export const loanPayment = (p: number, i: number, n: number) => (i === 0 ? p / n : (p * i) / (1 - (1 + i) ** -n));

export const simpleInterest: CalculatorSpec = {
  id: 'calc-simple-interest', group: 'finance', label: 'ดอกเบี้ยอย่างง่าย', icon: '💰',
  description: 'ดอกเบี้ยแบบไม่ทบต้นจากเงินต้น อัตราต่อปี และระยะเวลา',
  inputs: [{ key: 'p', label: 'เงินต้น', type: 'number', unit: 'บาท' }, { key: 'r', label: 'อัตราดอกเบี้ยต่อปี', type: 'number', unit: '%' }, { key: 't', label: 'ระยะเวลา', type: 'number', unit: 'ปี' }],
  compute(v) {
    const x = parse(v, { p: { min: 0 }, r: { min: 0, max: 100 }, t: { min: 0, max: 100 } });
    if (!x.ok) return x;
    const i = x.v.p * (x.v.r / 100) * x.v.t;
    return { ok: true, outputs: [{ label: 'ดอกเบี้ย', value: baht(round(i)), primary: true }, { label: 'เงินรวมเมื่อครบกำหนด', value: baht(round(x.v.p + i)) }] };
  },
  formula: 'ดอกเบี้ย = เงินต้น × อัตรา% ÷ 100 × จำนวนปี',
  assumptions: ['ไม่หักภาษีดอกเบี้ย', 'ดอกเบี้ยไม่นำไปทบต้น'], disclaimer: FIN_NOTE,
};

export const compoundInterest: CalculatorSpec = {
  id: 'calc-compound-interest', group: 'finance', label: 'ดอกเบี้ยทบต้น', icon: '📈',
  description: 'มูลค่าเงินเมื่อดอกเบี้ยทบต้นตามความถี่ที่เลือก',
  inputs: [
    { key: 'p', label: 'เงินต้น', type: 'number', unit: 'บาท' }, { key: 'r', label: 'อัตราดอกเบี้ยต่อปี', type: 'number', unit: '%' },
    { key: 't', label: 'ระยะเวลา', type: 'number', unit: 'ปี' }, { key: 'n', label: 'ทบต้น', type: 'select', default: '12', options: COMPOUND },
  ],
  compute(v) {
    const x = parse(v, { p: { min: 0 }, r: { min: 0, max: 100 }, t: { min: 0, max: 100 }, n: { int: true, min: 1 } });
    if (!x.ok) return x;
    const { p, r, t, n } = x.v;
    const a = p * (1 + r / 100 / n) ** (n * t);
    return { ok: true, outputs: [
      { label: 'เงินรวม', value: baht(round(a)), primary: true }, { label: 'ดอกเบี้ยรวม', value: baht(round(a - p)) },
      { label: 'อัตราผลตอบแทนที่แท้จริงต่อปี (EAR)', value: `${fmt(((1 + r / 100 / n) ** n - 1) * 100, 3)}%` },
    ] };
  },
  formula: 'เงินรวม = P × (1 + r/n)^(n × t) · P = เงินต้น, r = อัตราต่อปี, n = จำนวนครั้งที่ทบต่อปี, t = ปี',
  assumptions: ['อัตราดอกเบี้ยคงที่ตลอดระยะเวลา', 'ไม่หักภาษีและค่าธรรมเนียม'], disclaimer: FIN_NOTE,
};

export const monthlySavings: CalculatorSpec = {
  id: 'calc-monthly-savings', group: 'finance', label: 'เงินออมรายเดือน', icon: '🐷',
  description: 'ออมเงินเท่ากันทุกเดือน จะมีเงินเท่าไรเมื่อครบกำหนด',
  inputs: [
    { key: 'pmt', label: 'ออมเดือนละ', type: 'number', unit: 'บาท' }, { key: 'r', label: 'ผลตอบแทนต่อปี', type: 'number', unit: '%', default: '0' },
    { key: 'years', label: 'ระยะเวลา', type: 'number', unit: 'ปี' }, { key: 'initial', label: 'เงินตั้งต้น (ถ้ามี)', type: 'number', unit: 'บาท', optional: true },
  ],
  compute(v) {
    const x = parse(v, { pmt: { min: 0 }, r: { min: 0, max: 100 }, years: { gt: 0, max: 100 }, initial: { min: 0, optional: true } });
    if (!x.ok) return x;
    const { pmt, r, years, initial } = x.v;
    const n = Math.round(years * 12), i = r / 100 / 12;
    const fv = fvAnnuity(pmt, i, n) + initial * (1 + i) ** n;
    const paid = pmt * n + initial;
    return { ok: true, outputs: [{ label: 'เงินรวมเมื่อครบกำหนด', value: baht(round(fv)), primary: true }, { label: 'เงินที่ออมเอง', value: baht(round(paid)) }, { label: 'ผลตอบแทน', value: baht(round(fv - paid)) }] };
  },
  formula: 'FV = ออมเดือนละ × ((1 + i)^n − 1) ÷ i + เงินตั้งต้น × (1 + i)^n · i = ผลตอบแทนต่อปี ÷ 12, n = จำนวนเดือน',
  assumptions: ['ฝากสิ้นเดือนทุกเดือน', 'ผลตอบแทนทบต้นรายเดือนและคงที่'], disclaimer: FIN_NOTE,
};

export const savingsGoal: CalculatorSpec = {
  id: 'calc-savings-goal', group: 'finance', label: 'เป้าหมายเงินออม', icon: '🎯',
  description: 'ต้องออมเดือนละเท่าไรจึงจะถึงเป้าหมายตามเวลาที่กำหนด',
  inputs: [
    { key: 'goal', label: 'เป้าหมาย', type: 'number', unit: 'บาท' }, { key: 'years', label: 'ภายใน', type: 'number', unit: 'ปี' },
    { key: 'r', label: 'ผลตอบแทนต่อปี', type: 'number', unit: '%', default: '0' }, { key: 'initial', label: 'มีเงินอยู่แล้ว', type: 'number', unit: 'บาท', optional: true },
  ],
  compute(v) {
    const x = parse(v, { goal: { gt: 0 }, years: { gt: 0, max: 100 }, r: { min: 0, max: 100 }, initial: { min: 0, optional: true } });
    if (!x.ok) return x;
    const { goal, years, r, initial } = x.v;
    const n = Math.max(1, Math.round(years * 12)), i = r / 100 / 12;
    const remaining = goal - initial * (1 + i) ** n;
    if (remaining <= 0) return { ok: true, outputs: [{ label: 'ต้องออมเพิ่มเดือนละ', value: baht(0), primary: true }, { label: 'หมายเหตุ', value: 'เงินที่มีอยู่จะถึงเป้าหมายแล้ว' }] };
    const pmt = i === 0 ? remaining / n : (remaining * i) / ((1 + i) ** n - 1);
    return { ok: true, outputs: [{ label: 'ต้องออมเดือนละ', value: baht(Math.ceil(pmt * 100) / 100), primary: true }, { label: 'จำนวนเดือน', value: `${n}` }] };
  },
  formula: 'ออมเดือนละ = (เป้าหมาย − เงินที่มี × (1 + i)^n) × i ÷ ((1 + i)^n − 1) · i = ผลตอบแทนต่อปี ÷ 12',
  assumptions: ['ฝากสิ้นเดือนทุกเดือน', 'ผลตอบแทนคงที่'], disclaimer: FIN_NOTE,
};

export const loan: CalculatorSpec = {
  id: 'calc-loan', group: 'finance', label: 'ค่างวดผ่อนชำระ', icon: '🏦',
  description: 'ค่างวดรายเดือนแบบลดต้นลดดอก หรือแบบดอกเบี้ยคงที่ (Flat rate)',
  inputs: [
    { key: 'p', label: 'ยอดกู้', type: 'number', unit: 'บาท' }, { key: 'r', label: 'อัตราดอกเบี้ยต่อปี', type: 'number', unit: '%' },
    { key: 'months', label: 'จำนวนงวด', type: 'number', unit: 'เดือน' },
    { key: 'type', label: 'วิธีคิดดอกเบี้ย', type: 'select', default: 'amortized', options: [{ value: 'amortized', label: 'ลดต้นลดดอก' }, { value: 'flat', label: 'ดอกเบี้ยคงที่ (Flat rate)' }] },
  ],
  compute(v) {
    const x = parse(v, { p: { gt: 0 }, r: { min: 0, max: 100 }, months: { int: true, min: 1, max: 600 } });
    if (!x.ok) return x;
    const { p, r, months } = x.v;
    const pay = v.type === 'flat' ? (p + p * (r / 100) * (months / 12)) / months : loanPayment(p, r / 100 / 12, months);
    const total = pay * months;
    return { ok: true, outputs: [{ label: 'ค่างวดต่อเดือน', value: baht(round(pay)), primary: true }, { label: 'ยอดชำระทั้งหมด', value: baht(round(total)) }, { label: 'ดอกเบี้ยทั้งหมด', value: baht(round(total - p)) }] };
  },
  formula: 'ลดต้นลดดอก: ค่างวด = P × i ÷ (1 − (1 + i)^−n), i = อัตราต่อปี ÷ 12 · Flat rate: ค่างวด = (P + P × อัตรา × ปี) ÷ n',
  assumptions: ['อัตราดอกเบี้ยคงที่ตลอดสัญญา', 'ไม่รวมค่าธรรมเนียม ประกัน หรือภาษี'], disclaimer: FIN_NOTE,
};

export const roi: CalculatorSpec = {
  id: 'calc-roi', group: 'finance', label: 'ผลตอบแทนการลงทุน', icon: '💹',
  description: 'ผลตอบแทนรวม (ROI) และผลตอบแทนเฉลี่ยต่อปี (CAGR)',
  inputs: [{ key: 'start', label: 'เงินลงทุนเริ่มต้น', type: 'number', unit: 'บาท' }, { key: 'end', label: 'มูลค่าปัจจุบัน', type: 'number', unit: 'บาท' }, { key: 'years', label: 'ระยะเวลาที่ลงทุน', type: 'number', unit: 'ปี', optional: true }],
  compute(v) {
    const x = parse(v, { start: { gt: 0 }, end: { min: 0 }, years: { min: 0, max: 100, optional: true } });
    if (!x.ok) return x;
    const { start, end, years } = x.v;
    const outputs = [{ label: 'ROI', value: `${fmt(((end - start) / start) * 100)}%`, primary: true }, { label: 'กำไร/ขาดทุน', value: baht(round(end - start)) }];
    if (years > 0) outputs.push({ label: 'ผลตอบแทนเฉลี่ยต่อปี (CAGR)', value: `${fmt(((end / start) ** (1 / years) - 1) * 100)}%` });
    return { ok: true, outputs };
  },
  formula: 'ROI = (มูลค่าปัจจุบัน − เงินลงทุน) ÷ เงินลงทุน × 100 · CAGR = (มูลค่าปัจจุบัน ÷ เงินลงทุน)^(1/ปี) − 1',
  assumptions: ['ไม่รวมเงินปันผล ภาษี และค่าธรรมเนียม เว้นแต่รวมไว้ในมูลค่าปัจจุบันแล้ว'], disclaimer: FIN_NOTE,
};

export const interest = withModes({ id: 'calc-compound-interest', group: 'finance', label: 'ดอกเบี้ยเงินฝาก', icon: '📈',
  description: 'ดอกเบี้ยแบบทบต้นหรือแบบธรรมดา จากเงินต้น อัตราต่อปี และระยะเวลา' }, 'วิธีคิดดอกเบี้ย', [
  { value: 'compound', label: 'ทบต้น', spec: compoundInterest },
  { value: 'simple', label: 'อย่างง่าย (ไม่ทบต้น)', spec: simpleInterest },
]);

export const savings = withModes({ id: 'calc-savings-goal', group: 'finance', label: 'วางแผนเงินออม', icon: '🎯',
  description: 'ต้องออมเดือนละเท่าไรถึงเป้าหมาย หรือออมเดือนละเท่านี้จะได้เท่าไร' }, 'ต้องการรู้', [
  { value: 'goal', label: 'ต้องออมเดือนละเท่าไร', spec: savingsGoal },
  { value: 'monthly', label: 'ออมรายเดือนแล้วจะได้เท่าไร', spec: monthlySavings },
]);

export const financeCalculators = [interest, savings, loan, roi];
void fail;
