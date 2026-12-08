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
export const FEATURED = ['calc-basic', 'random-number', 'calc-percent', 'time-stopwatch', 'health-bmi', 'calc-change', 'text-qr', 'calc-days-between'] as const;
function withFeatured(c: CategoryDefinition): CategoryDefinition {
  const i = (FEATURED as readonly string[]).indexOf(c.id);
  return i < 0 ? c : { ...c, featured: i + 1 };
}
/** App categories (sections before their children). Add a category here — no UI change needed. */
export const appCategories: readonly CategoryDefinition[] = [...ideaCategories, food, ...calculatorCategories, ...healthCategories, ...timeCategories, ...textCategories, ...randomCategories].map(withFeatured);
export const createAppRegistry = () => new CategoryRegistry(appCategories);
