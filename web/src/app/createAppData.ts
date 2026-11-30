import { StaticRepository, type Entry } from '@core';
import { createAppRegistry } from '@core/categories/index';
import type { AppData } from './DataContext';

/** Auto-discovers every data/*.json (LocalFileRepository format v1). New category = new file. */
const files = import.meta.glob<{ version: number; entries: Entry[] }>('../../../data/*.json', { eager: true, import: 'default' });

export function createAppData(): AppData {
  const registry = createAppRegistry();
  const entries = Object.values(files).flatMap((f) => {
    if (f.version !== 1 || !Array.isArray(f.entries)) throw new Error('Unsupported data file format');
    return f.entries;
  });
  return { registry, repository: new StaticRepository(registry, entries) };
}
