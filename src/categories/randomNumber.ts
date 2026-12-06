import type { CategoryDefinition } from '../domain/types.js';
import { section, tool } from './calculators.js';

/** Random section: small instant random tools (Web Crypto, nothing stored). */
export const randomCategories: CategoryDefinition[] = [
  section('random', 'เครื่องมือสุ่ม', '🎲', 'สุ่มแบบปลอดภัยด้วย Web Crypto — ได้ผลทันที ไม่บันทึกผล', 9),
  tool('random-number', 'สุ่มตัวเลข', '#️⃣', 'สุ่มตัวเลขแบบปลอดภัยด้วย Web Crypto กำหนดช่วง จำนวน และห้ามซ้ำได้', 1, 'random', 'number-randomizer'),
  tool('random-dice', 'ทอยลูกเต๋า', '🎲', 'ทอยลูกเต๋า 1–10 ลูก เลือกจำนวนหน้าได้ (d4–d20) พร้อมผลรวม', 2, 'random', 'dice'),
  tool('random-coin', 'โยนเหรียญ', '🪙', 'โยนเหรียญหัวหรือก้อย 1–10 เหรียญ', 3, 'random', 'coin'),
  tool('random-wheel', 'วงล้อสุ่ม', '🎡', 'ใส่ตัวเลือกแล้วหมุนวงล้อ เลือกตัดตัวที่ถูกเลือกออกได้', 5, 'random', 'wheel'),
  tool('random-list', 'สุ่มชื่อ / แบ่งทีม', '👥', 'ใส่รายชื่อหรือตัวเลือก แล้วสุ่มเลือก สลับลำดับ หรือแบ่งทีมอย่างยุติธรรม', 4, 'random', 'list-picker'),
  tool('random-score', 'นับคะแนน', '🏆', 'ใส่ชื่อผู้เล่น แล้วกดบวกลบคะแนนได้ง่าย ๆ เลือกทีละ 1, 5 หรือ 10 — ไม่บันทึกข้อมูล', 6, 'random', 'score-counter'),
];
