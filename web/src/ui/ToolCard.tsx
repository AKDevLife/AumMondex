import type { CategoryDefinition } from '@core';
import s from './ToolCard.module.css';

/**
 * One card for categories and tools (home, section pages, popular, related, search).
 * `compact`: icon + name + one-line description, for horizontal rows.
 */
export function ToolCard({ category, meta, compact, tile, onOpen }: {
  category: CategoryDefinition; meta?: string; compact?: boolean;
  /** Mobile: icon tile (icon · name · count) for app-style grids; a normal card from 768px. */
  tile?: boolean; onOpen: (id: string) => void;
}) {
  return (
    <a href={`/${category.id}`} className={[s.card, compact && s.compact, tile && s.tile].filter(Boolean).join(' ')} onClick={(e) => { e.preventDefault(); onOpen(category.id); }}>
      <span className={s.icon} aria-hidden="true" data-part="name">{category.icon ?? '🧩'}</span>
      <span className={s.text}>
        <span className={s.label} data-part="name">{category.label}</span>
        {category.description && <span className={s.desc}>{category.description}</span>}
        {meta && <span className={s.meta}>{meta}</span>}
      </span>
      <span className={s.chev} aria-hidden="true">›</span>
    </a>
  );
}
