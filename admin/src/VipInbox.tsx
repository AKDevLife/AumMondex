import { useEffect, useMemo, useState } from 'react';
import { Badge } from '../../web/src/ui/Badge';
import { Button } from '../../web/src/ui/Button';
import { Textarea } from '../../web/src/ui/Field';
import { Modal } from '../../web/src/ui/Modal';
import { EmptyState, LoadingState } from '../../web/src/ui/States';
import { useToast } from '../../web/src/ui/Toast';
import { relativeTime } from './time';
import a from './admin.module.css';
import s from './feedback.module.css';

export type VipRequestStatus = 'pending' | 'approved' | 'rejected';
export interface VipRequestItem {
  id: number; createdAt: string; email: string; slipPath: string; amount: number;
  status: VipRequestStatus; adminNote: string | null; reviewedAt: string | null;
  /** The slip file is in storage (a request without one never finished uploading). */
  hasSlip: boolean;
}
export interface VipMemberItem { email: string; vipUntil: string; deviceClaimedAt: string | null }

/** VIP port (Supabase in production, in-memory in preview/tests). The server enforces every rule. */
export interface VipAdmin {
  listRequests(): Promise<VipRequestItem[]>;
  listMembers(): Promise<VipMemberItem[]>;
  /** Object URL of the slip image (revoke when done); null if the file is gone. */
  slipUrl(path: string): Promise<string | null>;
  review(id: number, approve: boolean, note?: string): Promise<{ vipUntil: string | null }>;
  /** Deletes slip files of requests reviewed more than 30 days ago (privacy policy). Returns files removed. */
  purgeOldSlips(): Promise<number>;
  canReview: boolean;
}

const STATUSES: { id: VipRequestStatus; label: string; tone: 'primary' | 'accent' | 'neutral' }[] = [
  { id: 'pending', label: 'รอตรวจ', tone: 'primary' },
  { id: 'approved', label: 'อนุมัติแล้ว', tone: 'accent' },
  { id: 'rejected', label: 'ปฏิเสธ', tone: 'neutral' },
];
const statusOf = (id: string) => STATUSES.find((x) => x.id === id) ?? STATUSES[0]!;
const fmt = (iso: string) => new Date(iso).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' });
const activeNow = (m: VipMemberItem) => Date.parse(m.vipUntil) > Date.now();

interface Props { api: VipAdmin; requests: VipRequestItem[] | null; error: string | null; onChanged: () => Promise<void> }

