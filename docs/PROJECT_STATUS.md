# AumMondex — Project Status

อัปเดตล่าสุด: 2026-11-30

| Phase | สถานะ |
|---|---|
| 0 — ตรวจสอบและวางแผน | ✅ เสร็จ |
| 1 — Data Foundation | ✅ ผ่านเกณฑ์ (อนุมัติแล้ว) |
| 2 — Public UI | ✅ ผ่านเกณฑ์ (อนุมัติแล้ว) |
| 3 — Local Admin | ✅ ผ่านเกณฑ์ (อนุมัติแล้ว) |
| 4 — Production Admin | ✅ Deploy แล้ว (Vercel + AumMondex-Dev) — เจ้าของล็อกอิน admin ได้ (2026-12-01) |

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

## Phase 3 — Local Admin
รัน: `npm run admin` → http://127.0.0.1:5174 (Vite dev server + API middleware, ไม่มี build target)

### Checklist
- [x] ค้นหา (ชื่อ/ID), กรองสถานะ, ดูรายการต่อหมวด พร้อมจำนวน draft/published
- [x] เพิ่ม/แก้ไข — ฟอร์มสร้างจาก `FieldDefinition` (string/text/number/boolean/enum/tags/url/date), pre-validate ด้วย registry เดียวกัน, server validate ซ้ำผ่าน repository
- [x] Draft/Published — สร้างใหม่เป็น draft, ปุ่มเผยแพร่/ยกเลิกเผยแพร่; หน้าเว็บแสดงเฉพาะ published
- [x] ลบ — modal ยืนยันก่อนลบทุกครั้ง
- [x] นำเข้า JSON — dry-run แสดงผล (เพิ่ม/เขียนทับ/ข้าม/ผิดพลาด) ก่อนยืนยัน, โหมด skip/overwrite; ส่งออก JSON ต่อหมวด
- [x] บันทึกจริงลง `data/<categoryId>.json` ผ่าน `CategoryFileRepository` (ใช้ `LocalFileRepository` ต่อหมวด, ID ไม่ซ้ำข้ามหมวด)
- [x] ไม่อยู่ใน public build: แยก root `admin/`, plugin `apply: 'serve'`, `scripts/check-public-build.mjs` รันทุก `npm run build`
- [x] ไม่เปิด endpoint สาธารณะ: bind 127.0.0.1, ตรวจ remote address loopback, Host (กัน DNS rebinding), Origin, header `x-aummondex-admin` (กัน CSRF), body ≤ 5 MB

### เพิ่มใน core (additive)
- `CategoryFileRepository` (Node-only), `services/importExport.ts` (`exportEntries`, `importEntries` — ใช้ซ้ำได้กับ Import Jobs ในอนาคต)
- `Textarea` ใน design system (`web/src/ui/Field.tsx`)

### เกณฑ์ผ่าน
| เกณฑ์ | ผล | หลักฐาน |
|---|---|---|
| ค้นหา/ตรวจสอบ/เพิ่ม/แก้ไข/ลบ | ✅ | `admin/src/AdminApp.test.tsx`, `scripts/admin-e2e.mjs` |
| นำเข้า/ส่งออก | ✅ | `phase3-core.test.ts › import / export`, UI test import |
| Repository + validation ชุดเดียวกับหน้าบ้าน | ✅ | API ใช้ `CategoryRegistry` + `BaseRepository` เดียวกัน; UI ใช้ `registry.validate` |
| บันทึกจริง + คงอยู่หลังรีสตาร์ท | ✅ | `CategoryFileRepository › survives restart`; e2e รีสตาร์ทเซิร์ฟเวอร์จริง |
| Draft/Published | ✅ | UI test toggle; public `hides draft entries` |
| ยืนยันก่อนลบ | ✅ | UI test + e2e (ยังไม่ลบก่อนกดยืนยัน) |
| ไม่อยู่ใน public build | ✅ | `check-public-build.mjs`: clean |
| ไม่เปิด endpoint สาธารณะ | ✅ | guard tests; e2e 403 เมื่อไม่มี header/ข้าม origin; เข้าจาก IP เครื่อง (ไม่ใช่ loopback) ไม่ได้ |

### ผลทดสอบ (รันจริง 2026-11-30)
- `npm test` → 8 files, **60/60 passed**
- `npm run typecheck` → ผ่าน · `npm run build` → ผ่าน + public build clean
- `npm run check:browser` → ALL PASSED (3 viewports) · `npm run check:admin` → ALL PASSED (ใช้สำเนา data ชั่วคราว)
- `npm audit` → 0 vulnerabilities

