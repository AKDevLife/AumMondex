import type { Entry, EntryPatch, EntryStatus, NewEntry } from '../domain/types.js';

export interface EntryQuery { categoryId?: string; status?: EntryStatus }

/**
 * Storage abstraction. UI/business logic depend only on this interface,
 * so a database-backed implementation can replace the local one.
 */
export interface EntryRepository {
  list(query?: EntryQuery): Promise<Entry[]>;
  get(id: string): Promise<Entry | null>;
  create(input: NewEntry): Promise<Entry>;
  update(id: string, patch: EntryPatch): Promise<Entry>;
  delete(id: string): Promise<void>;
}
