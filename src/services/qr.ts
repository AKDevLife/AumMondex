import qrcode from 'qrcode-generator';

/** QR encoding. Kept out of the core barrel so the encoder is only downloaded with the QR tool. */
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
