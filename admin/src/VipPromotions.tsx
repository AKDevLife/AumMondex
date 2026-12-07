import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { VIP_PERKS, VIP_PERK_LABELS, type VipPerk } from '@core';
import { Badge } from '../../web/src/ui/Badge';
import { Button } from '../../web/src/ui/Button';
import { Checkbox, Input } from '../../web/src/ui/Field';
import { EmptyState, LoadingState } from '../../web/src/ui/States';
import { useToast } from '../../web/src/ui/Toast';
import a from './admin.module.css';
import s from './feedback.module.css';

export interface PromotionItem { id?: number; name: string; startsAt: string; endsAt: string; perks: VipPerk[]; hidePayment: boolean; enabled: boolean;
  /** Extra VIP days for existing members (0 = no gift). */
  bonusDays: number;
  /** Members who claimed the gift (read-only). */
  claims?: number }
/** Promotion port (Supabase table vip_promotions in production; RLS: editor+ writes). */
export interface PromotionAdmin {
  list(): Promise<PromotionItem[]>;
  save(p: PromotionItem): Promise<void>;
  remove(id: number): Promise<void>;
  canEdit: boolean;
}

const fmt = (iso: string) => new Date(iso).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' });
/** ISO ↔ value of <input type="datetime-local"> (browser local time). */
const toLocal = (iso: string) => { const d = new Date(iso); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };
const fromLocal = (v: string) => new Date(v).toISOString();
const stateOf = (p: PromotionItem, now = Date.now()) =>
  !p.enabled ? { label: 'ปิดอยู่', tone: 'neutral' as const }
  : now < Date.parse(p.startsAt) ? { label: 'รอเริ่ม', tone: 'primary' as const }
  : now < Date.parse(p.endsAt) ? { label: 'กำลังใช้งาน', tone: 'accent' as const }
  : { label: 'หมดเวลา', tone: 'neutral' as const };

const blank = (): PromotionItem => {
  const start = new Date(); start.setMinutes(0, 0, 0);
  const end = new Date(start); end.setMonth(end.getMonth() + 1);
  return { name: '', startsAt: start.toISOString(), endsAt: end.toISOString(), perks: [...VIP_PERKS], hidePayment: false, enabled: true, bonusDays: 0 };
};

