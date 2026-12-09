import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { calculators, splitItemized } from '@core';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { ConfirmDialog } from '../../ui/ConfirmDialog';
import { Checkbox, Input } from '../../ui/Field';
import { useToast } from '../../ui/Toast';
import { CalculatorView } from './CalculatorView';
import { Modal } from '../../ui/Modal';
import { renderBillImage } from './billImage';
import { useVipItem } from '../../app/vipState';
import s from './BillSplit.module.css';

type Mode = 'equal' | 'items';
interface Row { key: number; name: string; qty: string; price: string; sharedBy: number[] }
const baht = (n: number) => `${n.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} บาท`;
const num = (x: string) => (x.trim() === '' ? NaN : Number(x.replace(/,/g, '')));
/** Optional percentage (service charge / VAT): blank = 0; out of 0–100 or not a number = error. */
const pct = (x: string) => (x.trim() === '' ? 0 : num(x));
const pctError = (x: string) => { const v = pct(x); return Number.isFinite(v) && v >= 0 && v <= 100 ? undefined : 'ใส่ 0–100'; };
const fmtPct = (n: number) => `${n.toLocaleString('th-TH', { maximumFractionDigits: 2 })}%`;

/** "หารบิล": equal split (generic calculator) or itemized — who had what. Nothing is stored. */
export function BillSplit() {
  // The calculator spec that declared this UI (its generic form is the "equal split" mode).
  const spec = calculators.find((c) => c.customTool === 'bill-split')!;
  const [mode, setMode] = useState<Mode>(() => (new URLSearchParams(location.search).has('total') ? 'equal' : 'items'));
  return (
    <div className={s.wrap}>
      <div className={s.modes} role="tablist" aria-label="วิธีหาร">
        <button type="button" role="tab" aria-selected={mode === 'items'} className={s.mode} onClick={() => setMode('items')}>🧾 แยกตามรายการ</button>
        <button type="button" role="tab" aria-selected={mode === 'equal'} className={s.mode} onClick={() => setMode('equal')}>➗ หารเท่ากัน</button>
      </div>
      {mode === 'equal' ? <CalculatorView spec={spec} /> : <Itemized />}
    </div>
  );
}

