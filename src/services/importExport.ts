import type { Entry, EntryStatus, FieldValue } from '../domain/types.js';
import { ValidationError, type ValidationIssue } from '../domain/errors.js';
import type { CategoryRegistry } from '../registry/CategoryRegistry.js';
import { isValidId } from '../registry/validation.js';
import type { EntryRepository } from '../repository/EntryRepository.js';

export const EXPORT_VERSION = 1;
export interface ExportFile { version: 1; exportedAt: string; entries: Entry[] }

export async function exportEntries(repo: EntryRepository, categoryId?: string, now = new Date()): Promise<ExportFile> {
  const entries = await repo.list(categoryId ? { categoryId } : {});
  return { version: EXPORT_VERSION, exportedAt: now.toISOString(), entries };
}

export type ImportMode = 'skip' | 'overwrite';
export type ImportAction = 'create' | 'update' | 'skip' | 'error';
export interface ImportItemResult { index: number; id: string; action: ImportAction; issues?: ValidationIssue[] }
export interface ImportReport {
  dryRun: boolean;
  counts: Record<ImportAction, number>;
  items: ImportItemResult[];
}

interface ImportItem { id: string; categoryId: string; status: EntryStatus; fields: Record<string, FieldValue> }

/** Parses unknown JSON (`{entries: [...]}` or an array) into candidate items with shape errors. */
function parseItems(input: unknown): { items: (ImportItem | null)[]; errors: Map<number, ValidationIssue[]>; rawIds: string[] } {
  const arr = Array.isArray(input) ? input : (input as { entries?: unknown })?.entries;
  if (!Array.isArray(arr)) throw new ValidationError([{ field: 'entries', message: 'ต้องเป็น array หรือ { entries: [...] }' }]);
  const errors = new Map<number, ValidationIssue[]>();
  const rawIds = arr.map((r) => (typeof (r as { id?: unknown })?.id === 'string' ? (r as { id: string }).id : ''));
  const items = arr.map((raw, i): ImportItem | null => {
    const r = raw as Partial<ImportItem>;
    const issues: ValidationIssue[] = [];
    if (typeof r !== 'object' || r === null) issues.push({ field: 'entry', message: 'must be an object' });
    else {
      if (!isValidId(r.id)) issues.push({ field: 'id', message: 'invalid id' });
      if (typeof r.categoryId !== 'string') issues.push({ field: 'categoryId', message: 'is required' });
      if (r.status !== undefined && r.status !== 'draft' && r.status !== 'published') issues.push({ field: 'status', message: 'must be draft or published' });
    }
    if (issues.length) { errors.set(i, issues); return null; }
    return { id: r.id!, categoryId: r.categoryId!, status: r.status ?? 'draft', fields: (r.fields ?? {}) as ImportItem['fields'] };
  });
  return { items, errors, rawIds };
}

/**
 * Validates then (unless dryRun) writes entries through the repository.
 * Same validation as manual edits (registry + repository). Reusable by future import jobs.
 */
export async function importEntries(
  registry: CategoryRegistry, repo: EntryRepository, input: unknown,
  opts: { mode: ImportMode; dryRun: boolean },
): Promise<ImportReport> {
  const { items, errors, rawIds } = parseItems(input);
  const existing = new Map((await repo.list()).map((e) => [e.id, e]));
  const seen = new Set<string>();
  const results: ImportItemResult[] = [];

  for (const [index, item] of items.entries()) {
    if (!item) { results.push({ index, id: rawIds[index]!, action: 'error', issues: errors.get(index) }); continue; }
    if (seen.has(item.id)) { results.push({ index, id: item.id, action: 'error', issues: [{ field: 'id', message: 'ซ้ำในไฟล์นำเข้า' }] }); continue; }
    seen.add(item.id);
    const issues = registry.validate(item.categoryId, item.fields);
    if (registry.has(item.categoryId) && registry.get(item.categoryId).kind === 'tool') issues.push({ field: 'categoryId', message: 'tool category has no entries' });
    const cur = existing.get(item.id);
    if (cur && cur.categoryId !== item.categoryId) issues.push({ field: 'categoryId', message: `id นี้อยู่ในหมวด "${cur.categoryId}" แล้ว` });
    if (issues.length) { results.push({ index, id: item.id, action: 'error', issues }); continue; }
    const action: ImportAction = !cur ? 'create' : opts.mode === 'overwrite' ? 'update' : 'skip';
    if (!opts.dryRun) {
      try {
        if (action === 'create') await repo.create(item);
        else if (action === 'update') await repo.update(item.id, { status: item.status, fields: item.fields });
      } catch (e) {
        results.push({ index, id: item.id, action: 'error', issues: e instanceof ValidationError ? e.issues : [{ field: 'entry', message: (e as Error).message }] });
        continue;
      }
    }
    results.push({ index, id: item.id, action });
  }
  const counts: ImportReport['counts'] = { create: 0, update: 0, skip: 0, error: 0 };
  for (const r of results) counts[r.action]++;
  return { dryRun: opts.dryRun, counts, items: results };
}
