import { lazy, Suspense, useEffect, useRef, useState, type ComponentType } from 'react';
import { searchCategories, type CategoryDefinition, type CategoryRegistry } from '@core';
import { Breadcrumb } from '../ui/Breadcrumb';
import { BottomNav, DesktopNav, activeTab } from './Nav';
import { useMediaQuery } from '../features/catalog/hooks';
import { Icon } from '../ui/Icon';
import { CatalogView, CategoryIntro, StarButton } from '../features/catalog/CatalogView';
import { FavoritesStrip } from '../features/home/FavoritesStrip';
import { HomeView, RelatedTools } from '../features/home/HomeView';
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
import { VipProvider, useVipItem } from './vipState';
import { VipEffects, logoSrc } from './VipEffects';
import s from './App.module.css';

const PAGE_META = {
  privacy: { title: 'นโยบายความเป็นส่วนตัว', description: 'ข้อมูลที่ AumMondex เก็บ ใช้ และสิทธิของคุณตาม PDPA' },
  terms: { title: 'เงื่อนไขการใช้งาน', description: 'เงื่อนไขการใช้งานและข้อจำกัดความรับผิดของ AumMondex' },
  categories: { title: 'หมวดหมู่ทั้งหมด', description: 'เครื่องมือทุกหมวดของ AumMondex' },
  favorites: { title: 'รายการโปรด', description: 'เครื่องมือและรายการที่คุณติดดาวไว้' },
  settings: { title: 'ตั้งค่า', description: 'โหมดสี สีหลัก เสียง และหน้าตาเครื่องมือ — เก็บในเครื่องนี้เท่านั้น' },
  more: { title: 'เพิ่มเติม', description: 'ตั้งค่า VIP ส่งความคิดเห็น และข้อมูลเกี่ยวกับ AumMondex' },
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
const AppPages = () => import('../features/more/AppPages');
const CategoriesPage = lazyPage(AppPages, 'CategoriesPage');
const FavoritesPage = lazyPage(AppPages, 'FavoritesPage');
const MorePage = lazyPage(AppPages, 'MorePage');
const SettingsPage = lazyPage(AppPages, 'SettingsPage');
const TermsPage = lazyPage(() => import('../features/legal/TermsPage'), 'TermsPage');
const PrivacyPage = lazyPage(() => import('../features/legal/PrivacyPage'), 'PrivacyPage');

/** Search by tool name/description, plus every tool inside a section whose name matches (e.g. "คำนวณ"). */
function searchAll(registry: CategoryRegistry, query: string): CategoryDefinition[] {
  const hits = searchCategories(registry.list(), query);
  const ids = new Set(hits.map((c) => c.id));
  const byName = searchCategories(registry.list().filter((c) => c.kind === 'section'), query).filter((c) => c.label.includes(query.trim()));
  for (const sec of byName) for (const c of registry.children(sec.id)) if (!ids.has(c.id)) { ids.add(c.id); hits.push(c); }
  return hits;
}

const searching0 = (q: string) => q.trim() !== '';

/** Ancestors of a category, root first (for the breadcrumb). */
function ancestors(registry: CategoryRegistry, c: CategoryDefinition): { id: string; label: string }[] {
  const out: { id: string; label: string }[] = [];
  for (let p = c.parent; p && registry.has(p); p = registry.get(p).parent) out.unshift({ id: p, label: registry.get(p).label });
  return out;
}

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
  const appIcon = useVipItem('icons');
  const current = route.categoryId ? registry.get(route.categoryId) : undefined;
  const page = route.page ? PAGE_META[route.page] : undefined;
  useDocumentMeta(route.notFound ? 'ไม่พบหน้านี้' : page?.title ?? current?.label ?? null, page?.description ?? current?.description, !!route.notFound);

  const open = (id: string) => { setQuery(''); navigate(id); };
  const go = open;
  const tab = searching0(query) ? null : activeTab(route);
  const searching = query.trim() !== '';
  // Search covers every level (sections, sub-categories, tools); browsing shows one level at a time.
  const cards = searching ? searchAll(registry, query) : null;
  const searchRef = useRef<HTMLInputElement>(null);
  // "/" focuses search from anywhere (not while typing in a field).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || el.closest('input, textarea, select, [contenteditable="true"]')) return;
      e.preventDefault(); searchRef.current?.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Mobile: compact app header — home shows logo/VIP/settings with search in the page; other pages show ← title 🔍.
  const mobile = useMediaQuery('(max-width: 767px)');
  const isHome = !current && !route.page && !route.notFound;
  const topBar = mobile && !isHome && !searching;
  const backTo = current ? (current.parent && registry.has(current.parent) ? current.parent : '')
    : route.page === 'privacy' || route.page === 'terms' || route.page === 'vip' || route.page === 'settings' ? 'more' : '';
  const title = route.notFound ? 'ไม่พบหน้านี้' : page?.title ?? current?.label ?? '';
  const focusSearch = () => { go(''); setTimeout(() => searchRef.current?.focus(), 0); };
  const searchForm = (
    <form role="search" className={s.search} onSubmit={(e) => {
            e.preventDefault();
            const hits = searchAll(registry, query);
            if (hits.length === 1) open(hits[0]!.id); // Enter on a single match opens it
          }}>
            <Input ref={searchRef} type="search" label="ค้นหาเครื่องมือ" hideLabel placeholder="ค้นหาเครื่องมือ เช่น VAT, สุ่ม, BMI…" value={query}
              enterKeyHint="search" autoComplete="off" title="ค้นหา (กด / เพื่อเริ่มพิมพ์ · ↓ ไปที่ผลลัพธ์ · Esc ล้าง)"
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setQuery('');
                if (e.key === 'ArrowDown') { const a = document.querySelector<HTMLAnchorElement>('[data-results] a'); if (a) { e.preventDefault(); a.focus(); } }
              }} />
          </form>);

  return (
    <>
      <a href="#main" className={s.skip}>ข้ามไปยังเนื้อหา</a>
      <PullToRefresh />
      <UpdateBanner />
      <InAppBanner />
      <header className={s.header}>
        {topBar ? (
        <div className={`container ${s.topBar}`}>
          <button type="button" className={s.iconBtn} onClick={() => go(backTo)} aria-label="ย้อนกลับ"><Icon name="chevron" size={22} /></button>
          <span className={s.topTitle}>{title}</span>
          {current && current.kind !== 'section' && <StarButton compact category={current} />}
          <button type="button" className={s.iconBtn} onClick={focusSearch} aria-label="ค้นหาเครื่องมือ (ไปหน้าแรก)"><Icon name="search" size={20} /></button>
        </div>
        ) : (
        <div className={`container ${s.headerInner}`}>
          <a href="/" className={s.brand} aria-label="AumMondex หน้าแรก" onClick={(e) => { e.preventDefault(); setQuery(''); navigate(''); }}>
            <img className={s.logo} src={logoSrc(appIcon.vip ? appIcon.item : null)} alt="" width={36} height={36} />
            <span className={s.name}>AumMondex</span>
          </a>
          <DesktopNav active={tab} onNavigate={go} />
          {!mobile && searchForm}
          <div className={s.actions}>
            {data.vip && <Button size="sm" variant="secondary" className={s.vipLink} onClick={() => navigate('vip')} aria-label="VIP">👑<span className={s.vipText}> VIP</span></Button>}
            {data.feedback && !mobile && <FeedbackButton sender={data.feedback} />}
            <ThemePicker onOpenPage={mobile ? () => go('settings') : undefined} />
          </div>
        </div>
        )}
      </header>
      <main id="main" className={`container ${s.main}`} tabIndex={-1}>
        <ErrorBoundary key={`${route.categoryId}|${route.notFound ? '404' : route.page ?? ''}`} onHome={() => navigate('')}>
        {mobile && (isHome || searching) && <div className={s.pageSearch}>{searchForm}</div>}
        {cards ? (
          <HomeView categories={cards} query={query} onOpen={open} onClearQuery={() => setQuery('')} />
        ) : route.page === 'privacy' ? (
          <Suspense fallback={<p className="sr-only" role="status">กำลังโหลด…</p>}><PrivacyPage /></Suspense>
        ) : route.page === 'vip' ? (
          data.vip ? <Suspense fallback={<p className="sr-only" role="status">กำลังโหลด…</p>}><VipPage vip={data.vip} onPrivacy={() => navigate('privacy')} /></Suspense>
            : <EmptyState icon="👑" title="VIP ยังไม่เปิดให้บริการ" />
        ) : route.page === 'categories' ? (
          <Suspense fallback={<p className="sr-only" role="status">กำลังโหลด…</p>}><CategoriesPage onOpen={open} /></Suspense>
        ) : route.page === 'favorites' ? (
          <Suspense fallback={<p className="sr-only" role="status">กำลังโหลด…</p>}><FavoritesPage onOpen={open} onOpenItem={(c, i) => navigate(c, i)} onNavigate={go} /></Suspense>
        ) : route.page === 'settings' ? (
          <Suspense fallback={<p className="sr-only" role="status">กำลังโหลด…</p>}><SettingsPage /></Suspense>
        ) : route.page === 'more' ? (
          <Suspense fallback={<p className="sr-only" role="status">กำลังโหลด…</p>}><MorePage onNavigate={go} /></Suspense>
        ) : route.page === 'terms' ? (
          <Suspense fallback={<p className="sr-only" role="status">กำลังโหลด…</p>}><TermsPage onPrivacy={() => navigate('privacy')} /></Suspense>
        ) : route.notFound ? (
          <section aria-labelledby="nf-title">
            <h1 id="nf-title" className="sr-only">ไม่พบหน้านี้</h1>
            <EmptyState icon="🧭" title="ไม่พบหน้านี้" action={<Button icon="home" onClick={() => navigate('')}>กลับหน้าแรก</Button>}>ลิงก์อาจผิดหรือหน้านี้ถูกย้ายแล้ว</EmptyState>
          </section>
        ) : !current ? (
          <>
            <QuickLinks onOpen={open} onAll={() => go('categories')} />
            <FavoritesStrip onOpenItem={(c, i) => navigate(c, i)} onOpen={open} />
            <h2 className={s.sectionTitle}>หมวดหมู่ทั้งหมด</h2>
            <HomeView tiles categories={registry.roots()} query="" onOpen={open} onClearQuery={() => setQuery('')} />
            <div className={s.after}><InstallCard /></div>
          </>
        ) : (
          <>
            <Breadcrumb trail={ancestors(registry, current)} current={current.label} onNavigate={(id) => { setQuery(''); navigate(id); }} />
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
      <BottomNav active={tab} onNavigate={go} />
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
