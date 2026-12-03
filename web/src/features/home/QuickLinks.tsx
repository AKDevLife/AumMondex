import { useAppData } from '../../app/DataContext';
import s from './HomeView.module.css';

/** "เครื่องมือยอดนิยม": categories flagged `featured` in the registry (no usage tracking). */
export function QuickLinks({ onOpen }: { onOpen: (id: string) => void }) {
  const { registry } = useAppData();
  const items = registry.list().filter((c) => c.featured !== undefined).sort((a, b) => a.featured! - b.featured!);
  if (!items.length) return null;
  return (
    <section aria-labelledby="quick-title" className={s.favs}>
      <h2 id="quick-title" className={s.favTitle}>เครื่องมือยอดนิยม</h2>
      <ul className={`${s.favList} ${s.scrollRow}`}>
        {items.map((c) => (
          <li key={c.id}>
            <a className={s.favChip} href={`/${c.id}`} onClick={(e) => { e.preventDefault(); onOpen(c.id); }}>
              <span aria-hidden="true">{c.icon ?? '🧩'}</span>{c.label}
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
