import type { CategoryDefinition } from '../domain/types.js';
import { section, tool } from './calculators.js';

/** Random tools, shown on the home page on their own (Web Crypto, nothing stored). */
export const randomCategories: CategoryDefinition[] = [
  tool('random-number', 'สุ่มตัวเลข', '#️⃣', 'สุ่มตัวเลขแบบปลอดภัยด้วย Web Crypto กำหนดช่วง จำนวน และห้ามซ้ำได้', 1, 'random', 'number-randomizer'),
  tool('random-list', 'สุ่มชื่อ / แบ่งทีม', '👥', 'ใส่รายชื่อหรือตัวเลือก แล้วสุ่มเลือก สลับลำดับ หรือแบ่งทีมอย่างยุติธรรม', 2, 'random', 'list-picker'),
  tool('random-wheel', 'วงล้อสุ่ม', '🎡', 'ใส่ตัวเลือกแล้วหมุนวงล้อ เลือกตัดตัวที่ถูกเลือกออกได้', 3, 'random', 'wheel'),
  tool('random-dice', 'ทอยลูกเต๋า', '🎲', 'ทอยลูกเต๋า 6 หน้า 1–10 ลูก พร้อมผลรวม', 4, 'random', 'dice'),
  tool('random-coin', 'โยนเหรียญ', '💰', 'โยนเหรียญหัวหรือก้อย 1–10 เหรียญ', 5, 'random', 'coin'),
  tool('random-score', 'นับคะแนน', '🏆', 'ใส่ชื่อผู้เล่น แล้วกดบวกลบคะแนนได้ง่าย ๆ เลือกทีละ 1, 5 หรือ 10 — ไม่บันทึกข้อมูล', 10, undefined, 'score-counter'),
];
