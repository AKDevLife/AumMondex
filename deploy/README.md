# Deploy to Vercel (Git integration)

Live: public https://aum-mon-dex.vercel.app (Vercel project `aum-mon-dex`) · admin https://aum-mon-dex-admin.vercel.app (`aum-mon-dex-admin`).
**Redirect only (since the Cloudflare move):** both projects serve 308 → `*.pages.dev`. Git auto-deploys are **off** (`"git": {"deploymentEnabled": false}` in `deploy/<name>/vercel.json`, 2026-12-09) — every push used to rebuild both and hit Vercel's rate limit (red commit status). The current production deployment keeps redirecting; to change the redirect, deploy manually from the Vercel dashboard (Redeploy) or temporarily set `deploymentEnabled` to true. Config (build, output, security headers) lives in `deploy/<name>/vercel.json`.

| Vercel project | Root Directory | Env vars (Production + Preview) |
|---|---|---|
| `aum-mon-dex` (public) | `deploy/web` | `VITE_DATA_SOURCE=supabase`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` |
| `aum-mon-dex-admin` | `deploy/admin` | `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` |

Publishable key only — **never** the service-role key.

Re-creating a project: Vercel → Add New → Project → Import `AKDevLife/AumMondex` → Root Directory as above → Framework Preset **Other** → keep "Include files outside the root directory" ON → env vars → Deploy.

## Verify after deploy
```bash
npm run check:health
```
(also runs every 30 min via `.github/workflows/health-check.yml`)

# Cloudflare Pages (primary: aummondex.pages.dev / aummondex-admin.pages.dev; Vercel still live during migration)

Headers/redirects come from the same `deploy/<name>/vercel.json` — `scripts/cf-pages-config.mjs` writes `_headers` + `_redirects` into the build output, so edit only `vercel.json`.

Cloudflare → Workers & Pages → Create → Pages → Connect to Git → `AKDevLife/AumMondex`, Production branch `main`:

| Pages project | Build command | Output dir | Env vars (Production + Preview) |
|---|---|---|---|
| `aum-mon-dex` (public) | `npm run build:cf` | `dist/web` | `NODE_VERSION=22`, `VITE_DATA_SOURCE=supabase`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` |
| `aum-mon-dex-admin` | `npm run build:cf-admin` | `dist/admin` | `NODE_VERSION=22`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` |

Root directory: empty (repo root). Publishable key only.

Behaviour: unknown public paths → `index.html` (SPA mode, no top-level 404.html); `/calc-age` → `calc-age.html` (clean URLs); admin `/` → `prod.html`; admin `/assets/*` immutable, everything else `no-store`.

Verify before switching: `SITE_URL=https://<project>.pages.dev ADMIN_URL=https://<admin>.pages.dev npm run check:health` and `npm run check:browser -- https://<project>.pages.dev/`.
Switch: add Supabase Auth redirect URL for the new admin domain, update `SITE_URL` in `admin/src/supabase/AuthGate.tsx`, sitemap/health defaults, then remove the Vercel projects.

Vercel now only 301-redirects every path to the matching pages.dev URL (first rule in each `vercel.json`; skipped by `cf-pages-config.mjs`). Delete the Vercel projects once old links have moved over.
