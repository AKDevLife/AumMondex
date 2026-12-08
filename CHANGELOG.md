# Changelog

## 2026-12-08 — UI/UX Refinement (Minimal Utility)
### Phase 1 — Audit & Foundation
- `docs/UI_UX_AUDIT.md`, `docs/DESIGN_SYSTEM.md`
- Tokens: control heights, icon sizes, radius-control/card, shadow-card, content-narrow, safe-area
- Components: `Button variant="danger"`, `ErrorState`, `ConfirmDialog`
### Phase 2 — Homepage & Category pages
- เลิก Liquid Glass: พื้นเรียบ ไม่มี gradient/blur, เงาเบา, radius เล็กลง; dark mode ใช้ token ชุดเดียว
- Header เตี้ยลง (56px), ช่องค้นหา label "ค้นหาเครื่องมือ", `/` โฟกัสค้นหา, ↓ ไปผลลัพธ์, Esc ล้าง, ↑↓ เลื่อนระหว่างการ์ด
- ค้นหาด้วยชื่อหมวดได้ (เช่น "เครื่องคำนวณ" แสดงเครื่องมือข้างใน) + บอก "ใน<หมวด>" + จำนวนผลลัพธ์
- `ToolCard` เดียวใช้ทั้งหน้าแรก/หมวด/ยอดนิยม/เครื่องมืออื่น — คำอธิบายไม่ถูกตัด ellipsis
- ยอดนิยมเป็นการ์ดมีคำอธิบาย, มือถือเลื่อนแนวนอนพร้อม fade บอกว่ามีต่อ
- หน้าแรก: ยอดนิยม → รายการโปรด → ทุกหมวด → การ์ดติดตั้ง (ย้ายลงล่าง)
- `Breadcrumb` (หน้าแรก › หมวด › เครื่องมือ) แทนปุ่มกลับ; หน้าหมวดแสดงจำนวนเครื่องมือ + ตัวกรองเมื่อมี > 8
### Phase 3 — Tool pages
- นับคะแนน: ปุ่มรีเซ็ตเป็น danger + ยืนยันก่อน, ปุ่มลบผู้เล่นใหญ่ขึ้น, คะแนนใหญ่ขึ้น
- หารบิล: "เริ่มใหม่" ต้องยืนยัน; ชื่อคนไม่ถูกตัด ellipsis (สูตรเดิมไม่แตะ)
- เครื่องคำนวณ: แสดงกล่อง error เมื่อข้อมูลไม่ถูกต้อง, ตัวเลขผลลัพธ์ปรับตามจอ
- Button/Input/Card: พื้นทึบ ขอบชัด สูง 44px; breakpoints รวมเหลือ 480/768/1024
### Phase 4 — Settings
- แบ่ง 3 กลุ่ม: การแสดงผล · หน้าตาเครื่องมือสุ่ม (ลูกเต๋า/วงล้อ/เหรียญ) · อื่น ๆ (เสียง/เพลง/บิล/ไอคอน)
- ตัวอย่าง (preview) การ์ด+ปุ่มตามสีที่เลือก, ปุ่ม "ค่าเริ่มต้น", ข้อความ "มีผลทันที จำในเครื่องนี้"
### Phase 5 — QA
- `npm run check:responsive` (6 ความกว้าง), แก้ `check:qa` ที่ล้มอยู่เดิม, `docs/FINAL_QA_REPORT.md`
