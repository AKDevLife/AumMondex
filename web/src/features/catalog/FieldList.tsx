import type { CategoryDefinition, Entry } from '@core';
import { BadgeList } from '../../ui/Badge';
import { formatValue } from './format';
import s from './SpecCard.module.css';

/** Renders label/value pairs for the given field keys; empty fields are omitted. */
export function FieldList({ category, entry, keys }: { category: CategoryDefinition; entry: Entry; keys: readonly string[] }) {
  const rows = keys.flatMap((k) => {
    const def = category.fields.find((f) => f.key === k);
    const v = def && formatValue(def, entry.fields[k]);
    return def && v ? [{ def, v }] : [];
  });
  if (!rows.length) return null;
  return (
    <dl className={s.specs}>
      {rows.map(({ def, v }) => (
        <div key={def.key} className={[s.row, (v.kind === 'tags' || def.type === 'text') && s.stacked].filter(Boolean).join(' ')}>
          <dt className={s.dt}>{def.label}</dt>
          <dd className={s.dd}>{v.kind === 'tags' ? <BadgeList items={v.items} tone="primary" /> : v.text}</dd>
        </div>
      ))}
    </dl>
  );
}

export function entryTitle(category: CategoryDefinition, entry: Entry): string {
  return String(entry.fields[category.display.titleField] ?? entry.id);
}
export function entrySubtitle(category: CategoryDefinition, entry: Entry): string | null {
  const k = category.display.subtitleField;
  const def = k ? category.fields.find((f) => f.key === k) : undefined;
  const v = def && formatValue(def, entry.fields[def.key]);
  return v?.kind === 'text' ? v.text : null;
}
