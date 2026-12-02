import { searchCategories, type CategoryDefinition } from '@core';
import { Button } from '../../ui/Button';
import { EmptyState } from '../../ui/States';
import s from './HomeView.module.css';

/** Category picker: one card per registered category, filtered by the header search. */
export function HomeView({ categories, query, onOpen, onClearQuery }: {
  categories: readonly CategoryDefinition[]; query: string; onOpen: (id: string) => void; onClearQuery: () => void;
}) {
  const shown = searchCategories(categories, query);
  return (
    <section aria-labelledby="home-title">
      <h1 id="home-title" className="sr-only">เลือกหมวดหมู่</h1>
      {shown.length === 0 ? (
        <EmptyState title={`ไม่พบหมวดหมู่ “${query.trim()}”`} action={<Button icon="reset" onClick={onClearQuery}>ดูทั้งหมด</Button>} />
      ) : (
        <ul className={s.grid}>
          {shown.map((c) => (
            <li key={c.id}>
              <a href={`#/${c.id}`} className={s.card} onClick={(e) => { e.preventDefault(); onOpen(c.id); }}>
                <span className={s.icon} aria-hidden="true">{c.icon ?? '📁'}</span>
                <span className={s.label}>{c.label}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
