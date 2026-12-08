# UI/UX Audit — AumMondex (Phase 1, 2026-12-08)

ขอบเขต: public web (`web/src`) เท่านั้น — ไม่แตะ `admin/`, `supabase/`, ข้อมูล หรือ business logic

## 1. โครงสร้างปัจจุบัน
| หัวข้อ | สถานะ |
|---|---|
| Framework | React 19 + Vite 8 + TypeScript, CSS Modules, ไม่มี UI library/router library (dependencies น้อย ดีอยู่แล้ว) |
| Routing | `app/useRoute.ts` (History API เอง) → `/`, `/<categoryId>`, `?item=`, `privacy/terms/vip`, 404 |
| ข้อมูล | `CategoryRegistry` (`src/registry`) + `EntryRepository` ผ่าน `DataProvider`; หมวด `kind`: section / tool / catalog; `featured` = เครื่องมือยอดนิยม (ไม่มี analytics) |
| เครื่องมือ | `features/tools/toolRegistry.ts` map `toolId` → lazy component (ไม่ hardcode หมวดใน UI) |
| State | React state ในแต่ละ component + context (`DataContext`, `vipState`, `Toast`) — ไม่มี global store (เหมาะสม) |
| Storage | localStorage: ธีม/โหมดสี (`theme/*`), เสียง (`app/sound.ts`), รายการโปรด (`app/personal.ts`), VIP (`vipState`) |
| Design tokens | `styles/tokens.css` (สี/spacing/type/radius/shadow + dark mode) · ธีมสีหลัก `theme/themes.ts` · ธีมพื้นหลัง VIP `bgThemes.ts`/`vipThemes.css` |
| Shared UI | `ui/` Button(primary/secondary/ghost/accent), Card, Input/Select/Checkbox/Textarea, Modal(+sheet), EmptyState/LoadingState, Toast, Icon(SVG), Badge, ErrorBoundary |
| Error handling | ErrorBoundary ต่อ route + chunk-load fallback (`Reloading`) + validation ใน calculator |
| QA | vitest (231), `check:browser` 3 viewports, `check:qa` ทุก route × 2 viewports (overflow/console/h1) |

## 2. สิ่งที่ทำงานได้ดี (รักษาไว้)
- สถาปัตยกรรม registry-driven: เพิ่มหมวด/เครื่องมือแก้จุดเดียว; UI ไม่ hardcode หมวด
- ค้นหาครอบคลุมทุกระดับ (`searchCategories`): ชื่อ/คำอธิบาย, Enter เปิดผลเดียวได้ทันที
- Accessibility พื้นฐานดี: skip link, `:focus-visible`, label ครบใน `Field`, `aria-invalid`/`role=alert`, `prefers-reduced-motion`, input ≥16px (กัน iOS zoom)
- Lazy loading เครื่องมือ/หน้า legal/VIP, bundle หลักลดแล้ว ~48%
- Dark mode + สีหลัก themable ผ่าน CSS variable ตัวเดียว (`--primary-rgb`)
- ไม่มี third-party request, ไม่ต้องสมัคร

## 3. สิ่งที่ควรปรับปรุง
### Visual (ขัดกับ Minimal Utility)
- **Liquid Glass**: พื้นหลัง radial gradient 3 ชั้น + `backdrop-filter` + glass border/highlight ทุก Card/Button/Input → ดูหนา เงาซ้อน 3 ชั้น (`--shadow-md` + outline + highlight) และเสียงานบนมือถือ (มี workaround iOS แยก)
- radius ใหญ่ (`--radius-lg` 22px) + ปุ่ม pill ทุกปุ่ม → ใกล้ Bubble UI
- สี hardcode ใน feature CSS (RandomTools 9, CatalogView 5, BillSplit 5, ...) แทน token
- Breakpoints กระจัดกระจาย 12 ค่า (420/480/599/600/639/640/768/899/900/960/1000/1100)
- Dark-mode token ซ้ำกัน 2 ชุด (`[data-mode=dark]` กับ `prefers-color-scheme`) — แก้ที่เดียวลืมอีกที่ได้ง่าย

### Header
- มีช่องค้นหาใน header ทุกหน้า แต่ผลค้นหาแทนที่เนื้อหาหน้า (ไม่มี dropdown/คีย์ลูกศร) → ไม่รู้ว่าอยู่หน้าไหน
- label ค้นหาเป็น "ค้นหาหมวดหมู่" ไม่ตรง placeholder "ค้นหาเครื่องมือ"
- ปุ่ม 💬 feedback เป็นไอคอนอย่างเดียว ต้องตรวจ tooltip/`title`; ปุ่ม "ตั้งค่า" รวมเสียง/โหมด/ธีมใน sheet เดียว

### Homepage
- ลำดับ: InstallCard → ยอดนิยม → รายการโปรด → ทุกหมวด — InstallCard มาก่อนเครื่องมือ (ดันเนื้อหาหลักลง)
- ยอดนิยมเป็น chip (ไอคอน+ชื่อ) ไม่มีคำอธิบาย, scroll แนวนอนไม่มี affordance ว่ามีต่อ
- การ์ดหมวดตัดคำอธิบายด้วย `line-clamp: 2` (ขัด requirement "ห้ามตัด ellipsis") — ควรเขียนคำอธิบายให้สั้นแทน
- จำนวนเครื่องมือแสดงเฉพาะ `section`

