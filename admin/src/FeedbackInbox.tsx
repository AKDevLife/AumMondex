import { useMemo, useState } from 'react';
import { FEEDBACK_KINDS, FEEDBACK_STATUSES, type FeedbackItem, type FeedbackStatus } from '@core';
import { Badge } from '../../web/src/ui/Badge';
import { Button } from '../../web/src/ui/Button';
import { Select, Textarea } from '../../web/src/ui/Field';
import { Modal } from '../../web/src/ui/Modal';
import { EmptyState, LoadingState } from '../../web/src/ui/States';
import { useToast } from '../../web/src/ui/Toast';
import { relativeTime } from './time';
import a from './admin.module.css';
import s from './feedback.module.css';

/** Feedback inbox port (Supabase in production, in-memory in preview/tests). The server enforces every rule. */
export interface FeedbackAdmin {
  list(): Promise<FeedbackItem[]>;
  update(id: number, patch: { status?: FeedbackStatus; adminNote?: string | null }): Promise<void>;
  remove(id: number): Promise<void>;
  canUpdate: boolean;
  canDelete: boolean;
}

export const kindOf = (id: string) => FEEDBACK_KINDS.find((k) => k.id === id) ?? { id, label: id, icon: '💬' };
export const statusLabel = (id: string) => FEEDBACK_STATUSES.find((x) => x.id === id)?.label ?? id;
const TONE: Record<string, 'primary' | 'accent' | 'neutral'> = { new: 'primary', in_progress: 'accent', done: 'neutral', dismissed: 'neutral' };

interface Props { api: FeedbackAdmin; items: FeedbackItem[] | null; error: string | null; onChanged: () => Promise<void> }

