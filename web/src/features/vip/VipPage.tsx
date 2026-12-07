import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { VIP_LIMITS, VIP_PAYMENT_QR, VipRateLimitError, promptPayWithAmount, validateSlip, validateVipEmail, VIP_PERK_LABELS, type VipGift, type VipService, type VipStatus } from '@core';
import { qrMatrix, qrSvgPath } from '@core/services/qr';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { Input } from '../../ui/Field';
import { useVip } from '../../app/vipState';
import s from './VipPage.module.css';

/** What VIP unlocks (product decision 2026-12-07, docs/PRODUCT_DIRECTION.md). */
const PERKS = [
  ['🎨', 'สีหลักทุกสี + เลือกสีเองจากวงล้อสี'],
  ['🌗', 'ธีมพิเศษ เช่น พาสเทล, AMOLED ดำสนิท, ธีมเทศกาล'],
  ['🎵', 'เพลงพื้นหลังหลายแนว และเสียงปุ่มหลายแบบ'],
  ['🎲', 'สกินลูกเต๋า ธีมวงล้อ และลายเหรียญ'],
  ['🧾', 'รูปสรุปหารบิลหลายเทมเพลต ไม่มีลายน้ำ ใส่ชื่อทริปหรือร้านได้'],
  ['🏆', 'นับคะแนน: สีประจำผู้เล่น เสียงตอนนำ โหมดเต็มจอ'],
  ['⭐', 'ติดดาวเครื่องมือที่ใช้บ่อยไว้หน้าแรก'],
  ['📱', 'เลือกไอคอนแอป และตรา VIP'],
] as const;

const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('th-TH', { day: 'numeric', month: 'long', year: 'numeric' });
const errText = (e: unknown) => (e instanceof Error ? e.message : 'เกิดข้อผิดพลาด ลองใหม่อีกครั้ง');