### Category / Tool pages
- ปุ่ม "กลับ" เป็น ghost ปุ่มเดียว — ไม่มี breadcrumb ครบลำดับ (หน้าแรก › หมวด › เครื่องมือ)
- ไม่มี search/filter ภายในหมวด (หมวดเครื่องคำนวณ 40 ตัว)
- RelatedTools เป็น chip ไม่มีคำอธิบาย
- ไม่มี Tool layout มาตรฐาน: header/input/result แต่ละเครื่องมือเขียน CSS เอง (Calculator, BillSplit, Random, Score, Time, Text)
- Result: มี Toast/คัดลอกในบางเครื่องมือ ไม่สม่ำเสมอ; ไม่มี `ResultCard`/`ErrorState` กลาง

### Tool-specific
- **ScoreCounter**: "รีเซ็ตคะแนน" ไม่มี confirmation, เป็น ghost อยู่ใกล้ปุ่มเพิ่มคะแนน
- **BillSplit**: "เริ่มใหม่" ลบทั้งหมดไม่มี confirmation; ชื่อยอดรวมถูกตัด ellipsis (`.totalHead strong`)
- **Random tools**: สีเฉพาะ hardcode (อนุญาตได้) แต่ควรผูกกับ token เพื่อ dark mode
- Dice/Wheel/Coin theme ยังไม่มีในตั้งค่า (ไม่มีระบบเดิม) — **ไม่สร้างใหม่ใน Phase นี้**; เสนอใน Phase 4 หากต้องการ

### Settings
- รวมอยู่ใน Modal sheet เดียว (เสียง → โหมดสี → สีหลัก/ธีม VIP) ยาวบนมือถือ, ไม่มี Reset to default, preview มีเฉพาะ swatch
- Apply ทันที (ดี) — ปุ่ม "เสร็จสิ้น" เพียงปิด sheet

## 4. Components
| ใช้ซ้ำได้แล้ว | Button, Card, Input/Select/Textarea/Checkbox, Modal, EmptyState, LoadingState, Toast, Icon, Badge, ErrorBoundary |
|---|---|
| เพิ่มใน Phase 1 | `Button variant="danger"`, `ErrorState`, `ConfirmDialog` |
| ควรแยกออก (Phase 2–4) | AppHeader + SearchBar (จาก `App.tsx`), Breadcrumb (แทนปุ่ม back), ToolCard/CategoryCard (จาก `HomeView`/`QuickLinks`/`RelatedTools` ที่มี markup คล้ายกัน 3 จุด), ToolHeader (`CategoryIntro`), ResultCard + CopyButton, SettingsSection + SegmentedControl (จาก `ThemePicker`) |

## 5. Responsive
- ไม่พบ horizontal overflow (`check:qa` ผ่าน) — ต้องรักษา
- ยังไม่ทดสอบครบ 375/390/430/768/1024/1440 (เดิม 3 viewports) → เพิ่มใน Phase 5
- เครื่องมือมี sticky ปุ่มสุ่มล่างจอบนมือถือ — ต้องตรวจ safe-area (`--safe-bottom` เพิ่มแล้ว)
- `--container` 1200px ใช้กับทุกหน้า → หน้าเครื่องมือ/ตั้งค่ากว้างเกินบน desktop (`--content-narrow` เพิ่มแล้ว)

## 6. ความเสี่ยงต่อระบบเดิม
| ความเสี่ยง | การป้องกัน |
|---|---|
| เปลี่ยน token glass → solid กระทบ VIP bg themes (`vipThemes.css` พึ่ง surface โปร่งใส) | Phase 4 ตรวจทุก bg theme; เก็บ token เดิมไว้ ปรับค่าแทนลบชื่อ |
| เปลี่ยน markup การ์ด/ค้นหา ทำให้ test (`App.test.tsx`, `check:browser`, `check:qa`) ที่หา role/ข้อความพัง | แก้ test พร้อม UI, คง accessible name เดิมเมื่อทำได้ |
| ย้ายค้นหาไป dropdown กระทบ "Enter เปิดผลเดียว" | คงพฤติกรรมเดิม + เพิ่มคีย์ลูกศร |
| แก้ BillSplit/Calculator UI แตะสูตร | ห้ามแตะ `src/calculators`; มีเทสสูตรครอบอยู่ |
| ลบ ellipsis แล้วคำอธิบายยาวดันการ์ด | ย่อคำอธิบายใน registry (`description`) ไม่ใช่ซ่อน |

## 7. ข้อเสนอที่ต้องอนุมัติก่อนทำ
1. เลิก Liquid Glass ใน light/dark default (solid surface + border + เงาเบา) — คง glass เฉพาะ VIP bg themes
2. รวม dark-mode token เป็นชุดเดียว (ลดซ้ำ) — เปลี่ยน CSS อย่างเดียว ไม่เปลี่ยนพฤติกรรม
3. Dice/Wheel/Coin themes = ฟีเจอร์ใหม่ (ไม่มีระบบเดิม) — ทำหรือไม่
