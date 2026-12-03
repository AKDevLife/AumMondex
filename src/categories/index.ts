import type { CategoryDefinition } from '../domain/types.js';
import { CategoryRegistry } from '../registry/CategoryRegistry.js';
import { calculatorCategories } from './calculators.js';
import { food } from './food.js';
import { healthCategories } from './health.js';
import { ideaCategories } from './ideas.js';
import { randomNumber } from './randomNumber.js';
import { timeCategories } from './time.js';

/** App categories (sections before their children). Add a category here — no UI change needed. */
export const appCategories: readonly CategoryDefinition[] = [...ideaCategories, food, ...calculatorCategories, ...healthCategories, ...timeCategories, randomNumber];
export const createAppRegistry = () => new CategoryRegistry(appCategories);
