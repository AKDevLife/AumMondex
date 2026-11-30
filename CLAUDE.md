# CLAUDE.md — AumMondex

## กฎการทำงาน
- อ่านเฉพาะเอกสารและไฟล์ที่เกี่ยวข้องกับงานปัจจุบัน
- ทำงานตาม Phase และ checklist ใน `docs/PROJECT_STATUS.md` อย่างเคร่งครัด; จบ Phase แล้วหยุดรออนุมัติ
- แก้เฉพาะไฟล์ที่จำเป็น ไม่ refactor หรือเพิ่ม dependency โดยไม่มีเหตุผล
- ห้ามเปลี่ยน schema, deploy หรือเปิด Admin ออนไลน์โดยไม่ได้รับอนุญาต
- อัปเดต `docs/PROJECT_STATUS.md` เมื่อจบแต่ละ Phase (พร้อมผลทดสอบจริง)
- ตอบภาษาไทยแบบกระชับ ไม่ทวนประวัติหรือพิมพ์โค้ดทั้งไฟล์ซ้ำ
- ใช้โมเดลและ effort ระดับประหยัดสำหรับงานทั่วไป เพิ่มระดับเฉพาะงานซับซ้อน
- หากติดปัญหา ให้ตรวจสอบโค้ดและเอกสารก่อนถามผู้ใช้

## สถาปัตยกรรม (Architecture-First)
- `src/domain` — types/errors ไม่มี I/O
- `src/registry` — CategoryRegistry: schema, fields, filters, display, validation จากจุดเดียว
- `src/repository` — `EntryRepository` interface; `BaseRepository` (validation+CRUD), `LocalFileRepository` (JSON), `InMemoryRepository`
- `src/services` — filtering/sort, comparison, random (ไม่ขึ้นกับ UI)
- `src/categories` — นิยามหมวดของแอป; ข้อมูลอยู่ `data/*.json`
- `web/src` — React UI; รับ registry+repository ผ่าน `DataProvider` (สลับ repo ที่ `app/createAppData.ts`)
- UI ห้าม import implementation ของ repository โดยตรง (ยกเว้น `createAppData.ts`) และห้าม hardcode หมวด/ฟิลเตอร์/ฟิลด์/ข้อมูล
- `admin/` — Local Admin (dev-only, 127.0.0.1); ห้ามรวมใน public build และห้ามเปิดออนไลน์ (Phase 4 ต้องอนุมัติแยก)
- รายละเอียด: `docs/ARCHITECTURE.md`

## คำสั่ง
- `npm run dev` · `npm test` · `npm run typecheck` · `npm run build`
- Browser check: `npx vite preview --port 4173` แล้ว `npm run check:browser`
- Admin: `npm run admin` (เขียน `data/` จริง) · `npm run check:admin` (e2e บนสำเนาข้อมูล)
