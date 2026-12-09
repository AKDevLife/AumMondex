import type { CategoryDefinition } from '../domain/types.js';
import { section, tool } from './calculators.js';

/** Random tools, shown on the home page on their own (Web Crypto, nothing stored). */
export const randomCategories: CategoryDefinition[] = [
  tool('random-number', 'สุ่มตัวเลข', '#️⃣', 'กำหนดช่วง จำนวน และห้ามซ้ำได้', 1, 'random', 'number-randomizer'),
  tool('random-list', 'สุ่มชื่อ / แบ่งทีม', '👥', 'สุ่มเลือก สลับลำดับ หรือแบ่งทีม', 2, 'random', 'list-picker'),
  tool('random-wheel', 'วงล้อสุ่ม', '🎡', 'ใส่ตัวเลือกแล้วหมุนวงล้อ', 3, 'random', 'wheel'),
  tool('random-dice', 'ทอยลูกเต๋า', '🎲', 'ทอย 1–10 ลูก พร้อมผลรวม', 4, 'random', 'dice'),
  tool('random-coin', 'โยนเหรียญ', '💰', 'หัวหรือก้อย 1–10 เหรียญ', 5, 'random', 'coin'),
  tool('random-score', 'นับคะแนน', '🏆', 'บวกลบคะแนนผู้เล่นระหว่างเล่นเกม', 10, undefined, 'score-counter'),
];
