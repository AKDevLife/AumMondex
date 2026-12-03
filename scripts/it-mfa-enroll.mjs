// One-time: enroll TOTP for an integration-test user and print the secret to store as SUPABASE_IT_<ROLE>_TOTP_SECRET.
// Usage: SUPABASE_IT_URL=… SUPABASE_IT_KEY=… SUPABASE_IT_EDITOR_EMAIL=… SUPABASE_IT_EDITOR_PASSWORD=… node scripts/it-mfa-enroll.mjs EDITOR
// The secret is printed to YOUR terminal only — store it in your env / secret manager, never commit it.
import { createClient } from '@supabase/supabase-js';
import { totp } from './totp.mjs';

const who = (process.argv[2] || '').toUpperCase();
const E = process.env;
if (!['ADMIN', 'EDITOR', 'VIEWER'].includes(who)) { console.error('usage: node scripts/it-mfa-enroll.mjs ADMIN|EDITOR|VIEWER'); process.exit(2); }
const c = createClient(E.SUPABASE_IT_URL, E.SUPABASE_IT_KEY, { auth: { persistSession: false } });
const { error } = await c.auth.signInWithPassword({ email: E[`SUPABASE_IT_${who}_EMAIL`], password: E[`SUPABASE_IT_${who}_PASSWORD`] });
if (error) { console.error(`sign-in failed: ${error.message}`); process.exit(1); }
const { data: f } = await c.auth.mfa.listFactors();
if (f?.totp.some((x) => x.status === 'verified')) { console.error('already has a verified TOTP factor — remove it first (Dashboard → Auth → Users) to re-enroll'); process.exit(1); }
for (const x of f?.all.filter((x) => x.status !== 'verified') ?? []) await c.auth.mfa.unenroll({ factorId: x.id });
const { data, error: eErr } = await c.auth.mfa.enroll({ factorType: 'totp', friendlyName: `AumMondex IT ${who}` });
if (eErr) { console.error(`enroll failed: ${eErr.message}`); process.exit(1); }
const { error: vErr } = await c.auth.mfa.challengeAndVerify({ factorId: data.id, code: totp(data.totp.secret) });
if (vErr) { console.error(`verify failed: ${vErr.message}`); process.exit(1); }
console.log(`SUPABASE_IT_${who}_TOTP_SECRET=${data.totp.secret}`);
await c.auth.signOut();
