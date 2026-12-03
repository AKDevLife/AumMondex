# Supabase (Phase 4 — Production Admin backend)

Project: **AumMondex-Dev** (`prilbkomcgeyiimwhtdm`, ap-northeast-1) — **this is PRODUCTION** (decided 2026-12-03; Free plan allows 2 projects, no separate prod).
Before any migration: test it inside `begin … rollback` together with `tests/rls_test.sql`, run the `db-backup` workflow, then apply.

| File | Purpose |
|---|---|
| `migrations/*.sql` | Schema, RLS, validation trigger, audit (applied in order) |
| `seed/category_schemas.sql` | GENERATED from TS registry: `npm run db:sync-categories`, then run the SQL |
| `tests/rls_test.sql` | 33 RLS/RBAC/validation/audit checks in a rolled-back transaction |
| `bootstrap_admin.sql` | Grant the first admin |

## Roles (enforced by RLS)
| | anon | signed-in, no role | viewer | editor | admin |
|---|---|---|---|---|---|
| read published | ✓ | ✓ | ✓ | ✓ | ✓ |
| read drafts | | | ✓ | ✓ | ✓ |
| create / edit drafts | | | | ✓ | ✓ |
| publish / edit published / delete | | | | | ✓ |
| read audit log, manage roles | | | | | ✓ |

Audit log is append-only (written by trigger; nobody can insert/update/delete via API). The last admin cannot be removed.

MFA (aal2) is required for every role privilege (`20261203000000_require_mfa.sql`).

## Dashboard settings (current)
- Auth: public sign-ups **disabled** (invite only) ✅ · password ≥10 + a-z/A-Z/0-9 ✅ · Site URL/redirects = admin domain ✅ · TOTP MFA ✅
- Leaked-password protection ❌ (Pro plan only)
- Backups: Free plan has none → daily encrypted backup via `.github/workflows/db-backup.yml`
- Security headers are set by Vercel (`deploy/*/vercel.json`)
