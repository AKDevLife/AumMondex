import { describe, expect, it } from 'vitest';
import { InMemoryRepository } from '../../src/index.js';
import { createAppRegistry } from '../../src/categories/index.js';
import { createAdminApi } from './api.js';
import { checkLocalRequest } from './plugin.js';

const make = () => createAdminApi(createAppRegistry(), new InMemoryRepository(createAppRegistry()));

describe('admin API', () => {
  it('CRUD with proper status codes', async () => {
    const api = make();
    const body = { id: 'f1', categoryId: 'food', fields: { name: 'ข้าว' } };
    expect((await api({ method: 'POST', url: '/api/entries', body })).status).toBe(201);
    expect((await api({ method: 'POST', url: '/api/entries', body })).status).toBe(409);
    expect((await api({ method: 'POST', url: '/api/entries', body: { ...body, id: 'f2', fields: {} } })).status).toBe(422);
    expect((await api({ method: 'PUT', url: '/api/entries/f1', body: { status: 'published' } })).status).toBe(200);
    const list = await api({ method: 'GET', url: '/api/entries?categoryId=food&status=published' });
    expect(list.body).toHaveLength(1);
    expect((await api({ method: 'GET', url: '/api/entries?status=x' })).status).toBe(400);
    expect((await api({ method: 'DELETE', url: '/api/entries/f1' })).status).toBe(204);
    expect((await api({ method: 'GET', url: '/api/entries/f1' })).status).toBe(404);
    expect((await api({ method: 'PATCH', url: '/api/entries/f1' })).status).toBe(405);
    expect((await api({ method: 'GET', url: '/api/nope' })).status).toBe(404);
  });
  it('import defaults to dry run; export returns file', async () => {
    const api = make();
    const r = await api({ method: 'POST', url: '/api/import', body: [{ id: 'a', categoryId: 'food', fields: { name: 'A' } }] });
    expect((r.body as { dryRun: boolean }).dryRun).toBe(true);
    expect(((await api({ method: 'GET', url: '/api/export' })).body as { entries: unknown[] }).entries).toHaveLength(0);
    await api({ method: 'POST', url: '/api/import?dryRun=false', body: [{ id: 'a', categoryId: 'food', fields: { name: 'A' } }] });
    const ex = await api({ method: 'GET', url: '/api/export?categoryId=food' });
    expect((ex.body as { entries: unknown[] }).entries).toHaveLength(1);
    expect(ex.headers?.['content-disposition']).toContain('aummondex-food');
  });
});

describe('local-only guard', () => {
  const req = (over: { addr?: string; host?: string; origin?: string; header?: string | null } = {}) => ({
    method: 'POST', socket: { remoteAddress: over.addr ?? '127.0.0.1' },
    headers: { host: over.host ?? '127.0.0.1:5174', ...(over.origin ? { origin: over.origin } : {}), ...(over.header === null ? {} : { 'x-aummondex-admin': over.header ?? '1' }) },
  });
  it('allows loopback same-origin with header', () => {
    expect(checkLocalRequest(req(), 5174)).toBeNull();
    expect(checkLocalRequest(req({ host: 'localhost:5174', origin: 'http://localhost:5174', addr: '::1' }), 5174)).toBeNull();
  });
  it('blocks remote, rebinding hosts, cross-origin, missing header', () => {
    expect(checkLocalRequest(req({ addr: '192.168.1.5' }), 5174)).toMatch(/remote/);
    expect(checkLocalRequest(req({ host: 'evil.com:5174' }), 5174)).toMatch(/host/);
    expect(checkLocalRequest(req({ origin: 'http://evil.com' }), 5174)).toMatch(/origin/);
    expect(checkLocalRequest(req({ header: null }), 5174)).toMatch(/header/);
  });
});
