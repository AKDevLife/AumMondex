// End-to-end check of the local admin against a temp COPY of data/ (never touches real data).
// Usage: node scripts/admin-e2e.mjs
import { spawn } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const root = new URL('..', import.meta.url).pathname;
const data = mkdtempSync(join(tmpdir(), 'aum-admin-'));
cpSync(join(root, 'data'), data, { recursive: true });
const URL_ = 'http://127.0.0.1:5174/';
let failed = 0;
const check = (ok, msg) => { console.log(ok ? '  ✓' : '  ✗', msg); if (!ok) failed++; };

async function start() {
  const p = spawn(process.execPath, [join(root, 'node_modules/vite/bin/vite.js'), '--config', 'vite.admin.config.ts'], { cwd: root, env: { ...process.env, AUMMONDEX_DATA_DIR: data }, stdio: 'pipe' });
  for (let i = 0; i < 50; i++) { try { await fetch(URL_); return p; } catch { await new Promise((r) => setTimeout(r, 200)); } }
  throw new Error('admin server did not start');
}
const stop = (p) => new Promise((r) => { if (p.exitCode !== null) return r(); p.on('exit', r); p.kill('SIGTERM'); setTimeout(() => { p.kill('SIGKILL'); r(); }, 3000); });
const food = () => JSON.parse(readFileSync(join(data, 'food.json'), 'utf8')).entries;

let server = await start();
const browser = await chromium.launch();
try {
  // API guard
  check((await fetch(`${URL_}api/entries`)).status === 403, 'API without admin header → 403');
  check((await fetch(`${URL_}api/entries`, { headers: { 'x-aummondex-admin': '1', origin: 'http://evil.example' } })).status === 403, 'cross-origin → 403');
  check((await fetch(`${URL_}api/entries`, { headers: { 'x-aummondex-admin': '1' } })).status === 200, 'same-origin with header → 200');

  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(URL_);
  await page.getByLabel('หมวดหมู่').selectOption('food');
  await page.getByText('ข้าวมันไก่').waitFor();
  // create
  await page.getByRole('button', { name: 'เพิ่มรายการ' }).click();
  await page.getByLabel('ID *').fill('e2e-menu');
  await page.getByLabel('เมนู *').fill('เมนูทดสอบ E2E');
  await page.getByLabel('ความเผ็ด').selectOption('mild');
  await page.getByRole('button', { name: 'บันทึก' }).click();
  await page.getByRole('cell', { name: 'เมนูทดสอบ E2E', exact: true }).waitFor();
  check(food().some((e) => e.id === 'e2e-menu' && e.status === 'draft'), 'create → written to food.json as draft');
  // publish + edit
  await page.getByRole('button', { name: 'เผยแพร่ เมนูทดสอบ E2E' }).click();
  await page.getByRole('button', { name: 'ยกเลิกเผยแพร่ เมนูทดสอบ E2E' }).waitFor();
  await page.getByRole('button', { name: 'แก้ไข เมนูทดสอบ E2E' }).click();
  await page.getByLabel('เมนู *').fill('เมนูแก้ไขแล้ว');
  await page.getByRole('button', { name: 'บันทึก' }).click();
  await page.getByRole('cell', { name: 'เมนูแก้ไขแล้ว', exact: true }).waitFor();
  check(food().some((e) => e.id === 'e2e-menu' && e.status === 'published' && e.fields.name === 'เมนูแก้ไขแล้ว'), 'publish + edit persisted');

  // restart → persisted
  await stop(server); server = await start();
  await page.reload();
  await page.getByLabel('หมวดหมู่').selectOption('food');
  check(await page.getByRole('cell', { name: 'เมนูแก้ไขแล้ว', exact: true }).waitFor().then(() => true, () => false), "data survives server restart");

  // delete with confirm
  await page.getByRole('button', { name: 'ลบ เมนูแก้ไขแล้ว' }).click();
  await page.getByRole('dialog', { name: 'ยืนยันการลบ' }).waitFor();
  check(food().some((e) => e.id === 'e2e-menu'), 'not deleted before confirmation');
  await page.getByRole('button', { name: 'ลบถาวร' }).click();
  await page.getByRole('cell', { name: 'เมนูแก้ไขแล้ว', exact: true }).waitFor({ state: 'detached' });
  check(!food().some((e) => e.id === 'e2e-menu'), 'deleted after confirmation');
  check(errors.length === 0, `no console errors ${errors.join(' | ')}`);
} finally {
  await browser.close();
  await stop(server);
  rmSync(data, { recursive: true, force: true });
}
console.log(failed ? `FAILED (${failed})` : 'ALL PASSED');
process.exit(failed ? 1 : 0);
