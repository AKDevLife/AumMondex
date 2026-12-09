import { useEffect, type MouseEvent } from 'react';
import { Icon, type IconName } from '../ui/Icon';
import type { Route } from './useRoute';
import s from './Nav.module.css';

export type Tab = 'home' | 'categories' | 'favorites' | 'more';
const TABS: readonly { id: Tab; path: string; label: string; icon: IconName }[] = [
  { id: 'home', path: '', label: 'หน้าแรก', icon: 'home' },
  { id: 'categories', path: 'categories', label: 'หมวดหมู่', icon: 'grid' },
  { id: 'favorites', path: 'favorites', label: 'รายการโปรด', icon: 'star' },
  { id: 'more', path: 'more', label: 'เพิ่มเติม', icon: 'more' },
];

/** Which tab a route belongs to: every section/tool page lives under "หมวดหมู่". */
export function activeTab(route: Route): Tab | null {
  if (route.notFound) return null;
  if (route.categoryId || route.page === 'categories') return 'categories';
  if (route.page === 'favorites') return 'favorites';
  if (route.page) return 'more';
  return 'home';
}

const link = (path: string, go: (id: string) => void) => ({
  href: `/${path}`,
  onClick: (e: MouseEvent) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); go(path); },
});

/** Mobile (< 768px): fixed bottom tab bar. Hidden while a text field has focus so it never floats over the keyboard. */
export function BottomNav({ active, onNavigate }: { active: Tab | null; onNavigate: (id: string) => void }) {
  useTyping();
  return (
    <nav className={s.bottom} aria-label="เมนูหลัก">
      {TABS.map((t) => (
        <a key={t.id} {...link(t.path, onNavigate)} className={s.tab} aria-current={active === t.id ? 'page' : undefined}>
          <Icon name={t.icon} size={22} filled={t.id === 'favorites' && active === t.id} />
          <span>{t.label}</span>
        </a>
      ))}
    </nav>
  );
}

/** Tablet/desktop (≥ 768px): text links in the header. "เพิ่มเติม" is not needed there (settings/VIP/feedback are in the header). */
export function DesktopNav({ active, onNavigate }: { active: Tab | null; onNavigate: (id: string) => void }) {
  return (
    <nav className={s.top} aria-label="เมนูหลัก (เดสก์ท็อป)">
      {TABS.filter((t) => t.id !== 'more').map((t) => (
        <a key={t.id} {...link(t.path, onNavigate)} className={s.topLink} aria-current={active === t.id ? 'page' : undefined}>{t.label}</a>
      ))}
    </nav>
  );
}

const TYPING = 'input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]):not([type=color]):not([type=range]), textarea, select, [contenteditable="true"]';
/** Marks <html data-typing> while a text field is focused (CSS hides the bottom nav on mobile). */
function useTyping() {
  useEffect(() => {
    const root = document.documentElement;
    const on = (e: FocusEvent) => { if ((e.target as Element | null)?.matches?.(TYPING)) root.dataset.typing = ''; };
    const off = () => { setTimeout(() => { if (!document.activeElement?.matches?.(TYPING)) delete root.dataset.typing; }, 0); };
    document.addEventListener('focusin', on); document.addEventListener('focusout', off);
    return () => { document.removeEventListener('focusin', on); document.removeEventListener('focusout', off); delete root.dataset.typing; };
  }, []);
}
