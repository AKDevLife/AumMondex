// Generates share-preview images (1200×630 JPEG) for the home page and every category into web/public/og/.
// Run after adding/renaming categories: npm run og:images  (uses the environment's preinstalled Playwright)
import { mkdirSync, readdirSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'vite';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const vite = await createServer({ configFile: false, root: process.cwd(), server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
const { appCategories } = await vite.ssrLoadModule('/src/categories/index.ts');
const { HOME_DESCRIPTION } = await vite.ssrLoadModule('/scripts/sitemap-plugin.ts');
await vite.close();

const OUT = 'web/public/og';
const ICON = (await import('node:fs')).readFileSync('web/public/icons/icon.svg').toString('base64');
mkdirSync(OUT, { recursive: true });
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const page = (icon, title, desc, crumb) => `<!doctype html><html lang="th"><body style="margin:0">
<div style="width:1200px;height:630px;box-sizing:border-box;padding:64px 72px;display:flex;flex-direction:column;justify-content:space-between;
  background:#1E3A8A;color:#fff;font-family:'Noto Sans Thai','Sarabun','Loma',Tahoma,sans-serif">
  <div style="display:flex;align-items:center;gap:20px;font-size:34px;font-weight:800">
    <img src="data:image/svg+xml;base64,${ICON}" width="64" height="64" style="border-radius:16px;box-shadow:0 4px 14px rgba(0,0,0,.25)" alt="">
    AumMondex${crumb ? `<span style="opacity:.7;font-weight:600">· ${esc(crumb)}</span>` : ''}
  </div>
  <div style="display:flex;align-items:center;gap:44px">
    <div style="font-size:150px;line-height:1">${esc(icon)}</div>
    <div style="min-width:0">
      <div style="font-size:72px;font-weight:800;line-height:1.15">${esc(title)}</div>
      <div style="margin-top:18px;font-size:32px;line-height:1.45;opacity:.92;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">${esc(desc)}</div>
    </div>
  </div>
  <div style="font-size:28px;opacity:.85">ใช้ได้ทันที · ไม่ต้องสมัคร · aum-mon-dex.vercel.app</div>
</div></body></html>`;

const byId = new Map(appCategories.map((c) => [c.id, c]));
const jobs = [['home', '🧰', 'เครื่องมือใช้ง่ายในชีวิตประจำวัน', HOME_DESCRIPTION, '']]
  .concat(appCategories.map((c) => [c.id, c.icon ?? '🧩', c.label, c.description ?? '', c.parent ? byId.get(c.parent)?.label ?? '' : '']));
const keep = new Set(jobs.map(([id]) => `${id}.jpg`));
for (const f of readdirSync(OUT)) if (!keep.has(f)) rmSync(`${OUT}/${f}`);

const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
for (const [id, icon, title, desc, crumb] of jobs) {
  await p.setContent(page(icon, title, desc, crumb));
  await p.screenshot({ path: `${OUT}/${id}.jpg`, type: 'jpeg', quality: 82 });
}
await b.close();
console.log(`og images: ${jobs.length} → ${OUT}`);
