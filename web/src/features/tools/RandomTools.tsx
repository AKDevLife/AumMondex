import { useMemo, useState, type FormEvent, type ReactNode } from 'react';
import {
  COIN_LABEL, DICE_SIDES, MAX_COINS, MAX_DICE, cryptoRng, flipCoins, parseList, pickRandomMany, rollDice, shuffle, splitTeams, type Coin,
} from '@core';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { Input, Select, Textarea } from '../../ui/Field';
import { EmptyState } from '../../ui/States';
import { useToast } from '../../ui/Toast';
import s from './RandomTools.module.css';

const int = (x: string) => (x.trim() === '' ? NaN : Number(x));
const inRange = (n: number, lo: number, hi: number) => Number.isInteger(n) && n >= lo && n <= hi;

/** Shared layout: settings card + result card with Copy/Clear. Nothing is stored. */
function Layout({ label, form, result, meta, copyText, onClear, empty }: {
  label: string; form: ReactNode; result: ReactNode | null; meta?: string; copyText?: string; onClear: () => void; empty: string;
}) {
  const toast = useToast();
  const copy = async () => {
    try { await navigator.clipboard.writeText(copyText ?? ''); toast('คัดลอกผลลัพธ์แล้ว'); } catch { toast('คัดลอกไม่สำเร็จ', 'error'); }
  };
  return (
    <div className={s.wrap}>
      <Card as="section" aria-label={label}>{form}</Card>
      <Card as="section" aria-labelledby="rt-result">
        <div className={s.head}>
          <div><h2 id="rt-result" className={s.title}>ผลลัพธ์</h2>{result && meta && <p className={s.meta}>{meta}</p>}</div>
          <div className={s.actions}>
            {copyText !== undefined && <Button size="sm" icon="copy" onClick={copy} disabled={!result}>คัดลอก</Button>}
            <Button size="sm" variant="ghost" icon="trash" onClick={onClear} disabled={!result}>ล้าง</Button>
          </div>
        </div>
        <div aria-live="polite">{result ?? <EmptyState icon="🎲" title={empty} />}</div>
      </Card>
    </div>
  );
}

export function Dice() {
  const rng = useMemo(() => cryptoRng(), []);
  const [count, setCount] = useState('2');
  const [sides, setSides] = useState('6');
  const [res, setRes] = useState<{ v: number[]; roll: number } | null>(null);
  const n = int(count), ok = inRange(n, 1, MAX_DICE);
  const submit = (e: FormEvent) => { e.preventDefault(); if (ok) setRes((r) => ({ v: rollDice(n, +sides, rng), roll: (r?.roll ?? 0) + 1 })); };
  const sum = res?.v.reduce((a, b) => a + b, 0) ?? 0;
  return (
    <Layout label="ตั้งค่าลูกเต๋า" empty="ยังไม่ได้ทอย" onClear={() => setRes(null)} copyText={res?.v.join(', ')}
      meta={res ? `${res.v.length} ลูก · d${sides} · รวม ${sum}` : undefined}
      form={
        <form className={s.form} onSubmit={submit} noValidate>
          <div className={s.pair}>
            <Input label="จำนวนลูก" type="number" inputMode="numeric" min={1} max={MAX_DICE} value={count} onChange={(e) => setCount(e.target.value)} error={ok ? undefined : `1–${MAX_DICE}`} />
            <Select label="จำนวนหน้า" value={sides} onChange={(e) => setSides(e.target.value)} options={DICE_SIDES.map((d) => ({ value: String(d), label: `d${d}` }))} />
          </div>
          <Button type="submit" variant="primary" size="lg" icon="shuffle" block disabled={!ok}>{res ? 'ทอยอีกครั้ง' : 'ทอยลูกเต๋า'}</Button>
        </form>
      }
      result={res && (
        <ol className={[s.items, res.v.length === 1 ? s.big : ''].join(' ')} aria-label="ผลการทอย">
          {res.v.map((v, i) => <li key={`${res.roll}-${i}`} className={s.item}>{v}</li>)}
        </ol>
      )} />
  );
}

