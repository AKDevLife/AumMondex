import { describe, expect, it } from 'vitest';
import { InMemoryRepository, mapDishRows, mapFilmRows, runImportJob, type FetchFn, type ImportSource, type NewEntry } from '../src/index.js';
import { createAppRegistry } from '../src/categories/index.js';

const b = (o: Record<string, string>) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { value: v }]));
const W = 'http://www.wikidata.org/entity/';

describe('Wikidata mappers', () => {
  it('films: merges duplicate rows, maps genres, validates ranges', () => {
    const rows = [
      b({ f: `${W}Q100`, th: 'หนังเอ', year: '2020', dur: '120', genres: `${W}Q157443,${W}Q999` }),
      b({ f: `${W}Q100`, th: 'หนังเอ', year: '2019', dur: '95', genres: `${W}Q1054574` }),
      b({ f: `${W}Q200`, th: 'หนังบี', year: '1800', dur: '9999' }),
    ];
    const out = mapFilmRows(rows);
    expect(out).toEqual([
      { id: 'wd-q100', categoryId: 'movie', fields: { name: 'หนังเอ', language: 'th', year: 2019, duration: 120, genre: ['comedy', 'romance'] } },
      { id: 'wd-q200', categoryId: 'movie', fields: { name: 'หนังบี', language: 'th' } },
    ]);
    const reg = createAppRegistry();
    for (const e of out) expect(reg.validate('movie', e.fields)).toEqual([]);
  });
  it('dishes: dedupe + valid food entries', () => {
    const out = mapDishRows([b({ x: `${W}Q5`, th: 'ผัดไทย' }), b({ x: `${W}Q5`, th: 'ผัดไทย' }), b({ th: 'no id' })]);
    expect(out).toEqual([{ id: 'wd-q5', categoryId: 'food', fields: { name: 'ผัดไทย', cuisine: 'thai' } }]);
    expect(createAppRegistry().validate('food', out[0]!.fields)).toEqual([]);
  });
});

describe('runImportJob', () => {
  const src: ImportSource = {
    id: 'test', label: 't', categoryId: 'food', license: 'CC0',
    fetchEntries: async (): Promise<NewEntry[]> => [
      { id: 'wd-q1', categoryId: 'food', status: 'published', fields: { name: 'A', cuisine: 'thai' } },
      { id: 'wd-q2', categoryId: 'food', fields: { name: '' } },
      { id: 'wd-q3', categoryId: 'movie', fields: { name: 'wrong category' } },
    ],
  };
  const fetchFn: FetchFn = async () => { throw new Error('unused'); };

  it('dry run by default; writes drafts only; idempotent; never overwrites human edits in skip mode', async () => {
    const registry = createAppRegistry();
    const repo = new InMemoryRepository(registry);
    const dry = await runImportJob(src, { registry, repo, fetchFn });
    expect(dry.fetched).toBe(2);
    expect(dry.report.counts).toMatchObject({ create: 1, error: 1 });
    expect(await repo.list()).toHaveLength(0);

    await runImportJob(src, { registry, repo, fetchFn, dryRun: false });
    expect((await repo.get('wd-q1'))!.status).toBe('draft'); // forced draft
    await repo.update('wd-q1', { status: 'published', fields: { name: 'A (edited)', cuisine: 'thai', spice: 'hot' } });
    const again = await runImportJob(src, { registry, repo, fetchFn, dryRun: false });
    expect(again.report.counts).toMatchObject({ create: 0, skip: 1 });
    expect(await repo.get('wd-q1')).toMatchObject({ status: 'published', fields: { name: 'A (edited)' } });
  });
});
