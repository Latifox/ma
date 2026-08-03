# Deployment, environments, and observability

Owner: DevOps/Deployment Engineer (issue MAX-8). This is the Phase 1 foundation — CI/CD, containerization, local/preview environment parity, and an observability baseline that a real deploy target and vendor can be layered onto later.

## CI/CD pipeline (`.github/workflows/ci.yml`)

Runs on every push to `main` and every PR:

1. **`verify` job** — against a real ephemeral Postgres service container (not mocked): `npm ci`, `prisma generate`, `prisma migrate deploy` (applies every migration to a *fresh* database, in order — this is what caught a real bug, see "Known issues fixed" below), `npm run lint`, `tsc --noEmit`, `npm test`, `npm run build`. This is the PRD §11 acceptance gate: lint, tests, and production build must pass.
2. **`docker-build` job** — builds the production `Dockerfile` (no push) on every PR so a broken image build fails CI instead of surfacing at deploy time.

## Preview environments (`.github/workflows/preview.yml`, `docker-compose.yml`)

Every PR boots the full stack — containerized app + an isolated, ephemeral Postgres, migrated and seeded with **synthetic-only** data (`prisma/seed.ts`, reuses the app's own registration path so seeded data satisfies the same invariants as real signups) — and smoke-tests `/api/health` until the container reports Docker-healthy. The database has no named volume; `docker compose down` throws it away by construction, so there's no cross-run state to leak between previews.

This validates the environment boots correctly end-to-end but **does not publish a reachable preview URL** — that needs a hosting target. See "What's not done" below.

Local usage:

```bash
docker compose up --build          # app on http://localhost:3000, seeded demo login:
                                    #   demo@maxpertise.preview / preview-only-not-a-real-secret
docker compose down -v             # throw the ephemeral DB away
```

## Containerization (`Dockerfile`)

Multi-stage build (`deps` → `builder` → `runner`) producing a minimal image from Next.js's `output: "standalone"` trace (`next.config.ts`). Runs as a non-root user, exposes `3000`, and has a `HEALTHCHECK` against `/api/health`. No secrets are baked into the image — the `builder` stage's env vars are build-time placeholders only (nothing in that stage opens a real DB connection; Prisma's `pg` driver adapter connects lazily), and they never reach the `runner` stage.

## Observability baseline

- **Traces**: `src/instrumentation.ts` registers OpenTelemetry via `@vercel/otel` on server start and exports OTLP/HTTP to `OTEL_EXPORTER_OTLP_ENDPOINT` when set. With no endpoint configured (the default), tracing still runs in-process but exports nowhere — a safe no-op rather than a hard dependency on a collector being reachable.
- **Structured logs**: `src/lib/observability/logger.ts` is a small dependency-free JSON logger (one object per line, correlated with the active trace/span ID) any log collector can ingest without a parser plugin. It is **not wired into existing routes** — that's an adoption decision for the Backend Engineer to make where it's useful (audit trail, request logging), not something DevOps should retrofit into business logic.
- **Error capture**: `instrumentation.ts` also exports `onRequestError`, so uncaught route/RSC/Server Action errors are captured next to the request trace that caused them instead of only going to console.
- **SLO dashboard baseline**: `docker-compose.yml --profile observability` adds an otel-collector → Tempo (traces) + Prometheus (RED metrics, derived from the same traces via the collector's `spanmetrics` connector — no separate app-side metrics instrumentation needed) → Grafana stack, with a pre-provisioned "SLO overview (RED)" dashboard (`observability/grafana/dashboards/slo-overview.json`): request rate, 5xx error rate, and p50/p95/p99 latency, overall and by route. Verified end-to-end locally (traces flow in, `http_calls_total`/`http_duration_milliseconds_bucket` populate, dashboard queries return data).

  ```bash
  docker compose --profile observability up --build
  # Grafana: http://localhost:3001 (anonymous viewer access, no login needed)
  ```

- **Immutable audit sink**: already implemented at the data layer (Backend Engineer, MAX-6) — `audit_events` is append-only via a Postgres grant with no `UPDATE`/`DELETE` for the `ma_app` runtime role (`prisma/migrations/20260720040000_rls_and_audit_grants`). Nothing further needed from DevOps here; noted for completeness against the architecture doc's observability requirement.

## Known issues fixed in this pass

`prisma/migrations/20260720035741_idempotency_keys/migration.sql` granted table privileges to the `ma_app` role before that role existed — it's created two migrations later, in `20260720040000_rls_and_audit_grants`. `prisma migrate deploy` against a genuinely fresh database (exactly the ephemeral-preview-DB and CI scenario this issue is about) failed with `role "ma_app" does not exist`. Fixed by adding the same idempotent `CREATE ROLE IF NOT EXISTS` guard already used in the later migration, so migration order no longer matters. Flagging for the Backend Engineer since it's their migration file — no other change made to it.

## What's not done (needs a human decision, not more DevOps work)

- **No real hosting target is bound to this project.** The architecture doc's recommended stack is Vercel; nothing here provisions a Vercel (or any other) account, project, or preview-URL-per-PR wiring — that needs an account and secrets a human has to provide. `docker-compose.yml` + the Dockerfile are deploy-target-agnostic on purpose so whichever target gets chosen (Vercel, Fly, ECS, Cloud Run, self-hosted) can consume the same image.
- **No production environment, secrets manager, or `SESSION_SECRET` rotation policy** — Phase 1 scope per this issue was CI/CD + environments + observability baseline, not a production cutover, and squad instructions require explicit human confirmation before anything production-affecting.
- **Observability vendor**: the local/preview stack (Tempo/Prometheus/Grafana) is real and self-hosted so it needs no external account, but production would likely repoint `OTEL_EXPORTER_OTLP_ENDPOINT` at a hosted vendor (Datadog, Honeycomb, Grafana Cloud, etc.) — that's a vendor/cost decision, not a technical blocker.
- **Backup/recovery**: no automated Postgres backup job exists yet since there's no production database to back up. Once a hosting target is chosen, most managed Postgres offerings (RDS, Neon, Supabase, etc.) include point-in-time recovery out of the box; the NFR target is RPO ≤15m / RTO ≤1h for the control plane.

## Rollback plan for this issue's changes

Every change here is additive (new files) except: `next.config.ts` (`output: "standalone"` — reverting drops the Docker standalone trace but doesn't affect `next dev`/`next start`), `package.json` (new `db:seed` script, new `@vercel/otel`/`@opentelemetry/api` deps, `allowScripts` needed for `npm ci` to run Prisma's/sharp's postinstall non-interactively under npm 11), and the one migration file above. None of it touches application routes, repositories, or permissions. To roll back: revert this issue's commit(s); nothing here has been deployed anywhere with state to migrate back.
