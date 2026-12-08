import type { CategoryDefinition } from '../domain/types.js';
import { CategoryRegistry } from '../registry/CategoryRegistry.js';
import { calculatorCategories } from './calculators.js';
import { food } from './food.js';
import { healthCategories } from './health.js';
import { ideaCategories } from './ideas.js';
import { randomCategories } from './randomNumber.js';
import { textCategories } from './text.js';
import { timeCategories } from './time.js';

/** Home quick links (popular tools), in display order. Ids only — no usage tracking. */
export const FEATURED = ['calc-basic', 'random-number', 'calc-percent', 'time-stopwatch', 'health-bmi', 'calc-split', 'text-qr', 'calc-days-between'] as const;
function withFeatured(c: CategoryDefinition): CategoryDefinition {
  const i = (FEATURED as readonly string[]).indexOf(c.id);
  return i < 0 ? c : { ...c, featured: i + 1 };
}
/** A section with at most this many items is dropped; its items move up one level (to its parent or the home page). */
export const MIN_SECTION_ITEMS = 6;

/** Flatten small sections, deepest first, keeping each moved item where its section used to be in the order. */
export function flattenSmallSections(all: readonly CategoryDefinition[], min = MIN_SECTION_ITEMS): CategoryDefinition[] {
  let list = [...all];
  const depth = (c: CategoryDefinition): number => (c.parent ? 1 + depth(list.find((x) => x.id === c.parent)!) : 0);
  const sections = list.filter((c) => c.kind === 'section').sort((a, b) => depth(b) - depth(a));
  for (const sec of sections) {
    const kids = list.filter((c) => c.parent === sec.id);
    if (kids.length >= min) continue;
    list = list.filter((c) => c !== sec).map((c) => {
      if (c.parent !== sec.id) return c;
      const { parent: _drop, ...rest } = c;
      return { ...rest, ...(sec.parent ? { parent: sec.parent } : {}), order: (sec.order ?? 0) + (c.order ?? 0) / 100 };
    });
  }
  return list;
}

/** App categories (sections before their children). Add a category here — no UI change needed. */
export const appCategories: readonly CategoryDefinition[] = flattenSmallSections([...ideaCategories, food, ...calculatorCategories, ...healthCategories, ...timeCategories, ...textCategories, ...randomCategories]).map(withFeatured);
export const createAppRegistry = () => new CategoryRegistry(appCategories);
