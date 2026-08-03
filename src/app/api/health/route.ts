import { prisma } from "@/lib/db";

// Infra liveness/readiness probe (Docker HEALTHCHECK, orchestrator probes,
// preview-environment smoke tests). Not a domain endpoint, so it lives
// outside /api/v1 and skips SecurityContext/tenant scoping entirely — it
// only proves the process is up and can reach Postgres via the unscoped
// `prisma` export, which is safe here per the warning in lib/db.ts since
// this issues no tenant-table query.
export async function GET(): Promise<Response> {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return Response.json({ status: "ok" }, { status: 200 });
  } catch {
    return Response.json({ status: "error" }, { status: 503 });
  }
}
