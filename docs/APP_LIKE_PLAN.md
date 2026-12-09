# App-like Web App — Phase 1: Audit & Implementation Plan (2026-12-09)

ภาพ reference ใช้เป็นทิศทาง ไม่ใช่ pixel spec · Phase นี้ไม่แก้โค้ด

## 1. สภาพปัจจุบัน (สิ่งที่ต้องรักษา)
| ส่วน | ปัจจุบัน | ผลต่อแผน |
|---|---|---|
| Routing | `app/useRoute.ts` History API เอง: `/`, `/<categoryId>`, `?item=`, static `privacy/terms/vip`, 404 · `navigate()` เลื่อนขึ้นบนสุดทุกครั้ง | เพิ่ม static page ได้ที่ `STATIC_PAGES` จุดเดียว — ไม่ต้องใช้ router library |
| Shell | `App.tsx` `Shell`: header sticky (โลโก้ · ค้นหา · VIP · 💬 feedback · ตั้งค่า) + main + footer (privacy/terms/VIP) | แยกเป็น `AppShell` + `BottomNav` + `DesktopNav` |
| Registry | หมวด `section`/`tool`/catalog, `featured`, `flattenSmallSections` (หมวดเล็กถูกยกขึ้นระดับบน) | Categories tab/grid อ่านจาก `registry.roots()` เท่านั้น ไม่ hardcode |
| ค้นหา | `searchAll` ใน `App.tsx` (ชื่อ/คำอธิบาย/ชื่อหมวด) · ตัวกรองในหมวด `HomeView` (> 8 รายการ, dynamic อยู่แล้ว) | ใช้ของเดิม ไม่เขียน logic ใหม่ — ย้าย `searchAll` ไป `services` เพื่อใช้ร่วม |
| Favorites | `app/personal.ts` (localStorage) · ติดดาวเครื่องมือ/รายการ = **สิทธิ์ VIP `favorites`** · `FavoritesStrip` บนหน้าแรก | แท็บ "รายการโปรด" ต้องเคารพสิทธิ์: ไม่ใช่ VIP → Empty state อธิบาย + ลิงก์ VIP (ไม่ปลดล็อก) |
| Settings | `ThemePicker` = ปุ่ม header เปิด Modal sheet (3 กลุ่มแล้ว + preview + ค่าเริ่มต้น) | แยกเนื้อหาเป็น `SettingsPanel` ใช้ได้ทั้ง sheet (desktop) และหน้า `/settings` (มือถือผ่าน More) — ระบบเก็บค่าเดิม (`useTheme`, `useColorMode`, `sound`, `vipState`) ไม่เปลี่ยน |
| VIP | `vipState` + `VipPage` (`/vip`), perks: colors/themes/favorites/skins/sounds/... | ไม่แตะ logic/สิทธิ์ แค่ย้ายจุดเข้า |
| Feedback | `FeedbackButton` (ไอคอน 💬 + Modal) | = "ช่องทางติดต่อ" ในหน้า More |
| Fixed/Sticky เดิมที่ชนกับ Bottom Nav | `Toast` (bottom 24px) · `CompareToolbar` (fixed bottom 0, z40) · `.stickyPick` catalog (sticky bottom) · `UpdateBanner` (bottom + safe-area) · `Modal` sheet (z50) · Pull-to-refresh (top) | ต้องยกขึ้นด้วยตัวแปร `--bottom-nav-h` (ดูข้อ 4) |
| Tests/QA | `App.test.tsx` 52 เทส · `check:browser` · `check:qa` (crawler: h1, overflow, console, ลิงก์ในหน้า) · `check:responsive` 6 widths | เทสเดิมอ้าง `searchbox 'ค้นหาเครื่องมือ'`, `button 'ตั้งค่า'`, breadcrumb — ต้องอัปเดตตาม |

## 2. ช่องว่างเทียบกับเป้าหมาย
1. ไม่มี navigation ถาวร — ไปหมวด/โปรด/ตั้งค่า ต้องกลับหน้าแรกหรือเปิดปุ่มใน header
2. มือถือ header 2 แถว (~110px) เพราะช่องค้นหาอยู่ใน header ทุกหน้า
3. ไม่มีหน้า "หมวดหมู่", "รายการโปรด", "เพิ่มเติม", "ตั้งค่า" เป็นหน้าของตัวเอง
4. หน้าเครื่องมือไม่มีปุ่มกลับแบบแอป (มี breadcrumb) และปุ่มดาวอยู่ข้างชื่อ
5. หน้าแรก: หมวดเป็นรายการแนวตั้งยาว (ภาพ ref เป็น grid ไอคอน 3 คอลัมน์)
6. การเปลี่ยนหน้า: เลื่อนขึ้นบนสุดเสมอ แม้กดย้อนกลับ (ควรคืนตำแหน่งเดิมเมื่อ Back)

