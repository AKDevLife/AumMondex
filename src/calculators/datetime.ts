import { withModes } from './modes.js';
import type { CalcOutput, CalculatorSpec } from './types.js';
import { fail, fmt, parse } from './util.js';
import { THAI_HOLIDAY_YEARS, THAI_HOLIDAYS } from './thaiHolidays.js';

const DAY = 86_400_000;
/** 'YYYY-MM-DD' → UTC midnight ms (calendar-day arithmetic is TZ-independent). */
export function parseDate(s: string | undefined): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s ?? '');
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const t = Date.UTC(y, mo - 1, d);
  const dt = new Date(t);
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d ? t : null;
}
export const todayUTC = (now = new Date()) => Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
const thai = new Intl.DateTimeFormat('th-TH', { dateStyle: 'long', timeZone: 'UTC' });
const thaiWeekday = new Intl.DateTimeFormat('th-TH', { weekday: 'long', timeZone: 'UTC' });
export const thaiDate = (t: number) => thai.format(new Date(t));

/** Bank-of-Thailand holiday name for a UTC-midnight timestamp, if any. */
export const thaiHoliday = (t: number): string | undefined => THAI_HOLIDAYS[new Date(t).toISOString().slice(0, 10)];
const isWeekday = (t: number) => { const wd = new Date(t).getUTCDay(); return wd !== 0 && wd !== 6; };
/** Note when [s, e] reaches years without holiday data. */
function coverageNote(s: number, e: number) {
  const missing: number[] = [];
  for (let y = new Date(s).getUTCFullYear(); y <= new Date(e).getUTCFullYear(); y++) if (!THAI_HOLIDAY_YEARS.includes(y)) missing.push(y + 543);
  if (!missing.length) return [];
  const list = missing.length > 3 ? `${missing[0]}–${missing[missing.length - 1]}` : missing.join(', ');
  return [{ label: 'หมายเหตุ', value: `ยังไม่มีข้อมูลวันหยุดของปี ${list} — ไม่ได้หักวันหยุดนักขัตฤกษ์ในปีนั้น` }];
}

/** Calendar difference a→b (b ≥ a) in years, months, days. */
export function ymd(a: number, b: number) {
  const A = new Date(a), B = new Date(b);
  let y = B.getUTCFullYear() - A.getUTCFullYear(), m = B.getUTCMonth() - A.getUTCMonth(), d = B.getUTCDate() - A.getUTCDate();
  if (d < 0) { m -= 1; d += new Date(Date.UTC(B.getUTCFullYear(), B.getUTCMonth(), 0)).getUTCDate(); }
  if (m < 0) { y -= 1; m += 12; }
  return { y, m, d };
}

const dateIn = (key: string, label: string, def?: string) => ({ key, label, type: 'date' as const, default: def });

export const age: CalculatorSpec = {
  id: 'calc-age', group: 'datetime', label: 'คำนวณอายุ', icon: '🎂',
  description: 'อายุเป็นปี เดือน วัน และจำนวนวันจนถึงวันเกิดครั้งถัดไป',
  inputs: [dateIn('birth', 'วันเกิด'), dateIn('asof', 'ณ วันที่', '@today')],
  compute(v) {
    const b = parseDate(v.birth), a = parseDate(v.asof);
    if (b === null) return fail({ birth: 'กรุณาเลือกวันเกิด' });
    if (a === null) return fail({ asof: 'กรุณาเลือกวันที่' });
    if (b > a) return fail({ birth: 'วันเกิดต้องไม่อยู่หลังวันที่คำนวณ' });
    const { y, m, d } = ymd(b, a);
    const B = new Date(b), A = new Date(a);
    let next = Date.UTC(A.getUTCFullYear(), B.getUTCMonth(), B.getUTCDate());
    if (next < a) next = Date.UTC(A.getUTCFullYear() + 1, B.getUTCMonth(), B.getUTCDate());
    return { ok: true, outputs: [
      { label: 'อายุ', value: `${y} ปี ${m} เดือน ${d} วัน`, primary: true },
      { label: 'รวมเป็นวัน', value: `${fmt((a - b) / DAY, 0)} วัน` },
      { label: 'วันเกิดครั้งถัดไป', value: next === a ? 'วันนี้ 🎉' : `อีก ${fmt((next - a) / DAY, 0)} วัน` },
    ] };
  },
  formula: 'นับปีและเดือนตามปฏิทิน แล้วนับวันที่เหลือ (ยืมจำนวนวันของเดือนก่อนหน้าเมื่อวันติดลบ)',
};

