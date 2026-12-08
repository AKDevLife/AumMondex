import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  CategoryRegistry, DuplicateIdError, ReadOnlyRepositoryError, StaticRepository, ValidationError, cryptoRng,
  filterRangeBounds, generateNumbers, seededRng, validateNumberRequest, type Entry,
} from '../src/index.js';
import { appCategories, createAppRegistry } from '../src/categories/index.js';
import { itemCategory } from './fixtures.js';

const dataDir = join(import.meta.dirname, '..', 'data');
const loadAll = (): Entry[] => readdirSync(dataDir).filter((f) => f.endsWith('.json'))
  .flatMap((f) => (JSON.parse(readFileSync(join(dataDir, f), 'utf8')) as { entries: Entry[] }).entries);

describe('app categories & sample data', () => {
  it('registers sections, sub-categories and tools with icons; hierarchy is consistent', () => {
    const r = createAppRegistry();
    expect(r.roots().map((c) => c.id)).toEqual(['calculators', 'random', 'health-calorie-burn', 'random-score', 'text-count', 'health-water', 'time-zone', 'text-password', 'text-qr', 'health-bmi']);
    expect(r.children('random').map((c) => c.id)).toEqual(['ideas-challenge', 'random-dice', 'random-coin', 'random-wheel', 'ideas-daily', 'random-list', 'random-number', 'food', 'fitness-activities']);
    expect(r.children('calculators').map((c) => c.id)).toEqual(['calc-finance', 'calc-average', 'calc-fuel', 'calc-age', 'calc-unit-price', 'calc-days-between', 'calc-percent', 'calc-unit-converter', 'calc-time-between', 'calc-split']);
    expect(r.list().filter((c) => c.kind === 'tool' && (c.parent === 'calculators' || c.parent?.startsWith('calc-')))).toHaveLength(15);
    expect(r.list().every((c) => c.icon && c.description)).toBe(true);
  });
  it('rejects a child whose parent is missing or not a section', async () => {
    const { parent: _p, ...food } = (await import('../src/categories/food.js')).food;
    expect(() => new CategoryRegistry([{ ...food, id: 'x', parent: 'nope' }])).toThrow(/parent/);
    expect(() => new CategoryRegistry([food, { ...food, id: 'y', parent: 'food' }])).toThrow(/not a section/);
  });
  it('every data file is valid against the registry and has data for every catalog category', async () => {
    const r = createAppRegistry();
    const repo = new StaticRepository(r, loadAll());
    for (const c of appCategories.filter((c) => (c.kind ?? 'catalog') === 'catalog')) {
      expect((await repo.list({ categoryId: c.id, status: 'published' })).length).toBeGreaterThanOrEqual(5);
    }
  });
  it('tool categories need toolId and no fields', () => {
    const base = { id: 't', label: 'T', kind: 'tool' as const, fields: [], filters: [], display: { titleField: '', cardFields: [], detailFields: [], compareFields: [] } };
    expect(() => new CategoryRegistry([base])).toThrow(/toolId/);
    expect(() => new CategoryRegistry([{ ...base, toolId: 'x' }])).not.toThrow();
  });
});

describe('StaticRepository', () => {
  const reg = new CategoryRegistry([itemCategory]);
  const e = (id: string, fields: Entry['fields']): Entry => ({ id, categoryId: 'item', status: 'published', fields, createdAt: '', updatedAt: '' });
  it('validates seed data and is read-only', async () => {
    expect(() => new StaticRepository(reg, [e('a', { name: 'A', rarity: 'x' })])).toThrow(ValidationError);
    expect(() => new StaticRepository(reg, [e('a', { name: 'A', rarity: 'rare' }), e('a', { name: 'B', rarity: 'rare' })])).toThrow(DuplicateIdError);
    const repo = new StaticRepository(reg, [e('a', { name: 'A', rarity: 'rare' })]);
    expect(await repo.get('a')).not.toBeNull();
    await expect(repo.create({ id: 'b', categoryId: 'item', fields: { name: 'B', rarity: 'rare' } })).rejects.toThrow(ReadOnlyRepositoryError);
    await expect(repo.delete('a')).rejects.toThrow(ReadOnlyRepositoryError);
  });
  it('range bounds come from data', () => {
    expect(filterRangeBounds(itemCategory, 'power', [e('a', { name: 'A', rarity: 'rare', power: 5 }), e('b', { name: 'B', rarity: 'rare', power: 9 })])).toEqual({ min: 5, max: 9 });
    expect(filterRangeBounds(itemCategory, 'power', [])).toBeNull();
  });
});

describe('number randomizer service', () => {
  const ok = { min: 1, max: 10, count: 3, unique: true };
  it('validates all rules', () => {
    expect(validateNumberRequest(ok)).toEqual([]);
    expect(validateNumberRequest({ ...ok, min: 11 })[0]!.field).toBe('min');
    expect(validateNumberRequest({ ...ok, count: 101, unique: false })[0]!.field).toBe('count');
    expect(validateNumberRequest({ ...ok, count: 11 })[0]!.field).toBe('count');
    expect(validateNumberRequest({ ...ok, count: 11, unique: false })).toEqual([]);
    expect(validateNumberRequest({ ...ok, min: NaN })[0]!.field).toBe('min');
    expect(validateNumberRequest({ ...ok, min: 1.5 })[0]!.field).toBe('min');
    expect(validateNumberRequest({ ...ok, count: 0 })[0]!.field).toBe('count');
    expect(() => generateNumbers({ ...ok, min: 20 }, seededRng(1))).toThrow();
  });
  it('generates in range; unique has no duplicates (small and large ranges)', () => {
    const rng = seededRng(3);
    const a = generateNumbers({ min: 1, max: 10, count: 10, unique: true }, rng);
    expect([...a].sort((x, y) => x - y)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    const b = generateNumbers({ min: -1e9, max: 1e9, count: 100, unique: true }, rng);
    expect(new Set(b).size).toBe(100);
    const c = generateNumbers({ min: 5, max: 5, count: 4, unique: false }, rng);
    expect(c).toEqual([5, 5, 5, 5]);
  });
  it('works with Web Crypto RNG', () => {
    const rng = cryptoRng();
    const xs = Array.from({ length: 1000 }, rng);
    expect(xs.every((x) => x >= 0 && x < 1)).toBe(true);
    expect(generateNumbers({ min: 1, max: 6, count: 100, unique: false }, rng).every((n) => n >= 1 && n <= 6)).toBe(true);
  });
});