/** "โปรโมชั่น VIP": open chosen VIP perks to every visitor for a date range. */
export function VipPromotions({ api }: { api: PromotionAdmin }) {
  const toast = useToast();
  const [items, setItems] = useState<PromotionItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [edit, setEdit] = useState<PromotionItem | null>(null);
  const load = useCallback(async () => {
    setError(null);
    try { setItems(await api.list()); } catch (e) { setError((e as Error).message); }
  }, [api]);
  useEffect(() => { void load(); }, [load]);

  const save = async (p: PromotionItem) => {
    try { await api.save(p); toast('บันทึกโปรโมชั่นแล้ว'); setEdit(null); await load(); }
    catch (e) { toast((e as Error).message, 'error'); }
  };
  const remove = async (id: number) => {
    if (!confirm('ลบโปรโมชั่นนี้?')) return;
    try { await api.remove(id); await load(); } catch (e) { toast((e as Error).message, 'error'); }
  };

  return (
    <section aria-labelledby="promo-title" >
      <div className={a.toolbar}>
        <h2 id="promo-title">🎉 โปรโมชั่น VIP (ใช้ฟรีทุกคน)</h2>
        {api.canEdit && !edit && <Button size="sm" variant="primary" onClick={() => setEdit(blank())}>+ สร้างโปรโมชั่น</Button>}
      </div>
      {edit && <PromoForm value={edit} onCancel={() => setEdit(null)} onSave={save} />}
      {error ? <p role="alert">{error}</p> : !items ? <LoadingState label="กำลังโหลดโปรโมชั่น…" /> : items.length === 0 ? <EmptyState title="ยังไม่มีโปรโมชั่น" /> : (
        <ul className={s.list}>
          {items.map((p) => {
            const st = stateOf(p);
            return (
              <li key={p.id} className={s.item}>
                <div><strong>{p.name}</strong> <Badge tone={st.tone}>{st.label}</Badge>{p.hidePayment && <Badge tone="neutral">ซ่อน QR</Badge>}{p.bonusDays > 0 && <Badge tone="primary">🎁 VIP +{p.bonusDays} วัน · รับแล้ว {p.claims ?? 0} คน</Badge>}</div>
                <div className={s.meta}>{fmt(p.startsAt)} – {fmt(p.endsAt)}</div>
                <div className={s.meta}>{p.perks.length === VIP_PERKS.length ? 'ทุกสิทธิ์' : p.perks.map((k) => VIP_PERK_LABELS[k]).join(' · ') || '—'}</div>
                {api.canEdit && (
                  <div className={a.toolbar}>
                    <Button size="sm" onClick={() => setEdit(p)}>แก้ไข</Button>
                    <Button size="sm" onClick={() => void save({ ...p, enabled: !p.enabled })}>{p.enabled ? 'ปิด' : 'เปิด'}</Button>
                    <Button size="sm" variant="ghost" onClick={() => void remove(p.id!)}>ลบ</Button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function PromoForm({ value, onSave, onCancel }: { value: PromotionItem; onSave: (p: PromotionItem) => void; onCancel: () => void }) {
  const [p, setP] = useState(value);
  const [err, setErr] = useState<string | null>(null);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!p.name.trim()) return setErr('ใส่ชื่อโปรโมชั่น');
    if (Date.parse(p.endsAt) <= Date.parse(p.startsAt)) return setErr('วันสิ้นสุดต้องหลังวันเริ่ม');
    if (!p.perks.length && !p.bonusDays) return setErr('เลือกสิทธิ์อย่างน้อย 1 อย่าง หรือแจกวัน VIP');
    setErr(null); onSave({ ...p, name: p.name.trim() });
  };
  const toggle = (k: VipPerk) => setP((x) => ({ ...x, perks: x.perks.includes(k) ? x.perks.filter((y) => y !== k) : [...x.perks, k] }));
  return (
    <form onSubmit={submit} className={s.item} aria-label="ฟอร์มโปรโมชั่น">
      <Input label="ชื่อโปรโมชั่น" value={p.name} maxLength={100} onChange={(e) => setP({ ...p, name: e.target.value })} />
      <Input label="เริ่ม" type="datetime-local" value={toLocal(p.startsAt)} onChange={(e) => e.target.value && setP({ ...p, startsAt: fromLocal(e.target.value) })} />
      <Input label="สิ้นสุด" type="datetime-local" value={toLocal(p.endsAt)} onChange={(e) => e.target.value && setP({ ...p, endsAt: fromLocal(e.target.value) })} />
      <fieldset>
        <legend>สิทธิ์ที่เปิดให้ทุกคน</legend>
        {VIP_PERKS.map((k) => <Checkbox key={k} label={VIP_PERK_LABELS[k]} checked={p.perks.includes(k)} onChange={() => toggle(k)} />)}
      </fieldset>
      <Input label="แจก VIP ที่มีอยู่เพิ่ม (วัน)" type="number" min={0} max={365} hint="0 = ไม่แจก · VIP กดรับเองในหน้า /vip ได้ครั้งเดียวระหว่างโปรโมชั่น (รวมคนที่หมดอายุหลังโปรโมชั่นเริ่ม)"
        value={p.bonusDays} onChange={(e) => setP({ ...p, bonusDays: Math.max(0, Math.min(365, Math.floor(Number(e.target.value) || 0))) })} />
      <Checkbox label="ซ่อน QR และฟอร์มสมัครระหว่างโปรโมชั่น" checked={p.hidePayment} onChange={(e) => setP({ ...p, hidePayment: e.target.checked })} />
      <Checkbox label="เปิดใช้งาน" checked={p.enabled} onChange={(e) => setP({ ...p, enabled: e.target.checked })} />
      {err && <p role="alert">{err}</p>}
      <div className={a.toolbar}><Button type="submit" variant="primary">บันทึก</Button><Button type="button" variant="ghost" onClick={onCancel}>ยกเลิก</Button></div>
    </form>
  );
}
