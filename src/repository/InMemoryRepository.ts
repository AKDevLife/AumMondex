import type { Entry } from '../domain/types.js';
import { BaseRepository } from './BaseRepository.js';

/** Non-persistent implementation, useful for tests and previews. */
export class InMemoryRepository extends BaseRepository {
  private data = new Map<string, Entry>();
  protected async load() { return new Map(structuredClone([...this.data])); }
  protected async save(m: Map<string, Entry>) { this.data = new Map(structuredClone([...m])); }
}
