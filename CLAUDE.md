# CLAUDE.md — AumMondex

## กฎการทำงาน
- อ่านเฉพาะเอกสารและไฟล์ที่เกี่ยวข้องกับงานปัจจุบัน
- ทำงานทีละงานตามที่ผู้ใช้อนุมัติ และทำตาม "ขั้นตอนบังคับ" ใน `docs/PROJECT_STATUS.md`; จบงานแล้วหยุดรออนุมัติ
- แก้เฉพาะไฟล์ที่จำเป็น ไม่ refactor หรือเพิ่ม dependency โดยไม่มีเหตุผล
- ห้ามเปลี่ยน schema, deploy หรือเปิด Admin ออนไลน์โดยไม่ได้รับอนุญาต
- งานแก้โค้ดที่ผ่าน `docs/TESTING.md` (อัตโนมัติ) แล้ว merge เข้า `main` ได้ทันทีโดยไม่ต้องถาม — การแก้ฐานข้อมูลยังต้องขออนุมัติ
- อัปเดต `docs/PROJECT_STATUS.md` เมื่อจบแต่ละ Phase (พร้อมผลทดสอบจริง)
- ตอบภาษาไทยสั้นที่สุดเท่าที่ชัดเจน: สรุปผล/ตัวเลขสำคัญเป็น bullet ไม่เกริ่น ไม่ทวนคำถาม ไม่ทวนประวัติ ไม่พิมพ์โค้ดทั้งไฟล์ซ้ำ
- ประหยัด token: อ่านไฟล์เฉพาะส่วนที่ต้องใช้ (offset/limit, grep), รวม tool call ที่อิสระกันในครั้งเดียว, ไม่อ่านซ้ำไฟล์ที่เพิ่งแก้, ไม่รันทดสอบซ้ำโดยไม่จำเป็น
- ลด context: ใช้ output แบบสั้น (`| tail`, `-q`, `--reporter=dot`), ไม่ dump ไฟล์/ผล SQL ขนาดใหญ่ลงแชท (เขียนลง scratchpad แล้วอ่านเฉพาะส่วน), auto-compact ที่ 60% (`.claude/settings.json`)
- ใช้โมเดลและ effort ระดับประหยัดสำหรับงานทั่วไป เพิ่มระดับเฉพาะงานซับซ้อน
- หากติดปัญหา ให้ตรวจสอบโค้ดและเอกสารก่อนถามผู้ใช้

## ทิศทางผลิตภัณฑ์
- Everyday Utility Platform: เครื่องมือเล็ก ใช้ทันที ไม่ต้องสมัคร — **ห้าม** To-do/Task Management/Personal Dashboard/บันทึกประวัติอัตโนมัติ/Cloud Sync/DB ใหม่สำหรับเครื่องมือ local โดยไม่ได้รับอนุมัติ; ยกเว้น VIP (OTP อีเมลเฉพาะผู้จ่ายเงิน); ดู `docs/PRODUCT_DIRECTION.md`

## สถาปัตยกรรม (Architecture-First)
- `src/domain` — types/errors ไม่มี I/O
- `src/registry` — CategoryRegistry: schema, fields, filters, display, validation จากจุดเดียว
- `src/repository` — `EntryRepository` interface; `BaseRepository` (validation+CRUD), `SupabaseRepository` (production), `StaticRepository` (seed/tests), `LocalFileRepository`/`CategoryFileRepository` (Node), `InMemoryRepository`
- `src/services` — filtering/sort, comparison, random (ไม่ขึ้นกับ UI)
- `src/categories` — นิยามหมวดของแอป; production data อยู่ Supabase (`data/*.json` = seed/tests — แก้ข้อมูลจริงผ่าน Admin หรือ SQL แล้วอัปเดต JSON ให้ตรง)
- `web/src` — React UI; รับ registry+repository ผ่าน `DataProvider` (สลับ repo ที่ `app/createAppData.ts`)
- UI ห้าม import implementation ของ repository โดยตรง (ยกเว้น `createAppData.ts`) และห้าม hardcode หมวด/ฟิลเตอร์/ฟิลด์/ข้อมูล
- `admin/` — Admin (Supabase Auth + MFA, role viewer/editor/admin) deploy ที่ `deploy/admin`; ห้ามรวมโค้ด admin ใน public build (`check-public-build`)
- `supabase/` — backend = project `prilbkomcgeyiimwhtdm` (ชื่อ AumMondex-Dev) **ซึ่งเป็น production** (ไม่มี project แยก — แผนฟรีจำกัด 2 project); สิทธิ์ทั้งหมดอยู่ใน RLS
- แก้ฐานข้อมูล = แก้ของจริง: migration ต้อง (1) อนุมัติ (2) ทดสอบใน transaction ที่ rollback + `supabase/tests/rls_test.sql` ก่อน (3) รัน workflow `db-backup` ก่อน apply; ข้อมูลทดสอบต้อง rollback เสมอ; ห้ามใช้ service-role key ใน frontend
- รายละเอียด: `docs/ARCHITECTURE.md`

## คำสั่ง
- `npm run dev` · `npm test` · `npm run typecheck` · `npm run build`
- Health (production): `npm run check:health` (หลัง proxy ใช้ `NODE_USE_ENV_PROXY=1`)
- Browser check: `npx vite preview --port 4173` แล้ว `npm run check:browser`
- Admin: `npm run admin:preview` (ข้อมูลตัวอย่าง ไม่ต้อง login, dev เท่านั้น) · `npm run admin:prod` (dev 127.0.0.1:5175) · `npm run build:admin` · `npm run check:admin-prod` · `npm run test:integration` (ต้องมี env `SUPABASE_IT_*`, ใช้ `NODE_USE_ENV_PROXY=1` หลัง proxy)
