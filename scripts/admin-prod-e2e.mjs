// E2E for the Supabase-backed Production Admin (built bundle + CSP) against AumMondex-Dev.
// Needs: npm run build:admin; env SUPABASE_IT_{ADMIN,EDITOR,VIEWER}_{EMAIL,PASSWORD,TOTP_SECRET} (TOTP: node scripts/it-mfa-enroll.mjs <ROLE>); proxy env if any.
// Usage: node scripts/admin-prod-e2e.mjs
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { readFileSync, existsSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';
import { totp, verifyMfa } from './totp.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');

const E = process.env;
const root = new URL('..', import.meta.url).pathname;
const URL_ = 'http://127.0.0.1:5176/prod.html';
const run = `e2e${Date.now().toString(36)}`;
const NAME = `E2E ${run}`; // unique per run so leftovers never collide
let failed = 0;
const check = (ok, msg) => { console.log(ok ? '  ✓' : '  ✗', msg); if (!ok) failed++; };

const server = spawn(process.execPath, [`${root}node_modules/vite/bin/vite.js`, 'preview', '--config', 'vite.admin.prod.config.ts', '--host', '127.0.0.1', '--port', '5176', '--strictPort'], { cwd: root, stdio: 'ignore' });
for (let i = 0; i < 50; i++) { try { await fetch(URL_); break; } catch { await new Promise((r) => setTimeout(r, 200)); } }

const proxy = E.HTTPS_PROXY || E.https_proxy;
const browser = await chromium.launch(proxy ? { proxy: { server: proxy, bypass: '127.0.0.1' } } : {});
const errors = [];
async function login(who) {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && !/400|401|Failed to load resource/.test(m.text()) && errors.push(m.text()));
  await page.goto(URL_);
  await page.getByLabel('อีเมล').fill(E[`SUPABASE_IT_${who}_EMAIL`]);
  await page.getByLabel('รหัสผ่าน').fill(E[`SUPABASE_IT_${who}_PASSWORD`]);
  await page.getByRole('button', { name: 'เข้าสู่ระบบ' }).click();
  const code = page.getByLabel('รหัส 6 หลัก');
  await code.waitFor({ timeout: 15000 }); // MFA step (enforced)
  const secret = E[`SUPABASE_IT_${who}_TOTP_SECRET`];
  if (!secret) throw new Error(`missing SUPABASE_IT_${who}_TOTP_SECRET (node scripts/it-mfa-enroll.mjs ${who})`);
  await code.fill(totp(secret));
  await page.getByRole('button', { name: 'ยืนยัน', exact: true }).click();
  await page.getByRole('heading', { name: 'ยืนยันตัวตน 2 ขั้นตอน' }).waitFor({ state: 'detached', timeout: 15000 });
  await page.getByRole('button', { name: 'ออกจากระบบ' }).waitFor({ timeout: 15000 });
  return { ctx, page };
}
const storageDump = (page) => page.evaluate(() => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }));

