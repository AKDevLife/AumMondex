import { withModes } from './modes.js';
import type { CalculatorSpec } from './types.js';
import { baht, fail, fmt, parse, round } from './util.js';

/**
 * Thai personal income tax (ภ.ง.ด.90/91) progressive rates — Revenue Code s.48(1), Royal Decree No. 470 (B.E. 2560).
 * Source: กรมสรรพากร (rd.go.th, หน้า "อัตราภาษีเงินได้บุคคลธรรมดา") (public statutory rates).
 */
export const PIT_BRACKETS: readonly { upTo: number; rate: number }[] = [
  { upTo: 150_000, rate: 0 }, { upTo: 300_000, rate: 0.05 }, { upTo: 500_000, rate: 0.10 }, { upTo: 750_000, rate: 0.15 },
  { upTo: 1_000_000, rate: 0.20 }, { upTo: 2_000_000, rate: 0.25 }, { upTo: 5_000_000, rate: 0.30 }, { upTo: Infinity, rate: 0.35 },
];
export const SALARY_EXPENSE = { rate: 0.5, cap: 100_000 }; // s.42 bis: 40(1)+(2) combined
export const PERSONAL_ALLOWANCE = 60_000;

/** Tax on net taxable income, with per-bracket breakdown. */
export function progressiveTax(net: number): { tax: number; marginal: number; rows: { from: number; to: number; rate: number; tax: number }[] } {
  let prev = 0, tax = 0, marginal = 0;
  const rows: { from: number; to: number; rate: number; tax: number }[] = [];
  for (const b of PIT_BRACKETS) {
    if (net <= prev) break;
    const top = Math.min(net, b.upTo), t = (top - prev) * b.rate;
    rows.push({ from: prev, to: top, rate: b.rate, tax: t });
    tax += t; marginal = b.rate; prev = b.upTo;
  }
  return { tax: round(tax), marginal, rows };
}

const TAX_NOTE = 'ประมาณการเบื้องต้นจากอัตราภาษีของกรมสรรพากร ไม่ใช่คำแนะนำทางภาษี — ยื่นจริงตรวจสอบที่ rd.go.th';

export const incomeTax: CalculatorSpec = {
  id: 'calc-income-tax', group: 'finance', label: 'ภาษีเงินได้บุคคลธรรมดา', icon: '🧾',
  description: 'ประมาณภาษีจากเงินเดือน/ค่าจ้างทั้งปี หักค่าใช้จ่าย ค่าลดหย่อน แล้วคิดอัตราก้าวหน้า',
  inputs: [
    { key: 'income', label: 'เงินได้ทั้งปี (เงินเดือน/ค่าจ้าง)', type: 'number', unit: 'บาท' },
    { key: 'sso', label: 'ประกันสังคมที่จ่ายทั้งปี', type: 'number', unit: 'บาท', optional: true, placeholder: '0' },
    { key: 'other', label: 'ค่าลดหย่อนอื่น ๆ รวม', type: 'number', unit: 'บาท', optional: true, placeholder: '0' },
    { key: 'withheld', label: 'ภาษีที่ถูกหัก ณ ที่จ่ายแล้ว', type: 'number', unit: 'บาท', optional: true, placeholder: '0' },
  ],
  compute(v) {
    const p = parse(v, { income: { min: 0, max: 1e11 }, sso: { min: 0, optional: true }, other: { min: 0, optional: true }, withheld: { min: 0, optional: true } });
    if (!p.ok) return p;
    const { income, sso, other, withheld } = p.v;
    const expense = Math.min(income * SALARY_EXPENSE.rate, SALARY_EXPENSE.cap);
    const net = Math.max(0, income - expense - PERSONAL_ALLOWANCE - sso - other);
    const { tax, marginal, rows } = progressiveTax(net);
    const diff = round(tax - withheld);
    const outputs = [
      { label: 'ภาษีที่ต้องเสียทั้งปี', value: baht(tax), primary: true },
      { label: 'เงินได้สุทธิ', value: baht(round(net)) },
      { label: 'อัตราภาษีเฉลี่ย (จากเงินได้)', value: `${fmt(income ? (tax / income) * 100 : 0)}%` },
      { label: 'อัตราขั้นสูงสุดที่ถึง', value: `${fmt(marginal * 100)}%` },
    ];
    if (withheld > 0) outputs.push({ label: diff >= 0 ? 'ต้องชำระเพิ่ม' : 'ขอคืนได้', value: baht(Math.abs(diff)) });
    return {
      ok: true, outputs,
      steps: [
        `หักค่าใช้จ่าย 50% ไม่เกิน 100,000 = ${baht(round(expense))}`,
        `ลดหย่อนส่วนตัว ${baht(PERSONAL_ALLOWANCE)}${sso ? ` · ประกันสังคม ${baht(sso)}` : ''}${other ? ` · อื่น ๆ ${baht(other)}` : ''}`,
        ...rows.filter((r) => r.rate > 0).map((r) => `${fmt(r.from)}–${fmt(r.to)} × ${fmt(r.rate * 100)}% = ${baht(round(r.tax))}`),
      ],
    };
  },
  formula: 'เงินได้สุทธิ = เงินได้ − ค่าใช้จ่าย (50% ไม่เกิน 100,000) − ลดหย่อนส่วนตัว 60,000 − ลดหย่อนอื่น · ภาษีอัตราก้าวหน้า: 0–150,000 ยกเว้น · 5% · 10% · 15% · 20% · 25% · 30% · 35% (เกิน 5 ล้าน)',
  assumptions: ['เฉพาะเงินได้ประเภทเงินเดือน/ค่าจ้าง (40(1)–(2))', 'ไม่รวมการคำนวณภาษีวิธีที่ 2 (0.5% ของเงินได้) สำหรับเงินได้ประเภทอื่น', 'ค่าลดหย่อนอื่นให้รวมยอดเอง (ประกันชีวิต กองทุน บุตร ฯลฯ) ตามเงื่อนไขของกรมสรรพากร'],
  disclaimer: TAX_NOTE,
};

