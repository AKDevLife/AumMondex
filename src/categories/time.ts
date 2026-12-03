import type { CategoryDefinition } from '../domain/types.js';
import { section, tool } from './calculators.js';

/** Time & Focus: browser-only tools (no storage, no network). */
export const timeCategories: CategoryDefinition[] = [
  section('time-tools', 'เวลาและโฟกัส', '⏱️', 'จับเวลา นับถอยหลัง และตัวช่วยโฟกัส — ทำงานในเบราว์เซอร์ ไม่บันทึกข้อมูล', 5),
  tool('time-countdown', 'นับถอยหลัง', '⏳', 'ตั้งเวลานับถอยหลัง หยุดชั่วคราวได้ มีเสียงเตือนเมื่อหมดเวลา', 1, 'time-tools', 'countdown'),
  tool('time-stopwatch', 'จับเวลา', '⏱️', 'นาฬิกาจับเวลาพร้อมบันทึกรอบ (Lap) ระหว่างใช้งาน', 2, 'time-tools', 'stopwatch'),
  tool('time-zone', 'แปลงเขตเวลา', '🌏', 'แปลงเวลาระหว่างประเทศ เทียบหลายเมืองพร้อมกัน (รองรับเวลาออมแสง)', 4, 'time-tools', 'timezone-converter'),
  tool('time-focus', 'Pomodoro โฟกัส', '🍅', 'สลับช่วงโฟกัสและพักอัตโนมัติ ปรับเวลาได้ (ค่าเริ่มต้น 25/5/15 นาที)', 3, 'time-tools', 'focus-timer'),
];
