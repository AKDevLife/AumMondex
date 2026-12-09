import { useState, type KeyboardEvent } from 'react';
import { searchCategories, type CategoryDefinition, type CategoryRegistry } from '@core';
import { useAppData } from '../../app/DataContext';
import { Button } from '../../ui/Button';
import { Input } from '../../ui/Field';
import { EmptyState } from '../../ui/States';
import { ToolCard } from '../../ui/ToolCard';
import s from './HomeView.module.css';

/** ↑/↓ (and ←/→) move focus between card links in a list — keyboard browsing without a mouse. */
export function arrowNav(e: KeyboardEvent<HTMLElement>) {
  if (!['ArrowDown', 'ArrowUp', 'ArrowRight', 'ArrowLeft'].includes(e.key)) return;
  const links = [...e.currentTarget.querySelectorAll<HTMLAnchorElement>('a[href]')];
  const i = links.indexOf(document.activeElement as HTMLAnchorElement);
  if (i < 0) return;
  e.preventDefault();
  const next = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? Math.min(i + 1, links.length - 1) : Math.max(i - 1, 0);
  links[next]!.focus();
}

/** Category picker: one card per registered category, filtered by the header search (or the in-section filter). */
export function HomeView({ categories, query, onOpen, onClearQuery, title, tiles }: {
  categories: readonly CategoryDefinition[]; query: string; onOpen: (id: string) => void; onClearQuery: () => void;
  /** Section landing page: shows the section name as the visible heading. */
  title?: CategoryDefinition;
  /** App-style icon tiles on mobile (home grid). */
  tiles?: boolean;
}) {
  const { registry } = useAppData();
  const [local, setLocal] = useState('');
  // Sections with many tools get their own filter (e.g. 40 calculators).
  const showFilter = !!title && categories.length > 8;
  const q = showFilter && local.trim() ? local : query;
  const searching = !title && query.trim() !== '';
  // Header search results arrive already matched (App also expands matching section names).
  const shown = searching ? categories : searchCategories(categories, q);
  const meta = (c: CategoryDefinition) => {
    if (c.kind === 'section') return `${toolCount(registry, c.id)} เครื่องมือ`;
    if (searching && c.parent && registry.has(c.parent)) return `ใน${registry.get(c.parent).label}`;
    return undefined;
  };
  return (
    <section aria-labelledby="home-title">
      {title
        ? <header className={s.head}>
            {title.icon && <span className={s.headIcon} aria-hidden="true">{title.icon}</span>}
            <div className={s.headText}>
              <h1 id="home-title" className={s.title}>{title.label}</h1>
              {title.description && <p className={s.sectionLead}>{title.description}</p>}
              <p className={s.chip}>{toolCount(registry, title.id)} เครื่องมือ</p>
            </div>
          </header>
        : <h1 id="home-title" className="sr-only">เลือกหมวดหมู่</h1>}
      {showFilter && (
        <Input type="search" label={`ค้นหาใน${title!.label}`} hideLabel placeholder={`ค้นหาใน${title!.label}…`} value={local}
          onChange={(e) => setLocal(e.target.value)} className={s.filter} />
      )}
      {searching && shown.length > 0 && <p className={s.count} role="status">พบ {shown.length} รายการ</p>}
      {shown.length === 0 ? (
        <EmptyState title={`ไม่พบหมวดหมู่ “${q.trim()}”`} action={<Button icon="reset" onClick={() => { setLocal(''); onClearQuery(); }}>ดูทั้งหมด</Button>}>
          ลองคำอื่น เช่น ชื่อเครื่องมือ หรือชื่อหมวด
        </EmptyState>
      ) : (
        <ul className={tiles ? `${s.grid} ${s.tiles}` : s.grid} onKeyDown={arrowNav} data-results={searching || undefined}>
          {shown.map((c) => <li key={c.id}><ToolCard tile={tiles} category={c} meta={meta(c)} onOpen={onOpen} /></li>)}
        </ul>
      )}
    </section>
  );
}

/** Number of usable pages (tools/catalogs) under a section, at any depth. */
export function toolCount(registry: CategoryRegistry, id: string): number {
  return registry.children(id).reduce((n, c) => n + (c.kind === 'section' ? toolCount(registry, c.id) : 1), 0);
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
      <ul className={`${s.row} ${s.scrollRow}`} onKeyDown={arrowNav}>
        {items.map((c) => <li key={c.id}><ToolCard compact category={c} onOpen={onOpen} /></li>)}
      </ul>
    </nav>
  );
}