/** "คำขอ VIP" tab: check the slip against the bank app, then approve (+1 month) or reject. */
export function VipInbox({ api, requests, error, onChanged }: Props) {
  const toast = useToast();
  const [status, setStatus] = useState<VipRequestStatus | 'members'>('pending');
  const [open, setOpen] = useState<VipRequestItem | null>(null);
  const [slip, setSlip] = useState<string | null | undefined>(undefined);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [members, setMembers] = useState<VipMemberItem[] | null>(null);

  const counts = useMemo(() => Object.fromEntries(STATUSES.map((x) => [x.id, (requests ?? []).filter((r) => r.status === x.id).length])), [requests]);
  const visible = useMemo(() => (requests ?? []).filter((r) => r.status === status), [requests, status]);
  const memberOf = (email: string) => members?.find((m) => m.email === email) ?? null;

  useEffect(() => { api.listMembers().then(setMembers, () => setMembers([])); }, [api, requests]);
  useEffect(() => {
    if (!api.canReview) return;
    api.purgeOldSlips().catch(() => { /* retried on next visit */ });
  }, [api]);
  useEffect(() => {
    if (!open?.hasSlip) { setSlip(open ? null : undefined); return; }
    let url: string | null = null, live = true;
    setSlip(undefined);
    api.slipUrl(open.slipPath).then((u) => { url = u; if (live) setSlip(u); else if (u) URL.revokeObjectURL(u); }, () => live && setSlip(null));
    return () => { live = false; if (url) URL.revokeObjectURL(url); };
  }, [api, open]);

  const show = (r: VipRequestItem) => { setOpen(r); setNote(r.adminNote ?? ''); };
  const decide = async (approve: boolean) => {
    if (!open) return;
    if (!approve && !note.trim()) { toast('ใส่เหตุผลที่ปฏิเสธก่อน', 'error'); return; }
    setBusy(true);
    try {
      const r = await api.review(open.id, approve, note.trim() || undefined);
      toast(approve ? `อนุมัติแล้ว: ${open.email} เป็น VIP ถึง ${r.vipUntil ? fmt(r.vipUntil) : '-'}` : 'ปฏิเสธแล้ว');
      setOpen(null);
      await onChanged();
    } catch (e) { toast(`บันทึกไม่สำเร็จ: ${(e as Error).message}`, 'error'); }
    finally { setBusy(false); }
  };

  const current = open ? memberOf(open.email) : null;
  return (
    <>
      <div className={a.pageHead}>
        <h1 className={a.pageTitle}><span aria-hidden="true">👑</span>คำขอ VIP</h1>
        <span className={s.meta}>ตรวจยอดและเวลาในแอปธนาคารก่อนอนุมัติ (อย่าดูแค่รูปสลิป) · อนุมัติ = +1 เดือน นับต่อจากวันหมดเดิม · ลบรูปสลิปอัตโนมัติหลังตรวจ 30 วัน</span>
      </div>
      <div className={s.filters}>
        <div className={s.chips} role="tablist" aria-label="สถานะ">
          {STATUSES.map((x) => (
            <button key={x.id} type="button" role="tab" aria-selected={status === x.id} className={s.chip} onClick={() => setStatus(x.id)}>
              {x.label} <span className={s.chipCount}>{counts[x.id]}</span>
            </button>
          ))}
          <button type="button" role="tab" aria-selected={status === 'members'} className={s.chip} onClick={() => setStatus('members')}>
            สมาชิก <span className={s.chipCount}>{members?.filter(activeNow).length ?? 0}</span>
          </button>
        </div>
      </div>

      {status === 'members' ? (
        !members ? <LoadingState /> : !members.length ? <EmptyState icon="👑" title="ยังไม่มีสมาชิก VIP" /> : (
          <ul className={s.list}>
            {members.map((m) => (
              <li key={m.email} className={s.item}>
                <span className={s.icon} aria-hidden="true">{activeNow(m) ? '👑' : '⌛'}</span>
                <span className={s.body}>
                  <span className={s.head}><strong>{m.email}</strong><Badge tone={activeNow(m) ? 'accent' : 'neutral'}>{activeNow(m) ? 'ใช้งานอยู่' : 'หมดอายุ'}</Badge></span>
                  <span className={s.meta}>ถึง {fmt(m.vipUntil)} · {m.deviceClaimedAt ? `ผูกเครื่องล่าสุด ${relativeTime(m.deviceClaimedAt)}` : 'ยังไม่เปิดใช้บนเครื่องใด'}</span>
                </span>
              </li>
            ))}
          </ul>
        )
      ) : error ? <EmptyState icon="⚠️" title="โหลดคำขอไม่สำเร็จ">{error}</EmptyState>
        : !requests ? <LoadingState />
        : !visible.length ? <EmptyState icon="📭" title={status === 'pending' ? 'ไม่มีคำขอรอตรวจ' : 'ไม่มีรายการ'}>เมื่อผู้ใช้แนบสลิปจากหน้า /vip จะแสดงที่นี่</EmptyState>
        : (
          <ul className={s.list}>
            {visible.map((r) => {
              const m = memberOf(r.email);
              return (
                <li key={r.id}>
                  <button type="button" className={s.item} onClick={() => show(r)} aria-label={`เปิดคำขอ VIP ของ ${r.email}`}>
                    <span className={s.icon} aria-hidden="true">{r.hasSlip ? '🧾' : '⏳'}</span>
                    <span className={s.body}>
                      <span className={s.head}>
                        <strong>{r.email}</strong>
                        <Badge tone={statusOf(r.status).tone}>{statusOf(r.status).label}</Badge>
                        {!r.hasSlip && <Badge>ไม่มีสลิป</Badge>}
                        {m && activeNow(m) && <Badge tone="accent">VIP ถึง {new Date(m.vipUntil).toLocaleDateString('th-TH')}</Badge>}
                      </span>
                      <span className={s.meta}>{r.amount} บาท · ส่ง {relativeTime(r.createdAt)}{r.reviewedAt ? ` · ตรวจ ${relativeTime(r.reviewedAt)}` : ''}</span>
                      {r.adminNote && <span className={s.note}>📝 {r.adminNote}</span>}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}

      <Modal open={!!open} title={open ? `👑 ${open.email}` : ''} onClose={() => setOpen(null)}
        footer={open && api.canReview && open.status === 'pending' && <>
          <Button onClick={() => void decide(false)} disabled={busy}>ปฏิเสธ</Button>
          <Button variant="primary" icon="check" onClick={() => void decide(true)} disabled={busy || !open.hasSlip}>อนุมัติ +1 เดือน</Button>
        </>}>
        {open && (
          <div className={s.detail}>
            {slip === undefined ? <LoadingState label="กำลังโหลดสลิป…" />
              : slip ? <img className={s.slip} src={slip} alt={`สลิปของ ${open.email}`} />
              : <p className={s.warn}>{open.hasSlip ? 'โหลดรูปสลิปไม่สำเร็จ' : open.status === 'pending' ? 'ผู้ใช้ยังอัปโหลดสลิปไม่สำเร็จ — อนุมัติไม่ได้' : 'ลบรูปสลิปแล้ว (เกิน 30 วันหลังตรวจ)'}</p>}
            <dl className={s.dl}>
              <dt>อีเมล</dt><dd>{open.email}</dd>
              <dt>ยอดที่ต้องได้รับ</dt><dd><strong>{open.amount} บาท</strong></dd>
              <dt>ส่งเมื่อ</dt><dd>{fmt(open.createdAt)} ({relativeTime(open.createdAt)})</dd>
              <dt>สถานะ VIP ตอนนี้</dt><dd>{current ? `${activeNow(current) ? 'ใช้งานอยู่' : 'หมดอายุ'} ถึง ${fmt(current.vipUntil)}` : 'ยังไม่เคยเป็น VIP'}</dd>
              <dt>สถานะคำขอ</dt><dd><Badge tone={statusOf(open.status).tone}>{statusOf(open.status).label}</Badge>{open.reviewedAt ? ` · ${fmt(open.reviewedAt)}` : ''}</dd>
            </dl>
            {api.canReview && open.status === 'pending'
              ? <Textarea label="หมายเหตุ (จำเป็นเมื่อปฏิเสธ, ผู้ใช้ไม่เห็น)" rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
              : open.adminNote && <p className={s.note}>📝 {open.adminNote}</p>}
            {!api.canReview && open.status === 'pending' && <p className={s.meta}>เฉพาะผู้ดูแลระดับ admin ที่อนุมัติได้</p>}
          </div>
        )}
      </Modal>
    </>
  );
}
