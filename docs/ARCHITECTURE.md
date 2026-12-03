# AumMondex — Architecture

```
Supabase (production) / data/*.json (seed, tests) ──► Repository (EntryRepository) ──► services ──► web UI
                                     ▲
              CategoryRegistry (schema, filters, display, validation) — single source of truth
```

## Layers
| Layer | Path | หน้าที่ | รู้จัก storage? |
|---|---|---|---|
| Domain | `src/domain` | types, errors | ไม่ |
| Registry | `src/registry` | `CategoryRegistry` + validation ของ entry และนิยามหมวด | ไม่ |
| Categories | `src/categories` | นิยามหมวดของแอป (`appCategories`) | ไม่ |
| Repository | `src/repository` | `EntryRepository` interface + `BaseRepository` (validation/CRUD) | เฉพาะ implementation |
| Services | `src/services` | `applyFilters`, `sortEntries`, `compareEntries`, `pickRandom`, `cryptoRng`, `generateNumbers` | ไม่ |
| Web UI | `web/src` | React; อ่านทุกอย่างผ่าน `DataProvider` (registry + repository) | ไม่ |

## Repository implementations
- `SupabaseRepository` — browser/Node, PostgREST + RLS (production: public site อ่าน published, Admin อ่าน/เขียนตาม role)
- `StaticRepository` — browser, read-only, seed จาก `data/*.json` (ค่าเริ่มต้นตอน dev/tests; validate ทุก entry ตอนโหลด)
- `LocalFileRepository` / `CategoryFileRepository` — Node, ไฟล์ JSON (ใช้ใน tests/สคริปต์; `data/*.json` รูปแบบ `{ version: 1, entries }`)
- `InMemoryRepository` — tests
- `src/browser.ts` — entry ฝั่ง browser (ไม่รวม implementation ที่ใช้ Node `fs`)
- เลือก implementation ที่ `web/src/app/createAppData.ts` จุดเดียว (`VITE_DATA_SOURCE=supabase` บน production)
- Public site ใช้ `@supabase/postgrest-js` (อ่านอย่างเดียว) ห่อด้วย `LazyRepository` → โหลดเมื่อเปิดหมวดที่มีข้อมูลครั้งแรก; Admin ใช้ `supabase-js` เต็มชุด (Auth/MFA)
- เครื่องมือ (`toolRegistry`) โหลดแบบ `React.lazy` ทีละโมดูล; QR (`src/services/qr.ts`) ไม่อยู่ใน barrel ของ core

## Extension points
- **หมวดใหม่ (catalog):** เพิ่ม `CategoryDefinition` ใน `src/categories/` + `data/<id>.json` → UI แสดง nav/filter/card/compare อัตโนมัติ
- **เครื่องมือ (kind: `tool`):** หมวดระบุ `toolId` → UI resolve ผ่าน `web/src/features/tools/toolRegistry.ts`
- **การ์ดเฉพาะหมวด:** ลงทะเบียนใน `cardRenderers` (`SpecCard.tsx`); ไม่มีจะใช้ `DefaultSpecCard`
- Core components ห้าม branch ด้วย category id (มี test ตรวจ)

## Filter semantics
- AND ระหว่างฟิลเตอร์, OR ภายใน multiselect (`mode: 'any'`), ค่าว่างถูกตัดทิ้งก่อนเรียก service
- ชนิด: `search`, `select`, `multiselect` (checkbox group), `range`, `boolean` (checkbox)

## แผนอนาคต: Import Jobs (ยังไม่พัฒนา — ต้องอนุมัติแยก)
`ImportSource (fetch + map → NewEntry[]) ──► importEntries (dry-run → confirm) ──► EntryRepository` — entry ใหม่เป็น `draft`, เก็บ provenance (ต้องเพิ่มฟิลด์ = schema change), รันฝั่ง Node/CI เท่านั้น, เคารพ license ของแหล่งข้อมูล

## Admin (Supabase)
```
admin/src/supabase/AuthGate → SupabaseAdminApi → SupabaseRepository (EntryRepository) → PostgREST
                                                         Postgres: RLS (role) · trigger validate_entry · trigger audit_write
```
- Single source of truth ยังเป็น TS registry → `scripts/db-sync-categories.mjs` → `category_schemas`; `validate_entry` (plpgsql) mirror กติกา + parity test
- Role helper อยู่ใน schema `app_private` (ไม่ถูกเปิดผ่าน API)
- Client ใช้ publishable key เท่านั้น; session ใน sessionStorage
- MFA (TOTP) บังคับ: `MfaGate` ฝั่ง UI + `app_private.role_level()` คืน 0 ถ้า JWT ไม่ใช่ `aal2`
- Import/Export ใน Admin ใช้ `importEntries`/`exportEntries` (dry-run → confirm)

## Operations
- Backup: `.github/workflows/db-backup.yml` รายวัน → artifact เข้ารหัส AES-256 (30 วัน)
- Monitoring: `.github/workflows/health-check.yml` ทุก 30 นาที (`scripts/health-check.mjs`)
- Hosting: Vercel 2 project (`deploy/web`, `deploy/admin`) deploy อัตโนมัติจาก `main`
