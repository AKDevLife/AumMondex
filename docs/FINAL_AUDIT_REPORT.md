# Final Audit Report — AumMondex (ก่อนเปิดใช้งานจริง)

วันที่: 2026-12-09 · ระบบที่ตรวจ: **production จริง** https://aummondex.pages.dev (Cloudflare Pages build จาก commit `79390f0` = `main` ล่าสุด, deploy สำเร็จ 01:43 UTC)
วิธีตรวจ: Playwright (Chromium) บนเว็บจริง — iPhone 13 (390px), tablet 820px, desktop 1440px และ 7 ความกว้างใน `check:responsive` · ไม่มีการแก้โค้ดหรือฐานข้อมูลระหว่าง audit (อ่านอย่างเดียว; การจำลอง "ไม่มีโปรโมชั่น" ทำโดยดักคำตอบ API ในเบราว์เซอร์ทดสอบเท่านั้น)

## สรุปผล

| ระดับ | จำนวน |
|---|---|
| Critical | 0 |
| High | 0 |
| Medium | 1 |
| Low | 8 |

**ความเห็น: พร้อมเปิดใช้งานจริง** — ไม่พบปัญหาที่ทำให้ใช้งานไม่ได้, ข้อมูลผิด, หรือสิทธิ์ VIP รั่ว · ไม่มี JavaScript error/warning บน production ในทุกการทดสอบ · ปัญหาที่พบเป็นช่องว่างของฟีเจอร์/เอกสารและความเรียบร้อยเล็กน้อย

## ผลการตรวจตามหัวข้อ

