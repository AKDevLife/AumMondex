import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createAppRegistry } from '../src/categories/index.js';

const files = (dir: string): string[] => readdirSync(dir).flatMap((f) => {
  const p = join(dir, f);
  return statSync(p).isDirectory() ? files(p) : /\.(ts|tsx)$/.test(f) && !/\.test\./.test(f) ? [p] : [];
});

describe('Phase 4 — data architecture & licensing', () => {
  it('public app code makes no third-party network calls (only the Supabase client)', () => {
    const hits = [...files('src'), ...files('web/src')].filter((f) => !f.endsWith('SupabaseRepository.ts') && !f.endsWith('createAppData.ts'))
      .flatMap((f) => (readFileSync(f, 'utf8').match(/\bfetch\s*\(|XMLHttpRequest|navigator\.sendBeacon|new WebSocket|https?:\/\/[^\s'"`)]+/g) ?? []).map((m) => `${f}: ${m}`));
    expect(hits).toEqual([]);
  });
  it('every data file belongs to a registered catalog and is self-authored (or documented)', () => {
    const registry = createAppRegistry();
    const documented = readFileSync('docs/DATA_SOURCES.md', 'utf8');
    for (const f of readdirSync('data').filter((x) => x.endsWith('.json'))) {
      const { entries } = JSON.parse(readFileSync(join('data', f), 'utf8'));
      expect(documented, `${f} missing from DATA_SOURCES.md`).toContain(`data/${f}`);
      for (const e of entries) {
        expect(registry.get(e.categoryId).kind ?? 'catalog').toBe('catalog');
        expect(registry.validate(e.categoryId, e.fields)).toEqual([]);
      }
    }
  });
});
