# Maxpertise Phase 1 API contract

For the Frontend Engineer (MAX-7) to build against. All endpoints are same-origin Next.js route handlers; auth is an httpOnly session cookie, so `fetch(..., { credentials: "include" })` (default same-origin) is all that's needed — no bearer token to manage client-side.

## Conventions

- **Errors**: RFC 9457 `application/problem+json` body on every non-2xx response: `{ type, title, status, detail?, errors? }`. `errors` (field -> message[]) appears on 422 validation failures.
- **Pagination**: collection GETs take `?cursor=<id>&limit=<n>` (default 25, max 100) and return `{ data: T[], nextCursor: string | null }`. Pass `nextCursor` back as `cursor` for the next page; `null` means no more pages.
- **Idempotency**: every write (POST/PATCH) accepts an `Idempotency-Key` header. Replaying the same key + tenant + identical body returns the original response verbatim; the same key with a different body is a 422.
- **Optimistic concurrency**: mutable resources carry a `version` field. PATCH requires `expectedVersion` in the body; a mismatch is a 409.
- **Auth**: unauthenticated requests get 401; authenticated but missing the required permission get 403 (see the permission table below — deny-by-default, no admin bypass).

## Auth

| Method | Path | Body | Notes |
|---|---|---|---|
| POST | `/api/auth/register` | `{ email, password, displayName, organizationName, workspaceName, workspaceSlug }` | Creates Organization + Workspace + the 7 system roles, makes the caller `org_owner`, sets the session cookie. `password` min 12 chars. `workspaceSlug`: lowercase alphanumeric + single hyphens. 409 on duplicate email or taken slug. |
| POST | `/api/auth/login` | `{ email, password }` | Scopes the session to the user's default workspace (no cross-workspace switcher yet). 401 on bad credentials (same error for unknown email vs wrong password). |
| POST | `/api/auth/logout` | — | Revokes the session, clears the cookie. 204. |
| GET | `/api/auth/session` | — | `{ user, workspace, role: { key, permissions } }` or 401. Call on app load to decide signed-in vs signed-out UI, and to get `role.permissions` for client-side gating (still enforced server-side regardless). |

## Incidents (FR-02)

| Method | Path | Permission | Notes |
|---|---|---|---|
| GET | `/api/v1/incidents?status=&cursor=&limit=` | `incident.read` | `status` optional: `OPEN\|INVESTIGATING\|CONTAINED\|RESOLVED`. |
| GET | `/api/v1/incidents/:id` | `incident.read` | 404 if not found or belongs to another tenant (never distinguishable). |
| POST | `/api/v1/incidents` | `incident.write` | Ingest+dedupe entry point — see below. Returns 201 (new incident) or 200 (merged into an existing one). |
| PATCH | `/api/v1/incidents/:id` | `incident.write` (`incident.reopen` additionally required when `reopen: true`) | Field updates / lifecycle transition / reopen — see below. |

**POST body** (signal ingestion / manual open):
```json
{
  "title": "string",
  "severity": "LOW|MEDIUM|HIGH|CRITICAL",
  "confidence": 0,
  "source": "string",
  "dedupeKey": "string (optional — omit for an always-distinct manual incident)",
  "correlationWindowMinutes": 15,
  "entities": [],
  "evidenceRefs": [],
  "ruleDeploymentId": "uuid (optional — links a Signal row to a rule deployment)",
  "occurredAt": "RFC3339 (optional, defaults to now)"
}
```
A request whose `dedupeKey` matches an OPEN/INVESTIGATING incident created within the correlation window merges into it (confidence takes the max, severity takes the higher of the two, entities/evidenceRefs append) instead of opening a new one.

**PATCH body**:
```json
{
  "expectedVersion": 1,
  "status": "OPEN|INVESTIGATING|CONTAINED|RESOLVED (optional)",
  "severity": "... (optional)",
  "confidence": 0,
  "assigneeId": "uuid | null",
  "addNote": { "body": "string" },
  "reopen": true
}
```
Lifecycle: `OPEN -> INVESTIGATING|CONTAINED|RESOLVED`, `INVESTIGATING -> CONTAINED|RESOLVED|OPEN`, `CONTAINED -> RESOLVED|INVESTIGATING`. `RESOLVED` only returns to `INVESTIGATING` via `reopen: true` (increments `reopenedCount`, requires the separate `incident.reopen` permission). An invalid transition or version mismatch is a 409.

