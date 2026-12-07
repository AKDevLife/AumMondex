# Deployment

Hosting = Cloudflare Pages (Vercel ยังเปิดอยู่ช่วงย้าย) — รายละเอียด: [`deploy/README.md`](../deploy/README.md) · Supabase: [`supabase/README.md`](../supabase/README.md)

## สภาพปัจจุบัน
| | URL | Cloudflare build (Vercel root) | Env (+ `NODE_VERSION=22`) |
|---|---|---|---|
| Public | https://aummondex.pages.dev | `npm run build:cf` → `dist/web` (`deploy/web`) | `VITE_DATA_SOURCE=supabase`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` |
| Admin | https://aummondex-admin.pages.dev | `npm run build:cf-admin` → `dist/admin` (`deploy/admin`) | `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` |

Supabase: AumMondex-Dev (`prilbkomcgeyiimwhtdm`) = **production** (ไม่มี project แยก). **ห้ามใช้ service-role key ใน frontend**

## ขั้นตอน release
1. ผ่าน [TESTING.md](TESTING.md) ส่วนอัตโนมัติ
2. ถ้ามีหมวดใหม่: `npm run db:sync-categories` → รัน `supabase/seed/category_schemas.sql` → เพิ่ม entries (Production Admin หรือ SQL)
3. Merge เข้า `main` (Production Branch) → Cloudflare Pages build อัตโนมัติ
4. ตรวจหลัง deploy:
   ```bash
   curl -sI https://aummondex.pages.dev/ | grep -iE 'content-security|strict-transport|x-frame|x-content-type'
   ```
5. `npm run check:health` — และ workflow `health-check` รันอัตโนมัติทุก 30 นาที (ล้มเหลว → อีเมล)

## Migration
เพิ่มไฟล์ใหม่ใน `supabase/migrations/` (timestamp) — ห้ามแก้ไฟล์เดิม · ต้องอธิบายและได้รับอนุมัติก่อน apply

## Production database (ตัดสินใจ 2026-12-03)
ใช้ `prilbkomcgeyiimwhtdm` เป็น production เลย เพราะแผนฟรีมีได้ 2 project (อีกอันคือ AumMon-Dev ของโปรเจกต์อื่น)
- ทำแล้ว: ปิด sign-up, รหัสผ่าน ≥10 ตัว, MFA บังคับที่ RLS, backup เข้ารหัสรายวัน, health-check ทุก 30 นาที
- ขั้นตอนแก้ฐานข้อมูล: อนุมัติ → ทดสอบใน `begin … rollback` + `rls_test.sql` → รัน workflow `db-backup` → apply → `npm run check:health`
- ยังต้องใช้ Pro: leaked-password protection, PITR/daily backup ของ Supabase, project staging แยก
- (ทางเลือก) เปลี่ยนชื่อ project เป็น AumMondex ใน Supabase Dashboard → Project Settings → General — ไม่กระทบ URL/key
