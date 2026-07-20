-- Defense-in-depth tenant isolation (ADR §1) + append-only audit sink (FR-08).
--
-- Primary enforcement is the application repository layer: every repository
-- method takes an explicit SecurityContext and a shared query-builder helper
-- injects `WHERE tenant_id = ctx.tenantId`. RLS below is the backstop for
-- when that check is ever missed — it re-checks tenant_id at the database
-- connection level using the `app.tenant_id` session setting that the
-- connection pool sets per request from SecurityContext.tenantId.
--
-- The app runtime connects as `ma_app`, a least-privilege role: no
-- UPDATE/DELETE on audit_events (nothing should ever mutate an audit row),
-- and no BYPASSRLS. Migrations still run as the schema-owning role
-- (DATABASE_URL), never as ma_app.

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'ma_app') THEN
    CREATE ROLE ma_app LOGIN PASSWORD 'ma_app';
  END IF;
END
$$;

GRANT CONNECT ON DATABASE ma TO ma_app;
GRANT USAGE ON SCHEMA public TO ma_app;

-- Standard CRUD on every table except the append-only audit sink.
GRANT SELECT, INSERT, UPDATE, DELETE ON
  users,
  sessions,
  organizations,
  workspaces,
  roles,
  memberships,
  integrations,
  connector_credentials,
  rules,
  rule_versions,
  rule_deployments,
  signals,
  incidents
TO ma_app;

-- audit_events: insert + read only. No UPDATE/DELETE grant at all, so a
-- compromised or buggy app-layer code path cannot alter or erase audit
-- history even if it tried.
GRANT SELECT, INSERT ON audit_events TO ma_app;

ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO ma_app;

-- Tenant-scoped tables (tenant_id column present): enable RLS, force it even
-- for the table owner, and scope every row to the current session's tenant.
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'roles',
    'memberships',
    'integrations',
    'connector_credentials',
    'rules',
    'rule_versions',
    'rule_deployments',
    'signals',
    'incidents',
    'audit_events'
  ]
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format(
      'CREATE POLICY tenant_isolation ON %I USING (tenant_id = current_setting(''app.tenant_id'', true)::uuid) WITH CHECK (tenant_id = current_setting(''app.tenant_id'', true)::uuid)',
      t
    );
  END LOOP;
END
$$;

-- `workspaces.tenant_id` doesn't exist as a column (a workspace IS the
-- tenant boundary) — its own id is the tenant id, so its policy compares id.
ALTER TABLE workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE workspaces FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON workspaces
  USING (id = current_setting('app.tenant_id', true)::uuid)
  WITH CHECK (id = current_setting('app.tenant_id', true)::uuid);

-- Cross-tenant/impersonation admin access (audited, not a bypass flag) is
-- expected to use a dedicated policy in a later phase; Phase 1 has no such
-- path so none is added here.
