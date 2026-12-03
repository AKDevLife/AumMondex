import { useEffect, useState } from 'react';
import { useAppData } from '../../app/DataContext';
import { useAllFavorites } from '../../app/personal';
import s from './HomeView.module.css';

type Item = { categoryId: string; entryId: string; title: string; icon?: string; category: string };

/** "รายการโปรดของคุณ" on the home page: favorites saved in this browser, across all catalogs. */
export function FavoritesStrip({ onOpenItem }: { onOpenItem: (categoryId: string, entryId: string) => void }) {
  const { registry, repository } = useAppData();
  const favs = useAllFavorites();
  const [items, setItems] = useState<Item[]>([]);
  useEffect(() => {
    let alive = true;
    const byCat = new Map<string, Set<string>>();
    for (const f of favs) if (registry.has(f.categoryId)) byCat.set(f.categoryId, (byCat.get(f.categoryId) ?? new Set()).add(f.entryId));
    Promise.all([...byCat].map(async ([cid, ids]) => {
      const cat = registry.get(cid);
      const entries = await repository.list({ categoryId: cid, status: 'published' }).catch(() => []);
      return entries.filter((e) => ids.has(e.id)).map((e) => ({
        categoryId: cid, entryId: e.id, title: String(e.fields[cat.display.titleField] ?? e.id), icon: cat.icon, category: cat.label,
      }));
    })).then((groups) => alive && setItems(groups.flat()));
    return () => { alive = false; };
  }, [favs, registry, repository]);
  if (!items.length) return null;
  return (
    <section aria-labelledby="fav-title" className={s.favs}>
      <h2 id="fav-title" className={s.favTitle}>รายการโปรดของคุณ</h2>
      <ul className={s.favList}>
        {items.map((it) => (
          <li key={`${it.categoryId}/${it.entryId}`}>
            <a className={s.favChip} href={`/${it.categoryId}?item=${encodeURIComponent(it.entryId)}`}
              onClick={(e) => { e.preventDefault(); onOpenItem(it.categoryId, it.entryId); }}>
              <span aria-hidden="true">{it.icon ?? '⭐'}</span>{it.title}<span className="sr-only"> ({it.category})</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
