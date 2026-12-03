# Deployment

รายละเอียด Vercel: [`deploy/README.md`](../deploy/README.md) · Supabase: [`supabase/README.md`](../supabase/README.md)

## สภาพปัจจุบัน
| | URL | Vercel root | Env |
|---|---|---|---|
| Public | https://aum-mon-dex.vercel.app | `deploy/web` | `VITE_DATA_SOURCE=supabase`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` |
| Admin | https://aum-mon-dex-admin.vercel.app | `deploy/admin` | `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` |

Supabase: AumMondex-Dev (`prilbkomcgeyiimwhtdm`). **ห้ามใช้ service-role key ใน frontend**

## ขั้นตอน release
1. ผ่าน [TESTING.md](TESTING.md) ส่วนอัตโนมัติ
2. ถ้ามีหมวดใหม่: `npm run db:sync-categories` → รัน `supabase/seed/category_schemas.sql` → เพิ่ม entries (Production Admin หรือ SQL)
3. Merge เข้า `main` (Vercel Production Branch) → Vercel build อัตโนมัติ
4. ตรวจหลัง deploy:
   ```bash
   curl -sI https://aum-mon-dex.vercel.app/ | grep -iE 'content-security|strict-transport|x-frame|x-content-type'
   ```
5. `npm run check:health` — และ workflow `health-check` รันอัตโนมัติทุก 30 นาที (ล้มเหลว → อีเมล)

## Migration
เพิ่มไฟล์ใหม่ใน `supabase/migrations/` (timestamp) — ห้ามแก้ไฟล์เดิม · ต้องอธิบายและได้รับอนุมัติก่อน apply

## ก่อนเปิดใช้จริง (production)
- สร้าง Supabase project production แยกจาก Dev, apply migrations ตามลำดับ, seed, `bootstrap_admin.sql`
- Auth: ปิด sign-up, leaked-password protection (Pro), MFA สำหรับ admin, Site URL = โดเมน admin
- Backup: `npm run db:backup` ตามรอบ หรือ Pro plan (daily/PITR)
