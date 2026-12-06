import type { PersonShare } from '@core';

const FONT = '"Noto Sans Thai", "Sarabun", "Leelawadee UI", "Thonburi", system-ui, sans-serif';
const fmt = (n: number) => n.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Draws the bill summary (each person's total + items) into one PNG data URL. Nothing leaves the device. */
export function renderBillImage(people: PersonShare[], total: number, accent = '#2563eb'): string {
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

  ctx.fillStyle = '#f8fafc'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#0f172a'; ctx.font = font(800, 60); ctx.textBaseline = 'top';
  ctx.fillText('🧾 สรุปหารบิล', P, P);
  ctx.fillStyle = '#64748b'; ctx.font = font(400, 30);
  ctx.fillText(new Date().toLocaleDateString('th-TH', { dateStyle: 'long' }) + ` · ${people.length} คน`, P, P + 84);

  let y = P + 160;
  people.forEach((p, i) => {
    const h = cardH(i);
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.roundRect(P, y, W - P * 2, h, 28); ctx.fill();
    ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#0f172a'; ctx.font = font(700, 40); ctx.fillText(p.name, P + 32, y + 32);
    ctx.fillStyle = accent; ctx.font = font(800, 44);
    right(`${fmt(p.total)} บาท`, W - P - 32, y + 28);
    ctx.fillStyle = '#475569'; ctx.font = itemFont;
    lines[i]!.forEach((l, k) => ctx.fillText(l, P + 32, y + 98 + k * 44));
    y += h + 24;
  });
  ctx.fillStyle = accent; ctx.beginPath(); ctx.roundRect(P, y + 8, W - P * 2, 110, 28); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.font = font(700, 40); ctx.fillText('รวมทั้งบิล', P + 32, y + 40);
  ctx.font = font(800, 48); right(`${fmt(total)} บาท`, W - P - 32, y + 36);
  ctx.fillStyle = '#94a3b8'; ctx.font = font(400, 24); ctx.fillText('AumMondex · aum-mon-dex.vercel.app', P, H - P + 8);
  return c.toDataURL('image/png');
}
