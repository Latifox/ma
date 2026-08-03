# Maxpertise

AI-native security operations platform. Next.js App Router control plane with API routes as the backend, PostgreSQL via Prisma, Postgres RLS as a tenant-isolation backstop.

This is the Phase 1 foundation (issue MAX-6): identity/tenancy, integrations framework, incident queue, rule catalog, and audit events. See `docs/api-contract.md` for the endpoint reference the Frontend Engineer builds against.

## Stack

- Next.js App Router (route handlers as the API layer), TypeScript
- PostgreSQL, Prisma ORM (driver adapter: `@prisma/adapter-pg`)
- Session auth via an httpOnly cookie (opaque token, hashed at rest) — no third-party auth provider in Phase 1
- Zod for request validation

## Local setup

Requires Docker (for Postgres) and Node 20+.

```bash
docker run -d --name ma-postgres \
  -e POSTGRES_USER=ma -e POSTGRES_PASSWORD=ma -e POSTGRES_DB=ma \
  -p 5432:5432 postgres:16-alpine

cp .env.example .env   # adjust DATABASE_URL/APP_DATABASE_URL if your port differs

npm install
npm run db:migrate     # applies prisma/migrations, including RLS setup
npm run db:generate    # generates the Prisma client into src/generated/prisma
npm run dev
```

`DATABASE_URL` is the schema-owning role migrations run as. `APP_DATABASE_URL` is what the app actually connects as at runtime: a least-privilege `ma_app` Postgres role created by `prisma/migrations/20260720040000_rls_and_audit_grants` with no UPDATE/DELETE on `audit_events` and Row Level Security forced on every tenant-scoped table. Both are created automatically by that migration the first time it runs.

## Verifying a change

```bash
npm run lint
npx tsc --noEmit
npm test
npm run build
```

## Tenant isolation model

Every tenant-scoped repository call takes an explicit `SecurityContext` (`src/lib/security-context.ts`) resolved server-side from the session cookie — the browser never chooses tenant scope. Repository methods (`src/lib/repositories/*`) filter by `tenantId` via the `scoped()` helper (`src/lib/repositories/scope.ts`) as the primary check; Postgres RLS (`prisma/migrations/20260720040000_rls_and_audit_grants/migration.sql`) is the backstop in case that check is ever missed.

**Important:** never query an RLS-protected table through the bare `prisma` export in `src/lib/db.ts` — always go through `withTenant(tenantId, ...)`. See the warning comment on `withTenant` for why (a Postgres placeholder GUC reverts to `''`, not NULL, after its owning transaction commits, so a stray unscoped query on a reused pooled connection throws instead of just seeing zero rows).

## Docker / CI / observability

`docker compose up --build` runs the full stack (app + an isolated ephemeral Postgres, migrated and seeded with synthetic demo data) in containers, matching what CI's preview smoke test and the production `Dockerfile` both build. See `docs/deployment.md` for the CI/CD pipeline, preview-environment behavior, and the OpenTelemetry/Grafana observability baseline (`docker compose --profile observability up`).

## Known Phase 1 gaps (tracked, not silent)

- No cross-workspace switching within a session (`User.defaultWorkspaceId` — see schema comment); a user with multiple workspace memberships would need this as a follow-up.
- `Integration.testConnection` is a placeholder health check (valid-credential presence only) — real per-connector probes land once connector adapters exist.
- Auditor role's "time-bound" access window (PRD §3) isn't enforced yet — same session policy as every other role.
- No membership/role-management API yet (invite/remove members, assign roles) — only the org_owner seeded at registration exists today.
