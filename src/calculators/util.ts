import type { CalcResult } from './types.js';

/** Parses a user number: allows commas/spaces as thousand separators; rejects empty/NaN/∞. */
export function num(raw: string | undefined): number | null {
  if (raw === undefined) return null;
  const s = raw.replace(/[,\s]/g, '').replace(/^\+/, '');
  if (s === '' || !/^-?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/** Collects numbers with validation rules; returns parsed values or an error map. */
export function parse<K extends string>(values: Record<string, string>, rules: Record<K, { min?: number; max?: number; gt?: number; int?: boolean; optional?: boolean }>):
  { ok: true; v: Record<K, number> } | { ok: false; errors: Record<string, string> } {
  const v = {} as Record<K, number>;
  const errors: Record<string, string> = {};
  for (const k of Object.keys(rules) as K[]) {
    const r = rules[k];
    const raw = values[k];
    if ((raw ?? '').trim() === '') { if (r.optional) { v[k] = 0; continue; } errors[k] = 'กรุณากรอกตัวเลข'; continue; }
    const n = num(raw);
    if (n === null) errors[k] = 'ต้องเป็นตัวเลข';
    else if (r.int && !Number.isInteger(n)) errors[k] = 'ต้องเป็นจำนวนเต็ม';
    else if (r.gt !== undefined && !(n > r.gt)) errors[k] = `ต้องมากกว่า ${fmt(r.gt)}`;
    else if (r.min !== undefined && n < r.min) errors[k] = `ต้องไม่น้อยกว่า ${fmt(r.min)}`;
    else if (r.max !== undefined && n > r.max) errors[k] = `ต้องไม่เกิน ${fmt(r.max)}`;
    else v[k] = n;
  }
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, v };
}

export const fail = (errors: Record<string, string>): CalcResult => ({ ok: false, errors });

/** Thai-formatted number with up to `max` decimals (no trailing zeros). */
export function fmt(n: number, max = 2): string {
  const v = Object.is(n, -0) ? 0 : n;
  return v.toLocaleString('th-TH', { maximumFractionDigits: max, minimumFractionDigits: 0 });
}
/** Money in baht, always 2 decimals. */
export const baht = (n: number) => `${(Object.is(n, -0) ? 0 : n).toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} บาท`;
/** Round half away from zero to `d` decimals (avoids 1.005 → 1.00 float issues). */
export const round = (n: number, d = 2) => { const f = 10 ** d; return Math.sign(n) * Math.round((Math.abs(n) + Number.EPSILON) * f) / f; };
