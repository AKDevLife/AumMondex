/**
 * Per-device personal lists (favorites, pick history). Storage is injected so the logic is testable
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

export interface HistoryItem { categoryId: string; entryId: string; at: string }

export class PickHistory {
  constructor(private readonly store: KeyValueStore, private readonly max = 30, private readonly key = 'aummondex.history', private readonly now = () => new Date()) {}
  all(categoryId?: string): HistoryItem[] {
    const list = read<HistoryItem[]>(this.store, this.key, []).filter((h) => h && h.categoryId && h.entryId && h.at);
    return categoryId ? list.filter((h) => h.categoryId === categoryId) : list;
  }
  /** Newest first; capped at `max` across all categories. */
  add(categoryId: string, entryId: string): void {
    const list = [{ categoryId, entryId, at: this.now().toISOString() }, ...this.all()].slice(0, this.max);
    this.store.set(this.key, JSON.stringify(list));
  }
  clear(categoryId?: string): void {
    this.store.set(this.key, JSON.stringify(categoryId ? this.all().filter((h) => h.categoryId !== categoryId) : []));
  }
}
