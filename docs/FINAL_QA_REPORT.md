# Final QA Report — UI/UX Refinement (2026-12-08)

## ผลทดสอบ
| ตรวจ | ผล |
|---|---|
| `npm run typecheck` | ผ่าน |
| `npm test` | 252 passed · 7 skipped (integration ต้องมี env) — เพิ่ม 6 เทส (ConfirmDialog/ErrorState, settings reset, ค้นหาด้วยชื่อหมวด, breadcrumb, ยืนยันรีเซ็ตคะแนน) |
| `npm run build` + `check-public-build` | ผ่าน · JS หลัก 414.5 kB (gzip 124.5) เทียบ `main` 410.0 kB (gzip 123.1) = +4.5 kB |
| `npm run check:browser` | ALL PASSED (desktop/tablet/mobile) |
| `npm run check:qa` | ALL PASSED (34 routes × desktop/mobile = 68 page loads) |
| `npm run check:responsive` (ใหม่) | ALL PASSED — 375/390/430/768/1024/1440 × 10 หน้า: ไม่มี horizontal overflow, ไม่มี console error, header ≤ 120px |
| `check:licenses` / `npm audit` | OK / 0 vulnerabilities |

## ตรวจด้วยตา (screenshot)
- หน้าแรก 390px, นับคะแนน 375px, หารบิล 1440px: layout สะอาด ไม่ล้น, breadcrumb ครบ, การ์ดขนาดพอดี

## ปัญหาที่พบและแก้
- `check:qa` ล้มบน `main` อยู่แล้ว (ลิงก์ `/vip?join=1` ไม่อยู่ใน sitemap) → crawler รู้จักหน้า static `privacy/terms/vip`
- แถวการ์ดเลื่อนแนวนอนบนมือถือ snap ชิดขอบจอ → เพิ่ม `scroll-padding-inline`
- ผลค้นหาถูกกรองซ้ำใน HomeView ทำให้ค้นด้วยชื่อหมวดไม่ได้ผล → ใช้ผลจาก App ตรง ๆ

## ปัญหาที่ยังเหลือ
- คำอธิบายหมวดบางรายการยาว 76–88 ตัวอักษร (การ์ดยอดนิยมบนมือถือสูง 4–5 บรรทัด) → ควรย่อ `description` ใน registry; แก้ข้อมูลหมวดต้อง sync DB (`db:sync-categories`, ต้องอนุมัติ) จึงยังไม่แก้
- ตัวกรองในหมวดแสดงเมื่อมีเครื่องมือ > 8 รายการในระดับเดียว — ตอนนี้ยังไม่มีหมวดไหนถึง (เครื่องคำนวณแบ่งกลุ่มย่อยแล้ว)
- ธีมลูกเต๋า/วงล้อ/เหรียญเป็นของ VIP เดิม — จัดกลุ่มใน Settings แล้ว ไม่ได้สร้างธีมฟรีเพิ่ม
- Dark mode tokens ยังต้องเขียน 2 selector (ข้อจำกัด CSS) แต่ค่าเหมือนกันทุกตัว