export function VipPage({ vip, onPrivacy }: { vip: VipService; onPrivacy: () => void }) {
  const [price, setPrice] = useState<number | null>(null);
  const { status: st, refresh, signOut, promo } = useVip();
  // A replaced device is already signed out: show the notice, not a member card.
  const replaced = !!st?.replaced;
  const status = st && !st.replaced ? st : null;
  useEffect(() => {
    let live = true;
    vip.price().then((p) => live && setPrice(p)).catch(() => live && setPrice(null));
    void refresh();
    return () => { live = false; };
  }, [vip, refresh]);

  // The real PromptPay QR with the current price filled in (bank app shows the amount); no QR until the price loads.
  const matrix = useMemo(() => (price ? qrMatrix(promptPayWithAmount(VIP_PAYMENT_QR, price)) : null), [price]);
  const qr = matrix ? qrSvgPath(matrix) : null;
  /** On a phone you cannot scan your own screen: save the QR, then pick it in the bank app ("สแกนจากรูป"). */
  const saveQr = () => {
    if (!matrix) return;
    const cell = 12, quiet = 4, n = matrix.length, size = (n + quiet * 2) * cell;
    const c = document.createElement('canvas'); c.width = c.height = size;
    const g = c.getContext('2d'); if (!g) return;
    g.fillStyle = '#fff'; g.fillRect(0, 0, size, size); g.fillStyle = '#000';
    matrix.forEach((row, y) => row.forEach((on, x) => { if (on) g.fillRect((x + quiet) * cell, (y + quiet) * cell, cell, cell); }));
    const name = `AumMondex-VIP-${price}THB.png`;
    c.toBlob(async (blob) => {
      if (!blob) return;
      const file = new File([blob], name, { type: 'image/png' });
      // iPhone/Android: the share sheet has "Save Image" (a download link does nothing in iOS Safari).
      if (navigator.canShare?.({ files: [file] })) {
        try { await navigator.share({ files: [file] }); return; } catch (e) { if ((e as Error).name === 'AbortError') return; }
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    }, 'image/png');
  };
  const priceText = price === null ? '…' : `${price.toLocaleString('th-TH')} บาท`;

  const [join, setJoin] = useState(() => new URLSearchParams(window.location.search).has('join'));
  const go = (j: boolean) => { setJoin(j); window.scrollTo?.(0, 0); };
  const [showLogin, setShowLogin] = useState(false);
  // During a promotion visitors need nothing: show the offer first, sign-in only for paying members.
  const promoFirst = !!promo && !status && !replaced && !showLogin;

  if (!join) {
    return (
      <article className={`${s.page} ${s.narrow}`} aria-labelledby="vip-title">
        <header className={`${s.hero} ${s.center}`}>
          <div className={s.crown} aria-hidden="true">👑</div>
          <h1 id="vip-title">AumMondex <span className={s.vip}>VIP</span></h1>
          <p className={s.muted}>{status ? 'บัญชี VIP บนเครื่องนี้' : promoFirst ? 'ช่วงโปรโมชั่น ใช้ฟีเจอร์ VIP ได้ทันที' : 'เข้าสู่ระบบด้วยอีเมลที่สมัคร VIP ไว้'}</p>
        </header>
        {replaced && (
          <Card className={s.status} role="alert">
            <p>🔒 <strong>อีเมลนี้เข้าสู่ระบบบนเครื่องอื่นแล้ว</strong> — VIP ใช้ได้ครั้งละ 1 เครื่อง (เครื่องที่เข้าสู่ระบบล่าสุด)</p>
            <p className={s.muted}>ต้องการใช้บนเครื่องนี้? เข้าสู่ระบบอีกครั้งด้านล่าง เครื่องอื่นจะหลุดแทน</p>
          </Card>
        )}
        {promoFirst && promo && (
          <Card className={`${s.status} ${s.center}`} highlight>
            <p>🎉 <strong>ใช้ได้เลย ไม่ต้องสมัคร ไม่ต้องกรอกอีเมล</strong></p>
            <p>ทุกคนใช้ฟีเจอร์ VIP ได้ฟรีถึง <strong>{fmtDate(promo.until)}</strong></p>
            <p className={s.muted}>{promo.perks.map((k) => VIP_PERK_LABELS[k]).join(' · ')}</p>
            <p className={s.muted}>ลองได้ที่ปุ่ม "ตั้งค่า" มุมขวาบน และในเครื่องมือต่าง ๆ</p>
            <a href="/" className={s.full}>เริ่มใช้งาน →</a>
          </Card>
        )}
        {status ? <><StatusCard status={status} onSignOut={() => void signOut()} /><Gifts vip={vip} onClaimed={() => void refresh()} /></>
          : promoFirst ? <p className={s.center}><Button size="sm" variant="ghost" onClick={() => setShowLogin(true)}>สมาชิก VIP เข้าสู่ระบบ</Button></p>
          : <ActivateForm vip={vip} />}
        {!(promo?.hidePayment && !status) && <>
        <div className={s.divider}><span>{status?.active ? 'ต่ออายุ' : 'ยังไม่เป็นสมาชิก?'}</span></div>
        <Card className={`${s.status} ${s.center}`}>
          <p>{status?.active ? 'ต่ออายุ VIP ล่วงหน้าได้ เวลาจะนับต่อจากวันหมดเดิม' : `${priceText} / เดือน ปลดล็อกธีม เสียง และลูกเล่นเพิ่ม`}</p>
          <Button variant="primary" className={s.full} onClick={() => go(true)}>{status?.vipUntil ? 'ต่ออายุ VIP' : 'สมัคร VIP'}</Button>
        </Card>
        </>}
        <TrustNote />
      </article>
    );
  }

  return (
    <article className={s.page} aria-labelledby="vip-title">
      <header className={s.hero}>
        <h1 id="vip-title">สมัคร AumMondex <span className={s.vip}>VIP</span></h1>
        <p className={s.price}>{priceText} <span>/ เดือน</span></p>
        <p className={s.muted}>เครื่องมือทุกตัวยังใช้ฟรีเหมือนเดิม VIP คือของตกแต่งและลูกเล่นเพิ่ม เพื่อสนับสนุนการพัฒนาเว็บ</p>
        <ul className={s.badges}>
          <li>✓ ไม่ตัดเงินอัตโนมัติ</li><li>✓ ไม่ต้องตั้งรหัสผ่าน</li><li>✓ อนุมัติปกติภายใน 24 ชม.</li>
        </ul>
      </header>

      {promo && (
        <Card className={s.payCard}>
          <div>
            <p>🎉 <strong>โปรโมชั่น: ทุกคนใช้ได้ฟรี</strong> ถึง {fmtDate(promo.until)} ไม่ต้องสมัคร</p>
            <p className={s.muted}>{promo.perks.map((k) => VIP_PERK_LABELS[k]).join(' · ')}</p>
          </div>
        </Card>
      )}

      {!promo?.hidePayment && <>
      <ol className={s.steps} aria-label="ขั้นตอนสมัคร">
        <li><b>1</b>โอนผ่าน PromptPay</li><li><b>2</b>แนบสลิป + อีเมล</li><li><b>3</b>รออนุมัติ แล้วเข้าสู่ระบบ</li>
      </ol>

      <section aria-labelledby="perks-title">
        <h2 id="perks-title">สิทธิประโยชน์ VIP</h2>
        <ul className={s.perks}>
          {PERKS.map(([icon, text]) => <li key={text}><span className={s.perkIcon} aria-hidden="true">{icon}</span><span>{text}</span></li>)}
        </ul>
      </section>

      <section aria-labelledby="pay-title">
        <h2 id="pay-title">1. โอนเงินผ่าน PromptPay</h2>
        <Card className={s.payCard}>
          {qr && (
            <svg className={s.qr} viewBox={`0 0 ${qr.size} ${qr.size}`} shapeRendering="crispEdges" role="img" aria-label="QR Code สำหรับชำระเงิน">
              <rect width="100%" height="100%" fill="#fff" /><path d={qr.d} fill="#000" />
            </svg>
          )}
          <div>
            <p>ยอด <strong>{priceText}</strong></p>
            <p className={s.verify}>🔐 ชื่อบัญชี: <strong>นาย กฤษนันท์ ประดู่ทอง</strong></p>
            <Button size="sm" onClick={saveQr} disabled={!matrix}>บันทึกรูป QR</Button>
          </div>
        </Card>
      </section>

      <RequestForm vip={vip} onPrivacy={onPrivacy} />
      </>}
      <p className={s.center}><Button variant="ghost" onClick={() => go(false)}>← สมัครแล้ว? เข้าสู่ระบบ</Button></p>
      <TrustNote />
    </article>
  );
}

/** Who runs this and how to reach them: a paid service should never feel anonymous. */
function TrustNote() {
  return (
    <p className={`${s.small} ${s.center} ${s.trust}`}>
      ดูแลโดย Kidsanan (ผู้พัฒนา AumMondex) · ติดต่อ/ขอคืนเงิน: <a href="mailto:aklife.money@gmail.com">aklife.money@gmail.com</a> · <a href="/terms">เงื่อนไข VIP</a>
    </p>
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

/** Promotion gifts for members: extra VIP days, claimed once per promotion while it runs. */
function Gifts({ vip, onClaimed }: { vip: VipService; onClaimed: () => void }) {
  const [gifts, setGifts] = useState<VipGift[]>([]);
  const [busy, setBusy] = useState<number | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    vip.gifts().then((g) => live && setGifts(g), () => {});
    return () => { live = false; };
  }, [vip]);
  const claim = async (g: VipGift) => {
    setBusy(g.id); setMsg(null);
    try {
      const until = await vip.claimGift(g.id);
      setGifts((xs) => xs.filter((x) => x.id !== g.id));
      setMsg(`🎉 รับแล้ว! VIP ถึง ${fmtDate(until)}`);
      onClaimed();
    } catch (e) { setMsg(errText(e)); } finally { setBusy(null); }
  };
  if (!gifts.length && !msg) return null;
  return (
    <Card className={s.status} highlight>
      {gifts.map((g) => (
        <div key={g.id}>
          <p>🎁 <strong>ของขวัญสำหรับ VIP: +{g.days} วัน</strong> ({g.name}) — รับได้ถึง {fmtDate(g.until)}</p>
          <Button size="sm" variant="primary" disabled={busy !== null} onClick={() => void claim(g)}>{busy === g.id ? 'กำลังรับ…' : `รับของขวัญ +${g.days} วัน`}</Button>
        </div>
      ))}
      {msg && <p role="status">{msg}</p>}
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
          <p>ผู้ดูแลจะตรวจสอบยอดเงินและเปิดสถานะ VIP ให้อีเมล <strong>{email.trim().toLowerCase()}</strong> (ปกติภายใน 24 ชั่วโมง) จากนั้นกด "สมัครแล้ว? เข้าสู่ระบบ" ด้านล่าง</p>
        </Card>
      ) : (
        <form className={s.form} onSubmit={submit} noValidate>
          <Input label="อีเมลที่จะผูกกับ VIP" type="email" autoComplete="email" inputMode="email" value={email}
            onChange={(e) => { setEmail(e.target.value); setError(null); }} placeholder="you@example.com"
            error={error?.field === 'email' ? error.text : undefined} />
          <Input className={s.file} label="รูปสลิป (JPG, PNG, WEBP ไม่เกิน 5 MB)" type="file" accept={Object.keys(VIP_LIMITS.types).join(',')}
            onChange={(e) => { setSlip(e.target.files?.[0] ?? null); setError(null); }} error={error?.field === 'slip' ? error.text : undefined} />
          {slip && <p className={s.small}>📎 {slip.name} ({Math.ceil(slip.size / 1024)} KB)</p>}
          {error?.field === 'form' && <p className={s.warn} role="alert">{error.text}</p>}
          <Button type="submit" variant="primary" className={s.full} disabled={busy}>{busy ? 'กำลังส่ง…' : 'ส่งสลิป'}</Button>
          <p className={s.small}>
            เราเก็บอีเมลและรูปสลิปเพื่อตรวจสอบการชำระเงินเท่านั้น (ลบรูปสลิปหลังตรวจ 30 วัน) ·{' '}
            <a href="/privacy" onClick={(e) => { e.preventDefault(); onPrivacy(); }}>นโยบายความเป็นส่วนตัว</a> · การส่งสลิปถือว่ายอมรับ <a href="/terms">เงื่อนไข VIP</a> (รายเดือน ไม่ต่ออายุอัตโนมัติ ใช้ครั้งละ 1 เครื่อง)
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
      <h2 id="act-title">เข้าสู่ระบบ VIP</h2>
      <p className={s.muted}>กรอกอีเมลที่สมัคร VIP ระบบจะส่งลิงก์เข้าสู่ระบบไปทางอีเมล (ไม่ต้องตั้งรหัสผ่าน)</p>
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
          <Button type="submit" variant="primary" className={s.full} disabled={busy}>{busy ? 'กำลังส่ง…' : 'ส่งลิงก์เข้าสู่ระบบ'}</Button>
        </form>
      )}
    </section>
  );
}
