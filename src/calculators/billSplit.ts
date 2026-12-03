/**
 * Itemized bill split: each item is shared by the people who had it; service charge is applied to the
 * food total and VAT to food + service (how Thai restaurant bills are usually computed).
 * Per-person totals are rounded to satang with the remainder spread so they add up to the bill exactly.
 */
export interface BillItem { name: string; price: number; sharedBy: readonly number[] }
export interface BillInput { people: readonly string[]; items: readonly BillItem[]; servicePct?: number; vatPct?: number }
export interface PersonShare { name: string; items: { name: string; amount: number }[]; food: number; service: number; vat: number; total: number }
export type BillResult =
  | { ok: true; people: PersonShare[]; food: number; service: number; vat: number; total: number }
  | { ok: false; error: string };

const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

/** Round each value to 2 dp so that they still sum to round(sum) (largest-remainder method). */
export function roundToTotal(values: readonly number[]): number[] {
  const cents = values.map((v) => v * 100), floors = cents.map(Math.floor);
  let left = Math.round(cents.reduce((a, b) => a + b, 0)) - floors.reduce((a, b) => a + b, 0);
  const order = cents.map((c, i) => [c - Math.floor(c), i] as const).sort((a, b) => b[0] - a[0]);
  for (const [, i] of order) { if (left <= 0) break; floors[i]! += 1; left--; }
  return floors.map((c) => c / 100);
}

export function splitItemized({ people, items, servicePct = 0, vatPct = 0 }: BillInput): BillResult {
  if (people.length < 1) return { ok: false, error: 'เพิ่มชื่อคนอย่างน้อย 1 คน' };
  if (!items.length) return { ok: false, error: 'เพิ่มรายการอย่างน้อย 1 รายการ' };
  if (!(servicePct >= 0 && servicePct <= 100) || !(vatPct >= 0 && vatPct <= 100)) return { ok: false, error: 'ค่าบริการ/VAT ต้องอยู่ระหว่าง 0–100%' };
  const share = people.map((name) => ({ name, items: [] as { name: string; amount: number }[], food: 0 }));
  for (const [k, it] of items.entries()) {
    const label = it.name.trim() || `รายการที่ ${k + 1}`;
    if (!Number.isFinite(it.price) || it.price < 0) return { ok: false, error: `${label}: ราคาไม่ถูกต้อง` };
    const who = [...new Set(it.sharedBy)].filter((i) => i >= 0 && i < people.length);
    if (!who.length) return { ok: false, error: `${label}: เลือกคนที่หารอย่างน้อย 1 คน` };
    for (const i of who) { share[i]!.food += it.price / who.length; share[i]!.items.push({ name: label, amount: it.price / who.length }); }
  }
  const sm = 1 + servicePct / 100, vm = 1 + vatPct / 100;
  const totals = roundToTotal(share.map((p) => p.food * sm * vm));
  const food = r2(share.reduce((a, p) => a + p.food, 0));
  const total = r2(totals.reduce((a, b) => a + b, 0));
  const service = r2(food * (sm - 1));
  return {
    ok: true, food, service, vat: r2(total - food - service), total,
    people: share.map((p, i) => ({
      name: p.name, items: p.items.map((x) => ({ name: x.name, amount: r2(x.amount) })),
      food: r2(p.food), service: r2(p.food * (sm - 1)), vat: r2(totals[i]! - p.food * sm), total: totals[i]!,
    })),
  };
}
