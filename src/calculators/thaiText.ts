import { withModes } from './modes.js';
import type { CalculatorSpec } from './types.js';
import { fail, num, round } from './util.js';

const DIGIT = ['ศูนย์', 'หนึ่ง', 'สอง', 'สาม', 'สี่', 'ห้า', 'หก', 'เจ็ด', 'แปด', 'เก้า'];
const PLACE = ['', 'สิบ', 'ร้อย', 'พัน', 'หมื่น', 'แสน'];

/** Reads a group of up to 6 digits; `ed` = a 1 in the ones place is read "เอ็ด" (there is a higher digit somewhere). */
function readGroup(s: string, ed: boolean): string {
  let out = '';
  const n = s.length;
  for (let i = 0; i < n; i++) {
    const d = Number(s[i]), p = n - 1 - i;
    if (d === 0) continue;
    if (p === 1 && d === 1) out += 'สิบ';
    else if (p === 1 && d === 2) out += 'ยี่สิบ';
    else if (p === 0 && d === 1 && ed) out += 'เอ็ด';
    else out += DIGIT[d]! + PLACE[p]!;
  }
  return out;
}
/** Reads a non-negative integer string (any length) in Thai, e.g. "1000001" → "หนึ่งล้านเอ็ด". */
export function readThaiInteger(digits: string): string {
  const s = digits.replace(/^0+(?=\d)/, '');
  if (s === '0') return DIGIT[0]!;
  const groups: string[] = [];
  for (let end = s.length; end > 0; end -= 6) groups.unshift(s.slice(Math.max(0, end - 6), end));
  return groups.map((g, i) => {
    const hasHigher = i > 0 || g.replace(/^0+/, '').length > 1;
    return readGroup(g, hasHigher);
  }).map((t, i, a) => (i < a.length - 1 ? `${t}ล้าน` : t)).join('');
}

/** Baht text like Excel BAHTTEXT: 1250.5 → "หนึ่งพันสองร้อยห้าสิบบาทห้าสิบสตางค์". Rounds to satang. */
export function bahtText(amount: number): string {
  if (!Number.isFinite(amount)) return '';
  const neg = amount < 0;
  const fixed = round(Math.abs(amount), 2).toFixed(2);
  const [b, st] = fixed.split('.') as [string, string];
  const baht = b === '0' ? '' : `${readThaiInteger(b)}บาท`;
  const satang = st === '00' ? '' : `${readGroup(String(Number(st)), Number(st) > 9)}สตางค์`;
  const body = !baht && !satang ? 'ศูนย์บาทถ้วน' : baht && !satang ? `${baht}ถ้วน` : baht + satang;
  return (neg ? 'ลบ' : '') + body;
}

const TH = '๐๑๒๓๔๕๖๗๘๙';
export const toThaiDigits = (s: string) => s.replace(/[0-9]/g, (d) => TH[Number(d)]!);
export const toArabicDigits = (s: string) => s.replace(/[๐-๙]/g, (d) => String(TH.indexOf(d)));

const MAX_BAHT = 1e13;
export const bahtTextCalc: CalculatorSpec = {
  id: 'text-baht', group: 'text', label: 'แปลงตัวเลขเป็นคำอ่านบาท', icon: '💬',
  description: 'แปลงจำนวนเงินเป็นตัวอักษรภาษาไทย (เช่น เขียนเช็ค ใบเสร็จ) — 1,250.50 → หนึ่งพันสองร้อยห้าสิบบาทห้าสิบสตางค์',
  inputs: [{ key: 'amount', label: 'จำนวนเงิน', type: 'number', unit: 'บาท', placeholder: '1,250.50' }],
  compute(v) {
    const n = num(v.amount);
    if (n === null) return fail({ amount: 'กรุณากรอกตัวเลข' });
    if (Math.abs(n) >= MAX_BAHT) return fail({ amount: 'ต้องน้อยกว่า 10 ล้านล้าน' });
    const t = bahtText(n);
    return { ok: true, outputs: [{ label: 'คำอ่าน', value: t, primary: true }, { label: 'เลขไทย', value: toThaiDigits(Math.abs(n) < MAX_BAHT ? n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '') }] };
  },
  formula: 'อ่านทีละหลักตามตำแหน่ง (หน่วย สิบ ร้อย พัน หมื่น แสน) ทุก 6 หลักต่อด้วย "ล้าน" · 1 ในหลักหน่วยอ่าน "เอ็ด" เมื่อมีหลักที่สูงกว่า · 2 ในหลักสิบอ่าน "ยี่สิบ" · ปัดเศษเป็นสตางค์ (2 ตำแหน่ง) · ไม่มีสตางค์ลงท้าย "ถ้วน"',
  assumptions: ['รูปแบบเดียวกับฟังก์ชัน BAHTTEXT ที่ใช้ทั่วไป'],
};

