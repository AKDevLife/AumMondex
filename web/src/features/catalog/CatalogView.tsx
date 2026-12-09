import { useCallback, useMemo, useState } from 'react';
import { cryptoRng, pickRandom, type CategoryDefinition, type Entry } from '@core';
import { shareLink, useFavoriteTools, useFavorites } from '../../app/personal';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { Modal } from '../../ui/Modal';
import { EmptyState, ErrorState, LoadingState } from '../../ui/States';
import { useToast } from '../../ui/Toast';
import { useVip } from '../../app/vipState';
import { CompareTable } from './CompareTable';
import { CompareToolbar } from './CompareToolbar';
import { FieldList, entrySubtitle, entryTitle } from './FieldList';
import { FilterSheet, FilterSidebar } from './FilterPanel';
import { resolveCardRenderer } from './SpecCard';
import { useCategoryEntries, useCompareSelection, useFilteredEntries, useMediaQuery } from './hooks';
import s from './CatalogView.module.css';

let rng: ReturnType<typeof cryptoRng> | null = null;
const secureRng = () => (rng ??= cryptoRng())();

/** Tool header: icon tile · name · short description · ☆ (on mobile the ☆ lives in the app top bar instead). */
export function CategoryIntro({ category }: { category: CategoryDefinition }) {
  const mobile = useMediaQuery('(max-width: 767px)');
  return (
    <div className={s.intro}>
      {category.icon && <span className={s.introIcon} aria-hidden="true">{category.icon}</span>}
      <div className={s.introText}>
        <h1 id="cat-title" className={s.heading}>{category.label}</h1>
        {category.description && <p className={s.lead}>{category.description}</p>}
      </div>
      {!mobile && <StarButton category={category} />}
    </div>
  );
}

/** ☆/★ — pin this tool to "รายการโปรดของคุณ" on the home page (stored on this device only). VIP only. */
export function StarButton({ category, compact }: { category: CategoryDefinition; compact?: boolean }) {
  const { ids, toggle } = useFavoriteTools();
  const vip = useVip().has('favorites');
  const toast = useToast();
  const on = ids.includes(category.id);
  if (!vip) return (
    <a href="/vip?join=1" className={[s.star, s.starLocked, compact && s.starCompact].filter(Boolean).join(' ')} aria-label={`ติดดาว ${category.label} (VIP)`} title="ติดดาวเครื่องมือไว้ที่หน้าแรก — สำหรับสมาชิก VIP">
      <span aria-hidden="true">☆</span><span className={s.starText}>ติดดาว</span>
    </a>
  );
  return (
    <button type="button" className={[s.star, on && s.starOn, compact && s.starCompact].filter(Boolean).join(' ')} aria-pressed={on}
      aria-label={on ? `เอา ${category.label} ออกจากรายการโปรด` : `ติดดาว ${category.label} ไว้ที่หน้าแรก`}
      onClick={() => toast(toggle(category.id) ? 'ติดดาวแล้ว — ดูได้ที่หน้าแรก' : 'เอาออกจากรายการโปรดแล้ว')}>
      <span aria-hidden="true">{on ? '★' : '☆'}</span><span className={s.starText}>{on ? 'ติดดาวแล้ว' : 'ติดดาว'}</span>
    </button>
  );
}

interface Props { category: CategoryDefinition; item?: string | null; onItemChange?: (id: string | null) => void }

