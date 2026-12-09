// Browser smoke check (uses the environment's preinstalled Playwright).
// Usage: npm run build && npx vite preview --port 4173 & node scripts/browser-check.mjs [url] [screenshotDir]
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');

// Expected filter result comes from the seed data (no hardcoded count).
const JAPANESE = JSON.parse(readFileSync(new URL('../data/food.json', import.meta.url), 'utf8')).entries
  .filter((e) => e.status === 'published' && e.fields.cuisine === 'japanese').length;

// Accept the base URL with or without a trailing slash (routes are appended to it).
const url = (process.argv[2] ?? 'http://localhost:4173/').replace(/\/*$/, '/');
const shotDir = process.argv[3];
const viewports = [
  ['desktop', { viewport: { width: 1366, height: 900 } }],
  ['tablet', { viewport: { width: 820, height: 1180 } }],
  ['mobile', devices['iPhone 13']],
];
const routes = ['', 'ideas-daily', 'ideas-challenge', 'food', 'random-number', 'random-dice', 'random-coin', 'random-list', 'random-wheel', 'text-tools', 'text-password', 'text-qr', 'text-count', 'text-baht', 'text-year', 'text-thai-digits', 'calc-income-tax', 'calc-withholding', 'calc-unit-price', 'calc-fuel', 'calc-installment', 'calc-work-hours', 'time-tools', 'time-countdown', 'time-stopwatch', 'time-focus', 'time-zone', 'calculators', 'calc-finance', 'calc-loan', 'calc-age', 'calc-unit-area', 'health', 'health-calc', 'health-bmi', 'health-tdee', 'health-heart-rate', 'fitness-activities', 'fitness-moves', 'fitness-routine', 'no-such-page'];
let failed = 0;
const fail = (m) => { failed++; console.log('  ✗', m); };

const browser = await chromium.launch();
for (const [name, opts] of viewports) {
  console.log(`[${name}]`);
  const ctx = await browser.newContext(opts);
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  for (const r of routes) {
    await page.goto(`${url}${r}`);
    await page.waitForSelector('h1');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    if (overflow > 0) fail(`${r}: horizontal overflow ${overflow}px`);
    if (shotDir) await page.screenshot({ path: `${shotDir}/${name}-${r || 'home'}.png`, fullPage: false });
  }
  // interaction flow on food
  await page.goto(`${url}food`);
  await page.waitForSelector('article');
  const sheetBtn = page.getByRole('button', { name: /^ตัวกรอง/ });
  if (await sheetBtn.isVisible()) {
    await sheetBtn.click();
    const sheet = page.getByRole('dialog', { name: 'ตัวกรอง' });
    await sheet.waitFor();
    await page.waitForTimeout(300);
    const sb = await sheet.boundingBox();
    if (!sb || sb.width > page.viewportSize().width + 1) fail('filter sheet wider than viewport');
    await sheet.getByRole('button', { name: 'ญี่ปุ่น' }).click();
    if (shotDir) await page.screenshot({ path: `${shotDir}/${name}-sheet.png` });
    await sheet.getByRole('button', { name: /ใช้ตัวกรอง/ }).click();
    await sheet.waitFor({ state: 'detached' });
  } else {
    if (name === 'mobile') fail('mobile should use the filter sheet');
    await page.getByRole('complementary', { name: 'ตัวกรอง' }).getByRole('button', { name: 'ญี่ปุ่น' }).click();
  }
  const n = await page.locator('article').count();
  if (n !== JAPANESE) fail(`filter result expected ${JAPANESE}, got ${n}`);
  await page.getByRole('button', { name: 'สุ่มเลือกให้ 1 อย่าง' }).click();
  await page.getByRole('dialog').waitFor();
  await page.waitForTimeout(300);
  const box = await page.getByRole('dialog').boundingBox();
  if (!box || box.width > page.viewportSize().width) fail('pick modal wider than viewport');
  if (shotDir) await page.screenshot({ path: `${shotDir}/${name}-pick.png` });
  await page.keyboard.press('Escape');
  for (const a of (await page.locator('article').all()).slice(0, 3)) await a.getByRole('button', { name: /เทียบสเปก/ }).click();
  await page.getByRole('button', { name: 'เปิดตารางเปรียบเทียบ' }).click();
  await page.getByRole('table').waitFor();
  await page.waitForTimeout(300);
  if (shotDir) await page.screenshot({ path: `${shotDir}/${name}-compare.png` });
  const pageOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (pageOverflow > 0) fail(`compare: page overflow ${pageOverflow}px`);
  await page.keyboard.press('Escape');
  // keyboard: Tab reaches skip link with visible focus
  await page.goto('about:blank');
  await page.goto(`${url}ideas-daily`);
  await page.waitForSelector('article');
  await page.keyboard.press('Tab');
  const focused = await page.evaluate(() => ({ text: document.activeElement?.textContent, outline: getComputedStyle(document.activeElement).outlineStyle }));
  if (!focused.text?.includes('ข้ามไปยังเนื้อหา') || focused.outline === 'none') fail(`keyboard focus: ${JSON.stringify(focused)}`);
  // Back restores the scroll position; opening a page starts at the top (useRoute + history.state.scroll)
  const size = page.viewportSize();
  await page.setViewportSize({ width: size.width, height: 420 }); // short viewport so the list scrolls on every device
  await page.goto(`${url}calculators`);
  await page.waitForSelector('main ul a');
  const y0 = await page.evaluate(() => { window.scrollTo(0, 300); return window.scrollY; });
  await page.evaluate(() => document.querySelectorAll('main ul a')[4].click()); // DOM click: no auto-scroll into view
  await page.waitForFunction(() => location.pathname !== '/calculators');
  const yOpen = await page.evaluate(() => window.scrollY);
  await page.goBack();
  await page.waitForFunction((y) => location.pathname === '/calculators' && Math.abs(window.scrollY - y) <= 2, y0, { timeout: 3000 }).catch(() => {});
  const yBack = await page.evaluate(() => window.scrollY);
  if (y0 < 300 || yOpen !== 0 || Math.abs(yBack - y0) > 2) fail(`scroll restore: before ${y0}, opened ${yOpen}, after back ${yBack}`);
  await page.setViewportSize(size);
  if (errors.length) fail(`console errors: ${errors.join(' | ')}`);
  console.log(failed ? '' : '  ✓ ok');
  await ctx.close();
}
await browser.close();
console.log(failed ? `FAILED (${failed})` : 'ALL PASSED');
process.exit(failed ? 1 : 0);
