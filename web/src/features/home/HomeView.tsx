import { searchCategories, type CategoryDefinition, type CategoryRegistry } from '@core';
import { useAppData } from '../../app/DataContext';
import { Button } from '../../ui/Button';
import { EmptyState } from '../../ui/States';
import s from './HomeView.module.css';

/** Category picker: one card per registered category, filtered by the header search. */
export function HomeView({ categories, query, onOpen, onClearQuery, title }: {
  categories: readonly CategoryDefinition[]; query: string; onOpen: (id: string) => void; onClearQuery: () => void;
  /** Section landing page: shows the section name as the visible heading. */
  title?: CategoryDefinition;
}) {
  const { registry } = useAppData();
  const shown = searchCategories(categories, query);
  return (
    <section aria-labelledby="home-title">
      {title
        ? <>
            <h1 id="home-title" className={s.title}>{title.icon && <span aria-hidden="true">{title.icon}</span>}{title.label}</h1>
            {title.description && <p className={s.sectionLead}>{title.description}</p>}
          </>
        : <h1 id="home-title" className="sr-only">เลือกหมวดหมู่</h1>}
      {shown.length === 0 ? (
        <EmptyState title={`ไม่พบหมวดหมู่ “${query.trim()}”`} action={<Button icon="reset" onClick={onClearQuery}>ดูทั้งหมด</Button>} />
      ) : (
        <ul className={s.grid}>
          {shown.map((c) => (
            <li key={c.id}>
              <a href={`/${c.id}`} className={s.card} onClick={(e) => { e.preventDefault(); onOpen(c.id); }}>
                <span className={s.icon} aria-hidden="true" data-part="name">{c.icon ?? '📁'}</span>
                <span className={s.text}>
                  <span className={s.label} data-part="name">{c.label}</span>
                  {c.description && <span className={s.desc}>{c.description}</span>}
                  {c.kind === 'section' && <span className={s.meta}>{toolCount(registry, c.id)} เครื่องมือ</span>}
                </span>
                <span className={s.chev} aria-hidden="true">›</span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Number of usable pages (tools/catalogs) under a section, at any depth. */
function toolCount(registry: CategoryRegistry, id: string): number {
  return registry.children(id).reduce((n, c) => n + (c.kind === 'section' ? toolCount(registry, c.id) : 1), 0);
}

/** Short welcome on the home page: what this is, in one glance. */
export function Hero() {
  return (
    <div className={s.hero}>
      <p className={s.heroTitle}>วันนี้ให้ช่วยอะไรดี?</p>
      <p className={s.heroSub}>เครื่องมือเล็ก ๆ สำหรับทุกวัน — กดแล้วใช้ได้ทันที ไม่ต้องสมัคร ไม่เก็บข้อมูลของคุณ</p>
    </div>
  );
}

/** "เครื่องมืออื่นใน…": sibling tools under the same section (keeps people exploring). */
export function RelatedTools({ category, onOpen }: { category: CategoryDefinition; onOpen: (id: string) => void }) {
  const { registry } = useAppData();
  if (!category.parent || !registry.has(category.parent)) return null;
  const parent = registry.get(category.parent);
  const items = registry.children(parent.id).filter((c) => c.id !== category.id);
  if (!items.length) return null;
  return (
    <nav aria-labelledby="related-title" className={s.related}>
      <h2 id="related-title" className={s.favTitle}>เครื่องมืออื่นใน{parent.label}</h2>
      <ul className={s.favList}>
        {items.map((c) => (
          <li key={c.id}>
            <a className={s.favChip} href={`/${c.id}`} onClick={(e) => { e.preventDefault(); onOpen(c.id); }}>
              <span aria-hidden="true">{c.icon ?? '🧩'}</span>{c.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
