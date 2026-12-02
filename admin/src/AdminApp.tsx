import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { CategoryRegistry, Entry, EntryStatus } from '@core';
import { Badge } from '../../web/src/ui/Badge';
import { Button } from '../../web/src/ui/Button';
import { Input, Select } from '../../web/src/ui/Field';
import { Modal } from '../../web/src/ui/Modal';
import { EmptyState, LoadingState } from '../../web/src/ui/States';
import { useToast } from '../../web/src/ui/Toast';
import type { AdminApi } from './ApiRepository';
import { EntryForm } from './EntryForm';
import { ImportDialog } from './ImportDialog';
import s from './admin.module.css';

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

interface Props {
  registry: CategoryRegistry;
  api: AdminApi;
  permissions?: AdminPermissions;
  /** Shown at the right of the header (e.g. user + sign out). */
  headerExtra?: (categoryId: string) => ReactNode;
  banner?: ReactNode;
}

export function AdminApp({ registry, api, permissions: perm = FULL_PERMISSIONS, headerExtra, banner }: Props) {
  const toast = useToast();
  const categories = useMemo(() => registry.list().filter((c) => (c.kind ?? 'catalog') === 'catalog'), [registry]);
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? '');
  const category = registry.get(categoryId);
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<'' | EntryStatus>('');
  const [editing, setEditing] = useState<Editing>(null);
  const [deleting, setDeleting] = useState<Entry | null>(null);
  const [importing, setImporting] = useState(false);

  // Ignore responses from superseded requests (e.g. slow list of the previous category).
  const latest = useRef(0);
  const reload = useCallback(async () => {
    const req = ++latest.current;
    setLoadError(null);
    try {
      const list = await api.list({ categoryId });
      if (req === latest.current) setEntries(list);
    } catch (e) { if (req === latest.current) setLoadError((e as Error).message); }
  }, [api, categoryId]);
  useEffect(() => { setEntries(null); void reload(); }, [reload]);

  const title = useCallback((e: Entry) => String(e.fields[category.display.titleField] ?? e.id), [category]);
  const visible = useMemo(() => (entries ?? [])
    .filter((e) => !status || e.status === status)
    .filter((e) => !query.trim() || norm(`${title(e)} ${e.id}`).includes(norm(query.trim())))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)), [entries, status, query, title]);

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
  const exportJson = async () => {
    try {
      const file = await api.exportAll(categoryId);
      const url = URL.createObjectURL(new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' }));
      const a = Object.assign(document.createElement('a'), { href: url, download: `aummondex-${categoryId}-${file.exportedAt.slice(0, 10)}.json` });
      a.click(); URL.revokeObjectURL(url);
      toast(`ส่งออก ${file.entries.length} รายการ`);
    } catch (err) { toast(`ส่งออกไม่สำเร็จ: ${(err as Error).message}`, 'error'); }
  };

  const published = entries?.filter((e) => e.status === 'published').length ?? 0;
  return (
    <>
      <header className={s.header}>
        <div className={`container ${s.headerInner}`}>
          <span className={s.brand}>AumMondex Admin</span>
          {headerExtra ? headerExtra(categoryId) : <span className={s.meta}>บันทึกลง <code>data/{categoryId}.json</code></span>}
        </div>
        <div className={s.banner}><div className="container">{banner ?? 'เครื่องมือภายในเครื่องเท่านั้น (127.0.0.1) · ไม่มีระบบยืนยันตัวตน ห้ามเปิดสู่เครือข่ายภายนอก'}</div></div>
      </header>
      <main className={`container ${s.main}`}>
        <div className={s.toolbar}>
          <Select label="หมวดหมู่" value={categoryId} onChange={(e) => { setCategoryId(e.target.value); setQuery(''); setStatus(''); }}
            options={categories.map((c) => ({ value: c.id, label: `${c.icon ?? ''} ${c.label}`.trim() }))} />
          <Input label="ค้นหา" type="search" placeholder="ชื่อหรือ ID" value={query} onChange={(e) => setQuery(e.target.value)} />
          <Select label="สถานะ" value={status} onChange={(e) => setStatus(e.target.value as '' | EntryStatus)}
            options={[{ value: '', label: 'ทั้งหมด' }, { value: 'draft', label: 'ฉบับร่าง' }, { value: 'published', label: 'เผยแพร่' }]} />
          <div className={s.actions}>
            {perm.canCreate && <Button variant="primary" icon="plus" onClick={() => setEditing({ mode: 'create' })}>เพิ่มรายการ</Button>}
            {perm.canImport && <Button onClick={() => setImporting(true)}>นำเข้า</Button>}
            <Button icon="copy" onClick={exportJson}>ส่งออก</Button>
          </div>
        </div>
        {entries && <p className={s.meta} aria-live="polite">แสดง {visible.length} จาก {entries.length} รายการ · เผยแพร่ {published} · ฉบับร่าง {entries.length - published}</p>}
        {loadError ? <EmptyState icon="⚠️" title="โหลดข้อมูลไม่สำเร็จ">{loadError}</EmptyState>
          : !entries ? <LoadingState />
          : !visible.length ? <EmptyState title="ไม่พบรายการ" />
          : (
            <div className={s.scroll}>
              <table className={s.table}>
                <thead><tr><th scope="col">ชื่อ</th><th scope="col">ID</th><th scope="col">สถานะ</th><th scope="col">แก้ไขล่าสุด</th><th scope="col"><span className="sr-only">การจัดการ</span></th></tr></thead>
                <tbody>
                  {visible.map((e) => (
                    <tr key={e.id}>
                      <td>{title(e)}</td>
                      <td className={s.id}>{e.id}</td>
                      <td><Badge tone={e.status === 'published' ? 'accent' : 'neutral'}>{e.status === 'published' ? 'เผยแพร่' : 'ฉบับร่าง'}</Badge></td>
                      <td className={s.meta}>{new Date(e.updatedAt).toLocaleString('th-TH', { dateStyle: 'short', timeStyle: 'short' })}</td>
                      <td>
                        <div className={s.rowActions}>
                          {perm.canEdit(e) && <Button size="sm" onClick={() => setEditing({ mode: 'edit', entry: e })} aria-label={`แก้ไข ${title(e)}`}>แก้ไข</Button>}
                          {perm.canPublish && <Button size="sm" variant="ghost" onClick={() => toggleStatus(e)} aria-label={`${e.status === 'published' ? 'ยกเลิกเผยแพร่' : 'เผยแพร่'} ${title(e)}`}>
                            {e.status === 'published' ? 'ยกเลิกเผยแพร่' : 'เผยแพร่'}
                          </Button>}
                          {perm.canDelete && <Button size="sm" variant="ghost" icon="trash" onClick={() => setDeleting(e)} aria-label={`ลบ ${title(e)}`}>ลบ</Button>}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
      </main>

      <Modal open={!!editing} size="lg" title={editing?.mode === 'edit' ? `แก้ไข: ${title(editing.entry)}` : `เพิ่มรายการ: ${category.label}`} onClose={() => setEditing(null)}>
        {editing && <EntryForm key={editing.mode === 'edit' ? editing.entry.id : 'new'} category={category} entry={editing.mode === 'edit' ? editing.entry : null}
          validate={(f) => registry.validate(categoryId, f)} canPublish={perm.canPublish} onSubmit={save} onCancel={() => setEditing(null)} />}
      </Modal>

      <Modal open={!!deleting} title="ยืนยันการลบ" onClose={() => setDeleting(null)}
        footer={<><Button onClick={() => setDeleting(null)}>ยกเลิก</Button><Button className={s.danger} icon="trash" onClick={confirmDelete}>ลบถาวร</Button></>}>
        {deleting && <p>ต้องการลบ <strong>{title(deleting)}</strong> (<code>{deleting.id}</code>) ใช่หรือไม่? การลบไม่สามารถย้อนกลับได้</p>}
      </Modal>

      <Modal open={importing} size="lg" title="นำเข้าข้อมูล (JSON)" onClose={() => setImporting(false)}>
        {importing && <ImportDialog runImport={(d, m, dry) => api.import(d, m, dry)} onDone={() => { toast('นำเข้าเรียบร้อย'); void reload(); }} onCancel={() => setImporting(false)} />}
      </Modal>
    </>
  );
}
