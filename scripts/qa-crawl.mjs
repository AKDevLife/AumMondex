// Full QA crawl of the built site: every sitemap route × mobile/desktop.
// Checks: renders an h1 (not the 404 page), no console/page errors, no horizontal overflow,
// no requests to third-party hosts, every in-page link resolves, and each page's main buttons work.
// Usage: npm run build && npx vite preview --port 4173 & node scripts/qa-crawl.mjs [url]
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium, devices } = createRequire(import.meta.url)('playwright');

const base = (process.argv[2] ?? 'http://localhost:4173/').replace(/\/$/, '');
const routes = [...readFileSync('dist/web/sitemap.xml', 'utf8').matchAll(/<loc>https?:\/\/[^/]+\/([^<]*)<\/loc>/g)].map((m) => m[1]);
const STATIC_PAGES = ['privacy', 'terms', 'vip', 'categories', 'favorites', 'more', 'settings']; // app pages outside the sitemap (useRoute)
const allowedHosts = new Set([new URL(base).host]);
// The app's own backend (production talks to Supabase: entries, VIP promotion/pack) is first-party: allow exactly the
// hosts the site's CSP `connect-src` allows (deploy/web/vercel.json — the same source the Cloudflare headers come from).
const csp = JSON.parse(readFileSync('deploy/web/vercel.json', 'utf8')).headers.flatMap((h) => h.headers).find((h) => h.key === 'Content-Security-Policy').value;
for (const src of csp.match(/connect-src ([^;]+)/)[1].split(/\s+/)) if (/^https:\/\//.test(src)) allowedHosts.add(new URL(src).host);
let failed = 0, checked = 0;
const fail = (m) => { failed++; console.log('  ✗', m); };

const browser = await chromium.launch();
for (const [name, opts] of [['desktop', { viewport: { width: 1366, height: 900 } }], ['mobile', devices['iPhone 13']]]) {
  console.log(`[${name}] ${routes.length} routes`);
  const ctx = await browser.newContext(opts);
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('request', (r) => { const h = new URL(r.url()).host; if (r.url().startsWith('http') && !allowedHosts.has(h)) fail(`third-party request: ${r.url()}`); });
  const links = new Set();
  for (const r of routes) {
    errors.length = 0;
    await page.goto(`${base}/${r}`);
    await page.waitForSelector('h1');
    const h1 = await page.locator('h1').first().textContent();
    if (/ไม่พบหน้านี้|เกิดข้อผิดพลาด/.test(h1 ?? '')) fail(`${r}: ${h1}`);
    if (await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth) > 0) fail(`${r}: horizontal overflow`);
    for (const href of await page.locator('main a[href^="/"]').evaluateAll((as) => as.map((a) => a.getAttribute('href')))) links.add(href);
    // exercise the page's primary controls
    const pick = page.getByRole('button', { name: 'สุ่มเลือกให้ 1 อย่าง' });
    if (await pick.count()) {
      await pick.click(); await page.getByRole('dialog').waitFor();
      if (!(await page.getByRole('dialog').locator('h2, h3').first().textContent())?.trim()) fail(`${r}: empty pick result`);
      await page.keyboard.press('Escape');
    }
    const calc = page.getByRole('button', { name: 'คำนวณ', exact: true });
    if (await calc.count()) {
      await calc.click(); // empty submit → validation or result, never a crash
      const clear = page.getByRole('button', { name: 'ล้างข้อมูล', exact: true });
      if (await clear.count()) await clear.click();
    }
    if (errors.length) fail(`${r}: console errors: ${errors.join(' | ')}`);
    checked++;
  }
  for (const href of links) {
    if (![...routes, ...STATIC_PAGES].includes(href.replace(/^\/|\?.*$/g, ''))) fail(`link not in sitemap: ${href}`);
  }
  console.log(`  links checked: ${links.size}`);
  await ctx.close();
}
await browser.close();
console.log(failed ? `FAILED (${failed})` : `ALL PASSED (${checked} page loads)`);
process.exit(failed ? 1 : 0);