/** "ความคิดเห็น" tab: filter by status/kind, triage (status + internal note), delete (admins). */
export function FeedbackInbox({ api, items, error, onChanged }: Props) {
  const toast = useToast();
  const [status, setStatus] = useState<'' | FeedbackStatus>('new');
  const [kind, setKind] = useState('');
  const [open, setOpen] = useState<FeedbackItem | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const counts = useMemo(() => Object.fromEntries(FEEDBACK_STATUSES.map((x) => [x.id, (items ?? []).filter((i) => i.status === x.id).length])), [items]);
  const visible = useMemo(() => (items ?? []).filter((i) => (!status || i.status === status) && (!kind || i.kind === kind)), [items, status, kind]);

  const show = (i: FeedbackItem) => { setOpen(i); setNote(i.adminNote ?? ''); setConfirmDelete(false); };
  const save = async (next: FeedbackStatus) => {
    if (!open) return;
    setBusy(true);
    try {
      await api.update(open.id, { status: next, adminNote: note.trim() || null });
      toast(`ย้ายไป "${statusLabel(next)}" แล้ว`);
      setOpen(null);
      await onChanged();
    } catch (e) { toast(`บันทึกไม่สำเร็จ: ${(e as Error).message}`, 'error'); }
    finally { setBusy(false); }
  };
  const remove = async () => {
    if (!open) return;
    setBusy(true);
    try { await api.remove(open.id); toast('ลบแล้ว'); setOpen(null); await onChanged(); }
    catch (e) { toast(`ลบไม่สำเร็จ: ${(e as Error).message}`, 'error'); }
    finally { setBusy(false); }
  };

  return (
    <>
      <div className={a.pageHead}>
        <h1 className={a.pageTitle}><span aria-hidden="true">💬</span>ความคิดเห็นจากผู้ใช้</h1>
        <span className={s.meta}>ส่งจากปุ่ม 💬 บนเว็บ · จำกัด 10 ครั้ง/IP/วัน · ไม่เก็บ IP</span>
      </div>
      <div className={s.filters}>
        <div className={s.chips} role="tablist" aria-label="สถานะ">
          {[{ id: '' as const, label: 'ทั้งหมด' }, ...FEEDBACK_STATUSES].map((x) => (
            <button key={x.id || 'all'} type="button" role="tab" aria-selected={status === x.id} className={s.chip} onClick={() => setStatus(x.id)}>
              {x.label} <span className={s.chipCount}>{x.id ? counts[x.id] : (items?.length ?? 0)}</span>
            </button>
          ))}
        </div>
        <Select label="หัวข้อ" hideLabel value={kind} onChange={(e) => setKind(e.target.value)}
          options={[{ value: '', label: 'ทุกหัวข้อ' }, ...FEEDBACK_KINDS.map((k) => ({ value: k.id, label: `${k.icon} ${k.label}` }))]} />
      </div>

      {error ? <EmptyState icon="⚠️" title="โหลดความคิดเห็นไม่สำเร็จ">{error}</EmptyState>
        : !items ? <LoadingState />
        : !visible.length ? <EmptyState icon="📭" title={status === 'new' ? 'ไม่มีความคิดเห็นใหม่' : 'ไม่มีรายการ'}>เมื่อผู้ใช้ส่งความคิดเห็นจากหน้าเว็บ จะแสดงที่นี่</EmptyState>
        : (
          <ul className={s.list}>
            {visible.map((i) => {
              const k = kindOf(i.kind);
              return (
                <li key={i.id}>
                  <button type="button" className={s.item} onClick={() => show(i)} aria-label={`เปิดความคิดเห็น: ${i.message.slice(0, 40)}`}>
                    <span className={s.icon} aria-hidden="true">{k.icon}</span>
                    <span className={s.body}>
                      <span className={s.head}>
                        <strong>{k.label}</strong>
                        <Badge tone={TONE[i.status]}>{statusLabel(i.status)}</Badge>
                        <span className={s.meta}>{relativeTime(i.createdAt)}{i.page ? ` · ${i.page}` : ''}</span>
                      </span>
                      <span className={s.text}>{i.message}</span>
                      {i.adminNote && <span className={s.note}>📝 {i.adminNote}</span>}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}

      <Modal open={!!open} title={open ? `${kindOf(open.kind).icon} ${kindOf(open.kind).label}` : ''} onClose={() => setOpen(null)}
        footer={open && (confirmDelete
          ? <><Button onClick={() => setConfirmDelete(false)}>ยกเลิก</Button><Button variant="primary" className={a.danger} onClick={() => void remove()} disabled={busy}>ยืนยันลบ</Button></>
          : <>
            {api.canDelete && <Button variant="ghost" icon="trash" onClick={() => setConfirmDelete(true)}>ลบ</Button>}
            {api.canUpdate && open.status !== 'dismissed' && <Button onClick={() => void save('dismissed')} disabled={busy}>ไม่ดำเนินการ</Button>}
            {api.canUpdate && open.status !== 'in_progress' && <Button onClick={() => void save('in_progress')} disabled={busy}>กำลังทำ</Button>}
            {api.canUpdate && <Button variant="primary" icon="check" onClick={() => void save('done')} disabled={busy}>
              {open.status === 'done' ? 'บันทึกโน้ต' : 'เสร็จแล้ว'}
            </Button>}
          </>)}>
        {open && (
          <div className={s.detail}>
            <p className={s.full}>{open.message}</p>
            <dl className={s.dl}>
              <dt>ส่งเมื่อ</dt><dd>{new Date(open.createdAt).toLocaleString('th-TH')} ({relativeTime(open.createdAt)})</dd>
              <dt>หน้าที่เปิดอยู่</dt><dd>{open.page ? <code>{open.page}</code> : '-'}</dd>
              <dt>ติดต่อกลับ</dt><dd>{open.contact ?? '-'}</dd>
              <dt>สถานะ</dt><dd><Badge tone={TONE[open.status]}>{statusLabel(open.status)}</Badge></dd>
            </dl>
            {api.canUpdate
              ? <Textarea label="โน้ตภายใน (ผู้ใช้ไม่เห็น)" rows={3} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
              : open.adminNote && <p className={s.note}>📝 {open.adminNote}</p>}
            {confirmDelete && <p role="alert" className={s.warn}>ลบความคิดเห็นนี้ถาวร? (ยังมีบันทึกใน audit log)</p>}
          </div>
        )}
      </Modal>
    </>
  );
}
