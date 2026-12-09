import type { CategoryDefinition } from '../domain/types.js';
import { section, tool } from './calculators.js';

/** Text & codes: browser-only tools (input never leaves the device). */
export const textCategories: CategoryDefinition[] = [
  section('text-tools', 'ข้อความและรหัส', '🔤', 'รหัสผ่าน QR Code นับคำ คำอ่านจำนวนเงิน ปี พ.ศ./ค.ศ. และเลขไทย — ประมวลผลในเครื่อง ไม่ส่งข้อมูลออกไป', 7),
  tool('text-password', 'สร้างรหัสผ่าน', '🔑', 'สร้างรหัสผ่านแข็งแรง เลือกความยาวได้', 1, 'text-tools', 'password-generator'),
  tool('text-qr', 'สร้าง QR Code', '🔳', 'ข้อความหรือลิงก์เป็น QR ดาวน์โหลดได้', 2, 'text-tools', 'qr-generator'),
  tool('text-count', 'นับคำและตัวอักษร', '🔢', 'ตัวอักษร คำ บรรทัด และเวลาอ่าน', 3, 'text-tools', 'text-counter'),
];
