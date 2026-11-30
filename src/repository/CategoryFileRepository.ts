import { join } from 'node:path';
import type { Entry, EntryPatch, NewEntry } from '../domain/types.js';
import { DuplicateIdError, NotFoundError, ValidationError } from '../domain/errors.js';
import type { CategoryRegistry } from '../registry/CategoryRegistry.js';
import type { EntryQuery, EntryRepository } from './EntryRepository.js';
import { LocalFileRepository } from './LocalFileRepository.js';

/**
 * Node-only. One JSON file per category: `<dir>/<categoryId>.json` (same format as LocalFileRepository).
 * Enforces id uniqueness across all categories. Tool categories have no data file.
 */
export class CategoryFileRepository implements EntryRepository {
  private readonly repos = new Map<string, LocalFileRepository>();
  private queue: Promise<unknown> = Promise.resolve();

  constructor(private readonly registry: CategoryRegistry, dir: string, now?: () => Date) {
    for (const c of registry.list()) {
      if (c.kind !== 'tool') this.repos.set(c.id, new LocalFileRepository(registry, join(dir, `${c.id}.json`), now));
    }
  }

  private exclusive<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.queue.then(fn, fn);
    this.queue = run.catch(() => undefined);
    return run;
  }
  private repoFor(categoryId: string): LocalFileRepository {
    const r = this.repos.get(categoryId);
    if (!r) throw new ValidationError([{ field: 'categoryId', message: `unknown or non-catalog category "${categoryId}"` }]);
    return r;
  }
  private async owner(id: string): Promise<LocalFileRepository | null> {
    for (const r of this.repos.values()) if (await r.get(id)) return r;
    return null;
  }

  async list(q: EntryQuery = {}): Promise<Entry[]> {
    const repos = q.categoryId ? (this.repos.has(q.categoryId) ? [this.repos.get(q.categoryId)!] : []) : [...this.repos.values()];
    return (await Promise.all(repos.map((r) => r.list(q)))).flat();
  }
  async get(id: string): Promise<Entry | null> {
    for (const r of this.repos.values()) { const e = await r.get(id); if (e) return e; }
    return null;
  }
  create(input: NewEntry): Promise<Entry> {
    return this.exclusive(async () => {
      const repo = this.repoFor(input.categoryId);
      if (await this.owner(input.id)) throw new DuplicateIdError(input.id);
      return repo.create(input);
    });
  }
  update(id: string, patch: EntryPatch): Promise<Entry> {
    return this.exclusive(async () => {
      const r = await this.owner(id);
      if (!r) throw new NotFoundError(`entry "${id}"`);
      return r.update(id, patch);
    });
  }
  delete(id: string): Promise<void> {
    return this.exclusive(async () => {
      const r = await this.owner(id);
      if (!r) throw new NotFoundError(`entry "${id}"`);
      return r.delete(id);
    });
  }
}
