import { describe, expect, it } from 'vitest';
import {
  DEFAULT_FOCUS, addLap, clockElapsed, durationMs, formatDuration, idleClock, nextPhase, pauseClock, startClock, validateDuration, validateFocus,
} from '../src/index.js';

describe('timer services', () => {
  it('formats durations', () => {
    expect(formatDuration(0)).toBe('00:00');
    expect(formatDuration(65_000)).toBe('01:05');
    expect(formatDuration(3_725_000)).toBe('1:02:05');
    expect(formatDuration(1_234, { centis: true })).toBe('00:01.23');
    expect(formatDuration(-5)).toBe('00:00');
  });
  it('validates durations', () => {
    expect(validateDuration({ hours: 0, minutes: 0, seconds: 0 })).toEqual([{ field: 'total', message: expect.any(String) }]);
    expect(validateDuration({ hours: 0, minutes: 60, seconds: 0 })[0]!.field).toBe('minutes');
    expect(validateDuration({ hours: 1, minutes: 2, seconds: 3 })).toEqual([]);
    expect(durationMs({ hours: 1, minutes: 2, seconds: 3 })).toBe(3_723_000);
  });
  it('pausable clock is wall-clock based', () => {
    let c = startClock(idleClock(), 1000);
    expect(clockElapsed(c, 1500)).toBe(500);
    c = pauseClock(c, 2000);
    expect(clockElapsed(c, 9999)).toBe(1000);
    c = startClock(c, 5000);
    expect(clockElapsed(c, 5250)).toBe(1250);
  });
  it('laps record splits newest first', () => {
    const l = addLap(addLap([], 1000), 2500);
    expect(l).toEqual([{ n: 2, split: 1500, total: 2500 }, { n: 1, split: 1000, total: 1000 }]);
  });
  it('pomodoro sequence', () => {
    expect(nextPhase('focus', 1, DEFAULT_FOCUS)).toBe('short');
    expect(nextPhase('focus', 4, DEFAULT_FOCUS)).toBe('long');
    expect(nextPhase('long', 4, DEFAULT_FOCUS)).toBe('focus');
    expect(validateFocus(DEFAULT_FOCUS)).toEqual([]);
    expect(validateFocus({ ...DEFAULT_FOCUS, focus: 0, rounds: 13 })).toEqual(['focus', 'rounds']);
  });
});
