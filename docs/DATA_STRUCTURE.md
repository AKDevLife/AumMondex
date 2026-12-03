# Data Structure

## หมวด (CategoryRegistry) — `src/categories/*.ts`
| kind | ความหมาย | ฟิลด์สำคัญ |
|---|---|---|
| `section` | กลุ่มเมนู ไม่มีข้อมูล | `id`, `name`, `parent?` |
| `catalog` (ค่าเริ่มต้น) | รายการข้อมูลที่กรอง/สุ่ม/เทียบได้ | `fields[]`, `filters[]`, `display` |
| `tool` | เครื่องมือ | `toolId` (`calc:<specId>` → CalculatorSpec, หรือ id ใน `toolRegistry.ts`) |

`parent` ต้องเป็น section · id ต้อง URL-safe (`[a-z0-9-]`) · ห้าม hardcode หมวดใน UI

## Entry
```jsonc
{ "id": "krapao",            // ^[a-z0-9][a-z0-9_-]{0,127}$
  "categoryId": "food",
  "status": "published",     // draft | published
  "fields": { ... },         // ตาม fields ของหมวด (validate โดย registry และ DB trigger)
  "createdAt": "...", "updatedAt": "..." }
```
ไฟล์ `data/<category>.json` = `{ "version": 1, "entries": [...] }` (seed/fallback)

## ฟิลด์ต่อ catalog
| หมวด | ฟิลด์ |
|---|---|
| `ideas-*` | name, summary, steps, equipment, topic, budget, duration, people |
| `food` | name, cuisine, meal, spice, budget, diet, vegetarian, description |
| `fitness-activities`, `fitness-moves` | name, summary, steps, caution, equipment, topic, level, gear, place, duration |

## Supabase (`supabase/migrations`)
| ตาราง | หน้าที่ |
|---|---|
| `category_schemas` | id, kind, fields (generate จาก TS: `npm run db:sync-categories`) |
| `entries` | id, category_id → category_schemas, status, fields jsonb, created/updated by/at; validation trigger |
| `admin_roles` | user_id, role (viewer/editor/admin) |
| `audit_log` | append-only, เขียนด้วย trigger |

สิทธิ์ทั้งหมดอยู่ใน RLS (ดู `supabase/README.md`) · anon อ่านได้เฉพาะ `published`

## CalculatorSpec — `src/calculators/types.ts`
`id`, `group`, `inputs[]`, `compute(values) → results` (pure), `formula`, `assumptions[]`, `disclaimer?` — UI เดียว (`CalculatorView`) render ทุก spec
