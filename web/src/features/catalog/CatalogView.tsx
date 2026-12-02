import { useCallback, useMemo, useState } from 'react';
import { cryptoRng, pickRandom, type CategoryDefinition, type Entry } from '@core';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { Modal } from '../../ui/Modal';
import { EmptyState, LoadingState } from '../../ui/States';
import { CompareTable } from './CompareTable';
import { CompareToolbar } from './CompareToolbar';
import { FieldList, entrySubtitle, entryTitle } from './FieldList';
import { FilterSheet, FilterSidebar } from './FilterPanel';
import { resolveCardRenderer } from './SpecCard';
import { useCategoryEntries, useCompareSelection, useFilteredEntries, useMediaQuery } from './hooks';
import s from './CatalogView.module.css';

let rng: ReturnType<typeof cryptoRng> | null = null;
const secureRng = () => (rng ??= cryptoRng())();

export function CategoryIntro({ category }: { category: CategoryDefinition }) {
  return (
    <div className={s.intro}>
      <h1 id="cat-title" className={s.heading}>{category.icon && <span aria-hidden="true">{category.icon}</span>}{category.label}</h1>
      {category.description && <p className={s.desc}>{category.description}</p>}
    </div>
  );
}

/** Generic catalog page; everything comes from the category definition + repository. */
export function CatalogView({ category }: { category: CategoryDefinition }) {
  const load = useCategoryEntries(category.id);
  return (
    <section aria-labelledby="cat-title">
      <CategoryIntro category={category} />
      {load.status === 'loading' && <LoadingState />}
      {load.status === 'error' && <EmptyState icon="⚠️" title="โหลดข้อมูลไม่สำเร็จ">{load.error}</EmptyState>}
      {load.status === 'ready' && <CatalogBody category={category} entries={load.entries} />}
    </section>
  );
}

function CatalogBody({ category, entries }: { category: CategoryDefinition; entries: Entry[] }) {
  const { state, setFilter, reset, replace, results, activeCount } = useFilteredEntries(category, entries);
  const isMobile = useMediaQuery('(max-width: 899px)');
  const compare = useCompareSelection();
  const [detailId, setDetailId] = useState<string | null>(null);
  const [picked, setPicked] = useState<Entry | null>(null);
  const [compareOpen, setCompareOpen] = useState(false);
  const Card_ = resolveCardRenderer(category.id);

  const byId = useMemo(() => new Map(entries.map((e) => [e.id, e])), [entries]);
  const selected = useMemo(() => compare.ids.flatMap((id) => byId.get(id) ?? []), [compare.ids, byId]);
  const detail = detailId ? byId.get(detailId) ?? null : null;

  const toggleCompare = useCallback((id: string) => (compare.ids.includes(id) ? compare.remove(id) : compare.add(id)), [compare]);
  const pick = useCallback((avoid?: string) => {
    const pool = results.length > 1 && avoid ? results.filter((e) => e.id !== avoid) : results;
    setPicked(pickRandom(pool, secureRng));
  }, [results]);
  const removeFromCompare = useCallback((id: string) => {
    compare.remove(id);
    if (compare.ids.length <= 2) setCompareOpen(false);
  }, [compare]);

  return (
    <div className={[s.layout, selected.length > 0 && s.withBar].filter(Boolean).join(' ')}>
      {isMobile
        ? <FilterSheet category={category} entries={entries} state={state} activeCount={activeCount} onApply={replace} />
        : <FilterSidebar category={category} entries={entries} state={state} activeCount={activeCount} onChange={setFilter} onReset={reset} />}
      <div className={s.results}>
        <div className={s.toolbar}>
          <p className={s.count} aria-live="polite">
            {activeCount ? <>พบ <strong>{results.length}</strong> รายการที่ตรงเงื่อนไข</> : <>ทั้งหมด <strong>{results.length}</strong> รายการ</>}
          </p>
          <div className={s.toolbarActions}>
            <Button icon="reset" onClick={reset} disabled={!activeCount}>รีเซ็ต</Button>
            <Button variant="primary" icon="shuffle" onClick={() => pick()} disabled={!results.length}>สุ่มเลือกให้ 1 อย่าง</Button>
          </div>
        </div>
        {results.length === 0 ? (
          <Card><EmptyState title="ไม่พบรายการที่ตรงเงื่อนไข" action={<Button onClick={reset} icon="reset">ล้างตัวกรอง</Button>}>ลองลดเงื่อนไขบางอย่างแล้วค้นหาใหม่</EmptyState></Card>
        ) : (
          <ul className={s.grid}>
            {results.map((e) => (
              <li key={e.id}>
                <Card_ category={category} entry={e} inCompare={compare.ids.includes(e.id)} compareFull={compare.isFull}
                  onToggleCompare={toggleCompare} onShowDetails={setDetailId} />
              </li>
            ))}
          </ul>
        )}
      </div>

      <CompareToolbar category={category} selected={selected} max={compare.max} onRemove={compare.remove} onClear={compare.clear} onOpen={() => setCompareOpen(true)} />

      <Modal open={!!detail} title={detail ? entryTitle(category, detail) : ''} onClose={() => setDetailId(null)}>
        {detail && <FieldList category={category} entry={detail} keys={category.display.detailFields} />}
      </Modal>

      <Modal open={!!picked} title="สุ่มได้รายการนี้" onClose={() => setPicked(null)}
        footer={<><Button onClick={() => setPicked(null)}>ปิด</Button><Button variant="primary" icon="shuffle" onClick={() => pick(picked?.id)}>สุ่มใหม่</Button></>}>
        {picked && (
          <div className={s.picked} aria-live="polite">
            <div>
              <p className={s.pickedLabel}>จาก {results.length} รายการที่ตรงเงื่อนไข</p>
              <p className={s.pickedTitle} data-testid="picked-title">{entryTitle(category, picked)}</p>
              {entrySubtitle(category, picked) && <p className={s.desc}>{entrySubtitle(category, picked)}</p>}
            </div>
            <FieldList category={category} entry={picked} keys={category.display.cardFields} />
          </div>
        )}
      </Modal>

      <Modal open={compareOpen && selected.length >= 2} size="lg" title={`เปรียบเทียบสเปก (${selected.length} รายการ)`} onClose={() => setCompareOpen(false)}
        footer={<><Button variant="ghost" icon="trash" onClick={() => { compare.clear(); setCompareOpen(false); }}>ล้างทั้งหมด</Button><Button variant="primary" onClick={() => setCompareOpen(false)}>เสร็จสิ้น</Button></>}>
        {selected.length >= 2 && <CompareTable category={category} entries={selected} onRemove={removeFromCompare} />}
      </Modal>
    </div>
  );
}
