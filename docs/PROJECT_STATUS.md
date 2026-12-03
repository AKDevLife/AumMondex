# AumMondex — Project Status

อัปเดตล่าสุด: 2026-12-03 · ประวัติรายละเอียดของแต่ละ Phase ดูได้จาก `git log` (เอกสารนี้เก็บเฉพาะสถานะปัจจุบัน)

## สถานะ
| งาน | สถานะ |
|---|---|
| Core (registry, repository, services), Public UI, Admin (Supabase) | ✅ |
| Expansion Phase 0–7: Audit · Ideas · Calculators · Health · Data/License · UI/UX · QA · Docs | ✅ |
| งานบนแผนฟรี: MFA · backup รายวัน · วันหยุด ธปท. · รายการโปรดหน้าแรก · เพิ่มข้อมูล · monitoring · ตัดสินใจ production DB | ✅ |
| งานที่ต้องใช้ Supabase Pro | ⏸ รอตัดสินใจ |

ทิศทางปัจจุบัน: Everyday Utility Platform — ดู `docs/PRODUCT_DIRECTION.md`

## ระบบที่ใช้งานจริง
- Public: https://aum-mon-dex.vercel.app · Admin: https://aum-mon-dex-admin.vercel.app — deploy อัตโนมัติจาก `main`
- Database: Supabase `prilbkomcgeyiimwhtdm` (ชื่อ AumMondex-Dev) = **production** — แผนฟรีมีได้ 2 project
- ข้อมูล: 146 รายการ published — อาหาร 30 · ไอเดีย 4 หมวด × 20 · กิจกรรมออกกำลังกาย 20 · ท่าออกกำลังกาย 16 (ตรงกับ `data/*.json`)
- เครื่องมือ: เครื่องคำนวณ 34 ตัว (ทั่วไป/การเงิน/วันเวลา/แปลงหน่วย/สุขภาพ) + workout routine + สุ่มตัวเลข
- ความปลอดภัย: RLS + validation trigger + audit log · MFA (TOTP) บังคับที่ RLS · ปิด sign-up · รหัสผ่าน ≥10 · CSP/HSTS · ไม่มี third-party request
- Operations: backup เข้ารหัสรายวัน 02:17 (`db-backup`) · health-check ทุก 30 นาที (`health-check`) — ล้มเหลว → GitHub ส่งอีเมล

## ผลทดสอบล่าสุด (2026-12-03)
| ตรวจ | ผล |
|---|---|
| `npm test` | 160 passed (7 integration skipped — ต้องมี env `SUPABASE_IT_*`) |
| `npm run typecheck` / `build` / `build:admin` | ผ่าน |
| `npm run check:qa` / `check:browser` (Phase 6) | ALL PASSED (52 routes, 0 third-party request) |
| `npm run check:licenses` / `npm audit` | OK / 0 vulnerabilities |
| `npm run check:health` (production) | ALL OK 6/6 |
| `supabase/tests/rls_test.sql` + require_mfa (rollback) | 34/36 — 2 ข้อ "last admin" ไม่ผ่านเพราะมี admin จริงอยู่แล้ว (ไม่ใช่บั๊ก) |
| Supabase security advisor | 1 WARN: leaked-password protection (Pro) |

## ขั้นตอนบังคับ
- แก้ฐานข้อมูล: อนุมัติ → ทดสอบใน `begin … rollback` + `rls_test.sql` → รัน workflow `db-backup` → apply → `npm run check:health`
- ขึ้นเว็บจริง: ผ่าน `docs/TESTING.md` (อัตโนมัติ) → merge เข้า `main` (ต้องอนุมัติ) → `npm run check:health`
- ทุกปี: อัปเดต `src/calculators/thaiHolidays.ts` เมื่อ ธปท. ประกาศวันหยุดปีถัดไป (มีข้อมูลถึง 2570)

## Known issues
- วันหยุดนักขัตฤกษ์มีข้อมูลปี 2567–2570 เท่านั้น (ปีอื่นแสดงหมายเหตุ)
- ไม่มี project staging แยก — แก้ฐานข้อมูลคือแก้ production
- `rls_test.sql` ข้อ "cannot remove last admin" / "admin grants role" ไม่ผ่านบนฐานข้อมูลที่มี admin จริง
- Integration tests และ `check:admin-prod` ต้องมี env `SUPABASE_IT_*` รวม `_TOTP_SECRET` (สร้างด้วย `node scripts/it-mfa-enroll.mjs <ROLE>`) — ยังไม่ได้รันกับบัญชีทดสอบจริง
- `data/*.json` ไม่ sync อัตโนมัติกับ Supabase — ถ้าแก้ผ่าน Admin ให้ export แล้วอัปเดตไฟล์

## ต้องใช้ Supabase Pro ($25/เดือน)
- Leaked-password protection · backup รายวัน/PITR ของ Supabase · project staging แยก

## Future improvements
- หมวด Time & Focus (เครื่องมือเวลา — ทำงานฝั่ง browser ล้วน)
- ตัดสินใจเรื่อง `PickHistory` (ขัดหลักการไม่บันทึกประวัติอัตโนมัติ)
- Import Jobs จาก Open Data (ดู `docs/ARCHITECTURE.md`; ต้องอนุมัติ + ตรวจ license)
- รูปภาพประกอบ (ต้องตรวจลิขสิทธิ์) · เพิ่มข้อมูลต่อเนื่องผ่าน Admin
