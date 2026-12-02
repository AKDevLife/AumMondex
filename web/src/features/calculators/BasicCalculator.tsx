import { useEffect, useState } from 'react';
import { evaluateExpression, fmt } from '@core';
import { Card } from '../../ui/Card';
import s from './Calculator.module.css';

const KEYS = ['C', '(', ')', '÷', '7', '8', '9', '×', '4', '5', '6', '−', '1', '2', '3', '+', '%', '0', '.', '='] as const;
const OPS = new Set(['÷', '×', '−', '+']);

/** Keypad calculator; evaluation uses the safe core parser (no eval). Keyboard input supported. */
export function BasicCalculator() {
  const [expr, setExpr] = useState('');
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const preview = expr ? evaluateExpression(expr) : null;

  const press = (k: string) => {
    setError(null);
    if (k === 'C') { setExpr(''); setResult(null); return; }
    if (k === '⌫') { setExpr((x) => x.slice(0, -1)); return; }
    if (k === '=') {
      const r = evaluateExpression(expr);
      if (r.ok) { setResult(`${expr} =`); setExpr(String(r.value)); } else setError(r.error);
      return;
    }
    setExpr((x) => (OPS.has(k) && OPS.has(x.slice(-1)) ? x.slice(0, -1) + k : x + k));
  };
  useEffect(() => {
    const map: Record<string, string> = { '/': '÷', '*': '×', '-': '−', Enter: '=', Backspace: '⌫', Escape: 'C', Delete: 'C' };
    const on = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, textarea, select')) return;
      const k = map[e.key] ?? e.key;
      if ([...KEYS, '⌫'].includes(k as never)) { e.preventDefault(); press(k); }
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  });

  return (
    <Card as="section" aria-label="เครื่องคิดเลข" className={s.calc}>
      <div className={s.display} aria-live="polite">
        <div className={s.history}>{result ?? ' '}</div>
        <output className={s.expr} aria-label="นิพจน์">{expr || '0'}</output>
        <div className={s.preview}>{error ?? (preview?.ok && !/^-?[\d.]+$/.test(expr) ? `= ${fmt(preview.value, 10)}` : ' ')}</div>
      </div>
      <div className={s.keys}>
        {KEYS.map((k) => (
          <button key={k} type="button" className={[s.key, OPS.has(k) && s.op, k === '=' && s.eq, k === 'C' && s.clear].filter(Boolean).join(' ')}
            onClick={() => press(k)} aria-label={k === 'C' ? 'ล้าง' : k === '=' ? 'เท่ากับ' : k}>{k}</button>
        ))}
      </div>
    </Card>
  );
}
