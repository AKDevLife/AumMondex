import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { VIP_LIMITS, VIP_PAYMENT_QR, VipRateLimitError, validateSlip, validateVipEmail, type VipService, type VipStatus } from '@core';
import { qrMatrix, qrSvgPath } from '@core/services/qr';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { Input } from '../../ui/Field';
import s from './VipPage.module.css';

/** What VIP unlocks (product decision 2026-12-07, docs/PRODUCT_DIRECTION.md). */
const PERKS = [
  ['🎨', 'สีหลักทุกสี + เลือกสีเองจากวงล้อสี'],
  ['🌗', 'ธีมพิเศษ เช่น พาสเทล, AMOLED ดำสนิท, ธีมเทศกาล'],
  ['🎵', 'เพลงพื้นหลังหลายแนว และเสียงปุ่มหลายแบบ'],
  ['🎲', 'สกินลูกเต๋า ธีมวงล้อ และลายเหรียญ'],
  ['🧾', 'รูปสรุปหารบิลหลายเทมเพลต ไม่มีลายน้ำ ใส่ชื่อทริปหรือร้านได้'],
  ['🏆', 'นับคะแนน: สีประจำผู้เล่น เสียงตอนนำ โหมดเต็มจอ'],
  ['📱', 'เลือกไอคอนแอป และตรา VIP'],
] as const;

const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('th-TH', { day: 'numeric', month: 'long', year: 'numeric' });
const errText = (e: unknown) => (e instanceof Error ? e.message : 'เกิดข้อผิดพลาด ลองใหม่อีกครั้ง');

export function VipPage({ vip, onPrivacy }: { vip: VipService; onPrivacy: () => void }) {
  const [price, setPrice] = useState<number | null>(null);
  const [status, setStatusRaw] = useState<VipStatus | null | undefined>(undefined);
  const [replaced, setReplaced] = useState(false);
  // A replaced device is already signed out: show the notice, not a member card.
  const setStatus = (st: VipStatus | null) => { setReplaced(!!st?.replaced); setStatusRaw(st?.replaced ? null : st); };
  useEffect(() => {
    let live = true;
    vip.price().then((p) => live && setPrice(p)).catch(() => live && setPrice(null));
    vip.status().then((st) => live && setStatus(st)).catch(() => live && setStatus(null));
    const stop = vip.watch((st) => live && setStatus(st));
    return () => { live = false; stop(); };
  }, [vip]);

  const qr = useMemo(() => { const m = qrMatrix(VIP_PAYMENT_QR); return m ? qrSvgPath(m) : null; }, []);
  const priceText = price === null ? '…' : `${price.toLocaleString('th-TH')} บาท`;

  return (
    <article className={s.page} aria-labelledby="vip-title">
      <header className={s.hero}>
        <h1 id="vip-title">AumMondex <span className={s.vip}>VIP</span></h1>
        <p className={s.price}>{priceText} <span>/ เดือน</span></p>
        <p className={s.muted}>เครื่องมือทุกตัวยังใช้ฟรีเหมือนเดิม VIP คือของตกแต่งและลูกเล่นเพิ่ม เพื่อสนับสนุนการพัฒนาเว็บ</p>
      </header>

      <ul className={s.perks}>
        {PERKS.map(([icon, text]) => <li key={text}><span aria-hidden="true">{icon}</span>{text}</li>)}
      </ul>

      {replaced && (
        <Card className={s.status} role="alert">
          <p>🔒 <strong>อีเมลนี้เข้าสู่ระบบบนเครื่องอื่นแล้ว</strong> — VIP ใช้ได้ครั้งละ 1 เครื่อง (เครื่องที่เข้าสู่ระบบล่าสุด)</p>
          <p className={s.muted}>ต้องการใช้บนเครื่องนี้? ยืนยันอีเมลอีกครั้งด้านล่าง เครื่องอื่นจะหลุดแทน</p>
        </Card>
      )}
      {status && <StatusCard status={status} onSignOut={async () => { await vip.signOut(); setStatus(null); }} />}

      <section aria-labelledby="pay-title">
        <h2 id="pay-title">1. โอนเงินผ่าน PromptPay</h2>
        <Card className={s.payCard}>
          {qr && (
            <svg className={s.qr} viewBox={`0 0 ${qr.size} ${qr.size}`} shapeRendering="crispEdges" role="img" aria-label="QR Code สำหรับชำระเงิน">
              <rect width="100%" height="100%" fill="#fff" /><path d={qr.d} fill="#000" />
            </svg>
          )}
          <div>
            <p>สแกนด้วยแอปธนาคาร แล้วโอน <strong>{priceText}</strong></p>
            <p className={s.warn}>⚠️ QR ตัวอย่าง (ทดสอบ) — ยังไม่ต้องโอนจริง</p>
            <p className={s.muted}>เก็บสลิปไว้แนบในขั้นต่อไป</p>
          </div>
        </Card>
      </section>

      <RequestForm vip={vip} onPrivacy={onPrivacy} />
      {!status && <ActivateForm vip={vip} />}
    </article>
  );
}

