import { useMemo, useRef, useState } from 'react';
import {
  PASSWORD_LIMITS, countText, cryptoRng, generatePassword, passwordEntropy, strengthLabel, validatePassword, type PasswordSet,
} from '@core';
import { QR_MAX_BYTES, qrMatrix, qrSvgPath, type QrLevel } from '@core/services/qr';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { Checkbox, Input, Select, Textarea } from '../../ui/Field';
import { EmptyState } from '../../ui/States';
import { useToast } from '../../ui/Toast';
import s from './TextTools.module.css';

function useCopy() {
  const toast = useToast();
  return async (text: string) => {
    try { await navigator.clipboard.writeText(text); toast('คัดลอกแล้ว'); } catch { toast('คัดลอกไม่สำเร็จ', 'error'); }
  };
}

const SETS: { id: PasswordSet; label: string }[] = [
  { id: 'lower', label: 'ตัวพิมพ์เล็ก (a–z)' }, { id: 'upper', label: 'ตัวพิมพ์ใหญ่ (A–Z)' }, { id: 'digits', label: 'ตัวเลข (0–9)' }, { id: 'symbols', label: 'สัญลักษณ์ (!@#…)' },
];
const DEFAULT_SETS: PasswordSet[] = ['lower', 'upper', 'digits', 'symbols'];

export function PasswordGenerator() {
  const rng = useMemo(() => cryptoRng(), []);
  const copy = useCopy();
  const [length, setLength] = useState('16');
  const [sets, setSets] = useState<PasswordSet[]>(DEFAULT_SETS);
  const [avoid, setAvoid] = useState(true);
  const [pw, setPw] = useState<string | null>(null);
  const opts = { length: Number(length), sets, avoidAmbiguous: avoid };
  const err = validatePassword(opts);
  const strength = err ? null : strengthLabel(passwordEntropy(opts));
  const gen = () => { if (!err) setPw(generatePassword(opts, rng)); };
  const toggle = (id: PasswordSet) => setSets((xs) => (xs.includes(id) ? xs.filter((x) => x !== id) : [...xs, id]));
  const reset = () => { setLength('16'); setSets(DEFAULT_SETS); setAvoid(true); setPw(null); };
  return (
    <div className={s.wrap}>
      <Card as="section" aria-label="ตั้งค่ารหัสผ่าน">
        <div className={s.form}>
          <Input label="ความยาว" type="number" inputMode="numeric" min={PASSWORD_LIMITS.min} max={PASSWORD_LIMITS.max} value={length} onChange={(e) => setLength(e.target.value)} error={err ?? undefined} />
          <fieldset className={s.sets}><legend className={s.legend}>ชนิดตัวอักษร</legend>
            {SETS.map((x) => <Checkbox key={x.id} label={x.label} checked={sets.includes(x.id)} onChange={() => toggle(x.id)} />)}
            <Checkbox label="ไม่ใช้ตัวที่สับสนง่าย (l 1 I O 0)" checked={avoid} onChange={(e) => setAvoid(e.target.checked)} />
          </fieldset>
          <Button variant="primary" size="lg" icon="shuffle" block onClick={gen} disabled={!!err}>{pw ? 'สร้างใหม่' : 'สร้างรหัสผ่าน'}</Button>
        </div>
      </Card>
      <Card as="section" aria-labelledby="pw-result">
        <div className={s.head}>
          <h2 id="pw-result" className={s.title}>รหัสผ่าน</h2>
          <div className={s.actions}>
            <Button size="sm" icon="copy" onClick={() => pw && copy(pw)} disabled={!pw}>คัดลอก</Button>
            <Button size="sm" variant="ghost" icon="reset" onClick={reset}>รีเซ็ต</Button>
          </div>
        </div>
        {pw ? <output className={s.pw} aria-live="polite" aria-label="รหัสผ่านที่สร้าง">{pw}</output> : <EmptyState icon="🔑" title="กด “สร้างรหัสผ่าน”" />}
        {strength && <p className={s.meta}>ความแข็งแรง: <span className={s[`lv${strength.level}`]}>{strength.label}</span> (~{Math.round(passwordEntropy(opts))} บิต) · สร้างในเครื่อง ไม่ถูกบันทึกหรือส่งออก</p>}
      </Card>
    </div>
  );
}

const LEVELS = [{ value: 'L', label: 'ต่ำ (L) — QR เล็กสุด' }, { value: 'M', label: 'กลาง (M)' }, { value: 'Q', label: 'สูง (Q)' }, { value: 'H', label: 'สูงสุด (H) — ทนรอยเปื้อน' }];

