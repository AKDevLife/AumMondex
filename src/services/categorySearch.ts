import type { CategoryDefinition } from '../domain/types.js';

const norm = (s: string) => s.normalize('NFC').toLocaleLowerCase().replace(/\s+/g, '');

/**
 * Partial, case/space-insensitive match over a category's label, id and description.
 * Empty query returns all categories (registry order).
 */
export function searchCategories(categories: readonly CategoryDefinition[], query: string): CategoryDefinition[] {
  const q = norm(query);
  if (!q) return [...categories];
  // `categories` may include sections and their children; callers decide which levels to search.
  return categories.filter((c) => [c.label, c.id, c.description ?? ''].some((t) => norm(t).includes(q)));
}
