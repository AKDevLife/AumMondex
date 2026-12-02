import { memo, useMemo, useState } from 'react';
import {
  applyFilters, filterOptions, filterRangeBounds,
  type CategoryDefinition, type Entry, type FilterDefinition, type FilterState, type FilterValue,
} from '@core';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { Input } from '../../ui/Field';
import { Modal } from '../../ui/Modal';
import { activeFilters } from './hooks';
import s from './FilterPanel.module.css';

type OnChange = (id: string, v: FilterValue) => void;

/** Rounded step so sliders move in friendly increments (1, 10, 100…). */
const niceStep = (span: number) => (span <= 100 ? 1 : 10 ** Math.floor(Math.log10(span / 50)));
const fmt = (n: number) => n.toLocaleString('th-TH');

function Chip({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button type="button" className={s.chip} aria-pressed={selected} onClick={onClick}>{children}</button>;
}

/** Dual-thumb range built from two native range inputs (keyboard + screen-reader friendly). */
function RangeSlider({ def, bounds, value, onChange }: {
  def: FilterDefinition; bounds: { min: number; max: number }; value: Extract<FilterValue, { kind: 'range' }> | undefined; onChange: OnChange;
}) {
  const step = niceStep(bounds.max - bounds.min);
  const lo = typeof value?.min === 'number' ? value.min : bounds.min;
  const hi = typeof value?.max === 'number' ? value.max : bounds.max;
  const pct = (n: number) => ((n - bounds.min) / Math.max(1, bounds.max - bounds.min)) * 100;
  // A thumb resting at its bound means "no limit" (filter inactive on that side).
  const emit = (a: number, b: number) => onChange(def.id, { kind: 'range', min: a <= bounds.min ? undefined : a, max: b >= bounds.max ? undefined : b });
  const active = lo > bounds.min || hi < bounds.max;
  return (
    <div className={s.group}>
      <div className={s.legendRow}>
        <span className={s.legend} id={`${def.id}-lbl`}>{def.label}</span>
        <span className={s.rangeValue} aria-live="polite">{active ? `${fmt(lo)} – ${fmt(hi)}` : 'ทั้งหมด'}</span>
      </div>
      <div className={s.slider} style={{ '--lo': `${pct(lo)}%`, '--hi': `${pct(hi)}%` } as React.CSSProperties}>
        <div className={s.track}><div className={[s.fill, active && s.fillActive].filter(Boolean).join(' ')} /></div>
        <input type="range" min={bounds.min} max={bounds.max} step={step} value={lo} aria-label={`${def.label} ต่ำสุด`}
          aria-valuetext={fmt(lo)} onChange={(e) => emit(Math.min(Number(e.target.value), hi), hi)} />
        <input type="range" min={bounds.min} max={bounds.max} step={step} value={hi} aria-label={`${def.label} สูงสุด`}
          aria-valuetext={fmt(hi)} onChange={(e) => emit(lo, Math.max(Number(e.target.value), lo))} />
      </div>
      <div className={s.bounds} aria-hidden="true"><span>{fmt(bounds.min)}</span><span>{fmt(bounds.max)}</span></div>
    </div>
  );
}

/** One control per FilterDefinition, chosen by `kind` only (no category-specific code). */
function FilterControl({ category, def, entries, value, onChange }: {
  category: CategoryDefinition; def: FilterDefinition; entries: readonly Entry[]; value: FilterValue | undefined; onChange: OnChange;
}) {
  const field = category.fields.find((f) => f.key === def.fields[0]);
  const label = (o: string) => field?.optionLabels?.[o] ?? o;
  const options = useMemo(() => (def.kind === 'select' || def.kind === 'multiselect' ? filterOptions(category, def.id, entries) : []), [category, def, entries]);

  switch (def.kind) {
    case 'search':
      return <Input type="search" label={def.label} placeholder="พิมพ์เพื่อค้นหา…"
        value={value?.kind === 'search' ? value.query : ''} onChange={(e) => onChange(def.id, { kind: 'search', query: e.target.value })} />;
    case 'select': {
      const cur = value?.kind === 'select' ? value.value : '';
      return (
        <div className={s.group} role="radiogroup" aria-label={def.label}>
          <span className={s.legend}>{def.label}</span>
          <div className={s.chips}>
            <Chip selected={cur === ''} onClick={() => onChange(def.id, { kind: 'select', value: '' })}>ทั้งหมด</Chip>
            {options.map((o) => <Chip key={o} selected={cur === o} onClick={() => onChange(def.id, { kind: 'select', value: cur === o ? '' : o })}>{label(o)}</Chip>)}
          </div>
        </div>
      );
    }
    case 'multiselect': {
      const sel = value?.kind === 'multiselect' ? value.values : [];
      return (
        <div className={s.group} role="group" aria-label={def.label}>
          <span className={s.legend}>{def.label}</span>
          <div className={s.chips}>
            {options.map((o) => (
              <Chip key={o} selected={sel.includes(o)}
                onClick={() => onChange(def.id, { kind: 'multiselect', values: sel.includes(o) ? sel.filter((x) => x !== o) : [...sel, o] })}>
                {label(o)}
              </Chip>
            ))}
          </div>
        </div>
      );
    }
    case 'range': {
      const b = filterRangeBounds(category, def.id, entries);
      return b ? <RangeSlider def={def} bounds={b} value={value?.kind === 'range' ? value : undefined} onChange={onChange} /> : null;
    }
    case 'boolean': {
      const on = value?.kind === 'boolean' && value.value;
      return (
        <div className={s.group}>
          <div className={s.chips}><Chip selected={on} onClick={() => onChange(def.id, { kind: 'boolean', value: !on })}>{def.label}</Chip></div>
        </div>
      );
    }
  }
}

function FilterControls({ category, entries, state, onChange }: { category: CategoryDefinition; entries: readonly Entry[]; state: FilterState; onChange: OnChange }) {
  return (
    <div className={s.panel}>
      {category.filters.map((def) => <FilterControl key={def.id} category={category} def={def} entries={entries} value={state[def.id]} onChange={onChange} />)}
    </div>
  );
}

interface Props {
  category: CategoryDefinition;
  entries: readonly Entry[];
  state: FilterState;
  activeCount: number;
  onChange: OnChange;
  onReset: () => void;
}

/** Desktop: sticky sidebar, results update live. */
export const FilterSidebar = memo(function FilterSidebar({ category, entries, state, activeCount, onChange, onReset }: Props) {
  return (
    <aside className={s.sidebar} aria-label="ตัวกรอง">
      <Card>
        <div className={s.head}>
          <h2 className={s.title}>ตัวกรอง</h2>
          <Button variant="ghost" size="sm" icon="reset" onClick={onReset} disabled={!activeCount}>ล้างตัวกรอง</Button>
        </div>
        <FilterControls category={category} entries={entries} state={state} onChange={onChange} />
      </Card>
    </aside>
  );
});

/**
 * Mobile: button → bottom sheet. Edits a draft; "ใช้ตัวกรอง" applies it (shows the result count first),
 * closing without applying discards the draft. Matching always uses core `applyFilters`.
 */
export function FilterSheet({ category, entries, state, activeCount, onApply }: {
  category: CategoryDefinition; entries: readonly Entry[]; state: FilterState; activeCount: number; onApply: (s: FilterState) => void;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<FilterState>(state);
  const draftActive = useMemo(() => activeFilters(draft), [draft]);
  const preview = useMemo(() => (open ? applyFilters(category, entries, draftActive).length : 0), [open, category, entries, draftActive]);
  const nDraft = Object.keys(draftActive).length;
  const openSheet = () => { setDraft(state); setOpen(true); };

  return (
    <>
      <div className={s.mobileBar}>
        <Button icon="filter" block onClick={openSheet} aria-haspopup="dialog">
          ตัวกรอง{activeCount ? ` (${activeCount})` : ''}
        </Button>
      </div>
      <Modal sheet open={open} title="ตัวกรอง" onClose={() => setOpen(false)}
        footer={
          <div className={s.sheetFoot}>
            <Button variant="ghost" icon="reset" onClick={() => setDraft({})} disabled={!nDraft}>ล้าง</Button>
            <Button variant="primary" size="lg" className={s.apply} disabled={preview === 0}
              onClick={() => { onApply(draft); setOpen(false); }}>
              {preview === 0 ? 'ไม่พบรายการ' : `ใช้ตัวกรอง · ${preview} รายการ`}
            </Button>
          </div>
        }>
        <FilterControls category={category} entries={entries} state={draft} onChange={(id, v) => setDraft((d) => ({ ...d, [id]: v }))} />
      </Modal>
    </>
  );
}
