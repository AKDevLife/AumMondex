# AumMondex

เว็บช่วยตัดสินใจและเครื่องมือประจำวัน (ภาษาไทย) — ไอเดียกิจกรรม, กินอะไรดี, เครื่องคำนวณ 34 ตัว, สุขภาพและฟิตเนส, สุ่มตัวเลข — ขับเคลื่อนด้วย Category Registry (เพิ่มหมวดได้โดยไม่แก้ UI)

- Public: https://aum-mon-dex.vercel.app · Admin: https://aum-mon-dex-admin.vercel.app
- Stack: TypeScript · React 19 · Vite · Vitest · Playwright · Supabase (Postgres + RLS)

```bash
npm install
npm run dev          # เว็บสำหรับพัฒนา
npm test             # unit + UI tests
npm run typecheck
npm run build        # core + web → dist/web
npm run admin:prod   # Admin (Supabase) http://127.0.0.1:5175/prod.html
npm run check:health # ตรวจเว็บจริง + Supabase
```

## เอกสาร
| เรื่อง | ไฟล์ |
|---|---|
| สถาปัตยกรรม | [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) |
| รายการฟีเจอร์ | [docs/FEATURES.md](docs/FEATURES.md) |
| โครงสร้างข้อมูล | [docs/DATA_STRUCTURE.md](docs/DATA_STRUCTURE.md) |
| สูตรคำนวณ | [docs/FORMULAS.md](docs/FORMULAS.md) |
| แหล่งข้อมูลและลิขสิทธิ์ | [docs/DATA_SOURCES.md](docs/DATA_SOURCES.md) |
| Testing checklist | [docs/TESTING.md](docs/TESTING.md) |
| Deployment | [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) |
| สถานะโครงการ / Known issues | [docs/PROJECT_STATUS.md](docs/PROJECT_STATUS.md) |
| กฎสำหรับ AI agent | [CLAUDE.md](CLAUDE.md) |
