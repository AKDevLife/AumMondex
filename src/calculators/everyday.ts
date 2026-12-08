import { withModes } from './modes.js';
import type { CalculatorSpec } from './types.js';
import { baht, fail, fmt, num, parse, round } from './util.js';

export const percent: CalculatorSpec = {
  id: 'calc-percent', group: 'everyday', label: 'คำนวณเปอร์เซ็นต์', icon: '％',
  description: 'หาค่าเปอร์เซ็นต์ของจำนวน หาว่าเป็นกี่เปอร์เซ็นต์ และอัตราการเปลี่ยนแปลง',
  inputs: [
    { key: 'mode', label: 'ต้องการหา', type: 'select', default: 'of', options: [
      { value: 'of', label: 'A% ของ B เท่ากับเท่าไร' }, { value: 'is', label: 'A เป็นกี่ % ของ B' }, { value: 'change', label: 'เปลี่ยนจาก A เป็น B กี่ %' }] },
    { key: 'a', label: 'A', type: 'number' }, { key: 'b', label: 'B', type: 'number' },
  ],
  compute(v) {
    const p = parse(v, { a: {}, b: {} });
    if (!p.ok) return p;
    const { a, b } = p.v;
    if (v.mode === 'is') {
      if (b === 0) return fail({ b: 'B ต้องไม่เป็น 0' });
      return { ok: true, outputs: [{ label: 'ผลลัพธ์', value: `${fmt((a / b) * 100, 4)}%`, primary: true }] };
    }
    if (v.mode === 'change') {
      if (a === 0) return fail({ a: 'A ต้องไม่เป็น 0' });
      const c = ((b - a) / Math.abs(a)) * 100;
      return { ok: true, outputs: [{ label: c >= 0 ? 'เพิ่มขึ้น' : 'ลดลง', value: `${fmt(Math.abs(c), 4)}%`, primary: true }, { label: 'ส่วนต่าง', value: fmt(b - a, 4) }] };
    }
    return { ok: true, outputs: [{ label: 'ผลลัพธ์', value: fmt((a / 100) * b, 4), primary: true }] };
  },
  formula: 'A% ของ B = A ÷ 100 × B · A เป็นกี่ % ของ B = A ÷ B × 100 · % การเปลี่ยนแปลง = (B − A) ÷ |A| × 100',
};

export const discount: CalculatorSpec = {
  id: 'calc-discount', group: 'everyday', label: 'คำนวณส่วนลด', icon: '🏷️',
  description: 'ราคาหลังหักส่วนลด รองรับส่วนลดซ้อน 2 ชั้น',
  inputs: [
    { key: 'price', label: 'ราคาเต็ม', type: 'number', unit: 'บาท' },
    { key: 'd1', label: 'ส่วนลด', type: 'number', unit: '%' },
    { key: 'd2', label: 'ส่วนลดเพิ่ม (ถ้ามี)', type: 'number', unit: '%', optional: true },
  ],
  compute(v) {
    const p = parse(v, { price: { min: 0 }, d1: { min: 0, max: 100 }, d2: { min: 0, max: 100, optional: true } });
    if (!p.ok) return p;
    const { price, d1, d2 } = p.v;
    const final = round(price * (1 - d1 / 100) * (1 - d2 / 100));
    return { ok: true, outputs: [
      { label: 'ราคาหลังลด', value: baht(final), primary: true },
      { label: 'ประหยัดไป', value: baht(round(price - final)) },
      { label: 'ส่วนลดรวม', value: `${fmt(price ? (1 - final / price) * 100 : 0)}%` },
    ] };
  },
  formula: 'ราคาหลังลด = ราคา × (1 − ส่วนลด1 ÷ 100) × (1 − ส่วนลด2 ÷ 100) — ส่วนลดซ้อนคิดต่อจากราคาที่ลดแล้ว ไม่ใช่บวกกัน',
};

export const vat: CalculatorSpec = {
  id: 'calc-vat', group: 'everyday', label: 'คำนวณ VAT 7%', icon: '🧾',
  description: 'บวก VAT 7% เข้าราคา หรือถอด VAT ออกจากราคาที่รวม VAT แล้ว',
  inputs: [
    { key: 'mode', label: 'ราคาที่กรอก', type: 'select', default: 'exclusive', options: [
      { value: 'exclusive', label: 'ยังไม่รวม VAT (บวก VAT)' }, { value: 'inclusive', label: 'รวม VAT แล้ว (ถอด VAT)' }] },
    { key: 'amount', label: 'ราคา', type: 'number', unit: 'บาท' },
    { key: 'rate', label: 'อัตรา VAT', type: 'number', unit: '%', default: '7' },
  ],
  compute(v) {
    const p = parse(v, { amount: { min: 0 }, rate: { min: 0, max: 100 } });
    if (!p.ok) return p;
    const { amount, rate } = p.v;
    const net = v.mode === 'inclusive' ? amount / (1 + rate / 100) : amount;
    const tax = net * (rate / 100);
    return { ok: true, outputs: [
      { label: 'ราคารวม VAT', value: baht(round(net + tax)), primary: v.mode !== 'inclusive' },
      { label: 'ราคาก่อน VAT', value: baht(round(net)), primary: v.mode === 'inclusive' },
      { label: `VAT ${fmt(rate)}%`, value: baht(round(tax)) },
    ] };
  },
  formula: 'บวก VAT: ราคารวม = ราคา × (1 + 7/100) · ถอด VAT: ราคาก่อน VAT = ราคารวม ÷ 1.07, VAT = ราคารวม − ราคาก่อน VAT',
};

