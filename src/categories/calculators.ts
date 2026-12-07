import { CALC_GROUPS, calculators } from '../calculators/index.js';
import type { CategoryDefinition } from '../domain/types.js';
import { section, tool } from './helpers.js';

/** Calculators section → 4 group sections → one tool category per calculator spec (generated). */
export { section, tool };
export const calculatorCategories: CategoryDefinition[] = [
  section('calculators', 'เครื่องคำนวณ', '🧮', 'เครื่องคำนวณที่ใช้ในชีวิตประจำวัน การเงิน วันเวลา และแปลงหน่วย', 3),
  ...Object.entries(CALC_GROUPS).map(([g, m], i) => section(`calc-${g}`, m.label, m.icon, m.description, i + 1, 'calculators')),
  tool('calc-basic', 'เครื่องคิดเลข', '🔢', 'เครื่องคิดเลขทั่วไป บวก ลบ คูณ หาร เปอร์เซ็นต์ และวงเล็บ', 0, 'calc-everyday', 'basic-calculator'),
  ...calculators.filter((c) => c.group !== 'health' && c.group !== 'text').map((c, i) => tool(c.id, c.label, c.icon, c.description, i + 1, `calc-${c.group}`, c.customTool ?? `calc:${c.id}`)),
];
