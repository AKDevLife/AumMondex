# Testing Checklist

## อัตโนมัติ (รันก่อน merge ทุกครั้ง)
- [ ] `npm run typecheck`
- [ ] `npm test` — unit, registry, services, calculators, UI (jsdom), QA invariants (`tests/phase6-qa.test.ts`), data/license (`tests/phase4-data.test.ts`)
- [ ] `npm run build` — รวม `check-public-build` (admin ไม่หลุดใน public build)
- [ ] `npm run check:licenses` และ `npm audit`
- [ ] `npx vite preview --port 4173` แล้ว:
  - [ ] `npm run check:browser` — regression 3 viewports (รวมย้อนกลับแล้วคืนตำแหน่งเลื่อน)
  - [ ] `npm run check:responsive` — 375/390/430/768/1024/1440: ไม่ล้นแนวนอน, ไม่มี console error
  - [ ] `npm run check:a11y` — ทุกหน้า × mobile/desktop: ชื่อปุ่ม/ลิงก์, label ช่องกรอก, ปุ่ม ≥ 32px, alt, id ไม่ซ้ำ, h1 เดียว, ไม่มี console error
  - [ ] `npm run check:qa` — ทุก URL ใน sitemap × desktop/mobile: h1, ไม่มี console error, ไม่ล้นแนวนอน, ไม่มี third-party request, ลิงก์ไม่เสีย
- [ ] `npm run check:admin-prod` — Admin e2e (build + preview; ต้องมี env `SUPABASE_IT_*` — ย้ายไปส่วน "ต้องมี env")

## ต้องมี env / Supabase
- [ ] `npm run test:integration` (env `SUPABASE_IT_*` + `SUPABASE_IT_<ROLE>_TOTP_SECRET` จาก `node scripts/it-mfa-enroll.mjs <ROLE>`; หลัง proxy ใช้ `NODE_USE_ENV_PROXY=1`)
- [ ] `supabase/tests/rls_test.sql` (33 checks, rollback)
- [ ] Supabase security advisor

## Manual (ก่อน release)
- [ ] สุ่มทุก catalog ตามตัวกรอง ผลไม่หลุดเงื่อนไข
- [ ] เครื่องคำนวณ: ค่าว่าง/ค่าติดลบ/ค่ามาก แสดงข้อความผิดพลาด ไม่ crash
- [ ] หน้าสุขภาพมีคำเตือน · ธีมมืด · คีย์บอร์ด/Tab ใช้ได้
- [ ] Production: `npm run check:health` (ตรวจ uptime, headers, RLS draft, จำนวนข้อมูล)
- [ ] Admin: login ผิดถูกปฏิเสธ, editor publish ไม่ได้, audit log บันทึก

## เพิ่มหมวด/เครื่องคำนวณใหม่
- [ ] เพิ่มเทสสูตร (ค่าอ้างอิงที่ตรวจด้วยมือ) ใน `tests/calculators/`
- [ ] เพิ่มแหล่งข้อมูลใน `docs/DATA_SOURCES.md` (มิฉะนั้น phase4 test fail)
- [ ] `npm run db:sync-categories` แล้วรัน SQL บน Supabase Dev (ต้องอนุมัติ)
