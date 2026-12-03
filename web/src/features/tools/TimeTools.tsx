import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  DEFAULT_FOCUS, PHASE_LABEL, addLap, clockElapsed, durationMs, formatDuration, idleClock, nextPhase, pauseClock, phaseMs,
  TIME_ZONES, formatInZone, startClock, validateDuration, zonedToInstant, validateFocus, type Clock, type FocusPhase, type FocusSettings, type Lap,
} from '@core';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { Input, Select } from '../../ui/Field';
import s from './TimeTools.module.css';

/** Pausable wall-clock; re-renders while running. Nothing is persisted. */
function useClock() {
  const [clock, setClock] = useState<Clock>(idleClock);
  const [now, setNow] = useState(() => Date.now());
  const running = clock.startedAt !== null;
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setNow(Date.now()), 50);
    return () => window.clearInterval(id);
  }, [running]);
  return {
    running, elapsed: clockElapsed(clock, running ? now : 0),
    start: useCallback(() => { const t = Date.now(); setNow(t); setClock((c) => startClock(c, t)); }, []),
    pause: useCallback(() => setClock((c) => pauseClock(c, Date.now())), []),
    reset: useCallback(() => setClock(idleClock()), []),
  };
}

/** Short beep via Web Audio (no asset, no network); silently ignored if unavailable. */
function beep() {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    [0, 0.35, 0.7].forEach((t) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = 880; g.gain.value = 0.2; o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + 0.2);
    });
    window.setTimeout(() => void ctx.close(), 1500);
  } catch { /* ignore */ }
}

const int = (x: string) => (x.trim() === '' ? NaN : Number(x));

export function Countdown() {
  const [form, setForm] = useState({ hours: '0', minutes: '5', seconds: '0' });
  const [total, setTotal] = useState<number | null>(null);
  const [touched, setTouched] = useState(false);
  const c = useClock();
  const d = { hours: int(form.hours), minutes: int(form.minutes), seconds: int(form.seconds) };
  const issues = validateDuration(d);
  const remaining = total === null ? durationMs(issues.length ? { hours: 0, minutes: 0, seconds: 0 } : d) : Math.max(0, total - c.elapsed);
  const finished = total !== null && remaining === 0;
  const fired = useRef(false);
  useEffect(() => {
    if (finished && !fired.current) { fired.current = true; c.pause(); beep(); }
  }, [finished, c]);
  const err = (k: keyof typeof form) => (touched ? issues.find((i) => i.field === k)?.message : undefined);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = (e: FormEvent) => {
    e.preventDefault(); setTouched(true);
    if (total !== null && !finished) { (c.running ? c.pause : c.start)(); return; }
    if (issues.length) return;
    fired.current = false; c.reset(); setTotal(durationMs(d)); c.start();
  };
  const reset = () => { c.reset(); setTotal(null); fired.current = false; setTouched(false); };
  const preset = (m: number) => { reset(); setForm({ hours: String(Math.floor(m / 60)), minutes: String(m % 60), seconds: '0' }); };
  const label = total === null || finished ? 'เริ่ม' : c.running ? 'หยุดชั่วคราว' : 'ทำต่อ';

  return (
    <div className={s.wrap}>
      <Card as="section" aria-label="นับถอยหลัง">
        <div className={[s.display, finished ? s.done : ''].join(' ')} role="timer" aria-live="off" aria-label="เวลาที่เหลือ">{formatDuration(remaining)}</div>
        {finished && <p className={s.sub} role="status">หมดเวลาแล้ว</p>}
        <form className={s.form} onSubmit={submit} noValidate>
          {total === null && (
            <>
              <div className={s.triple}>
                <Input label="ชั่วโมง" type="number" inputMode="numeric" min={0} max={23} value={form.hours} onChange={set('hours')} error={err('hours')} />
                <Input label="นาที" type="number" inputMode="numeric" min={0} max={59} value={form.minutes} onChange={set('minutes')} error={err('minutes')} />
                <Input label="วินาที" type="number" inputMode="numeric" min={0} max={59} value={form.seconds} onChange={set('seconds')} error={err('seconds')} />
              </div>
              {touched && issues.some((i) => i.field === 'total') && <p className={s.error} role="alert">ระยะเวลาต้องมากกว่า 0</p>}
              <div className={s.presets} aria-label="ตั้งเวลาด่วน">
                {[1, 3, 5, 10, 15, 30, 60].map((m) => <Button key={m} size="sm" onClick={() => preset(m)}>{m < 60 ? `${m} นาที` : '1 ชม.'}</Button>)}
              </div>
            </>
          )}
          <div className={s.row}>
            <Button type="submit" variant="primary" size="lg">{label}</Button>
            <Button variant="ghost" size="lg" icon="reset" onClick={reset} disabled={total === null}>รีเซ็ต</Button>
          </div>
        </form>
      </Card>
    </div>
  );
}

