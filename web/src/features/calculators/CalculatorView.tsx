import { useMemo, useState, type FormEvent } from 'react';
import { isShown, MODE_KEY, shareUrl, valuesFromUrl, type CalcInput, type CalculatorSpec } from '@core';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { Input, Select, Textarea } from '../../ui/Field';
import { useToast } from '../../ui/Toast';
import { shareLink } from '../../app/personal';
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
  const [values, setValues] = useState<Record<string, string>>(() => ({ ...defaults(spec), ...valuesFromUrl(spec, window.location.search) }));
  const [touched, setTouched] = useState(() => Object.keys(valuesFromUrl(spec, window.location.search)).some((k) => k !== MODE_KEY));
  const result = useMemo(() => spec.compute(values), [spec, values]);
  // Show errors only after the user tried to calculate or once every required field has something.
  const filled = spec.inputs.every((i) => !isShown(i, values) || i.optional || i.type === 'select' || (values[i.key] ?? '').trim() !== '');
  const showErrors = touched || filled;
  const errors = !result.ok && showErrors ? result.errors : {};
  const submit = (e: FormEvent) => { e.preventDefault(); setTouched(true); };
  const clear = () => {
    const mode = values[MODE_KEY]; // clearing keeps the chosen mode of a merged calculator
    setValues({ ...defaults(spec), ...(mode ? { [MODE_KEY]: mode } : {}) }); setTouched(false);
    if (window.location.search) history.replaceState(null, '', `${window.location.pathname}${mode ? `?${MODE_KEY}=${encodeURIComponent(mode)}` : ''}`); // a shared link's values are gone too
  };

  return (
    <div className={s.wrap}>
      <Card as="section" aria-label="กรอกข้อมูล">
        <form className={s.form} onSubmit={submit} noValidate>
          {spec.inputs.filter((i) => isShown(i, values)).map((i) => (
            <Field key={i.key} input={i} value={values[i.key] ?? ''} error={errors[i.key]} onChange={(v) => setValues((x) => ({ ...x, [i.key]: v }))} />
          ))}
          <div className={s.actions}>
            <Button type="submit" variant="primary" icon="check">คำนวณ</Button>
            <Button icon="reset" onClick={clear}>ล้างข้อมูล</Button>
          </div>
        </form>
      </Card>
      <Card as="section" aria-labelledby={`${spec.id}-result`} className={result.ok && (filled || touched) ? `${s.resultCard} ${s.done}` : s.resultCard}>
        <div className={s.resultHead}>
          <h2 id={`${spec.id}-result`} className={s.resultTitle}>ผลลัพธ์</h2>
          {result.ok && (filled || touched) && (
            <div className={s.resultActions}>
              <CopyResult text={result.outputs.find((o) => o.primary)?.value ?? result.outputs[0]?.value ?? ''} />
              <ShareResult title={spec.label} url={shareUrl(spec, values, window.location.origin + window.location.pathname)} />
            </div>
          )}
        </div>
        {result.ok && (filled || touched) ? (
          <dl className={s.outputs} aria-live="polite">
            {result.outputs.map((o) => (
              <div key={o.label} className={o.primary ? s.primary : s.row}>
                <dt>{o.label}</dt><dd>{o.value}</dd>
              </div>
            ))}
          </dl>
        ) : !result.ok && showErrors
          ? <p className={s.errorBox}>⚠️ ตรวจสอบข้อมูลที่ไฮไลต์ในช่องกรอก แล้วผลลัพธ์จะขึ้นทันที</p>
          : <p className={s.placeholder}>กรอกข้อมูลแล้วผลลัพธ์จะขึ้นที่นี่ทันที</p>}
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

/** Share this exact calculation as a link (native share sheet, or copy). */
function ShareResult({ title, url }: { title: string; url: string }) {
  const toast = useToast();
  const share = async () => {
    const r = await shareLink(`${title} — AumMondex`, url);
    if (r === 'copied') toast('คัดลอกลิงก์ผลลัพธ์แล้ว'); else if (r === 'failed') toast('แชร์ไม่สำเร็จ', 'error');
  };
  return <Button size="sm" icon="share" onClick={share}>แชร์</Button>;
}
