import type { SupabaseClient } from '@supabase/supabase-js';
import type { Entry, EntryPatch, EntryStatus, FieldValue, NewEntry } from '../domain/types.js';
import { DuplicateIdError, NotFoundError, PermissionError, ValidationError, type ValidationIssue } from '../domain/errors.js';
import type { EntryQuery, EntryRepository } from './EntryRepository.js';

interface Row {
  id: string; category_id: string; status: EntryStatus; fields: Record<string, FieldValue>;
  created_at: string; updated_at: string;
}
interface PgError { code?: string; message: string; details?: string | null }

const COLUMNS = 'id, category_id, status, fields, created_at, updated_at';
const toEntry = (r: Row): Entry => ({ id: r.id, categoryId: r.category_id, status: r.status, fields: r.fields, createdAt: r.created_at, updatedAt: r.updated_at });

/** Maps Postgres/PostgREST errors (RLS, constraints, validation trigger) to domain errors. */
export function mapSupabaseError(e: PgError, id?: string): Error {
  switch (e.code) {
    case '23505': return new DuplicateIdError(id ?? '');
    case '42501': return new PermissionError(e.message);
    case '23503': return new ValidationError([{ field: 'categoryId', message: 'unknown category' }]);
    case '23514': {
      if (e.message === 'validation' && e.details) {
        try { return new ValidationError(JSON.parse(e.details) as ValidationIssue[]); } catch { /* fall through */ }
      }
      if (e.message.includes('entries_id_check')) return new ValidationError([{ field: 'id', message: 'invalid id' }]);
      if (e.message.includes('entries_status_check')) return new ValidationError([{ field: 'status', message: 'must be draft or published' }]);
      return new ValidationError([{ field: 'entry', message: e.message }]);
    }
    default: return new Error(e.message);
  }
}

/**
 * EntryRepository backed by Supabase (Postgres). Authorization (RLS), validation and audit
 * all happen in the database; this class only translates calls and errors.
 */
export class SupabaseRepository implements EntryRepository {
  /** Any client with `.from()` — the full SupabaseClient (admin) or a bare PostgrestClient (public, read-only). */
  constructor(private readonly db: Pick<SupabaseClient, 'from'>) {}

  async list(q: EntryQuery = {}): Promise<Entry[]> {
    let query = this.db.from('entries').select(COLUMNS).order('id');
    if (q.categoryId) query = query.eq('category_id', q.categoryId);
    if (q.status) query = query.eq('status', q.status);
    const { data, error } = await query;
    if (error) throw mapSupabaseError(error);
    return (data as Row[]).map(toEntry);
  }

  async get(id: string): Promise<Entry | null> {
    const { data, error } = await this.db.from('entries').select(COLUMNS).eq('id', id).maybeSingle();
    if (error) throw mapSupabaseError(error, id);
    return data ? toEntry(data as Row) : null;
  }

  async create(input: NewEntry): Promise<Entry> {
    const row = { id: input.id, category_id: input.categoryId, status: input.status ?? 'draft', fields: input.fields };
    const { data, error } = await this.db.from('entries').insert(row).select(COLUMNS).single();
    if (error) throw mapSupabaseError(error, input.id);
    return toEntry(data as Row);
  }

  /** 0 affected rows means "not visible/allowed" (RLS) or "missing" — disambiguate for the caller. */
  private async missingOrDenied(id: string): Promise<Error> {
    return (await this.get(id)) ? new PermissionError(`no permission to modify "${id}"`) : new NotFoundError(`entry "${id}"`);
  }

  async update(id: string, patch: EntryPatch): Promise<Entry> {
    const changes: Partial<Row> = {};
    if (patch.status !== undefined) changes.status = patch.status;
    if (patch.fields !== undefined) changes.fields = patch.fields;
    const { data, error } = await this.db.from('entries').update(changes).eq('id', id).select(COLUMNS);
    if (error) throw mapSupabaseError(error, id);
    if (!data?.length) throw await this.missingOrDenied(id);
    return toEntry(data[0] as Row);
  }

  async delete(id: string): Promise<void> {
    const { data, error } = await this.db.from('entries').delete().eq('id', id).select('id');
    if (error) throw mapSupabaseError(error, id);
    if (!data?.length) throw await this.missingOrDenied(id);
  }
}
