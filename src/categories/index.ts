import type { CategoryDefinition } from '../domain/types.js';
import { CategoryRegistry } from '../registry/CategoryRegistry.js';
import { badminton } from './badminton.js';
import { food } from './food.js';
import { movie } from './movie.js';
import { randomNumber } from './randomNumber.js';

/** App categories. Add a new category here (definition + data file) — no UI change needed. */
export const appCategories: readonly CategoryDefinition[] = [badminton, food, movie, randomNumber];
export const createAppRegistry = () => new CategoryRegistry(appCategories);
