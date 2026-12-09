# AumMondex — Project Status

อัปเดตล่าสุด: 2026-12-09 · ประวัติรายละเอียดของแต่ละ Phase ดูได้จาก `git log` (เอกสารนี้เก็บเฉพาะสถานะปัจจุบัน)

## สถานะ
| งาน | สถานะ |
|---|---|
| **Final Audit ก่อนเปิดใช้งานจริง (2026-12-09)** บน production: Critical 0 · High 0 · Medium 1 (แก้แล้ว) · Low 8 (แก้ 6, ตั้งใจไว้ 2) → **พร้อมเปิดใช้งาน** — ดู `docs/FINAL_AUDIT_REPORT.md` · แก้แล้ว: หารบิลแยกรายการมีช่องค่าบริการ %/VAT % · URL Supabase ไม่มี `//` · หน้า 404 เป็น noindex · `check:qa` ตรวจ production ได้ · ปุ่มดาวใช้ token · ตัวอักษร bottom nav 12px · ปิด Vercel auto-deploy · เทสถาวรใหม่: `check:a11y`, scroll restore (`useRoute.test.tsx` + `check:browser`) | ✅ |
| App-like Web App Phase 1–6: Bottom Navigation มือถือ (หน้าแรก/หมวดหมู่/รายการโปรด/เพิ่มเติม) · เมนูใน header บน desktop · `/categories` `/favorites` `/more` `/settings` · แถบบน ← ชื่อ ☆ 🔍 · ค้นหาในหน้าแรก · grid ไอคอนหมวด · คืนตำแหน่งเลื่อนเมื่อย้อนกลับ · safe area — ดู `docs/APP_LIKE_PLAN.md`, `docs/FINAL_QA_REPORT.md` | ✅ |
| UI/UX Refinement (Minimal Utility) Phase 1–5: design system · พื้นเรียบไม่มี glass · ค้นหาด้วยคีย์บอร์ด/ชื่อหมวด · ToolCard/Breadcrumb · ยืนยันก่อนรีเซ็ต · Settings 3 กลุ่ม+ค่าเริ่มต้น · `check:responsive` — ดู `CHANGELOG.md`, `docs/FINAL_QA_REPORT.md` | ✅ |
| เปิดในแอปโซเชียล (Instagram/Facebook/Messenger/Threads/LINE/TikTok/X): แถบ "เปิดใน Safari/Chrome เพื่อแชร์และติดตั้งได้เต็มที่" + คัดลอกลิงก์ · ปุ่มติดตั้งพาไปเบราว์เซอร์จริง (LINE/Android เปิดอัตโนมัติ · iOS ลอง Safari แล้วแสดงวิธีทำ) | ✅ |
| ส่งความคิดเห็น: ปุ่มไอคอน 💬 ข้างตั้งค่า (desktop) / แท็บ "เพิ่มเติม" (มือถือ) → ฟอร์ม (หัวข้อ/รายละเอียด/ติดต่อกลับ, แนบหน้าอัตโนมัติ) → Admin แท็บ "ความคิดเห็น" + การ์ดบน Dashboard (สถานะ ใหม่/กำลังทำ/เสร็จ/ไม่ดำเนินการ + โน้ตภายใน) · จำกัด 10 ครั้ง/IP/วัน (เวลาไทย) + เพดานรวม 500/วัน ที่ฐานข้อมูล · ไม่เก็บ IP (เก็บ SHA-256 ผสม pepper+วันที่) · migration `20261203000100_feedback` | ✅ |
| ติดดาวทุกเครื่องมือ → แสดงในรายการโปรดหน้าแรก · หารค่าใช้จ่ายแบบแยกตามรายการ (ใส่ชื่อคนก่อน → รายการ → เลือกคนหาร · ค่าบริการ/VAT · ปัดเศษให้ตรงยอด) + โหมดหารเท่ากัน · เสียงกดปุ่ม (Web Audio ไม่มีไฟล์) · ปุ่ม "ตั้งค่า" (เสียงกดปุ่ม/เพลงพื้นหลัง/โหมดสี/สีหลัก — เก็บในเครื่อง) | ✅ |
| Core (registry, repository, services), Public UI, Admin (Supabase) | ✅ |
| Expansion Phase 0–7: Audit · Ideas · Calculators · Health · Data/License · UI/UX · QA · Docs | ✅ |
| งานบนแผนฟรี: MFA · backup รายวัน · วันหยุด ธปท. · รายการโปรดหน้าแรก · เพิ่มข้อมูล · monitoring · ตัดสินใจ production DB | ✅ |
| Admin UI ใหม่: Dashboard ภาพรวม (ตัวเลขสรุป · หมวดข้อมูล · ต้องดูแล · แก้ไขล่าสุด · กิจกรรม) · แท็บ ภาพรวม/จัดการข้อมูล/ประวัติการแก้ไข · ตารางเป็นการ์ดบนมือถือ · หน้า login ใหม่ · `npm run admin:preview` (ข้อมูลตัวอย่าง ไม่ login, dev เท่านั้น) | ✅ |
| ไอคอนแอปใหม่ (ไล่สีน้ำเงิน-ม่วง + ช่องเครื่องมือ 4 ช่อง) ใช้ทั้งหน้าจอโฮม/โลโก้/รูปแชร์ · แอปที่ติดตั้ง: ดึงลงเพื่อรีเฟรช + แจ้ง "มีเวอร์ชันใหม่" | ✅ |
| ปุ่ม "ติดตั้งไว้ที่หน้าจอ" หน้าแรก (Chrome/Android: prompt ของเบราว์เซอร์ · iPhone: คู่มือ 3 ขั้นตอน · ซ่อนเมื่อติดตั้งแล้ว) | ✅ |
| เครื่องคำนวณค่าน้ำมัน/ผ่อน 0% vs จ่ายสด/ชั่วโมงทำงาน-OT · แชร์ผลลัพธ์เป็นลิงก์ · health-check เกณฑ์ 240 · Dependabot | ✅ |
| โหมดมืด: ตามเครื่อง/สว่าง/มืด (จำในเครื่อง) ใช้ได้กับทุกสีธีม | ✅ |
| UX pass: หน้าแรกมีคำทักทาย + เครื่องมือยอดนิยมขึ้นก่อน · การ์ดหมวดแนวนอนพร้อมคำอธิบาย/จำนวนเครื่องมือ · คำอธิบายใต้ชื่อทุกหน้า · "เครื่องมืออื่นในหมวด" · ปุ่มสุ่มติดล่างจอบนมือถือ · ตัวอย่างวงล้อ · แก้เคอร์เซอร์/กระจกฝ้าบน iOS | ✅ |
| ข้อมูล 146 → 256 รายการ · แยก bundle (หน้าแรกเล็กลง ~48%) | ✅ |
| health-check กัน regression (title/SPA fallback/PWA/og:image) · ข้อมูลหมวดใช้ออฟไลน์ · เครื่องมือภาษาไทย 3 ตัว · รูปแชร์ลิงก์ | ✅ |
| เครื่องคำนวณภาษี/ราคาต่อหน่วย · SEO ต่อหน้า · PWA ออฟไลน์ · หมวดข้อความและรหัส | ✅ |
| Utility-First: ลบประวัติการสุ่ม · หมวด Time & Focus · หมวดสุ่ม · เครื่องมือยอดนิยม · UX audit | ✅ |
| งานที่ต้องใช้ Supabase Pro | ⏸ รอตัดสินใจ |

