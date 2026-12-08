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
export const FEATURED = ['random-number', 'calc-percent', 'health-bmi', 'calc-split', 'text-qr', 'calc-days-between'] as const;
function withFeatured(c: CategoryDefinition): CategoryDefinition {
  const i = (FEATURED as readonly string[]).indexOf(c.id);
  return i < 0 ? c : { ...c, featured: i + 1 };
}
/** A section with at most this many items is dropped; its items move up one level (to its parent or the home page). */
export const MIN_SECTION_ITEMS = 6;
/** Sections kept whatever their size (asked for explicitly). */
export const KEEP_SECTIONS: ReadonlySet<string> = new Set(['random']);

/** Flatten small sections, deepest first, keeping each moved item where its section used to be in the order. */
export function flattenSmallSections(all: readonly CategoryDefinition[], min = MIN_SECTION_ITEMS): CategoryDefinition[] {
  let list = [...all];
  const depth = (c: CategoryDefinition): number => (c.parent ? 1 + depth(list.find((x) => x.id === c.parent)!) : 0);
  const sections = list.filter((c) => c.kind === 'section').sort((a, b) => depth(b) - depth(a));
  for (const sec of sections) {
    const kids = list.filter((c) => c.parent === sec.id);
    if (kids.length >= min || KEEP_SECTIONS.has(sec.id)) continue;
    list = list.filter((c) => c !== sec).map((c) => {
      if (c.parent !== sec.id) return c;
      const { parent: _drop, ...rest } = c;
      return { ...rest, ...(sec.parent ? { parent: sec.parent } : {}), order: (sec.order ?? 0) + (c.order ?? 0) / 100 };
    });
  }
  return list;
}

/**
 * Display order at every level: sections first (most items inside first), then single menus A→Z (Thai collation).
 * Rewrites `order`, so the order fields in the definitions only matter as a tiebreak.
 */
export function sortMenus(all: readonly CategoryDefinition[]): CategoryDefinition[] {
  const size = (id: string): number => all.filter((c) => c.parent === id).reduce((n, c) => n + (c.kind === 'section' ? size(c.id) : 1), 0);
  const th = new Intl.Collator('th');
  const rank = new Map<string, number>();
  for (const parent of new Set(all.map((c) => c.parent))) {
    all.filter((c) => c.parent === parent)
      .sort((a, b) => {
        const sa = a.kind === 'section', sb = b.kind === 'section';
        if (sa !== sb) return sa ? -1 : 1;
        if (sa) return size(b.id) - size(a.id) || (a.order ?? 0) - (b.order ?? 0);
        return th.compare(a.label, b.label);
      })
      .forEach((c, i) => rank.set(c.id, i + 1));
  }
  return all.map((c) => ({ ...c, order: rank.get(c.id)! }));
}

/** App categories (sections before their children). Add a category here — no UI change needed. */
export const appCategories: readonly CategoryDefinition[] = sortMenus(flattenSmallSections([...ideaCategories, food, ...calculatorCategories, ...healthCategories, ...timeCategories, ...textCategories, ...randomCategories])).map(withFeatured);
export const createAppRegistry = () => new CategoryRegistry(appCategories);