export const WHT_RATES = [
  { value: '1', label: '1% — ค่าขนส่ง' }, { value: '2', label: '2% — ค่าโฆษณา' }, { value: '3', label: '3% — ค่าบริการ/ค่าจ้างทำของ/ฟรีแลนซ์' },
  { value: '5', label: '5% — ค่าเช่า/รางวัล' }, { value: '10', label: '10% — เงินปันผล' }, { value: '15', label: '15% — ดอกเบี้ย' },
] as const;

export const withholding: CalculatorSpec = {
  id: 'calc-withholding', group: 'finance', label: 'ภาษีหัก ณ ที่จ่าย', icon: '✂️',
  description: 'คำนวณภาษีหัก ณ ที่จ่ายและยอดรับสุทธิ เลือกอัตราและรวม VAT 7% ได้',
  inputs: [
    { key: 'amount', label: 'ค่าบริการ (ก่อน VAT)', type: 'number', unit: 'บาท' },
    { key: 'rate', label: 'อัตราหัก ณ ที่จ่าย', type: 'select', default: '3', options: WHT_RATES },
    { key: 'vat', label: 'VAT', type: 'select', default: '0', options: [{ value: '0', label: 'ไม่มี VAT' }, { value: '7', label: 'มี VAT 7%' }] },
  ],
  compute(v) {
    const p = parse(v, { amount: { gt: 0, max: 1e11 } });
    if (!p.ok) return p;
    const rate = Number(v.rate ?? '3'), vatRate = Number(v.vat ?? '0');
    if (!WHT_RATES.some((r) => Number(r.value) === rate)) return fail({ rate: 'เลือกอัตรา' });
    const { amount } = p.v;
    const wht = round(amount * rate / 100), vat = round(amount * vatRate / 100);
    return {
      ok: true,
      outputs: [
        { label: 'ยอดรับสุทธิ', value: baht(round(amount + vat - wht)), primary: true },
        { label: `ภาษีหัก ณ ที่จ่าย ${rate}%`, value: baht(wht) },
        ...(vatRate ? [{ label: 'VAT 7%', value: baht(vat) }] : []),
        { label: 'ยอดรวมตามใบแจ้งหนี้', value: baht(round(amount + vat)) },
      ],
    };
  },
  formula: 'ภาษีหัก ณ ที่จ่าย = ค่าบริการก่อน VAT × อัตรา · ยอดรับสุทธิ = ค่าบริการ + VAT − ภาษีหัก ณ ที่จ่าย',
  assumptions: ['คิดหัก ณ ที่จ่ายจากยอดก่อน VAT', 'อัตราเป็นกรณีทั่วไปตามคำสั่งกรมสรรพากรที่ ท.ป.4/2528 — ตรวจสอบประเภทเงินได้จริงอีกครั้ง'],
  disclaimer: TAX_NOTE,
};

