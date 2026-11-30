import type { CategoryDefinition } from '../src/index.js';

/** Test-only category. Real categories are registered by the app, not core. */
export const itemCategory: CategoryDefinition = {
  id: 'item', label: 'Item',
  fields: [
    { key: 'name', label: 'Name', type: 'string', required: true, min: 1, max: 100 },
    { key: 'rarity', label: 'Rarity', type: 'enum', options: ['common', 'rare', 'epic'], required: true },
    { key: 'power', label: 'Power', type: 'number', min: 0, max: 999 },
    { key: 'tags', label: 'Tags', type: 'tags' },
    { key: 'tradable', label: 'Tradable', type: 'boolean' },
    { key: 'image', label: 'Image', type: 'url' },
  ],
  filters: [
    { id: 'q', label: 'Search', kind: 'search', fields: ['name', 'tags'] },
    { id: 'rarity', label: 'Rarity', kind: 'select', fields: ['rarity'] },
    { id: 'tags', label: 'Tags', kind: 'multiselect', fields: ['tags'] },
    { id: 'power', label: 'Power', kind: 'range', fields: ['power'] },
    { id: 'tradable', label: 'Tradable', kind: 'boolean', fields: ['tradable'] },
  ],
  display: { titleField: 'name', imageField: 'image', cardFields: ['rarity', 'power'], detailFields: ['rarity', 'power', 'tags', 'tradable'],
    compareFields: ['rarity', 'power', 'tradable'], defaultSort: { field: 'name', direction: 'asc' } },
};
