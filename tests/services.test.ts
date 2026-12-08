import { describe, expect, it } from 'vitest';
import {
  CategoryRegistry, InMemoryRepository, applyFilters, compareEntries, filterOptions, pickRandom, pickRandomMany,
  seededRng, sortEntries, type CategoryDefinition, type Entry,
} from '../src/index.js';
import { itemCategory } from './fixtures.js';

const mk = (id: string, fields: Entry['fields']): Entry =>
  ({ id, categoryId: 'item', status: 'published', fields, createdAt: '', updatedAt: '' });
const data = [
  mk('a', { name: 'Fire Sword', rarity: 'rare', power: 50, tags: ['fire', 'melee'], tradable: true }),
  mk('b', { name: 'Ice Bow', rarity: 'epic', power: 80, tags: ['ice', 'ranged'], tradable: false }),
  mk('c', { name: 'Stick', rarity: 'common', power: 1, tags: ['melee'] }),
];

describe('filtering', () => {
  it('applies each filter kind', () => {
    const ids = (s: Parameters<typeof applyFilters>[2]) => applyFilters(itemCategory, data, s).map((e) => e.id);
    expect(ids({ q: { kind: 'search', query: 'SWORD' } })).toEqual(['a']);
    expect(ids({ q: { kind: 'search', query: 'ranged' } })).toEqual(['b']);
    expect(ids({ rarity: { kind: 'select', value: 'common' } })).toEqual(['c']);
    expect(ids({ tags: { kind: 'multiselect', values: ['fire', 'ice'] } })).toEqual(['a', 'b']);
    expect(ids({ tags: { kind: 'multiselect', values: ['fire', 'melee'], mode: 'all' } })).toEqual(['a']);
    expect(ids({ power: { kind: 'range', min: 10, max: 60 } })).toEqual(['a']);
    expect(ids({ tradable: { kind: 'boolean', value: false } })).toEqual(['b']);
    expect(ids({ tags: { kind: 'multiselect', values: ['melee'] }, power: { kind: 'range', min: 10 } })).toEqual(['a']);
    expect(ids({})).toEqual(['a', 'b', 'c']);
  });
  it('rejects unknown filters and kind mismatch', () => {
    expect(() => applyFilters(itemCategory, data, { nope: { kind: 'search', query: '' } })).toThrow();
    expect(() => applyFilters(itemCategory, data, { rarity: { kind: 'search', query: '' } })).toThrow();
  });
  it('derives options from schema or data', () => {
    expect(filterOptions(itemCategory, 'rarity', data)).toEqual(['common', 'rare', 'epic']);
    expect(filterOptions(itemCategory, 'tags', data)).toEqual(['fire', 'ice', 'melee', 'ranged']);
  });
  it('sorts with nulls last', () => {
    expect(sortEntries(data, 'power', 'desc').map((e) => e.id)).toEqual(['b', 'a', 'c']);
    expect(sortEntries(data, 'tradable').map((e) => e.id).at(-1)).toBe('c');
  });
});

describe('comparison', () => {
  it('builds rows with equality and extremes', () => {
    const cmp = compareEntries(itemCategory, data);
    const power = cmp.rows.find((r) => r.key === 'power')!;
    expect(power.highest).toEqual([1]);
    expect(power.lowest).toEqual([2]);
    expect(cmp.rows.map((r) => r.key)).toEqual(['rarity', 'power', 'tradable']);
    expect(compareEntries(itemCategory, [data[0]!, data[0]!]).rows.every((r) => r.allEqual)).toBe(true);
  });
  it('requires >=2 entries from same category', () => {
    expect(() => compareEntries(itemCategory, [data[0]!])).toThrow();
    expect(() => compareEntries(itemCategory, [data[0]!, { ...data[1]!, categoryId: 'x' }])).toThrow();
  });
});

