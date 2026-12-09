import { useState, type FormEvent } from 'react';
import { FEEDBACK_KINDS, FEEDBACK_LIMITS, FeedbackRateLimitError, validateFeedback, type FeedbackKind, type FeedbackSender } from '@core';
import { Button } from '../../ui/Button';
import { Input, Textarea } from '../../ui/Field';
import { Modal } from '../../ui/Modal';
import s from './Feedback.module.css';

type Sent = { remaining: number } | null;

/** Header icon → sheet to suggest improvements / new tools / report problems. Goes to the Admin inbox. */
export function FeedbackButton({ sender, row }: { sender: FeedbackSender; row?: boolean }) {
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<FeedbackKind>('improve');
  const [message, setMessage] = useState('');
  const [contact, setContact] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<Sent>(null);
  const [limited, setLimited] = useState(false);
  const meta = FEEDBACK_KINDS.find((k) => k.id === kind)!;

  const close = () => {
    setOpen(false);
    if (sent) { setSent(null); setMessage(''); setContact(''); } // keep a half-written draft, reset after sending
    setError(null);
  };
  const submit = async (e?: FormEvent) => {
    e?.preventDefault();
    const input = { kind, message, contact, page: window.location.pathname.slice(0, FEEDBACK_LIMITS.pageMax) };
    const invalid = validateFeedback(input);
    if (invalid) { setError(invalid); return; }
    setBusy(true); setError(null);
    try {
      setSent(await sender.submit(input));
    } catch (err) {
      if (err instanceof FeedbackRateLimitError) setLimited(true);
      else setError(navigator.onLine === false ? 'ไม่ได้เชื่อมต่ออินเทอร์เน็ต ลองใหม่อีกครั้งเมื่อออนไลน์' : 'ส่งไม่สำเร็จ ลองใหม่อีกครั้งนะ');
    } finally { setBusy(false); }
  };
  const left = FEEDBACK_LIMITS.maxLength - message.trim().length;

  return (
    <>
      {row
        ? <button type="button" className="listRow" onClick={() => setOpen(true)} aria-haspopup="dialog"><span aria-hidden="true">💬</span><span>ส่งความคิดเห็น<small>แจ้งปัญหา หรือเสนอเครื่องมือใหม่</small></span></button>
        : <Button size="sm" icon="message" iconOnly onClick={() => setOpen(true)} aria-haspopup="dialog" title="ส่งความคิดเห็น" className={s.trigger}>ส่งความคิดเห็น</Button>}
      <Modal sheet open={open} title="ส่งความคิดเห็น" onClose={close}
        footer={sent || limited
          ? <Button variant="primary" onClick={close}>ปิด</Button>
          : <Button variant="primary" icon="check" onClick={() => void submit()} disabled={busy}>{busy ? 'กำลังส่ง…' : 'ส่งให้ทีมงาน'}</Button>}>
        {sent ? (
          <div className={s.done} role="status">
            <span className={s.doneIcon} aria-hidden="true">🙏</span>
            <strong>ได้รับแล้ว ขอบคุณมาก!</strong>
            <p>ทีมงานจะอ่านทุกข้อความ และนำไปปรับปรุงเว็บต่อไป</p>
            <p className={s.small}>วันนี้ส่งได้อีก {sent.remaining} ครั้ง</p>
            {sent.remaining > 0 && <Button size="sm" variant="ghost" onClick={() => { setSent(null); setMessage(''); }}>เขียนเพิ่มอีกเรื่อง</Button>}
          </div>
        ) : limited ? (
          <div className={s.done} role="alert">
            <span className={s.doneIcon} aria-hidden="true">⏳</span>
            <strong>วันนี้ส่งครบ {FEEDBACK_LIMITS.perDay} ครั้งแล้ว</strong>
            <p>ขอบคุณที่ช่วยกันนะ ส่งเพิ่มได้อีกครั้งพรุ่งนี้</p>
          </div>
        ) : (
          <form className={s.form} onSubmit={submit} noValidate>
            <p className={s.intro}>อยากให้ปรับตรงไหน หรืออยากได้เครื่องมืออะไรเพิ่ม บอกเราได้เลย ไม่ต้องสมัครสมาชิก</p>
            <div className={s.kinds} role="radiogroup" aria-label="หัวข้อ">
              {FEEDBACK_KINDS.map((k) => (
                <button key={k.id} type="button" role="radio" aria-checked={k.id === kind} className={s.kind} onClick={() => setKind(k.id)}>
                  <span aria-hidden="true">{k.icon}</span>{k.label}
                </button>
              ))}
            </div>
            <Textarea label="รายละเอียด" rows={5} value={message} placeholder={meta.placeholder} maxLength={FEEDBACK_LIMITS.maxLength}
              onChange={(e) => { setMessage(e.target.value); if (error) setError(null); }} error={error ?? undefined}
              hint={left < 200 ? `เหลืออีก ${left.toLocaleString('th-TH')} ตัวอักษร` : undefined} />
            <Input label="ช่องทางติดต่อกลับ (ไม่บังคับ)" value={contact} maxLength={FEEDBACK_LIMITS.contactMax} placeholder="อีเมล หรือ LINE ID"
              autoComplete="email" onChange={(e) => setContact(e.target.value)} />
            <p className={s.small}>
              แนบหน้าที่เปิดอยู่ให้อัตโนมัติ · ไม่เก็บ IP (ใช้รหัสทางเดียวเพื่อจำกัด {FEEDBACK_LIMITS.perDay} ครั้ง/วัน) · ไม่ต้องใส่ข้อมูลส่วนตัว · <a href="/privacy" target="_blank" rel="noopener">นโยบายความเป็นส่วนตัว</a>
            </p>
          </form>
        )}
      </Modal>
    </>
  );
}
