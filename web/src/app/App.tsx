import { lazy, Suspense, useState, type ComponentType } from 'react';
import { searchCategories, type CategoryDefinition } from '@core';
import { CatalogView, CategoryIntro } from '../features/catalog/CatalogView';
import { FavoritesStrip } from '../features/home/FavoritesStrip';
import { Hero, HomeView, RelatedTools } from '../features/home/HomeView';
import { InstallCard } from '../features/home/InstallCard';
import { PullToRefresh, UpdateBanner } from './AppRefresh';
import { QuickLinks } from '../features/home/QuickLinks';
import { resolveTool } from '../features/tools/toolRegistry';
import { ThemePicker } from '../theme/ThemePicker';
import { InAppBanner } from '../features/inapp/OpenInBrowser';
import { FeedbackButton } from '../features/feedback/FeedbackButton';
import { Button } from '../ui/Button';
import { Input } from '../ui/Field';
import { EmptyState } from '../ui/States';
import { ErrorBoundary } from '../ui/ErrorBoundary';
import { ToastProvider } from '../ui/Toast';
import { DataProvider, useAppData, type AppData } from './DataContext';
import { useDocumentMeta } from './useDocumentMeta';
import { useRoute } from './useRoute';
import { VipProvider, useVip, useVipItem } from './vipState';
import { VipEffects, logoSrc } from './VipEffects';
import s from './App.module.css';

const PAGE_META = {
  privacy: { title: 'นโยบายความเป็นส่วนตัว', description: 'ข้อมูลที่ AumMondex เก็บ ใช้ และสิทธิของคุณตาม PDPA' },
  terms: { title: 'เงื่อนไขการใช้งาน', description: 'เงื่อนไขการใช้งานและข้อจำกัดความรับผิดของ AumMondex' },
  vip: { title: 'VIP', description: 'ปลดล็อกสี ธีม เสียง และลูกเล่นพิเศษของ AumMondex แบบรายเดือน' },
} as const;
/** Shown while a missing chunk (new deploy rolling out) triggers a reload (main.tsx) instead of a blank page. */
function Reloading() { return <p role="status" style={{ textAlign: 'center', padding: '2rem' }}>กำลังโหลดเวอร์ชันใหม่…</p>; }
function lazyPage<M extends Record<K, ComponentType<any>>, K extends keyof M>(load: () => Promise<M | undefined>, key: K) {
  return lazy(async (): Promise<{ default: M[K] }> => {
    try { const m = await load(); return { default: m?.[key] ?? (Reloading as unknown as M[K]) }; }
    catch { return { default: Reloading as unknown as M[K] }; }
  });
}
const VipPage = lazyPage(() => import('../features/vip/VipPage'), 'VipPage');
const TermsPage = lazyPage(() => import('../features/legal/TermsPage'), 'TermsPage');
const PrivacyPage = lazyPage(() => import('../features/legal/PrivacyPage'), 'PrivacyPage');

/** Picks the view by category kind; no category-id branching. */
function CategoryPage({ category, item, onItemChange, onOpen }: { category: CategoryDefinition; item: string | null; onItemChange: (id: string | null) => void; onOpen: (id: string) => void }) {
  if (category.kind === 'tool') {
    const Tool = resolveTool(category.toolId);
    return (
      <section aria-labelledby="cat-title">
        <CategoryIntro category={category} />
        {Tool ? <Suspense fallback={<p className="sr-only" role="status">กำลังโหลดเครื่องมือ…</p>}><Tool /></Suspense> : <EmptyState icon="🧩" title="ยังไม่มีเครื่องมือนี้" />}
        <RelatedTools category={category} onOpen={onOpen} />
      </section>
    );
  }
  // key resets filters, compare selection and modals when switching category
  return <CatalogView key={category.id} category={category} item={item} onItemChange={onItemChange} />;
}

