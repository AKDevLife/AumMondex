import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CategoryFileRepository, DuplicateIdError, ValidationError, exportEntries, importEntries } from '../src/index.js';
import { createAppRegistry } from '../src/categories/index.js';

const registry = createAppRegistry();
let dir: string;
beforeEach(async () => { dir = await mkdtemp(join(tmpdir(), 'aum-p3-')); });
afterEach(async () => { await rm(dir, { recursive: true, force: true }); });
const food = (id: string, name = id) => ({ id, categoryId: 'food', fields: { name } });
const IDEA = { name: 'I', summary: 's', topic: ['home'], budget: 'free', duration: 'lt15', people: ['1'] };

describe('CategoryFileRepository', () => {
  it('writes one file per category and survives restart', async () => {
    const a = new CategoryFileRepository(registry, dir);
    await a.create(food('f1'));
    await a.create({ id: 'm1', categoryId: 'ideas-daily', status: 'published', fields: IDEA });
    await a.update('f1', { status: 'published' });
    const b = new CategoryFileRepository(registry, dir);
    expect((await b.list()).map((e) => [e.id, e.status]).sort()).toEqual([['f1', 'published'], ['m1', 'published']]);
    expect(JSON.parse(await readFile(join(dir, 'food.json'), 'utf8')).entries).toHaveLength(1);
    await b.delete('m1');
    expect(await new CategoryFileRepository(registry, dir).get('m1')).toBeNull();
  });
  it('rejects duplicate ids across categories, invalid data and tool categories', async () => {
    const r = new CategoryFileRepository(registry, dir);
    await r.create(food('x'));
    await expect(r.create({ id: 'x', categoryId: 'ideas-daily', fields: IDEA })).rejects.toThrow(DuplicateIdError);
    await expect(r.create({ id: 'y', categoryId: 'food', fields: { name: 'Y', spice: 'volcano' } })).rejects.toThrow(ValidationError);
    await expect(r.create({ id: 'z', categoryId: 'random-number', fields: {} })).rejects.toThrow(ValidationError);
  });
  it('reads the real data directory', async () => {
    const r = new CategoryFileRepository(registry, join(import.meta.dirname, '..', 'data'));
    expect((await r.list({ categoryId: 'ideas-daily' })).length).toBeGreaterThan(0);
  });
});

describe('import / export', () => {
  it('dry run validates without writing; then writes', async () => {
    const r = new CategoryFileRepository(registry, dir);
    const input = { entries: [food('a'), food('b'), { id: 'bad', categoryId: 'food', fields: {} }, food('a'), { id: 'Bad Id', categoryId: 'food' }] };
    const dry = await importEntries(registry, r, input, { mode: 'skip', dryRun: true });
    expect(dry.counts).toEqual({ create: 2, update: 0, skip: 0, error: 3 });
    expect(await r.list()).toHaveLength(0);
    const real = await importEntries(registry, r, input, { mode: 'skip', dryRun: false });
    expect(real.counts.create).toBe(2);
    expect((await r.list()).map((e) => e.status)).toEqual(['draft', 'draft']);
  });
  it('skip vs overwrite and category mismatch', async () => {
    const r = new CategoryFileRepository(registry, dir);
    await r.create(food('a', 'old'));
    expect((await importEntries(registry, r, [food('a', 'new')], { mode: 'skip', dryRun: false })).counts.skip).toBe(1);
    expect((await r.get('a'))!.fields.name).toBe('old');
    await importEntries(registry, r, [{ ...food('a', 'new'), status: 'published' }], { mode: 'overwrite', dryRun: false });
    expect((await r.get('a'))!).toMatchObject({ status: 'published', fields: { name: 'new' } });
    const mis = await importEntries(registry, r, [{ id: 'a', categoryId: 'ideas-daily', fields: IDEA }], { mode: 'overwrite', dryRun: true });
    expect(mis.items[0]!.action).toBe('error');
    await expect(importEntries(registry, r, { nope: 1 }, { mode: 'skip', dryRun: true })).rejects.toThrow(ValidationError);
  });
  it('export → import round trip', async () => {
    const r = new CategoryFileRepository(registry, dir);
    await r.create(food('a'));
    const file = await exportEntries(r, 'food');
    expect(file).toMatchObject({ version: 1, entries: [{ id: 'a' }] });
    const dir2 = await mkdtemp(join(tmpdir(), 'aum-p3b-'));
    const r2 = new CategoryFileRepository(registry, dir2);
    expect((await importEntries(registry, r2, JSON.parse(JSON.stringify(file)), { mode: 'skip', dryRun: false })).counts.create).toBe(1);
    await rm(dir2, { recursive: true, force: true });
  });
});
