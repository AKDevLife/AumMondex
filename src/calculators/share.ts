import { isShown } from './modes.js';
import type { CalculatorSpec } from './types.js';

/**
 * Shareable results: a calculator's inputs live only in the link (`?<inputKey>=<value>`), never in storage.
 * Unknown keys, oversized values and select values that aren't options are ignored.
 */
export function valuesFromUrl(spec: CalculatorSpec, search: string): Record<string, string> {
  const q = new URLSearchParams(search), out: Record<string, string> = {};
  for (const i of spec.inputs) {
    const v = q.get(i.key);
    if (v === null || v.length > 2000) continue;
    if (i.type === 'select' && !(i.options ?? []).some((o) => o.value === v)) continue;
    out[i.key] = v;
  }
  return out;
}
export function shareUrl(spec: CalculatorSpec, values: Record<string, string>, base: string): string {
  const q = new URLSearchParams();
  for (const i of spec.inputs) { if (!isShown(i, values)) continue; const v = (values[i.key] ?? '').trim(); if (v) q.set(i.key, v); }
  const s = q.toString();
  return s ? `${base}?${s}` : base;
}
