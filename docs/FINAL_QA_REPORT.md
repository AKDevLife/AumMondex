# Final QA Report — App-like Web App (2026-12-09)

แผน: `docs/APP_LIKE_PLAN.md` · ประวัติ: `CHANGELOG.md` · รอบก่อนหน้า (Minimal Utility, 2026-12-08) ดู git history ของไฟล์นี้

## ผลทดสอบอัตโนมัติ
| ตรวจ | ผล |
|---|---|
| `npm run typecheck` | ผ่าน |
| `npm test` | 262 passed · 7 skipped (integration ต้องมี env) — เพิ่ม 10 เทสในรอบนี้ (bottom nav/active state, VIP lock รายการโปรด, ชื่อ route ไม่ชน registry, ซ่อน nav ตอนพิมพ์, header มือถือ/← /🔍, ☆ บนแถบบน, /settings, ⚙ มือถือ → /settings) |
| `npm run build` + `check-public-build` | ผ่าน · JS หลัก 419.8 kB (gzip 126.3) เทียบก่อน Phase 2 414.5 kB (+5.3 kB) · หน้าใหม่แยก chunk `AppPages` 3.9 kB |
| `npm run check:responsive` | ALL PASSED — 375/390/430/768/1024/1440 × 15 หน้า: ไม่ล้นแนวนอน, ไม่มี console error, header ≤ 120px, bottom nav แสดงเฉพาะ < 768 และไม่บังท้ายหน้า |
| `npm run check:qa` | ALL PASSED (34 routes × desktop/mobile, กดปุ่มหลักทุกหน้า) |
| `npm run check:browser` | ALL PASSED |
| `check:licenses` / `npm audit` | OK / 0 vulnerabilities |
| `check:health` (production, 2026-12-09) | ALL OK 9/9 — รวม Supabase: 733 published, 0 drafts visible to anon (ใช้ publishable key สาธารณะผ่าน env ชั่วคราว ไม่เขียนไฟล์) |

## ตรวจเพิ่ม
- Accessibility (ถาวรแล้ว: `npm run check:a11y`, 42 หน้า × 390/1440): ปุ่ม/ลิงก์/ช่องกรอกมีชื่อครบ, h1 หน้าละ 1, ไม่มี id ซ้ำ, ไม่มีรูปไร้ alt — พบปุ่ม ♡ ในการ์ดอาหารบน desktop ถูกบีบเหลือ 32px → แก้ (`flex-shrink: 0`)
- Keyboard (desktop): Tab → ข้ามไปเนื้อหา → โลโก้ → เมนู → ค้นหา → VIP → ความคิดเห็น; `/` โฟกัสค้นหา, ↓ ไปผลลัพธ์, Enter เปิดเครื่องมือ
- ย้อนกลับคืนตำแหน่งเลื่อน (500 → เปิดเครื่องมือ → Back → 500)
- Dark mode: หน้าแรก/ตั้งค่า/เครื่องคำนวณ (390) และลูกเต๋า (1440) สีสอดคล้องกันทุกส่วน
- สิทธิ์ VIP: ไม่ใช่ VIP → รายการโปรดล็อก, ☆ เป็นลิงก์ VIP, สีที่ล็อกกดแล้วไม่เปลี่ยน; โปรโมชั่น favorites → แท็บโปรดใช้ได้

## ไฟล์ที่แก้ (Phase 2–6)
- ใหม่: `web/src/app/Nav.tsx` (+css), `web/src/features/more/AppPages.tsx` (+css)
- Shell/route: `app/App.tsx`, `app/App.module.css`, `app/useRoute.ts`, `web/index.html`
- UI กลาง: `ui/ToolCard.*`, `ui/Breadcrumb.module.css`, `ui/Icon.tsx`, `ui/Toast.module.css`, `styles/tokens.css`, `styles/base.css`
- Feature: `home/HomeView.*`, `home/QuickLinks.tsx`, `home/FavoritesStrip.tsx`, `catalog/CatalogView.*`, `catalog/CompareToolbar.module.css`, `catalog/SpecCard.*`, `tools/RandomTools.*`, `tools/NumberRandomizer.*`, `tools/ScoreCounter.module.css`, `feedback/FeedbackButton.tsx`, `theme/ThemePicker.*`, `app/AppRefresh.module.css`
- QA: `scripts/responsive-check.mjs`, `scripts/qa-crawl.mjs`, `web/src/App.test.tsx`
- ไม่แตะ: `src/` business logic/registry/repository, `admin/`, `supabase/`, ระบบ VIP

## ปัญหาที่ยังเหลือ
- ~~Tablet header 2 แถว~~ แก้แล้ว (แถวเดียวทุกความกว้าง ≥768)
- แถบบนมือถือ: ชื่อหน้าซ้ำกับ h1 ในหน้า (ตั้งใจ — แถบบนเป็นตัวบอกตำแหน่งเมื่อเลื่อนลง)
- ~~ข้อมูล 759 → 733~~ ตรวจ audit_log แล้ว: ลบ `fitness-moves` 26 แถวโดยตั้งใจ 2026-12-08 (หลัง db-backup, ตามบันทึกใน PROJECT_STATUS) ไม่ใช่บั๊ก · หมวดอื่นตรงกับ `data/*.json` · เหลือ export `fitnessMoves` ใน `src/categories/fitness.ts` ที่ไม่มีใครใช้ (dead code, ไม่กระทบผู้ใช้)
- ~~เทส scroll restore ชั่วคราว~~ เป็นเทสถาวรแล้ว: `web/src/app/useRoute.test.tsx` (npm test) + `check:browser` (3 อุปกรณ์จริง)