function Shell() {
  const data = useAppData();
  const { registry } = data;
  const { route, navigate, setItem } = useRoute(registry);
  const [query, setQuery] = useState('');
  const vipActive = useVip().has('icons');
  const appIcon = useVipItem('icons');
  const current = route.categoryId ? registry.get(route.categoryId) : undefined;
  const parent = current?.parent ? registry.get(current.parent) : undefined;
  const page = route.page ? PAGE_META[route.page] : undefined;
  useDocumentMeta(route.notFound ? 'ไม่พบหน้านี้' : page?.title ?? current?.label ?? null, page?.description ?? current?.description);

  const open = (id: string) => { setQuery(''); navigate(id); };
  const searching = query.trim() !== '';
  // Search covers every level (sections, sub-categories, tools); browsing shows one level at a time.
  const cards = searching ? searchCategories(registry.list(), query) : null;

  return (
    <>
      <a href="#main" className={s.skip}>ข้ามไปยังเนื้อหา</a>
      <PullToRefresh />
      <UpdateBanner />
      <InAppBanner />
      <header className={s.header}>
        <div className={`container ${s.headerInner}`}>
          <a href="/" className={s.brand} aria-label="AumMondex หน้าแรก" onClick={(e) => { e.preventDefault(); setQuery(''); navigate(''); }}>
            <img className={s.logo} src={logoSrc(appIcon.vip ? appIcon.item : null)} alt="" width={36} height={36} />
            <span className={s.name}>AumMondex</span>
          </a>
          <form role="search" className={s.search} onSubmit={(e) => {
            e.preventDefault();
            const hits = searchCategories(registry.list(), query);
            if (hits.length === 1) open(hits[0]!.id); // Enter on a single match opens it
          }}>
            <Input type="search" label="ค้นหาหมวดหมู่" hideLabel placeholder="ค้นหาเครื่องมือ เช่น VAT, สุ่ม, BMI…" value={query}
              onChange={(e) => setQuery(e.target.value)} />
          </form>
          <div className={s.actions}>
            {data.vip && <Button size="sm" variant="ghost" className={`${s.vipLink} ${vipActive ? s.vipOn : ''}`} onClick={() => navigate('vip')} aria-label="VIP">👑<span className={s.vipText}> VIP</span></Button>}
            {data.feedback && <FeedbackButton sender={data.feedback} />}
            <ThemePicker />
          </div>
        </div>
      </header>
      <main id="main" className={`container ${s.main}`} tabIndex={-1}>
        <ErrorBoundary key={`${route.categoryId}|${route.notFound ? '404' : route.page ?? ''}`} onHome={() => navigate('')}>
        {cards ? (
          <HomeView categories={cards} query={query} onOpen={open} onClearQuery={() => setQuery('')} />
        ) : route.page === 'privacy' ? (
          <Suspense fallback={<p className="sr-only" role="status">กำลังโหลด…</p>}><PrivacyPage /></Suspense>
        ) : route.page === 'vip' ? (
          data.vip ? <Suspense fallback={<p className="sr-only" role="status">กำลังโหลด…</p>}><VipPage vip={data.vip} onPrivacy={() => navigate('privacy')} /></Suspense>
            : <EmptyState icon="👑" title="VIP ยังไม่เปิดให้บริการ" />
        ) : route.page === 'terms' ? (
          <Suspense fallback={<p className="sr-only" role="status">กำลังโหลด…</p>}><TermsPage onPrivacy={() => navigate('privacy')} /></Suspense>
        ) : route.notFound ? (
          <section aria-labelledby="nf-title">
            <h1 id="nf-title" className="sr-only">ไม่พบหน้านี้</h1>
            <EmptyState icon="🧭" title="ไม่พบหน้านี้" action={<Button icon="home" onClick={() => navigate('')}>กลับหน้าแรก</Button>}>ลิงก์อาจผิดหรือหน้านี้ถูกย้ายแล้ว</EmptyState>
          </section>
        ) : !current ? (
          <>
            <Hero />
            <InstallCard />
            <QuickLinks onOpen={open} />
            <FavoritesStrip onOpenItem={(c, i) => navigate(c, i)} onOpen={open} />
            <h2 className={s.sectionTitle}>ทุกหมวด</h2>
            <HomeView categories={registry.roots()} query="" onOpen={open} onClearQuery={() => setQuery('')} />
          </>
        ) : (
          <>
            <Button variant="ghost" size="sm" icon="chevron" className={s.back} onClick={() => navigate(parent?.id ?? '')}>
              {parent ? parent.label : 'หมวดหมู่ทั้งหมด'}
            </Button>
            {current.kind === 'section' ? (
              <HomeView title={current} categories={registry.children(current.id)} query="" onOpen={open} onClearQuery={() => setQuery('')} />
            ) : (
              <CategoryPage category={current} item={route.item} onItemChange={setItem} onOpen={open} />
            )}
          </>
        )}
        </ErrorBoundary>
      </main>
      <footer className={`container ${s.footer}`}>
        <a href="/privacy" onClick={(e) => { e.preventDefault(); navigate('privacy'); }}>นโยบายความเป็นส่วนตัว</a>
        <span aria-hidden="true"> · </span>
        <a href="/terms" onClick={(e) => { e.preventDefault(); navigate('terms'); }}>เงื่อนไขการใช้งาน</a>
        <span aria-hidden="true"> · </span>
        <a href="/vip" onClick={(e) => { e.preventDefault(); navigate('vip'); }}>VIP</a>
      </footer>
    </>
  );
}

export function App({ data }: { data: AppData }) {
  return (
    <DataProvider value={data}>
      <VipProvider vip={data.vip}><VipEffects /><ToastProvider><Shell /></ToastProvider></VipProvider>
    </DataProvider>
  );
}
