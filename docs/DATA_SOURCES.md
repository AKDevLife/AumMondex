# Data Sources & Licenses

ตรวจสอบล่าสุด: 2026-12-02 · สถานะ: **ไม่มีข้อมูลหรือ API ภายนอก** — ใช้เชิงพาณิชย์ได้

## หลักการ
1. Local data เป็นหลัก: `data/*.json` (seed/fallback) → Supabase (production) ผ่าน `EntryRepository` เดียวกัน
2. คำนวณด้วย TypeScript ในเบราว์เซอร์ (`src/calculators`) — ไม่ส่งข้อมูลผู้ใช้ไปที่ใด
3. ข้อมูลแยกจาก UI: หมวด/ฟิลด์/ฟิลเตอร์อยู่ใน `CategoryRegistry`; เพิ่มหมวด = เพิ่ม `CategoryDefinition` + data file (หรือ `CalculatorSpec`) ไม่ต้องแก้ UI
4. ห้าม scrape, ห้ามใช้ภาพ/ข้อความที่มีลิขสิทธิ์, ห้าม API ที่มีเงื่อนไข non-commercial
5. API ภายนอกที่อนุญาต: Supabase (backend ของโปรเจกต์เอง) เท่านั้น — บังคับด้วย CSP `connect-src 'self' https://<project>.supabase.co` (`deploy/web/vercel.json`) และ test `tests/phase4-data.test.ts`

## ข้อมูลในระบบ
| ไฟล์ | หมวด | จำนวน | ที่มา | License |
|---|---|---|---|---|
| `data/food.json` | กินอะไรดี | 30 | เขียนเอง (ชื่อเมนูทั่วไป) | ของโปรเจกต์ |
| `data/ideas-daily.json` | วันนี้ทำอะไรดี | 20 | เขียนเอง | ของโปรเจกต์ |
| `data/ideas-social.json` | กิจกรรมกับคนอื่น | 20 | เขียนเอง | ของโปรเจกต์ |
| `data/ideas-creative.json` | ไอเดียสร้างสรรค์ | 20 | เขียนเอง | ของโปรเจกต์ |
| `data/ideas-challenge.json` | ชาเลนจ์ | 20 | เขียนเอง | ของโปรเจกต์ |
| `data/fitness-activities.json` | สุ่มกิจกรรมออกกำลังกาย | 20 | เขียนเอง | ของโปรเจกต์ |
| `data/fitness-moves.json` | สุ่มท่าออกกำลังกาย | 16 | เขียนเอง | ของโปรเจกต์ |

ไม่มีรูปภาพ ฟอนต์ภายนอก หรือ icon pack (ใช้ emoji ของระบบ) · ไอคอนแอป `web/public/icons/*` สร้างเอง (โลโก้ "AM")

## สูตรคำนวณ
สูตรคณิตศาสตร์/การเงิน/สุขภาพเป็นข้อเท็จจริงทางวิชาการ (ไม่มีลิขสิทธิ์) — เขียนโค้ดเอง และอ้างอิงงานต้นทางใน UI ("สูตรและข้อจำกัด") และ `docs/FORMULAS.md` (WHO, Mifflin-St Jeor, Tanaka, Karvonen, Devine, Compendium of Physical Activities — ใช้เฉพาะค่าตัวเลข MET ไม่ได้คัดลอกข้อความ)
- ภาษีไทย (`src/calculators/thaiTax.ts`): อัตราภาษีเงินได้บุคคลธรรมดา (ป.รัษฎากร ม.48(1), พ.ร.ฎ. ฉบับที่ 470), ค่าใช้จ่าย 50% ≤100,000, ลดหย่อนส่วนตัว 60,000, อัตราหัก ณ ที่จ่ายตาม ท.ป.4/2528 — ข้อเท็จจริงตามกฎหมาย (ไม่มีลิขสิทธิ์) จากกรมสรรพากร rd.go.th · **ต้องตรวจทุกปีภาษี**

## Dependencies
- ตรวจด้วย `npm run check:licenses` (ไม่ต้องใช้เน็ต) — allowlist: MIT, ISC, 0BSD, BSD-2/3, Apache-2.0, BlueOak-1.0.0, CC0, Unlicense
- Production (ที่อยู่ใน bundle): 13 แพ็กเกจ — MIT 12, 0BSD 1 ✅ (เพิ่ม `qrcode-generator` MIT — ตัวสร้าง QR, ไม่มี dependency ต่อ)
- Dev-only (ไม่ส่งถึงผู้ใช้): MIT/Apache-2.0/ISC/BSD/BlueOak + MPL-2.0 ×3 (lightningcss — ใช้เชิงพาณิชย์ได้, เป็น build tool)
- บริการที่มีค่าใช้จ่าย: Supabase Free plan, Vercel — ไม่มี API รายเดือนเพิ่ม

## แม่แบบเมื่อเพิ่มแหล่งข้อมูลภายนอก (ต้องได้รับอนุมัติก่อน)
| ชื่อแหล่ง | URL | License | Attribution | วันที่ตรวจสิทธิ์ | ขอบเขตเชิงพาณิชย์ |
|---|---|---|---|---|---|
| วันหยุดสถาบันการเงิน (ธนาคารแห่งประเทศไทย) | https://www.bot.or.th/th/financial-institutions-holiday.html | ข้อเท็จจริง (วันที่/ชื่อวันหยุดตามประกาศราชการ) ไม่มีลิขสิทธิ์ | อ้างอิง ธปท. ในคอมเมนต์และสูตร | 2026-12-03 | ใช้ได้ — คัดลอกเฉพาะวันที่และชื่อวันหยุด ไม่ใช้เนื้อหา/โลโก้ ธปท. · ข้อมูลฝังในโค้ด ไม่เรียก API ตอนใช้งาน |
และเพิ่ม `source`/`license` ใน entry (ดู `ImportSource` ในประวัติ git `3a355ae`)
