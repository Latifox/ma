-- CreateTable
CREATE TABLE "idempotency_keys" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "method" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "request_hash" TEXT NOT NULL,
    "response_status" INTEGER NOT NULL,
    "response_body" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "idempotency_keys_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "idempotency_keys_tenant_id_key_key" ON "idempotency_keys"("tenant_id", "key");

-- Same defense-in-depth pattern as migration 20260720040000_rls_and_audit_grants.
-- `ma_app` isn't created until that later migration, so on a fresh database
-- (fresh `prisma migrate deploy` run, e.g. an ephemeral preview/CI database)
-- applying migrations in order hits this GRANT before the role exists.
-- Mirror the same idempotent CREATE ROLE guard here so migration order
-- doesn't matter; the later migration's guard is then a no-op.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'ma_app') THEN
    CREATE ROLE ma_app LOGIN PASSWORD 'ma_app';
  END IF;
END
$$;

GRANT SELECT, INSERT ON idempotency_keys TO ma_app;

ALTER TABLE idempotency_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE idempotency_keys FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON idempotency_keys
  USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
  WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);
