import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createCatalogRegistry } from '../src/categories/catalog.js';
import { createAppRegistry } from '../src/categories/index.js';

describe('catalog registry (Admin)', () => {
  const app = createAppRegistry();
  const catalog = createCatalogRegistry();
  const catalogIds = (r: typeof app) => r.list().filter((c) => (c.kind ?? 'catalog') === 'catalog').map((c) => c.id).sort();

  it('has exactly the app\'s data-backed categories', () => {
    expect(catalogIds(catalog)).toEqual(catalogIds(app));
  });

  it('uses the same definitions as the app (schema, fields, validation)', () => {
    for (const id of catalogIds(catalog)) {
      const { featured: _f, order: _o, parent: _q, ...appDef } = app.get(id); // order/parent = app display only
      const { featured: _g, order: _p, parent: _r, ...catDef } = catalog.get(id);
      expect(catDef).toEqual(appDef);
    }
  });

  it('pulls in no calculator/tool code', () => {
    const files = ['catalog', 'fitness', 'food', 'ideas', 'helpers'].map((f) => readFileSync(new URL(`../src/categories/${f}.ts`, import.meta.url), 'utf8'));
    for (const src of files) expect(src).not.toMatch(/calculators|randomNumber|\.\/text|\.\/time|\.\/health\.js/);
  });
});
