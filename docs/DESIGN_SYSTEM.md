# Design System — Minimal Utility

แหล่งจริง: `web/src/styles/tokens.css` · component: `web/src/ui/` · ห้ามใช้สี/ขนาด hardcode ใน feature CSS (ยกเว้นสีตกแต่งของ Wheel/Dice/Coin)

## Tokens
| กลุ่ม | Token | ค่า (light) |
|---|---|---|
| Background | `--color-bg` | #F8FAFC |
| Surface | `--color-surface-solid` | #FFFFFF |
| Text | `--color-text` / `--color-text-strong` / `--color-text-muted` | #1E293B / #0F172A / #475569 (7.2:1) |
| Border | `--color-border` / `--color-border-strong` | #E2E8F0 / #CBD5E1 |
| Primary (Dark Blue, themable) | `--color-primary` / `-hover` / `-soft` / `-strong` | #2563EB / #1D4ED8 / #EFF6FF / #1E40AF |
| Accent (Mint/Emerald) | `--color-accent` / `-soft` / `-text` | #10B981 / #ECFDF5 / #047857 |
| Danger | `--color-danger` / `-hover` / `-soft` | #DC2626 / #B91C1C / #FEF2F2 |
| Warning | `--color-warning(-soft/-text)` | amber |
| Focus | `--color-focus` | = primary, outline 2px offset 2px |
| Spacing | `--space-1…10` | 4 · 8 · 12 · 16 · 20 · 24 · 32 · 40 |
| Type | `--font-sans` (Noto Sans Thai → Sarabun → system) · `--text-xs…display` | 12 · 14 · 16 · 18 · 22 · 28 · 48 px, line-height 1.6 |
| Radius | `--radius-sm` 10 · `--radius-control` 12 · `--radius-card` 16 · `--radius-full` (chip/segmented เท่านั้น) | |
| Shadow | `--shadow-card` (การ์ด) · `--shadow-md` (popover) · `--shadow-lg` (dialog) | เบา |
| Control height | `--control-h-sm/md/lg` | 36 / 44 / 52 (44 = touch target ขั้นต่ำ) |
| Icon | `--icon-sm/md/lg` · `--icon-tile` | 16 / 20 / 24 · กล่องไอคอนการ์ด 40 |
| Width | `--container` 1200 · `--content-narrow` 720 (หน้าเครื่องมือ/ตั้งค่า) | |
| Motion | `--duration` 160ms · เคารพ `prefers-reduced-motion` | |
| Safe area | `--safe-bottom` | ใช้กับ sticky bar ล่างจอ |

Dark mode: token ชื่อเดียวกัน override ที่ `:root[data-mode=dark]` และ `prefers-color-scheme` — component ห้ามเขียนสีแยก dark เอง

## Typography
- H1 หน้า: `--text-2xl` 700 · H2 section: `--text-lg` 700 · ชื่อการ์ด: `--text-base` 600 · คำอธิบาย: `--text-sm` muted
- ตัวเลขผลลัพธ์: `--text-2xl`–`--text-display` 700, `font-variant-numeric: tabular-nums`
- Input ≥ 16px เสมอ (กัน iOS zoom)

## Breakpoints (mobile-first, ใช้ `min-width`)
| ชื่อ | ค่า | ใช้ |
|---|---|---|
| base | < 480 | 1 คอลัมน์, การ์ดแนวนอน |
| sm | 480 | 2 คอลัมน์สำหรับการ์ดเล็ก |
| md | 768 | 2–3 คอลัมน์, container padding 24 |
| lg | 1024 | tool layout input | result สองคอลัมน์ |
| xl | 1280 | ไม่ขยายเกิน `--container` |

ทุกไฟล์ใช้ชุดนี้แล้ว (479/767 = max-width คู่กัน) · ตรวจด้วย `npm run check:responsive`
ทดสอบที่ 375 · 390 · 430 · 768 · 1024 · 1440 — ไม่มี horizontal overflow

## Components
| Component | ไฟล์ | สถานะ |
|---|---|---|
| Button `primary` / `secondary` / `ghost` / `danger` / `accent` · size sm/md/lg · `icon`/`iconOnly` (ต้องมี label) | `ui/Button.tsx` | มี · `danger` เพิ่ม Phase 1 |
| Input / Select / Textarea / Checkbox (label บังคับ, error/hint) | `ui/Field.tsx` | มี |
| Card | `ui/Card.tsx` | มี (solid) |
| Modal (dialog/sheet) | `ui/Modal.tsx` | มี |
| ConfirmDialog — ยืนยันการลบ/รีเซ็ต | `ui/ConfirmDialog.tsx` | เพิ่ม Phase 1 |
| EmptyState / LoadingState / ErrorState | `ui/States.tsx` | `ErrorState` เพิ่ม Phase 1 |
| Toast | `ui/Toast.tsx` | มี |
| Breadcrumb | `ui/Breadcrumb.tsx` | มี |
| ToolCard (= CategoryCard, `compact` สำหรับแถวเลื่อน) | `ui/ToolCard.tsx` | มี |
| Header + Search | `app/App.tsx` | อยู่ใน App (ใช้จุดเดียว ไม่แยก) |
| ToolHeader | `CategoryIntro` ใน `catalog/CatalogView.tsx` | ใช้ร่วมทุกเครื่องมือ |
| Result + Copy | `CalculatorView` / `RandomTools.Layout` | layout กลางต่อประเภท |
| SettingsSection, ThemeSelector | `theme/ThemePicker.tsx` | มี (ใช้ภายใน) |

### กฎการใช้
- 1 Primary button ต่อพื้นที่การกระทำ · Danger ใช้กับลบ/รีเซ็ตเท่านั้นและผ่าน `ConfirmDialog` เมื่อข้อมูลหาย
- ปุ่มไอคอนอย่างเดียวต้องมี accessible label (+ `title` เป็น tooltip)
- Placeholder = ตัวอย่าง ไม่ใช่ label · ใช้ `inputMode="decimal"` กับตัวเลข
- คำอธิบายการ์ดไม่ตัด ellipsis — เขียนให้ ≤ ~60 ตัวอักษรใน registry
- สถานะไม่สื่อด้วยสีอย่างเดียว (มีข้อความ/ไอคอนประกอบ)
- ห้ามสร้าง abstraction ใหม่ถ้าใช้ซ้ำไม่ถึง 2 จุด
