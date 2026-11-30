import type { Entry } from '../domain/types.js';
import { DuplicateIdError, ValidationError } from '../domain/errors.js';
import type { CategoryRegistry } from '../registry/CategoryRegistry.js';
import { isValidId } from '../registry/validation.js';
import { BaseRepository } from './BaseRepository.js';

export class ReadOnlyRepositoryError extends Error {
  constructor() { super('Repository is read-only'); this.name = 'ReadOnlyRepositoryError'; }
}

/**
 * Read-only, browser-safe repository seeded from bundled data (e.g. JSON).
 * Every entry is validated against the registry at construction.
 */
export class StaticRepository extends BaseRepository {
  private readonly data: Map<string, Entry>;

  constructor(registry: CategoryRegistry, entries: readonly Entry[]) {
    super(registry);
    this.data = new Map();
    for (const e of entries) {
      if (!isValidId(e.id)) throw new ValidationError([{ field: 'id', message: `invalid id "${e.id}"` }]);
      if (this.data.has(e.id)) throw new DuplicateIdError(e.id);
      const issues = registry.validate(e.categoryId, e.fields);
      if (issues.length) throw new ValidationError(issues.map((i) => ({ ...i, field: `${e.id}.${i.field}` })));
      this.data.set(e.id, structuredClone(e));
    }
  }
  protected async load() { return new Map(this.data); }
  protected async save(): Promise<void> { throw new ReadOnlyRepositoryError(); }
}
