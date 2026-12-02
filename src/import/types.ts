import type { NewEntry } from '../domain/types.js';

export type FetchFn = (url: string, init?: { headers?: Record<string, string> }) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;

/**
 * An external data source for one category. `fetchEntries` returns candidate entries (any status is
 * ignored: imports are ALWAYS drafts). IDs must be deterministic so re-runs never duplicate.
 */
export interface ImportSource {
  id: string;
  label: string;
  categoryId: string;
  /** License of the source data — only sources that permit reuse are allowed. */
  license: string;
  fetchEntries(fetchFn: FetchFn): Promise<NewEntry[]>;
}
