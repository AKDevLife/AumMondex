// Cloudflare Pages config: writes `_headers` and `_redirects` into a build output,
// generated from deploy/<site>/vercel.json so both hosts share one source of truth.
// Usage: node scripts/cf-pages-config.mjs <web|admin> <outDir>
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [site, outDir] = process.argv.slice(2);
if (!site || !outDir) { console.error('usage: cf-pages-config.mjs <web|admin> <outDir>'); process.exit(2); }
const cfg = JSON.parse(readFileSync(new URL(`../deploy/${site}/vercel.json`, import.meta.url), 'utf8'));

/** Vercel `/(.*)` → Cloudflare `/*`. Only the patterns we use are supported. */
const path = (src) => {
  const p = src.replace('(.*)', '*');
  if (/[()]/.test(p)) throw new Error(`unsupported pattern: ${src}`);
  return p;
};

// _headers: Cloudflare applies every matching rule; a later rule must detach (`! Name`)
// a header set by `/*` or the values get joined (e.g. two Cache-Control values).
const seen = new Set();
const headers = cfg.headers.map(({ source, headers: hs }) => {
  const lines = [path(source)];
  for (const { key, value } of hs) {
    if (seen.has(key.toLowerCase()) && source !== '/(.*)') lines.push(`  ! ${key}`);
    lines.push(`  ${key}: ${value}`);
  }
  if (source === '/(.*)') hs.forEach((h) => seen.add(h.key.toLowerCase()));
  return lines.join('\n');
}).join('\n\n');

// _redirects. The public site's catch-all rewrite is left out on purpose: with no
// top-level 404.html, Pages serves index.html for unknown paths (SPA mode) while
// real files (/calc-age → calc-age.html) still win.
const redirects = [
  // Absolute destinations are Vercel → Cloudflare moves; never emit them here (would loop).
  ...(cfg.redirects ?? []).filter((r) => !/^https?:/.test(r.destination)).map((r) => `${path(r.source)} ${r.destination} ${r.permanent ? 301 : 302}`),
  ...(cfg.rewrites ?? []).filter((r) => r.source !== '/(.*)')
    .map((r) => `${path(r.source)} ${r.destination.replace(/\.html$/, '')} 200`),
];

writeFileSync(join(outDir, '_headers'), headers + '\n');
writeFileSync(join(outDir, '_redirects'), redirects.join('\n') + '\n');
console.log(`cf-pages-config: ${site} → ${outDir} (${cfg.headers.length} header rules, ${redirects.length} redirects)`);
