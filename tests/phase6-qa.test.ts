import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createAppRegistry } from '../src/categories/index.js';
import { calculators, applyFilters, pickRandom, type Entry } from '../src/index.js';

const entries: Entry[] = readdirSync('data').filter((f) => f.endsWith('.json'))
  .flatMap((f) => JSON.parse(readFileSync(join('data', f), 'utf8')).entries);
const registry = createAppRegistry();

describe('Phase 6 QA — data quality', () => {
  it('entry ids are globally unique', () => {
    const ids = entries.map((e) => e.id);
    expect(ids.length).toBe(new Set(ids).size);
  });
  it('no duplicate names within a category', () => {
    const seen = new Set<string>(), dups: string[] = [];
    for (const e of entries) { const k = `${e.categoryId}|${String(e.fields.name).trim()}`; if (seen.has(k)) dups.push(k); seen.add(k); }
    expect(dups).toEqual([]);
  });
  it('every published catalog has data; every tool resolves to a spec', () => {
    for (const c of registry.list()) {
      if ((c.kind ?? 'catalog') === 'catalog') expect(entries.some((e) => e.categoryId === c.id && e.status === 'published'), c.id).toBe(true);
      if (c.kind === 'tool' && c.toolId?.startsWith('calc:')) expect(calculators.some((s) => `calc:${s.id}` === c.toolId), c.id).toBe(true);
    }
  });
  it('category ids are unique, URL-safe, and every parent is a section', () => {
    const ids = registry.list().map((c) => c.id);
    expect(ids.length).toBe(new Set(ids).size);
    for (const c of registry.list()) {
      expect(c.id).toMatch(/^[a-z0-9-]+$/);
      if (c.parent) expect(registry.get(c.parent).kind).toBe('section');
    }
  });
});

describe('Phase 6 QA — random never violates filters', () => {
  for (const c of registry.list().filter((x) => (x.kind ?? 'catalog') === 'catalog')) {
    it(c.id, () => {
      const list = entries.filter((e) => e.categoryId === c.id && e.status === 'published');
      for (const f of c.filters.filter((x) => x.kind === 'multiselect')) {
        const field = c.fields.find((x) => x.key === f.fields[0])!;
        for (const opt of field.options ?? []) {
          const hits = applyFilters(c, list, { [f.id]: { kind: 'multiselect', values: [opt] } });
          for (let i = 0; i < 20 && hits.length; i++) {
            const p = pickRandom(hits)!;
            const v = p.fields[field.key];
            expect(Array.isArray(v) ? v.includes(opt) : v === opt).toBe(true);
          }
        }
      }
    });
  }
});