## Rules (FR-03)

| Method | Path | Permission | Notes |
|---|---|---|---|
| GET | `/api/v1/rules?cursor=&limit=` | `rule.read` | Includes `currentVersion` (the live/enabled version, or `null`). |
| GET | `/api/v1/rules/:id` | `rule.read` | Includes all `versions` (newest first) and `currentVersion`. |
| POST | `/api/v1/rules` | `rule.write` | Creates a Rule + its first `RuleVersion` (`sequence: 1`, `status: "DRAFT"`). Nothing is live until deployed. |
| POST | `/api/v1/rules/:id/versions` | `rule.write` | New immutable `RuleVersion` (next sequence), `status: "DRAFT"`. |
| POST | `/api/v1/rules/:id/deployments` | `rule.deploy` | `{ versionId, stage: "STAGED"|"ENABLED" }`. `ENABLED` repoints the rule's live version and archives whatever was previously enabled. |
| POST | `/api/v1/rules/:id/rollback` | `rule.deploy` | `{ toVersionId }` — repoints the live version at an older version (pointer swap, not a data rewrite); recorded as a `ROLLED_BACK`-stage deployment for audit history. |

`ruleType`: `QUERY | THRESHOLD | THREAT_MATCH | CODE | AI_ASSISTED`. `definition` is a free-form JSON object interpreted per `ruleType` (rule execution/simulation is Phase 2).

## Integrations (FR-07)

| Method | Path | Permission | Notes |
|---|---|---|---|
| GET | `/api/v1/integrations?cursor=&limit=` | `integration.read` | |
| GET | `/api/v1/integrations/:id` | `integration.read` | |
| POST | `/api/v1/integrations` | `integration.write` | `{ connectorType, name, scopes: [] }`. Starts `status: "PENDING"`. |
| PATCH | `/api/v1/integrations/:id` | `integration.write` | `{ expectedVersion, name?, scopes?, status?: "ACTIVE"|"DISABLED" }`. |
| POST | `/api/v1/integrations/:id/credentials` | `integration.credential.write` | `{ kind: "OAUTH2"|"API_KEY", secretRef, scopes: [], expiresAt? }`. `secretRef` is a pointer into the secrets service — **never send the raw secret to this API**; exchange it server-side/out-of-band first. |
| POST | `/api/v1/integrations/:id/test` | `integration.test` | Runs a connection health check, updates `healthStatus`/`healthCheckedAt`/`status`. Phase 1 checks for a non-expired credential only — real per-connector probes are a follow-up (see README "Known Phase 1 gaps"). |

## Permission reference (deny-by-default — see `src/lib/permissions.ts`)

| Permission | org_owner | security_admin | soc_manager | detection_engineer | analyst | executive_viewer | auditor |
|---|:-:|:-:|:-:|:-:|:-:|:-:|:-:|
| incident.read | * | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| incident.write | * | | ✓ | | ✓ | | |
| incident.reopen | * | | ✓ | | ✓ | | |
| rule.read | * | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| rule.write | * | | | ✓ | | | |
| rule.deploy | * | | | ✓ | | | |
| integration.read | * | ✓ | | | ✓ | ✓ | ✓ |
| integration.write | * | ✓ | | | | | |
| integration.credential.write | * | ✓ | | | | | |
| integration.test | * | ✓ | | | | | |
| audit.read | * | ✓ | ✓ | | | ✓ | ✓ |
| audit.export | * | | | | | | ✓ |
| role.manage | * | ✓ | | | | | |
| membership.manage | * | ✓ | | | | | |

`org_owner` carries the literal wildcard `"*"` — it is the only role that does. `role.manage`/`membership.manage` and an `audit.read`/`audit.export` HTTP surface are not exposed yet in Phase 1 (no admin/audit-export routes) even though the permission strings exist for forward compatibility with Phase 2's admin module.
