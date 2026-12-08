import type { CategoryDefinition } from '../domain/types.js';

/** Builders for section/tool categories. No calculator imports, so catalog-only bundles stay small. */
const EMPTY = { fields: [], filters: [], display: { titleField: '', cardFields: [], detailFields: [], compareFields: [] } } as const;
export const section = (id: string, label: string, icon: string, description: string, order: number, parent?: string): CategoryDefinition =>
  ({ id, label, icon, description, order, kind: 'section', ...(parent ? { parent } : {}), ...EMPTY });
export const tool = (id: string, label: string, icon: string, description: string, order: number, parent: string | undefined, toolId: string): CategoryDefinition =>
  ({ id, label, icon, description, order, kind: 'tool', toolId, ...(parent ? { parent } : {}), ...EMPTY });
