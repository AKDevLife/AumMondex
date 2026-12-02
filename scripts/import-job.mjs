// Run an import job against Supabase (as the IMPORTER account: editor role → can only create drafts).
// Usage:
//   npm run build && node scripts/import-job.mjs [--source=<id>|all] [--apply] [--mode=skip|overwrite]
// Default is a DRY RUN (nothing written). Env (or .env.local): VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY,
//   AUMMONDEX_IMPORTER_EMAIL, AUMMONDEX_IMPORTER_PASSWORD. Behind the agent proxy: NODE_USE_ENV_PROXY=1.
import { existsSync, readFileSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';
import { SupabaseRepository, importSources, runImportJob } from '../dist/index.js';
import { createAppRegistry } from '../dist/categories/index.js';

const args = Object.fromEntries(process.argv.slice(2).map((a) => { const [k, v] = a.replace(/^--/, '').split('='); return [k, v ?? true]; }));
const env = { ...process.env };
if (existsSync('.env.local')) for (const l of readFileSync('.env.local', 'utf8').split('\n')) { const m = l.match(/^(\w+)=(.*)$/); if (m && !env[m[1]]) env[m[1]] = m[2]; }

const dryRun = !args.apply;
const mode = args.mode === 'overwrite' ? 'overwrite' : 'skip';
const sources = !args.source || args.source === 'all' ? importSources : importSources.filter((s) => s.id === args.source);
if (!sources.length) { console.error(`Unknown source. Available: ${importSources.map((s) => s.id).join(', ')}`); process.exit(2); }

// Dry runs may use the public (anon) key: they only read. Applying requires the importer login.
const hasLogin = env.AUMMONDEX_IMPORTER_EMAIL && env.AUMMONDEX_IMPORTER_PASSWORD;
const need = ['VITE_SUPABASE_URL', 'VITE_SUPABASE_PUBLISHABLE_KEY', ...(dryRun ? [] : ['AUMMONDEX_IMPORTER_EMAIL', 'AUMMONDEX_IMPORTER_PASSWORD'])];
const missing = need.filter((k) => !env[k]);
if (missing.length) { console.error(`Missing env: ${missing.join(', ')}`); process.exit(2); }

const db = createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false } });
if (hasLogin) {
  const { error } = await db.auth.signInWithPassword({ email: env.AUMMONDEX_IMPORTER_EMAIL, password: env.AUMMONDEX_IMPORTER_PASSWORD });
  if (error) { console.error('Importer sign-in failed'); process.exit(1); }
} else console.log('(dry run as anon: drafts already in the database are not visible, so they may show as "create")');

const registry = createAppRegistry();
const repo = new SupabaseRepository(db);
let failed = false;
for (const source of sources) {
  try {
    const { fetched, report } = await runImportJob(source, { registry, repo, fetchFn: fetch, mode, dryRun });
    const c = report.counts;
    console.log(`[${source.id}] ${source.license} · fetched ${fetched} · ${dryRun ? 'DRY RUN' : 'APPLIED'} · create ${c.create} · update ${c.update} · skip ${c.skip} · error ${c.error}`);
    for (const i of report.items.filter((x) => x.action === 'error').slice(0, 10)) console.log(`   ✗ ${i.id}: ${i.issues?.map((x) => `${x.field} ${x.message}`).join('; ')}`);
  } catch (e) { failed = true; console.error(`[${source.id}] FAILED: ${e.message}`); }
}
if (hasLogin) await db.auth.signOut();
process.exit(failed ? 1 : 0);
