import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  CategoryRegistry, DuplicateIdError, InMemoryRepository, LocalFileRepository, NotFoundError, ValidationError,
  type EntryRepository,
} from '../src/index.js';
import { itemCategory } from './fixtures.js';

const registry = new CategoryRegistry([itemCategory]);
let dir: string;
beforeEach(async () => { dir = await mkdtemp(join(tmpdir(), 'aummondex-')); });
afterEach(async () => { await rm(dir, { recursive: true, force: true }); });

const impls: [string, () => EntryRepository][] = [
  ['InMemoryRepository', () => new InMemoryRepository(registry)],
  ['LocalFileRepository', () => new LocalFileRepository(registry, join(dir, 'data.json'))],
];

describe.each(impls)('%s contract', (_n, make) => {
  it('performs CRUD', async () => {
    const repo = make();
    const e = await repo.create({ id: 'sword', categoryId: 'item', fields: { name: 'Sword', rarity: 'rare', power: 10 } });
    expect(e.status).toBe('draft');
    expect(e.createdAt).toBeTruthy();
    expect(await repo.get('sword')).toEqual(e);
    const u = await repo.update('sword', { status: 'published', fields: { name: 'Sword+', rarity: 'epic', power: 20 } });
    expect(u.fields.name).toBe('Sword+');
    expect(await repo.list({ status: 'published' })).toHaveLength(1);
    expect(await repo.list({ categoryId: 'other' })).toHaveLength(0);
    await repo.delete('sword');
    expect(await repo.get('sword')).toBeNull();
  });
  it('rejects duplicate IDs', async () => {
    const repo = make();
    await repo.create({ id: 'a', categoryId: 'item', fields: { name: 'A', rarity: 'common' } });
    await expect(repo.create({ id: 'a', categoryId: 'item', fields: { name: 'B', rarity: 'common' } })).rejects.toThrow(DuplicateIdError);
  });
  it('rejects invalid schema data, bad ids and unknown categories', async () => {
    const repo = make();
    await expect(repo.create({ id: 'x', categoryId: 'item', fields: { name: 'X', rarity: 'nope' } })).rejects.toThrow(ValidationError);
    await expect(repo.create({ id: 'Bad ID', categoryId: 'item', fields: { name: 'X', rarity: 'common' } })).rejects.toThrow(ValidationError);
    await expect(repo.create({ id: 'x', categoryId: 'ghost', fields: {} })).rejects.toThrow(ValidationError);
    await repo.create({ id: 'x', categoryId: 'item', fields: { name: 'X', rarity: 'common' } });
    await expect(repo.update('x', { fields: { name: '', rarity: 'common' } })).rejects.toThrow(ValidationError);
    expect((await repo.get('x'))!.fields.name).toBe('X');
  });
  it('throws NotFound on missing ids', async () => {
    const repo = make();
    await expect(repo.update('none', {})).rejects.toThrow(NotFoundError);
    await expect(repo.delete('none')).rejects.toThrow(NotFoundError);
  });
  it('returns copies, not internal references', async () => {
    const repo = make();
    const e = await repo.create({ id: 'a', categoryId: 'item', fields: { name: 'A', rarity: 'common' } });
    e.fields.name = 'mutated';
    expect((await repo.get('a'))!.fields.name).toBe('A');
  });
  it('serialises concurrent writes', async () => {
    const repo = make();
    await Promise.all(Array.from({ length: 20 }, (_, i) =>
      repo.create({ id: `e${i}`, categoryId: 'item', fields: { name: `E${i}`, rarity: 'common' } })));
    expect(await repo.list()).toHaveLength(20);
  });
});

describe('LocalFileRepository persistence', () => {
  it('survives restart (new instance reading same file)', async () => {
    const file = join(dir, 'nested', 'data.json');
    const a = new LocalFileRepository(registry, file);
    await a.create({ id: 'k', categoryId: 'item', fields: { name: 'K', rarity: 'epic', tags: ['x'] } });
    await a.create({ id: 'gone', categoryId: 'item', fields: { name: 'G', rarity: 'common' } });
    await a.update('k', { status: 'published' });
    await a.delete('gone');
    const b = new LocalFileRepository(registry, file);
    const all = await b.list();
    expect(all.map((e) => [e.id, e.status])).toEqual([['k', 'published']]);
    expect(JSON.parse(await readFile(file, 'utf8')).version).toBe(1);
  });
  it('rejects a corrupt file format', async () => {
    const file = join(dir, 'bad.json');
    const { writeFile } = await import('node:fs/promises');
    await writeFile(file, '{"foo":1}');
    await expect(new LocalFileRepository(registry, file).list()).rejects.toThrow(/Unsupported/);
  });
});
