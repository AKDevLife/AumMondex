# AumMondex — Architecture

```
data/*.json ──► Repository (EntryRepository) ──► services (filter/compare/random) ──► web UI
                      ▲                                   ▲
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
- `LocalFileRepository` — Node, JSON ไฟล์ (atomic write) → ใช้กับ Admin ภายในเครื่อง (Phase 3)
- `src/browser.ts` — entry ฝั่ง browser (ไม่รวม `LocalFileRepository`)
- `StaticRepository` — browser, read-only, seed จาก `data/*.json` (validate ทุก entry ตอนโหลด)
- `InMemoryRepository` — tests
- อนาคต: `ApiRepository` / `DatabaseRepository` implement `EntryRepository` แล้วสลับที่ `web/src/app/createAppData.ts` จุดเดียว

ไฟล์ `data/*.json` ใช้รูปแบบ `{ version: 1, entries: Entry[] }` เดียวกับ `LocalFileRepository`

## Extension points
- **หมวดใหม่ (catalog):** เพิ่ม `CategoryDefinition` ใน `src/categories/` + `data/<id>.json` → UI แสดง nav/filter/card/compare อัตโนมัติ
- **เครื่องมือ (kind: `tool`):** หมวดระบุ `toolId` → UI resolve ผ่าน `web/src/features/tools/toolRegistry.ts`
- **การ์ดเฉพาะหมวด:** ลงทะเบียนใน `cardRenderers` (`SpecCard.tsx`); ไม่มีจะใช้ `DefaultSpecCard`
- Core components ห้าม branch ด้วย category id (มี test ตรวจ)

## Filter semantics
- AND ระหว่างฟิลเตอร์, OR ภายใน multiselect (`mode: 'any'`), ค่าว่างถูกตัดทิ้งก่อนเรียก service
- ชนิด: `search`, `select`, `multiselect` (checkbox group), `range`, `boolean` (checkbox)

## แผนอนาคต: Import Jobs (ดึงข้อมูลจาก API / Open Data)
ยังไม่พัฒนา — ต้องอนุมัติแยก ออกแบบให้ต่อเข้าได้โดยไม่แก้ UI:
```
ImportSource (fetch + map → NewEntry[])  ──►  Importer  ──►  EntryRepository.create/update (validation เดียวกัน)
```
- `ImportSource` ต่อแหล่ง: `{ id, categoryId, fetch(): Promise<RawRecord[]>, map(raw): NewEntry }`
- Importer: upsert ตาม id ที่ derive แบบ deterministic (เช่น `<source>-<externalId>`), entry ใหม่เป็น `draft` ให้ตรวจก่อน publish, รายงาน created/updated/rejected (ValidationError)
- เก็บ provenance (source, url, license, fetchedAt) — ต้องเพิ่มฟิลด์ใน domain (schema change → ขออนุมัติก่อน)
- รันเป็น job ฝั่ง Node/CI เท่านั้น ไม่รันใน browser; เคารพ license/ToS ของแหล่งข้อมูล
