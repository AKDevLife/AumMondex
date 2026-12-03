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
