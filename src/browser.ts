/** Browser-safe public API: everything except Node-only implementations (LocalFileRepository). */
export * from './domain/types.js';
export * from './domain/errors.js';
export * from './registry/CategoryRegistry.js';
export { validateFields, validateCategoryDefinition, isValidId } from './registry/validation.js';
export type { EntryRepository, EntryQuery } from './repository/EntryRepository.js';
export { BaseRepository } from './repository/BaseRepository.js';
export { InMemoryRepository } from './repository/InMemoryRepository.js';
export { StaticRepository, ReadOnlyRepositoryError } from './repository/StaticRepository.js';
export * from './services/filtering.js';
export * from './services/comparison.js';
export * from './services/random.js';
export * from './services/numberRandomizer.js';
export * from './services/timer.js';
export * from './services/importExport.js';
export { SupabaseRepository, mapSupabaseError } from './repository/SupabaseRepository.js';
export * from './services/categorySearch.js';
export * from './services/personal.js';
export * from './calculators/index.js';
