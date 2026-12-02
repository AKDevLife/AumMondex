import type { CategoryDefinition, FieldDefinition, FieldValue } from '../domain/types.js';
import type { ValidationIssue } from '../domain/errors.js';

const ID_RE = /^[a-z0-9][a-z0-9_-]{0,127}$/;
export const isValidId = (id: unknown): id is string => typeof id === 'string' && ID_RE.test(id);

function checkField(def: FieldDefinition, v: FieldValue | undefined): string | null {
  if (v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0)) {
    return def.required ? 'is required' : null;
  }
  switch (def.type) {
    case 'string': case 'text': case 'url': case 'date': {
      if (typeof v !== 'string') return 'must be a string';
      if (def.min !== undefined && v.length < def.min) return `must be at least ${def.min} chars`;
      if (def.max !== undefined && v.length > def.max) return `must be at most ${def.max} chars`;
      if (def.pattern && !new RegExp(def.pattern).test(v)) return 'has invalid format';
      if (def.type === 'url') { try { const u = new URL(v); if (!/^https?:$/.test(u.protocol)) return 'must be http(s) URL'; } catch { return 'must be a valid URL'; } }
      if (def.type === 'date' && (!/^\d{4}-\d{2}-\d{2}/.test(v) || Number.isNaN(Date.parse(v)))) return 'must be an ISO date';
      return null;
    }
    case 'number':
      if (typeof v !== 'number' || !Number.isFinite(v)) return 'must be a number';
      if (def.min !== undefined && v < def.min) return `must be >= ${def.min}`;
      if (def.max !== undefined && v > def.max) return `must be <= ${def.max}`;
      return null;
    case 'boolean':
      return typeof v === 'boolean' ? null : 'must be a boolean';
    case 'enum':
      if (typeof v !== 'string') return 'must be a string';
      return def.options?.includes(v) ? null : `must be one of: ${def.options?.join(', ')}`;
    case 'tags':
      if (!Array.isArray(v) || v.some((t) => typeof t !== 'string')) return 'must be a string array';
      if (def.options) { const bad = v.filter((t) => !def.options!.includes(t)); if (bad.length) return `invalid tags: ${bad.join(', ')}`; }
      if (new Set(v).size !== v.length) return 'contains duplicate tags';
      return null;
  }
}

/** Validates entry fields against a category schema. Unknown fields are rejected. */
export function validateFields(cat: CategoryDefinition, fields: unknown): ValidationIssue[] {
  if (typeof fields !== 'object' || fields === null || Array.isArray(fields)) return [{ field: 'fields', message: 'must be an object' }];
  const rec = fields as Record<string, FieldValue>;
  const issues: ValidationIssue[] = [];
  const known = new Set(cat.fields.map((f) => f.key));
  for (const k of Object.keys(rec)) if (!known.has(k)) issues.push({ field: k, message: 'is not defined in category schema' });
  for (const def of cat.fields) {
    const msg = checkField(def, rec[def.key]);
    if (msg) issues.push({ field: def.key, message: msg });
  }
  return issues;
}

/** Validates a category definition itself for internal consistency. */
export function validateCategoryDefinition(cat: CategoryDefinition): string[] {
  const errs: string[] = [];
  if (!isValidId(cat.id)) errs.push(`invalid category id "${cat.id}"`);
  if (cat.kind === 'section') {
    if (cat.toolId) errs.push('section must not have toolId');
    if (cat.fields.length || cat.filters.length) errs.push('section must not define fields or filters');
    return errs;
  }
  if (cat.kind === 'tool') {
    if (!cat.toolId) errs.push('tool category needs toolId');
    if (cat.fields.length || cat.filters.length) errs.push('tool category must not define fields or filters');
    return errs;
  }
  const keys = new Set<string>();
  for (const f of cat.fields) {
    if (keys.has(f.key)) errs.push(`duplicate field "${f.key}"`);
    keys.add(f.key);
    if ((f.type === 'enum') && !f.options?.length) errs.push(`enum field "${f.key}" needs options`);
  }
  const fieldOf = (k: string) => cat.fields.find((f) => f.key === k);
  const ids = new Set<string>();
  for (const flt of cat.filters) {
    if (ids.has(flt.id)) errs.push(`duplicate filter "${flt.id}"`);
    ids.add(flt.id);
    if (!flt.fields.length) errs.push(`filter "${flt.id}" has no fields`);
    for (const k of flt.fields) {
      const f = fieldOf(k);
      if (!f) { errs.push(`filter "${flt.id}" references unknown field "${k}"`); continue; }
      const ok: Record<string, string[]> = {
        search: ['string', 'text', 'url', 'enum', 'tags'], select: ['enum', 'string'], multiselect: ['enum', 'tags'],
        range: ['number', 'date'], boolean: ['boolean'],
      };
      if (!ok[flt.kind]!.includes(f.type)) errs.push(`filter "${flt.id}" (${flt.kind}) incompatible with field "${k}" (${f.type})`);
    }
  }
  const d = cat.display;
  for (const k of [d.titleField, d.subtitleField, d.imageField, d.defaultSort?.field, ...d.cardFields, ...d.detailFields, ...d.compareFields]) {
    if (k !== undefined && !keys.has(k)) errs.push(`display references unknown field "${k}"`);
  }
  if (!fieldOf(d.titleField)?.required) errs.push(`titleField "${d.titleField}" must be required`);
  return errs;
}