### ข้อจำกัด
- ไม่มี authentication (ออกแบบให้ใช้เฉพาะเครื่องตัวเอง) — **ห้ามรันบนเครื่อง/เครือข่ายที่ผู้อื่นเข้าถึงได้**; การใช้งานออนไลน์คือ Phase 4
- หน้าเว็บสาธารณะอ่าน `data/*.json` ตอน build/dev — แก้ใน Admin แล้วต้อง build ใหม่ (dev server รีโหลดเอง)
- เขียนไฟล์แบบ atomic แต่ไม่ล็อกข้าม process (อย่ารัน Admin หลายตัวพร้อมกัน); ไม่มี undo/ประวัติ — ใช้ git หรือ Export เป็น backup
- Admin UI ออกแบบสำหรับ desktop เป็นหลัก (ตารางเลื่อนแนวนอนได้บนจอเล็ก)

## Phase 4 — Production Admin (Supabase)
ขอบเขตที่อนุมัติ: Supabase, **พัฒนาและทดสอบเท่านั้น ไม่ deploy**. Project ใหม่ `AumMondex-Dev` (แยกจากแอปเกม)

### Checklist
- [x] ฐานข้อมูลจริง: Postgres (`entries`, `admin_roles`, `audit_log`, `category_schemas`) — migrations ใน `supabase/migrations`
- [x] Authentication: Supabase Auth (email/password) — รหัสผ่านไม่ถูกเก็บฝั่ง client, ล้างทันทีหลังส่ง
- [x] Session: supabase-js ใน `sessionStorage` (ปิดแท็บ = ออก), auto-refresh, sign-out ล้าง session
- [x] RBAC: viewer / editor / admin บังคับด้วย RLS; UI ซ่อนปุ่มเพื่อ UX เท่านั้น
- [x] Server-side validation: trigger `validate_entry` (mirror ของ TS registry, schema sync จาก registry, parity test)
- [x] Audit log: trigger append-only (insert/update/publish/unpublish/delete + role changes) พร้อม actor
- [x] Backup: `npm run db:backup` (admin login จาก env → `backups/*.json`, import กลับได้) + คำแนะนำ dashboard
- [x] `SupabaseRepository` implements `EntryRepository` เดิม (UI/admin ไม่ต้องรู้ storage); domain error ใหม่ `PermissionError`
- [x] Admin UI เดิม + `AuthGate` (login, role, audit log) — `npm run admin:prod` / `npm run build:admin` → `dist/admin` (มี CSP)
- [x] Security advisor: 0 findings (ย้าย role helper ไป schema `app_private`)

### ผลทดสอบ (รันจริง 2026-11-30)
| ชุด | ผล |
|---|---|
| `npm test` | 62 passed (+7 integration skipped เมื่อไม่มี env) |
| `supabase/tests/rls_test.sql` (บน Dev, rollback) | **33/33 pass** |
| `npm run test:integration` (Dev จริง, 3 role) | **7/7 pass** — RLS, PermissionError, Duplicate/Validation, parity กับ TS validator, audit actor, import ผ่าน RLS |
| `scripts/admin-prod-e2e.mjs` (built bundle + CSP, Dev จริง) | **13/13 pass** — login ผิด/ถูก, role UX, ไม่มีรหัสผ่านใน storage, sign-out, publish/audit/delete, ไม่มี console error |
| `npm run db:backup` | ผ่าน (entries/roles/audit/schemas) |
| typecheck / build / public build clean / audit | ผ่าน / ผ่าน / clean / 0 vulnerabilities |
| Regression: browser-check, admin-e2e (local) | ALL PASSED |

บั๊กที่พบและแก้ระหว่างทดสอบ: audit trigger อ้าง `old.status` บนตาราง `admin_roles` (migration `..._fix_audit_trigger`)

### ตรวจซ้ำ (2026-11-30, clean `npm ci`)
- พบและแก้: **race condition ใน AdminApp** — สลับหมวดเร็วๆ แล้วผลของหมวดก่อนหน้า (ตอบช้า) เขียนทับรายการ → ทิ้งผลจาก request เก่า + regression test (ล้มก่อนแก้ / ผ่านหลังแก้)
- แก้ e2e script: ชื่อรายการไม่ซ้ำต่อรอบ + ลบข้อมูลของรอบนั้นเสมอ (แม้ล้ม)
- ผล: `npm test` (รวม integration) **70/70**, admin-prod e2e **5 รอบติด ALL PASSED**, typecheck/build/public build clean, regression Phase 2–3 ผ่าน
- Advisor: ไม่มีปัญหาฝั่ง DB; เหลือ 1 WARN ฝั่ง Auth = leaked password protection ปิดอยู่ (ตั้งใน dashboard)
- ล้างข้อมูลทดสอบใน AumMondex-Dev แล้ว (ผู้ใช้ทดสอบ/entries/roles/audit = 0; คง category_schemas 4) — ยังไม่มี admin จนกว่าจะรัน `supabase/bootstrap_admin.sql`; รัน integration test ครั้งหน้าต้องสร้างผู้ใช้ทดสอบใหม่