export const yearCalc: CalculatorSpec = {
  id: 'text-year', group: 'text', label: 'แปลงปี พ.ศ. ↔ ค.ศ.', icon: '🗓️',
  description: 'แปลงปีพุทธศักราชกับคริสต์ศักราช (ต่างกัน 543 ปี)',
  inputs: [
    { key: 'mode', label: 'แปลงจาก', type: 'select', default: 'be', options: [{ value: 'be', label: 'พ.ศ. → ค.ศ.' }, { value: 'ce', label: 'ค.ศ. → พ.ศ.' }] },
    { key: 'year', label: 'ปี', type: 'number', placeholder: '2569' },
  ],
  compute(v) {
    const n = num(toArabicDigits(v.year ?? ''));
    if (n === null || !Number.isInteger(n)) return fail({ year: 'กรอกปีเป็นจำนวนเต็ม' });
    if (n < 1 || n > 9999) return fail({ year: 'ปีต้องอยู่ระหว่าง 1–9999' });
    const be = v.mode !== 'ce';
    const out = be ? n - 543 : n + 543;
    if (out < 1) return fail({ year: 'ผลลัพธ์ต้องเป็นปีที่มากกว่า 0' });
    return { ok: true, outputs: [{ label: be ? 'ค.ศ.' : 'พ.ศ.', value: String(out), primary: true }, { label: 'เลขไทย', value: toThaiDigits(String(out)) }] };
  },
  formula: 'ค.ศ. = พ.ศ. − 543 · พ.ศ. = ค.ศ. + 543',
  assumptions: ['ใช้การนับปีใหม่ 1 มกราคม (ตั้งแต่ พ.ศ. 2484) — ปีก่อนหน้านั้นที่ขึ้นปีใหม่ 1 เมษายนอาจต่างได้ 1 ปีสำหรับช่วงม.ค.–มี.ค.'],
};

export const thaiDigitsCalc: CalculatorSpec = {
  id: 'text-thai-digits', group: 'text', label: 'แปลงเลขไทย ↔ เลขอารบิก', icon: '๑',
  description: 'แปลงตัวเลขในข้อความระหว่างเลขไทย (๐–๙) กับเลขอารบิก (0–9) ข้อความอื่นคงเดิม',
  inputs: [{ key: 'text', label: 'ข้อความ', type: 'list', placeholder: 'เช่น ราคา ๑,๒๕๐ บาท หรือ โทร 02-123-4567' }],
  compute(v) {
    const t = v.text ?? '';
    if (!t.trim()) return fail({ text: 'กรอกข้อความ' });
    return { ok: true, outputs: [{ label: 'เป็นเลขไทย', value: toThaiDigits(t), primary: true }, { label: 'เป็นเลขอารบิก', value: toArabicDigits(t) }] };
  },
  formula: 'แทนที่ทีละตัว: 0↔๐ 1↔๑ 2↔๒ 3↔๓ 4↔๔ 5↔๕ 6↔๖ 7↔๗ 8↔๘ 9↔๙',
};

export const thaiConverter = withModes({ id: 'text-baht', group: 'text', label: 'ตัวแปลงภาษาไทย', icon: '🇹🇭',
  description: 'ตัวเลขเป็นคำอ่านบาท ปี พ.ศ. ↔ ค.ศ. และเลขไทย ↔ เลขอารบิก' }, 'แปลง', [
  { value: 'baht', label: 'ตัวเลขเป็นคำอ่านบาท', spec: bahtTextCalc },
  { value: 'year', label: 'ปี พ.ศ. ↔ ค.ศ.', spec: yearCalc },
  { value: 'digits', label: 'เลขไทย ↔ เลขอารบิก', spec: thaiDigitsCalc },
]);

export const thaiTextCalculators = [thaiConverter];
