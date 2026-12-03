/**
 * Per-device personal lists (favorites). Storage is injected so the logic is testable
 * and nothing personal ever leaves the device (no server, no third party).
 */
export interface KeyValueStore { get(key: string): string | null; set(key: string, value: string): void }

export const memoryStore = (): KeyValueStore => {
  const m = new Map<string, string>();
  return { get: (k) => m.get(k) ?? null, set: (k, v) => void m.set(k, v) };
};

function read<T>(store: KeyValueStore, key: string, fallback: T): T {
  try { const raw = store.get(key); return raw ? (JSON.parse(raw) as T) : fallback; } catch { return fallback; }
}

export interface FavoriteRef { categoryId: string; entryId: string }

export class Favorites {
  constructor(private readonly store: KeyValueStore, private readonly key = 'aummondex.favorites') {}
  all(): FavoriteRef[] { return read<FavoriteRef[]>(this.store, this.key, []).filter((f) => f && f.categoryId && f.entryId); }
  ids(categoryId: string): Set<string> { return new Set(this.all().filter((f) => f.categoryId === categoryId).map((f) => f.entryId)); }
  has(categoryId: string, entryId: string): boolean { return this.ids(categoryId).has(entryId); }
  toggle(categoryId: string, entryId: string): boolean {
    const list = this.all();
    const i = list.findIndex((f) => f.categoryId === categoryId && f.entryId === entryId);
    if (i >= 0) list.splice(i, 1); else list.push({ categoryId, entryId });
    this.store.set(this.key, JSON.stringify(list));
    return i < 0;
  }
}

/** Starred tools/categories (by category id), newest first. Shown on the home page. */
export class FavoriteTools {
  constructor(private readonly store: KeyValueStore, private readonly key = 'aummondex.favtools') {}
  all(): string[] { return read<unknown[]>(this.store, this.key, []).filter((x): x is string => typeof x === 'string' && x.length > 0); }
  has(id: string): boolean { return this.all().includes(id); }
  toggle(id: string): boolean {
    const list = this.all();
    const on = !list.includes(id);
    this.store.set(this.key, JSON.stringify(on ? [id, ...list] : list.filter((x) => x !== id)));
    return on;
  }
}