export const daysBetween: CalculatorSpec = {
  id: 'calc-days-between', group: 'datetime', label: 'จำนวนวันระหว่างวันที่', icon: '📅',
  description: 'นับจำนวนวัน สัปดาห์ และวันทำการระหว่างสองวันที่',
  inputs: [dateIn('from', 'ตั้งแต่วันที่', '@today'), dateIn('to', 'ถึงวันที่'),
    { key: 'inclusive', label: 'นับรวมวันสุดท้าย', type: 'select', default: 'no', options: [{ value: 'no', label: 'ไม่นับ' }, { value: 'yes', label: 'นับรวม' }] }],
  compute(v) {
    const a = parseDate(v.from), b = parseDate(v.to);
    if (a === null) return fail({ from: 'กรุณาเลือกวันที่' });
    if (b === null) return fail({ to: 'กรุณาเลือกวันที่' });
    const [s, e] = a <= b ? [a, b] : [b, a];
    const days = (e - s) / DAY + (v.inclusive === 'yes' ? 1 : 0);
    let work = 0, hol = 0;
    for (let t = s; t < s + days * DAY; t += DAY) if (isWeekday(t)) { if (thaiHoliday(t)) hol++; else work++; }
    return { ok: true, outputs: [
      { label: 'จำนวนวัน', value: `${fmt(days, 0)} วัน`, primary: true },
      { label: 'เท่ากับ', value: `${Math.floor(days / 7)} สัปดาห์ ${days % 7} วัน` },
      { label: 'วันทำการ (จ–ศ ไม่รวมวันหยุด)', value: `${fmt(work, 0)} วัน` },
      { label: 'วันหยุดนักขัตฤกษ์ที่หักออก', value: `${fmt(hol, 0)} วัน` },
      ...coverageNote(s, Math.max(s, s + (days - 1) * DAY)),
    ] };
  },
  formula: 'จำนวนวัน = วันสิ้นสุด − วันเริ่ม (+1 ถ้านับรวมวันสุดท้าย) · วันทำการ = วันจันทร์–ศุกร์ที่ไม่ใช่วันหยุดสถาบันการเงิน (ประกาศ ธปท. รวมวันชดเชย)',
};

export const countdown: CalculatorSpec = {
  id: 'calc-countdown', group: 'datetime', label: 'นับถอยหลังถึงวันสำคัญ', icon: '⏳',
  description: 'เหลืออีกกี่วันถึงวันสำคัญ',
  inputs: [dateIn('target', 'วันสำคัญ')],
  compute(v, now = new Date()) {
    const t = parseDate(v.target);
    if (t === null) return fail({ target: 'กรุณาเลือกวันที่' });
    const diff = (t - todayUTC(now)) / DAY;
    return { ok: true, outputs: [
      { label: diff >= 0 ? 'เหลืออีก' : 'ผ่านมาแล้ว', value: diff === 0 ? 'วันนี้!' : `${fmt(Math.abs(diff), 0)} วัน`, primary: true },
      { label: 'ตรงกับ', value: `${thaiWeekday.format(new Date(t))}ที่ ${thaiDate(t)}` },
    ] };
  },
  formula: 'จำนวนวัน = วันสำคัญ − วันนี้ (ตามวันที่ของอุปกรณ์)',
};

