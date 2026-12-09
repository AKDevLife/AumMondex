import type { MouseEvent } from 'react';
import { useAppData } from '../../app/DataContext';
import { useVip } from '../../app/vipState';
import { SettingsPanel } from '../../theme/ThemePicker';
import { Button } from '../../ui/Button';
import { EmptyState } from '../../ui/States';
import { ToolCard } from '../../ui/ToolCard';
import { FeedbackButton } from '../feedback/FeedbackButton';
import { FavoritesStrip } from '../home/FavoritesStrip';
import { arrowNav, toolCount } from '../home/HomeView';
import { InstallCard } from '../home/InstallCard';
import h from '../home/HomeView.module.css';
import s from './AppPages.module.css';

/** `/categories`: every top-level category (registry roots), with tool counts. */
export function CategoriesPage({ onOpen }: { onOpen: (id: string) => void }) {
  const { registry } = useAppData();
  return (
    <section aria-labelledby="page-title">
      <h1 id="page-title" className={s.title}>หมวดหมู่ทั้งหมด</h1>
      <ul className={`${h.grid} ${h.tiles}`} onKeyDown={arrowNav}>
        {registry.roots().map((c) => (
          <li key={c.id}><ToolCard tile category={c} meta={c.kind === 'section' ? `${toolCount(registry, c.id)} เครื่องมือ` : undefined} onOpen={onOpen} /></li>
        ))}
      </ul>
    </section>
  );
}

/** `/favorites`: starred tools and entries (VIP perk, stored on this device only). Non-VIP visitors see what it is. */
export function FavoritesPage({ onOpen, onOpenItem, onNavigate }: { onOpen: (id: string) => void; onOpenItem: (c: string, i: string) => void; onNavigate: (id: string) => void }) {
  const vip = useVip().has('favorites');
  return (
    <section aria-labelledby="page-title">
      <h1 id="page-title" className={s.title}>รายการโปรด</h1>
      {vip ? (
        <FavoritesStrip onOpen={onOpen} onOpenItem={onOpenItem}
          empty={<EmptyState icon="⭐" title="ยังไม่มีรายการโปรด" action={<Button icon="grid" onClick={() => onNavigate('categories')}>ดูหมวดหมู่</Button>}>กด ☆ ที่หน้าเครื่องมือหรือรายการ เพื่อเก็บไว้ที่นี่</EmptyState>} />
      ) : (
        <EmptyState icon="🔒" title="รายการโปรดสำหรับสมาชิก VIP"
          action={<Button variant="primary" onClick={() => onNavigate('vip')}>ดูรายละเอียด VIP</Button>}>
          ติดดาวเครื่องมือและรายการที่ใช้บ่อย แล้วเปิดได้จากที่นี่ในแตะเดียว (เก็บในเครื่องนี้เท่านั้น)
        </EmptyState>
      )}
    </section>
  );
}

/** `/more` (mobile tab): settings, VIP, feedback, install and legal pages. */
export function MorePage({ onNavigate }: { onNavigate: (id: string) => void }) {
  const data = useAppData();
  const go = (id: string) => (e: MouseEvent) => { e.preventDefault(); onNavigate(id); };
  return (
    <section aria-labelledby="page-title">
      <h1 id="page-title" className={s.title}>เพิ่มเติม</h1>
      <div className={s.group}>
        <a className="listRow" href="/settings" onClick={go('settings')}><span aria-hidden="true">⚙️</span><span>ตั้งค่า<small>โหมดสี สีหลัก เสียง หน้าตาเครื่องมือ</small></span></a>
        {data.vip && <a className="listRow" href="/vip" onClick={go('vip')}><span aria-hidden="true">👑</span><span>VIP<small>สี ธีม เสียง และลูกเล่นพิเศษ</small></span></a>}
        {data.feedback && <FeedbackButton sender={data.feedback} row />}
      </div>
      <InstallCard />
      <h2 className={s.groupTitle}>เกี่ยวกับ AumMondex</h2>
      <p className={s.about}>รวมเครื่องมือเล็ก ๆ ใช้ได้ทันที ไม่ต้องสมัคร — Less Complexity, More Utility.</p>
      <div className={s.group}>
        <a className="listRow" href="/privacy" onClick={go('privacy')}><span aria-hidden="true">🔐</span><span>นโยบายความเป็นส่วนตัว</span></a>
        <a className="listRow" href="/terms" onClick={go('terms')}><span aria-hidden="true">📄</span><span>เงื่อนไขการใช้งาน</span></a>
      </div>
    </section>
  );
}

/** `/settings`: the same panel as the desktop sheet, as a full page (mobile "เพิ่มเติม" → ตั้งค่า). */
export function SettingsPage() {
  return (
    <section aria-labelledby="page-title" className={s.narrow}>
      <h1 id="page-title" className={s.title}>ตั้งค่า</h1>
      <SettingsPanel />
    </section>
  );
}
