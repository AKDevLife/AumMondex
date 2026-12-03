// Logical backup of AumMondex data from Supabase → backups/aummondex-<timestamp>.json (gitignored).
// Auth: signs in as an ADMIN user (RLS applies; audit_log/roles need admin). Credentials come from env only:
//   AUMMONDEX_ADMIN_EMAIL, AUMMONDEX_ADMIN_PASSWORD (+ VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY from .env.local)
//   AUMMONDEX_ADMIN_TOTP_SECRET (base32, optional) — required once RLS enforces MFA (aal2)
// Restore entries: Admin → นำเข้า (overwrite) with this file, or importEntries(). Complements Supabase's own backups.
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';
import { verifyMfa } from './totp.mjs';

const env = { ...process.env };
if (existsSync('.env.local')) for (const l of readFileSync('.env.local', 'utf8').split('\n')) { const m = l.match(/^(\w+)=(.*)$/); if (m && !env[m[1]]) env[m[1]] = m[2]; }
const need = ['VITE_SUPABASE_URL', 'VITE_SUPABASE_PUBLISHABLE_KEY', 'AUMMONDEX_ADMIN_EMAIL', 'AUMMONDEX_ADMIN_PASSWORD'];
const missing = need.filter((k) => !env[k]);
if (missing.length) { console.error(`Missing env: ${missing.join(', ')}`); process.exit(2); }

const db = createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false } });
const { error: authErr } = await db.auth.signInWithPassword({ email: env.AUMMONDEX_ADMIN_EMAIL, password: env.AUMMONDEX_ADMIN_PASSWORD });
if (authErr) { console.error('Sign-in failed'); process.exit(1); }

if (env.AUMMONDEX_ADMIN_TOTP_SECRET) {
  try { await verifyMfa(db, env.AUMMONDEX_ADMIN_TOTP_SECRET); } catch (e) { console.error(e.message); process.exit(1); }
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
