/**
 * Safe arithmetic expression evaluator for the basic calculator (no eval).
 * Supports + − × ÷ (and * / x), parentheses, unary minus, decimals, and postfix % (= ÷100).
 * Recursive-descent: expr := term (('+'|'-') term)* ; term := factor (('*'|'/') factor)* ;
 * factor := ('-'|'+') factor | primary '%'* ; primary := number | '(' expr ')'
 */
export type EvalResult = { ok: true; value: number } | { ok: false; error: string };

export function evaluateExpression(input: string): EvalResult {
  const src = input.replace(/[×xX]/g, '*').replace(/[÷]/g, '/').replace(/−/g, '-').replace(/,/g, '').replace(/\s+/g, '');
  if (!src) return { ok: false, error: 'ไม่มีนิพจน์' };
  let i = 0;
  const peek = () => src[i];
  const fail = (m: string): never => { throw new Error(m); };

  function primary(): number {
    if (peek() === '(') {
      i++; const v = expr();
      if (peek() !== ')') fail('วงเล็บไม่ครบ');
      i++; return v;
    }
    const m = /^(\d+\.?\d*|\.\d+)/.exec(src.slice(i));
    if (!m) fail('นิพจน์ไม่ถูกต้อง');
    i += m![0].length;
    return Number(m![0]);
  }
  function factor(): number {
    if (peek() === '-') { i++; return -factor(); }
    if (peek() === '+') { i++; return factor(); }
    let v = primary();
    while (peek() === '%') { i++; v /= 100; }
    return v;
  }
  function term(): number {
    let v = factor();
    while (peek() === '*' || peek() === '/') {
      const op = src[i++];
      const r = factor();
      if (op === '/' && r === 0) fail('หารด้วยศูนย์ไม่ได้');
      v = op === '*' ? v * r : v / r;
    }
    return v;
  }
  function expr(): number {
    let v = term();
    while (peek() === '+' || peek() === '-') { const op = src[i++]; const r = term(); v = op === '+' ? v + r : v - r; }
    return v;
  }
  try {
    const v = expr();
    if (i !== src.length) fail('นิพจน์ไม่ถูกต้อง');
    if (!Number.isFinite(v)) fail('ผลลัพธ์ใหญ่เกินไป');
    // Trim binary float noise (0.1+0.2 → 0.3) to 12 significant digits.
    return { ok: true, value: Number(v.toPrecision(12)) };
  } catch (e) { return { ok: false, error: (e as Error).message }; }
}
