import { useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from 'react';
import {
  COIN_LABEL, MAX_COINS, MAX_DICE, cryptoRng, flipCoins, parseList, pickRandomMany, rollDice, shuffle, splitTeams, MAX_WHEEL_ITEMS, wheelIndexAt, wheelRotation, type Coin,
} from '@core';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { Input, Select, Textarea } from '../../ui/Field';
import { EmptyState } from '../../ui/States';
import { useToast } from '../../ui/Toast';
import { useVipItem } from '../../app/vipState';
import s from './RandomTools.module.css';

const int = (x: string) => (x.trim() === '' ? NaN : Number(x));
const inRange = (n: number, lo: number, hi: number) => Number.isInteger(n) && n >= lo && n <= hi;

/** Shared layout: settings card + result card with Copy/Clear. Nothing is stored. */
function Layout({ label, form, result, meta, copyText, onClear, empty, emptyIcon = '🎲' }: {
  label: string; form: ReactNode; result: ReactNode | null; meta?: string; copyText?: string; onClear: () => void; empty: string; emptyIcon?: ReactNode;
}) {
  const toast = useToast();
  const copy = async () => {
    try { await navigator.clipboard.writeText(copyText ?? ''); toast('คัดลอกผลลัพธ์แล้ว'); } catch { toast('คัดลอกไม่สำเร็จ', 'error'); }
  };
  return (
    <div className={s.wrap}>
      <Card as="section" aria-label={label}>{form}</Card>
      <Card as="section" aria-labelledby="rt-result" className={result ? s.done : undefined}>
        <div className={s.head}>
          <div><h2 id="rt-result" className={s.title}>ผลลัพธ์</h2>{result && meta && <p className={s.meta}>{meta}</p>}</div>
          <div className={s.actions}>
            {copyText !== undefined && <Button size="sm" icon="copy" onClick={copy} disabled={!result}>คัดลอก</Button>}
            <Button size="sm" variant="ghost" icon="trash" onClick={onClear} disabled={!result}>ล้าง</Button>
          </div>
        </div>
        <div aria-live="polite">{result ?? <EmptyState icon={emptyIcon} title={empty} />}</div>
      </Card>
    </div>
  );
}

export function Dice() {
  const rng = useMemo(() => cryptoRng(), []);
  const skin = useVipItem('dice').item;
  const skinVars = { '--die-bg': skin.bg, '--die-pip': skin.pip, '--die-one': skin.one, '--die-border': skin.border } as CSSProperties;
  const [count, setCount] = useState('1');
  const [res, setRes] = useState<{ v: number[]; roll: number } | null>(null);
  const n = int(count), ok = inRange(n, 1, MAX_DICE);
  const submit = (e: FormEvent) => { e.preventDefault(); if (ok) setRes((r) => ({ v: rollDice(n, 6, rng), roll: (r?.roll ?? 0) + 1 })); };
  const sum = res?.v.reduce((a, b) => a + b, 0) ?? 0;
  return (
    <Layout label="ตั้งค่าลูกเต๋า" empty="ยังไม่ได้ทอย" onClear={() => setRes(null)} copyText={res?.v.join(', ')}
      meta={res ? `${res.v.length} ลูก · รวม ${sum}` : undefined}
      form={
        <form className={s.form} onSubmit={submit} noValidate>
          <Input label="จำนวนลูก" type="number" inputMode="numeric" min={1} max={MAX_DICE} value={count} onChange={(e) => setCount(e.target.value)} error={ok ? undefined : `1–${MAX_DICE}`} />
          <Button type="submit" variant="primary" size="lg" icon="shuffle" block disabled={!ok}>{res ? 'ทอยอีกครั้ง' : 'ทอยลูกเต๋า'}</Button>
        </form>
      }
      result={res && (
        <ol className={s.dice} aria-label="ผลการทอย" style={skinVars}>
          {res.v.map((v, i) => <li key={`${res.roll}-${i}`} className={s.dieSlot}><span className="sr-only">{v}</span><Die value={v} rng={rng} delay={i * 80} /></li>)}
        </ol>
      )} />
  );
}

const PIPS: Record<number, number[]> = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };

/** A 6-sided die face that tumbles through random faces, then lands on `value`. */
function Die({ value, rng, delay }: { value: number; rng: () => number; delay: number }) {
  const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [face, setFace] = useState(reduce ? value : 1 + Math.floor(rng() * 6));
  const [rolling, setRolling] = useState(!reduce);
  useEffect(() => {
    if (reduce) return;
    const start = Date.now() + delay;
    const t = setInterval(() => {
      const el = Date.now() - start;
      if (el < 0) return;
      if (el > 800) { setFace(value); setRolling(false); clearInterval(t); return; }
      setFace(1 + Math.floor(rng() * 6));
    }, 80);
    return () => clearInterval(t);
  }, [value, rng, delay, reduce]);
  return (
    <span className={[s.dieFace, rolling ? s.rolling : s.landed, face === 1 ? s.one : ''].join(' ')} style={{ animationDelay: `${delay}ms` }} aria-hidden="true">
      {Array.from({ length: 9 }, (_, k) => <i key={k} className={PIPS[face]!.includes(k) ? s.pip : undefined} />)}
    </span>
  );
}