export const splitBill: CalculatorSpec = {
  id: 'calc-split', group: 'everyday', label: 'หารบิล', icon: '🧮',
  description: 'หารบิลเท่ากันทุกคน หรือแยกตามรายการว่าแต่ละคนสั่งอะไร',
  customTool: 'bill-split',
  inputs: [
    { key: 'total', label: 'ยอดรวม', type: 'number', unit: 'บาท' },
    { key: 'people', label: 'จำนวนคน', type: 'number', default: '2' },
  ],
  compute(v) {
    const p = parse(v, { total: { min: 0 }, people: { int: true, min: 1, max: 1000 } });
    if (!p.ok) return p;
    const { total, people } = p.v;
    const each = Math.ceil((total / people) * 100) / 100; // round up to the satang so the bill is covered
    return { ok: true, outputs: [
      { label: 'คนละ', value: baht(each), primary: true },
      { label: 'เงินที่เก็บได้รวม', value: baht(round(each * people)) },
    ] };
  },
  formula: 'คนละ = ยอดรวม ÷ จำนวนคน (ปัดขึ้นเป็นสตางค์เพื่อให้เงินพอ)',
};

const DENOMS = [1000, 500, 100, 50, 20, 10, 5, 2, 1, 0.5, 0.25];
/** Greedy breakdown into Thai banknotes/coins (satang-exact using integer math). */
export function changeBreakdown(amount: number): { value: number; count: number }[] {
  let s = Math.round(amount * 100);
  const out: { value: number; count: number }[] = [];
  for (const d of DENOMS) {
    const ds = Math.round(d * 100);
    const c = Math.floor(s / ds);
    if (c) { out.push({ value: d, count: c }); s -= c * ds; }
  }
  return out;
}

export const change: CalculatorSpec = {
  id: 'calc-change', group: 'everyday', label: 'คำนวณเงินทอน', icon: '💵',
  description: 'เงินทอนพร้อมจำนวนธนบัตรและเหรียญ',
  inputs: [{ key: 'price', label: 'ราคาสินค้า', type: 'number', unit: 'บาท' }, { key: 'paid', label: 'รับเงินมา', type: 'number', unit: 'บาท' }],
  compute(v) {
    const p = parse(v, { price: { min: 0 }, paid: { min: 0 } });
    if (!p.ok) return p;
    const diff = round(p.v.paid - p.v.price);
    if (diff < 0) return fail({ paid: `เงินไม่พอ ขาดอีก ${baht(-diff)}` });
    const parts = changeBreakdown(diff);
    const leftover = round(diff - parts.reduce((s, x) => s + x.value * x.count, 0));
    return { ok: true, outputs: [
      { label: 'เงินทอน', value: baht(diff), primary: true },
      ...parts.map((x) => ({ label: x.value >= 20 ? `แบงก์ ${fmt(x.value)}` : x.value >= 1 ? `เหรียญ ${fmt(x.value)} บาท` : `เหรียญ ${fmt(x.value * 100)} สตางค์`, value: `${x.count}` })),
      ...(leftover > 0 ? [{ label: 'เศษที่ทอนเป็นเหรียญไม่ได้', value: baht(leftover) }] : []),
    ] };
  },
  formula: 'เงินทอน = เงินที่รับ − ราคา แล้วแตกเป็นธนบัตร/เหรียญจากมูลค่าสูงไปต่ำ (1000, 500, 100, 50, 20, 10, 5, 2, 1 บาท, 50 และ 25 สตางค์)',
};

