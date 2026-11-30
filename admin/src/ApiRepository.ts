import {
  DuplicateIdError, NotFoundError, ValidationError,
  type Entry, type EntryPatch, type EntryQuery, type EntryRepository, type ExportFile, type ImportMode, type ImportReport, type NewEntry,
} from '@core';

/** What the admin UI needs: the shared repository contract + import/export. */
export interface AdminApi extends EntryRepository {
  exportAll(categoryId?: string): Promise<ExportFile>;
  import(data: unknown, mode: ImportMode, dryRun: boolean): Promise<ImportReport>;
}

const HEADERS = { 'content-type': 'application/json', 'x-aummondex-admin': '1' };

/** EntryRepository over the local admin API; maps HTTP errors back to the same domain errors. */
export class ApiRepository implements AdminApi {
  constructor(private readonly base = '/api') {}

  private async call<T>(method: string, path: string, body?: unknown): Promise<T> {
    const res = await fetch(`${this.base}${path}`, { method, headers: HEADERS, body: body === undefined ? undefined : JSON.stringify(body) });
    if (res.status === 204) return undefined as T;
    const data = await res.json().catch(() => ({}));
    if (res.ok) return data as T;
    if (res.status === 422) throw new ValidationError(data.issues ?? []);
    if (res.status === 409) throw new DuplicateIdError(String(data.message ?? '').replace(/^Duplicate id: /, ''));
    if (res.status === 404) throw new NotFoundError(data.message ?? path);
    throw new Error(data.error ?? `HTTP ${res.status}`);
  }

  list(q: EntryQuery = {}) {
    const p = new URLSearchParams(Object.entries(q).filter(([, v]) => v) as [string, string][]);
    return this.call<Entry[]>('GET', `/entries?${p}`);
  }
  async get(id: string) {
    try { return await this.call<Entry>('GET', `/entries/${encodeURIComponent(id)}`); }
    catch (e) { if (e instanceof NotFoundError) return null; throw e; }
  }
  create(input: NewEntry) { return this.call<Entry>('POST', '/entries', input); }
  update(id: string, patch: EntryPatch) { return this.call<Entry>('PUT', `/entries/${encodeURIComponent(id)}`, patch); }
  delete(id: string) { return this.call<void>('DELETE', `/entries/${encodeURIComponent(id)}`); }

  exportAll(categoryId?: string) { return this.call<ExportFile>('GET', `/export${categoryId ? `?categoryId=${encodeURIComponent(categoryId)}` : ''}`); }
  import(data: unknown, mode: ImportMode, dryRun: boolean) {
    return this.call<ImportReport>('POST', `/import?mode=${mode}&dryRun=${dryRun}`, data);
  }
}
