import { fitnessTools, healthCalculators } from '../calculators/index.js';
import type { CategoryDefinition } from '../domain/types.js';
import { fitnessActivities, fitnessMoves, healthSection } from './fitness.js';
import { section, tool } from './helpers.js';

export * from './fitness.js';

/** Health section → calculators group (generated from specs) + fitness catalogs + routine tool. */
export const healthCategories: CategoryDefinition[] = [
  healthSection,
  section('health-calc', 'คำนวณสุขภาพ', '📊', 'BMI และน้ำหนักที่เหมาะสม, TDEE/BMR, น้ำต่อวัน, โซนหัวใจ, แคลอรี และก้าวเดิน', 1, 'health'),
  ...healthCalculators.map((c, i) => tool(c.id, c.label, c.icon, c.description, i + 1, 'health-calc', `calc:${c.id}`)),
  fitnessActivities,
  fitnessMoves,
  ...fitnessTools.map((c, i) => tool(c.id, c.label, c.icon, c.description, 4 + i, 'health', `calc:${c.id}`)),
];
