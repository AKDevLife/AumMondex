import type { CategoryDefinition, Entry, FieldValue } from '../domain/types.js';

/** Filter state keyed by FilterDefinition.id; shape depends on filter kind. */
export type FilterValue =
  | { kind: 'search'; query: string }
  | { kind: 'select'; value: string }
  | { kind: 'multiselect'; values: string[]; mode?: 'any' | 'all' }
  | { kind: 'range'; min?: number | string; max?: number | string }
  | { kind: 'boolean'; value: boolean };
export type FilterState = Record<string, FilterValue>;

const norm = (s: string) => s.normalize('NFC').toLocaleLowerCase();
const asList = (v: FieldValue | undefined): string[] => (v == null ? [] : Array.isArray(v) ? v : [String(v)]);

function matches(entry: Entry, fields: readonly string[], f: FilterValue): boolean {
  const vals = fields.map((k) => entry.fields[k]);
  switch (f.kind) {
    case 'search': { const q = norm(f.query.trim()); return !q || vals.some((v) => asList(v).some((s) => norm(s).includes(q))); }
    case 'select': return vals.some((v) => asList(v).includes(f.value));
    case 'multiselect': {
      if (!f.values.length) return true;
      const have = new Set(vals.flatMap(asList));
      return f.mode === 'all' ? f.values.every((x) => have.has(x)) : f.values.some((x) => have.has(x));
    }
    case 'range': return vals.some((v) => {
      if (v == null || typeof v === 'boolean' || Array.isArray(v)) return false;
      return (f.min === undefined || v >= f.min) && (f.max === undefined || v <= f.max);
    });
    case 'boolean': return vals.some((v) => v === f.value);
  }
}

/** Applies registry-defined filters. Unknown filter ids or kind mismatches throw. */
export function applyFilters(cat: CategoryDefinition, entries: readonly Entry[], state: FilterState): Entry[] {
  const defs = Object.entries(state).map(([id, val]) => {
    const def = cat.filters.find((d) => d.id === id);
    if (!def) throw new Error(`Unknown filter "${id}" for category "${cat.id}"`);
    if (def.kind !== val.kind) throw new Error(`Filter "${id}" expects kind ${def.kind}, got ${val.kind}`);
    return { def, val };
  });
  return entries.filter((e) => e.categoryId === cat.id && defs.every(({ def, val }) => matches(e, def.fields, val)));
}

/** Distinct option values for select/multiselect filters (from schema options or data). */
export function filterOptions(cat: CategoryDefinition, filterId: string, entries: readonly Entry[]): string[] {
  const def = cat.filters.find((d) => d.id === filterId);
  if (!def) throw new Error(`Unknown filter "${filterId}"`);
  const fromSchema = def.fields.flatMap((k) => cat.fields.find((f) => f.key === k)?.options ?? []);
  if (fromSchema.length) return [...new Set(fromSchema)];
  return [...new Set(entries.flatMap((e) => def.fields.flatMap((k) => asList(e.fields[k]))))].sort();
}

export function sortEntries(entries: readonly Entry[], field: string, direction: 'asc' | 'desc' = 'asc'): Entry[] {
  const dir = direction === 'asc' ? 1 : -1;
  return [...entries].sort((a, b) => {
    const x = a.fields[field], y = b.fields[field];
    if (x == null) return y == null ? 0 : 1; // nulls last
    if (y == null) return -1;
    if (typeof x === 'number' && typeof y === 'number') return (x - y) * dir;
    return String(x).localeCompare(String(y)) * dir;
  });
}

/** Min/max of numeric values for a range filter, from data (for UI hints). */
export function filterRangeBounds(cat: CategoryDefinition, filterId: string, entries: readonly Entry[]): { min: number; max: number } | null {
  const def = cat.filters.find((d) => d.id === filterId);
  if (!def || def.kind !== 'range') throw new Error(`"${filterId}" is not a range filter`);
  const nums = entries.flatMap((e) => def.fields.map((k) => e.fields[k])).filter((v): v is number => typeof v === 'number');
  return nums.length ? { min: Math.min(...nums), max: Math.max(...nums) } : null;
}
