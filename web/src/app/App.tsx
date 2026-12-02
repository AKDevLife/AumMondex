import { memo } from 'react';
import type { CategoryDefinition } from '@core';
import { CatalogView, CategoryIntro } from '../features/catalog/CatalogView';
import { toolRegistry } from '../features/tools/toolRegistry';
import { EmptyState } from '../ui/States';
import { ToastProvider } from '../ui/Toast';
import { DataProvider, useAppData, type AppData } from './DataContext';
import { useCategoryRoute } from './useCategoryRoute';
import { ThemePicker } from '../theme/ThemePicker';
import s from './App.module.css';

const CategoryNav = memo(function CategoryNav({ categories, current, onSelect }: {
  categories: readonly CategoryDefinition[]; current: string; onSelect: (id: string) => void;
}) {
  return (
    <nav className={s.navWrap} aria-label="หมวดหมู่">
      <ul className={`container ${s.nav}`}>
        {categories.map((c) => (
          <li key={c.id}>
            <a href={`#/${c.id}`} className={s.tab} aria-current={c.id === current ? 'page' : undefined}
              onClick={(e) => { e.preventDefault(); onSelect(c.id); }}>
              {c.icon && <span aria-hidden="true">{c.icon}</span>}{c.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
});

/** Picks the view by category kind; no category-id branching. */
function CategoryPage({ category }: { category: CategoryDefinition }) {
  if (category.kind === 'tool') {
    const Tool = category.toolId ? toolRegistry[category.toolId] : undefined;
    return (
      <section aria-labelledby="cat-title">
        <CategoryIntro category={category} />
        {Tool ? <Tool /> : <EmptyState icon="🧩" title="ยังไม่มีเครื่องมือนี้">ไม่พบเครื่องมือ “{category.toolId}”</EmptyState>}
      </section>
    );
  }
  // key resets filters, compare selection and modals when switching category
  return <CatalogView key={category.id} category={category} />;
}

function Shell() {
  const { registry } = useAppData();
  const categories = registry.list();
  const [currentId, navigate] = useCategoryRoute(registry);
  const current = registry.has(currentId) ? registry.get(currentId) : undefined;
  return (
    <>
      <a href="#main" className={s.skip}>ข้ามไปยังเนื้อหา</a>
      <header className={s.header}>
        <div className={`container ${s.headerInner}`}>
          <a href={categories[0] ? `#/${categories[0].id}` : '#'} className={s.brand} aria-label="AumMondex หน้าแรก">
            <span className={s.logo} aria-hidden="true">AM</span>
            <span>
              <span className={s.name}>AumMondex</span><br />
              <span className={s.tagline}>ข้อมูลชัดเจน เลือกได้ง่ายขึ้น</span>
            </span>
          </a>
          <ThemePicker />
        </div>
        <CategoryNav categories={categories} current={currentId} onSelect={navigate} />
      </header>
      <main id="main" className={`container ${s.main}`} tabIndex={-1}>
        {current ? <CategoryPage category={current} /> : <EmptyState title="ยังไม่มีหมวดหมู่" />}
      </main>
      <footer className={s.footer}>
        <div className="container">AumMondex · ข้อมูลในเว็บไซต์นี้เป็นข้อมูลตัวอย่างเพื่อการทดสอบ</div>
      </footer>
    </>
  );
}

export function App({ data }: { data: AppData }) {
  return (
    <DataProvider value={data}>
      <ToastProvider><Shell /></ToastProvider>
    </DataProvider>
  );
}
