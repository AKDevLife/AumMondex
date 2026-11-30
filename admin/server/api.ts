import {
  DuplicateIdError, NotFoundError, ValidationError, exportEntries, importEntries,
  type CategoryRegistry, type EntryRepository, type EntryStatus,
} from '../../src/index.js';

export interface ApiRequest { method: string; url: string; body?: unknown }
export interface ApiResponse { status: number; body: unknown; headers?: Record<string, string> }

const STATUSES = new Set<EntryStatus>(['draft', 'published']);

/** Framework-free admin API over the shared registry + repository (same validation as everywhere). */
export function createAdminApi(registry: CategoryRegistry, repo: EntryRepository) {
  const routes: { method: string; re: RegExp; run: (m: RegExpMatchArray, q: URLSearchParams, body: unknown) => Promise<ApiResponse> }[] = [
    { method: 'GET', re: /^\/api\/entries$/, run: async (_m, q) => {
      const status = q.get('status') as EntryStatus | null;
      if (status && !STATUSES.has(status)) return { status: 400, body: { error: 'invalid status' } };
      return { status: 200, body: await repo.list({ categoryId: q.get('categoryId') ?? undefined, status: status ?? undefined }) };
    } },
    { method: 'GET', re: /^\/api\/entries\/([^/]+)$/, run: async (m) => {
      const e = await repo.get(decodeURIComponent(m[1]!));
      return e ? { status: 200, body: e } : { status: 404, body: { error: 'not found' } };
    } },
    { method: 'POST', re: /^\/api\/entries$/, run: async (_m, _q, b) => {
      const { id, categoryId, status, fields } = (b ?? {}) as Record<string, unknown>;
      return { status: 201, body: await repo.create({ id: id as string, categoryId: categoryId as string, status: status as EntryStatus, fields: fields as never }) };
    } },
    { method: 'PUT', re: /^\/api\/entries\/([^/]+)$/, run: async (m, _q, b) => {
      const { status, fields } = (b ?? {}) as Record<string, unknown>;
      return { status: 200, body: await repo.update(decodeURIComponent(m[1]!), { status: status as EntryStatus | undefined, fields: fields as never }) };
    } },
    { method: 'DELETE', re: /^\/api\/entries\/([^/]+)$/, run: async (m) => {
      await repo.delete(decodeURIComponent(m[1]!));
      return { status: 204, body: null };
    } },
    { method: 'GET', re: /^\/api\/export$/, run: async (_m, q) => {
      const cat = q.get('categoryId') ?? undefined;
      const file = await exportEntries(repo, cat);
      const name = `aummondex-${cat ?? 'all'}-${file.exportedAt.slice(0, 10)}.json`;
      return { status: 200, body: file, headers: { 'content-disposition': `attachment; filename="${name}"` } };
    } },
    { method: 'POST', re: /^\/api\/import$/, run: async (_m, q, b) => {
      const mode = q.get('mode') === 'overwrite' ? 'overwrite' : 'skip';
      const dryRun = q.get('dryRun') !== 'false';
      return { status: 200, body: await importEntries(registry, repo, b, { mode, dryRun }) };
    } },
  ];

  return async function handle(req: ApiRequest): Promise<ApiResponse> {
    const url = new URL(req.url, 'http://local');
    const matching = routes.filter((r) => r.re.test(url.pathname));
    if (!matching.length) return { status: 404, body: { error: 'not found' } };
    const route = matching.find((r) => r.method === req.method);
    if (!route) return { status: 405, body: { error: 'method not allowed' } };
    try {
      return await route.run(url.pathname.match(route.re)!, url.searchParams, req.body);
    } catch (e) {
      if (e instanceof ValidationError) return { status: 422, body: { error: 'validation', issues: e.issues } };
      if (e instanceof DuplicateIdError) return { status: 409, body: { error: 'duplicate', message: e.message } };
      if (e instanceof NotFoundError) return { status: 404, body: { error: 'not found', message: e.message } };
      return { status: 500, body: { error: 'internal', message: (e as Error).message } };
    }
  };
}
