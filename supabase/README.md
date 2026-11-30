# Supabase (Phase 4 — Production Admin backend)

Project: **AumMondex-Dev** (`prilbkomcgeyiimwhtdm`, ap-northeast-1). No production project / deployment yet.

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

## Required dashboard settings before going online (cannot be set from this repo)
- Auth → **disable public sign-ups** (invite users instead); enable leaked-password protection; consider MFA for admins
- Auth → set Site URL / redirect URLs to the admin domain
- Database → backups: Free plan has no automatic downloadable backups → use `npm run db:backup` on a schedule or upgrade for daily/PITR
- Hosting must send headers: `Content-Security-Policy` (incl. `frame-ancestors 'none'`), `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`
