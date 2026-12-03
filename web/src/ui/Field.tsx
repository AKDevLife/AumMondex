import { type Ref, useId, type InputHTMLAttributes, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import s from './Field.module.css';

interface Common { label: string; error?: string; hint?: string; hideLabel?: boolean }

export function Input({ label, error, hint, hideLabel, className, ...rest }: Common & InputHTMLAttributes<HTMLInputElement> & { ref?: Ref<HTMLInputElement> }) {
  const id = useId();
  const msgId = `${id}-msg`;
  return (
    <div className={[s.field, className].filter(Boolean).join(' ')}>
      <label htmlFor={id} className={hideLabel ? 'sr-only' : s.label}>{label}</label>
      <input id={id} className={[s.control, error && s.invalid].filter(Boolean).join(' ')}
        aria-invalid={error ? true : undefined} aria-describedby={error || hint ? msgId : undefined} {...rest} />
      {error ? <span id={msgId} className={s.error} role="alert">{error}</span> : hint && <span id={msgId} className={s.hint}>{hint}</span>}
    </div>
  );
}

export function Select({ label, options, placeholder, hideLabel, className, ...rest }: Common & SelectHTMLAttributes<HTMLSelectElement> & {
  options: readonly { value: string; label: string }[]; placeholder?: string;
}) {
  const id = useId();
  return (
    <div className={[s.field, className].filter(Boolean).join(' ')}>
      <label htmlFor={id} className={hideLabel ? 'sr-only' : s.label}>{label}</label>
      <select id={id} className={s.control} {...rest}>
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  );
}

export function Checkbox({ label, className, ...rest }: { label: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className={[s.check, className].filter(Boolean).join(' ')}>
      <input type="checkbox" {...rest} />
      <span>{label}</span>
    </label>
  );
}

export function Textarea({ label, error, hint, className, ...rest }: Common & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId();
  const msgId = `${id}-msg`;
  return (
    <div className={[s.field, className].filter(Boolean).join(' ')}>
      <label htmlFor={id} className={s.label}>{label}</label>
      <textarea id={id} rows={4} className={[s.control, s.textarea, error && s.invalid].filter(Boolean).join(' ')}
        aria-invalid={error ? true : undefined} aria-describedby={error || hint ? msgId : undefined} {...rest} />
      {error ? <span id={msgId} className={s.error} role="alert">{error}</span> : hint && <span id={msgId} className={s.hint}>{hint}</span>}
    </div>
  );
}