describe('random', () => {
  it('is deterministic with seed and handles edges', () => {
    expect(pickRandom(data, seededRng(1))).toEqual(pickRandom(data, seededRng(1)));
    expect(pickRandom([], seededRng(1))).toBeNull();
    const many = pickRandomMany(data, 5, seededRng(7));
    expect(many).toHaveLength(3);
    expect(new Set(many.map((e) => e.id)).size).toBe(3);
    expect(pickRandomMany(data, 0)).toEqual([]);
  });
  it('covers every item over many draws', () => {
    const rng = seededRng(42);
    const seen = new Set(Array.from({ length: 200 }, () => pickRandom(data, rng)!.id));
    expect(seen.size).toBe(3);
  });
});

describe('extensibility', () => {
  it('a new category works end-to-end via registry only', async () => {
    const book: CategoryDefinition = {
      id: 'book', label: 'Book',
      fields: [{ key: 'title', label: 'Title', type: 'string', required: true }, { key: 'year', label: 'Year', type: 'number' }],
      filters: [{ id: 'year', label: 'Year', kind: 'range', fields: ['year'] }],
      display: { titleField: 'title', cardFields: ['year'], detailFields: ['year'], compareFields: ['year'] },
    };
    const reg = new CategoryRegistry([itemCategory, book]);
    const repo = new InMemoryRepository(reg);
    await repo.create({ id: 'b1', categoryId: 'book', fields: { title: 'A', year: 1990 } });
    await repo.create({ id: 'b2', categoryId: 'book', fields: { title: 'B', year: 2020 } });
    const books = await repo.list({ categoryId: 'book' });
    expect(applyFilters(reg.get('book'), books, { year: { kind: 'range', min: 2000 } }).map((e) => e.id)).toEqual(['b2']);
    expect(compareEntries(reg.get('book'), books).rows[0]!.highest).toEqual([1]);
  });
});

describe('comparison winners (compareBetter)', () => {
  it('marks the lowest price as winner, none when all equal', async () => {
    const badminton: CategoryDefinition = {
      id: 'gear', label: 'Gear', fields: [
        { key: 'name', label: 'Name', type: 'string', required: true }, { key: 'brand', label: 'Brand', type: 'string' },
        { key: 'price', label: 'Price', type: 'number', compareBetter: { better: 'lower', label: 'ถูกที่สุด' } },
      ], filters: [], display: { titleField: 'name', cardFields: [], detailFields: [], compareFields: ['brand', 'price'] },
    };
    const e = (id: string, price: number): Entry => ({ id, categoryId: 'gear', status: 'published', fields: { name: id, price }, createdAt: '', updatedAt: '' });
    const row = compareEntries(badminton, [e('a', 2000), e('b', 990), e('c', 990)]).rows.find((r) => r.key === 'price')!;
    expect(row.winners).toEqual([1, 2]);
    expect(row.winnerLabel).toBe('ถูกที่สุด');
    expect(compareEntries(badminton, [e('a', 5), e('b', 5)]).rows.find((r) => r.key === 'price')!.winners).toEqual([]);
    expect(compareEntries(badminton, [e('a', 1), e('b', 2)]).rows.find((r) => r.key === 'brand')!.winners).toEqual([]);
  });
});

describe('searchCategories', () => {
  it('partial, case/space-insensitive over label, id, description', async () => {
    const { searchCategories } = await import('../src/index.js');
    const { appCategories } = await import('../src/categories/index.js');
    const ids = (q: string) => searchCategories(appCategories, q).map((c) => c.id);
    expect(ids('')).toEqual(appCategories.map((c) => c.id));
    expect(ids('ชาเลนจ์')).toEqual(['random', 'ideas-challenge']);
    expect(ids('คู่รัก')).toContain('ideas-daily');
    expect(ids('FOOD')).toEqual(['food']);
    expect(ids('กิน อะไร')).toEqual(['food']);
    expect(ids('zzz')).toEqual([]);
  });
});
