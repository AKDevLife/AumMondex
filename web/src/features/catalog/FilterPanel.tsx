import { memo, useId, useMemo, useState } from 'react';
import { filterOptions, filterRangeBounds, type CategoryDefinition, type Entry, type FilterDefinition, type FilterState, type FilterValue } from '@core';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { Checkbox, Input, Select } from '../../ui/Field';
import s from './FilterPanel.module.css';

interface Props {
  category: CategoryDefinition;
  entries: readonly Entry[];
  state: FilterState;
  activeCount: number;
  onChange: (id: string, v: FilterValue) => void;
  onReset: () => void;
}

const toNum = (x: string) => (x.trim() === '' || Number.isNaN(Number(x)) ? undefined : Number(x));

/** Renders one control per FilterDefinition, chosen by `kind` only. */
function FilterControl({ category, def, entries, value, onChange }: {
  category: CategoryDefinition; def: FilterDefinition; entries: readonly Entry[]; value: FilterValue | undefined; onChange: Props['onChange'];
}) {
  const field = category.fields.find((f) => f.key === def.fields[0]);
  const label = (o: string) => field?.optionLabels?.[o] ?? o;
  const options = useMemo(() => (def.kind === 'select' || def.kind === 'multiselect' ? filterOptions(category, def.id, entries) : []), [category, def, entries]);

  switch (def.kind) {
    case 'search':
      return <Input type="search" label={def.label} placeholder="พิมพ์เพื่อค้นหา…"
        value={value?.kind === 'search' ? value.query : ''} onChange={(e) => onChange(def.id, { kind: 'search', query: e.target.value })} />;
    case 'select':
      return <Select label={def.label} placeholder="ทั้งหมด" options={options.map((o) => ({ value: o, label: label(o) }))}
        value={value?.kind === 'select' ? value.value : ''} onChange={(e) => onChange(def.id, { kind: 'select', value: e.target.value })} />;
    case 'multiselect': {
      const sel = value?.kind === 'multiselect' ? value.values : [];
      return (
        <fieldset className={s.group}>
          <legend className={s.legend}>{def.label}</legend>
          <div className={s.options}>
            {options.map((o) => (
              <Checkbox key={o} label={label(o)} checked={sel.includes(o)}
                onChange={(e) => onChange(def.id, { kind: 'multiselect', values: e.target.checked ? [...sel, o] : sel.filter((x) => x !== o) })} />
            ))}
          </div>
        </fieldset>
      );
    }
    case 'range': {
      const b = filterRangeBounds(category, def.id, entries);
      const v = value?.kind === 'range' ? value : { kind: 'range' as const };
      const str = (x: number | string | undefined) => (x === undefined ? '' : String(x));
      return (
        <fieldset className={s.group}>
          <legend className={s.legend}>{def.label}</legend>
          <div className={s.range}>
            <Input type="number" inputMode="numeric" label={`${def.label} ต่ำสุด`} hideLabel placeholder={b ? `ต่ำสุด ${b.min.toLocaleString('th-TH')}` : 'ต่ำสุด'}
              value={str(v.min)} onChange={(e) => onChange(def.id, { ...v, min: toNum(e.target.value) })} />
            <Input type="number" inputMode="numeric" label={`${def.label} สูงสุด`} hideLabel placeholder={b ? `สูงสุด ${b.max.toLocaleString('th-TH')}` : 'สูงสุด'}
              value={str(v.max)} onChange={(e) => onChange(def.id, { ...v, max: toNum(e.target.value) })} />
          </div>
        </fieldset>
      );
    }
    case 'boolean':
      return <Checkbox label={def.label} checked={value?.kind === 'boolean' && value.value}
        onChange={(e) => onChange(def.id, { kind: 'boolean', value: e.target.checked })} />;
  }
}

export const FilterPanel = memo(function FilterPanel({ category, entries, state, activeCount, onChange, onReset }: Props) {
  const [open, setOpen] = useState(false);
  const contentId = useId();
  return (
    <aside className={[s.wrap, open && s.open].filter(Boolean).join(' ')} aria-label="ตัวกรอง">
      <div className={s.toggle}>
        <Button icon="filter" block aria-expanded={open} aria-controls={contentId} onClick={() => setOpen((o) => !o)}>
          {open ? 'ซ่อนตัวกรอง' : 'แสดงตัวกรอง'}{activeCount ? ` (${activeCount})` : ''}
        </Button>
      </div>
      <div id={contentId} className={s.content}>
        <Card>
          <div className={s.head}>
            <h2 className={s.title}>ตัวกรอง</h2>
            <Button variant="ghost" size="sm" icon="reset" onClick={onReset} disabled={!activeCount}>ล้างตัวกรอง</Button>
          </div>
          <div className={s.panel}>
            {category.filters.map((def) => (
              <FilterControl key={def.id} category={category} def={def} entries={entries} value={state[def.id]} onChange={onChange} />
            ))}
          </div>
        </Card>
      </div>
    </aside>
  );
});