/** Generic catalog page; everything comes from the category definition + repository. */
export function CatalogView({ category, item = null, onItemChange }: Props) {
  const load = useCategoryEntries(category.id);
  return (
    <section aria-labelledby="cat-title">
      <CategoryIntro category={category} />
      {load.status === 'loading' && <LoadingState />}
      {load.status === 'error' && (load.offline
        ? <EmptyState icon="📶" title="ออฟไลน์อยู่" action={<Button icon="reset" onClick={load.retry}>ลองใหม่</Button>}>
            หมวดนี้ยังไม่เคยเปิดตอนออนไลน์ จึงยังไม่มีข้อมูลในเครื่อง — เชื่อมต่ออินเทอร์เน็ตแล้วจะโหลดให้อัตโนมัติ (เครื่องมืออื่นยังใช้ได้ตามปกติ)
          </EmptyState>
        : <ErrorState title="โหลดข้อมูลไม่สำเร็จ" action={<Button icon="reset" onClick={load.retry}>ลองใหม่</Button>}>
            ลองใหม่อีกครั้ง หรือกลับมาภายหลัง
          </ErrorState>)}
      {load.status === 'ready' && <CatalogBody category={category} entries={load.entries} item={item} onItemChange={onItemChange} />}
    </section>
  );
}

