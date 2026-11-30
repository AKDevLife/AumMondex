# AumMondex — Project Status

อัปเดตล่าสุด: 2026-11-30

| Phase | สถานะ |
|---|---|
| 0 — ตรวจสอบและวางแผน | ✅ เสร็จ |
| 1 — Data Foundation | ✅ ผ่านเกณฑ์ — **รอผู้ใช้อนุมัติก่อนเริ่ม Phase 2** |
| 2 — Public UI | ⏸ ยังไม่เริ่ม |
| 3 — Local Admin | ⏸ ยังไม่เริ่ม |
| 4 — Production Admin | ⏸ แผนอนาคต (ต้องอนุมัติแยก) |

## Phase 0 — ตรวจสอบและวางแผน
- [x] ตรวจ repo: มีเพียง `README.md` (ไม่มีโค้ดเดิม, ไม่มี CLAUDE.md, ไม่พบ Master Project Prompt ใน repo)
- [x] สร้าง `CLAUDE.md`, `docs/PROJECT_STATUS.md`
- [x] ไฟล์ที่เพิ่ม: `package.json`, `tsconfig*.json`, `.gitignore`, `src/**`, `tests/**` (ไม่แก้ README)
- ความเสี่ยง:
  - Master Project Prompt ไม่อยู่ใน repo → Phase 1 ออกแบบแบบ generic (หมวดหมู่ใดๆ) ยังไม่ได้กำหนดหมวดจริง
  - Stack ของ UI ยังไม่กำหนด (ต้องยืนยันก่อน Phase 2)
  - LocalFileRepository ใช้ Node `fs` → ใช้ได้ฝั่ง Node/dev/build-time; browser ต้องใช้ adapter อื่นที่ implement `EntryRepository`

## Phase 1 — Data Foundation
Stack: TypeScript 5 (strict), Vitest 5 (อัปจาก 2 เพื่อแก้ช่องโหว่ moderate; npm audit = 0). Dependencies: dev เท่านั้น (`typescript`, `vitest`, `@types/node`)

- [x] Domain models (`src/domain/types.ts`, `errors.ts`) — Entry, status draft/published, FieldDefinition, FilterDefinition, DisplayDefinition
- [x] Category Registry (`src/registry`) — schema/fields/filters/display/validation จากจุดเดียว + ตรวจความสอดคล้องของนิยามหมวดตอน register
- [x] Repository interface (`EntryRepository`) + `BaseRepository` (validation, ID ซ้ำ, write queue)
- [x] `LocalFileRepository` (JSON, atomic write tmp+rename, มี version) และ `InMemoryRepository`
- [x] Services แยกจาก UI: `filtering` (search/select/multiselect/range/boolean + sort + options), `comparison`, `random` (seeded RNG)

### เกณฑ์ผ่าน
| เกณฑ์ | ผล | หลักฐาน |
|---|---|---|
| เพิ่มหมวดใหม่ผ่าน Registry โดยไม่แก้ core | ✅ | `services.test.ts › extensibility` |
| เปลี่ยน Local → Database Repository ได้โดยไม่แก้ UI | ✅ (ออกแบบ) | contract test เดียวกันรันกับ 2 implementations; DB repo เพียง extends `BaseRepository` หรือ implement interface |
| CRUD คงอยู่หลังปิด/เปิดโปรแกรม | ✅ | `repository.test.ts › survives restart` |
| ปฏิเสธข้อมูลผิด schema และ ID ซ้ำ | ✅ | `rejects duplicate IDs`, `rejects invalid schema data…` |
| Unit tests / typecheck / build | ✅ | ด้านล่าง |

### ผลทดสอบ (รันจริง 2026-11-30)
- `npm test` → 3 files, **28/28 passed**
- `npm run typecheck` → ผ่าน (0 errors)
- `npm run build` → ผ่าน (`dist/`)

### ข้อจำกัด
- ยังไม่มีหมวดหมู่จริง/ข้อมูลจริง (fixture ในเทสต์เท่านั้น) — รอข้อมูลจาก Master Prompt
- Write queue ป้องกันเฉพาะภายใน process เดียว (ไม่ล็อกข้าม process)
- Database Repository จริงยังไม่สร้าง (นอกขอบเขต Phase 1)

## Phase 2+ 
ยังไม่เริ่ม — ต้องได้รับอนุมัติอย่างชัดเจน
