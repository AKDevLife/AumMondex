import type { CategoryDefinition } from '../domain/types.js';
import { section, tool } from './calculators.js';

/** Time & Focus: browser-only tools (no storage, no network). */
export const timeCategories: CategoryDefinition[] = [
  section('time-tools', 'เวลาและโฟกัส', '⏱️', 'จับเวลา นับถอยหลัง และตัวช่วยโฟกัส — ทำงานในเบราว์เซอร์ ไม่บันทึกข้อมูล', 5),
  tool('time-stopwatch', 'จับเวลา / นับถอยหลัง / Pomodoro', '⏱️', 'จับเวลาพร้อม Lap, ตั้งเวลานับถอยหลังมีเสียงเตือน และสลับช่วงโฟกัส-พักแบบ Pomodoro ในเมนูเดียว', 1, 'time-tools', 'timers'),
  tool('time-zone', 'แปลงเขตเวลา', '🌏', 'แปลงเวลาระหว่างประเทศ เทียบหลายเมืองพร้อมกัน (รองรับเวลาออมแสง)', 4, 'time-tools', 'timezone-converter'),
];
