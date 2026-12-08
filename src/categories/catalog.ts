import { CategoryRegistry } from '../registry/CategoryRegistry.js';
import { food } from './food.js';
import { fitnessActivities } from './fitness.js';
import { ideaCategories } from './ideas.js';

/**
 * Data-backed (catalog) categories and the sections they live in — without tool/calculator code.
 * For the Admin bundle; must stay a subset of `appCategories` (tested).
 */
export const catalogCategories = [...ideaCategories, food, fitnessActivities];
export const createCatalogRegistry = () => new CategoryRegistry(catalogCategories);
