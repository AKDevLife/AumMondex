# CLAUDE.md — AumMondex

## กฎการทำงาน
- อ่านเฉพาะเอกสารและไฟล์ที่เกี่ยวข้องกับงานปัจจุบัน
- ทำงานตาม Phase และ checklist ใน `docs/PROJECT_STATUS.md` อย่างเคร่งครัด; จบ Phase แล้วหยุดรออนุมัติ
- แก้เฉพาะไฟล์ที่จำเป็น ไม่ refactor หรือเพิ่ม dependency โดยไม่มีเหตุผล
- ห้ามเปลี่ยน schema, deploy หรือเปิด Admin ออนไลน์โดยไม่ได้รับอนุญาต
- อัปเดต `docs/PROJECT_STATUS.md` เมื่อจบแต่ละ Phase (พร้อมผลทดสอบจริง)
- ตอบภาษาไทยสั้นที่สุดเท่าที่ชัดเจน: สรุปผล/ตัวเลขสำคัญเป็น bullet ไม่เกริ่น ไม่ทวนคำถาม ไม่ทวนประวัติ ไม่พิมพ์โค้ดทั้งไฟล์ซ้ำ
- ประหยัด token: อ่านไฟล์เฉพาะส่วนที่ต้องใช้ (offset/limit, grep), รวม tool call ที่อิสระกันในครั้งเดียว, ไม่อ่านซ้ำไฟล์ที่เพิ่งแก้, ไม่รันทดสอบซ้ำโดยไม่จำเป็น
- ลด context: ใช้ output แบบสั้น (`| tail`, `-q`, `--reporter=dot`), ไม่ dump ไฟล์/ผล SQL ขนาดใหญ่ลงแชท (เขียนลง scratchpad แล้วอ่านเฉพาะส่วน), auto-compact ที่ 60% (`.claude/settings.json`)
- ใช้โมเดลและ effort ระดับประหยัดสำหรับงานทั่วไป เพิ่มระดับเฉพาะงานซับซ้อน
- หากติดปัญหา ให้ตรวจสอบโค้ดและเอกสารก่อนถามผู้ใช้

## สถาปัตยกรรม (Architecture-First)
- `src/domain` — types/errors ไม่มี I/O
- `src/registry` — CategoryRegistry: schema, fields, filters, display, validation จากจุดเดียว
- `src/repository` — `EntryRepository` interface; `BaseRepository` (validation+CRUD), `LocalFileRepository` (JSON), `InMemoryRepository`
- `src/services` — filtering/sort, comparison, random (ไม่ขึ้นกับ UI)
- `src/categories` — นิยามหมวดของแอป; production data อยู่ Supabase (`data/*.json` = seed/fallback)
- `web/src` — React UI; รับ registry+repository ผ่าน `DataProvider` (สลับ repo ที่ `app/createAppData.ts`)
- UI ห้าม import implementation ของ repository โดยตรง (ยกเว้น `createAppData.ts`) และห้าม hardcode หมวด/ฟิลเตอร์/ฟิลด์/ข้อมูล
- `admin/` — Local Admin (dev-only, 127.0.0.1); ห้ามรวมใน public build และห้ามเปิดออนไลน์ (Phase 4 ต้องอนุมัติแยก)
- `supabase/` — backend = project `prilbkomcgeyiimwhtdm` (ชื่อ AumMondex-Dev) **ซึ่งเป็น production** (ไม่มี project แยก — แผนฟรีจำกัด 2 project); สิทธิ์ทั้งหมดอยู่ใน RLS
- แก้ฐานข้อมูล = แก้ของจริง: migration ต้อง (1) อนุมัติ (2) ทดสอบใน transaction ที่ rollback + `supabase/tests/rls_test.sql` ก่อน (3) รัน workflow `db-backup` ก่อน apply; ข้อมูลทดสอบต้อง rollback เสมอ; ห้ามใช้ service-role key ใน frontend
- รายละเอียด: `docs/ARCHITECTURE.md`

## คำสั่ง
- `npm run dev` · `npm test` · `npm run typecheck` · `npm run build`
- Health (production): `npm run check:health` (หลัง proxy ใช้ `NODE_USE_ENV_PROXY=1`)
- Browser check: `npx vite preview --port 4173` แล้ว `npm run check:browser`
- Admin: `npm run admin` (เขียน `data/` จริง) · `npm run check:admin` (e2e บนสำเนาข้อมูล)
- Production Admin: `npm run admin:prod` · `npm run build:admin` · `npm run test:integration` (ต้องมี env `SUPABASE_IT_*`, ใช้ `NODE_USE_ENV_PROXY=1` หลัง proxy)
