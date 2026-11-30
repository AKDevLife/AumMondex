import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import type { Entry } from '../domain/types.js';
import type { CategoryRegistry } from '../registry/CategoryRegistry.js';
import { BaseRepository } from './BaseRepository.js';

interface FileShape { version: 1; entries: Entry[] }

/** Persists entries to a JSON file with atomic writes (tmp + rename). */
export class LocalFileRepository extends BaseRepository {
  constructor(registry: CategoryRegistry, private readonly filePath: string, now?: () => Date) { super(registry, now); }

  protected async load(): Promise<Map<string, Entry>> {
    let raw: string;
    try { raw = await readFile(this.filePath, 'utf8'); }
    catch (e) { if ((e as NodeJS.ErrnoException).code === 'ENOENT') return new Map(); throw e; }
    const parsed = JSON.parse(raw) as FileShape;
    if (parsed?.version !== 1 || !Array.isArray(parsed.entries)) throw new Error(`Unsupported data file format: ${this.filePath}`);
    return new Map(parsed.entries.map((e) => [e.id, e]));
  }

  protected async save(entries: Map<string, Entry>): Promise<void> {
    await mkdir(dirname(this.filePath), { recursive: true });
    const tmp = `${this.filePath}.${process.pid}.tmp`;
    const body: FileShape = { version: 1, entries: [...entries.values()] };
    await writeFile(tmp, JSON.stringify(body, null, 2) + '\n', 'utf8');
    await rename(tmp, this.filePath);
  }
}
