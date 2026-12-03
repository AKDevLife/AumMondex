import { describe, expect, it } from 'vitest';
import { LazyRepository, type EntryRepository } from '../src/index.js';

describe('LazyRepository', () => {
  it('loads once on first use, and retries after a failed load', async () => {
    let calls = 0;
    const real = { list: async () => [], get: async () => null } as unknown as EntryRepository;
    const repo = new LazyRepository(async () => { calls++; if (calls === 1) throw new Error('offline'); return real; });
    expect(calls).toBe(0);
    await expect(repo.list()).rejects.toThrow('offline');
    expect(await repo.list()).toEqual([]);
    expect(await repo.get('x')).toBeNull();
    expect(calls).toBe(2);
  });
});