export function CoinFlip() {
  const rng = useMemo(() => cryptoRng(), []);
  const coin = useVipItem('coins').item;
  const coinStyle = coin.bg ? { background: coin.bg, color: coin.fg } : undefined;
  const [count, setCount] = useState('1');
  const [res, setRes] = useState<{ v: Coin[]; roll: number } | null>(null);
  const n = int(count), ok = inRange(n, 1, MAX_COINS);
  const [landed, setLanded] = useState(0); // roll whose flip animation has finished (tally hidden until then)
  const submit = (e: FormEvent) => { e.preventDefault(); if (ok) setRes((r) => ({ v: flipCoins(n, rng), roll: (r?.roll ?? 0) + 1 })); };
  useEffect(() => {
    if (!res) return;
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const id = window.setTimeout(() => setLanded(res.roll), still ? 0 : 1000 + res.v.length * 60);
    return () => window.clearTimeout(id);
  }, [res]);
  const heads = res?.v.filter((c) => c === 'heads').length ?? 0;
  return (
    <Layout label="ตั้งค่าการโยนเหรียญ" empty="ยังไม่ได้โยน" emptyIcon={<span className={s.coinIdle}><span className={`${s.coinFace} ${s.heads}`}>หัว</span></span>} onClear={() => setRes(null)}
      meta={res ? (landed === res.roll ? `หัว ${heads} · ก้อย ${res.v.length - heads}` : 'กำลังโยน…') : undefined}
      form={
        <form className={s.form} onSubmit={submit} noValidate>
          <Input label="จำนวนเหรียญ" type="number" inputMode="numeric" min={1} max={MAX_COINS} value={count} onChange={(e) => setCount(e.target.value)} error={ok ? undefined : `1–${MAX_COINS}`} />
          <Button type="submit" variant="primary" size="lg" icon="shuffle" block disabled={!ok}>{res ? 'โยนอีกครั้ง' : 'โยนเหรียญ'}</Button>
        </form>
      }
      result={res && (
        <ol className={s.coins} aria-label="ผลการโยน">
          {res.v.map((c, i) => {
            const face = (f: Coin) => (coin.id === 'default' ? COIN_LABEL[f] : f === 'heads' ? coin.heads : coin.tails);
            // 3D flip: spins several turns and lands showing the result (tails = back face, +180°)
            return (
              <li key={`${res.roll}-${i}`} className={s.coinSlot} aria-label={face(c)}>
                <span className={s.coin} style={{ '--turns': `${(4 + (i % 3)) * 360 + (c === 'tails' ? 180 : 0)}deg`, animationDelay: `${i * 60}ms` } as CSSProperties} aria-hidden="true">
                  <span className={`${s.coinFace} ${s.heads}`} style={coinStyle}>{face('heads')}</span>
                  <span className={`${s.coinFace} ${s.tails}`} style={coinStyle}>{face('tails')}</span>
                </span>
              </li>
            );
          })}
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

/** One-tap starters so a first-time visitor sees the wheel working immediately. */
const WHEEL_PRESETS: { label: string; items: string }[] = [
  { label: 'ใช่ / ไม่ใช่', items: 'ใช่\nไม่ใช่' },
  { label: 'เลข 1–6', items: '1\n2\n3\n4\n5\n6' },
  { label: 'A–D', items: 'A\nB\nC\nD' },
  { label: 'จริง / กล้า', items: 'จริง\nกล้า' },
];
/** Readable label color on a wheel segment. */
const inkOn = (hex: string) => { const v = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)); return 0.299 * v[0]! + 0.587 * v[1]! + 0.114 * v[2]! > 170 ? '#1f2937' : '#fff'; };
const WHEEL_COLORS = ['#ef4444', '#f59e0b', '#10b981', '#3b82f6', '#8b5cf6', '#ec4899', '#14b8a6', '#f97316'];

export function Wheel() {
  const rng = useMemo(() => cryptoRng(), []);
  const wheel = useVipItem('wheels').item;
  const colors = wheel.colors.length ? wheel.colors : WHEEL_COLORS;
  const [text, setText] = useState('');
  const [removeWinner, setRemoveWinner] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [winner, setWinner] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const items = parseList(text).slice(0, MAX_WHEEL_ITEMS);
  const n = items.length;
  const err = n < 2 ? 'ใส่อย่างน้อย 2 ตัวเลือก' : undefined;

  const spin = () => {
    if (err || spinning) return;
    const i = Math.floor(rng() * n);
    setWinner(null); setSpinning(true);
    box.current?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
    setRotation((r) => wheelRotation(r, i, n, rng()));
  };
  const done = () => {
    if (!spinning) return;
    setSpinning(false);
    const w = items[wheelIndexAt(rotation, n)] ?? null;
    setWinner(w);
  };
  // Fallback if transitionend never fires (hidden tab, no CSS transitions).
  useEffect(() => {
    if (!spinning) return;
    const t = window.setTimeout(done, 4600);
    return () => window.clearTimeout(t);
  });
  const removeIt = () => {
    if (!winner) return;
    const lines = text.split('\n'); const k = lines.findIndex((l) => l.trim() === winner);
    if (k >= 0) lines.splice(k, 1);
    setText(lines.join('\n')); setWinner(null);
  };
  const reset = () => { setText(''); setWinner(null); setRotation(0); setSpinning(false); };

  const seg = 360 / Math.max(n, 1), R = 100;
  const pt = (deg: number, r = R) => { const a = ((deg - 90) * Math.PI) / 180; return `${(R + r * Math.cos(a)).toFixed(2)} ${(R + r * Math.sin(a)).toFixed(2)}`; };

  return (
    <div className={s.wrap}>
      <Card as="section" aria-label="ตัวเลือกบนวงล้อ">
        <div className={s.form}>
          <Textarea label={`ตัวเลือก (${n}/${MAX_WHEEL_ITEMS})`} rows={8} value={text} disabled={spinning}
            placeholder={'ตัวเลือก 1\nตัวเลือก 2\nตัวเลือก 3'} onChange={(e) => { setText(e.target.value); setWinner(null); }} error={n > 0 ? err : undefined} hint="บรรทัดละ 1 ตัวเลือก หรือคั่นด้วยจุลภาค" />
          <div className={s.modes} role="group" aria-label="ตัวอย่างตัวเลือก">
            {WHEEL_PRESETS.map((p) => <Button key={p.label} size="sm" disabled={spinning} onClick={() => { setText(p.items); setWinner(null); }}>{p.label}</Button>)}
          </div>
          <label className={s.meta}><input type="checkbox" checked={removeWinner} onChange={(e) => setRemoveWinner(e.target.checked)} /> ตัดตัวที่ถูกเลือกออกหลังหมุน</label>
          <Button variant="primary" size="lg" icon="shuffle" block onClick={spin} disabled={!!err || spinning}>{spinning ? 'กำลังหมุน…' : 'หมุนวงล้อ'}</Button>
          <Button variant="ghost" icon="reset" onClick={reset} disabled={spinning}>รีเซ็ต</Button>
        </div>
      </Card>
      <Card as="section" aria-labelledby="wheel-result">
        <h2 id="wheel-result" className={s.title}>วงล้อ</h2>
        <div className={s.wheelBox} ref={box}>
          <span className={s.pointer} aria-hidden="true" />
          <svg viewBox="0 0 200 200" className={s.wheel} style={{ transform: `rotate(${rotation}deg)` }} onTransitionEnd={done} role="img" aria-label={`วงล้อ ${n} ตัวเลือก`}>
            {n < 2 ? <circle cx={R} cy={R} r={R} fill="var(--color-surface-strong)" /> : items.map((it, i) => {
              const a0 = i * seg, a1 = (i + 1) * seg, mid = a0 + seg / 2;
              const label = it.length > 14 ? `${it.slice(0, 13)}…` : it;
              return (
                <g key={i}>
                  <path d={`M${R} ${R} L${pt(a0)} A${R} ${R} 0 ${seg > 180 ? 1 : 0} 1 ${pt(a1)} Z`} fill={colors[(i + (n % colors.length === 1 && i === n - 1 ? 1 : 0)) % colors.length]} stroke={wheel.stroke} strokeWidth="0.6" />
                  <text x={R} y={R} transform={`rotate(${mid - 90} ${R} ${R}) translate(${R * 0.58} 0)`} fill={inkOn(colors[(i + (n % colors.length === 1 && i === n - 1 ? 1 : 0)) % colors.length]!)} fontSize={n > 12 ? 6 : 8} fontWeight={700} textAnchor="middle" dominantBaseline="middle">{label}</text>
                </g>
              );
            })}
            <circle cx={R} cy={R} r={9} fill="#fff" stroke="rgb(0 0 0 / .15)" />
          </svg>
        </div>
        <p className={s.winner} aria-live="polite">{winner ? `🎉 ${winner}` : spinning ? '' : 'กด "หมุนวงล้อ"'}</p>
        {winner && removeWinner && <div className={s.actions} style={{ justifyContent: 'center' }}><Button size="sm" icon="trash" onClick={removeIt}>ตัด “{winner}” ออก</Button></div>}
      </Card>
    </div>
  );
}
