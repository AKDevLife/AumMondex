# Deploy to Vercel (Git integration)

Live: public https://aum-mon-dex.vercel.app (Vercel project `aum-mon-dex`) · admin https://aum-mon-dex-admin.vercel.app (`aum-mon-dex-admin`).
Both deploy automatically from `main` (Production Branch); other branches get Preview URLs. Config (build, output, security headers) lives in `deploy/<name>/vercel.json`.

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
