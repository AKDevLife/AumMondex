// Fails if any admin code/endpoint leaks into the public build (dist/web).
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const dir = new URL('../dist/web', import.meta.url).pathname;
const files = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? files(join(d, f)) : [join(d, f)]));
const forbidden = ['AumMondex Admin', 'signInWithPassword', 'service_role', 'audit_log', 'x-aummondex-admin', '/api/entries', '/api/import', 'ApiRepository', 'LocalFileRepository', 'node:fs'];
const hits = files(dir).flatMap((f) => forbidden.filter((w) => readFileSync(f, 'utf8').includes(w)).map((w) => `${f}: ${w}`));
if (hits.length) { console.error('Admin code found in public build:\n' + hits.join('\n')); process.exit(1); }
console.log(`public build clean (${files(dir).length} files checked)`);