export function CoinFlip() {
  const rng = useMemo(() => cryptoRng(), []);
  const [count, setCount] = useState('1');
  const [res, setRes] = useState<{ v: Coin[]; roll: number } | null>(null);
  const n = int(count), ok = inRange(n, 1, MAX_COINS);
  const submit = (e: FormEvent) => { e.preventDefault(); if (ok) setRes((r) => ({ v: flipCoins(n, rng), roll: (r?.roll ?? 0) + 1 })); };
  const heads = res?.v.filter((c) => c === 'heads').length ?? 0;
  return (
    <Layout label="ตั้งค่าการโยนเหรียญ" empty="ยังไม่ได้โยน" onClear={() => setRes(null)}
      meta={res ? `หัว ${heads} · ก้อย ${res.v.length - heads}` : undefined}
      form={
        <form className={s.form} onSubmit={submit} noValidate>
          <Input label="จำนวนเหรียญ" type="number" inputMode="numeric" min={1} max={MAX_COINS} value={count} onChange={(e) => setCount(e.target.value)} error={ok ? undefined : `1–${MAX_COINS}`} />
          <Button type="submit" variant="primary" size="lg" icon="shuffle" block disabled={!ok}>{res ? 'โยนอีกครั้ง' : 'โยนเหรียญ'}</Button>
        </form>
      }
      result={res && (
        <ol className={[s.items, res.v.length === 1 ? s.big : ''].join(' ')} aria-label="ผลการโยน">
          {res.v.map((c, i) => <li key={`${res.roll}-${i}`} className={s.item}>{COIN_LABEL[c]}</li>)}
        </ol>
      )} />
  );
}

type Mode = 'pick' | 'shuffle' | 'teams';
const MODES: { id: Mode; label: string }[] = [{ id: 'pick', label: 'สุ่มเลือก' }, { id: 'shuffle', label: 'สลับลำดับ' }, { id: 'teams', label: 'แบ่งทีม' }];
type ListResult = { mode: 'pick' | 'shuffle'; v: string[] } | { mode: 'teams'; v: string[][] };

export function ListPicker() {
  const rng = useMemo(() => cryptoRng(), []);
  const [text, setText] = useState('');
  const [mode, setMode] = useState<Mode>('pick');
  const [num, setNum] = useState('1');
  const [touched, setTouched] = useState(false);
  const [res, setRes] = useState<ListResult | null>(null);
  const items = parseList(text);
  const n = int(num);
  const max = mode === 'pick' ? items.length : Math.max(2, items.length);
  const listErr = items.length < 2 ? 'ใส่อย่างน้อย 2 รายการ (บรรทัดละ 1 รายการ หรือคั่นด้วยจุลภาค)' : undefined;
  const numErr = mode === 'shuffle' ? undefined : !inRange(n, mode === 'teams' ? 2 : 1, Math.max(max, mode === 'teams' ? 2 : 1)) ? `${mode === 'teams' ? 2 : 1}–${max}` : undefined;
  const submit = (e: FormEvent) => {
    e.preventDefault(); setTouched(true);
    if (listErr || numErr) return;
    setRes(mode === 'teams' ? { mode, v: splitTeams(items, n, rng) } : { mode, v: mode === 'pick' ? pickRandomMany(items, n, rng) : shuffle(items, rng) });
  };
  const copyText = !res ? '' : res.mode === 'teams' ? res.v.map((t, i) => `ทีม ${i + 1}: ${t.join(', ')}`).join('\n') : res.v.join('\n');
  const reset = () => { setText(''); setRes(null); setTouched(false); };
  return (
    <Layout label="ตั้งค่าการสุ่มรายชื่อ" empty="ยังไม่มีผลลัพธ์" onClear={reset} copyText={copyText}
      meta={res ? `จาก ${items.length} รายการ` : undefined}
      form={
        <form className={s.form} onSubmit={submit} noValidate>
          <Textarea label={`รายชื่อ / ตัวเลือก (${items.length})`} rows={6} value={text} placeholder={'เอ\nบี\nซี'} onChange={(e) => setText(e.target.value)} error={touched ? listErr : undefined} />
          <div className={s.modes} role="group" aria-label="โหมด">
            {MODES.map((m) => <Button key={m.id} size="sm" variant={mode === m.id ? 'primary' : 'secondary'} aria-pressed={mode === m.id}
              onClick={() => { setMode(m.id); setNum(m.id === 'teams' ? '2' : '1'); }}>{m.label}</Button>)}
          </div>
          {mode !== 'shuffle' && <Input label={mode === 'teams' ? 'จำนวนทีม' : 'จำนวนที่ต้องการ'} type="number" inputMode="numeric" value={num} onChange={(e) => setNum(e.target.value)} error={touched ? numErr : undefined} />}
          <Button type="submit" variant="primary" size="lg" icon="shuffle" block>สุ่ม</Button>
        </form>
      }
      result={res && (res.mode === 'teams' ? (
        <div className={s.teams}>
          {res.v.map((t, i) => <section key={i} className={s.team} aria-label={`ทีม ${i + 1}`}><h3>ทีม {i + 1} ({t.length})</h3><ol>{t.map((x, j) => <li key={j}>{x}</li>)}</ol></section>)}
        </div>
      ) : res.mode === 'pick' ? (
        <ol className={[s.items, res.v.length === 1 ? s.big : ''].join(' ')} aria-label="ผลการสุ่ม">{res.v.map((x, i) => <li key={i} className={s.item}>{x}</li>)}</ol>
      ) : <ol className={s.order} aria-label="ลำดับใหม่">{res.v.map((x, i) => <li key={i}>{x}</li>)}</ol>)} />
  );
}
