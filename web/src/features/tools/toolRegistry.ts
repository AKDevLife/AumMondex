import type { ComponentType } from 'react';
import { NumberRandomizer } from './NumberRandomizer';

/** Extension point: tool categories (kind: 'tool') resolve their UI by `toolId`. */
export const toolRegistry: Readonly<Record<string, ComponentType>> = {
  'number-randomizer': NumberRandomizer,
};
