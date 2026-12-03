# Product Direction — Everyday Utility Platform

อัปเดต: 2026-12-03 · มีผลเหนือแผนเดิมทั้งหมด

แพลตฟอร์มรวมเครื่องมือขนาดเล็กสำหรับชีวิตประจำวัน แบบ Instant Interaction:
เปิดหน้าเครื่องมือ → กรอก/เลือก → ประมวลผล → แสดงผลทันที

## Core Principles
1. ไม่สร้าง To-do List / Task Management
2. ไม่สร้างระบบจัดการงานส่วนตัว / Personal Dashboard
3. ไม่สร้างระบบสมาชิกสำหรับผู้ใช้ทั่วไป (Admin เดิมคงไว้เพื่อจัดการข้อมูล)
4. ไม่บันทึกประวัติการใช้งานโดยอัตโนมัติ
5. ไม่มี Cloud Sync
6. ไม่สร้าง Database ใหม่ให้เครื่องมือที่ใช้ Local Data ได้
7. ไม่ส่งข้อมูลที่ผู้ใช้กรอกไป Third-party API โดยไม่จำเป็น
8. ไม่บังคับกรอกข้อมูลเกินจำเป็น
9. ใช้งานได้ทันทีโดยไม่ต้องสมัครสมาชิก
10. เน้นเร็ว เรียบง่าย ถูกต้อง

ห้ามนำ Task Management, To-do, Personal Dashboard หรือระบบเก็บประวัติกลับมา เว้นแต่ผู้ใช้อนุมัติโดยตรง

## Categories
| หมวด | สถานะ |
|---|---|
| Random (`/random`) — สุ่มตัวเลข · ทอยลูกเต๋า · โยนเหรียญ · สุ่มชื่อ/สลับลำดับ/แบ่งทีม · วงล้อสุ่ม | ✅ มีแล้ว |
| Food — สุ่มเมนูอาหาร | ✅ มีแล้ว |
| Ideas & Activities | ✅ มีแล้ว |
| Calculators | ✅ มีแล้ว |
| Health & Fitness | ✅ มีแล้ว |
| ข้อความและรหัส (`/text-tools`) — สร้างรหัสผ่าน · QR Code · นับคำ/ตัวอักษร · คำอ่านจำนวนเงิน (บาท) · ปี พ.ศ.↔ค.ศ. · เลขไทย↔อารบิก | ✅ มีแล้ว (ประมวลผลในเครื่อง) |
| Time & Focus (`/time-tools`) — นับถอยหลัง · จับเวลา (Lap) · Pomodoro · แปลงเขตเวลา | ✅ มีแล้ว (browser ล้วน ไม่บันทึกข้อมูล) |

## Data Strategy
- Static JSON/TS สำหรับข้อมูลที่ไม่ค่อยเปลี่ยน; การคำนวณเป็น TS ล้วน
- Browser APIs เฉพาะเมื่อจำเป็น; ไม่เรียก API ภายนอกถ้าไม่จำเป็น
- ข้อมูลของเว็บต้องมีแหล่งที่มาและ license ชัดเจน (`docs/DATA_SOURCES.md`)
- แยก Data / Logic / UI (ตาม `docs/ARCHITECTURE.md`)

## UX Standard (ทุกเครื่องมือ)
หน้าจอเรียบง่าย · คำอธิบายสั้น · ช่องกรอกเท่าที่จำเป็น · ปุ่มดำเนินการชัดเจน · ผลลัพธ์ทันที · ปุ่ม Reset/Clear · รองรับ Mobile/Desktop · ไม่บังคับบันทึกผล

## SEO & PWA
- ทุก route มี HTML ของตัวเอง (`<id>.html`, title/description/canonical/OG) สร้างตอน build จาก registry; Vercel `cleanUrls`
- PWA: `manifest.webmanifest` + `sw.js` (สร้างตอน build) — cache ไฟล์ของเว็บ + ข้อมูลสาธารณะของหมวด (GET `/rest/v1/entries`, network-first) เพื่อใช้ออฟไลน์; ไม่ cache สิ่งที่ผู้ใช้กรอก
- รูปแชร์ลิงก์ `web/public/og/<id>.jpg` 1200×630 สร้างด้วย `npm run og:images`

## หน้าแรก
- "เครื่องมือยอดนิยม" = รายการคงที่ `FEATURED` ใน `src/categories/index.ts` (ไม่ติดตามการใช้งาน)

## UX audit (2026-12-03)
- ทุก tool มีคำอธิบาย (`CategoryIntro`) + ปุ่มล้าง/รีเซ็ต · ผ่าน `check:browser` (desktop/tablet/mobile) + `check:qa` ไม่มี overflow

## การตัดสินใจ (2026-12-03)
- ลบ `PickHistory` (ประวัติการสุ่มอัตโนมัติ) แล้ว
- คงรายการโปรด (Favorites) — เก็บใน localStorage เฉพาะเมื่อผู้ใช้กดเอง
