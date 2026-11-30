# AumMondex — Project Status

อัปเดตล่าสุด: 2026-11-30

| Phase | สถานะ |
|---|---|
| 0 — ตรวจสอบและวางแผน | ✅ เสร็จ |
| 1 — Data Foundation | ✅ ผ่านเกณฑ์ (อนุมัติแล้ว) |
| 2 — Public UI | ✅ ผ่านเกณฑ์ — **รอผู้ใช้อนุมัติก่อนเริ่ม Phase 3** |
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

## Phase 2 — Public UI
Stack: React 19 + Vite 8 + CSS Modules + design tokens (CSS variables). ไม่ใช้ UI library / icon library / font ภายนอก

### Pre-flight (อนุมัติ "อนุมัติ + ข")
เพิ่มใน core แบบ additive (ไม่เปลี่ยน interface เดิม, เทสต์ Phase 1 ผ่านทั้งหมด):
- `CategoryDefinition`: `icon`, `kind` (`catalog`|`tool`), `toolId`, `order`; `FieldDefinition`: `unit`, `optionLabels`, `numberFormat`
- `StaticRepository` (browser, read-only), `cryptoRng` (Web Crypto), `numberRandomizer` service, `filterRangeBounds`
- 4 หมวดใน `src/categories/`, ข้อมูลตัวอย่างสมมติ `data/{badminton,food,movie}.json`, `docs/ARCHITECTURE.md`

### Checklist
- [x] Header + Category Navigation จาก Registry (active state, hash route `#/<id>`, sticky, scroll แนวนอนบนมือถือ)
- [x] Dynamic Filter Panel (search/select/multiselect/range/boolean) — AND ระหว่าง, OR ภายใน; นับผล; Reset; Empty State; ย่อ/ขยายบนจอ < 900px
- [x] Spec Cards จาก `display.cardFields`, ซ่อนฟิลด์ว่าง, Tags, ปุ่มเทียบสเปก/ดูรายละเอียด
- [x] Pick One For Me — `pickRandom` + `cryptoRng` จากผลที่กรองแล้ว, modal, สุ่มใหม่/ปิด, disabled เมื่อไม่มีผล
- [x] Compare Mode — สูงสุด 3, ไม่ซ้ำ, toolbar, ลบทีละรายการ/ล้าง, ตาราง `compareEntries` + "-", ล้างเมื่อเปลี่ยนหมวด
- [x] Number Randomizer (tool) — validation ครบ, ≤100, ห้ามซ้ำ, Web Crypto, Copy/Clear, สุ่มซ้ำ
- [x] Design system: Button, Card, Badge, Input/Select/Checkbox, Modal (focus trap/Esc), Empty/Loading, Toast, CompareTable, Icon
- [x] Extension points: `toolRegistry`, `cardRenderers`, DI ผ่าน `DataProvider`

### เกณฑ์ผ่าน
| # | เกณฑ์ | ผล | หลักฐาน |
|---|---|---|---|
| 1 | เปลี่ยนหมวดถูกต้อง | ✅ | `App.test.tsx › renders nav…` |
| 2 | Registry ควบคุม UI | ✅ | nav/filter/card/compare มาจาก definition |
| 3 | หมวดทดสอบใหม่ผ่าน Registry แสดงผลได้ | ✅ | `a new category added only via registry…` |
| 4–6 | Filter / Reset / จำนวนผล | ✅ | `filters: OR within, AND across…` |
| 7 | Pick One สุ่มจากผลที่กรองเท่านั้น | ✅ | `Pick One picks only from filtered results` |
| 8 | Compare ≤ 3 | ✅ | `Compare: max 3…` |
| 9 | Number Randomizer ครบเงื่อนไข | ✅ | UI test + `phase2-core.test.ts` |
| 10 | ไม่มี hardcode หมวด/ข้อมูลใน UI | ✅ | `No hardcoded categories/data in UI` (สแกน `web/src`) |
| 11 | Responsive | ✅ | `scripts/browser-check.mjs`: desktop 1366, tablet 820, iPhone 13 — ไม่มี horizontal overflow |
| 12 | ไม่มี console errors | ✅ | browser-check ตรวจ console/pageerror ทั้ง 3 viewport |
| 13 | Tests / Typecheck / Build | ✅ | ด้านล่าง |

### ผลทดสอบ (รันจริง 2026-11-30)
- `npm test` → 5 files, **45/45 passed** (core 36 + UI 9)
- `npm run typecheck` → ผ่าน (core + web)
- `npm run build` → ผ่าน (`dist/web` JS 85 kB gzip, CSS 4 kB gzip)
- `npm run check:browser` (ต้องรัน `vite preview --port 4173` ก่อน) → ALL PASSED ทั้ง 3 viewport
- `npm audit` → 0 vulnerabilities

### ข้อจำกัด
- ข้อมูลทั้งหมดเป็นข้อมูลสมมติ (ไม้แบด/หนังเป็นชื่อสมมติ, อาหารเป็นเมนูทั่วไป)
- ฟอนต์ใช้ system font (ไม่โหลด Google Fonts เพื่อไม่ใช้บริการภายนอก) — การแสดงผลไทยขึ้นกับเครื่อง
- WCAG contrast ตรวจด้วยค่าสี token (ข้อความหลัก/รอง ≥ 4.5:1) ยังไม่ได้รัน axe อัตโนมัติ
- browser-check ใช้ Playwright ที่ติดตั้งในสภาพแวดล้อม (ไม่ได้เป็น dependency ของโปรเจกต์)
- Import Jobs จาก API/Open Data: ออกแบบไว้ใน `docs/ARCHITECTURE.md` ยังไม่พัฒนา

## Phase 3+
ยังไม่เริ่ม — ต้องได้รับอนุมัติอย่างชัดเจน
