import { useState } from 'react';
import { searchCategories, type CategoryDefinition } from '@core';
import { CatalogView, CategoryIntro } from '../features/catalog/CatalogView';
import { toolRegistry } from '../features/tools/toolRegistry';
import { EmptyState } from '../ui/States';
import { HomeView } from '../features/home/HomeView';
import { Button } from '../ui/Button';
import { Input } from '../ui/Field';
import { ToastProvider } from '../ui/Toast';
import { DataProvider, useAppData, type AppData } from './DataContext';
import { useCategoryRoute } from './useCategoryRoute';
import { ThemePicker } from '../theme/ThemePicker';
import s from './App.module.css';

/** Picks the view by category kind; no category-id branching. */
function CategoryPage({ category }: { category: CategoryDefinition }) {
  if (category.kind === 'tool') {
    const Tool = category.toolId ? toolRegistry[category.toolId] : undefined;
    return (
      <section aria-labelledby="cat-title">
        <CategoryIntro category={category} />
        {Tool ? <Tool /> : <EmptyState icon="🧩" title="ยังไม่มีเครื่องมือนี้" />}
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
  const [query, setQuery] = useState('');
  const current = currentId ? registry.get(currentId) : undefined;
  const goHome = () => navigate('');
  const open = (id: string) => { setQuery(''); navigate(id); };

  return (
    <>
      <a href="#main" className={s.skip}>ข้ามไปยังเนื้อหา</a>
      <header className={s.header}>
        <div className={`container ${s.headerInner}`}>
          <a href="#/" className={s.brand} aria-label="AumMondex หน้าแรก" onClick={(e) => { e.preventDefault(); setQuery(''); goHome(); }}>
            <span className={s.logo} aria-hidden="true">AM</span>
            <span className={s.name}>AumMondex</span>
          </a>
          <form role="search" className={s.search} onSubmit={(e) => {
            e.preventDefault();
            const hits = searchCategories(categories, query);
            if (hits.length === 1) open(hits[0]!.id); // Enter on a single match opens it
          }}>
            <Input type="search" label="ค้นหาหมวดหมู่" hideLabel placeholder="ค้นหาหมวดหมู่…" value={query}
              onChange={(e) => { setQuery(e.target.value); if (current) goHome(); }} />
          </form>
          <ThemePicker />
        </div>
      </header>
      <main id="main" className={`container ${s.main}`} tabIndex={-1}>
        {current ? (
          <>
            <Button variant="ghost" size="sm" icon="chevron" className={s.back} onClick={goHome}>หมวดหมู่ทั้งหมด</Button>
            <CategoryPage category={current} />
          </>
        ) : (
          <HomeView categories={categories} query={query} onOpen={open} onClearQuery={() => setQuery('')} />
        )}
      </main>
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
