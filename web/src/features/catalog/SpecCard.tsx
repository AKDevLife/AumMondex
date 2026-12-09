import { memo, type ComponentType } from 'react';
import type { CategoryDefinition, Entry } from '@core';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { formatValue } from './format';
import { FieldList, entrySubtitle, entryTitle } from './FieldList';
import s from './SpecCard.module.css';

export interface SpecCardProps {
  category: CategoryDefinition;
  entry: Entry;
  inCompare: boolean;
  compareFull: boolean;
  onToggleCompare: (id: string) => void;
  onShowDetails: (id: string) => void;
  isFavorite: boolean;
  onToggleFavorite: (id: string) => void;
}

/** True if detailFields contain data not already on the card. */
export function hasExtraDetails(category: CategoryDefinition, entry: Entry): boolean {
  const onCard = new Set(category.display.cardFields);
  return category.display.detailFields.some((k) => {
    const def = category.fields.find((f) => f.key === k);
    return !onCard.has(k) && def && formatValue(def, entry.fields[k]);
  });
}

export const DefaultSpecCard = memo(function DefaultSpecCard({ category, entry, inCompare, compareFull, onToggleCompare, onShowDetails, isFavorite, onToggleFavorite }: SpecCardProps) {
  const canCompare = category.display.compareFields.length > 0;
  const title = entryTitle(category, entry);
  const subtitle = entrySubtitle(category, entry);
  return (
    <Card as="article" interactive highlight={inCompare} className={s.card} aria-label={title}>
      <header className={s.headRow}>
        <div className={s.head}>
          <h3 className={s.title}>{title}</h3>
          {subtitle && <p className={s.subtitle}>{subtitle}</p>}
        </div>
        <Button size="sm" variant="ghost" icon="heart" iconOnly iconFilled={isFavorite} aria-pressed={isFavorite}
          className={[s.favBtn, isFavorite && s.favOn].filter(Boolean).join(' ')} onClick={() => onToggleFavorite(entry.id)}>
          {isFavorite ? `นำ ${title} ออกจากรายการโปรด` : `บันทึก ${title} เป็นรายการโปรด`}
        </Button>
      </header>
      <FieldList category={category} entry={entry} keys={category.display.cardFields} />
      <div className={s.actions}>
        {canCompare && <Button size="sm" variant={inCompare ? 'accent' : 'secondary'} icon={inCompare ? 'check' : 'plus'}
          aria-pressed={inCompare} disabled={!inCompare && compareFull} onClick={() => onToggleCompare(entry.id)}
          title={!inCompare && compareFull ? 'เลือกเปรียบเทียบได้สูงสุด 3 รายการ' : undefined}>
          {inCompare ? 'เทียบสเปกแล้ว' : 'เทียบสเปก'}
        </Button>}
        {hasExtraDetails(category, entry) && (
          <Button size="sm" variant="ghost" icon="info" onClick={() => onShowDetails(entry.id)}>ดูรายละเอียด</Button>
        )}
      </div>
    </Card>
  );
});

/**
 * Extension point: optional per-category card renderers, keyed by category id.
 * Core components never branch on category ids; they just look up here and fall back to DefaultSpecCard.
 */
export const cardRenderers: Readonly<Record<string, ComponentType<SpecCardProps>>> = {};

export function resolveCardRenderer(categoryId: string): ComponentType<SpecCardProps> {
  return cardRenderers[categoryId] ?? DefaultSpecCard;
}
