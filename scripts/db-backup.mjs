// Logical backup of AumMondex data from Supabase → backups/aummondex-<timestamp>.json (gitignored).
// Auth: signs in as an ADMIN user (RLS applies; audit_log/roles need admin). Credentials come from env only:
//   AUMMONDEX_ADMIN_EMAIL, AUMMONDEX_ADMIN_PASSWORD (+ VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY from .env.local)
//   AUMMONDEX_ADMIN_TOTP_SECRET (base32, optional) — required once RLS enforces MFA (aal2)
// Restore entries: Admin → นำเข้า (overwrite) with this file, or importEntries(). Complements Supabase's own backups.
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHmac } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

const env = { ...process.env };
if (existsSync('.env.local')) for (const l of readFileSync('.env.local', 'utf8').split('\n')) { const m = l.match(/^(\w+)=(.*)$/); if (m && !env[m[1]]) env[m[1]] = m[2]; }
const need = ['VITE_SUPABASE_URL', 'VITE_SUPABASE_PUBLISHABLE_KEY', 'AUMMONDEX_ADMIN_EMAIL', 'AUMMONDEX_ADMIN_PASSWORD'];
const missing = need.filter((k) => !env[k]);
if (missing.length) { console.error(`Missing env: ${missing.join(', ')}`); process.exit(2); }

const db = createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false } });
const { error: authErr } = await db.auth.signInWithPassword({ email: env.AUMMONDEX_ADMIN_EMAIL, password: env.AUMMONDEX_ADMIN_PASSWORD });
if (authErr) { console.error('Sign-in failed'); process.exit(1); }

/** RFC 6238 TOTP (SHA-1, 30 s, 6 digits). */
export function totp(base32, now = Date.now()) {
  const alpha = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = '';
  for (const c of base32.replace(/[\s=]/g, '').toUpperCase()) { const v = alpha.indexOf(c); if (v < 0) throw new Error('bad TOTP secret'); bits += v.toString(2).padStart(5, '0'); }
  const key = Buffer.from(bits.match(/.{8}/g).map((b) => parseInt(b, 2)));
  const ctr = Buffer.alloc(8); ctr.writeBigUInt64BE(BigInt(Math.floor(now / 30000)));
  const h = createHmac('sha1', key).update(ctr).digest();
  const o = h[h.length - 1] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, '0');
}
if (env.AUMMONDEX_ADMIN_TOTP_SECRET) {
  const { data: f, error } = await db.auth.mfa.listFactors();
  const factor = f?.totp.find((x) => x.status === 'verified');
  if (error || !factor) { console.error('MFA: no verified TOTP factor'); process.exit(1); }
  const { error: vErr } = await db.auth.mfa.challengeAndVerify({ factorId: factor.id, code: totp(env.AUMMONDEX_ADMIN_TOTP_SECRET) });
  if (vErr) { console.error('MFA verify failed'); process.exit(1); }
}

async function all(table, order) {
  const rows = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from(table).select('*').order(order).range(from, from + 999);
    if (error) throw new Error(`${table}: ${error.message}`);
    rows.push(...data);
    if (data.length < 1000) return rows;
  }
}
const [entries, roles, audit, schemas] = await Promise.all([all('entries', 'id'), all('admin_roles', 'user_id'), all('audit_log', 'id'), all('category_schemas', 'id')]);
const now = new Date().toISOString();
const file = {
  version: 1, exportedAt: now, source: env.VITE_SUPABASE_URL,
  // same shape as Admin export → directly importable
  entries: entries.map((r) => ({ id: r.id, categoryId: r.category_id, status: r.status, fields: r.fields, createdAt: r.created_at, updatedAt: r.updated_at })),
  admin_roles: roles, audit_log: audit, category_schemas: schemas,
};
mkdirSync('backups', { recursive: true });
const path = `backups/aummondex-${now.replace(/[:.]/g, '-')}.json`;
writeFileSync(path, JSON.stringify(file, null, 2));
await db.auth.signOut();
console.log(`backup: ${path} (entries ${entries.length}, roles ${roles.length}, audit ${audit.length})`);