### ข้อจำกัด / ต้องทำก่อนออนไลน์ (ต้องอนุมัติ deploy แยก)
- ตั้งค่าใน dashboard: ปิด public sign-up, leaked-password protection, MFA (แนะนำ), Site URL — ดู `supabase/README.md`
- Free plan ไม่มี backup อัตโนมัติที่ดาวน์โหลดได้ → ตั้ง `db:backup` ตามรอบ หรือ upgrade
- Hosting ต้องส่ง security headers (`frame-ancestors`, HSTS ฯลฯ — ใส่ใน `<meta>` ไม่ได้)
- validation ฝั่ง DB เป็น mirror ของ TS (มี parity test) — แก้ registry แล้วต้อง `db:sync-categories` และเพิ่ม migration ถ้ากติกาเปลี่ยน
- หน้าเว็บสาธารณะยังอ่าน `data/*.json` (สลับเป็น `SupabaseRepository` ได้ที่ `createAppData.ts` จุดเดียว — ยังไม่ทำ)
- ยังไม่มีหน้าจัดการผู้ใช้/role ใน UI (ทำผ่าน SQL `supabase/bootstrap_admin.sql`)

## Deploy (Vercel) — เตรียมแล้ว, รอผู้ใช้เชื่อมใน Vercel dashboard
- `deploy/web/vercel.json` (public) และ `deploy/admin/vercel.json` (admin): build/output + security headers (CSP รวม `frame-ancestors 'none'`, HSTS, nosniff, X-Frame-Options, Referrer-Policy, Permissions-Policy, COOP; admin เพิ่ม `noindex`, `no-store`)
- ทดสอบคำสั่ง build ของทั้งสอง config บนเครื่องแล้ว ผ่าน
- **Public site deployed:** https://aum-mon-dex.vercel.app (Vercel project `aum-mon-dex`, root `deploy/web`, branch นี้ → production; ปิด Vercel login protection) — headers ครบ, browser-check 3 viewports ผ่านบน production
- Supabase Auth (AumMondex-Dev): ปิด sign-up ✅, รหัสผ่าน ≥10 ตัว + a-z/A-Z/0-9 ✅, leaked-password protection ❌ (ต้อง Pro plan)
- Admin: เพิ่มหน้า "ตั้งรหัสผ่าน" สำหรับลิงก์ invite/recovery (+ test)
- **Admin deployed:** https://aum-mon-dex-admin.vercel.app (project `aum-mon-dex-admin`, root `deploy/admin`, env = Supabase URL + publishable key) — CSP/HSTS/noindex ครบ, ล็อกอินผิดถูกปฏิเสธ, ไม่มี console error
- Supabase Site URL + redirect allow-list = โดเมน admin; ส่ง invite ให้เจ้าของแล้ว + ให้ role `admin` (audit บันทึก)

## Data → Supabase (2026-12-01)
- ย้าย `data/*.json` 29 รายการเข้า `public.entries` (ผ่าน validation trigger ครบ: แบด 8, อาหาร 12, หนัง 9)
- หน้าเว็บสาธารณะอ่านจาก Supabase (`VITE_DATA_SOURCE=supabase`, publishable key, RLS → เฉพาะ published) — เลือกที่ `createAppData.ts` จุดเดียว; ค่าเริ่มต้น/tests ยังใช้ `data/*.json`
- **Source of truth = Supabase** (แก้ผ่าน Production Admin). `data/*.json` เป็น seed/fallback; Local Admin (Phase 3) แก้ไฟล์นี้เท่านั้น ไม่ sync กับ Supabase
- CSP หน้าเว็บเพิ่ม `connect-src` ไปยัง Supabase; browser-check (3 viewports) ผ่านกับข้อมูลจาก Supabase

## Deferred
- Backup schedule: เลื่อนไปทำตอนขึ้นระบบจริงแบบเสียเงิน (Pro plan) — ตามที่ผู้ใช้กำหนด 2026-12-01

