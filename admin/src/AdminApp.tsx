import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { CategoryRegistry, Entry, EntryStatus, FeedbackItem } from '@core';
import { Badge } from '../../web/src/ui/Badge';
import { Button } from '../../web/src/ui/Button';
import { Input, Select } from '../../web/src/ui/Field';
import { Modal } from '../../web/src/ui/Modal';
import { EmptyState, LoadingState } from '../../web/src/ui/States';
import { useToast } from '../../web/src/ui/Toast';
import type { AdminApi } from './ApiRepository';
import { Dashboard, type ActivityRow } from './Dashboard';
import { relativeTime } from './time';
import { EntryForm } from './EntryForm';
import { FeedbackInbox, type FeedbackAdmin } from './FeedbackInbox';
import { VipInbox, type VipAdmin, type VipRequestItem } from './VipInbox';
import { VipPromotions, type PromotionAdmin } from './VipPromotions';
import { ImportDialog } from './ImportDialog';
import s from './admin.module.css';

const LOGO = new URL('../../web/public/icons/icon.svg', import.meta.url).href;
const norm = (x: string) => x.normalize('NFC').toLocaleLowerCase();
type Editing = { mode: 'create' } | { mode: 'edit'; entry: Entry } | null;

/**
 * UX-only hints mirroring server rules. NOT a security mechanism: the server (RLS / local guard)
 * enforces every rule; hidden/disabled buttons only avoid doomed requests.
 */
export interface AdminPermissions {
  canCreate: boolean;
  canEdit: (e: Entry) => boolean;
  canPublish: boolean;
  canDelete: boolean;
  canImport: boolean;
}
export const FULL_PERMISSIONS: AdminPermissions = { canCreate: true, canEdit: () => true, canPublish: true, canDelete: true, canImport: true };

export type AdminView = 'dashboard' | 'entries' | 'feedback' | 'vip' | 'activity';

interface Props {
  registry: CategoryRegistry;
  api: AdminApi;
  permissions?: AdminPermissions;
  /** Signed-in user shown in the header. */
  user?: { email: string; roleLabel: string };
  onSignOut?: () => void;
  /** Audit trail (admins only): adds the "ประวัติการแก้ไข" tab and the dashboard activity feed. */
  activity?: () => Promise<ActivityRow[]>;
  /** User feedback inbox: adds the "ความคิดเห็น" tab and a dashboard panel. */
  feedback?: FeedbackAdmin;
  /** VIP requests (slip review) and members: adds the "คำขอ VIP" tab. */
  vip?: VipAdmin;
  /** VIP promotions (free perks for everyone): shown at the top of the VIP tab. */
  promotions?: PromotionAdmin;
  /** Public site, linked from the header and dashboard. */
  siteUrl?: string;
  /** Extra header content (local/dev tools). */
  headerExtra?: (categoryId: string) => ReactNode;
  banner?: ReactNode;
  initialView?: AdminView;
}

