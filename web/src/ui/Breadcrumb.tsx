import s from './Breadcrumb.module.css';

export interface Crumb { id: string; label: string }

/** หน้าแรก › …ancestors › current. Links use real hrefs; `onNavigate` keeps SPA navigation. */
export function Breadcrumb({ trail, current, onNavigate }: { trail: readonly Crumb[]; current: string; onNavigate: (id: string) => void }) {
  const items: Crumb[] = [{ id: '', label: 'หน้าแรก' }, ...trail];
  return (
    <nav aria-label="breadcrumb" className={s.nav}>
      <ol className={s.list}>
        {items.map((c) => (
          <li key={c.id || 'home'} className={s.item}>
            <a href={`/${c.id}`} className={s.link} onClick={(e) => { e.preventDefault(); onNavigate(c.id); }}>{c.label}</a>
            <span className={s.sep} aria-hidden="true">›</span>
          </li>
        ))}
        <li className={s.item}><span aria-current="page" className={s.current}>{current}</span></li>
      </ol>
    </nav>
  );
}
