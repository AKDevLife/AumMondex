import type { CategoryRegistry } from '../registry/CategoryRegistry.js';
import type { EntryRepository } from '../repository/EntryRepository.js';
import { importEntries, type ImportMode, type ImportReport } from '../services/importExport.js';
import type { FetchFn, ImportSource } from './types.js';
import { wikidataThaiDishes, wikidataThaiFilms } from './wikidata.js';

export const importSources: readonly ImportSource[] = [wikidataThaiFilms, wikidataThaiDishes];

export interface ImportJobResult { source: string; fetched: number; report: ImportReport }

/**
 * Fetch → map → validate → write through the repository (RLS applies).
 * Everything lands as DRAFT; default mode `skip` never overwrites entries a human already edited/published.
 */
export async function runImportJob(source: ImportSource, deps: {
  registry: CategoryRegistry; repo: EntryRepository; fetchFn: FetchFn; mode?: ImportMode; dryRun?: boolean;
}): Promise<ImportJobResult> {
  if (!deps.registry.has(source.categoryId)) throw new Error(`Unknown category for source ${source.id}`);
  const candidates = (await source.fetchEntries(deps.fetchFn))
    .filter((e) => e.categoryId === source.categoryId)
    .map((e) => ({ ...e, status: 'draft' as const }));
  const report = await importEntries(deps.registry, deps.repo, candidates, { mode: deps.mode ?? 'skip', dryRun: deps.dryRun ?? true });
  return { source: source.id, fetched: candidates.length, report };
}
