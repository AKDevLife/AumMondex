import type { Entry, EntryPatch, NewEntry } from '../domain/types.js';
import type { EntryQuery, EntryRepository } from './EntryRepository.js';

/** Defers loading the real repository (and its code/data) until the first call — keeps it off the initial page load. */
export class LazyRepository implements EntryRepository {
  private repo: Promise<EntryRepository> | null = null;
  constructor(private readonly load: () => Promise<EntryRepository>) {}
  private get r(): Promise<EntryRepository> {
    if (!this.repo) this.repo = this.load().catch((e) => { this.repo = null; throw e; }); // retry after a failed load
    return this.repo;
  }
  async list(q?: EntryQuery): Promise<Entry[]> { return (await this.r).list(q); }
  async get(id: string): Promise<Entry | null> { return (await this.r).get(id); }
  async create(input: NewEntry): Promise<Entry> { return (await this.r).create(input); }
  async update(id: string, patch: EntryPatch): Promise<Entry> { return (await this.r).update(id, patch); }
  async delete(id: string): Promise<void> { return (await this.r).delete(id); }
}
