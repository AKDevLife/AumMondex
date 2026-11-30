# Deploy to Vercel (Git integration)

Live: public https://aum-mon-dex.vercel.app (`aum-mon-dex`) · admin https://aum-mon-dex-admin.vercel.app (`aum-mon-dex-admin`).
Production currently deployed from branch `claude/relaxed-clarke-9rnro7` via API; Vercel's Production Branch is `main` — merge to keep future pushes deploying automatically.

Two Vercel projects from the same repo. Config (build, output, security headers) lives in `deploy/<name>/vercel.json`.

| Vercel project | Root Directory | Env vars (Production + Preview) |
|---|---|---|
| `aummondex` (public site) | `deploy/web` | — |
| `aummondex-admin` | `deploy/admin` | `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` (publishable key only — **never** the service-role key) |

Steps (per project): Vercel → Add New → Project → Import `AKDevLife/AumMondex` → Root Directory as above →
Framework Preset **Other** (build/output come from `vercel.json`) → keep "Include files outside the root directory" ON → add env vars → Deploy.
Production Branch: Settings → Git (default `main`; other branches get Preview URLs).

## Before the admin goes online
1. Supabase → Auth: disable sign-ups, enable leaked-password protection, (recommended) MFA
2. Create your user + run `supabase/bootstrap_admin.sql`
3. Supabase → Auth → URL Configuration: Site URL = the admin domain
4. Vercel (admin project) → Settings → Deployment Protection: consider Vercel Authentication / password as an extra layer

## Verify after deploy
`curl -sI https://<domain>/ | grep -iE 'content-security|strict-transport|x-frame|x-content-type'`