function Itemized() {
  const toast = useToast();
  const [people, setPeople] = useState<string[]>([]);
  const [name, setName] = useState('');
  const [rows, setRows] = useState<Row[]>([]);
  const nextKey = useRef(1);
  const nameRef = useRef<HTMLInputElement>(null);

  const addPerson = (e?: FormEvent) => {
    e?.preventDefault();
    const n = name.trim();
    if (!n) return;
    if (people.includes(n)) { toast('มีชื่อนี้แล้ว', 'error'); return; }
    setPeople((p) => [...p, n]);
    setName('');
    nameRef.current?.focus();
  };
  const removePerson = (i: number) => {
    setPeople((p) => p.filter((_, k) => k !== i));
    setRows((rs) => rs.map((r) => ({ ...r, sharedBy: r.sharedBy.filter((k) => k !== i).map((k) => (k > i ? k - 1 : k)) })));
  };
  const addRow = () => setRows((rs) => [...rs, { key: nextKey.current++, name: '', qty: '1', price: '', sharedBy: [] }]);
  const patch = (key: number, p: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...p } : r)));
  const toggleWho = (r: Row, i: number) => patch(r.key, { sharedBy: r.sharedBy.includes(i) ? r.sharedBy.filter((k) => k !== i) : [...r.sharedBy, i].sort((a, b) => a - b) });
  const [confirmReset, setConfirmReset] = useState(false);
  const [service, setService] = useState('');
  const [vat, setVat] = useState('');
  const reset = () => { setPeople([]); setRows([]); setName(''); setService(''); setVat(''); };

  const filled = rows.filter((r) => r.price.trim() !== '');
  const result = useMemo(() => (people.length && filled.length
    ? splitItemized({ people, items: filled.map((r) => ({ name: (num(r.qty) > 1 ? `${r.name} ×${num(r.qty)}` : r.name), price: num(r.price), sharedBy: r.sharedBy })), servicePct: pct(service), vatPct: pct(vat) })
    : null), [people, filled, service, vat]);
  const servicePct = pct(service), vatPct = pct(vat);
  const charges = result?.ok && (result.service > 0 || result.vat > 0);

  const copy = async () => {
    if (!result?.ok) return;
    const extra = [result.service > 0 && `ค่าบริการ ${fmtPct(servicePct)}`, result.vat > 0 && `VAT ${fmtPct(vatPct)}`].filter(Boolean).join(' + ');
    const text = [`หารบิล รวม ${baht(result.total)}${extra ? ` (รวม${extra})` : ''}`, ...result.people.map((p) => `• ${p.name}: ${baht(p.total)}`)].join('\n');
    try { await navigator.clipboard.writeText(text); toast('คัดลอกสรุปแล้ว — วางในแชทได้เลย'); } catch { toast('คัดลอกไม่สำเร็จ', 'error'); }
  };
  const [image, setImage] = useState<string | null>(null);
  const bill = useVipItem('bills');
  const [title, setTitle] = useState('');
  const [watermark, setWatermark] = useState(true);
  const openSummary = async () => {
    if (!result?.ok) return;
    await document.fonts?.ready;
    const accent = getComputedStyle(document.documentElement).getPropertyValue('--color-primary').trim() || '#2563eb';
    try { setImage(renderBillImage(result.people, result.total, accent, bill.vip ? { template: bill.item, title, watermark } : {})); } catch { toast('สร้างรูปไม่สำเร็จ', 'error'); }
  };
  // Re-draw when VIP options change while the summary is open.
  useEffect(() => { if (image) void openSummary(); }, [watermark, bill.item.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const fileName = `หารบิล-${new Date().toISOString().slice(0, 10)}.png`;
  const imageFile = () => {
    const bin = atob(image?.split(',')[1] ?? '');
    return new File([Uint8Array.from(bin, (ch) => ch.charCodeAt(0))], fileName, { type: 'image/png' });
  };
  /** Share sheet (iOS: "บันทึกรูปภาพ" saves to Photos); otherwise download the file. */
  const share = async () => {
    if (!image) return;
    const file = imageFile();
    try {
      if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: 'สรุปหารบิล' }); return; }
    } catch (e) { if ((e as Error).name === 'AbortError') return; }
    download(file);
  };
  const download = (file: File) => {
    const url = URL.createObjectURL(file);
    const a = document.createElement('a'); a.href = url; a.download = fileName; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  // iOS ignores <a download>: saving there goes through the share sheet.
  const save = () => (/iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.userAgent)) ? share() : download(imageFile()));

  return (
    <div className={s.grid}>
      <div className={s.steps}>
        <Card as="section" aria-labelledby="bs-people">
          <h2 id="bs-people" className={s.stepTitle}><span className={s.stepNo}>1</span>ใครบ้าง</h2>
          <form className={s.addRow} onSubmit={addPerson}>
            <Input ref={nameRef} label="ชื่อ" hideLabel placeholder="พิมพ์ชื่อแล้วกดเพิ่ม" value={name} onChange={(e) => setName(e.target.value)} maxLength={30} />
            <Button type="submit" icon="plus" disabled={!name.trim()}>เพิ่มคน</Button>
          </form>
          {people.length > 0 ? (
            <ul className={s.people} aria-label="รายชื่อ">
              {people.map((p, i) => (
                <li key={p} className={s.person}>
                  <span className={s.avatar} aria-hidden="true">{p.slice(0, 1)}</span>{p}
                  <button type="button" className={s.remove} onClick={() => removePerson(i)} aria-label={`ลบ ${p}`}>×</button>
                </li>
              ))}
            </ul>
          ) : <p className={s.hint}>เพิ่มชื่อทุกคนที่ร่วมจ่าย แล้วเลือกว่าใครหารรายการไหน</p>}
        </Card>

        <Card as="section" aria-labelledby="bs-items">
          <h2 id="bs-items" className={s.stepTitle}><span className={s.stepNo}>2</span>รายการ</h2>
          <>
            <ul className={s.items}>
              {rows.map((r, k) => (
                <li key={r.key} className={s.item}>
                  <div className={s.itemTop}>
                    <Input label={`ชื่อรายการที่ ${k + 1}`} hideLabel placeholder={`รายการที่ ${k + 1} เช่น ส้มตำ`} value={r.name} onChange={(e) => patch(r.key, { name: e.target.value })} maxLength={60} />
                    <Input label={`จำนวนรายการที่ ${k + 1}`} hideLabel placeholder="จำนวน" type="text" inputMode="numeric" className={s.qty} value={r.qty} onChange={(e) => patch(r.key, { qty: e.target.value })} />
                    <Input label={`ราคารายการที่ ${k + 1}`} hideLabel placeholder="ราคา" type="text" inputMode="decimal" value={r.price} onChange={(e) => patch(r.key, { price: e.target.value })}
                      error={r.price.trim() && !(num(r.price) >= 0) ? 'ราคาไม่ถูกต้อง' : undefined} />
                    <button type="button" className={s.remove} onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))} aria-label={`ลบรายการที่ ${k + 1}`}>×</button>
                  </div>
                  {people.length > 0 && <><div className={s.who} role="group" aria-label={`ใครหารรายการที่ ${k + 1}`}>
                    <button type="button" className={s.whoAll} onClick={() => patch(r.key, { sharedBy: r.sharedBy.length === people.length ? [] : people.map((_, i) => i) })}>
                      {r.sharedBy.length === people.length ? 'ทุกคน ✓' : 'ทุกคน'}
                    </button>
                    {people.map((p, i) => (
                      <button key={p} type="button" className={s.whoChip} aria-pressed={r.sharedBy.includes(i)} onClick={() => toggleWho(r, i)}>{p}</button>
                    ))}
                  </div>
                  {!r.sharedBy.length && <p className={s.warn}>เลือกอย่างน้อย 1 คน</p>}</>}
                </li>
              ))}
            </ul>
            <Button icon="plus" block onClick={addRow}>เพิ่มรายการ</Button>
            <fieldset className={s.charges}>
              <legend className={s.chargesTitle}>ค่าบริการและ VAT <span className={s.chargesHint}>(ไม่บังคับ — คิดเพิ่มตามสัดส่วนของแต่ละคน)</span></legend>
              <div className={s.chargesRow}>
                <Input label="ค่าบริการ (%)" type="text" inputMode="decimal" placeholder="เช่น 10" value={service} onChange={(e) => setService(e.target.value)} error={pctError(service)} />
                <Input label="VAT (%)" type="text" inputMode="decimal" placeholder="เช่น 7" value={vat} onChange={(e) => setVat(e.target.value)} error={pctError(vat)} />
              </div>
            </fieldset>
          </>
        </Card>
      </div>

      <Card as="section" aria-labelledby="bs-result" className={s.result}>
        <div className={s.resultHead}>
          <h2 id="bs-result" className={s.stepTitle}><span className={s.stepNo}>3</span>แต่ละคนจ่าย</h2>
          <div className={s.actions}>
            <Button size="sm" icon="share" onClick={openSummary} disabled={!result?.ok}>ดูสรุป / บันทึกรูป</Button>
            <Button size="sm" variant="ghost" icon="reset" onClick={() => setConfirmReset(true)} disabled={!people.length && !rows.length}>เริ่มใหม่</Button>
          </div>
        </div>
        {!result ? <p className={s.placeholder}>{people.length ? 'ใส่ราคาอย่างน้อย 1 รายการ แล้วยอดของแต่ละคนจะขึ้นที่นี่ทันที' : 'เริ่มจากเพิ่มชื่อคนในขั้นที่ 1'}</p>
          : !result.ok ? <p className={s.warn} role="alert">{result.error}</p> : (
            <>
              <ul className={s.totals} aria-live="polite">
                {result.people.map((p) => (
                  <li key={p.name} className={s.total}>
                    <div className={s.totalHead}><span className={s.avatar} aria-hidden="true">{p.name.slice(0, 1)}</span><strong>{p.name}</strong><span className={s.amount}>{baht(p.total)}</span></div>
                    {p.items.length > 0 && <p className={s.breakdown}>{p.items.map((x) => `${x.name} ${x.amount.toLocaleString('th-TH', { maximumFractionDigits: 2 })}`).join(' · ')}
                      {charges && ` · ค่าบริการ ${p.service.toLocaleString('th-TH', { maximumFractionDigits: 2 })} · VAT ${p.vat.toLocaleString('th-TH', { maximumFractionDigits: 2 })}`}</p>}
                  </li>
                ))}
              </ul>
              <dl className={s.sum}>
                {charges && <>
                  <div><dt>ค่าอาหาร/สินค้า</dt><dd>{baht(result.food)}</dd></div>
                  {result.service > 0 && <div><dt>ค่าบริการ {fmtPct(servicePct)}</dt><dd>{baht(result.service)}</dd></div>}
                  {result.vat > 0 && <div><dt>VAT {fmtPct(vatPct)}</dt><dd>{baht(result.vat)}</dd></div>}
                </>}
                <div className={s.grand}><dt>รวมทั้งบิล</dt><dd>{baht(result.total)}</dd></div>
              </dl>
            </>
          )}
      </Card>
      <Modal open={!!image} title="สรุปหารบิล" onClose={() => setImage(null)} sheet
        footer={<div className={s.summaryActions}>
          <Button icon="copy" onClick={copy}>คัดลอกข้อความ</Button>
          <Button onClick={save}>บันทึกรูป</Button>
          <Button variant="primary" icon="share" onClick={share}>แชร์</Button>
        </div>}>
        {bill.vip ? (
          <div className={s.vipOpts}>
            <Input label="👑 ชื่อทริป / ร้าน (ไม่บังคับ)" value={title} maxLength={40} onChange={(e) => setTitle(e.target.value)}
              onBlur={() => void openSummary()} placeholder="เช่น ทริปเชียงใหม่, งานเลี้ยงรุ่น" />
            <Checkbox label="ไม่ใส่ลายน้ำ AumMondex" checked={!watermark} onChange={(e) => setWatermark(!e.target.checked)} />
            <span className={s.vipHint}>เทมเพลต: {bill.item.label} — เปลี่ยนได้ใน ตั้งค่า → ตกแต่ง VIP</span>
          </div>
        ) : <p className={s.vipHint}>👑 VIP: เลือกเทมเพลตรูป ไม่มีลายน้ำ และใส่ชื่อทริปหรือร้านได้ — <a href="/vip?join=1">ดู VIP</a></p>}
        {image && <img className={s.summaryImg} src={image} alt="ภาพสรุปหารบิล: ยอดของแต่ละคนและยอดรวม" />}
      </Modal>
      <ConfirmDialog open={confirmReset} title="เริ่มใหม่ทั้งหมด?" confirmLabel="ล้างข้อมูล" onConfirm={reset} onCancel={() => setConfirmReset(false)}>
        รายชื่อและรายการทั้งหมดจะถูกล้าง
      </ConfirmDialog>
    </div>
  );
}
