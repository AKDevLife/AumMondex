// Fails if any production (shipped) dependency has a license outside the commercial-friendly allowlist.
// Walks node_modules from package.json "dependencies" (transitively). No network.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const ALLOW = new Set(['MIT', 'ISC', '0BSD', 'BSD-2-Clause', 'BSD-3-Clause', 'Apache-2.0', 'BlueOak-1.0.0', 'CC0-1.0', 'Unlicense']);
const root = process.cwd();
const read = (p) => JSON.parse(readFileSync(p, 'utf8'));
const seen = new Map();
function resolve(name, from) {
  for (let d = from; ; d = dirname(d)) {
    const p = join(d, 'node_modules', name, 'package.json');
    if (existsSync(p)) return p;
    if (d === dirname(d)) return null;
  }
}
function walk(name, from) {
  const p = resolve(name, from);
  if (!p || seen.has(p)) return;
  const pkg = read(p);
  const lic = typeof pkg.license === 'string' ? pkg.license : pkg.license?.type ?? (pkg.licenses?.map((l) => l.type).join(' OR ') || 'UNKNOWN');
  seen.set(p, { id: `${pkg.name}@${pkg.version}`, lic });
  for (const dep of Object.keys({ ...pkg.dependencies, ...pkg.optionalDependencies })) walk(dep, dirname(p));
}
for (const dep of Object.keys(read(join(root, 'package.json')).dependencies ?? {})) walk(dep, root);
const ok = (lic) => lic.replace(/[()]/g, '').split(/\s+OR\s+/).some((l) => ALLOW.has(l.trim()));
const bad = [...seen.values()].filter((x) => !ok(x.lic));
const summary = {};
for (const x of seen.values()) summary[x.lic] = (summary[x.lic] ?? 0) + 1;
console.log(`production dependencies: ${seen.size}`, summary);
if (bad.length) { console.error('NOT ALLOWED:', bad); process.exit(1); }
console.log('licenses OK (commercial use permitted)');