## UI updates (2026-12-02, ตามคำขอผู้ใช้)
- Filter: bottom sheet บนมือถือ (draft + จำนวนผลล่วงหน้า + ปุ่มใช้ตัวกรอง, ปัดลงเพื่อปิด), chip toggle, slider ช่วงสองหัว
- Theme: พาเลตเปรียบเทียบ 60-30-10 (พื้น #F8FAFC + การ์ดขาว · ตัวอักษร #1E293B/#475569 + เส้น #E2E8F0 · CTA น้ำเงิน #2563EB + เขียว #10B981 สำหรับค่าที่ชนะ), ทรงโค้ง/ปุ่ม pill — ผ่าน design tokens; contrast ทุกคู่ ≥ 4.5:1
- สไตล์ Liquid Glass บนพาเลตนี้: การ์ด/แถบบน/อินพุต/แผงตัวกรอง/แถบเทียบเป็นกระจกฝ้า (`backdrop-filter`), ปุ่ม/chip/อินพุตทรงแคปซูล, พื้นมีแสงน้ำเงิน/เขียวจางๆ ให้กระจกมีมิติ
- แก้บั๊ก build: CSS minifier ตัด `backdrop-filter` (เหลือแต่ `-webkit-`) → Chrome ไม่เบลอ; เขียนเฉพาะ unprefixed ให้ build ใส่ prefix เอง
- Compare: `FieldDefinition.compareBetter` (เช่น ราคา lower = "ถูกที่สุด") → ไฮไลต์ช่องที่ชนะสีเขียว (+ test)
- ตัวเลือกสีธีม 10 แบบ (ปุ่ม "สีธีม" ที่หัวเว็บ) เปลี่ยนเฉพาะ brand-color tokens, จำค่าใน localStorage ต่ออุปกรณ์, ทุกธีมผ่าน WCAG AA (test อัตโนมัติ)
- เอาข้อความอธิบายออกจากหน้าเว็บ (tagline, คำอธิบายหมวด, footer, legend ตารางเทียบ, คำแนะนำใน empty state/สุ่มตัวเลข/ธีม) — ให้ UI สื่อสารเอง; คำอธิบายหมวดยังอยู่ใน registry
- หน้าแรก = การ์ดเลือกหมวด (จาก registry) + ช่องค้นหาหมวดที่หัวเว็บ (ค้นบางส่วนได้, Enter เมื่อเหลือหมวดเดียวจะเปิดเลย) แทนแท็บหมวด; หน้าหมวดมีปุ่ม "หมวดหมู่ทั้งหมด"; `searchCategories` อยู่ใน core (+ tests)

## Import Job (2026-12-02)
- `src/import/`: `ImportSource` (deterministic ids, license), `runImportJob` → `importEntries` (validation เดียวกัน) — **บังคับเป็น draft เสมอ**, ค่าเริ่มต้น dry-run + mode `skip` (ไม่ทับรายการที่คนแก้/เผยแพร่แล้ว)
- แหล่งข้อมูล (CC0): `wikidata-thai-films` → movie (ชื่อไทย, ปี, ความยาว, แนว, ภาษา), `wikidata-thai-dishes` → food (ชื่อไทย, ประเภท=ไทย; ตัดเครื่องปรุง/ซอส) — ฟิลด์อื่นให้ admin เติมก่อนเผยแพร่
- ไม้แบด: ไม่มีแหล่งเปิด → กรอกผ่าน Admin
- รัน: `npm run import` (dry run) · `npm run import -- --apply` (ต้องมี env importer) — ใช้บัญชี importer สิทธิ์ editor (RLS: สร้าง draft ได้อย่างเดียว)
- Dry run จริง: films 120 / dishes 40 ผ่าน validation ทั้งหมด (0 error); tests 3 ชุด
- ค้าง: สร้างบัญชี importer (ระบบความปลอดภัยของ session ไม่อนุญาตให้ใช้ service key สร้างผู้ใช้) → ผู้ใช้สร้างใน dashboard แล้วให้ role editor

## Expansion — Phase 1: Ideas & Activities (2026-12-02)
- ลบหมวดไม้แบดมินตัน/หนัง (โค้ด + data), Wikidata import, Local Admin (`npm run admin`) — **ข้อมูลไม้แบด/หนังใน Supabase จะลบตอนขึ้นเว็บใหม่** (ตามที่ผู้ใช้กำหนด)
- Registry: `kind: 'section'` + `parent` (หมวดหลัก → หมวดย่อย), `roots()`/`children()`; landing page สร้างจาก registry
- Routing: path (`/ideas`, `/ideas-daily?item=<id>`), redirect `#/…` เดิม, Vercel SPA rewrite, `<title>`/meta ต่อหน้า, `sitemap.xml` + `robots.txt` ตอน build
- หมวด 💡 ไอเดียและกิจกรรม: 4 หมวดย่อย (วันนี้ทำอะไรดี / กิจกรรมกับคนอื่น / ไอเดียสร้างสรรค์ / ชาเลนจ์) × 15 รายการ = 60 รายการ เขียนเองทั้งหมด; ตัวกรอง งบ/เวลา/จำนวนคน/ประเภท ตามสเปก; สุ่มแสดงรายละเอียดครบ (คำอธิบาย วิธีเริ่ม เวลา งบ คน อุปกรณ์)
- รายการโปรด + ประวัติการสุ่ม (localStorage ต่ออุปกรณ์, ไม่ส่งขึ้น server), แชร์ (Web Share API / คัดลอกลิงก์), ลิงก์ตรงไปยังรายการ (`?item=`) — ใช้ได้กับทุกหมวด catalog
- หมวดที่ไม่มี `compareFields` จะไม่แสดง UI เปรียบเทียบ
- Supabase (Dev): เพิ่ม `category_schemas` 4 หมวด + entries 60 รายการ (ผ่าน validation trigger) — ไม่กระทบเว็บจริงปัจจุบัน
- Tests: 79 passed; browser-check 3 viewports ผ่าน (รวม landing/หมวดย่อย/อาหาร/สุ่มตัวเลข)

## Expansion — Phase 2: Calculators (2026-12-02)
- โครง: section `calculators` → 4 กลุ่ม (ทั่วไป/การเงิน/วันและเวลา/แปลงหน่วย) → **26 เครื่องมือ** (เครื่องคิดเลขปุ่มกด + 25 spec) สร้างหมวดจาก spec อัตโนมัติ (`src/categories/calculators.ts`)
- Engine: `CalculatorSpec` (inputs + pure `compute` + formula/assumptions/disclaimer) → `CalculatorView` ตัวเดียว (ผลลัพธ์สด, ตรวจค่า, คำนวณ/ล้าง, "สูตรและข้อจำกัด" พับเก็บ); `resolveTool('calc:<id>')`
- เครื่องคิดเลข: parser ปลอดภัย (ไม่ใช้ eval), รองรับคีย์บอร์ด
- การเงินทุกตัวแสดงสมมติฐาน + "ไม่ใช่คำแนะนำการลงทุนหรือสินเชื่อ"; วันที่แบบไทย (พ.ศ.), เงินบาท, หน่วยไทย (วา, ตารางวา/งาน/ไร่, บาททองคำ)
- สูตรทั้งหมด: `docs/FORMULAS.md`
- Tests: 36 สูตร (ค่าปกติ/ขอบเขต/ผิด, ค่าตามตำรา เช่น ค่างวด 100,000 @12% 12 งวด = 8,884.88) + UI 3 ชุด → รวม 118 passed; browser-check 3 viewports (15 routes) ผ่าน
- ข้อจำกัด: วันทำการยังไม่หักวันหยุดนักขัตฤกษ์; ไม่มี DB change (เครื่องมือไม่มี entries)

## Expansion — Phase 3: Health & Fitness (2026-12-02)
- โครง: section `health` → `health-calc` (8 เครื่องมือ) + `fitness-activities` (20 รายการ) + `fitness-moves` (16 ท่า) + `fitness-routine` (tool)
- เครื่องมือสุขภาพใช้ engine `CalculatorSpec` เดิม (`src/calculators/health.ts`, group `health` แยกออกจากหมวดเครื่องคำนวณ): BMI (เกณฑ์เอเชีย + ช่วงน้ำหนักปกติ + ข้อจำกัด), BMR (Mifflin-St Jeor), TDEE (ตัวคูณกิจกรรม 5 ระดับ), น้ำต่อวัน (30–35 มล./กก., ข้อยกเว้นผู้มีโรค), น้ำหนักที่เหมาะสม (BMI 22 + Devine), โซนหัวใจ (Tanaka + Karvonen), แคลอรี (MET, Compendium 2011), ก้าว→ระยะทาง
- Workout Routine: สร้างวงจรตามระดับ/อุปกรณ์/เวลา (5–45 นาที) แบบ deterministic, มีอบอุ่น–คูลดาวน์, ท่าเสี่ยงมีคำเตือน
- Fitness catalog: ตัวกรอง ระดับ/อุปกรณ์/ในบ้าน-นอกบ้าน/ระยะเวลา 5–45 นาที/ประเภท; ทุกรายการมีวิธีปฏิบัติ ระยะเวลา ระดับ อุปกรณ์ ข้อควรระวัง + "หยุดทันทีหากมีอาการผิดปกติ"; ใช้สุ่ม/รายการโปรด/แชร์เดิม — ข้อมูลเขียนเองทั้งหมด
- Safety: ทุกเครื่องมือแสดง disclaimer (ไม่ใช่การวินิจฉัย) + แหล่งอ้างอิงในส่วน "สูตรและข้อจำกัด"; คำนวณในเบราว์เซอร์ทั้งหมด ไม่ส่ง/ไม่เก็บข้อมูลสุขภาพ
- Tests: health 12 ชุด (ค่าตามตำรา/ขอบเขต/ผิด, ข้อมูล fitness ผ่าน registry validation) + UI 1 ชุด → **132 passed**; typecheck/build ผ่าน + public build clean; browser-check 3 viewports (23 routes) ALL PASSED
- Supabase (Dev, อนุมัติแล้ว): เพิ่ม `category_schemas` 11 แถว (health/fitness, ผ่าน `npm run db:sync-categories`) + entries 36 รายการ published (activities 20 / moves 16) ผ่าน validation trigger — ไม่เปลี่ยน schema

## Expansion — Phase 4: Data Architecture & Commercial License (2026-12-02)
- Audit: สถาปัตยกรรมเดิมตรงหลักการอยู่แล้ว (local data → Supabase ผ่าน `EntryRepository`, คำนวณใน TS, หมวดจาก registry) — ไม่ต้องแก้โค้ด runtime
- `docs/DATA_SOURCES.md`: ทะเบียนข้อมูลทุกไฟล์ (เขียนเองทั้งหมด 108 รายการ), แหล่งอ้างอิงสูตร, licenses, แม่แบบบันทึกแหล่งภายนอก
- `npm run check:licenses` (`scripts/check-licenses.mjs`, offline): production deps 12 ตัว MIT/0BSD ✅; dev-only มี MPL-2.0 (build tool, ไม่ ship)
- `tests/phase4-data.test.ts`: (1) โค้ดหน้าเว็บไม่มี fetch/XHR/WebSocket/URL ภายนอก (2) data file ทุกไฟล์ต้องอยู่ใน DATA_SOURCES.md และผ่าน registry validation · CSP `connect-src` จำกัดเฉพาะ Supabase (มีอยู่แล้ว)
- ไม่มีรูปภาพ/ฟอนต์/API ภายนอก, ไม่มีค่าใช้จ่ายเพิ่ม
- Tests: **134 passed**; typecheck/build ผ่าน + public build clean
- Known issue: Supabase Dev ยังมี badminton 8 / movie 9 รายการเก่า (ลบตอนขึ้นเว็บใหม่)

## Expansion — Phase 5: UI/UX & Design System (2026-12-02)
- Audit (ภาพหน้าจอจริง desktop/tablet/mobile ทุก route): ทุกหมวดมี landing page + category cards จาก registry, ค้นหาหมวด, ตัวกรอง (sidebar / bottom sheet มือถือ), empty state, loading skeleton, ปุ่มกลับไปหมวดแม่ — ใช้ design system เดิมทั้งหมด ไม่เพิ่ม animation
- เติมส่วนที่ขาด:
  - หน้า 404 (`/<ไม่มีหมวดนี้>`) แทนการเด้งกลับหน้าแรกเงียบๆ + `<title>` "ไม่พบหน้านี้" + ปุ่มกลับหน้าแรก
  - Error state โหลดข้อมูลไม่สำเร็จมีปุ่ม "ลองใหม่"
  - `ErrorBoundary` ต่อหน้า — render error ไม่ทำให้ทั้งแอปล่ม (header/ค้นหายังใช้ได้), reset เมื่อเปลี่ยนหน้า
  - ไอคอน `home` ใน design system
- Tests: **135 passed** (+404, +retry); typecheck/build ผ่าน + public build clean; browser-check 3 viewports (24 routes รวม 404) ALL PASSED

## Expansion — Phase 6: Testing & QA (2026-12-03)
- เพิ่ม `tests/phase6-qa.test.ts`: id ไม่ซ้ำทั้งระบบ, ชื่อไม่ซ้ำในหมวด, ทุก catalog มีข้อมูล, ทุก tool ผูกกับ spec ได้, id หมวด URL-safe + parent เป็น section, **การสุ่มไม่หลุดเงื่อนไข** (ทุกตัวกรอง multiselect × ทุกตัวเลือก × ทุก catalog)
- เพิ่ม `npm run check:qa` (`scripts/qa-crawl.mjs`): ไล่ทุก URL ใน sitemap (52) × desktop/mobile — ต้องมี h1 (ไม่ใช่ 404/error), ไม่มี console error, ไม่ล้นแนวนอน, **ไม่มี request ไป host อื่น**, ลิงก์ภายในทุกอันอยู่ใน sitemap (51 ลิงก์), กดสุ่ม/คำนวณ/ล้างข้อมูลได้จริง
- ผลรันจริง:
  | ตรวจ | ผล |
  |---|---|
  | `npm test` | **146 passed** (14 files; integration 7 skipped — ไม่มี env `SUPABASE_IT_*` ใน session) |
  | `npm run typecheck` / `npm run build` | ผ่าน + public build clean |
  | `npm run check:qa` | ALL PASSED (104 page loads, 0 broken links, 0 third-party requests) |
  | `npm run check:browser` (regression: สุ่มอาหาร, ตัวกรอง, เทียบ, สุ่มตัวเลข, คีย์บอร์ด) | ALL PASSED 3 viewports |
  | `npm run check:licenses` / `npm audit` | OK / 0 vulnerabilities |
  | Supabase security advisor | 1 WARN: Leaked Password Protection ปิดอยู่ (ตั้งค่าใน Dashboard → Auth; ต้องใช้ Pro plan) |
- Regression: สุ่มตัวเลข, สุ่มเมนูอาหาร, routing เดิม (รวม `#/` legacy), navigation, responsive — ผ่าน (UI tests + browser-check)
- 2026-12-03: ลบข้อมูลเก่าใน Supabase Dev ตามที่ผู้ใช้อนุมัติ — entries badminton 8 + movie 9 และ `category_schemas` 2 แถว (คงเหลือ 108 รายการ ตรงกับ `data/*.json`)
- Known issues: วันทำการไม่หักวันหยุดนักขัตฤกษ์; integration test ต้องรันในเครื่องที่มี env

## Expansion — Phase 7: Documentation & Handoff (2026-12-03)
- เขียนใหม่ `README.md` (สารบัญเอกสาร); เพิ่ม `docs/FEATURES.md`, `docs/DATA_STRUCTURE.md`, `docs/TESTING.md`, `docs/DEPLOYMENT.md`; ใช้ของเดิม `ARCHITECTURE.md`, `FORMULAS.md`, `DATA_SOURCES.md`
- ผลรันจริง: `npm test` 146 passed (7 integration skipped — ไม่มี env), typecheck ผ่าน, build ผ่าน, ลิงก์ในเอกสารไม่เสีย

### สถานะรวม
| Phase | สถานะ |
|---|---|
| 0 Audit · 1 Ideas · 2 Calculators · 3 Health · 4 Data/License · 5 UI/UX · 6 QA · 7 Docs | ✅ เสร็จ |
| Production Supabase project แยกจาก Dev | ⏳ ยังไม่เริ่ม (ต้องอนุมัติ) |
| Merge branch → `main` (auto-deploy Vercel) | ⏳ ยังไม่เริ่ม (ต้องอนุมัติ) |

### Known issues
- วันหยุดนักขัตฤกษ์มีข้อมูลถึงปี 2570 — ต้องอัปเดต `src/calculators/thaiHolidays.ts` ทุกปีเมื่อ ธปท. ประกาศ
- Leaked-password protection ปิดอยู่ (ต้อง Pro plan); ไม่มี backup อัตโนมัติ (Free plan)
- Integration test ต้องรันในเครื่องที่มี env `SUPABASE_IT_*`
- Local Admin แก้ `data/*.json` เท่านั้น ไม่ sync กับ Supabase

### Future improvements
- เพิ่มข้อมูล (อาหาร/ไอเดีย) ผ่าน Production Admin; รูปภาพประกอบ (ต้องตรวจลิขสิทธิ์)
- บันทึกรายการโปรด/ประวัติการสุ่ม (localStorage)
- MFA สำหรับ admin, backup schedule, monitoring
- 2026-12-03: merge → `main` (5493f35) แล้ว Vercel auto-deploy สำเร็จทั้ง public/admin (HTTP 200, security headers ครบ, หน้า calc-unit-time แสดง "แปลงหน่วยเวลา", ข้อมูลจาก Supabase, 0 console error)

## Free-plan hardening: MFA + Backup (2026-12-03)
- **MFA (TOTP):** `admin/src/supabase/MfaGate.tsx` — หลังล็อกอิน ถ้า session ยังไม่ aal2 → ครั้งแรกให้สแกน QR (enroll) ครั้งต่อไปกรอกรหัส 6 หลัก; ล้าง factor ที่ค้าง unverified อัตโนมัติ (+ `MfaGate.test.tsx` 2 tests)
- **บังคับที่ฐานข้อมูล:** `supabase/migrations/20261203000000_require_mfa.sql` — `role_level()` = 0 ถ้า JWT ไม่ใช่ aal2 (**apply บน Supabase Dev แล้ว 2026-12-03** หลังยืนยันว่า admin มี TOTP verified แล้ว; ตรวจ: admin aal1 → level 0, audit 0 แถว, เห็นเฉพาะ published; aal2 → level 3; security advisor ไม่มีเตือนใหม่); `rls_test.sql` เพิ่ม 3 checks สำหรับ aal1
- ทดสอบ migration บน Supabase Dev ใน transaction ที่ rollback: 34/36 ผ่าน (รวม 3 checks aal1); 2 ที่ไม่ผ่าน ("cannot remove last admin", "admin grants role") เกิดจาก Dev มี admin จริงอยู่แล้ว ทำให้ test admin ไม่ใช่ admin คนสุดท้าย — ไม่เกี่ยวกับ MFA
- **Backup:** `.github/workflows/db-backup.yml` รันทุกวัน 02:17 (ไทย) + กดรันเองได้ → `npm run db:backup` → เข้ารหัส AES-256 (openssl, pbkdf2 600k) → artifact เก็บ 30 วัน (repo เป็น public จึงห้ามอัปโหลด plaintext); `db-backup.mjs` รองรับ TOTP (`AUMMONDEX_ADMIN_TOTP_SECRET`, ทดสอบกับ RFC 6238 test vectors ผ่าน)
- ต้องตั้ง GitHub Secrets: `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `AUMMONDEX_ADMIN_EMAIL`, `AUMMONDEX_ADMIN_PASSWORD`, `AUMMONDEX_ADMIN_TOTP_SECRET`, `BACKUP_PASSPHRASE` (แนะนำบัญชี admin แยกสำหรับ backup)
- 2026-12-03: ตั้ง GitHub Secrets ครบ + MFA ใหม่ของ admin; รัน `db-backup` ครั้งแรกสำเร็จ (run 47024286603: backup → encrypt → artifact 310 KB, หมดอายุ 2027-01-02) — ตารางอัตโนมัติทุกวัน 02:17 น.

## วันหยุดนักขัตฤกษ์ไทยในเครื่องคำนวณวันทำการ (2026-12-03)
- ข้อมูล: วันหยุดสถาบันการเงิน ธปท. ปี 2567–2570 (77 วัน รวมวันชดเชย/วันหยุดพิเศษ) → `src/calculators/thaiHolidays.ts` (ฝังในโค้ด ไม่เรียก API); บันทึกแหล่งใน `DATA_SOURCES.md`
- `calc-days-between`: วันทำการหักวันหยุด + แสดงจำนวนวันหยุดที่หัก · `calc-due-date` (วันทำการ): ข้ามวันหยุดและแสดงรายการที่ข้าม · ปีที่ไม่มีข้อมูล → หมายเหตุ
- ผลรันจริง: `npm test` 151 passed (7 integration skipped), typecheck/build ผ่าน; เทสใหม่: เม.ย. 2569 = 18 วันทำการ (หัก 4), 29 พ.ค. 2569 + 1 วันทำการ = อังคาร 2 มิ.ย. (ข้ามชดเชยวิสาขบูชา), ปี 2573 แสดงหมายเหตุ

## รายการโปรดหน้าแรก + เพิ่มข้อมูล (2026-12-03)
- รายการโปรด/ประวัติการสุ่มต่อหมวดมีอยู่แล้ว (localStorage); เพิ่ม `FavoritesStrip` ที่หน้าแรก — รวมรายการโปรดทุกหมวด ลิงก์ `/<หมวด>?item=` (ไม่แสดงถ้าไม่มี) + 2 UI tests
- ข้อมูล: อาหาร 12 → 30, ไอเดีย 15 → 20 ต่อหมวด (เขียนเอง) ทั้ง `data/*.json` และ Supabase Dev (insert 38 รายการผ่าน validation trigger; รวม 146)
- ผลรันจริง: `npm test` 152 passed (7 integration skipped), typecheck/build ผ่าน, licenses OK; ปรับเทสกรอง "ญี่ปุ่น" 2 → 4 รายการตามข้อมูลใหม่
- 2026-12-03: merge → `main` (971cac2) แล้ว Vercel deploy สำเร็จ — ตรวจบน production: อาหาร 30 รายการ (จาก Supabase), รายการโปรดหน้าแรกทำงาน, bundle มีวันหยุด ธปท., 0 console error

## Monitoring (2026-12-03, ฟรี)
- `scripts/health-check.mjs` (`npm run check:health`, ไม่มี dependency): public site + deep link + sitemap (≥10 URL) + admin (HTTP 200 + security headers), Supabase มี published ≥ 100, anon มองไม่เห็น draft (ตรวจ RLS), ทุกข้อ < 5 วินาที
- `.github/workflows/health-check.yml`: ทุก 30 นาที (retry 1 ครั้งกันแจ้งเตือนหลอก) — ล้มเหลว → GitHub ส่งอีเมลแจ้งเจ้าของ; ใช้ secrets เดิม (publishable key)
- ไม่เพิ่ม tracking/analytics ในเว็บ (คง CSP 0 third-party)
- ผลรันจริงกับ production: ALL OK (6/6, Supabase 146 published); ทดสอบกรณีล้มเหลว (MIN_ENTRIES=1000, URL ผิด) → แจ้ง FAILED ถูกต้อง
- merge → `main` (3883528); GitHub Actions รัน health-check ครั้งแรกสำเร็จ (run 47028734583: ALL OK 6/6) — รันอัตโนมัติทุก 30 นาที

## Production database (2026-12-03)
- ผู้ใช้เลือก "ทาง B": ใช้ `prilbkomcgeyiimwhtdm` (AumMondex-Dev) เป็น production — แผนฟรีมี 2 project แล้ว (AumMon-Dev + AumMondex-Dev)
- อัปเดต `CLAUDE.md`, `supabase/README.md`, `docs/DEPLOYMENT.md`: ขั้นตอนบังคับก่อนแก้ฐานข้อมูล (อนุมัติ → ทดสอบ rollback + rls_test → backup → apply → health-check)
- ไม่มีการเปลี่ยน schema/ข้อมูลในขั้นนี้
