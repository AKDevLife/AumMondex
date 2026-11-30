import { useMemo, useState, type FormEvent } from 'react';
import {
  DuplicateIdError, PermissionError, ValidationError, isValidId,
  type CategoryDefinition, type Entry, type EntryStatus, type FieldDefinition, type FieldValue, type ValidationIssue,
} from '@core';
import { Button } from '../../web/src/ui/Button';
import { Checkbox, Input, Select, Textarea } from '../../web/src/ui/Field';
import s from './admin.module.css';

type Values = Record<string, FieldValue | undefined>;

/** Drops empty values so optional fields are simply absent (same rule as the public UI's "hide empty"). */
export function toFields(category: CategoryDefinition, v: Values): Record<string, FieldValue> {
  const out: Record<string, FieldValue> = {};
  for (const f of category.fields) {
    const x = v[f.key];
    if (x === undefined || x === null || x === '' || (Array.isArray(x) && !x.length)) continue;
    if (f.type === 'boolean' && x === false) { out[f.key] = false; continue; }
    out[f.key] = x;
  }
  return out;
}

export const suggestId = (categoryId: string) => `${categoryId}-${crypto.getRandomValues(new Uint32Array(1))[0]!.toString(36)}`;

function FieldInput({ def, value, error, onChange }: { def: FieldDefinition; value: FieldValue | undefined; error?: string; onChange: (v: FieldValue | undefined) => void }) {
  const label = `${def.label}${def.required ? ' *' : ''}${def.unit ? ` (${def.unit})` : ''}`;
  const opt = (o: string) => def.optionLabels?.[o] ?? o;
  switch (def.type) {
    case 'text': return <Textarea label={label} value={(value as string) ?? ''} error={error} maxLength={def.max} onChange={(e) => onChange(e.target.value)} />;
    case 'number': return <Input label={label} type="number" value={value === undefined || value === null ? '' : String(value)} min={def.min} max={def.max} error={error}
      onChange={(e) => onChange(e.target.value === '' ? undefined : Number(e.target.value))} />;
    case 'boolean': return <div><Checkbox label={label} checked={value === true} onChange={(e) => onChange(e.target.checked)} />{error && <span className={s.error}>{error}</span>}</div>;
    case 'enum': return <div><Select label={label} placeholder="— ไม่ระบุ —" value={(value as string) ?? ''} options={(def.options ?? []).map((o) => ({ value: o, label: opt(o) }))}
      onChange={(e) => onChange(e.target.value || undefined)} />{error && <span className={s.error}>{error}</span>}</div>;
    case 'tags': {
      const sel = Array.isArray(value) ? value : [];
      if (!def.options) return <Input label={`${label} (คั่นด้วย ,)`} value={sel.join(', ')} error={error}
        onChange={(e) => onChange(e.target.value.split(',').map((t) => t.trim()).filter(Boolean))} />;
      return (
        <fieldset className={s.group}>
          <legend className={s.legend}>{label}</legend>
          <div className={s.options}>
            {def.options.map((o) => <Checkbox key={o} label={opt(o)} checked={sel.includes(o)} onChange={(e) => onChange(e.target.checked ? [...sel, o] : sel.filter((x) => x !== o))} />)}
          </div>
          {error && <span className={s.error}>{error}</span>}
        </fieldset>
      );
    }
    default: return <Input label={label} type={def.type === 'url' ? 'url' : def.type === 'date' ? 'date' : 'text'} value={(value as string) ?? ''} maxLength={def.max} error={error}
      onChange={(e) => onChange(e.target.value)} />;
  }
}

interface Props {
  category: CategoryDefinition;
  entry: Entry | null; // null = create
  validate: (fields: Record<string, FieldValue>) => ValidationIssue[];
  onSubmit: (data: { id: string; status: EntryStatus; fields: Record<string, FieldValue> }) => Promise<void>;
  onCancel: () => void;
  /** UX only; the server rejects publishing without permission anyway. */
  canPublish?: boolean;
}

/** Schema-driven form. Pre-validates with the shared registry; server (repository) validation is authoritative. */
export function EntryForm({ category, entry, validate, onSubmit, onCancel, canPublish = true }: Props) {
  const [id, setId] = useState(() => entry?.id ?? suggestId(category.id));
  const [status, setStatus] = useState<EntryStatus>(entry?.status ?? 'draft');
  const [values, setValues] = useState<Values>(() => ({ ...(entry?.fields ?? {}) }));
  const [issues, setIssues] = useState<ValidationIssue[]>([]);
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const byField = useMemo(() => new Map(issues.map((i) => [i.field, i.message])), [issues]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const fields = toFields(category, values);
    const local = [...(entry || isValidId(id) ? [] : [{ field: 'id', message: 'ใช้ได้เฉพาะ a-z, 0-9, - และ _ (ขึ้นต้นด้วยตัวอักษร/ตัวเลข)' }]), ...validate(fields)];
    setIssues(local);
    if (local.length) return;
    setBusy(true);
    try { await onSubmit({ id, status, fields }); }
    catch (err) {
      if (err instanceof ValidationError) setIssues(err.issues);
      else if (err instanceof DuplicateIdError) setIssues([{ field: 'id', message: 'ID นี้มีอยู่แล้ว' }]);
      else if (err instanceof PermissionError) setFormError('ไม่มีสิทธิ์ทำรายการนี้');
      else setFormError((err as Error).message);
    } finally { setBusy(false); }
  };

  return (
    <form className={s.form} onSubmit={submit} noValidate aria-label={entry ? 'แก้ไขรายการ' : 'เพิ่มรายการ'}>
      {issues.length > 0 && <div className={s.formError} role="alert">ข้อมูลไม่ถูกต้อง {issues.length} จุด กรุณาตรวจสอบ</div>}
      {formError && <div className={s.formError} role="alert">{formError}</div>}
      <Input label="ID *" value={id} disabled={!!entry} error={byField.get('id')} onChange={(e) => setId(e.target.value.trim())}
        hint={entry ? 'ID แก้ไขไม่ได้' : 'a-z, 0-9, -, _ — ใช้เป็นตัวระบุถาวร'} />
      <Select label="สถานะ" value={status} disabled={!canPublish} onChange={(e) => setStatus(e.target.value as EntryStatus)}
        options={[{ value: 'draft', label: 'ฉบับร่าง (ไม่แสดงหน้าเว็บ)' }, { value: 'published', label: 'เผยแพร่' }]} />
      {category.fields.map((def) => (
        <FieldInput key={def.key} def={def} value={values[def.key]} error={byField.get(def.key)}
          onChange={(v) => setValues((x) => ({ ...x, [def.key]: v }))} />
      ))}
      {[...byField.keys()].filter((k) => k !== 'id' && !category.fields.some((f) => f.key === k)).map((k) => (
        <p key={k} className={s.error}>{k}: {byField.get(k)}</p>
      ))}
      <div className={s.actions} style={{ justifyContent: 'flex-end' }}>
        <Button onClick={onCancel} disabled={busy}>ยกเลิก</Button>
        <Button type="submit" variant="primary" disabled={busy}>{busy ? 'กำลังบันทึก…' : 'บันทึก'}</Button>
      </div>
    </form>
  );
}
