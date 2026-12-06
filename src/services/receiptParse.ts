/** Turns OCR text of a receipt/slip into line items. Pure; tolerant of OCR noise. */
export interface ParsedItem { name: string; qty: number; price: number }

const SKIP = /(รวม|ยอด|total|sub ?total|vat|ภาษี|service|บริการ|ทอน|change|cash|เงินสด|รับเงิน|ส่วนลด|discount|ชำระ|paid|tax|ใบเสร็จ|receipt|โต๊ะ|table|วันที่|date|เวลา|time|tel|โทร|พนักงาน|cashier)/i;
const MONEY = /(\d{1,3}(?:,\d{3})*(?:[.,]\d{1,2})|\d+(?:[.,]\d{1,2})?)\s*[-฿]?$/;

const toNum = (s: string) => {
  let t = s.replace(/\s/g, '');
  if (/,\d{1,2}$/.test(t) && !t.includes('.')) t = t.replace(',', '.');
  return Number(t.replace(/,/g, ''));
};

export function parseReceipt(text: string): ParsedItem[] {
  const out: ParsedItem[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.normalize('NFC').replace(/\u0E4D\u0E32/g, '\u0E33').replace(/[|_~]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (!line || SKIP.test(line)) continue;
    const m = line.match(MONEY);
    if (!m) continue;
    const price = toNum(m[1]!);
    let rest = line.slice(0, m.index).replace(/[฿@:=.\-\s]+$/, '').trim();
    if (!(price > 0) || price > 1_000_000) continue;
    let qty = 1;
    const lead = rest.match(/^(\d{1,3})\s*(?:x|×|X|\*|ea)?\s+(.+)$/);          // "2 x ส้มตำ" / "2 ส้มตำ"
    const tail = rest.match(/^(.+?)\s+(?:x|×|X|\*)?\s*(\d{1,3})(?:\s*@\s*[\d.,]+)?$/); // "ส้มตำ 2" / "ส้มตำ x2 @45"
    if (lead && /\D/.test(lead[2]!)) { qty = Number(lead[1]); rest = lead[2]!; }
    else if (tail) { qty = Number(tail[2]); rest = tail[1]!; }
    const name = rest.replace(/^[\d.\-)\s]+(?=\D)/, '').trim();
    if (!name || !/[\p{L}]{2,}/u.test(name) || qty < 1) continue;
    out.push({ name: name.slice(0, 60), qty, price });
  }
  return out;
}
