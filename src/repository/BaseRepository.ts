import type { Entry, EntryPatch, NewEntry } from '../domain/types.js';
import { DuplicateIdError, NotFoundError, ValidationError } from '../domain/errors.js';
import type { CategoryRegistry } from '../registry/CategoryRegistry.js';
import { isValidId } from '../registry/validation.js';
import type { EntryQuery, EntryRepository } from './EntryRepository.js';

/** Shared validation + CRUD semantics; subclasses only implement load/save. */
export abstract class BaseRepository implements EntryRepository {
  constructor(protected readonly registry: CategoryRegistry, private readonly now: () => Date = () => new Date()) {}

  protected abstract load(): Promise<Map<string, Entry>>;
  protected abstract save(entries: Map<string, Entry>): Promise<void>;
  private queue: Promise<unknown> = Promise.resolve();
  /** Serialise writes to avoid lost updates. */
  private exclusive<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.queue.then(fn, fn);
    this.queue = run.catch(() => undefined);
    return run;
  }

  private assertValid(e: Pick<Entry, 'categoryId' | 'status' | 'fields'>) {
    const issues = this.registry.validate(e.categoryId, e.fields);
    if (e.status !== 'draft' && e.status !== 'published') issues.push({ field: 'status', message: 'must be draft or published' });
    if (issues.length) throw new ValidationError(issues);
  }

  async list(q: EntryQuery = {}): Promise<Entry[]> {
    const all = [...(await this.load()).values()];
    return structuredClone(all.filter((e) => (!q.categoryId || e.categoryId === q.categoryId) && (!q.status || e.status === q.status)));
  }

  async get(id: string): Promise<Entry | null> {
    const e = (await this.load()).get(id);
    return e ? structuredClone(e) : null;
  }

  create(input: NewEntry): Promise<Entry> {
    return this.exclusive(async () => {
      if (!isValidId(input.id)) throw new ValidationError([{ field: 'id', message: 'must match /^[a-z0-9][a-z0-9_-]*$/' }]);
      const entry: Entry = { id: input.id, categoryId: input.categoryId, status: input.status ?? 'draft',
        fields: structuredClone(input.fields), createdAt: '', updatedAt: '' };
      this.assertValid(entry);
      const map = await this.load();
      if (map.has(entry.id)) throw new DuplicateIdError(entry.id);
      entry.createdAt = entry.updatedAt = this.now().toISOString();
      map.set(entry.id, entry);
      await this.save(map);
      return structuredClone(entry);
    });
  }

  update(id: string, patch: EntryPatch): Promise<Entry> {
    return this.exclusive(async () => {
      const map = await this.load();
      const cur = map.get(id);
      if (!cur) throw new NotFoundError(`entry "${id}"`);
      const next: Entry = { ...cur, status: patch.status ?? cur.status,
        fields: patch.fields ? structuredClone(patch.fields) : cur.fields, updatedAt: this.now().toISOString() };
      this.assertValid(next);
      map.set(id, next);
      await this.save(map);
      return structuredClone(next);
    });
  }

  delete(id: string): Promise<void> {
    return this.exclusive(async () => {
      const map = await this.load();
      if (!map.delete(id)) throw new NotFoundError(`entry "${id}"`);
      await this.save(map);
    });
  }
}
