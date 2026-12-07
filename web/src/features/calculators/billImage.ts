import { FREE_PACK, type BillTemplate, type PersonShare } from '@core';

const FONT = '"Noto Sans Thai", "Sarabun", "Leelawadee UI", "Thonburi", system-ui, sans-serif';
const fmt = (n: number) => n.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export interface BillImageOptions {
  /** Colors (VIP templates); the free template follows the site's color theme via `accent`. */
  template?: BillTemplate;
  /** Trip / shop name shown as the title (VIP). */
  title?: string;
  /** "AumMondex · …" footer; VIP may turn it off. */
  watermark?: boolean;
}
const lum = (hex: string) => {
  const m = /^#([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return 0;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(m[1]!.slice(i, i + 2), 16) / 255);
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};

/** Draws the bill summary (each person's total + items) into one PNG data URL. Nothing leaves the device. */
export function renderBillImage(people: PersonShare[], total: number, accent = '#2563eb', opts: BillImageOptions = {}): string {
  const t = opts.template ?? FREE_PACK.bills[0]!;
  const A = t.id === 'default' ? accent : t.accent;
  const onA = lum(A) > 0.6 ? '#0f172a' : '#ffffff';
  const watermark = opts.watermark ?? true;
  const title = opts.title?.trim().slice(0, 40);
  const W = 1080, P = 64, scale = 1;
  const c = document.createElement('canvas');
  const ctx = c.getContext('2d')!;
  const font = (w: number, px: number) => `${w} ${px}px ${FONT}`;
  // Right-align by measuring (iOS Safari mis-places textAlign = 'right' text).
  const right = (text: string, x: number, y: number) => ctx.fillText(text, x - ctx.measureText(text).width, y);
  const wrap = (text: string, max: number, f: string) => {
    ctx.font = f;
    const out: string[] = []; let line = '';
    for (const part of text.split(' · ')) {
      const next = line ? `${line} · ${part}` : part;
      if (ctx.measureText(next).width > max && line) { out.push(line); line = part; } else line = next;
    }
    if (line) out.push(line);
    return out;
  };
  // Layout pass
  const itemFont = font(400, 30), lines = people.map((p) => wrap(p.items.map((x) => `${x.name} ${fmt(x.amount)}`).join(' · '), W - P * 2 - 64, itemFont));
  const cardH = (i: number) => 120 + lines[i]!.length * 44;
  const H = P + 110 + 50 + people.reduce((a, _, i) => a + cardH(i) + 24, 0) + 140 + P;
  c.width = W * scale; c.height = H * scale; ctx.scale(scale, scale);

  ctx.fillStyle = t.bg; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = t.text; ctx.font = font(800, 60); ctx.textBaseline = 'top';
  ctx.fillText(title ? `🧾 ${title}` : '🧾 สรุปหารบิล', P, P);
  ctx.fillStyle = t.muted; ctx.font = font(400, 30);
  ctx.fillText((title ? 'สรุปหารบิล · ' : '') + new Date().toLocaleDateString('th-TH', { dateStyle: 'long' }) + ` · ${people.length} คน`, P, P + 84);

  let y = P + 160;
  people.forEach((p, i) => {
    const h = cardH(i);
    ctx.fillStyle = t.card; ctx.beginPath(); ctx.roundRect(P, y, W - P * 2, h, 28); ctx.fill();
    ctx.strokeStyle = t.id === 'default' ? '#e2e8f0' : `${t.muted}55`; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = t.text; ctx.font = font(700, 40); ctx.fillText(p.name, P + 32, y + 32);
    ctx.fillStyle = A; ctx.font = font(800, 44);
    right(`${fmt(p.total)} บาท`, W - P - 32, y + 28);
    ctx.fillStyle = t.muted; ctx.font = itemFont;
    lines[i]!.forEach((l, k) => ctx.fillText(l, P + 32, y + 98 + k * 44));
    y += h + 24;
  });
  ctx.fillStyle = A; ctx.beginPath(); ctx.roundRect(P, y + 8, W - P * 2, 110, 28); ctx.fill();
  ctx.fillStyle = onA; ctx.font = font(700, 40); ctx.fillText('รวมทั้งบิล', P + 32, y + 40);
  ctx.font = font(800, 48); right(`${fmt(total)} บาท`, W - P - 32, y + 36);
  if (watermark) { ctx.fillStyle = t.muted; ctx.font = font(400, 24); ctx.fillText('AumMondex · aummondex.pages.dev', P, H - P + 8); }
  return c.toDataURL('image/png');
}
