import { useEffect, useMemo, useState } from 'react';
import type { CategoryDefinition, CategoryRegistry, Entry, FeedbackItem } from '@core';
import { Badge } from '../../web/src/ui/Badge';
import { Button } from '../../web/src/ui/Button';
import { EmptyState, LoadingState } from '../../web/src/ui/States';
import type { AdminPermissions } from './AdminApp';
import { kindOf } from './FeedbackInbox';
import { relativeTime } from './time';
import s from './dashboard.module.css';

export interface ActivityRow { id: number | string; at: string; actor: string | null; action: string; target: string }

interface Props {
  registry: CategoryRegistry;
  categories: readonly CategoryDefinition[];
  entries: Entry[] | null;
  loadError: string | null;
  permissions: AdminPermissions;
  userName?: string;
  activity?: () => Promise<ActivityRow[]>;
  siteUrl?: string;
  onManage: (categoryId: string) => void;
  onCreate: (categoryId: string) => void;
  onEdit: (entry: Entry) => void;
  onPublish: (entry: Entry) => void;
  onImport: () => void;
  onExportAll: () => void;
  onShowActivity?: () => void;
  /** undefined = no feedback access; null = loading. */
  feedback?: FeedbackItem[] | null;
  onShowFeedback?: () => void;
}

const DAY = 86_400_000;
const ACTION_LABEL: Record<string, string> = { INSERT: 'เพิ่ม', UPDATE: 'แก้ไข', DELETE: 'ลบ', insert: 'เพิ่ม', update: 'แก้ไข', delete: 'ลบ', retention_purge: 'ลบอัตโนมัติ (ครบ 12 เดือน)' };

