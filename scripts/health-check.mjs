// Production health check (no deps). Exit 1 on any failure → failed GitHub Actions run → email to the owner.
// Env: SITE_URL, ADMIN_URL (defaults = production), VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY (publishable only),
//      MIN_ENTRIES (default 100), MAX_MS (default 5000)
import { existsSync, readFileSync } from 'node:fs';

const env = { ...process.env };
if (existsSync('.env.local')) for (const l of readFileSync('.env.local', 'utf8').split('\n')) { const m = l.match(/^(\w+)=(.*)$/); if (m && !env[m[1]]) env[m[1]] = m[2]; }
const SITE = env.SITE_URL || 'https://aum-mon-dex.vercel.app';
const ADMIN = env.ADMIN_URL || 'https://aum-mon-dex-admin.vercel.app';
const MIN = Number(env.MIN_ENTRIES || 100), MAX_MS = Number(env.MAX_MS || 5000);
const results = [];

async function check(name, fn) {
  const t = Date.now();
  try {
    const info = await fn();
    const ms = Date.now() - t;
    if (ms > MAX_MS) throw new Error(`slow: ${ms} ms > ${MAX_MS}`);
    results.push({ name, ok: true, info: `${info ?? ''} (${ms} ms)`.trim() });
  } catch (e) { results.push({ name, ok: false, info: e.message }); }
}
async function get(url, headers = {}) {
  const r = await fetch(url, { headers, signal: AbortSignal.timeout(15000), redirect: 'follow' });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r;
}
const needHeaders = (r) => {
  for (const h of ['content-security-policy', 'strict-transport-security', 'x-content-type-options', 'x-frame-options'])
    if (!r.headers.get(h)) throw new Error(`missing header ${h}`);
};

await check('public site', async () => { const r = await get(`${SITE}/`); needHeaders(r); const html = await r.text(); if (!/<script[^>]+type="module"/.test(html)) throw new Error('app script missing'); return 'HTTP 200 + security headers'; });
await check('public deep link', async () => { await get(`${SITE}/food`); return 'HTTP 200'; });
// SEO pages: each route serves its own <title> (build-time HTML via cleanUrls), not the generic shell.
await check('per-page titles', async () => {
  for (const path of ['food', 'time-zone', 'calc-vat']) {
    const t = ((await (await get(`${SITE}/${path}`)).text()).match(/<title>([^<]*)<\/title>/) || [])[1] || '';
    if (!t.includes('|')) throw new Error(`/${path} title "${t}" is not page-specific`);
  }
  const og = ((await (await get(`${SITE}/time-zone`)).text()).match(/og:image" content="([^"]+)"/) || [])[1];
  if (!og) throw new Error('og:image missing');
  const img = await get(og);
  if (!/image\//.test(img.headers.get('content-type') || '')) throw new Error(`og:image not an image: ${og}`);
  return '3 pages + og:image';
});
// Unknown paths must fall back to the app shell (its own "not found" view), not the host's 404 page.
await check('SPA fallback', async () => {
  const r = await fetch(`${SITE}/__health-${Date.now()}`, { signal: AbortSignal.timeout(15000) });
  if (r.status !== 200) throw new Error(`HTTP ${r.status}`);
  if (!/<div id="root">/.test(await r.text())) throw new Error('not the app shell');
  return 'app shell';
});
await check('PWA files', async () => {
  const sw = await get(`${SITE}/sw.js`);
  if (!/no-cache/.test(sw.headers.get('cache-control') || '')) throw new Error('sw.js must be served with Cache-Control: no-cache');
  if (!(await get(`${SITE}/manifest.webmanifest`)).ok) throw new Error('manifest');
  return 'sw.js + manifest';
});
await check('sitemap', async () => { const n = ((await (await get(`${SITE}/sitemap.xml`)).text()).match(/<loc>/g) || []).length; if (n < 10) throw new Error(`only ${n} URLs`); return `${n} URLs`; });
await check('admin site', async () => { const r = await get(`${ADMIN}/`); needHeaders(r); return 'HTTP 200 + security headers'; });
if (env.VITE_SUPABASE_URL && env.VITE_SUPABASE_PUBLISHABLE_KEY) {
  await check('supabase published entries', async () => {
    const r = await get(`${env.VITE_SUPABASE_URL}/rest/v1/entries?select=id&status=eq.published&limit=1`,
      { apikey: env.VITE_SUPABASE_PUBLISHABLE_KEY, Prefer: 'count=exact' });
    const total = Number((r.headers.get('content-range') || '').split('/')[1]);
    if (!(total >= MIN)) throw new Error(`published entries ${total} < ${MIN}`);
    return `${total} published`;
  });
  await check('supabase hides drafts from anon', async () => {
    const r = await get(`${env.VITE_SUPABASE_URL}/rest/v1/entries?select=id&status=eq.draft&limit=1`, { apikey: env.VITE_SUPABASE_PUBLISHABLE_KEY });
    const rows = await r.json(); if (rows.length) throw new Error('anon can read drafts (RLS!)'); return '0 drafts visible';
  });
} else results.push({ name: 'supabase', ok: false, info: 'missing VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY' });

for (const r of results) console.log(`${r.ok ? '✅' : '❌'} ${r.name}: ${r.info}`);
const bad = results.filter((r) => !r.ok).length;
console.log(bad ? `HEALTH: ${bad} FAILED` : 'HEALTH: ALL OK');
process.exit(bad ? 1 : 0);