export const parseTime = (s?: string) => { const m = /^(\d{1,2}):(\d{2})$/.exec(s ?? ''); if (!m) return null; const h = Number(m[1]), mi = Number(m[2]); return h < 24 && mi < 60 ? h * 60 + mi : null; };
export const timeBetween: CalculatorSpec = {
  id: 'calc-time-between', group: 'datetime', label: 'ระยะเวลาระหว่างเวลา', icon: '🕒',
  description: 'คำนวณชั่วโมงและนาทีระหว่างสองเวลา รองรับข้ามเที่ยงคืน',
  inputs: [{ key: 'start', label: 'เวลาเริ่ม', type: 'time' }, { key: 'end', label: 'เวลาสิ้นสุด', type: 'time' }, { key: 'break', label: 'พัก', type: 'number', unit: 'นาที', optional: true }],
  compute(v) {
    const s = parseTime(v.start), e = parseTime(v.end);
    if (s === null) return fail({ start: 'กรุณาเลือกเวลา' });
    if (e === null) return fail({ end: 'กรุณาเลือกเวลา' });
    const p = parse(v, { break: { min: 0, max: 1440, optional: true } });
    if (!p.ok) return p;
    let mins = e - s; if (mins < 0) mins += 1440; // overnight
    mins -= p.v.break;
    if (mins < 0) return fail({ break: 'เวลาพักมากกว่าช่วงเวลา' });
    return { ok: true, outputs: [{ label: 'ระยะเวลา', value: `${Math.floor(mins / 60)} ชั่วโมง ${mins % 60} นาที`, primary: true }, { label: 'รวมเป็นนาที', value: `${fmt(mins, 0)} นาที` }, { label: 'เป็นชั่วโมง (ทศนิยม)', value: fmt(mins / 60, 2) }] };
  },
  formula: 'ระยะเวลา = เวลาสิ้นสุด − เวลาเริ่ม (ถ้าติดลบ บวก 24 ชั่วโมง = ข้ามเที่ยงคืน) − เวลาพัก',
};

export const dueDate: CalculatorSpec = {
  id: 'calc-due-date', group: 'datetime', label: 'คำนวณวันครบกำหนด', icon: '📌',
  description: 'บวกจำนวนวันหรือวันทำการจากวันเริ่มต้น',
  inputs: [dateIn('start', 'วันเริ่มต้น', '@today'), { key: 'days', label: 'อีก', type: 'number', unit: 'วัน' },
    { key: 'mode', label: 'นับแบบ', type: 'select', default: 'calendar', options: [{ value: 'calendar', label: 'ทุกวัน' }, { value: 'business', label: 'เฉพาะวันทำการ (จ–ศ ไม่รวมวันหยุด)' }] }],
  compute(v) {
    const s = parseDate(v.start);
    if (s === null) return fail({ start: 'กรุณาเลือกวันที่' });
    const p = parse(v, { days: { int: true, min: 0, max: 36500 } });
    if (!p.ok) return p;
    let t = s;
    const skipped: string[] = [];
    if (v.mode === 'business') {
      let n = p.v.days;
      while (n > 0) { t += DAY; if (!isWeekday(t)) continue; const h = thaiHoliday(t); if (h) skipped.push(`${thaiDate(t)} ${h}`); else n--; }
    } else t = s + p.v.days * DAY;
    const outputs: CalcOutput[] = [{ label: 'ครบกำหนด', value: `${thaiWeekday.format(new Date(t))}ที่ ${thaiDate(t)}`, primary: true }];
    if (v.mode === 'business') {
      outputs.push({ label: 'ข้ามวันหยุดนักขัตฤกษ์', value: skipped.length ? `${skipped.length} วัน: ${skipped.slice(0, 5).join(' · ')}${skipped.length > 5 ? ' …' : ''}` : 'ไม่มี' });
      outputs.push(...coverageNote(s, t));
    }
    return { ok: true, outputs };
  },
  formula: 'ทุกวัน: วันเริ่ม + จำนวนวัน · วันทำการ: เลื่อนไปทีละวันโดยข้ามเสาร์–อาทิตย์และวันหยุดสถาบันการเงิน (ประกาศ ธปท. รวมวันชดเชย)',
};

export const dateDays = withModes({ id: 'calc-days-between', group: 'datetime', label: 'นับวัน / วันครบกำหนด', icon: '📅',
  description: 'นับจำนวนวันและวันทำการระหว่างวันที่ นับถอยหลังถึงวันสำคัญ หรือบวกวันหาวันครบกำหนด' }, 'ต้องการ', [
  { value: 'between', label: 'จำนวนวันระหว่างวันที่', spec: daysBetween },
  { value: 'countdown', label: 'นับถอยหลังถึงวันสำคัญ', spec: countdown },
  { value: 'due', label: 'วันครบกำหนด (บวกวัน)', spec: dueDate },
]);

export const datetimeCalculators = [age, dateDays, timeBetween];
