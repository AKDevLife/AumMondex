import type { CategoryDefinition } from '../domain/types.js';
import { section, tool } from './calculators.js';

/** Random section: small instant random tools (Web Crypto, nothing stored). */
export const randomCategories: CategoryDefinition[] = [
  section('random', 'เครื่องมือสุ่ม', '🎲', 'สุ่มแบบปลอดภัยด้วย Web Crypto — ได้ผลทันที ไม่บันทึกผล', 9),
  tool('random-number', 'สุ่มตัวเลข ชื่อ วงล้อ ลูกเต๋า เหรียญ', '🎲', 'สุ่มตัวเลข สุ่มชื่อ/แบ่งทีม หมุนวงล้อ ทอยลูกเต๋า และโยนเหรียญ ในเมนูเดียว — สุ่มด้วย Web Crypto', 1, 'random', 'randomizer'),
  tool('random-score', 'นับคะแนน', '🏆', 'ใส่ชื่อผู้เล่น แล้วกดบวกลบคะแนนได้ง่าย ๆ เลือกทีละ 1, 5 หรือ 10 — ไม่บันทึกข้อมูล', 2, 'random', 'score-counter'),
];