## 3. Information Architecture ใหม่
| เส้นทาง | มือถือ (< 768) | Desktop (≥ 1024) / Tablet |
|---|---|---|
| `/` หน้าแรก | Header กะทัดรัด (โลโก้ · VIP · ⚙) → ค้นหา → ยอดนิยม (carousel) → หมวดหมู่ (grid 3 คอลัมน์) → โปรด (ถ้ามี) | Header แถวเดียว: โลโก้ · nav ข้อความ (หน้าแรก/หมวดหมู่/รายการโปรด) · ค้นหา · VIP · ⚙ · 💬 |
| `/categories` **ใหม่** | grid หมวดทั้งหมดพร้อมจำนวนเครื่องมือ (= `registry.roots()`) | เหมือนกัน grid 3–4 คอลัมน์ |
| `/favorites` **ใหม่** | VIP: เครื่องมือ+รายการที่ติดดาว (reuse `FavoritesStrip` เป็น list) · ไม่ใช่ VIP: empty state 🔒 + "ดู VIP" | เหมือนกัน |
| `/more` **ใหม่** (มือถือเท่านั้น; desktop redirect → `/`) | รายการ: ตั้งค่า · VIP · ส่งความคิดเห็น · ติดตั้งแอป · นโยบาย · เงื่อนไข · เวอร์ชัน | — (อยู่ใน header/footer แล้ว) |
| `/settings` **ใหม่** | หน้าเต็มของ `SettingsPanel` | ปุ่ม ⚙ ยังเปิด sheet เหมือนเดิม; เปิด URL ตรงก็แสดงหน้าเต็ม |
| `/<section>` | แถบบน: ← ชื่อหมวด (🔍 เมื่อ > 8) · หัวหมวด (ไอคอน ชื่อ คำอธิบาย จำนวน) · รายการการ์ด | breadcrumb เดิม + grid |
| `/<tool>` | แถบบน: ← (กลับ parent) · ชื่อ · ☆ · workspace · เครื่องมืออื่น | breadcrumb เดิม + 2 คอลัมน์ input/result (มีแล้ว) |

ชื่อ `categories/favorites/more/settings` ต้องไม่ชนกับ id ใน registry — เพิ่มเทสกันชน (ตอนนี้ไม่ชน)

## 4. Bottom Navigation — ผลกระทบทุกหน้า
- แสดงเฉพาะ `< 768px` (CSS media + ไม่ render บน desktop ไม่จำเป็น — ซ่อนด้วย CSS เพื่อเลี่ยง hydration/resize logic)
- 4 แท็บ: หน้าแรก `/` · หมวดหมู่ `/categories` · รายการโปรด `/favorites` · เพิ่มเติม `/more` — ใช้ `<nav aria-label="เมนูหลัก">` + `<a href>` + `aria-current="page"`; ใช้ `navigate()` เดิม (ไม่ reload)
- Active state: หน้าแรก=`/`; หมวดหมู่=`/categories` **และทุกหน้า section/tool** (อยู่ในโลกหมวด); โปรด; เพิ่มเติม=`/more`, `/settings`, `/vip`, `/privacy`, `/terms`
- ความสูง 56px + `env(safe-area-inset-bottom)` → token `--bottom-nav-h`; `main` padding-bottom = `--bottom-nav-h` + space
- ต้องยกตามตัวแปรเดียวกัน: Toast, CompareToolbar (วางเหนือ nav), `.stickyPick`, UpdateBanner
- **หน้าเครื่องมือ: แสดงต่อ** (สม่ำเสมอ, กลับไปหน้าอื่นได้ทันที) ยกเว้น: ขณะ Modal/sheet เปิด (overlay บังอยู่แล้ว), ขณะคีย์บอร์ดเปิด (ซ่อนเมื่อ input โฟกัสบนมือถือ — ป้องกัน nav ลอยทับช่องกรอก), และโหมดเต็มจอของนับคะแนน (fullscreen element อยู่แล้ว)
- PWA ติดตั้งแล้ว (standalone) ใช้ได้เหมือนกัน · `web/index.html` viewport ยัง**ไม่มี** `viewport-fit=cover` → `env(safe-area-inset-*)` เป็น 0 บน iPhone; Phase 2 ต้องเพิ่ม (และตรวจ header ด้านบนกับ notch)
- หน้า 404 / privacy / terms / vip: แสดง nav (แท็บเพิ่มเติม active สำหรับ static)

## 5. Desktop / Tablet
- ไม่มี bottom nav · Header แถวเดียวเดิม + ลิงก์ข้อความ 3 รายการ (หน้าแรก · หมวดหมู่ · รายการโปรด) ระหว่างโลโก้กับค้นหา, active underline · ⚙ เปิด sheet, 💬, VIP คงเดิม
- ไม่ทำ sidebar: เครื่องมือมี ~35 หน้า ใช้ header + grid พอ และไม่กินพื้นที่ workspace
- Tablet (768–1023): header แบบ desktop, grid 2–3 คอลัมน์
- Workspace จำกัดกว้าง (`--container` 1200 มีอยู่; form เดี่ยวใช้ `--content-narrow` 720)

