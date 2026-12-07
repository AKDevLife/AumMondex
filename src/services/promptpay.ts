/**
 * Thai QR (EMVCo merchant-presented) helpers: put a fixed amount into a static PromptPay payload so the
 * payer's bank app fills in the price. Pure string work — nothing is sent anywhere.
 */

/** CRC-16/CCITT-FALSE (poly 0x1021, init 0xFFFF) as 4 uppercase hex digits — the EMVCo tag 63 checksum. */
export function crc16(text: string): string {
  let crc = 0xffff;
  for (const b of new TextEncoder().encode(text)) {
    crc ^= b << 8;
    for (let i = 0; i < 8; i++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

type Tlv = { tag: string; value: string };
function parse(payload: string): Tlv[] {
  const out: Tlv[] = [];
  for (let i = 0; i < payload.length;) {
    const tag = payload.slice(i, i + 2), len = Number(payload.slice(i + 2, i + 4));
    if (!/^\d{2}$/.test(tag) || !Number.isInteger(len)) throw new Error('invalid Thai QR payload');
    out.push({ tag, value: payload.slice(i + 4, i + 4 + len) });
    i += 4 + len;
  }
  return out;
}
const enc = ({ tag, value }: Tlv) => `${tag}${String(value.length).padStart(2, '0')}${value}`;

/** True when the payload's tag 63 checksum is correct. */
export function validThaiQr(payload: string): boolean {
  return payload.length > 8 && payload.slice(-8, -4) === '6304' && crc16(payload.slice(0, -4)) === payload.slice(-4);
}

/** Same PromptPay target, made "dynamic" (tag 01 = 12) with tag 54 = amount (baht, 2 decimals); new checksum. */
export function promptPayWithAmount(payload: string, amount: number): string {
  if (!validThaiQr(payload)) throw new Error('invalid Thai QR payload');
  if (!(amount > 0) || amount > 9_999_999) throw new Error('invalid amount');
  const fields = parse(payload.slice(0, -8)).filter((f) => f.tag !== '54');
  const set = (tag: string, value: string) => { const f = fields.find((x) => x.tag === tag); if (f) f.value = value; else fields.push({ tag, value }); };
  set('01', '12');
  set('54', amount.toFixed(2));
  fields.sort((a, b) => a.tag.localeCompare(b.tag)); // EMVCo: tags in ascending order
  const body = fields.map(enc).join('') + '6304';
  return body + crc16(body);
}