export const average: CalculatorSpec = {
  id: 'calc-average', group: 'everyday', label: 'คำนวณค่าเฉลี่ย', icon: '📊',
  description: 'ค่าเฉลี่ย มัธยฐาน ผลรวม ค่าต่ำสุดและสูงสุดของชุดตัวเลข',
  inputs: [{ key: 'list', label: 'ตัวเลข (คั่นด้วยช่องว่าง เครื่องหมายจุลภาค หรือขึ้นบรรทัดใหม่)', type: 'list', placeholder: 'เช่น 10 20 35.5' }],
  compute(v) {
    const parts = (v.list ?? '').split(/[\s,;]+/).filter(Boolean);
    if (!parts.length) return fail({ list: 'กรุณากรอกตัวเลขอย่างน้อย 1 ตัว' });
    const nums = parts.map((x) => num(x));
    if (nums.some((n) => n === null)) return fail({ list: 'มีค่าที่ไม่ใช่ตัวเลข' });
    const xs = (nums as number[]).slice().sort((a, b) => a - b);
    const sum = xs.reduce((s, x) => s + x, 0);
    const mid = xs.length / 2;
    const median = xs.length % 2 ? xs[Math.floor(mid)]! : (xs[mid - 1]! + xs[mid]!) / 2;
    return { ok: true, outputs: [
      { label: 'ค่าเฉลี่ย', value: fmt(sum / xs.length, 4), primary: true },
      { label: 'มัธยฐาน', value: fmt(median, 4) }, { label: 'ผลรวม', value: fmt(sum, 4) },
      { label: 'ต่ำสุด', value: fmt(xs[0]!, 4) }, { label: 'สูงสุด', value: fmt(xs[xs.length - 1]!, 4) }, { label: 'จำนวน', value: `${xs.length}` },
    ] };
  },
  formula: 'ค่าเฉลี่ย = ผลรวม ÷ จำนวน · มัธยฐาน = ค่ากลางหลังเรียงลำดับ (ถ้าจำนวนคู่ใช้ค่าเฉลี่ยของสองค่ากลาง)',
};

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : Math.abs(a));
export const ratio: CalculatorSpec = {
  id: 'calc-ratio', group: 'everyday', label: 'คำนวณอัตราส่วน', icon: '⚖️',
  description: 'ทำอัตราส่วนให้อยู่ในรูปอย่างต่ำ และหาค่าที่หายไปใน A : B = C : X',
  inputs: [
    { key: 'a', label: 'A', type: 'number' }, { key: 'b', label: 'B', type: 'number' },
    { key: 'c', label: 'C (ถ้าต้องการหา X)', type: 'number', optional: true },
  ],
  compute(v) {
    const p = parse(v, { a: { gt: 0 }, b: { gt: 0 } });
    if (!p.ok) return p;
    const { a, b } = p.v;
    const outputs = [];
    // Simplify using integer scaling for decimals (up to 6 dp).
    const scale = 10 ** Math.min(6, Math.max(...[a, b].map((n) => (String(n).split('.')[1] ?? '').length)));
    const A = Math.round(a * scale), B = Math.round(b * scale), g = gcd(A, B);
    outputs.push({ label: 'อัตราส่วนอย่างต่ำ', value: `${fmt(A / g, 0)} : ${fmt(B / g, 0)}`, primary: (v.c ?? '').trim() === '' });
    outputs.push({ label: 'เป็นทศนิยม (A ÷ B)', value: fmt(a / b, 6) });
    if ((v.c ?? '').trim() !== '') {
      const c = num(v.c);
      if (c === null) return fail({ c: 'ต้องเป็นตัวเลข' });
      outputs.unshift({ label: 'X', value: fmt((b * c) / a, 6), primary: true });
    }
    return { ok: true, outputs };
  },
  formula: 'อย่างต่ำ: หาร A และ B ด้วย ห.ร.ม. · A : B = C : X → X = B × C ÷ A',
};

export const percentTools = withModes({ id: 'calc-percent', group: 'everyday', label: 'เปอร์เซ็นต์ ส่วนลด VAT', icon: '%',
  description: 'คิดเปอร์เซ็นต์ ราคาหลังหักส่วนลด (ลดซ้อนได้) และ VAT 7% ในเมนูเดียว' }, 'ต้องการคำนวณ', [
  { value: 'percent', label: 'เปอร์เซ็นต์', spec: percent },
  { value: 'discount', label: 'ส่วนลด', spec: discount },
  { value: 'vat', label: 'VAT', spec: vat },
]);

export const statTools = withModes({ id: 'calc-average', group: 'everyday', label: 'ค่าเฉลี่ย / อัตราส่วน', icon: '📊',
  description: 'ค่าเฉลี่ย มัธยฐาน ผลรวม หรือทำอัตราส่วนให้อย่างต่ำและเทียบบัญญัติไตรยางศ์' }, 'ต้องการคำนวณ', [
  { value: 'average', label: 'ค่าเฉลี่ย', spec: average },
  { value: 'ratio', label: 'อัตราส่วน', spec: ratio },
]);

export const everydayCalculators = [percentTools, splitBill, change, statTools];
