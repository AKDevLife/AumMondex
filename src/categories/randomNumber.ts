import type { CategoryDefinition } from '../domain/types.js';
import { section, tool } from './calculators.js';

/** Random tools, shown on the home page on their own (Web Crypto, nothing stored). */
export const randomCategories: CategoryDefinition[] = [
  tool('random-number', 'เครื่องมือสุ่ม', '🎲', 'สุ่มตัวเลข สุ่มชื่อ/แบ่งทีม หมุนวงล้อ ทอยลูกเต๋า และโยนเหรียญ ในเมนูเดียว — สุ่มด้วย Web Crypto', 9, undefined, 'randomizer'),
  tool('random-score', 'นับคะแนน', '🏆', 'ใส่ชื่อผู้เล่น แล้วกดบวกลบคะแนนได้ง่าย ๆ เลือกทีละ 1, 5 หรือ 10 — ไม่บันทึกข้อมูล', 10, undefined, 'score-counter'),
];