| # | หัวข้อ | ผล | หลักฐาน |
|---|---|---|---|
| 1 | Mobile UX & Responsive | ✅ | `check:responsive` บน production: 7 widths (375/390/430/768/820/1024/1440) × 15 หน้า ALL PASSED — ไม่ล้นแนวนอน, header มือถือ ≤ 120px / tablet-desktop ≤ 72px (แถวเดียว), bottom nav ไม่บังท้ายหน้า · `check:browser` (desktop/tablet/mobile) ALL PASSED |
| 2 | Bottom Navigation & Routing | ✅ | 4 แท็บ + active state ถูกต้อง (หน้าเครื่องมือ = "หมวดหมู่") · เปลี่ยนแท็บเป็น SPA (ไม่ reload — ตรวจด้วย marker ใน `window`) · ← ขึ้นหนึ่งระดับ, ปุ่ม Back ของเบราว์เซอร์ทำงาน · nav ซ่อนเมื่อโฟกัสช่องกรอกจริงและกลับมาเมื่อออก · Back คืนตำแหน่งเลื่อน (250 → 250) · tablet/desktop ไม่แสดง bottom nav |
| 3 | เครื่องมือทุกประเภท | ✅ | เปอร์เซ็นต์ 7% ของ 100 = 7 · ข้อมูลว่าง → แจ้งข้อผิดพลาด ไม่ crash · BMI 170/65 = 22.5 · หารบิลเท่ากัน 1000/4 = 250.00 · หารบิลแยกรายการ 100/3 = 33.34+33.33+33.33 = 100.00 (ปัดเศษตรงยอด) + รูปสรุป · นับคะแนน +5, ยกเลิกรีเซ็ตคงค่า, ยืนยัน → 0 · ลูกเต๋า 3 ลูกรวมถูก (5+4+6=15) · เหรียญ 2 เหรียญ · สุ่มรายชื่อแบ่ง 2 ทีม · วงล้อได้ผู้ชนะ · สุ่มตัวเลข · รหัสผ่าน · QR · นับคำภาษาไทย · เขตเวลา · รายการอาหาร (สุ่ม 1 อย่าง, `?item=`) · `check:qa` กดปุ่มหลักทุกหน้า 34 routes × 2 ไม่มี error |
| 4 | Search & Favorites | ✅ | "VAT" → 1 ผล · "สุ่มตัว"+Enter → เปิด `/random-number` · ชื่อหมวด "เครื่องคำนวณ" → 11 ผล · "zzzz" → empty state · ค้นในหมวดเครื่องคำนวณ (> 8) "อายุ" → 1 ผล · ติดดาว → ขึ้นใน `/favorites` และหน้าแรก → เอาออก → empty state |
| 5 | Settings & VIP Permissions | ✅ | โหมดมืด + สีม่วงคงอยู่หลัง reload, "ค่าเริ่มต้น" คืนเป็น auto/น้ำเงิน · desktop ⚙ เปิด sheet, Esc ปิด · **ไม่มีโปรโมชั่น (จำลอง)**: `/favorites` ล็อก, ☆ เป็นลิงก์ `/vip?join=1`, กดสีม่วง (VIP) ไม่เปลี่ยนธีม + แจ้ง VIP, นับคะแนนแสดง hint VIP, `/vip` เป็นหน้าเข้าสู่ระบบ · **ด้วยโปรโมชั่นจริง** (เปิดอยู่ถึง 2027-01-06): ฟีเจอร์ที่โปรฯ เปิดใช้ได้จริง |
| 6 | Desktop & Tablet Layout | ✅ | desktop: เมนูใน header (หน้าแรก/หมวดหมู่/รายการโปรด), ไม่มี bottom nav · tablet 820: header แถวเดียว 61px + breadcrumb · ความกว้างเนื้อหาจำกัด 1200px |
| 7 | Performance & Accessibility | ✅ | หน้าแรก cold load (มือถือ): TTFB 145ms · DCL 385ms · LCP 428ms · **CLS 0** · โหลดจริง 196 KB (JS 184 KB) · 10 requests · `check:a11y` บน production 42 หน้า × 2 ALL PASSED (ชื่อปุ่ม/ลิงก์, label, ปุ่ม ≥ 32px, alt, id ไม่ซ้ำ, h1 เดียว) · Tab ไล่ลำดับถูก, focus มองเห็นได้ |
| 8 | JS Errors & Console Warnings | ✅ | ไม่มี `error`/`warning`/`pageerror` ในทุกสคริปต์ (probe ทั้งหมด, a11y, responsive, browser, qa) |
| 9 | Deep Link & Refresh | ✅ | เปิดตรง + reload ได้ HTTP 200, h1 และ title ถูก: `/categories` `/favorites` `/more` `/settings` `/privacy` `/terms` `/vip` `/calculators` `/calc-split` `/food?item=som-tam` (เปิด dialog รายการ) · ลิงก์เก่า `/#/food` → `/food` · `/fitness-moves` (เมนูที่ลบ) → `/` · ไม่พบหน้า → หน้า 404 ของแอป |
| 10 | Design System Consistency | ✅ | ทุกหน้าใช้ token กลาง (สี/ระยะ/radius/เงา), การ์ด `ToolCard` เดียว, ปุ่ม 4 ระดับ, dark mode สอดคล้อง (ตรวจภาพหน้าแรก/ตั้งค่า/เครื่องคำนวณ/ลูกเต๋า) · ข้อยกเว้นเล็กน้อยดู L-6 |
| — | Business Logic | ✅ | สูตรคำนวณให้ค่าถูกต้องตามตัวอย่างข้างบน · ข้อมูล 733 รายการตรงกับ `data/*.json` · `check:health` production 9/9 (RLS ซ่อน draft จาก anon) · security headers ครบ (CSP, HSTS preload, X-Frame-Options DENY, Referrer-Policy no-referrer, Permissions-Policy) |