export function QrGenerator() {
  const [text, setText] = useState('');
  const [level, setLevel] = useState<QrLevel>('M');
  const bytes = new TextEncoder().encode(text).length;
  const matrix = useMemo(() => (text.trim() ? qrMatrix(text, level) : null), [text, level]);
  const qr = matrix ? qrSvgPath(matrix) : null;
  const err = !text.trim() ? undefined : bytes > QR_MAX_BYTES ? `ยาวเกินไป (${bytes}/${QR_MAX_BYTES} ไบต์)` : !matrix ? 'ข้อความยาวเกินสำหรับระดับนี้ ลองลดระดับการแก้ไขข้อผิดพลาด' : undefined;
  const svgRef = useRef<SVGSVGElement>(null);
  const save = (href: string, name: string) => { const a = document.createElement('a'); a.href = href; a.download = name; a.click(); };
  const downloadSvg = () => { if (!svgRef.current) return; const svg = new XMLSerializer().serializeToString(svgRef.current); const u = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })); save(u, 'qrcode.svg'); setTimeout(() => URL.revokeObjectURL(u), 1000); };
  const downloadPng = () => {
    if (!matrix || !qr) return;
    const scale = 12, c = document.createElement('canvas'); c.width = c.height = qr.size * scale;
    const g = c.getContext('2d'); if (!g) return;
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#000';
    matrix.forEach((row, y) => row.forEach((d, x) => { if (d) g.fillRect((x + 4) * scale, (y + 4) * scale, scale, scale); }));
    save(c.toDataURL('image/png'), 'qrcode.png');
  };
  return (
    <div className={s.wrap}>
      <Card as="section" aria-label="ข้อความสำหรับ QR Code">
        <div className={s.form}>
          <Textarea label="ข้อความหรือลิงก์" rows={5} value={text} placeholder="ลิงก์เว็บไซต์ หรือข้อความใดก็ได้" onChange={(e) => setText(e.target.value)} error={err} hint={`${bytes}/${QR_MAX_BYTES} ไบต์`} />
          <Select label="ระดับการแก้ไขข้อผิดพลาด" value={level} options={LEVELS} onChange={(e) => setLevel(e.target.value as QrLevel)} />
          <Button variant="ghost" icon="reset" onClick={() => setText('')} disabled={!text}>ล้าง</Button>
        </div>
      </Card>
      <Card as="section" aria-labelledby="qr-result">
        <div className={s.head}>
          <h2 id="qr-result" className={s.title}>QR Code</h2>
          <div className={s.actions}>
            <Button size="sm" onClick={downloadPng} disabled={!qr}>PNG</Button>
            <Button size="sm" onClick={downloadSvg} disabled={!qr}>SVG</Button>
          </div>
        </div>
        {qr ? (
          <svg ref={svgRef} className={s.qr} viewBox={`0 0 ${qr.size} ${qr.size}`} shapeRendering="crispEdges" role="img" aria-label={`QR Code ขนาด ${matrix!.length}×${matrix!.length}`}>
            <rect width="100%" height="100%" fill="#fff" /><path d={qr.d} fill="#000" />
          </svg>
        ) : <EmptyState icon="🔳" title="พิมพ์ข้อความเพื่อสร้าง QR Code" />}
      </Card>
    </div>
  );
}

const fmt = (n: number) => n.toLocaleString('th-TH');
export function TextCounter() {
  const [text, setText] = useState('');
  const st = countText(text);
  const rows: [string, string][] = [
    ['ตัวอักษร', fmt(st.chars)], ['ตัวอักษร (ไม่รวมช่องว่าง)', fmt(st.charsNoSpace)], ['คำ', fmt(st.words)],
    ['บรรทัด', fmt(st.lines)], ['ประโยค', fmt(st.sentences)],
    ['เวลาอ่านโดยประมาณ', st.words ? (st.readingMinutes < 1 ? `${Math.max(1, Math.round(st.readingMinutes * 60))} วินาที` : `${Math.round(st.readingMinutes)} นาที`) : '—'],
  ];
  return (
    <div className={s.wrap}>
      <Card as="section" aria-label="ข้อความ">
        <div className={s.form}>
          <Textarea label="ข้อความ" rows={10} value={text} placeholder="วางหรือพิมพ์ข้อความที่นี่" onChange={(e) => setText(e.target.value)} />
          <Button variant="ghost" icon="trash" onClick={() => setText('')} disabled={!text}>ล้าง</Button>
        </div>
      </Card>
      <Card as="section" aria-labelledby="tc-result">
        <h2 id="tc-result" className={s.title}>ผลการนับ</h2>
        <dl className={s.stats} aria-live="polite">
          {rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
        </dl>
        <p className={s.meta}>การนับคำภาษาไทยใช้การตัดคำของเบราว์เซอร์ อาจคลาดเคลื่อนเล็กน้อย · เวลาอ่านคิดที่ 200 คำ/นาที</p>
      </Card>
    </div>
  );
}
