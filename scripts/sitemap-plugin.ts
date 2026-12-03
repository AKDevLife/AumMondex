import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import type { Plugin, ResolvedConfig } from 'vite';
import { appCategories } from '../src/categories/index.js';

const SITE_NAME = 'AumMondex';
export const HOME_DESCRIPTION = 'รวมเครื่องมือเล็ก ๆ สำหรับชีวิตประจำวัน: เครื่องคำนวณ สุ่ม จับเวลา สุขภาพ ไอเดียกิจกรรม — ใช้ได้ทันที ไม่ต้องสมัคร';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Per-page <head>: title, description, canonical, Open Graph / Twitter (share previews + search). */
export function pageHead(site: string, path: string, title: string | null, description: string): string {
  const full = title ? `${title} | ${SITE_NAME}` : `${SITE_NAME} — เครื่องมือใช้ง่ายในชีวิตประจำวัน`;
  const url = `${site}/${path}`;
  return [
    `<title>${esc(full)}</title>`,
    `<meta name="description" content="${esc(description)}" />`,
    `<link rel="canonical" href="${esc(url)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="${SITE_NAME}" />`,
    `<meta property="og:locale" content="th_TH" />`,
    `<meta property="og:title" content="${esc(full)}" />`,
    `<meta property="og:description" content="${esc(description)}" />`,
    `<meta property="og:url" content="${esc(url)}" />`,
    `<meta property="og:image" content="${esc(`${site}/og/${path || 'home'}.jpg`)}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="${esc(full)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
  ].join('\n    ');
}

/**
 * Build-time SEO from the Category Registry: sitemap.xml, robots.txt, and one static HTML per route
 * (`<id>.html`, served at `/<id>` via Vercel cleanUrls) with its own head. Same app shell — the SPA takes over.
 */
export function sitemapPlugin(site = process.env.SITE_URL ?? 'https://aum-mon-dex.vercel.app'): Plugin {
  let config: ResolvedConfig;
  return {
    name: 'aummondex-sitemap',
    apply: 'build',
    configResolved(c) { config = c; },
    generateBundle() {
      const urls = ['', ...appCategories.map((c) => c.id)].map((p) => `  <url><loc>${site}/${p}</loc></url>`).join('\n');
      this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n` });
      this.emitFile({ type: 'asset', fileName: 'manifest.webmanifest', source: JSON.stringify(MANIFEST, null, 2) });
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: `User-agent: *\nAllow: /\nSitemap: ${site}/sitemap.xml\n` });
    },
    writeBundle() {
      const out = resolve(config.root, config.build.outDir);
      const shell = readFileSync(join(out, 'index.html'), 'utf8');
      const HEAD = /<title>[\s\S]*?<\/title>|<meta name="description"[^>]*>/g;
      const withHead = (head: string) => shell.replace(HEAD, '').replace('<meta name="theme-color"', `${head}\n    <meta name="theme-color"`);
      writeFileSync(join(out, 'index.html'), withHead(pageHead(site, '', null, HOME_DESCRIPTION)));
      for (const c of appCategories) {
        writeFileSync(join(out, `${c.id}.html`), withHead(pageHead(site, c.id, c.label, c.description ?? `${c.label} — ${HOME_DESCRIPTION}`)));
      }
      // Offline: precache the app shell + hashed assets + icons; the SW's version changes whenever they do.
      const walk = (d: string): string[] => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
      const precache = ['/', ...walk(out).map((f) => `/${relative(out, f).split('\\').join('/')}`)
        .filter((u) => /^\/(assets|icons)\//.test(u) || u === '/manifest.webmanifest')].sort();
      const version = createHash('sha256').update(precache.join('\n') + readFileSync(join(out, 'index.html'))).digest('hex').slice(0, 12);
      writeFileSync(join(out, 'sw.js'), serviceWorker(version, precache, dataOrigin(process.env.VITE_SUPABASE_URL)));
    },
  };
}

const MANIFEST = {
  name: 'AumMondex — เครื่องมือใช้ง่ายในชีวิตประจำวัน', short_name: 'AumMondex', lang: 'th', dir: 'ltr',
  description: HOME_DESCRIPTION, start_url: '/', scope: '/', display: 'standalone', background_color: '#F8FAFC', theme_color: '#1E3A8A',
  icons: [
    { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
    { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    { src: '/icons/icon.svg', sizes: 'any', type: 'image/svg+xml' },
  ],
};

const dataOrigin = (url: string | undefined) => { try { return url ? new URL(url).origin : null; } catch { return null; } };

/**
 * Minimal service worker: cache-first for hashed assets, network-first for pages (offline → cached shell).
 * Optional `data`: public catalog reads (GET <origin>/rest/v1/entries…) are network-first with the last good copy kept
 * for offline use. Nothing the user types is cached; writes and other hosts pass through untouched.
 */
export function serviceWorker(version: string, precache: readonly string[], data: string | null = null): string {
  return `// Generated at build — do not edit.
const CACHE = 'aummondex-${version}';
const DATA_CACHE = 'aummondex-data-v1';
const DATA_ORIGIN = ${JSON.stringify(data)};
const PRECACHE = ${JSON.stringify(precache)};
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('aummondex-') && k !== CACHE && k !== DATA_CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;
  if (DATA_ORIGIN && url.origin === DATA_ORIGIN && url.pathname === '/rest/v1/entries') {
    e.respondWith(fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(DATA_CACHE).then((c) => c.put(req.url, copy)); }
      return res;
    }).catch(() => caches.open(DATA_CACHE).then((c) => c.match(req.url)).then((r) => r || Response.error())));
    return;
  }
  if (url.origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).catch(() => caches.match('/', { cacheName: CACHE, ignoreVary: true }).then((r) => r || Response.error())));
    return;
  }
  e.respondWith(caches.match(req, { cacheName: CACHE, ignoreVary: true, ignoreSearch: false }).then((hit) => hit || fetch(req)));
});
`;
}