## สถานะการแก้ไข (2026-12-09 หลัง audit)
| ข้อ | สถานะ | การแก้ |
|---|---|---|
| M-1 ค่าบริการ/VAT หารบิลแยกรายการ | ✅ แก้แล้ว | ช่อง "ค่าบริการ (%)" และ "VAT (%)" (ไม่บังคับ, ตรวจ 0–100) ส่งเข้า `splitItemized` เดิม (ไม่เปลี่ยนสูตร) · สรุปแสดงค่าอาหาร/ค่าบริการ/VAT · รายคนแสดงส่วนของตัวเอง · ข้อความคัดลอกระบุว่ารวมอะไร · เทส 1000/2 +10% +7% = 588.50 คน, รวม 1,177.00 |
| L-1 แถวใหม่ยังไม่เลือกคนหาร | ✅ ตั้งใจออกแบบไว้ (ไม่แก้) | เจ้าของยืนยัน 2026-12-09: ให้ผู้ใช้เลือกคนหารเองทุกรายการ |
| L-2 เศษสตางค์ 0.01 ไม่อธิบาย | ✅ ตั้งใจออกแบบไว้ (ไม่แก้) | เจ้าของยืนยัน 2026-12-09: breakdown แสดงค่าก่อนปัด ยอดรายคนปัดให้รวมตรงบิล |
| L-3 URL Supabase `//` | ✅ แก้แล้ว | ตัด `/` ท้าย `VITE_SUPABASE_URL` ใน `createAppData.ts` และใน `fetchVipPromotion` + เทส |
| L-4 soft 404 | ✅ แก้แล้ว | หน้า 404 ของแอปใส่ `<meta name="robots" content="noindex">` (เอาออกเมื่อไปหน้าอื่น) + เทส |
| L-5 `check:qa` กับ production | ✅ แก้แล้ว | อนุญาตเฉพาะ host ใน CSP `connect-src` ของเว็บเอง (Supabase ของโปรเจกต์) — ไม่ hardcode |
| L-6 สีปุ่มดาว hardcode | ✅ แก้แล้ว | ใช้ `--color-warning*` (ลบ dark override แยก) + เงาปุ่มสุ่มใช้ `--primary-rgb` |
| L-7 ตัวอักษร bottom nav 11px | ✅ แก้แล้ว | 12px (`--text-xs`) |
| L-8 Vercel rate limit | ✅ แก้แล้ว | ปิด git auto-deploy ใน `deploy/{web,admin}/vercel.json` — deployment redirect ปัจจุบันยังทำงาน (มีผลตั้งแต่ push ถัดไป) |

## ปัญหาที่พบ

### Medium

**M-1 · หารบิลแยกรายการไม่มีช่องค่าบริการ / VAT ทั้งที่ระบบรองรับและเอกสารระบุว่ามี**
- หน้า: `/calc-split` (โหมด "แยกตามรายการ")
- สาเหตุ: `splitItemized()` ใน `src/calculators/billSplit.ts` รับ `servicePct`/`vatPct` และมีเทส แต่ `BillSplit.tsx` ไม่เคยมี UI ส่งค่าเหล่านี้ (ตรวจ git history แล้ว ไม่เคยมี) · `PROJECT_STATUS.md` เขียนว่ารองรับ "ค่าบริการ/VAT"
- ผลกระทบ: ร้านอาหารที่คิด service charge 10% + VAT 7% ผู้ใช้ต้องคำนวณเองก่อน — ใช้งานจริงไม่สะดวก และเอกสารไม่ตรงระบบ (ไม่ใช่ regression จากงาน UI)
- แนวทาง: เพิ่มช่อง "ค่าบริการ %" และ "VAT %" (ไม่บังคับ) ใต้รายการ ส่งเข้า `splitItemized` เดิม (ไม่ต้องเปลี่ยนสูตร) + แสดงแยกบรรทัดในสรุป · หรือถ้าไม่ต้องการ ให้แก้ `PROJECT_STATUS.md`

### Low

**L-1 · รายการใหม่ในหารบิลยังไม่ได้เลือกใครหาร → ขึ้นข้อความเตือนก่อน**
- หน้า: `/calc-split` · สาเหตุ: แถวใหม่เริ่มด้วย `sharedBy = []` · ผลกระทบ: ใส่ราคาแล้วเห็น "รายการที่ 1: เลือกคนที่หารอย่างน้อย 1 คน" แทนผลลัพธ์ ต้องกด "ทุกคน" ทุกรายการ · แนวทาง: ค่าเริ่มต้นเป็นทุกคน (กรณีที่พบบ่อยที่สุด)

**L-2 · ยอดรายบุคคลกับรายละเอียดรายการต่างกัน 0.01 โดยไม่อธิบาย**
- หน้า: `/calc-split` · ตัวอย่าง 100/3: ก จ่าย 33.34 แต่บรรทัดรายการแสดง 33.33 · สาเหตุ: เศษสตางค์ถูกเติมให้คนแรกเพื่อให้รวมตรง 100.00 (ถูกต้อง) แต่ breakdown แสดงค่าก่อนปัด · แนวทาง: แสดง "+0.01 ปัดเศษ" หรือใช้ค่าหลังปัดใน breakdown

