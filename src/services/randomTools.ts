import { pickRandomMany, type Rng } from './random.js';

/** Small random tools (dice, coin, list picker, teams). Pure: randomness is injected. */

export const DICE_SIDES = [4, 6, 8, 10, 12, 20] as const;
export const MAX_DICE = 10;
export const MAX_COINS = 10;
export const MAX_LIST_ITEMS = 500;

const roll = (sides: number, rng: Rng) => 1 + Math.floor(rng() * sides);

export function rollDice(count: number, sides: number, rng: Rng): number[] {
  const n = Math.min(Math.max(1, Math.floor(count)), MAX_DICE);
  return Array.from({ length: n }, () => roll(sides, rng));
}

export type Coin = 'heads' | 'tails';
export const COIN_LABEL: Record<Coin, string> = { heads: 'หัว', tails: 'ก้อย' };
export function flipCoins(count: number, rng: Rng): Coin[] {
  const n = Math.min(Math.max(1, Math.floor(count)), MAX_COINS);
  return Array.from({ length: n }, () => (rng() < 0.5 ? 'heads' : 'tails'));
}

/** One item per line (or comma); trims, drops blanks; keeps duplicates (user may want weights). */
export function parseList(text: string): string[] {
  return text.split(/[\n,]/).map((s) => s.trim()).filter(Boolean).slice(0, MAX_LIST_ITEMS);
}

export const shuffle = <T>(items: readonly T[], rng: Rng): T[] => pickRandomMany(items, items.length, rng);

/** Shuffle then deal round-robin → team sizes differ by at most 1. */
export function splitTeams<T>(items: readonly T[], teams: number, rng: Rng): T[][] {
  const k = Math.min(Math.max(1, Math.floor(teams)), Math.max(1, items.length));
  const out: T[][] = Array.from({ length: k }, () => []);
  shuffle(items, rng).forEach((it, i) => out[i % k]!.push(it));
  return out;
}

export const MAX_WHEEL_ITEMS = 24;
/**
 * Wheel rotation (degrees, clockwise) that lands segment `index` under a pointer at 12 o'clock.
 * Segment i spans [i*seg, (i+1)*seg) measured clockwise from 12 o'clock; `jitter` ∈ [0,1) offsets within it.
 */
export function wheelRotation(current: number, index: number, n: number, jitter: number, turns = 5): number {
  const seg = 360 / n;
  const target = 360 - (index + 0.15 + 0.7 * jitter) * seg; // keep away from segment edges
  return current + turns * 360 + (((target - current) % 360) + 360) % 360;
}
/** Which segment is under the pointer for a given rotation (inverse of wheelRotation). */
export function wheelIndexAt(rotation: number, n: number): number {
  const a = (((360 - rotation) % 360) + 360) % 360;
  return Math.floor(a / (360 / n)) % n;
}
