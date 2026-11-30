import type { FieldDefinition, FieldValue } from '@core';

export type Formatted = { kind: 'text'; text: string } | { kind: 'tags'; items: string[] };

const optLabel = (def: FieldDefinition, v: string) => def.optionLabels?.[v] ?? v;

/** True when a field has nothing to show (cards/details hide such fields). */
export const isEmptyValue = (v: FieldValue | undefined) =>
  v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0);

/** Generic, schema-driven formatter: no per-category logic. */
export function formatValue(def: FieldDefinition, v: FieldValue | undefined): Formatted | null {
  if (isEmptyValue(v)) return null;
  if (Array.isArray(v)) return { kind: 'tags', items: v.map((x) => optLabel(def, x)) };
  switch (def.type) {
    case 'boolean': return { kind: 'text', text: v ? 'ใช่' : 'ไม่ใช่' };
    case 'number': {
      const n = typeof v === 'number' && def.numberFormat !== 'plain' ? v.toLocaleString('th-TH') : String(v);
      return { kind: 'text', text: def.unit ? `${n} ${def.unit}` : n };
    }
    case 'enum': return { kind: 'text', text: optLabel(def, String(v)) };
    case 'date': return { kind: 'text', text: new Date(String(v)).toLocaleDateString('th-TH', { dateStyle: 'medium' }) };
    default: return { kind: 'text', text: String(v) };
  }
}

export const formatPlain = (def: FieldDefinition, v: FieldValue | undefined): string => {
  const f = formatValue(def, v);
  return !f ? '-' : f.kind === 'text' ? f.text : f.items.join(', ');
};