## 6. Header มือถือ
- หน้าแรก: แถวเดียว 56px (โลโก้+ชื่อ · VIP · ⚙) ช่องค้นหาเป็นส่วนของเนื้อหาหน้าแรก (ไม่ sticky) 
- หน้าอื่น: แถวเดียว ← · ชื่อหน้า · ปุ่มเฉพาะหน้า (🔍 ค้นหา หรือ ☆) — ค้นหาทั่วเว็บกดไอคอน 🔍 → ไปหน้าแรกโฟกัสช่องค้นหา
- ค้นหา keyboard shortcut `/` เดิมยังทำงาน

## 7. Scroll & interaction
- เก็บ scrollY ต่อ history entry (`history.state`) → ย้อนกลับคืนตำแหน่งเดิม, ไปหน้าใหม่ขึ้นบนสุด (แก้ใน `useRoute` จุดเดียว)
- active/pressed feedback ด้วย `:active` background (ไม่เพิ่ม animation หน้า)
- ไม่เพิ่ม library; ไม่เพิ่ม storage ใหม่ (แท็บโปรดอ่านจาก `personal.ts` เดิม)

## 8. Component plan
| Component | ใหม่/แก้ | ไฟล์ |
|---|---|---|
| `AppShell` (header/main/footer/bottom nav) | แยกจาก `Shell` | `app/AppShell.tsx` |
| `BottomNav` | ใหม่ | `app/BottomNav.tsx` + css |
| `DesktopNav` (ลิงก์ใน header) | ใหม่ | `app/DesktopNav.tsx` |
| `TopBar` (← ชื่อ action) มือถือ | ใหม่ | `ui/TopBar.tsx` |
| `CategoryGrid` (ไอคอน tile) | ใหม่ ใช้ `toolCount` เดิม | `features/home/CategoryGrid.tsx` |
| `CategoriesPage`, `FavoritesPage`, `MorePage`, `SettingsPage` | ใหม่ (บาง) | `features/{home,more}/` |
| `SettingsPanel` | แยกจาก `ThemePicker` (ไม่เปลี่ยน logic) | `theme/SettingsPanel.tsx` |
| `FavoritesStrip` | เพิ่มโหมด list | แก้ |
| `searchAll` | ย้ายจาก App → `src/services/categorySearch.ts` | แก้ (เพิ่มเทส) |
| `useRoute` | เพิ่ม static pages + scroll restore | แก้ |
| Toast / CompareToolbar / stickyPick / UpdateBanner | ใช้ `--bottom-nav-h` | แก้ CSS |
| `tokens.css` | `--bottom-nav-h`, `--topbar-h` | แก้ |
| `qa-crawl` / `responsive-check` / `check:browser` | เพิ่ม route ใหม่ + ตรวจ nav ไม่บังเนื้อหา | แก้ |

## 9. ความเสี่ยง
| ความเสี่ยง | ป้องกัน |
|---|---|
| Nav บังปุ่ม/ช่องกรอกด้านล่าง (CompareToolbar, sticky ปุ่ม, Toast) | ตัวแปรเดียว + `check:responsive` ตรวจ element ล่างสุดอยู่เหนือ nav |
| คีย์บอร์ดมือถือดัน fixed nav ขึ้นทับ input (iOS) | ซ่อน nav เมื่อ input/textarea โฟกัส |
| ผู้ใช้ไม่ใช่ VIP กดแท็บโปรดแล้วเจอแต่ล็อก | อธิบายชัด + ลิงก์ VIP; ไม่เปลี่ยนสิทธิ์ (ถ้าต้องการเปิด favorites ฟรี = เปลี่ยนนโยบาย VIP ต้องอนุมัติแยก) |
| เพิ่ม route ใหม่กระทบ sitemap/SEO/health-check | static pages ไม่ใส่ sitemap (เหมือน privacy/terms); qa-crawl รู้จักแล้ว |
| เทส UI เดิมพังจาก header ใหม่ | คง accessible name เดิม (`ค้นหาเครื่องมือ`, `ตั้งค่า`) |
| Bundle โต | หน้าใหม่ lazy เหมือน privacy/terms; คาด < +5 kB หลัก |

## 10. ลำดับ Phase (รออนุมัติทีละ Phase)
2. App Shell + BottomNav + DesktopNav + routes ใหม่ (หน้าว่างบาง ๆ ก่อน) + scroll restore + safe-area + ยกของ fixed
3. หน้าแรก (header กะทัดรัด, grid หมวด) + `/categories` + หน้า section (TopBar, ค้นหาในหมวดเดิม)
4. หน้าเครื่องมือ: TopBar ← ☆, ตรวจ calculator/bill/score/random(wheel/dice/coin/list)/time/text/catalog
5. `/settings` + `/more` + `/favorites` + VIP lock states
6. QA ครบ + `FINAL_QA_REPORT.md` / `CHANGELOG.md`

## 11. คำถามที่ต้องตัดสินใจ
1. แท็บ "รายการโปรด" สำหรับคนที่ไม่ใช่ VIP: แสดงหน้าล็อกพร้อมคำอธิบาย (แนะนำ, ไม่เปลี่ยนระบบ VIP) หรือซ่อนแท็บ?
2. Bottom nav บนหน้าเครื่องมือ: แสดงตลอด (แนะนำ) ยกเว้นตอนพิมพ์
3. Desktop: header + ลิงก์ (แนะนำ) หรือ sidebar
