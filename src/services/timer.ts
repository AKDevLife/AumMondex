/**
 * Time & Focus logic (pure, no I/O). Timers are wall-clock based: store a start timestamp and
 * derive elapsed time from `now`, so background tabs / throttled intervals never drift.
 */

/** ms → "H:MM:SS" (hours only when > 0), or "MM:SS.cc" with centiseconds. */
export function formatDuration(ms: number, opts: { centis?: boolean } = {}): string {
  const t = Math.max(0, Math.floor(ms));
  const h = Math.floor(t / 3_600_000), m = Math.floor((t % 3_600_000) / 60_000), s = Math.floor((t % 60_000) / 1000);
  const p = (n: number) => String(n).padStart(2, '0');
  const base = h > 0 ? `${h}:${p(m)}:${p(s)}` : `${p(m)}:${p(s)}`;
  return opts.centis ? `${base}.${p(Math.floor((t % 1000) / 10))}` : base;
}

export const MAX_TIMER_MS = 24 * 3_600_000;

export interface DurationInput { hours: number; minutes: number; seconds: number }
export type DurationIssue = { field: keyof DurationInput | 'total'; message: string };

export function validateDuration(d: DurationInput): DurationIssue[] {
  const out: DurationIssue[] = [];
  const lim = { hours: 23, minutes: 59, seconds: 59 } as const;
  for (const k of ['hours', 'minutes', 'seconds'] as const) {
    if (!Number.isInteger(d[k]) || d[k] < 0 || d[k] > lim[k]) out.push({ field: k, message: `ใส่จำนวนเต็ม 0–${lim[k]}` });
  }
  if (!out.length && durationMs(d) === 0) out.push({ field: 'total', message: 'ระยะเวลาต้องมากกว่า 0' });
  return out;
}
export const durationMs = (d: DurationInput) => ((d.hours * 60 + d.minutes) * 60 + d.seconds) * 1000;

/** A pausable clock: `elapsed(now)` = accumulated + running segment. */
export interface Clock { accumulated: number; startedAt: number | null }
export const idleClock = (): Clock => ({ accumulated: 0, startedAt: null });
export const clockElapsed = (c: Clock, now: number) => c.accumulated + (c.startedAt === null ? 0 : Math.max(0, now - c.startedAt));
export const startClock = (c: Clock, now: number): Clock => (c.startedAt === null ? { ...c, startedAt: now } : c);
export const pauseClock = (c: Clock, now: number): Clock => (c.startedAt === null ? c : { accumulated: clockElapsed(c, now), startedAt: null });

export interface Lap { n: number; split: number; total: number }
/** Laps newest first; `split` = time since previous lap. */
export function addLap(laps: readonly Lap[], total: number): Lap[] {
  const prev = laps[0]?.total ?? 0;
  return [{ n: laps.length + 1, split: total - prev, total }, ...laps];
}

export type FocusPhase = 'focus' | 'short' | 'long';
export interface FocusSettings { focus: number; short: number; long: number; rounds: number } // minutes; long break after `rounds` focus sessions
export const DEFAULT_FOCUS: FocusSettings = { focus: 25, short: 5, long: 15, rounds: 4 };
export const PHASE_LABEL: Record<FocusPhase, string> = { focus: 'โฟกัส', short: 'พักสั้น', long: 'พักยาว' };

export function validateFocus(f: FocusSettings): (keyof FocusSettings)[] {
  const ok = (n: number, lo: number, hi: number) => Number.isInteger(n) && n >= lo && n <= hi;
  return (Object.keys(f) as (keyof FocusSettings)[]).filter((k) => !(k === 'rounds' ? ok(f[k], 1, 12) : ok(f[k], 1, 180)));
}

/** After finishing `phase` (with `done` focus sessions completed so far, including this one if focus). */
export function nextPhase(phase: FocusPhase, done: number, f: FocusSettings): FocusPhase {
  if (phase !== 'focus') return 'focus';
  return done > 0 && done % f.rounds === 0 ? 'long' : 'short';
}
export const phaseMs = (p: FocusPhase, f: FocusSettings) => f[p] * 60_000;

/** Common time zones (IANA) for the converter; labels in Thai. */
export const TIME_ZONES: readonly { id: string; label: string }[] = [
  { id: 'Asia/Bangkok', label: 'กรุงเทพฯ' }, { id: 'Asia/Tokyo', label: 'โตเกียว' }, { id: 'Asia/Seoul', label: 'โซล' },
  { id: 'Asia/Shanghai', label: 'ปักกิ่ง/เซี่ยงไฮ้' }, { id: 'Asia/Hong_Kong', label: 'ฮ่องกง' }, { id: 'Asia/Singapore', label: 'สิงคโปร์' },
  { id: 'Asia/Kolkata', label: 'อินเดีย' }, { id: 'Asia/Dubai', label: 'ดูไบ' }, { id: 'Europe/London', label: 'ลอนดอน' },
  { id: 'Europe/Paris', label: 'ปารีส' }, { id: 'Europe/Berlin', label: 'เบอร์ลิน' }, { id: 'America/New_York', label: 'นิวยอร์ก' },
  { id: 'America/Chicago', label: 'ชิคาโก' }, { id: 'America/Los_Angeles', label: 'ลอสแอนเจลิส' }, { id: 'Australia/Sydney', label: 'ซิดนีย์' },
  { id: 'UTC', label: 'UTC' },
];

/** Wall-clock parts of `instant` in `zone`. */
function partsIn(instant: Date, zone: string) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(instant).map((x) => [x.type, x.value]));
  return { y: +p.year!, mo: +p.month!, d: +p.day!, h: +p.hour! % 24, mi: +p.minute!, s: +p.second! };
}
/** Offset of `zone` from UTC at `instant`, in minutes. */
export function zoneOffsetMinutes(instant: Date, zone: string): number {
  const p = partsIn(instant, zone);
  return Math.round((Date.UTC(p.y, p.mo - 1, p.d, p.h, p.mi, p.s) - Math.floor(instant.getTime() / 1000) * 1000) / 60_000);
}
/** Instant for a local wall-clock date/time ("YYYY-MM-DD", "HH:MM") in `zone` (DST-aware, two-pass). */
export function zonedToInstant(date: string, time: string, zone: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date), t = /^(\d{2}):(\d{2})$/.exec(time);
  if (!m || !t) return null;
  const guess = Date.UTC(+m[1]!, +m[2]! - 1, +m[3]!, +t[1]!, +t[2]!);
  if (Number.isNaN(guess)) return null;
  let at = guess - zoneOffsetMinutes(new Date(guess), zone) * 60_000;
  at = guess - zoneOffsetMinutes(new Date(at), zone) * 60_000;
  return new Date(at);
}
export function formatInZone(instant: Date, zone: string): { time: string; date: string; offset: string } {
  const off = zoneOffsetMinutes(instant, zone), a = Math.abs(off);
  return {
    time: new Intl.DateTimeFormat('th-TH', { timeZone: zone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(instant),
    date: new Intl.DateTimeFormat('th-TH', { timeZone: zone, weekday: 'short', day: 'numeric', month: 'short' }).format(instant),
    offset: `UTC${off < 0 ? '−' : '+'}${Math.floor(a / 60)}${a % 60 ? `:${String(a % 60).padStart(2, '0')}` : ''}`,
  };
}
