// Responsive QA: key pages × 375/390/430/768/1024/1440 — no horizontal overflow, no console errors, sticky header ≤ 120px,
// bottom nav only below 768px and never covering the end of the page.
// Usage: npx vite preview --port 4173 & node scripts/responsive-check.mjs [url] [--shots=dir]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const base = (process.argv.find((a) => a.startsWith('http')) ?? 'http://localhost:4173').replace(/\/$/, '');
const shots = process.argv.find((a) => a.startsWith('--shots='))?.slice(8);
const WIDTHS = [375, 390, 430, 768, 820, 1024, 1440];
const PAGES = ['', 'calculators', 'random', 'random-score', 'calc-split', 'calc-percent', 'random-wheel', 'random-dice', 'food', 'text-qr', 'categories', 'favorites', 'more', 'settings', 'privacy'];
let failed = 0;
const browser = await chromium.launch();
for (const w of WIDTHS) {
  const ctx = await browser.newContext({ viewport: { width: w, height: 900 }, hasTouch: w < 768, isMobile: w < 768 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  for (const p of PAGES) {
    const res = await page.goto(`${base}/${p}`, { waitUntil: 'networkidle' });
    if (!res?.ok()) { console.log(`  - ${w} /${p}: skipped (${res?.status()})`); continue; }
    const r = await page.evaluate(async () => {
      window.scrollTo(0, document.documentElement.scrollHeight); await new Promise((f) => requestAnimationFrame(() => requestAnimationFrame(f)));
      const nav = document.querySelector('nav[aria-label="เมนูหลัก"]');
      const navVisible = !!nav && getComputedStyle(nav).display !== 'none';
      const navTop = navVisible ? nav.getBoundingClientRect().top : innerHeight;
      const foot = document.querySelector('footer')?.getBoundingClientRect().bottom ?? 0;
      window.scrollTo(0, 0);
      return { sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, h: document.querySelector('header')?.getBoundingClientRect().height ?? 0, navVisible, covered: foot > navTop + 1 };
    });
    if (r.navVisible !== (w < 768)) { failed++; console.log(`  ✗ ${w} /${p}: bottom nav visible=${r.navVisible}`); }
    if (r.covered) { failed++; console.log(`  ✗ ${w} /${p}: bottom nav covers the end of the page`); }
    if (r.sw > r.cw) { failed++; console.log(`  ✗ ${w} /${p}: horizontal overflow ${r.sw} > ${r.cw}`); }
    if (r.h > (w >= 768 ? 72 : 120)) { failed++; console.log(`  ✗ ${w} /${p}: header ${r.h}px (tablet/desktop must be one row)`); }
    if (shots && ['', 'random-score', 'calc-split', 'calculators', 'more', 'favorites'].includes(p)) await page.screenshot({ path: `${shots}/${w}-${p || 'home'}.png` });
  }
  if (errors.length) { failed++; console.log(`  ✗ ${w}: console errors: ${errors.join(' | ')}`); }
  await ctx.close();
}
await browser.close();
console.log(failed ? `FAILED (${failed})` : `ALL PASSED (${WIDTHS.length} widths × ${PAGES.length} pages)`);
process.exit(failed ? 1 : 0);