**L-3 · URL ของ Supabase มี `//` ซ้อน**
- ทุกหน้า (เรียกตอนโหลด): `https://prilbkomcgeyiimwhtdm.supabase.co//rest/v1/rpc/vip_promotion` · สาเหตุ: `src/services/vip.ts` ต่อ `${url}/rest/...` และค่า `VITE_SUPABASE_URL` บน Cloudflare น่าจะลงท้ายด้วย `/` · ผลกระทบ: ตอนนี้ยังได้ 200 แต่ขึ้นกับการ normalize ของ gateway · แนวทาง: ตัด `/` ท้าย url ในโค้ด (`url.replace(/\/+$/, '')`) — ไม่ต้องแก้ค่า env

**L-4 · หน้าไม่พบตอบ HTTP 200 (soft 404)**
- หน้า: `/no-such-page` และ path ที่ไม่มีทุกตัว · สาเหตุ: SPA fallback ของ Cloudflare ส่ง `index.html` เสมอ · ผลกระทบ: search engine อาจ index หน้า 404 (ไม่กระทบผู้ใช้) · แนวทาง: ใส่ `<meta name="robots" content="noindex">` ในหน้า 404 ของแอป (ทำได้ฝั่ง client)

**L-5 · `check:qa` ใช้ตรวจ production โดยตรงไม่ได้**
- เครื่องมือ QA: เมื่อรันกับ production นับ Supabase (backend ของระบบเอง) เป็น third-party → FAILED 72 ข้อ (ทุกข้อเป็นเรื่องนี้) · ผลกระทบ: ผลตรวจหลอก ต้องอ่านเอง · แนวทาง: อนุญาต host `*.supabase.co` ของโปรเจกต์ใน `allowedHosts` ของ `scripts/qa-crawl.mjs`

**L-6 · สี hardcode ที่เหลือในปุ่มดาว/รายการโปรด**
- หน้า: หน้ารายการ (เช่น `/food`) ปุ่ม ☆ ที่ติดแล้ว · สาเหตุ: `CatalogView.module.css` ใช้ `#f59e0b/#fef3c7/#fcd34d` และมี dark-mode override แยก · ผลกระทบ: ดูถูกต้องทั้งสองโหมดตอนนี้ แต่ไม่ตาม token · แนวทาง: ใช้ `--color-warning*`

**L-7 · ข้อความใต้ไอคอน bottom nav ขนาด 11px**
- มือถือทุกหน้า · ผลกระทบ: อ่านยากสำหรับผู้สูงอายุ/ตั้งค่าตัวอักษรใหญ่ · แนวทาง: 12px และตรวจกับ Dynamic Type/ซูมเบราว์เซอร์ 200%

**L-8 · Vercel deploy ล้มเหลว "rate limited"**
- commit ล่าสุด: status `Vercel – aum-mon-dex` = failure · ผลกระทบ: ไม่มี — Vercel ใช้เป็น redirect 308 ไป Cloudflare เท่านั้น (ตรวจแล้ว `aum-mon-dex.vercel.app/food` → 308 → `aummondex.pages.dev/food`) · แนวทาง: ปิด auto-deploy ของ Vercel สำหรับ repo นี้ เพื่อลดสถานะแดงใน PR/commit

## PWA ออฟไลน์ (ทดสอบเพิ่ม 2026-12-09)
production จริง + Service Worker จริง (Chromium, iPhone 13): เปิดออนไลน์ → SW ควบคุมหน้า (precache 41 ไฟล์ + data cache) → ตัดเน็ต → ใช้งาน → ต่อเน็ต