export function AdminApp({ registry, api, permissions: perm = FULL_PERMISSIONS, user, onSignOut, activity, feedback, vip, promotions, siteUrl, headerExtra, banner, initialView = 'dashboard' }: Props) {
  const toast = useToast();
  const categories = useMemo(() => registry.list().filter((c) => (c.kind ?? 'catalog') === 'catalog'), [registry]);
  const [view, setView] = useState<AdminView>(initialView);
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? '');
  const category = registry.get(categoryId);
  const [all, setAll] = useState<Entry[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<'' | EntryStatus>('');
  const [editing, setEditing] = useState<Editing>(null);
  const [deleting, setDeleting] = useState<Entry | null>(null);
  const [importing, setImporting] = useState(false);

  // One list for every view (dashboard totals + per-category table); ignore responses from superseded requests.
  const latest = useRef(0);
  const reload = useCallback(async () => {
    const req = ++latest.current;
    setLoadError(null);
    try {
      const list = await api.list({});
      if (req === latest.current) setAll(list);
    } catch (e) { if (req === latest.current) setLoadError((e as Error).message); }
  }, [api]);
  useEffect(() => { void reload(); }, [reload]);

  const [inbox, setInbox] = useState<FeedbackItem[] | null>(null);
  const [inboxError, setInboxError] = useState<string | null>(null);
  const reloadInbox = useCallback(async () => {
    if (!feedback) return;
    setInboxError(null);
    try { setInbox(await feedback.list()); } catch (e) { setInboxError((e as Error).message); }
  }, [feedback]);
  useEffect(() => { void reloadInbox(); }, [reloadInbox]);
  const newFeedback = inbox?.filter((i) => i.status === 'new').length ?? 0;

  const [vipRequests, setVipRequests] = useState<VipRequestItem[] | null>(null);
  const [vipError, setVipError] = useState<string | null>(null);
  const reloadVip = useCallback(async () => {
    if (!vip) return;
    setVipError(null);
    try { setVipRequests(await vip.listRequests()); } catch (e) { setVipError((e as Error).message); }
  }, [vip]);
  useEffect(() => { void reloadVip(); }, [reloadVip]);
  const pendingVip = vipRequests?.filter((r) => r.status === 'pending' && r.hasSlip).length ?? 0;

  const entries = useMemo(() => (all ? all.filter((e) => e.categoryId === categoryId) : null), [all, categoryId]);
  const countOf = useCallback((id: string) => (all ?? []).filter((e) => e.categoryId === id).length, [all]);
  const titleOf = useCallback((e: Entry) => {
    const c = registry.has(e.categoryId) ? registry.get(e.categoryId) : category;
    return String(e.fields[c.display.titleField] ?? e.id);
  }, [registry, category]);
  const visible = useMemo(() => (entries ?? [])
    .filter((e) => !status || e.status === status)
    .filter((e) => !query.trim() || norm(`${titleOf(e)} ${e.id}`).includes(norm(query.trim())))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)), [entries, status, query, titleOf]);

  const editingCategory = editing?.mode === 'edit' ? registry.get(editing.entry.categoryId) : category;
  const save = async (d: { id: string; status: EntryStatus; fields: Entry['fields'] }) => {
    if (editing?.mode === 'edit') await api.update(d.id, { status: d.status, fields: d.fields });
    else await api.create({ id: d.id, categoryId, status: d.status, fields: d.fields });
    toast(editing?.mode === 'edit' ? 'บันทึกการแก้ไขแล้ว' : 'เพิ่มรายการแล้ว');
    setEditing(null);
    await reload();
  };
  const toggleStatus = async (e: Entry) => {
    try {
      await api.update(e.id, { status: e.status === 'published' ? 'draft' : 'published' });
      toast(e.status === 'published' ? 'เปลี่ยนเป็นฉบับร่างแล้ว' : 'เผยแพร่แล้ว');
      await reload();
    } catch (err) { toast(`ไม่สำเร็จ: ${(err as Error).message}`, 'error'); }
  };
  const confirmDelete = async () => {
    if (!deleting) return;
    try { await api.delete(deleting.id); toast('ลบรายการแล้ว'); setDeleting(null); await reload(); }
    catch (err) { toast(`ลบไม่สำเร็จ: ${(err as Error).message}`, 'error'); }
  };
  const exportJson = async (cat?: string) => {
    try {
      const file = await api.exportAll(cat);
      const url = URL.createObjectURL(new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' }));
      const a = Object.assign(document.createElement('a'), { href: url, download: `aummondex-${cat ?? 'all'}-${file.exportedAt.slice(0, 10)}.json` });
      a.click(); URL.revokeObjectURL(url);
      toast(`ส่งออก ${file.entries.length} รายการ`);
    } catch (err) { toast(`ส่งออกไม่สำเร็จ: ${(err as Error).message}`, 'error'); }
  };
  const pickCategory = (id: string) => { setCategoryId(id); setQuery(''); setStatus(''); };
  const manage = (id: string) => { pickCategory(id); setView('entries'); };

  const published = entries?.filter((e) => e.status === 'published').length ?? 0;
  const drafts = (entries?.length ?? 0) - published;
  const tabs: { id: AdminView; label: string; icon: string; count?: number }[] = [
    { id: 'dashboard', label: 'ภาพรวม', icon: '📊' }, { id: 'entries', label: 'จัดการข้อมูล', icon: '🗂️' },
    ...(feedback ? [{ id: 'feedback' as const, label: 'ความคิดเห็น', icon: '💬', count: newFeedback }] : []),
    ...(vip ? [{ id: 'vip' as const, label: 'คำขอ VIP', icon: '👑', count: pendingVip }] : []),
    ...(activity ? [{ id: 'activity' as const, label: 'ประวัติการแก้ไข', icon: '🕘' }] : []),
  ];
  const userName = user?.email.split('@')[0];

  return (
    <>
      <header className={s.header}>
        <div className={`container ${s.headerInner}`}>
          <span className={s.brand}>
            <img src={LOGO} alt="" width={32} height={32} className={s.logo} />
            <span>AumMondex <span className={s.brandSub}>Admin</span></span>
          </span>
          <nav className={s.tabs} aria-label="เมนูผู้ดูแล">
            {tabs.map((t) => (
              <button key={t.id} type="button" className={s.tab} aria-current={view === t.id ? 'page' : undefined} onClick={() => setView(t.id)}>
                <span aria-hidden="true">{t.icon}</span>{t.label}
                {!!t.count && <span className={s.tabCount} aria-label={`ใหม่ ${t.count}`}>{t.count}</span>}
              </button>
            ))}
          </nav>
          <div className={s.userBox}>
            {siteUrl && <a className={s.siteLink} href={siteUrl} target="_blank" rel="noopener noreferrer" aria-label="ดูเว็บไซต์ (เปิดแท็บใหม่)"><span className={s.siteText}>ดูเว็บไซต์ </span>↗</a>}
            {user && <span className={s.user}><span className={s.avatar} aria-hidden="true">{user.email[0]?.toUpperCase()}</span><span className={s.userText}><span>{user.email}</span><span className={s.role}>{user.roleLabel}</span></span></span>}
            {onSignOut && <Button size="sm" variant="ghost" onClick={onSignOut}>ออกจากระบบ</Button>}
            {headerExtra?.(categoryId)}
          </div>
        </div>
        <div className={s.banner}><div className="container">{banner ?? 'เครื่องมือภายในเครื่องเท่านั้น (127.0.0.1) · ไม่มีระบบยืนยันตัวตน ห้ามเปิดสู่เครือข่ายภายนอก'}</div></div>
      </header>
      <main className={`container ${s.main}`}>
        {view === 'dashboard' && (
          <Dashboard registry={registry} categories={categories} entries={all} loadError={loadError} permissions={perm} userName={userName}
            activity={activity} siteUrl={siteUrl} onManage={manage}
            onCreate={(id) => { pickCategory(id); setView('entries'); setEditing({ mode: 'create' }); }}
            onEdit={(e) => setEditing({ mode: 'edit', entry: e })} onPublish={toggleStatus}
            onImport={() => setImporting(true)} onExportAll={() => exportJson()} onShowActivity={activity ? () => setView('activity') : undefined}
            feedback={feedback ? inbox : undefined} onShowFeedback={() => setView('feedback')} />
        )}

        {view === 'feedback' && feedback && <FeedbackInbox api={feedback} items={inbox} error={inboxError} onChanged={reloadInbox} />}
        {view === 'vip' && promotions && <VipPromotions api={promotions} />}
        {view === 'vip' && vip && <VipInbox api={vip} requests={vipRequests} error={vipError} onChanged={reloadVip} />}

        {view === 'activity' && activity && <ActivityTable load={activity} />}

        {view === 'entries' && <>
        <div className={s.pageHead}>
          <h1 className={s.pageTitle}><span aria-hidden="true">{category.icon}</span>{category.label}</h1>
          <div className={s.actions}>
            {perm.canCreate && <Button variant="primary" icon="plus" onClick={() => setEditing({ mode: 'create' })}>เพิ่มรายการ</Button>}
            {perm.canImport && <Button onClick={() => setImporting(true)}>นำเข้า</Button>}
            <Button icon="copy" onClick={() => exportJson(categoryId)}>ส่งออก</Button>
          </div>
        </div>
        <div className={s.toolbar}>
          <Select label="หมวดหมู่" value={categoryId} onChange={(e) => pickCategory(e.target.value)}
            options={categories.map((c) => ({ value: c.id, label: `${c.icon ?? ''} ${c.label}${all ? ` (${countOf(c.id)})` : ''}`.trim() }))} />
          <Input label="ค้นหา" type="search" placeholder="ชื่อหรือ ID" value={query} onChange={(e) => setQuery(e.target.value)} />
          <Select label="สถานะ" value={status} onChange={(e) => setStatus(e.target.value as '' | EntryStatus)}
            options={[{ value: '', label: `ทั้งหมด${entries ? ` (${entries.length})` : ''}` }, { value: 'draft', label: `ฉบับร่าง${entries ? ` (${drafts})` : ''}` }, { value: 'published', label: `เผยแพร่${entries ? ` (${published})` : ''}` }]} />
        </div>
        {entries && <p className={s.meta} aria-live="polite">แสดง {visible.length} จาก {entries.length} รายการ · เผยแพร่ {published} · ฉบับร่าง {drafts}</p>}
        {loadError ? <EmptyState icon="⚠️" title="โหลดข้อมูลไม่สำเร็จ" action={<Button icon="reset" onClick={() => void reload()}>ลองใหม่</Button>}>{loadError}</EmptyState>
          : !entries ? <LoadingState />
          : !visible.length ? <EmptyState title="ไม่พบรายการ" action={(query || status) ? <Button icon="reset" onClick={() => { setQuery(''); setStatus(''); }}>ล้างตัวกรอง</Button> : undefined} />
          : (
            <div className={s.scroll}>
              <table className={s.table}>
                <thead><tr><th scope="col">ชื่อ</th><th scope="col">ID</th><th scope="col">สถานะ</th><th scope="col">แก้ไขล่าสุด</th><th scope="col"><span className="sr-only">การจัดการ</span></th></tr></thead>
                <tbody>
                  {visible.map((e) => (
                    <tr key={e.id}>
                      <td className={s.titleCell}>{titleOf(e)}</td>
                      <td className={s.id} data-label="ID">{e.id}</td>
                      <td data-label="สถานะ"><Badge tone={e.status === 'published' ? 'accent' : 'neutral'}>{e.status === 'published' ? 'เผยแพร่' : 'ฉบับร่าง'}</Badge></td>
                      <td className={s.meta} data-label="แก้ไขล่าสุด" title={new Date(e.updatedAt).toLocaleString('th-TH')}>{relativeTime(e.updatedAt)}</td>
                      <td>
                        <div className={s.rowActions}>
                          {perm.canEdit(e) && <Button size="sm" onClick={() => setEditing({ mode: 'edit', entry: e })} aria-label={`แก้ไข ${titleOf(e)}`}>แก้ไข</Button>}
                          {perm.canPublish && <Button size="sm" variant="ghost" onClick={() => toggleStatus(e)} aria-label={`${e.status === 'published' ? 'ยกเลิกเผยแพร่' : 'เผยแพร่'} ${titleOf(e)}`}>
                            {e.status === 'published' ? 'ยกเลิกเผยแพร่' : 'เผยแพร่'}
                          </Button>}
                          {perm.canDelete && <Button size="sm" variant="ghost" icon="trash" onClick={() => setDeleting(e)} aria-label={`ลบ ${titleOf(e)}`}>ลบ</Button>}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>}
      </main>

      <Modal open={!!editing} size="lg" title={editing?.mode === 'edit' ? `แก้ไข: ${titleOf(editing.entry)}` : `เพิ่มรายการ: ${category.label}`} onClose={() => setEditing(null)}>
        {editing && <EntryForm key={editing.mode === 'edit' ? editing.entry.id : 'new'} category={editingCategory} entry={editing.mode === 'edit' ? editing.entry : null}
          validate={(f) => registry.validate(editingCategory.id, f)} canPublish={perm.canPublish} onSubmit={save} onCancel={() => setEditing(null)} />}
      </Modal>

      <Modal open={!!deleting} title="ยืนยันการลบ" onClose={() => setDeleting(null)}
        footer={<><Button onClick={() => setDeleting(null)}>ยกเลิก</Button><Button className={s.danger} icon="trash" onClick={confirmDelete}>ลบถาวร</Button></>}>
        {deleting && <p>ต้องการลบ <strong>{titleOf(deleting)}</strong> (<code>{deleting.id}</code>) ใช่หรือไม่? การลบไม่สามารถย้อนกลับได้</p>}
      </Modal>

      <Modal open={importing} size="lg" title="นำเข้าข้อมูล (JSON)" onClose={() => setImporting(false)}>
        {importing && <ImportDialog runImport={(d, m, dry) => api.import(d, m, dry)} onDone={() => { toast('นำเข้าเรียบร้อย'); void reload(); }} onCancel={() => setImporting(false)} />}
      </Modal>
    </>
  );
}

const ACTION_LABEL: Record<string, string> = { INSERT: 'เพิ่ม', UPDATE: 'แก้ไข', DELETE: 'ลบ', insert: 'เพิ่ม', update: 'แก้ไข', delete: 'ลบ' };

/** Full audit trail (admins). */
function ActivityTable({ load }: { load: () => Promise<ActivityRow[]> }) {
  const [rows, setRows] = useState<ActivityRow[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { load().then(setRows, (e: Error) => setErr(e.message)); }, [load]);
  return (
    <>
      <div className={s.pageHead}><h1 className={s.pageTitle}><span aria-hidden="true">🕘</span>ประวัติการแก้ไข</h1><span className={s.meta}>100 รายการล่าสุด · บันทึกโดยฐานข้อมูล แก้ไขไม่ได้</span></div>
      {err ? <EmptyState icon="⚠️" title="โหลดประวัติไม่สำเร็จ">{err}</EmptyState> : !rows ? <LoadingState /> : !rows.length ? <EmptyState title="ยังไม่มีประวัติ" /> : (
        <div className={s.scroll}>
          <table className={s.table}>
            <thead><tr><th scope="col">เวลา</th><th scope="col">ผู้ทำ</th><th scope="col">การกระทำ</th><th scope="col">เป้าหมาย</th></tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.id}>
                <td className={s.meta} data-label="เวลา" title={new Date(r.at).toLocaleString('th-TH')}>{relativeTime(r.at)}</td>
                <td data-label="ผู้ทำ">{r.actor ?? '-'}</td>
                <td data-label="การกระทำ"><Badge tone={/delete/i.test(r.action) ? 'neutral' : 'primary'}>{ACTION_LABEL[r.action] ?? r.action}</Badge></td>
                <td className={s.id} data-label="เป้าหมาย">{r.target}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </>
  );
}
