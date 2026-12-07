// Uploads supabase/vip-assets/** to the private `vip-assets` bucket (upsert). Run by an operator only:
//   SUPABASE_URL=https://<ref>.supabase.co SUPABASE_SERVICE_ROLE_KEY=... node scripts/upload-vip-assets.mjs
// The service-role key must never be committed or used in a frontend; pass it via the environment for this run.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) { console.error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required'); process.exit(2); }
const root = 'supabase/vip-assets';
const walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
const types = { json: 'application/json', mp3: 'audio/mpeg', png: 'image/png', svg: 'image/svg+xml' };
for (const file of walk(root)) {
  const path = relative(root, file).split('\\').join('/');
  const body = readFileSync(file);
  if (path.endsWith('.json')) JSON.parse(body.toString('utf8')); // refuse to upload broken JSON
  const res = await fetch(`${url.replace(/\/$/, '')}/storage/v1/object/vip-assets/${path}`, {
    method: 'POST', body,
    headers: { authorization: `Bearer ${key}`, apikey: key, 'content-type': types[path.split('.').pop()] ?? 'application/octet-stream', 'x-upsert': 'true' },
  });
  console.log(`${res.ok ? '✅' : '❌'} ${path} (${body.length} bytes) ${res.ok ? '' : await res.text()}`);
  if (!res.ok) process.exitCode = 1;
}
