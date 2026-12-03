import { useMemo, useState, type FormEvent } from 'react';
import type { CalcInput, CalculatorSpec } from '@core';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { Input, Select, Textarea } from '../../ui/Field';
import { useToast } from '../../ui/Toast';
import s from './Calculator.module.css';

const todayISO = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const defaults = (spec: CalculatorSpec) => Object.fromEntries(spec.inputs.map((i) => [i.key, i.default === '@today' ? todayISO() : i.default ?? '']));

function Field({ input, value, error, onChange }: { input: CalcInput; value: string; error?: string; onChange: (v: string) => void }) {
  const label = `${input.label}${input.unit ? ` (${input.unit})` : ''}`;
  switch (input.type) {
    case 'select': return <Select label={label} value={value} options={input.options ?? []} onChange={(e) => onChange(e.target.value)} />;
    case 'list': return <Textarea label={label} value={value} error={error} placeholder={input.placeholder} onChange={(e) => onChange(e.target.value)} />;
    case 'date': return <Input label={label} type="date" value={value} error={error} onChange={(e) => onChange(e.target.value)} />;
    case 'time': return <Input label={label} type="time" value={value} error={error} onChange={(e) => onChange(e.target.value)} />;
    default: return <Input label={label} type="text" inputMode="decimal" autoComplete="off" value={value} error={error} placeholder={input.placeholder ?? '0'} onChange={(e) => onChange(e.target.value)} />;
  }
}

/** Generic calculator UI driven by a CalculatorSpec. Results update live once inputs are valid. */
export function CalculatorView({ spec }: { spec: CalculatorSpec }) {
  const [values, setValues] = useState<Record<string, string>>(() => defaults(spec));
  const [touched, setTouched] = useState(false);
  const result = useMemo(() => spec.compute(values), [spec, values]);
  // Show errors only after the user tried to calculate or once every required field has something.
  const filled = spec.inputs.every((i) => i.optional || i.type === 'select' || (values[i.key] ?? '').trim() !== '');
  const showErrors = touched || filled;
  const errors = !result.ok && showErrors ? result.errors : {};
  const submit = (e: FormEvent) => { e.preventDefault(); setTouched(true); };
  const clear = () => { setValues(defaults(spec)); setTouched(false); };

  return (
    <div className={s.wrap}>
      <Card as="section" aria-label="กรอกข้อมูล">
        <form className={s.form} onSubmit={submit} noValidate>
          {spec.inputs.map((i) => (
            <Field key={i.key} input={i} value={values[i.key] ?? ''} error={errors[i.key]} onChange={(v) => setValues((x) => ({ ...x, [i.key]: v }))} />
          ))}
          <div className={s.actions}>
            <Button type="submit" variant="primary" icon="check">คำนวณ</Button>
            <Button icon="reset" onClick={clear}>ล้างข้อมูล</Button>
          </div>
        </form>
      </Card>
      <Card as="section" aria-labelledby={`${spec.id}-result`} className={s.resultCard}>
        <div className={s.resultHead}>
          <h2 id={`${spec.id}-result`} className={s.resultTitle}>ผลลัพธ์</h2>
          {result.ok && (filled || touched) && <CopyResult text={result.outputs.find((o) => o.primary)?.value ?? result.outputs[0]?.value ?? ''} />}
        </div>
        {result.ok && (filled || touched) ? (
          <dl className={s.outputs} aria-live="polite">
            {result.outputs.map((o) => (
              <div key={o.label} className={o.primary ? s.primary : s.row}>
                <dt>{o.label}</dt><dd>{o.value}</dd>
              </div>
            ))}
          </dl>
        ) : <p className={s.placeholder}>กรอกข้อมูลแล้วผลลัพธ์จะขึ้นที่นี่ทันที</p>}
        {spec.disclaimer && <p className={s.disclaimer}>{spec.disclaimer}</p>}
        <details className={s.formula}>
          <summary>สูตรและข้อจำกัด</summary>
          <p>{spec.formula}</p>
          {spec.assumptions && <ul>{spec.assumptions.map((a) => <li key={a}>{a}</li>)}</ul>}
        </details>
      </Card>
    </div>
  );
}

function CopyResult({ text }: { text: string }) {
  const toast = useToast();
  const copy = async () => { try { await navigator.clipboard.writeText(text); toast('คัดลอกผลลัพธ์แล้ว'); } catch { toast('คัดลอกไม่สำเร็จ', 'error'); } };
  return <Button size="sm" icon="copy" onClick={copy} disabled={!text}>คัดลอก</Button>;
}
