import type { Rng } from './random.js';

export const MAX_NUMBERS_PER_DRAW = 100;
const LIMIT = 1_000_000_000;

export interface NumberRequest { min: number; max: number; count: number; unique: boolean }
export type NumberRequestIssue = { field: keyof NumberRequest; message: string };

export function validateNumberRequest(r: NumberRequest): NumberRequestIssue[] {
  const out: NumberRequestIssue[] = [];
  for (const k of ['min', 'max'] as const) {
    if (!Number.isInteger(r[k])) out.push({ field: k, message: 'ต้องเป็นจำนวนเต็ม' });
    else if (Math.abs(r[k]) > LIMIT) out.push({ field: k, message: `ต้องอยู่ระหว่าง -${LIMIT.toLocaleString()} ถึง ${LIMIT.toLocaleString()}` });
  }
  if (!Number.isInteger(r.count) || r.count < 1) out.push({ field: 'count', message: 'ต้องเป็นจำนวนเต็มตั้งแต่ 1 ขึ้นไป' });
  else if (r.count > MAX_NUMBERS_PER_DRAW) out.push({ field: 'count', message: `สุ่มได้ไม่เกิน ${MAX_NUMBERS_PER_DRAW} ตัวต่อครั้ง` });
  if (out.length) return out;
  if (r.min > r.max) out.push({ field: 'min', message: 'ค่าต่ำสุดต้องไม่มากกว่าค่าสูงสุด' });
  else if (r.unique && r.count > r.max - r.min + 1) {
    out.push({ field: 'count', message: `แบบห้ามซ้ำ สุ่มได้สูงสุด ${r.max - r.min + 1} ตัวในช่วงนี้` });
  }
  return out;
}

/** Generates integers in [min, max]. Throws if the request is invalid. */
export function generateNumbers(r: NumberRequest, rng: Rng): number[] {
  const issues = validateNumberRequest(r);
  if (issues.length) throw new Error(issues.map((i) => `${i.field}: ${i.message}`).join('; '));
  const span = r.max - r.min + 1;
  const draw = () => r.min + Math.floor(rng() * span);
  if (!r.unique) return Array.from({ length: r.count }, draw);
  const seen = new Set<number>();
  if (span <= 10_000) { // small range: partial Fisher–Yates
    const pool = Array.from({ length: span }, (_, i) => r.min + i);
    for (let i = 0; i < r.count; i++) {
      const j = i + Math.floor(rng() * (span - i));
      [pool[i], pool[j]] = [pool[j]!, pool[i]!];
    }
    return pool.slice(0, r.count);
  }
  while (seen.size < r.count) seen.add(draw()); // span >> count, rejection is cheap
  return [...seen];
}
