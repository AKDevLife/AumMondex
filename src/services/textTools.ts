import qrcode from 'qrcode-generator';
import type { Rng } from './random.js';

/** Text & code tools: password generator, text counter, QR matrix. Pure; nothing leaves the browser. */

export const PASSWORD_SETS = {
  lower: 'abcdefghijkmnopqrstuvwxyz', upper: 'ABCDEFGHJKLMNPQRSTUVWXYZ', digits: '23456789', symbols: '!@#$%^&*-_=+?',
} as const;
const AMBIGUOUS = { lower: 'l', upper: 'IO', digits: '01', symbols: '' } as const;
export type PasswordSet = keyof typeof PASSWORD_SETS;
export interface PasswordOptions { length: number; sets: readonly PasswordSet[]; avoidAmbiguous: boolean }
export const PASSWORD_LIMITS = { min: 6, max: 128 } as const;

export function validatePassword(o: PasswordOptions): string | null {
  if (!Number.isInteger(o.length) || o.length < PASSWORD_LIMITS.min || o.length > PASSWORD_LIMITS.max) return `ความยาว ${PASSWORD_LIMITS.min}–${PASSWORD_LIMITS.max} ตัว`;
  if (!o.sets.length) return 'เลือกชนิดตัวอักษรอย่างน้อย 1 ชนิด';
  if (o.length < o.sets.length) return 'ความยาวต้องไม่น้อยกว่าจำนวนชนิดที่เลือก';
  return null;
}
const alphabet = (s: PasswordSet, avoid: boolean) => (avoid ? PASSWORD_SETS[s] : PASSWORD_SETS[s] + AMBIGUOUS[s]);
const pick = (chars: string, rng: Rng) => chars[Math.floor(rng() * chars.length)]!;

/** Guarantees ≥1 char from each chosen set, then shuffles (Fisher–Yates). */
export function generatePassword(o: PasswordOptions, rng: Rng): string {
  const sets = o.sets.map((s) => alphabet(s, o.avoidAmbiguous));
  const all = sets.join('');
  const chars = [...sets.map((s) => pick(s, rng)), ...Array.from({ length: o.length - sets.length }, () => pick(all, rng))];
  for (let i = chars.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [chars[i], chars[j]] = [chars[j]!, chars[i]!]; }
  return chars.join('');
}
/** Entropy in bits for a random password from this pool. */
export const passwordEntropy = (o: PasswordOptions) => o.length * Math.log2(o.sets.reduce((n, s) => n + alphabet(s, o.avoidAmbiguous).length, 0) || 1);
export function strengthLabel(bits: number): { label: string; level: 0 | 1 | 2 | 3 } {
  if (bits < 40) return { label: 'อ่อน', level: 0 };
  if (bits < 60) return { label: 'พอใช้', level: 1 };
  if (bits < 80) return { label: 'แข็งแรง', level: 2 };
  return { label: 'แข็งแรงมาก', level: 3 };
}

export interface TextStats { chars: number; charsNoSpace: number; words: number; lines: number; sentences: number; readingMinutes: number }
/** Word count uses Intl.Segmenter (handles Thai, which has no spaces); falls back to whitespace split. */
export function countText(text: string): TextStats {
  const graphemes = (s: string) => (typeof Intl.Segmenter === 'function' ? [...new Intl.Segmenter('th', { granularity: 'grapheme' }).segment(s)].length : [...s].length);
  let words: number;
  if (typeof Intl.Segmenter === 'function') words = [...new Intl.Segmenter('th', { granularity: 'word' }).segment(text)].filter((s) => s.isWordLike).length;
  else words = text.split(/\s+/).filter(Boolean).length;
  const trimmed = text.trim();
  return {
    chars: graphemes(text), charsNoSpace: graphemes(text.replace(/\s/g, '')), words,
    lines: trimmed ? text.replace(/\n+$/, '').split('\n').length : 0,
    sentences: trimmed ? (trimmed.match(/[^.!?。\n]+[.!?。]*/g) ?? []).filter((s) => s.trim()).length : 0,
    readingMinutes: words / 200,
  };
}

export const QR_MAX_BYTES = 1200;
export type QrLevel = 'L' | 'M' | 'Q' | 'H';
const utf8 = (s: string) => Array.from(new TextEncoder().encode(s));
/** QR module matrix (true = dark) for UTF-8 text; null if too long for the chosen level. */
export function qrMatrix(text: string, level: QrLevel = 'M'): boolean[][] | null {
  if (!text || utf8(text).length > QR_MAX_BYTES) return null;
  const prev = qrcode.stringToBytes;
  qrcode.stringToBytes = utf8;
  try {
    const q = qrcode(0, level);
    q.addData(text, 'Byte'); q.make();
    const n = q.getModuleCount();
    return Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => q.isDark(r, c)));
  } catch { return null; } finally { qrcode.stringToBytes = prev; }
}
/** SVG path ("M x y h1 v1 h-1 z" per dark module) with a 4-module quiet zone. */
export function qrSvgPath(m: readonly (readonly boolean[])[]): { size: number; d: string } {
  let d = '';
  m.forEach((row, y) => row.forEach((dark, x) => { if (dark) d += `M${x + 4} ${y + 4}h1v1h-1z`; }));
  return { size: m.length + 8, d };
}
