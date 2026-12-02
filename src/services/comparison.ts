import type { CategoryDefinition, Entry, FieldValue } from '../domain/types.js';

export interface ComparisonRow {
  key: string;
  label: string;
  values: FieldValue[];
  allEqual: boolean;
  /** Indexes holding the max value, for numeric fields only. */
  highest: number[];
  lowest: number[];
  /** Indexes of the winning value(s) per the field's `compareBetter`; empty if undefined or all equal. */
  winners: number[];
  winnerLabel?: string;
}
export interface Comparison { entryIds: string[]; rows: ComparisonRow[] }

/** Builds a side-by-side comparison using the category's compareFields. */
export function compareEntries(cat: CategoryDefinition, entries: readonly Entry[]): Comparison {
  if (entries.length < 2) throw new Error('Comparison needs at least 2 entries');
  if (entries.some((e) => e.categoryId !== cat.id)) throw new Error('All entries must belong to the same category');
  const rows = cat.display.compareFields.map((key): ComparisonRow => {
    const def = cat.fields.find((f) => f.key === key)!;
    const values = entries.map((e) => e.fields[key] ?? null);
    const ser = values.map((v) => JSON.stringify(v));
    const row: ComparisonRow = { key, label: def.label, values, allEqual: ser.every((s) => s === ser[0]), highest: [], lowest: [], winners: [] };
    if (def.type === 'number') {
      const nums = values.filter((v): v is number => typeof v === 'number');
      if (nums.length) {
        const hi = Math.max(...nums), lo = Math.min(...nums);
        values.forEach((v, i) => { if (v === hi) row.highest.push(i); if (v === lo) row.lowest.push(i); });
      }
    }
    if (def.compareBetter && !row.allEqual) {
      row.winners = def.compareBetter.better === 'lower' ? row.lowest : row.highest;
      row.winnerLabel = def.compareBetter.label;
    }
    return row;
  });
  return { entryIds: entries.map((e) => e.id), rows };
}
