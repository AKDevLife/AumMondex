import { useMemo, useState, type FormEvent } from 'react';
import { MAX_NUMBERS_PER_DRAW, cryptoRng, generateNumbers, validateNumberRequest, type NumberRequest } from '@core';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { Checkbox, Input } from '../../ui/Field';
import { EmptyState } from '../../ui/States';
import { useToast } from '../../ui/Toast';
import s from './NumberRandomizer.module.css';

const parse = (x: string) => (x.trim() === '' ? NaN : Number(x));

/** UI only: validation + generation come from core services, randomness from Web Crypto. */
export function NumberRandomizer() {
  const toast = useToast();
  const [form, setForm] = useState({ min: '1', max: '100', count: '1' });
  const [unique, setUnique] = useState(true);
  const [result, setResult] = useState<{ numbers: number[]; req: NumberRequest; roll: number } | null>(null);
  const [touched, setTouched] = useState(false);
  const rng = useMemo(() => cryptoRng(), []);

  const req: NumberRequest = { min: parse(form.min), max: parse(form.max), count: parse(form.count), unique };
  const issues = validateNumberRequest(req);
  const err = (f: keyof NumberRequest) => (touched ? issues.find((i) => i.field === f)?.message : undefined);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (issues.length) return;
    setResult((r) => ({ numbers: generateNumbers(req, rng), req, roll: (r?.roll ?? 0) + 1 }));
  };
  const copy = async () => {
    if (!result) return;
    try { await navigator.clipboard.writeText(result.numbers.join(', ')); toast('คัดลอกผลลัพธ์แล้ว'); }
    catch { toast('คัดลอกไม่สำเร็จ', 'error'); }
  };
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <div className={s.wrap}>
      <Card as="section" aria-label="ตั้งค่าการสุ่ม">
        <form className={s.form} onSubmit={submit} noValidate>
          <div className={s.pair}>
            <Input label="ค่าต่ำสุด (Min)" type="number" inputMode="numeric" step={1} value={form.min} onChange={set('min')} error={err('min')} />
            <Input label="ค่าสูงสุด (Max)" type="number" inputMode="numeric" step={1} value={form.max} onChange={set('max')} error={err('max')} />
          </div>
          <Input label="จำนวนตัวเลข" type="number" inputMode="numeric" min={1} max={MAX_NUMBERS_PER_DRAW} step={1}
            value={form.count} onChange={set('count')} error={err('count')} hint={`สูงสุด ${MAX_NUMBERS_PER_DRAW} ตัวต่อครั้ง`} />
          <Checkbox label="ห้ามซ้ำ" checked={unique} onChange={(e) => setUnique(e.target.checked)} />
          <Button type="submit" variant="primary" size="lg" icon="shuffle" block>{result ? 'สุ่มอีกครั้ง' : 'สุ่มตัวเลข'}</Button>
        </form>
      </Card>

      <Card as="section" aria-labelledby="rn-result" className={result?.numbers.length === 1 ? s.single : undefined}>
        <div className={s.resultHead}>
          <div>
            <h2 id="rn-result" className={s.resultTitle}>ผลลัพธ์</h2>
            {result && <p className={s.meta}>{result.numbers.length} ตัว · ช่วง {result.req.min}–{result.req.max}{result.req.unique ? ' · ไม่ซ้ำ' : ''}</p>}
          </div>
          <div className={s.actions}>
            <Button size="sm" icon="copy" onClick={copy} disabled={!result}>คัดลอก</Button>
            <Button size="sm" variant="ghost" icon="trash" onClick={() => setResult(null)} disabled={!result}>ล้าง</Button>
          </div>
        </div>
        {result ? (
          <ol className={s.list} aria-live="polite" aria-label="ตัวเลขที่สุ่มได้">
            {result.numbers.map((n, i) => <li key={`${result.roll}-${i}`} className={s.num}>{n}</li>)}
          </ol>
        ) : <EmptyState icon="🎲" title="ยังไม่มีผลลัพธ์">กำหนดค่าแล้วกด "สุ่มตัวเลข"</EmptyState>}
      </Card>
    </div>
  );
}