function StatusCard({ status, onSignOut }: { status: VipStatus; onSignOut: () => void }) {
  return (
    <Card className={s.status} highlight={status.active}>
      <p><strong>{status.email}</strong></p>
      {status.active && status.vipUntil
        ? <p>👑 เป็น VIP ถึง <strong>{fmtDate(status.vipUntil)}</strong> — ต่ออายุก่อนหมด เวลาจะนับต่อจากวันหมดเดิม</p>
        : status.vipUntil
          ? <p>VIP หมดอายุเมื่อ {fmtDate(status.vipUntil)} — โอนและแนบสลิปเพื่อต่ออายุ</p>
          : <p>ยังไม่มีสถานะ VIP — ถ้าส่งสลิปแล้ว รอผู้ดูแลตรวจสอบ แล้วกลับมาดูอีกครั้ง</p>}
      <p className={s.small}>VIP ใช้ได้ครั้งละ 1 เครื่อง — ถ้าเข้าสู่ระบบด้วยอีเมลนี้บนเครื่องอื่น เครื่องนี้จะหลุดอัตโนมัติ</p>
      <Button size="sm" variant="ghost" onClick={onSignOut}>ออกจากระบบบนเครื่องนี้</Button>
    </Card>
  );
}

function RequestForm({ vip, onPrivacy }: { vip: VipService; onPrivacy: () => void }) {
  const [email, setEmail] = useState('');
  const [slip, setSlip] = useState<File | null>(null);
  const [error, setError] = useState<{ field: 'email' | 'slip' | 'form'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const ee = validateVipEmail(email), se = validateSlip(slip);
    if (ee || se) { setError(ee ? { field: 'email', text: ee } : { field: 'slip', text: se! }); return; }
    setBusy(true); setError(null);
    try { await vip.submitRequest(email, slip!); setSent(true); }
    catch (x) { setError({ field: 'form', text: x instanceof VipRateLimitError ? x.message : errText(x) }); }
    finally { setBusy(false); }
  };

  return (
    <section aria-labelledby="slip-title">
      <h2 id="slip-title">2. แนบสลิปและอีเมล</h2>
      {sent ? (
        <Card className={s.done} role="status">
          <strong>✅ ส่งสลิปแล้ว</strong>
          <p>ผู้ดูแลจะตรวจสอบยอดเงินและเปิดสถานะ VIP ให้อีเมล <strong>{email.trim().toLowerCase()}</strong> (ปกติภายใน 24 ชั่วโมง) จากนั้นกด "เปิดใช้ VIP บนเครื่องนี้" ด้านล่าง</p>
        </Card>
      ) : (
        <form className={s.form} onSubmit={submit} noValidate>
          <Input label="อีเมลที่จะผูกกับ VIP" type="email" autoComplete="email" inputMode="email" value={email}
            onChange={(e) => { setEmail(e.target.value); setError(null); }} placeholder="you@example.com"
            error={error?.field === 'email' ? error.text : undefined} />
          <Input label="รูปสลิป (JPG, PNG, WEBP ไม่เกิน 5 MB)" type="file" accept={Object.keys(VIP_LIMITS.types).join(',')}
            onChange={(e) => { setSlip(e.target.files?.[0] ?? null); setError(null); }} error={error?.field === 'slip' ? error.text : undefined} />
          {error?.field === 'form' && <p className={s.warn} role="alert">{error.text}</p>}
          <Button type="submit" variant="primary" disabled={busy}>{busy ? 'กำลังส่ง…' : 'ส่งสลิป'}</Button>
          <p className={s.small}>
            เราเก็บอีเมลและรูปสลิปเพื่อตรวจสอบการชำระเงินเท่านั้น (ลบรูปสลิปหลังตรวจ 30 วัน) ·{' '}
            <a href="/privacy" onClick={(e) => { e.preventDefault(); onPrivacy(); }}>นโยบายความเป็นส่วนตัว</a>
          </p>
        </form>
      )}
    </section>
  );
}

function ActivateForm({ vip }: { vip: VipService }) {
  const [email, setEmail] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const send = async (e: FormEvent) => {
    e.preventDefault();
    const err = validateVipEmail(email);
    if (err) { setError(err); return; }
    setBusy(true); setError(null);
    try { await vip.sendLink(email, `${window.location.origin}/vip`); setSentTo(email.trim().toLowerCase()); }
    catch (x) { setError(errText(x)); } finally { setBusy(false); }
  };

  return (
    <section aria-labelledby="act-title">
      <h2 id="act-title">3. เปิดใช้ VIP บนเครื่องนี้</h2>
      <p className={s.muted}>หลังผู้ดูแลอนุมัติแล้ว ยืนยันอีเมลด้วยลิงก์ที่ส่งไปทางอีเมล (ทำครั้งเดียวต่อเครื่อง ไม่ต้องตั้งรหัสผ่าน)</p>
      {sentTo ? (
        <Card className={s.done} role="status">
          <strong>📧 ส่งลิงก์ไปที่ {sentTo} แล้ว</strong>
          <p>เปิดอีเมลบน<strong>เครื่องนี้</strong> แล้วกดลิงก์ "Sign in" / "Confirm email address" ระบบจะพากลับมาหน้านี้พร้อมสถานะ VIP (ไม่เห็นอีเมล? ดูในโฟลเดอร์สแปม)</p>
          <Button size="sm" variant="ghost" onClick={() => setSentTo(null)}>ส่งใหม่ / เปลี่ยนอีเมล</Button>
        </Card>
      ) : (
        <form className={s.form} onSubmit={send} noValidate>
          <Input label="อีเมลที่ผูกกับ VIP" type="email" autoComplete="email" inputMode="email" value={email}
            onChange={(e) => { setEmail(e.target.value); setError(null); }} error={error ?? undefined} />
          <Button type="submit" disabled={busy}>{busy ? 'กำลังส่ง…' : 'ส่งลิงก์ยืนยันไปที่อีเมล'}</Button>
        </form>
      )}
    </section>
  );
}
