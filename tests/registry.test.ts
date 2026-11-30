import { describe, expect, it } from 'vitest';
import { CategoryRegistry, RegistryError, type CategoryDefinition } from '../src/index.js';
import { itemCategory } from './fixtures.js';

describe('CategoryRegistry', () => {
  it('registers and exposes schema/filters/display', () => {
    const r = new CategoryRegistry([itemCategory]);
    expect(r.list().map((c) => c.id)).toEqual(['item']);
    expect(r.filters('item')).toHaveLength(5);
    expect(r.get('item').display.titleField).toBe('name');
  });
  it('rejects duplicate category id', () => {
    expect(() => new CategoryRegistry([itemCategory, itemCategory])).toThrow(RegistryError);
  });
  it('rejects inconsistent definitions', () => {
    const bad: CategoryDefinition = { ...itemCategory, id: 'bad', filters: [{ id: 'x', label: 'x', kind: 'range', fields: ['name'] }] };
    expect(() => new CategoryRegistry([bad])).toThrow(/incompatible/);
    const bad2: CategoryDefinition = { ...itemCategory, id: 'bad2', display: { ...itemCategory.display, cardFields: ['nope'] } };
    expect(() => new CategoryRegistry([bad2])).toThrow(/unknown field "nope"/);
  });
  it('is immutable after registration', () => {
    const r = new CategoryRegistry([itemCategory]);
    expect(() => { (r.get('item') as { label: string }).label = 'x'; }).toThrow();
  });
  it('validates fields', () => {
    const r = new CategoryRegistry([itemCategory]);
    expect(r.validate('item', { name: 'A', rarity: 'rare' })).toEqual([]);
    const issues = r.validate('item', { rarity: 'legend', power: -1, tags: ['a', 'a'], tradable: 'yes', image: 'ftp://x', extra: 1 });
    expect(issues.map((i) => i.field).sort()).toEqual(['extra', 'image', 'name', 'power', 'rarity', 'tags', 'tradable']);
    expect(r.validate('ghost', {})[0]!.field).toBe('categoryId');
  });
});