| ตรวจ (ออฟไลน์) | ผล |
|---|---|
| reload หน้าแรก | ✅ แสดงครบ (ยอดนิยม, หมวด, bottom nav) · โหมดมืดที่ตั้งไว้ยังอยู่ |
| แท็บ หมวดหมู่ / รายการโปรด / เพิ่มเติม / ตั้งค่า (chunk แยก) | ✅ เปิดได้ทั้งหมด |
| ค้นหา | ✅ "VAT" → 1 ผล |
| เปิดตรงหน้าเครื่องมือที่ไม่เคยเปิด (`/calc-split`) | ✅ ได้ app shell จาก cache · หาร 900/3 = 300.00 |
| เปอร์เซ็นต์ · ลูกเต๋า · QR · นับคะแนน | ✅ ทำงานปกติ (7% ของ 200 = 14) |
| หมวดข้อมูลที่เคยเปิด (`/food`) | ✅ 400 รายการจาก data cache |
| หน้า VIP | ✅ แสดงสถานะโปรโมชั่น |
| หมวดข้อมูลที่ไม่เคยเปิด (`/ideas-challenge`, `/fitness-activities`) | ⚠️ ดู O-1 (ตรงตามที่ออกแบบว่า "เฉพาะที่เคยเปิดออนไลน์" แต่ข้อความไม่เหมาะ) |
| ต่อเน็ตกลับ | ✅ หมวดที่ล้มโหลดได้ทันที (268 รายการ) ไม่ต้องติดตั้งใหม่ |
| Console | มีเฉพาะ `ERR_INTERNET_DISCONNECTED` / `ERR_FAILED` ของ request เครือข่าย (คาดไว้เมื่อออฟไลน์) · ไม่มี JS error |

**O-1 · Low — หมวดข้อมูลที่ไม่เคยเปิด เมื่อออฟไลน์แสดงข้อความ error ภาษาอังกฤษทางเทคนิค**
- หน้า: หมวดข้อมูล (catalog) ที่ยังไม่เคยเปิดตอนออนไลน์ เช่น `/ideas-challenge`
- อาการ: "กำลังโหลดข้อมูล…" ประมาณ 5–10 วินาที แล้วขึ้น "⚠️ โหลดข้อมูลไม่สำเร็จ · **TypeError: Failed to fetch** · ลองใหม่"
- สาเหตุ: หน้ารายการแสดง `error.message` ดิบ และไม่ได้ดู `navigator.onLine` (data cache มีเฉพาะหมวดที่เคยโหลด — ตามที่ออกแบบ)
- ผลกระทบ: ผู้ใช้ไม่รู้ว่าเป็นเพราะออฟไลน์ · ข้อความอังกฤษไม่สอดคล้องกับ UI ภาษาไทย · ไม่กระทบข้อมูลหรือการใช้งานส่วนอื่น
- แนวทาง: เมื่อออฟไลน์ (หรือ fetch ล้มด้วย network error) แสดง "ออฟไลน์อยู่ — หมวดนี้ยังไม่เคยเปิดตอนออนไลน์ เชื่อมต่ออินเทอร์เน็ตแล้วกดลองใหม่" และไม่แสดงข้อความ error ดิบ; อาจลองโหลดใหม่อัตโนมัติเมื่อเหตุการณ์ `online` เกิดขึ้น

## ข้อสังเกต (ไม่ใช่ปัญหา)
- **โปรโมชั่น VIP เปิดอยู่จนถึง 2027-01-06** (bills, colors, favorites, icons, score, skins, sounds, themes) → บน production ผู้ใช้ทุกคนเห็นฟีเจอร์เหล่านี้ปลดล็อก — ตรงตามการตั้งค่า; การล็อกเมื่อไม่มีโปรฯ ตรวจด้วยการจำลองแล้วถูกต้อง
- แถบบนมือถือแสดงชื่อหน้าซ้ำกับ h1 (ตั้งใจ)
- ไม่ได้ทดสอบ: Safari/WebKit จริงบน iPhone (ใช้ Chromium จำลอง iPhone 13), Admin (นอกขอบเขต public — ตรวจเพียง HTTP 200 + security headers), การจ่ายเงิน VIP จริง

## สคริปต์/ไฟล์ผลลัพธ์
- ถาวร (รันกับ production): `scripts/browser-check.mjs`, `scripts/responsive-check.mjs`, `scripts/a11y-check.mjs`, `scripts/qa-crawl.mjs`, `scripts/health-check.mjs`
- ชั่วคราว (audit นี้): probe การทำงานจริง (deep link, nav, เครื่องมือ, ค้นหา, รายการโปรด, ตั้งค่า, VIP แบบไม่มีโปรฯ, performance) — ไม่ได้ commit
