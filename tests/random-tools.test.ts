import { describe, expect, it } from 'vitest';
import { FEATURED, appCategories } from '../src/categories/index.js';
import { flipCoins, formatInZone, parseList, rollDice, seededRng, shuffle, splitTeams, zoneOffsetMinutes, zonedToInstant } from '../src/index.js';

describe('random tools', () => {
  const rng = seededRng(42);
  it('dice stay in range and clamp count', () => {
    const v = rollDice(50, 6, rng);
    expect(v).toHaveLength(10);
    expect(v.every((x) => Number.isInteger(x) && x >= 1 && x <= 6)).toBe(true);
    const all = new Set(Array.from({ length: 2000 }, () => rollDice(1, 4, rng)[0]));
    expect([...all].sort()).toEqual([1, 2, 3, 4]);
  });
  it('coins are heads/tails', () => {
    const c = flipCoins(10, rng);
    expect(c).toHaveLength(10);
    expect(c.every((x) => x === 'heads' || x === 'tails')).toBe(true);
  });
  it('parses lists by line or comma', () => {
    expect(parseList(' a \n\nb, c ,\n')).toEqual(['a', 'b', 'c']);
  });
  it('shuffle is a permutation; teams are balanced and complete', () => {
    const xs = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
    expect(shuffle(xs, rng).sort()).toEqual(xs);
    const t = splitTeams(xs, 3, rng);
    expect(t.map((x) => x.length).sort()).toEqual([2, 2, 3]);
    expect(t.flat().sort()).toEqual(xs);
    expect(splitTeams(['a'], 5, rng)).toEqual([['a']]);
  });
});

describe('time zones', () => {
  it('converts local wall time to an instant (fixed + DST zones)', () => {
    expect(zonedToInstant('2026-01-15', '09:00', 'Asia/Bangkok')!.toISOString()).toBe('2026-01-15T02:00:00.000Z');
    expect(zonedToInstant('2026-07-01', '12:00', 'America/New_York')!.toISOString()).toBe('2026-07-01T16:00:00.000Z'); // EDT
    expect(zonedToInstant('2026-01-01', '12:00', 'America/New_York')!.toISOString()).toBe('2026-01-01T17:00:00.000Z'); // EST
    expect(zonedToInstant('bad', '12:00', 'UTC')).toBeNull();
  });
  it('offsets and formatting', () => {
    const at = new Date('2026-01-15T02:00:00Z');
    expect(zoneOffsetMinutes(at, 'Asia/Kolkata')).toBe(330);
    expect(formatInZone(at, 'Asia/Kolkata').offset).toBe('UTC+5:30');
    expect(formatInZone(at, 'Asia/Tokyo').time).toBe('11:00');
  });
});

describe('featured quick links', () => {
  it('every featured id is a registered tool', () => {
    const ids = new Set(appCategories.map((c) => c.id));
    expect(FEATURED.filter((id) => !ids.has(id))).toEqual([]);
    expect(appCategories.filter((c) => c.featured).length).toBe(FEATURED.length);
  });
});

import { wheelIndexAt, wheelRotation } from '../src/index.js';
describe('wheel', () => {
  it('rotation lands on the chosen segment and always spins forward', () => {
    let rot = 0;
    for (const [i, n, j] of [[0, 2, 0], [3, 7, 0.99], [11, 12, 0.5], [5, 6, 0.01]] as const) {
      const next = wheelRotation(rot, i, n, j);
      expect(next - rot).toBeGreaterThanOrEqual(5 * 360);
      expect(wheelIndexAt(next, n)).toBe(i);
      rot = next;
    }
  });
});