try {
  // wrong password
  {
    const ctx = await browser.newContext(); const page = await ctx.newPage();
    await page.goto(URL_);
    const csp = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content');
    check(!!csp && csp.includes("object-src 'none'"), 'CSP present in built admin');
    await page.getByLabel('อีเมล').fill(E.SUPABASE_IT_EDITOR_EMAIL);
    await page.getByLabel('รหัสผ่าน').fill('wrong-password');
    await page.getByRole('button', { name: 'เข้าสู่ระบบ' }).click();
    check(await page.getByText('อีเมลหรือรหัสผ่านไม่ถูกต้อง').waitFor({ timeout: 10000 }).then(() => true, () => false), 'wrong password rejected');
    await ctx.close();
  }
  // editor
  {
    const { ctx, page } = await login('EDITOR');
    check(await page.getByText('ผู้แก้ไข').isVisible(), 'editor role shown');
    await page.getByLabel('หมวดหมู่').selectOption('food');
    await page.getByRole('button', { name: 'เพิ่มรายการ' }).click();
    const form = page.getByRole('form', { name: 'เพิ่มรายการ' });
    check(await form.getByLabel('สถานะ').isDisabled(), 'editor cannot choose published (UX)');
    await form.getByLabel('ID *').fill(`${run}-menu`);
    await form.getByLabel('เมนู *').fill(NAME);
    await form.getByRole('button', { name: 'บันทึก' }).click();
    await page.getByRole('cell', { name: NAME, exact: true }).waitFor({ timeout: 15000 });
    check(true, 'editor created draft in Supabase');
    check(!(await page.getByRole('button', { name: /^ลบ / }).count()) && !(await page.getByRole('button', { name: /^เผยแพร่ / }).count()), 'editor sees no publish/delete (UX; RLS enforces)');
    const dump = await storageDump(page);
    check(!dump.includes(E.SUPABASE_IT_EDITOR_PASSWORD) && !Object.keys(JSON.parse(await page.evaluate(() => JSON.stringify({ ...localStorage })))).length, 'no password in storage; nothing in localStorage');
    await page.getByRole('button', { name: 'ออกจากระบบ' }).click();
    await page.getByRole('button', { name: 'เข้าสู่ระบบ' }).waitFor();
    check(!(await storageDump(page)).includes('access_token'), 'sign-out clears session');
    await ctx.close();
  }
  // viewer
  {
    const { ctx, page } = await login('VIEWER');
    check(!(await page.getByRole('button', { name: 'เพิ่มรายการ' }).count()), 'viewer has no add button');
    await ctx.close();
  }
  // admin
  {
    const { ctx, page } = await login('ADMIN');
    await page.getByLabel('หมวดหมู่').selectOption('food');
    await page.getByRole('button', { name: `เผยแพร่ ${NAME}` }).click();
    await page.getByRole('button', { name: `ยกเลิกเผยแพร่ ${NAME}` }).waitFor({ timeout: 15000 });
    check(true, 'admin published');
    await page.getByRole('button', { name: 'Audit log' }).click();
    const dlg = page.getByRole('dialog', { name: /Audit log/ });
    await dlg.getByText(`entries/${run}-menu`).first().waitFor({ timeout: 15000 });
    check((await dlg.getByText(`entries/${run}-menu`).count()) >= 2, 'audit log shows insert + publish');
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: `ลบ ${NAME}` }).click();
    await page.getByRole('button', { name: 'ลบถาวร' }).click();
    await page.getByRole('cell', { name: NAME, exact: true }).waitFor({ state: 'detached', timeout: 15000 });
    check(true, 'admin deleted after confirmation');
    await ctx.close();
  }
  check(errors.length === 0, `no app console errors ${errors.join(' | ')}`);
} catch (e) {
  failed++; console.log('  ✗', e.message.split('\n')[0]);
} finally {
  await browser.close();
  server.kill('SIGTERM');
  // Always remove this run's rows (as admin, through RLS; audited) even if a step failed.
  const env = Object.fromEntries((existsSync(`${root}.env.local`) ? readFileSync(`${root}.env.local`, 'utf8') : '').split('\n').filter(Boolean).map((l) => l.split(/=(.*)/s).slice(0, 2)));
  const db = createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false } });
  if (!(await db.auth.signInWithPassword({ email: E.SUPABASE_IT_ADMIN_EMAIL, password: E.SUPABASE_IT_ADMIN_PASSWORD })).error) {
    try { await verifyMfa(db, E.SUPABASE_IT_ADMIN_TOTP_SECRET ?? ''); await db.from('entries').delete().like('id', `${run}-%`); }
    catch (e) { console.log('  ✗ cleanup:', e.message); failed++; }
  }
}
console.log(failed ? `FAILED (${failed})` : 'ALL PASSED');
process.exit(failed ? 1 : 0);
