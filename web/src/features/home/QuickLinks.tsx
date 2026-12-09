import { useAppData } from '../../app/DataContext';
import { ToolCard } from '../../ui/ToolCard';
import { arrowNav } from './HomeView';
import s from './HomeView.module.css';

/** "เครื่องมือยอดนิยม": categories flagged `featured` in the registry (no usage tracking). */
export function QuickLinks({ onOpen, onAll }: { onOpen: (id: string) => void; onAll?: () => void }) {
  const { registry } = useAppData();
  const items = registry.list().filter((c) => c.featured !== undefined).sort((a, b) => a.featured! - b.featured!);
  if (!items.length) return null;
  return (
    <section aria-labelledby="quick-title" className={s.favs}>
      <div className={s.rowHead}>
        <h2 id="quick-title" className={s.favTitle}>เครื่องมือยอดนิยม</h2>
        {onAll && <a href="/categories" className={s.seeAll} onClick={(e) => { e.preventDefault(); onAll(); }}>ดูทั้งหมด ›</a>}
      </div>
      <ul className={`${s.row} ${s.scrollRow}`} onKeyDown={arrowNav}>
        {items.map((c) => <li key={c.id}><ToolCard compact category={c} onOpen={onOpen} /></li>)}
      </ul>
    </section>
  );
}
