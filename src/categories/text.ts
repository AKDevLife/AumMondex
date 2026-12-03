import type { CategoryDefinition } from '../domain/types.js';
import { thaiTextCalculators } from '../calculators/index.js';
import { section, tool } from './calculators.js';

/** Text & codes: browser-only tools (input never leaves the device). */
export const textCategories: CategoryDefinition[] = [
  section('text-tools', 'ข้อความและรหัส', '🔤', 'รหัสผ่าน QR Code นับคำ คำอ่านจำนวนเงิน ปี พ.ศ./ค.ศ. และเลขไทย — ประมวลผลในเครื่อง ไม่ส่งข้อมูลออกไป', 7),
  tool('text-password', 'สร้างรหัสผ่าน', '🔑', 'สุ่มรหัสผ่านที่แข็งแรงด้วย Web Crypto เลือกความยาวและชนิดตัวอักษรได้', 1, 'text-tools', 'password-generator'),
  tool('text-qr', 'สร้าง QR Code', '🔳', 'แปลงข้อความหรือลิงก์เป็น QR Code ดาวน์โหลดเป็น PNG/SVG ได้ (รองรับภาษาไทย)', 2, 'text-tools', 'qr-generator'),
  ...thaiTextCalculators.map((c, i) => tool(c.id, c.label, c.icon, c.description, 4 + i, 'text-tools', `calc:${c.id}`)),
  tool('text-count', 'นับคำและตัวอักษร', '🔢', 'นับตัวอักษร คำ (รองรับภาษาไทย) บรรทัด และเวลาอ่านโดยประมาณ', 3, 'text-tools', 'text-counter'),
];
