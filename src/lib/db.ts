import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Prisma } from "@/generated/prisma/client";

// Connects as `ma_app` (APP_DATABASE_URL) — the least-privilege runtime role
// with no UPDATE/DELETE on audit_events and RLS forced on every tenant table
// (see prisma/migrations/20260720040000_rls_and_audit_grants). Schema
// migrations run separately as the owning role via DATABASE_URL.
const connectionString = process.env.APP_DATABASE_URL;
if (!connectionString) {
  throw new Error("APP_DATABASE_URL is not set");
}

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createClient() {
  const adapter = new PrismaPg({ connectionString });
  return new PrismaClient({ adapter });
}

export const prisma = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

export type Db = Prisma.TransactionClient;

/**
 * Every mutation/query that touches a tenant-scoped table must run inside
 * this helper. It pins a single pooled connection for the lifetime of the
 * transaction and sets `app.tenant_id` on it via `set_config(..., true)`
 * (transaction-local), which Postgres RLS policies key off as the backstop
 * enforcement layer described in the ADR (issue 3ed1dc5c, §1). Application
 * code still must filter by tenantId itself — RLS is defense in depth, not
 * the primary check.
 */
/**
 * Never query an RLS-protected table (anything with a `tenant_id` column,
 * or `workspaces` itself — see the loop in migration
 * 20260720040000_rls_and_audit_grants) through the bare `prisma` export
 * above. A Postgres placeholder GUC like `app.tenant_id` reverts to `''`
 * (not NULL) once its owning transaction commits, so a later unscoped query
 * that reuses the same pooled connection throws a UUID-cast error instead
 * of just seeing zero rows. `users` and `sessions` are the only tables safe
 * to query unscoped — everything else must go through `withTenant`.
 */
export async function withTenant<T>(
  tenantId: string,
  fn: (db: Db) => Promise<T>
): Promise<T> {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.tenant_id', ${tenantId}, true)`;
    return fn(tx);
  });
}
