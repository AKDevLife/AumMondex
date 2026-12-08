import { useState } from 'react';
import { TIME_ZONES, formatInZone, zonedToInstant } from '@core';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { Input, Select } from '../../ui/Field';
import s from './TimeTools.module.css';

/** Time zone converter (browser-only, nothing stored). */
const localZone = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { return 'Asia/Bangkok'; } };
const zoneOptions = (() => {
  const here = localZone();
  const list = TIME_ZONES.some((z) => z.id === here) ? TIME_ZONES : [{ id: here, label: `เขตเวลาของเครื่อง (${here})` }, ...TIME_ZONES];
  return list.map((z) => ({ value: z.id, label: z.label }));
})();
const pad = (n: number) => String(n).padStart(2, '0');
function nowIn(zone: string) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(new Date()).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${pad(+p.hour! % 24)}:${p.minute}` };
}

export function TimeZoneConverter() {
  const [from, setFrom] = useState(() => (zoneOptions.some((z) => z.value === localZone()) ? localZone() : 'Asia/Bangkok'));
  const [when, setWhen] = useState(() => nowIn(from));
  const instant = zonedToInstant(when.date, when.time, from);
  const reset = () => setWhen(nowIn(from));
  return (
    <div className={s.wrap}>
      <Card as="section" aria-label="เวลาต้นทาง">
        <div className={s.form}>
          <Select label="เขตเวลาต้นทาง" value={from} options={zoneOptions} onChange={(e) => setFrom(e.target.value)} />
          <div className={s.quad}>
            <Input label="วันที่" type="date" value={when.date} onChange={(e) => setWhen((w) => ({ ...w, date: e.target.value }))} error={instant ? undefined : 'วันที่/เวลาไม่ถูกต้อง'} />
            <Input label="เวลา" type="time" value={when.time} onChange={(e) => setWhen((w) => ({ ...w, time: e.target.value }))} />
          </div>
          <div className={s.row}><Button variant="ghost" icon="reset" onClick={reset}>ตอนนี้</Button></div>
        </div>
      </Card>
      {instant && (
        <Card as="section" aria-labelledby="tz-result">
          <h2 id="tz-result" className={s.title}>เวลาในเมืองต่าง ๆ</h2>
          <ul className={s.laps} aria-label="ผลการแปลงเขตเวลา">
            {zoneOptions.map((z) => {
              const f = formatInZone(instant, z.value);
              return <li key={z.value} aria-current={z.value === from || undefined}><span>{z.label}</span><span>{f.time} · {f.date}</span><span>{f.offset}</span></li>;
            })}
          </ul>
        </Card>
      )}
    </div>
  );
}
