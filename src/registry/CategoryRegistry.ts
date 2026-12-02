import type { CategoryDefinition, FieldDefinition, FilterDefinition } from '../domain/types.js';
import { RegistryError } from '../domain/errors.js';
import { validateCategoryDefinition, validateFields } from './validation.js';

/** Single source of truth for category schemas, filters, display and validation. */
export class CategoryRegistry {
  private readonly categories = new Map<string, CategoryDefinition>();

  constructor(defs: readonly CategoryDefinition[] = []) { defs.forEach((d) => this.register(d)); }

  register(def: CategoryDefinition): this {
    if (this.categories.has(def.id)) throw new RegistryError(`Category "${def.id}" already registered`);
    const errs = validateCategoryDefinition(def);
    if (def.parent !== undefined) {
      const p = this.categories.get(def.parent);
      if (!p) errs.push(`parent "${def.parent}" must be registered before its children`);
      else if (p.kind !== 'section') errs.push(`parent "${def.parent}" is not a section`);
    }
    if (errs.length) throw new RegistryError(`Invalid category "${def.id}": ${errs.join('; ')}`);
    this.categories.set(def.id, Object.freeze(structuredClone(def)));
    return this;
  }

  has(id: string): boolean { return this.categories.has(id); }
  get(id: string): CategoryDefinition {
    const c = this.categories.get(id);
    if (!c) throw new RegistryError(`Unknown category "${id}"`);
    return c;
  }
  /** Categories sorted by `order`, then registration order. */
  list(): CategoryDefinition[] {
    return [...this.categories.values()].map((c, i) => ({ c, i }))
      .sort((a, b) => (a.c.order ?? Infinity) - (b.c.order ?? Infinity) || a.i - b.i).map((x) => x.c);
  }
  /** Top-level categories (no parent), ordered. */
  roots(): CategoryDefinition[] { return this.list().filter((c) => !c.parent); }
  /** Direct children of a section, ordered. */
  children(id: string): CategoryDefinition[] { return this.list().filter((c) => c.parent === id); }
  fields(id: string): readonly FieldDefinition[] { return this.get(id).fields; }
  filters(id: string): readonly FilterDefinition[] { return this.get(id).filters; }
  validate(categoryId: string, fields: unknown) {
    if (!this.has(categoryId)) return [{ field: 'categoryId', message: `unknown category "${categoryId}"` }];
    return validateFields(this.get(categoryId), fields);
  }
}