/** Admin home: the state of everything at a glance, with a next step for each thing that needs attention. */
export function Dashboard(p: Props) {
  const { registry, categories, entries, permissions: perm } = p;
  const now = Date.now();
  const titleOf = (e: Entry) => {
    const c = registry.has(e.categoryId) ? registry.get(e.categoryId) : null;
    return String((c && e.fields[c.display.titleField]) ?? e.id);
  };
  const catOf = (id: string) => (registry.has(id) ? registry.get(id) : null);

  const stats = useMemo(() => {
    const list = entries ?? [];
    const published = list.filter((e) => e.status === 'published').length;
    const recent = list.filter((e) => now - Date.parse(e.updatedAt) < 7 * DAY).length;
    const perCat = categories.map((c) => {
      const mine = list.filter((e) => e.categoryId === c.id);
      const pub = mine.filter((e) => e.status === 'published').length;
      const last = mine.reduce<string | null>((m, e) => (!m || e.updatedAt > m ? e.updatedAt : m), null);
      return { c, total: mine.length, pub, draft: mine.length - pub, last };
    });
    const drafts = list.filter((e) => e.status === 'draft').sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    const invalid = list.filter((e) => registry.has(e.categoryId) && registry.validate(e.categoryId, e.fields).length > 0);
    const latest = [...list].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 6);
    return { total: list.length, published, drafts, invalid, recent, perCat, latest };
  }, [entries, categories, registry, now]);

  if (p.loadError) return <EmptyState icon="⚠️" title="โหลดข้อมูลไม่สำเร็จ">{p.loadError}</EmptyState>;
  if (!entries) return <LoadingState />;

  const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
  const attention = stats.drafts.length + stats.invalid.length;
  const firstCat = categories[0]?.id ?? '';
  const newFb = (p.feedback ?? []).filter((i) => i.status === 'new');

  return (
    <div className={s.dash}>
      <section className={s.hello} aria-labelledby="dash-title">
        <div>
          <h1 id="dash-title" className={s.helloTitle}>สวัสดี{p.userName ? ` ${p.userName}` : ''} 👋</h1>
          <p className={s.helloSub}>
            {new Date(now).toLocaleDateString('th-TH', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
            {' · '}{attention ? <>มี <strong>{attention}</strong> เรื่องที่รอดูแล</> : 'ทุกอย่างเรียบร้อยดี ✨'}
            {newFb.length > 0 && <> · ความคิดเห็นใหม่ <strong>{newFb.length}</strong></>}
          </p>
        </div>
        <div className={s.quick}>
          {perm.canCreate && <Button variant="primary" icon="plus" onClick={() => p.onCreate(firstCat)}>เพิ่มรายการ</Button>}
          {perm.canImport && <Button onClick={p.onImport}>นำเข้า</Button>}
          <Button icon="copy" onClick={p.onExportAll}>ส่งออกทั้งหมด</Button>
        </div>
      </section>

      <section aria-label="สรุปตัวเลข" className={s.kpis}>
        <Kpi icon="📦" label="รายการทั้งหมด" value={stats.total} sub={`${categories.length} หมวดข้อมูล`} />
        <Kpi icon="✅" label="เผยแพร่แล้ว" value={stats.published} sub={`${pct(stats.published, stats.total)}% ของทั้งหมด`} tone="ok" />
        <Kpi icon="📝" label="ฉบับร่าง" value={stats.drafts.length} sub={stats.drafts.length ? 'รอตรวจและเผยแพร่' : 'ไม่มีค้าง'} tone={stats.drafts.length ? 'warn' : undefined} />
        <Kpi icon="⚠️" label="ข้อมูลไม่ครบ/ผิดรูปแบบ" value={stats.invalid.length} sub={stats.invalid.length ? 'ควรแก้ไข' : 'ผ่านการตรวจทั้งหมด'} tone={stats.invalid.length ? 'bad' : 'ok'} />
        <Kpi icon="🕒" label="อัปเดตใน 7 วัน" value={stats.recent} sub="รายการที่ถูกแก้ไข" />
        {p.feedback !== undefined && <Kpi icon="💬" label="ความคิดเห็นใหม่" value={newFb.length}
          sub={p.feedback ? `ทั้งหมด ${p.feedback.length} ข้อความ` : 'กำลังโหลด…'} tone={newFb.length ? 'warn' : undefined} />}
      </section>

      <div className={s.cols}>
        <section className={s.panel} aria-labelledby="cats-title">
          <h2 id="cats-title" className={s.panelTitle}>หมวดข้อมูล</h2>
          <ul className={s.cats}>
            {stats.perCat.map(({ c, total, pub, draft, last }) => (
              <li key={c.id} className={s.cat}>
                <span className={s.catIcon} aria-hidden="true">{c.icon ?? '📁'}</span>
                <div className={s.catBody}>
                  <div className={s.catHead}>
                    <strong>{c.label}</strong>
                    <span className={s.catCount}>{total} รายการ</span>
                  </div>
                  <div className={s.bar} role="img" aria-label={`เผยแพร่ ${pub} จาก ${total}`}>
                    <span style={{ width: `${pct(pub, total)}%` }} />
                  </div>
                  <div className={s.catMeta}>
                    <span>เผยแพร่ {pub}</span>{draft > 0 && <Badge>ร่าง {draft}</Badge>}
                    <span className={s.dim}>{last ? `แก้ล่าสุด ${relativeTime(last, now)}` : 'ยังไม่มีข้อมูล'}</span>
                  </div>
                </div>
                <Button size="sm" onClick={() => p.onManage(c.id)} aria-label={`จัดการ ${c.label}`}>จัดการ</Button>
              </li>
            ))}
          </ul>
        </section>

        <div className={s.side}>
          <section className={s.panel} aria-labelledby="todo-title">
            <h2 id="todo-title" className={s.panelTitle}>ต้องดูแล {attention > 0 && <span className={s.count}>{attention}</span>}</h2>
            {!attention ? <p className={s.allGood}>✅ ไม่มีฉบับร่างค้าง และข้อมูลผ่านการตรวจทั้งหมด</p> : (
              <ul className={s.list}>
                {stats.invalid.slice(0, 5).map((e) => (
                  <li key={`i-${e.id}`} className={s.row}>
                    <span className={s.rowIcon} aria-hidden="true">⚠️</span>
                    <span className={s.rowText}><strong>{titleOf(e)}</strong><span className={s.dim}>{catOf(e.categoryId)?.label} · ข้อมูลไม่ครบ/ผิดรูปแบบ</span></span>
                    {perm.canEdit(e) && <Button size="sm" onClick={() => p.onEdit(e)} aria-label={`แก้ไข ${titleOf(e)}`}>แก้ไข</Button>}
                  </li>
                ))}
                {stats.drafts.slice(0, 5).map((e) => (
                  <li key={`d-${e.id}`} className={s.row}>
                    <span className={s.rowIcon} aria-hidden="true">📝</span>
                    <span className={s.rowText}><strong>{titleOf(e)}</strong><span className={s.dim}>{catOf(e.categoryId)?.label} · ฉบับร่าง · {relativeTime(e.updatedAt, now)}</span></span>
                    <span className={s.rowActions}>
                      {perm.canEdit(e) && <Button size="sm" variant="ghost" onClick={() => p.onEdit(e)} aria-label={`แก้ไข ${titleOf(e)}`}>แก้ไข</Button>}
                      {perm.canPublish && <Button size="sm" onClick={() => p.onPublish(e)} aria-label={`เผยแพร่ ${titleOf(e)}`}>เผยแพร่</Button>}
                    </span>
                  </li>
                ))}
                {stats.drafts.length + stats.invalid.length > 10 && <li className={s.dim}>และอีก {stats.drafts.length + stats.invalid.length - 10} รายการ — ดูที่ “จัดการข้อมูล”</li>}
              </ul>
            )}
          </section>

          {p.feedback !== undefined && (
            <section className={s.panel} aria-labelledby="fb-title">
              <div className={s.panelHead}>
                <h2 id="fb-title" className={s.panelTitle}>ความคิดเห็นใหม่ {newFb.length > 0 && <span className={s.count}>{newFb.length}</span>}</h2>
                {p.onShowFeedback && <Button size="sm" variant="ghost" onClick={p.onShowFeedback}>ดูทั้งหมด</Button>}
              </div>
              {!p.feedback ? <p className={s.dim}>กำลังโหลด…</p> : !newFb.length ? <p className={s.allGood}>📭 ไม่มีความคิดเห็นใหม่</p> : (
                <ul className={s.list}>
                  {newFb.slice(0, 4).map((i) => (
                    <li key={i.id} className={s.row}>
                      <span className={s.rowIcon} aria-hidden="true">{kindOf(i.kind).icon}</span>
                      <span className={s.rowText}><strong className={s.clamp}>{i.message}</strong><span className={s.dim}>{kindOf(i.kind).label} · {relativeTime(i.createdAt, now)}</span></span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          <section className={s.panel} aria-labelledby="latest-title">
            <h2 id="latest-title" className={s.panelTitle}>แก้ไขล่าสุด</h2>
            {!stats.latest.length ? <p className={s.dim}>ยังไม่มีข้อมูล</p> : (
              <ul className={s.list}>
                {stats.latest.map((e) => (
                  <li key={e.id} className={s.row}>
                    <span className={s.rowIcon} aria-hidden="true">{catOf(e.categoryId)?.icon ?? '📄'}</span>
                    <span className={s.rowText}><strong>{titleOf(e)}</strong><span className={s.dim}>{catOf(e.categoryId)?.label} · {relativeTime(e.updatedAt, now)}</span></span>
                    <Badge tone={e.status === 'published' ? 'accent' : 'neutral'}>{e.status === 'published' ? 'เผยแพร่' : 'ร่าง'}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {p.activity && <Activity load={p.activity} now={now} onMore={p.onShowActivity} />}
        </div>
      </div>
    </div>
  );
}

function Kpi({ icon, label, value, sub, tone }: { icon: string; label: string; value: number; sub: string; tone?: 'ok' | 'warn' | 'bad' }) {
  return (
    <div className={[s.kpi, tone && s[tone]].filter(Boolean).join(' ')}>
      <span className={s.kpiIcon} aria-hidden="true">{icon}</span>
      <span className={s.kpiLabel}>{label}</span>
      <span className={s.kpiValue}>{value.toLocaleString('th-TH')}</span>
      <span className={s.kpiSub}>{sub}</span>
    </div>
  );
}

function Activity({ load, now, onMore }: { load: () => Promise<ActivityRow[]>; now: number; onMore?: () => void }) {
  const [rows, setRows] = useState<ActivityRow[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { load().then(setRows, (e: Error) => setErr(e.message)); }, [load]);
  return (
    <section className={s.panel} aria-labelledby="act-title">
      <div className={s.panelHead}>
        <h2 id="act-title" className={s.panelTitle}>กิจกรรมล่าสุด</h2>
        {onMore && <Button size="sm" variant="ghost" onClick={onMore}>ดูทั้งหมด</Button>}
      </div>
      {err ? <p className={s.dim}>โหลดไม่สำเร็จ: {err}</p> : !rows ? <p className={s.dim}>กำลังโหลด…</p> : !rows.length ? <p className={s.dim}>ยังไม่มีประวัติ</p> : (
        <ul className={s.list}>
          {rows.slice(0, 6).map((r) => (
            <li key={r.id} className={s.row}>
              <span className={s.rowIcon} aria-hidden="true">{/delete/i.test(r.action) ? '🗑️' : /insert/i.test(r.action) ? '➕' : '✏️'}</span>
              <span className={s.rowText}>
                <strong>{ACTION_LABEL[r.action] ?? r.action} <code className={s.code}>{r.target}</code></strong>
                <span className={s.dim}>{r.actor ?? 'ระบบ'} · {relativeTime(r.at, now)}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