export function Stopwatch() {
  const c = useClock();
  const [laps, setLaps] = useState<Lap[]>([]);
  const reset = () => { c.reset(); setLaps([]); };
  return (
    <div className={s.wrap}>
      <Card as="section" aria-label="จับเวลา">
        <div className={s.display} role="timer" aria-live="off" aria-label="เวลาที่จับได้">{formatDuration(c.elapsed, { centis: true })}</div>
        <div className={s.row}>
          <Button variant="primary" size="lg" onClick={c.running ? c.pause : c.start}>{c.running ? 'หยุด' : c.elapsed ? 'ทำต่อ' : 'เริ่ม'}</Button>
          <Button size="lg" onClick={() => setLaps((l) => addLap(l, c.elapsed))} disabled={!c.running}>รอบ (Lap)</Button>
          <Button variant="ghost" size="lg" icon="reset" onClick={reset} disabled={!c.elapsed}>รีเซ็ต</Button>
        </div>
      </Card>
      {laps.length > 0 && (
        <Card as="section" aria-labelledby="sw-laps">
          <h2 id="sw-laps" className={s.title}>รอบ ({laps.length})</h2>
          <ol className={s.laps}>
            {laps.map((l) => <li key={l.n}><span>#{l.n}</span><span>{formatDuration(l.split, { centis: true })}</span><span>{formatDuration(l.total, { centis: true })}</span></li>)}
          </ol>
        </Card>
      )}
    </div>
  );
}

export function FocusTimer() {
  const [form, setForm] = useState(() => Object.fromEntries(Object.entries(DEFAULT_FOCUS).map(([k, v]) => [k, String(v)])) as Record<keyof FocusSettings, string>);
  const settings: FocusSettings = { focus: int(form.focus), short: int(form.short), long: int(form.long), rounds: int(form.rounds) };
  const bad = validateFocus(settings);
  const [phase, setPhase] = useState<FocusPhase>('focus');
  const [done, setDone] = useState(0);
  const c = useClock();
  const total = bad.length ? phaseMs(phase, DEFAULT_FOCUS) : phaseMs(phase, settings);
  const remaining = Math.max(0, total - c.elapsed);
  const advance = useCallback((completed: boolean) => {
    const d = completed && phase === 'focus' ? done + 1 : done;
    setDone(d); setPhase(nextPhase(phase, phase === 'focus' && !completed ? d + 1 : d, bad.length ? DEFAULT_FOCUS : settings)); c.reset();
  }, [phase, done, bad.length, settings, c]);
  useEffect(() => {
    if (c.running && remaining === 0) { beep(); advance(true); }
  }, [c.running, remaining, advance]);
  const reset = () => { c.reset(); setPhase('focus'); setDone(0); };
  const set = (k: keyof FocusSettings) => (e: React.ChangeEvent<HTMLInputElement>) => { setForm((f) => ({ ...f, [k]: e.target.value })); };
  const editable = !c.running && c.elapsed === 0;

  return (
    <div className={s.wrap}>
      <Card as="section" aria-label="Pomodoro">
        <p className={s.sub} role="status">{PHASE_LABEL[phase]} · โฟกัสครบแล้ว {done} รอบ</p>
        <div className={s.display} role="timer" aria-live="off" aria-label="เวลาที่เหลือ">{formatDuration(remaining)}</div>
        <div className={s.row}>
          <Button variant="primary" size="lg" onClick={c.running ? c.pause : c.start} disabled={bad.length > 0}>{c.running ? 'หยุดชั่วคราว' : c.elapsed ? 'ทำต่อ' : 'เริ่ม'}</Button>
          <Button size="lg" onClick={() => advance(false)}>ข้ามช่วงนี้</Button>
          <Button variant="ghost" size="lg" icon="reset" onClick={reset} disabled={!done && !c.elapsed && phase === 'focus'}>รีเซ็ต</Button>
        </div>
      </Card>
      <Card as="section" aria-labelledby="ft-set">
        <h2 id="ft-set" className={s.title}>ตั้งค่า (นาที)</h2>
        <div className={s.quad}>
          <Input label="โฟกัส" type="number" inputMode="numeric" min={1} max={180} value={form.focus} onChange={set('focus')} disabled={!editable} error={bad.includes('focus') ? '1–180' : undefined} />
          <Input label="พักสั้น" type="number" inputMode="numeric" min={1} max={180} value={form.short} onChange={set('short')} disabled={!editable} error={bad.includes('short') ? '1–180' : undefined} />
          <Input label="พักยาว" type="number" inputMode="numeric" min={1} max={180} value={form.long} onChange={set('long')} disabled={!editable} error={bad.includes('long') ? '1–180' : undefined} />
          <Input label="พักยาวทุกกี่รอบ" type="number" inputMode="numeric" min={1} max={12} value={form.rounds} onChange={set('rounds')} disabled={!editable} error={bad.includes('rounds') ? '1–12' : undefined} />
        </div>
      </Card>
    </div>
  );
}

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