export const taxTools = withModes({ id: 'calc-income-tax', group: 'finance', label: 'ภาษีเงินได้ / หัก ณ ที่จ่าย', icon: '🧾',
  description: 'ประมาณภาษีเงินได้บุคคลธรรมดาทั้งปี หรือคิดภาษีหัก ณ ที่จ่ายของแต่ละรายการ' }, 'ต้องการคำนวณ', [
  { value: 'income', label: 'ภาษีเงินได้ทั้งปี', spec: incomeTax },
  { value: 'wht', label: 'ภาษีหัก ณ ที่จ่าย', spec: withholding },
]);

export const unitPrice: CalculatorSpec = {
  id: 'calc-unit-price', group: 'everyday', label: 'เทียบราคาต่อหน่วย', icon: '⚖️',
  description: 'สินค้าขนาดไหนคุ้มกว่า — เทียบราคาต่อกรัม/มล./ชิ้น ได้ 2–3 ตัวเลือก',
  inputs: [
    { key: 'pa', label: 'ราคา A', type: 'number', unit: 'บาท' }, { key: 'qa', label: 'ปริมาณ A', type: 'number', placeholder: 'เช่น 500' },
    { key: 'pb', label: 'ราคา B', type: 'number', unit: 'บาท' }, { key: 'qb', label: 'ปริมาณ B', type: 'number' },
    { key: 'pc', label: 'ราคา C (ถ้ามี)', type: 'number', unit: 'บาท', optional: true }, { key: 'qc', label: 'ปริมาณ C (ถ้ามี)', type: 'number', optional: true },
  ],
  compute(v) {
    const p = parse(v, { pa: { gt: 0 }, qa: { gt: 0 }, pb: { gt: 0 }, qb: { gt: 0 }, pc: { min: 0, optional: true }, qc: { min: 0, optional: true } });
    if (!p.ok) return p;
    const { pa, qa, pb, qb, pc, qc } = p.v;
    if ((pc > 0) !== (qc > 0)) return fail(pc > 0 ? { qc: 'กรอกปริมาณ C' } : { pc: 'กรอกราคา C' });
    const items = [{ k: 'A', u: pa / qa }, { k: 'B', u: pb / qb }, ...(pc > 0 ? [{ k: 'C', u: pc / qc }] : [])];
    const best = items.reduce((a, b) => (b.u < a.u ? b : a));
    const worst = items.reduce((a, b) => (b.u > a.u ? b : a));
    const tie = items.every((i) => Math.abs(i.u - best.u) < 1e-12);
    return {
      ok: true,
      outputs: [
        { label: 'คุ้มที่สุด', value: tie ? 'เท่ากัน' : `${best.k} (ถูกกว่า ${worst.k} ${fmt(((worst.u - best.u) / worst.u) * 100)}%)`, primary: true },
        ...items.map((i) => ({ label: `ราคาต่อหน่วย ${i.k}`, value: `${fmt(i.u, 4)} บาท` })),
      ],
    };
  },
  formula: 'ราคาต่อหน่วย = ราคา ÷ ปริมาณ (ใช้หน่วยเดียวกันทุกตัวเลือก) · ถูกกว่า % = (แพงสุด − ถูกสุด) ÷ แพงสุด × 100',
  assumptions: ['ปริมาณของทุกตัวเลือกต้องเป็นหน่วยเดียวกัน (เช่น กรัมทั้งหมด)'],
};
