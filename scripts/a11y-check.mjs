// Accessibility smoke check (no extra dependencies; uses the preinstalled Playwright).
// Every page × mobile (390) and desktop (1440): interactive elements have an accessible name, form fields have a label,
// buttons/radios/switches are at least 32×32px, images have alt, no duplicate ids, exactly one <h1>, no console errors.
// Usage: npm run build && npx vite preview --port 4173 & npm run check:a11y [url]
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const base = (process.argv[2] ?? 'http://localhost:4173/').replace(/\/*$/, '/');
const sitemap = [...readFileSync('dist/web/sitemap.xml', 'utf8').matchAll(/<loc>https?:\/\/[^/]+\/([^<]*)<\/loc>/g)].map((m) => m[1]);
// App pages outside the sitemap (useRoute STATIC_PAGES) + the 404 page.
const pages = [...sitemap, 'categories', 'favorites', 'more', 'settings', 'vip', 'privacy', 'terms', 'no-such-page'];
const MIN_TARGET = 32;
let failed = 0;
const fail = (m) => { failed++; console.log('  ✗', m); };

const browser = await chromium.launch();
for (const [name, width] of [['mobile', 390], ['desktop', 1440]]) {
  console.log(`[${name}] ${pages.length} pages`);
  const page = await browser.newPage({ viewport: { width, height: 900 }, hasTouch: width < 768, serviceWorkers: 'block' });
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  for (const id of pages) {
    await page.goto(base + id, { waitUntil: 'networkidle' });
    await page.waitForSelector('h1');
    const issues = await page.evaluate((min) => {
      const shown = (el) => { const s = getComputedStyle(el); const r = el.getBoundingClientRect(); return s.display !== 'none' && s.visibility !== 'hidden' && r.width > 0 && r.height > 0; };
      const nameOf = (el) => (el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') || el.textContent || el.getAttribute('title') || el.querySelector('img[alt]')?.getAttribute('alt') || '').trim();
      const out = [];
      for (const el of document.querySelectorAll('button, a[href], input, select, textarea, [role=radio], [role=switch], [role=tab]')) {
        const field = el.matches('input, select, textarea');
        if (!shown(el) && !(field && el.closest('label'))) continue;
        const tag = el.outerHTML.slice(0, 70);
        if (field) {
          if (el.type !== 'hidden' && !el.labels?.length && !el.getAttribute('aria-label') && !el.getAttribute('aria-labelledby')) out.push(`unlabeled field ${tag}`);
        } else if (!nameOf(el)) out.push(`no accessible name ${tag}`);
        if (el.matches('button, [role=radio], [role=switch], [role=tab]') && shown(el)) {
          const r = el.getBoundingClientRect();
          if (r.width < min || r.height < min) out.push(`touch target ${Math.round(r.width)}×${Math.round(r.height)} "${nameOf(el).slice(0, 30)}"`);
        }
      }
      if (document.querySelector('img:not([alt])')) out.push('image without alt');
      const ids = [...document.querySelectorAll('[id]')].map((e) => e.id);
      const dup = [...new Set(ids.filter((x, i) => ids.indexOf(x) !== i))];
      if (dup.length) out.push(`duplicate id: ${dup.join(', ')}`);
      const h1 = document.querySelectorAll('h1').length;
      if (h1 !== 1) out.push(`${h1} <h1> elements`);
      return [...new Set(out)];
    }, MIN_TARGET);
    for (const i of issues) fail(`/${id}: ${i}`);
  }
  if (errors.length) fail(`console errors: ${[...new Set(errors)].join(' | ')}`);
  await page.close();
}
await browser.close();
console.log(failed ? `FAILED (${failed})` : `ALL PASSED (${pages.length} pages × mobile/desktop)`);
process.exit(failed ? 1 : 0);