function CatalogBody({ category, entries, item, onItemChange }: { category: CategoryDefinition; entries: Entry[] } & Props) {
  const toast = useToast();
  const fav = useFavorites(category.id);
  const [favOnly, setFavOnly] = useState(false);
  const pool = useMemo(() => (favOnly ? entries.filter((e) => fav.ids.has(e.id)) : entries), [favOnly, entries, fav.ids]);
  const { state, setFilter, reset, replace, results, activeCount } = useFilteredEntries(category, pool);
  const isMobile = useMediaQuery('(max-width: 1023px)');
  const compare = useCompareSelection();
  const canCompare = category.display.compareFields.length > 0;
  const [localDetail, setLocalDetail] = useState<string | null>(null);
  const [picked, setPicked] = useState<Entry | null>(null);
  const [compareOpen, setCompareOpen] = useState(false);
  const Card_ = resolveCardRenderer(category.id);

  const byId = useMemo(() => new Map(entries.map((e) => [e.id, e])), [entries]);
  const selected = useMemo(() => compare.ids.flatMap((id) => byId.get(id) ?? []), [compare.ids, byId]);
  // Detail modal is driven by `?item=` when routed (shareable deep link), else local state.
  const detailId = onItemChange ? item : localDetail;
  const detail = detailId ? byId.get(detailId) ?? null : null;
  const showDetails = useCallback((id: string | null) => (onItemChange ? onItemChange(id) : setLocalDetail(id)), [onItemChange]);

  const toggleCompare = useCallback((id: string) => (compare.ids.includes(id) ? compare.remove(id) : compare.add(id)), [compare]);
  const pick = useCallback((avoid?: string) => {
    const p = pickRandom(results.length > 1 && avoid ? results.filter((e) => e.id !== avoid) : results, secureRng);
    setPicked(p);
  }, [results]);
  const share = useCallback(async (e: Entry) => {
    const url = `${window.location.origin}/${encodeURIComponent(category.id)}?item=${encodeURIComponent(e.id)}`;
    const r = await shareLink(entryTitle(category, e), url);
    if (r === 'copied') toast('คัดลอกลิงก์แล้ว'); else if (r === 'failed') toast('แชร์ไม่สำเร็จ', 'error');
  }, [category, toast]);
  const removeFromCompare = useCallback((id: string) => { compare.remove(id); if (compare.ids.length <= 2) setCompareOpen(false); }, [compare]);
  const favCount = useMemo(() => entries.filter((e) => fav.ids.has(e.id)).length, [entries, fav.ids]);
  const anyFilter = activeCount > 0 || favOnly;
  const resetAll = useCallback(() => { reset(); setFavOnly(false); }, [reset]);

  const entryActions = (e: Entry) => (
    <>
      <Button icon="heart" iconFilled={fav.ids.has(e.id)} aria-pressed={fav.ids.has(e.id)} onClick={() => fav.toggle(e.id)}>
        {fav.ids.has(e.id) ? 'อยู่ในรายการโปรด' : 'บันทึกรายการโปรด'}
      </Button>
      <Button icon="share" onClick={() => share(e)}>แชร์</Button>
    </>
  );

  return (
    <div className={[s.layout, selected.length > 0 && s.withBar].filter(Boolean).join(' ')}>
      {isMobile
        ? <FilterSheet category={category} entries={pool} state={state} activeCount={activeCount} onApply={replace} />
        : <FilterSidebar category={category} entries={pool} state={state} activeCount={activeCount} onChange={setFilter} onReset={reset} />}
      <div className={s.results}>
        <div className={s.toolbar}>
          <p className={s.count} aria-live="polite">
            {anyFilter ? <>พบ <strong>{results.length}</strong> รายการที่ตรงเงื่อนไข</> : <>ทั้งหมด <strong>{results.length}</strong> รายการ</>}
          </p>
          <div className={s.toolbarActions}>
            <Button icon="heart" iconFilled={favOnly} aria-pressed={favOnly} onClick={() => setFavOnly((v) => !v)} disabled={!favCount && !favOnly}>
              รายการโปรด{favCount ? ` (${favCount})` : ''}
            </Button>
            <Button icon="reset" onClick={resetAll} disabled={!anyFilter}>รีเซ็ต</Button>
            {!isMobile && <Button variant="primary" icon="shuffle" onClick={() => pick()} disabled={!results.length}>สุ่มเลือกให้ 1 อย่าง</Button>}
          </div>
        </div>
        {results.length === 0 ? (
          <Card><EmptyState title="ไม่พบรายการที่ตรงเงื่อนไข" action={<Button onClick={resetAll} icon="reset">ล้างตัวกรอง</Button>} /></Card>
        ) : (
          <ul className={s.grid}>
            {results.map((e) => (
              <li key={e.id}>
                <Card_ category={category} entry={e} inCompare={compare.ids.includes(e.id)} compareFull={compare.isFull}
                  onToggleCompare={toggleCompare} onShowDetails={showDetails} isFavorite={fav.ids.has(e.id)} onToggleFavorite={fav.toggle} />
              </li>
            ))}
          </ul>
        )}
        {isMobile && results.length > 0 && (
          <div className={s.stickyPick}>
            <Button variant="primary" size="lg" icon="shuffle" block onClick={() => pick()}>สุ่มเลือกให้ 1 อย่าง</Button>
          </div>
        )}
      </div>

      {canCompare && <CompareToolbar category={category} selected={selected} max={compare.max} onRemove={compare.remove} onClear={compare.clear} onOpen={() => setCompareOpen(true)} />}

      <Modal open={!!detail} title={detail ? entryTitle(category, detail) : ''} onClose={() => showDetails(null)}
        footer={detail ? entryActions(detail) : undefined}>
        {detail && <FieldList category={category} entry={detail} keys={category.display.detailFields} />}
      </Modal>

      <Modal open={!!picked} title="สุ่มได้รายการนี้" onClose={() => setPicked(null)}
        footer={picked ? <>{entryActions(picked)}<Button variant="primary" icon="shuffle" onClick={() => pick(picked.id)}>สุ่มใหม่</Button></> : undefined}>
        {picked && (
          <div className={s.picked} aria-live="polite">
            <div>
              <p className={s.pickedTitle} data-testid="picked-title">{entryTitle(category, picked)}</p>
              {entrySubtitle(category, picked) && <p className={s.desc}>{entrySubtitle(category, picked)}</p>}
            </div>
            <FieldList category={category} entry={picked} keys={category.display.detailFields} />
          </div>
        )}
      </Modal>


      {canCompare && (
        <Modal open={compareOpen && selected.length >= 2} size="lg" title={`เปรียบเทียบสเปก (${selected.length} รายการ)`} onClose={() => setCompareOpen(false)}
          footer={<><Button variant="ghost" icon="trash" onClick={() => { compare.clear(); setCompareOpen(false); }}>ล้างทั้งหมด</Button><Button variant="primary" onClick={() => setCompareOpen(false)}>เสร็จสิ้น</Button></>}>
          {selected.length >= 2 && <CompareTable category={category} entries={selected} onRemove={removeFromCompare} />}
        </Modal>
      )}
    </div>
  );
}
