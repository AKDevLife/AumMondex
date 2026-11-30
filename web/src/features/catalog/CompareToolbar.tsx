import type { CategoryDefinition, Entry } from '@core';
import { Button } from '../../ui/Button';
import { entryTitle } from './FieldList';
import s from './CompareToolbar.module.css';

interface Props { category: CategoryDefinition; selected: readonly Entry[]; max: number; onRemove: (id: string) => void; onClear: () => void; onOpen: () => void }

export function CompareToolbar({ category, selected, max, onRemove, onClear, onOpen }: Props) {
  if (!selected.length) return null;
  return (
    <div className={s.bar} role="region" aria-label="รายการเปรียบเทียบ">
      <div className={`container ${s.inner}`}>
        <span className={s.count} aria-live="polite">เทียบสเปก {selected.length}/{max}</span>
        <ul className={s.chips}>
          {selected.map((e) => (
            <li key={e.id} className={s.chip}>
              {entryTitle(category, e)}
              <Button size="sm" variant="ghost" icon="x" iconOnly onClick={() => onRemove(e.id)}>{`นำ ${entryTitle(category, e)} ออก`}</Button>
            </li>
          ))}
        </ul>
        <div className={s.actions}>
          <Button size="sm" variant="ghost" icon="trash" onClick={onClear}>ล้างทั้งหมด</Button>
          <Button size="sm" variant="primary" icon="columns" onClick={onOpen} disabled={selected.length < 2}
            title={selected.length < 2 ? 'เลือกอย่างน้อย 2 รายการ' : undefined}>
            เปิดตารางเปรียบเทียบ
          </Button>
        </div>
      </div>
    </div>
  );
}
