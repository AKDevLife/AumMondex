/** Random number source in [0,1). Injectable for deterministic tests. */
export type Rng = () => number;

/** Deterministic PRNG (mulberry32). */
export function seededRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function pickRandom<T>(items: readonly T[], rng: Rng = Math.random): T | null {
  if (!items.length) return null;
  return items[Math.floor(rng() * items.length)]!;
}

/** Picks `count` distinct items (partial Fisher–Yates). */
export function pickRandomMany<T>(items: readonly T[], count: number, rng: Rng = Math.random): T[] {
  const arr = [...items];
  const n = Math.min(Math.max(0, Math.floor(count)), arr.length);
  for (let i = 0; i < n; i++) {
    const j = i + Math.floor(rng() * (arr.length - i));
    [arr[i], arr[j]] = [arr[j]!, arr[i]!];
  }
  return arr.slice(0, n);
}

/** Cryptographically secure RNG via Web Crypto (browser + Node >= 19). */
export function cryptoRng(): Rng {
  const c = globalThis.crypto;
  if (!c?.getRandomValues) throw new Error('Web Crypto is not available');
  const buf = new Uint32Array(1);
  return () => { c.getRandomValues(buf); return buf[0]! / 4294967296; };
}
