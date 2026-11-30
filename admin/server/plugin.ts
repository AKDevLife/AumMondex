import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Plugin } from 'vite';
import type { ApiRequest, ApiResponse } from './api.js';

const LOOPBACK = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);
const MAX_BODY = 5 * 1024 * 1024;
export const ADMIN_HEADER = 'x-aummondex-admin';

/** Local-only guard: loopback socket, loopback Host (anti DNS-rebinding), same-origin, custom header (anti-CSRF). */
export function checkLocalRequest(req: Pick<IncomingMessage, 'method' | 'headers'> & { socket: { remoteAddress?: string } }, port: number): string | null {
  if (!LOOPBACK.has(req.socket.remoteAddress ?? '')) return 'remote address not allowed';
  const allowedHosts = [`127.0.0.1:${port}`, `localhost:${port}`];
  if (!allowedHosts.includes(req.headers.host ?? '')) return 'host not allowed';
  const origin = req.headers.origin;
  if (origin && !allowedHosts.map((h) => `http://${h}`).includes(origin)) return 'origin not allowed';
  if (req.headers[ADMIN_HEADER] !== '1') return 'missing admin header';
  return null;
}

function readBody(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => { size += c.length; if (size > MAX_BODY) { reject(new Error('payload too large')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => {
      if (!chunks.length) return resolve(undefined);
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); } catch { reject(new Error('invalid JSON')); }
    });
    req.on('error', reject);
  });
}

function send(res: ServerResponse, r: ApiResponse) {
  res.statusCode = r.status;
  res.setHeader('cache-control', 'no-store');
  for (const [k, v] of Object.entries(r.headers ?? {})) res.setHeader(k, v);
  if (r.status === 204) return res.end();
  res.setHeader('content-type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(r.body));
}

/** Mounts the admin API on the Vite dev server only (`configureServer`; never part of any build). */
export function adminApiPlugin(handle: (r: ApiRequest) => Promise<ApiResponse>, port: number): Plugin {
  return {
    name: 'aummondex-admin-api',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/api', async (req, res) => {
        const denied = checkLocalRequest(req, port);
        if (denied) return send(res, { status: 403, body: { error: denied } });
        let body: unknown;
        try { body = ['POST', 'PUT'].includes(req.method ?? '') ? await readBody(req) : undefined; }
        catch (e) { return send(res, { status: 400, body: { error: (e as Error).message } }); }
        send(res, await handle({ method: req.method ?? 'GET', url: `/api${req.url ?? ''}`, body }));
      });
    },
  };
}
