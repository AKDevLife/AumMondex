import { searchCategories, type CategoryDefinition } from '@core';
import { Button } from '../../ui/Button';
import { EmptyState } from '../../ui/States';
import s from './HomeView.module.css';

/** Category picker: one card per registered category, filtered by the header search. */
export function HomeView({ categories, query, onOpen, onClearQuery, title }: {
  categories: readonly CategoryDefinition[]; query: string; onOpen: (id: string) => void; onClearQuery: () => void;
  /** Section landing page: shows the section name as the visible heading. */
  title?: CategoryDefinition;
}) {
  const shown = searchCategories(categories, query);
  return (
    <section aria-labelledby="home-title">
      {title
        ? <h1 id="home-title" className={s.title}>{title.icon && <span aria-hidden="true">{title.icon}</span>}{title.label}</h1>
        : <h1 id="home-title" className="sr-only">เลือกหมวดหมู่</h1>}
      {shown.length === 0 ? (
        <EmptyState title={`ไม่พบหมวดหมู่ “${query.trim()}”`} action={<Button icon="reset" onClick={onClearQuery}>ดูทั้งหมด</Button>} />
      ) : (
        <ul className={s.grid}>
          {shown.map((c) => (
            <li key={c.id}>
              <a href={`/${c.id}`} className={s.card} onClick={(e) => { e.preventDefault(); onOpen(c.id); }}>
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
