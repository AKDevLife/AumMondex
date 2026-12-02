import { useMemo } from 'react';
import { compareEntries, type CategoryDefinition, type Entry } from '@core';
import { BadgeList } from '../../ui/Badge';
import { Button } from '../../ui/Button';
import { Icon } from '../../ui/Icon';
import { formatValue } from './format';
import { entryTitle } from './FieldList';
import s from './CompareTable.module.css';

/** Side-by-side table built by core `compareEntries` from registry compareFields. */
export function CompareTable({ category, entries, onRemove }: { category: CategoryDefinition; entries: readonly Entry[]; onRemove?: (id: string) => void }) {
  const cmp = useMemo(() => compareEntries(category, entries), [category, entries]);
  return (
    <>
      <div className={s.scroll} tabIndex={0} role="region" aria-label="ตารางเปรียบเทียบ (เลื่อนแนวนอนได้)">
        <table className={s.table}>
          <caption className="sr-only">เปรียบเทียบ {entries.length} รายการ</caption>
          <thead>
            <tr>
              <th scope="col" className={s.rowHead}>คุณสมบัติ</th>
              {entries.map((e) => (
                <th scope="col" key={e.id}>
                  <div className={s.colHead}>
                    <span>{entryTitle(category, e)}</span>
                    {onRemove && <Button size="sm" variant="ghost" icon="x" iconOnly onClick={() => onRemove(e.id)}>{`นำ ${entryTitle(category, e)} ออก`}</Button>}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {cmp.rows.map((row) => {
              const def = category.fields.find((f) => f.key === row.key)!;
              return (
                <tr key={row.key} className={row.allEqual ? undefined : s.diff}>
                  <th scope="row" className={s.rowHead}>{row.label}</th>
                  {row.values.map((v, i) => {
                    const f = formatValue(def, v);
                    return (
                      <td key={cmp.entryIds[i]} className={row.winners.includes(i) ? s.win : undefined}>
                        {!f ? '-' : f.kind === 'tags' ? <BadgeList items={f.items} /> : f.text}
                        {row.winners.includes(i) && <span className={s.winTag}><Icon name="check" size={12} />{row.winnerLabel}</span>}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className={s.legend}>แถวที่มีพื้นหลังคือคุณสมบัติที่แตกต่างกัน · สีเขียวคือค่าที่ดีที่สุด · "-" หมายถึงไม่มีข้อมูล</p>
    </>
  );
}
