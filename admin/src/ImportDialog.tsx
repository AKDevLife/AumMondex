import { useState } from 'react';
import type { ImportMode, ImportReport } from '@core';
import { Badge } from '../../web/src/ui/Badge';
import { Button } from '../../web/src/ui/Button';
import { Input, Select } from '../../web/src/ui/Field';
import s from './admin.module.css';

interface Props { runImport: (data: unknown, mode: ImportMode, dryRun: boolean) => Promise<ImportReport>; onDone: () => void; onCancel: () => void }

/** Two-step import: dry-run preview (validated by the same core service) → confirm write. */
export function ImportDialog({ runImport, onDone, onCancel }: Props) {
  const [data, setData] = useState<unknown>(null);
  const [mode, setMode] = useState<ImportMode>('skip');
  const [report, setReport] = useState<ImportReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const preview = async (d: unknown, m: ImportMode) => {
    setError(null); setReport(null); setBusy(true);
    try { setReport(await runImport(d, m, true)); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  const onFile = async (file: File | undefined) => {
    if (!file) return;
    try { const d = JSON.parse(await file.text()); setData(d); await preview(d, mode); }
    catch { setError('ไฟล์ไม่ใช่ JSON ที่ถูกต้อง'); }
  };
  const confirm = async () => {
    setBusy(true);
    try { const r = await runImport(data, mode, false); setReport(r); onDone(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  const writable = report && report.dryRun && report.counts.create + report.counts.update > 0;

  return (
    <div className={s.form}>
      <Input label="ไฟล์ JSON" type="file" accept="application/json,.json" onChange={(e) => onFile(e.target.files?.[0])}
        hint='รูปแบบ { "entries": [...] } หรือ array ของรายการ' />
      <Select label="กรณี ID มีอยู่แล้ว" value={mode} onChange={(e) => { const m = e.target.value as ImportMode; setMode(m); if (data) void preview(data, m); }}
        options={[{ value: 'skip', label: 'ข้าม (ไม่แก้ของเดิม)' }, { value: 'overwrite', label: 'เขียนทับ' }]} />
      {error && <div className={s.formError} role="alert">{error}</div>}
      {report && (
        <div className={s.report} aria-live="polite">
          <strong>{report.dryRun ? 'ผลตรวจสอบ (ยังไม่บันทึก)' : 'นำเข้าเรียบร้อย'}</strong>
          <div className={s.counts}>
            <Badge tone="accent">เพิ่มใหม่ {report.counts.create}</Badge>
            <Badge tone="primary">เขียนทับ {report.counts.update}</Badge>
            <Badge>ข้าม {report.counts.skip}</Badge>
            <Badge>ผิดพลาด {report.counts.error}</Badge>
          </div>
          {report.counts.error > 0 && (
            <ul className={s.issues}>
              {report.items.filter((i) => i.action === 'error').map((i) => (
                <li key={i.index}>#{i.index + 1} {i.id || '(ไม่มี id)'}: {i.issues?.map((x) => `${x.field} ${x.message}`).join('; ')}</li>
              ))}
            </ul>
          )}
        </div>
      )}
      <div className={s.actions} style={{ justifyContent: 'flex-end' }}>
        <Button onClick={onCancel} disabled={busy}>{report && !report.dryRun ? 'ปิด' : 'ยกเลิก'}</Button>
        {report?.dryRun && <Button variant="primary" onClick={confirm} disabled={busy || !writable}>ยืนยันนำเข้า</Button>}
      </div>
    </div>
  );
}