ทิศทางปัจจุบัน: Everyday Utility Platform — ดู `docs/PRODUCT_DIRECTION.md`

## ระบบที่ใช้งานจริง
- Public: https://aummondex.pages.dev · Admin: https://aummondex-admin.pages.dev — Cloudflare Pages (แผนฟรี) deploy อัตโนมัติจาก `main`; Vercel (`aum-mon-dex*.vercel.app`) เหลือแค่ redirect 308 — ปิด git auto-deploy แล้ว (2026-12-09, `deploy/README.md`)
- VIP: โปรโมชั่นเปิดสิทธิ์ให้ทุกคนถึง 2027-01-06 (bills, colors, favorites, icons, score, skins, sounds, themes · ซ่อนการชำระเงิน) — ระหว่างนี้ฟีเจอร์ VIP ปลดล็อกบน production; การล็อกเมื่อไม่มีโปรฯ ตรวจแล้วใน Final Audit
- Database: Supabase `prilbkomcgeyiimwhtdm` (ชื่อ AumMondex-Dev) = **production** — แผนฟรีมีได้ 2 project
- ข้อมูล: 733 รายการ published (ไม่มี draft) — อาหาร 400 · ไอเดียประจำวัน 268 · ไอเดียชาเลนจ์ 35 · กิจกรรมออกกำลังกาย 30 (ตรวจ 2026-12-09; ลดจาก 759 เพราะลบท่าออกกำลังกาย 26 รายการโดยตั้งใจ 2026-12-08 — ดูบันทึก "ลบเมนู 2026-12-08" และ audit_log)
- Bundle: JS หลัก 420 kB (gzip 126 kB, 2026-12-09 — รวม App Shell/Bottom Nav) · หน้าแอป `/categories` `/favorites` `/more` `/settings` แยก chunk 4 kB · เครื่องมือ/ข้อมูล/ตัวอ่าน Supabase โหลดเมื่อใช้ · หน้าแรกบนมือถือ: LCP 428 ms · CLS 0 · โหลดรวม 196 kB
- Admin bundle (2026-12-07, PR #25): แยก vendor chunk ใน `vite.admin.prod.config.ts` — app 170 kB · react 218 kB · supabase 217 kB (gzip 45/68/56 kB) จากเดิมไฟล์เดียว 607 kB; ไม่มี chunk > 500 kB → PR #27 ตัดโค้ดเครื่องคำนวณออก: app chunk 80 kB (gzip 23 kB) — Admin ใช้ `createCatalogRegistry()` (`src/categories/catalog.ts`, test ให้ตรงกับหมวด catalog ของแอป) + build ตั้ง `src/calculators` เป็น side-effect free
- เครื่องมือ (30 หน้า, 2026-12-09): เครื่องคำนวณ 15 หน้า (ทั่วไป 9 + การเงิน 6 — หลายหน้ามีหลายโหมด เช่น เปอร์เซ็นต์/ส่วนลด/VAT, แปลงหน่วย 7 ชนิด) · BMI · สุ่ม 5 ตัว (ตัวเลข/ลูกเต๋า/เหรียญ/รายชื่อ-แบ่งทีม/วงล้อ) + ข้อมูลสุ่ม 4 หมวด (อาหาร/ไอเดียประจำวัน/ชาเลนจ์/ออกกำลังกาย) · นับคะแนน · แปลงเขตเวลา · ข้อความ 3 ตัว (รหัสผ่าน/QR/นับคำ) · PWA ใช้งานออฟไลน์ได้ (หมวดข้อมูล: เฉพาะที่เคยเปิดออนไลน์)
- Feedback: anon เรียกได้เฉพาะ RPC `submit_feedback` (อ่าน/เขียนตารางตรงไม่ได้) · IP จาก `cf-connecting-ip` (ตรวจแล้วปลอม X-Forwarded-For ไม่ได้) · viewer อ่าน, editor เปลี่ยนสถานะ/โน้ต, admin ลบ · แก้ไข/ลบบันทึก audit log · เก็บ 12 เดือน: pg_cron `feedback-retention` 03:23 น. ลบ feedback + สำเนาใน audit_log (เหลือแถวสรุป `retention_purge`)
- ความปลอดภัย: RLS + validation trigger + audit log · MFA (TOTP) บังคับที่ RLS · ปิด sign-up · รหัสผ่าน ≥10 · CSP/HSTS preload · X-Frame-Options DENY · Referrer-Policy no-referrer · ไม่มี third-party request (เรียกเฉพาะ Supabase ของโปรเจกต์ตาม CSP `connect-src`)
- Operations: health-check แจ้งเตือนเมื่อข้อมูล published < 700 (`MIN_ENTRIES` ใน workflow — ปรับเมื่อข้อมูลเปลี่ยนมาก) · Dependabot (`.github/dependabot.yml`) เปิด PR อัปเดตรายสัปดาห์ (ห้าม auto-merge)
- Operations: health-check ตรวจ title ต่อหน้า · SPA fallback (ไม่ใช่ 404 ของ Vercel) · sw.js no-cache · og:image
- Operations: backup เข้ารหัสรายวัน 02:17 (`db-backup`) · health-check ทุก 30 นาที (`health-check`) — ล้มเหลว → GitHub ส่งอีเมล

## ผลทดสอบล่าสุด (2026-12-09, หลังแก้ตาม Final Audit)
| ตรวจ | ผล |
|---|---|
| `npm run typecheck` / `build` | ผ่าน |
| `npm test` | 268 passed (7 integration skipped — ต้องมี env `SUPABASE_IT_*`) |
| `npm run check:responsive` | ALL PASSED (7 widths 375–1440 × 15 pages; bottom nav เฉพาะ < 768 ไม่บังเนื้อหา; header tablet/desktop แถวเดียว) |
| `npm run check:a11y` | ALL PASSED (42 pages × mobile/desktop) |
| `npm run check:qa` | ALL PASSED (68 page loads) — local และ production |
| `npm run check:browser` | ALL PASSED (desktop/tablet/mobile, รวม scroll restore) — local และ production |
| `npm run check:health` (production) | ALL OK 9/9 (Supabase: 733 published, 0 drafts visible to anon) |
| `npm run check:licenses` / `npm audit` | OK / 0 vulnerabilities |
| Final Audit (production, Playwright) | deep link + reload 13 เส้นทาง · nav/routing · เครื่องมือทุกประเภทให้ค่าถูก · ค้นหา/รายการโปรด · ตั้งค่า/VIP (มีและไม่มีโปรฯ) · ไม่มี console error/warning |
| `supabase/tests/rls_test.sql` + retention migration (rollback, 2026-12-07) | 62/64 — 2 ข้อ "last admin" ไม่ผ่านเพราะมี admin จริงอยู่แล้ว (ไม่ใช่บั๊ก); retention 9/9 |
| Supabase security advisor | 1 WARN: leaked-password protection (Pro) |

PWA ออฟไลน์ (production, 2026-12-09): shell/เครื่องมือทั้งหมด/หมวดที่เคยเปิดใช้ได้ · หมวดที่ไม่เคยเปิดแสดง error อังกฤษ (O-1 Low ใน `FINAL_AUDIT_REPORT.md`, ยังไม่แก้)

ยังไม่ได้ทดสอบ: Safari/WebKit บน iPhone จริง · การจ่ายเงิน VIP จริง · Admin e2e (`check:admin-prod`, ต้องมี env)

## Dependency updates (2026-12-07)
- Merged: #4 minor/patch (5 แพ็กเกจ), #1 upload-artifact v7, #3 checkout v7, #8 setup-node v7
- Closed: #5 TypeScript 7.0.2 (build ล้มบน Vercel preview), #6 @types/node 26 (ไม่ตรง runtime Node 22)
- `dependabot.yml` ignore semver-major ของ `typescript` และ `@types/node` (PR #7, #9) — อัปเกรด TS 7 ให้ทำเป็นงานแยก
- ทดสอบ: #4/#6 typecheck ผ่าน + `npm test` 230 passed/7 skipped; `db-backup` run 47730378777 success ทุกขั้น (actions v7)
- `check:health` โหลด `.env` อัตโนมัติ (`--env-file-if-exists`, PR #11); workflow `health-check` run 47730904561 success

## ย้าย hosting Vercel → Cloudflare Pages (2026-12-07)
- เหตุผล: Vercel Hobby ห้ามใช้เชิงพาณิชย์; Cloudflare Pages ฟรีใช้เชิงพาณิชย์ได้ bandwidth ไม่จำกัด
- Projects: `aummondex` (`npm run build:cf` → `dist/web`), `aummondex-admin` (`npm run build:cf-admin` → `dist/admin`), env + `NODE_VERSION=22`
- `_headers`/`_redirects` สร้างจาก `deploy/<site>/vercel.json` ด้วย `scripts/cf-pages-config.mjs` (PR #14)
- URL ในโค้ด/OG images (74)/docs → pages.dev (PR #15); Vercel redirect ทุก path ไป pages.dev (PR #16)
- ทดสอบ: `check:health` ALL OK 9/9 (pages.dev), `check:browser` ALL PASSED, public ดึง Supabase ได้ (200, ไม่มี console error), admin login + MFA ผ่าน (ผู้ใช้ทดสอบเอง), Vercel → pages.dev 308 คง path/query
- Supabase Auth: Site URL = admin pages.dev, ลบ redirect URL ของ Vercel แล้ว (login ผ่าน)
- ค้าง: ลบ Vercel projects (~21 ธ.ค.) → ลบ `vercel.json` (ย้าย headers ไป config ของ Cloudflare) + ลบ host Vercel จาก allowlist · ส่ง sitemap ใน Search Console

## Privacy / PDPA (2026-12-07)
- หน้า `/privacy` (`web/src/features/legal/PrivacyPage.tsx`, lazy) — ผู้ควบคุมข้อมูล Kidsanan, ติดต่อ aklife.money@gmail.com; ลิงก์ที่ footer ทุกหน้า + ฟอร์ม feedback (PR #19)
- Feedback retention 12 เดือน: migration `20261207000000_feedback_retention.sql` (PR #20) — db-backup run 47753607000 ก่อน apply; ตรวจแล้ว pg_cron 1.6.4, job active, anon เรียกไม่ได้, advisor ไม่มีคำเตือนใหม่
- ถ้าเปลี่ยนการเก็บข้อมูล (เช่นเพิ่ม analytics/ฟิลด์ใหม่) ต้องแก้ `PrivacyPage.tsx` และวันที่ปรับปรุงด้วย
- หน้า `/terms` เงื่อนไขการใช้งาน + ข้อจำกัดความรับผิด (`TermsPage.tsx`, lazy; PR #22) — footer มีลิงก์ privacy · terms; ตรวจบน production แล้ว (title + 9 หัวข้อ, `check:health` ALL OK)
- `check:browser` รับ URL มีหรือไม่มี `/` ท้ายก็ได้ (PR #24)
- ข้อความในหน้า legal ห้ามใช้ชื่อหมวดตรง ๆ (test "No hardcoded categories") — ใช้คำกลาง ๆ แทน
- ไม่ใช่คำปรึกษาทางกฎหมาย: ถ้าใช้เชิงพาณิชย์ควรให้นักกฎหมายตรวจ privacy + terms

## VIP รายเดือน (เริ่ม 2026-12-07; ดู `docs/PRODUCT_DIRECTION.md`)
- ราคา 39 บาท/เดือน (`app_private.secrets.vip_price_thb`) · โอน PromptPay เข้าบัญชี Admin → แนบสลิป + อีเมล → Admin ตรวจในแอปธนาคารแล้วอนุมัติ → +1 เดือน (นับต่อจากวันหมดเดิม)
- เฟส 1 (PR #29): migration `20261207000100_vip.sql` — `vip_members`, `vip_requests`, bucket ส่วนตัว `vip-slips` (5 MB, jpg/png/webp, anon อัปโหลดได้เฉพาะ path ของคำขอตัวเองภายใน 15 นาที), RPC `submit_vip_request` (5/IP/วัน), `vip_price`, `review_vip_request` (admin+MFA), cron ลบคำขอที่ไม่มีสลิป > 1 วัน — db-backup 47765018762
- เฟส 2 (PR #30): หน้า `/vip` (QR ทดสอบ `test`, ฟอร์มสลิป, ยืนยันอีเมลด้วยลิงก์) + migration `20261207000200_vip_device.sql` — VIP ใช้ได้ครั้งละ 1 เครื่อง (login ล่าสุดชนะ: `claim_vip_device`/`my_vip`, Realtime + ตรวจซ้ำ 60 วินาที/ตอนกลับมาที่แท็บ), bucket ส่วนตัว `vip-assets` อ่านได้เฉพาะ session VIP ปัจจุบัน — db-backup 47780012054
- Supabase Auth: เปิด sign-up, redirect `https://aummondex.pages.dev/vip` — อีเมลในตัว (ฟรี) ส่งได้ ~2 ฉบับ/ชม. และแก้ template ไม่ได้ จึงใช้ลิงก์แทนรหัส OTP; ตั้ง SMTP (เช่น Resend) เมื่อโควตาไม่พอ
- ทดสอบ: `npm test` 241 passed/7 skipped · rls_test + VIP (rollback) 105/107 (2 ข้อ "last admin" เดิม) · production: `/vip` ราคา/QR/validation ไม่มี error, `check:health` ALL OK · ยังไม่ทดสอบ: ส่งสลิปจริง, ลิงก์อีเมล, การเตะเครื่องเดิม (ต้องใช้อีเมลจริงของผู้ใช้)
- ข้อจำกัด: สี/CSS ปลดล็อกฝั่ง client ได้ (ยอมรับ, มีข้อห้ามใน `/terms`); ไฟล์ VIP ป้องกันด้วย bucket ส่วนตัว
- เฟส 3 (PR #32): Admin แท็บ "คำขอ VIP" — ดูสลิป (ดาวน์โหลดผ่าน session → blob URL, CSP admin `img-src blob:`), อนุมัติ +1 เดือน (ต้องมีสลิป)/ปฏิเสธ (ต้องมีเหตุผล) เฉพาะ admin, รายชื่อสมาชิก, ลบสลิปที่ตรวจแล้ว > 30 วันผ่าน Storage API เมื่อ admin เปิดแท็บ — `npm test` 246 passed/7 skipped, production CSP ตรวจแล้ว · ยังไม่ทดสอบ end-to-end กับบัญชีจริง
- เฟส 4 (ฟีเจอร์ VIP): 4a สี — ฟรีเหลือน้ำเงิน/ดำ, VIP ทุกสี + เลือกสีเอง (ปรับให้ผ่าน WCAG AA อัตโนมัติ), ปุ่ม 👑 สีทอง · 4b ธีมพื้นหลัง (พาสเทล, AMOLED, ปีใหม่, สงกรานต์, ลอยกระทง) · 4c เพลง 5 แนว + เสียงปุ่ม 5 แบบ · 4d สกินลูกเต๋า/ธีมวงล้อ/ลายเหรียญ · 4e รูปบิล 5 เทมเพลต + ชื่อทริป/ร้าน + ปิดลายน้ำ · 4f นับคะแนน: สีผู้เล่น/เสียงตอนนำ/เต็มจอ · 4g ไอคอนแอป 6 แบบ (favicon + apple-touch-icon + manifest blob; CSP `manifest-src blob:`)
- ชุดข้อมูล VIP (`supabase/vip-assets/packs/v1.json`: เพลง/เสียง/สกิน/เทมเพลต/ไอคอน) อยู่ใน bucket ส่วนตัว `vip-assets` — ดาวน์โหลดได้เฉพาะ session VIP ปัจจุบัน, ไม่อยู่ใน public build (ตรวจแล้ว); สี/ธีมพื้นหลัง/ลายน้ำ/นับคะแนน ตรวจฝั่ง client (ยอมรับ) · อัปโหลดชุด: Supabase dashboard → Storage → vip-assets → `packs/v1.json` (หรือ `npm run vip:upload-assets` พร้อม service-role key ทาง env — ห้าม commit)
- ทดสอบเฟส 4: `npm test` 264 passed/7 skipped, `check:browser` ALL PASSED, public build clean
- เฟส 5: `/privacy` เพิ่มข้อ 5 สมาชิก VIP (อีเมล, สลิป ลบ 30 วันหลังตรวจ, คำขอ/อีเมลเก็บไม่เกิน 5 ปีเป็นหลักฐานการชำระเงิน, session/อุปกรณ์, Realtime, ฐานทางกฎหมาย: สัญญา + กฎหมายภาษี) · `/terms` เพิ่มข้อ 2 VIP (39 บาท/เดือน, ไม่ต่ออายุอัตโนมัติ, 1 เครื่อง, คืนเงินเมื่อไม่ได้รับอนุมัติภายใน 30 วัน, ไม่คืนเงินหลังอนุมัติเว้นแต่ระบบผิดพลาด) · `/vip` แจ้งว่าการส่งสลิปถือว่ายอมรับเงื่อนไข
- อัปโหลด `packs/v1.json` (7,536 bytes) เข้า `vip-assets` แล้ว 2026-12-07 (`npm run vip:upload-assets`, service-role key ใช้ครั้งเดียวผ่าน env ไม่บันทึก) — ตรวจแล้ว anon/URL สาธารณะดาวน์โหลดไม่ได้ (400)
- QR PromptPay จริง (K PLUS ของเจ้าของ): payload คงที่ใน `VIP_PAYMENT_QR`; `/vip` ใส่ยอดจาก `vip_price` เป็น QR แบบระบุยอด (`src/services/promptpay.ts`, CRC16 ตรวจด้วยเทสต์) + ปุ่มบันทึกรูป QR + แสดงชื่อบัญชีให้ผู้โอนตรวจ — ถอดรหัส QR บน production ได้ยอด 39.00 บัญชีเดิม (PR #37) และเจ้าของสแกนด้วยแอปกสิกรแล้วขึ้นชื่อบัญชี + ยอด 39 บาทถูกต้อง (2026-12-07)
- ปรับ UX (PR #39–#46, 2026-12-07): `/vip` เปิดมาเป็นหน้าเข้าสู่ระบบ (อีเมลอย่างเดียว) + ปุ่ม "สมัคร VIP" → หน้าสมัคร (สิทธิประโยชน์, 3 ขั้นตอน, QR กลางจอ, แนบสลิป, ช่องทางติดต่อ); ลิงก์ hint ไป `/vip?join=1` · สีธีมเหลือ 6 สี (ตัด คราม/อำพัน/เขียวอมฟ้า/ฟ้า; ค่าที่บันทึกไว้กลับเป็นน้ำเงิน) สีฟรีอยู่หน้าสุด · ติดดาวเครื่องมือ (ปักหน้าแรก) เฉพาะ VIP — ผู้ใช้ทั่วไปเห็นดาวสีเทาลิงก์ไปหน้า VIP · บันทึก QR บนมือถือใช้ share sheet (iOS ไม่รองรับลิงก์ดาวน์โหลด) · โหลด chunk เก่าไม่ได้หลัง deploy → reload อัตโนมัติ 1 ครั้ง (กันหน้าขาว)
- ทดสอบ: 265 passed / 7 skipped · typecheck/build ผ่าน · หน้าเลือกตกแต่ง VIP (เพลง, ไอคอนแอป ฯลฯ) อยู่ที่ ตั้งค่า → 👑 ตกแต่ง VIP
- ค้าง: ทดสอบ end-to-end ด้วยบัญชีจริง · ลบคำขอ/สมาชิก VIP ที่เกิน 5 ปีอัตโนมัติ (ต้องเพิ่ม migration — ยังไม่เร่งด่วน) · ยืนยันสาเหตุหน้าขาวบน iPhone (ถ้ายังเกิดซ้ำ)

## ขั้นตอนบังคับ
- แก้ฐานข้อมูล: อนุมัติ → ทดสอบใน `begin … rollback` + `rls_test.sql` → รัน workflow `db-backup` → apply → `npm run check:health`
- ขึ้นเว็บจริง: ผ่าน `docs/TESTING.md` (อัตโนมัติ) → merge เข้า `main` (ต้องอนุมัติ) → `npm run check:health`
- เพิ่ม/เปลี่ยนชื่อหมวด: รัน `npm run og:images` แล้ว commit `web/public/og/` (มี test บังคับ)
- ทุกปี: ตรวจอัตรา/ค่าลดหย่อนใน `src/calculators/thaiTax.ts` กับกรมสรรพากร
- ทุกปี: อัปเดต `src/calculators/thaiHolidays.ts` เมื่อ ธปท. ประกาศวันหยุดปีถัดไป (มีข้อมูลถึง 2570)

- รวมเครื่องมือซ้ำ (2026-12-08): วันที่ 3→1 (`calc-days-between` โหมด between/countdown/due), ดอกเบี้ย 2→1 (`calc-compound-interest`), เงินออม 2→1 (`calc-savings-goal`), ลบ BMR (อยู่ใน TDEE) และน้ำหนักที่เหมาะสม (อยู่ใน BMI) · เพิ่ม `CalcInput.showIf` + `withModes()` · test 278 ผ่าน, check:browser ผ่าน, check:qa fail เดิม 2 · `category_schemas` ใน DB ยังมีแถวเก่า 6 id (ไม่กระทบ — ลบได้เมื่ออนุมัติ)

- รวมเครื่องมือซ้ำบางส่วน (2026-12-08): เปอร์เซ็นต์+ส่วนลด+VAT (`calc-percent`), ค่าเฉลี่ย+อัตราส่วน (`calc-average`), ภาษีเงินได้+หัก ณ ที่จ่าย (`calc-income-tax`), ระยะเวลา+ค่า OT (`calc-time-between`), แคลอรี+ก้าวเดิน (`health-calorie-burn`), ตัวแปลงไทย 3→1 (`text-baht`), จับเวลา/นับถอยหลัง/Pomodoro เป็นแท็บ (`time-stopwatch`), สุ่ม 5→1 เป็นแท็บ (`random-number`) · ลิงก์เก่า: `src/categories/moved.ts` (แอปแปลงเอง) + 301 ใน `deploy/web/vercel.json` (test ตรวจให้ตรงกัน) · test 280 ผ่าน, check:browser ผ่าน, check:qa fail เดิม 2

- ลบเมนูคำนวณเงินทอน (`calc-change` → 301 ไป `/calc-basic`) 2026-12-08 · test 279 ผ่าน

- ลบแถวเก่าใน `category_schemas` (2026-12-08 หลัง db-backup run 48079769296): health-bmr, health-ideal-weight, health-steps (0 entries; ทดสอบ begin/rollback ก่อน) — id อื่นที่ถูกรวมไม่เคยมีในฐานข้อมูล

- รวมแปลงหน่วย 7→1 (`calc-unit-converter`, เลือกประเภท; ลิงก์เก่า 301 `?calc=<ประเภท>`) 2026-12-08 · test 279 ผ่าน, check:browser ผ่าน

- ย้ายเครื่องมือสุ่ม (`random-number`) และนับคะแนน (`random-score`) เป็นเมนูเดี่ยวบนหน้าแรก (ลบ section `random`, `/random` → 301 `/random-number`) · ลบข้อความต้อนรับหน้าแรก 2026-12-08

- ย้ายสุ่มกิจกรรม (`ideas-daily`) และชาเลนจ์ (`ideas-challenge`) เป็นเมนูเดี่ยวบนหน้าแรก (ลบ section `ideas`, `/ideas` → 301 `/ideas-daily`) 2026-12-08

- หมวดที่มีเมนูไม่เกิน 5 ถูกแยกออกอัตโนมัติ (`flattenSmallSections` ใน `src/categories/index.ts`, `MIN_SECTION_ITEMS = 6`): ลบ section calc-datetime, calc-units, health-calc, time-tools, text-tools (ลิงก์เก่า 301) 2026-12-08

- เรียงเมนูทุกระดับ (`sortMenus`): หมวดก่อน (มีรายการมากสุดก่อน) แล้วเมนูเดี่ยวตามตัวอักษร (Intl.Collator th) 2026-12-08

- ลบเครื่องคิดเลข (`calc-basic`, BasicCalculator, expression parser) → หมวดคำนวณทั่วไปเหลือ 5 จึงถูกแยกออก; `/calc-basic`, `/calc-change`, `/calc-everyday` → 301 `/calculators` 2026-12-08

- ลบเมนู 2026-12-08: ตัวแปลงภาษาไทย (text-baht), จับเวลา/นับถอยหลัง/Pomodoro (time-stopwatch), TDEE/BMR, Workout Routine, โซนหัวใจ, สุ่มท่าออกกำลังกาย (fitness-moves; ลบ data/fitness-moves.json) → หมวดสุขภาพเหลือ 4 จึงแยกออกหน้าแรก; ลิงก์เก่า 301 → `/` · ลบจากฐานข้อมูลแล้ว (หลัง db-backup run 48094437326): entries fitness-moves 26 แถว + category_schemas 4 แถว (fitness-moves, fitness-routine, health-heart-rate, health-tdee)

- หมวดใหม่ "สุ่ม" (`random`, อยู่ใน `KEEP_SECTIONS` จึงไม่ถูกแยกแม้มี 5 เมนู): เครื่องมือสุ่ม, ชาเลนจ์, สุ่มกิจกรรมทั่วไป (ideas-daily), สุ่มเมนูอาหาร (food), สุ่มออกกำลังกาย (fitness-activities) 2026-12-08

- แยกเครื่องมือสุ่มกลับเป็น 5 เมนูในหมวดสุ่ม (random-number, random-list, random-wheel, random-dice, random-coin; ลบ Tabbed) 2026-12-08

- ลบเมนูแคลอรีที่เผาผลาญ / ก้าวเดิน (`health-calorie-burn`, `health-steps` → 301 `/`) 2026-12-08

- ลบเมนูปริมาณน้ำต่อวัน (`health-water` → 301 `/`) 2026-12-08

- ลบแถว category_schemas `health-calorie-burn`, `health-water` (0 entries; หลัง db-backup run 48107308988) 2026-12-08

## Known issues
- โปรโมชั่น VIP (migration `20261208000000_vip_promotions`, apply 2026-12-08 หลัง db-backup): Admin แท็บ VIP → "โปรโมชั่น VIP" ตั้งช่วงวัน/เลือกสิทธิ์ 8 กลุ่ม/ซ่อน QR (editor+); ทุกคนอ่านผ่าน RPC `vip_promotion()`; VIP pack เปิดให้ anon อ่านเมื่อโปรโมชั่นมีสิทธิ์ sounds/skins/bills/icons; โปรโมชั่นปัจจุบัน "ทดลอง VIP ฟรี 1 เดือน" ถึง 7 ม.ค. 2570 (ทุกสิทธิ์ + ซ่อน QR) · rls_test: ข้อใหม่ 10 ข้อผ่าน (fail เดิม 3 ข้อ: 34, 35, 98 มีก่อนแล้ว)
- ขึ้น production 2026-12-08 (merge 80de648): /vip ระหว่างโปรฯ แสดงข้อเสนอก่อน ไม่ต้องกรอกอีเมล — ตรวจด้วยเบราว์เซอร์บน aummondex.pages.dev ผ่าน · check:qa มี fail เดิม 2 ข้อ (`/vip?join=1` ไม่อยู่ใน sitemap) · check:health ข้อ supabase ต้องตั้ง env · rls_test ข้อ 98 แก้แล้ว (test นับไฟล์ pack จริงรวม) — เหลือ fail เดิม 34, 35
- ของขวัญ VIP (migration `20261208000100_vip_gifts`, apply 2026-12-08 หลัง db-backup): โปรโมชั่นตั้ง `bonus_days` 0–365 → VIP (ยังไม่หมดตอนโปรเริ่มหรือตอนกด, เครื่องปัจจุบัน) กด "รับของขวัญ" ที่ /vip ได้ครั้งเดียวต่อโปรโมชั่น ขยายจาก max(now, vip_until) ผ่าน RPC `claim_vip_gift`; Admin เห็นจำนวนคนรับ · rls_test ข้อใหม่ 8 ข้อผ่าน
- วันหยุดนักขัตฤกษ์มีข้อมูลปี 2567–2570 เท่านั้น (ปีอื่นแสดงหมายเหตุ)
- ไม่มี project staging แยก — แก้ฐานข้อมูลคือแก้ production
- `rls_test.sql` ข้อ "cannot remove last admin" / "admin grants role" ไม่ผ่านบนฐานข้อมูลที่มี admin จริง
- Integration tests และ `check:admin-prod` ต้องมี env `SUPABASE_IT_*` รวม `_TOTP_SECRET` (สร้างด้วย `node scripts/it-mfa-enroll.mjs <ROLE>`) — ยังไม่ได้รันกับบัญชีทดสอบจริง
- `data/*.json` ไม่ sync อัตโนมัติกับ Supabase — ถ้าแก้ผ่าน Admin ให้ export แล้วอัปเดตไฟล์

## ต้องใช้ Supabase Pro ($25/เดือน)
- Leaked-password protection · backup รายวัน/PITR ของ Supabase · project staging แยก

## Future improvements
- Import Jobs จาก Open Data (ดู `docs/ARCHITECTURE.md`; ต้องอนุมัติ + ตรวจ license)
- รูปภาพประกอบ (ต้องตรวจลิขสิทธิ์) · เพิ่มข้อมูลต่อเนื่องผ่าน Admin
