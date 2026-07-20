import type { SecurityContext } from "@/lib/security-context";

/**
 * Every repository read/write goes through this instead of hand-writing
 * `tenantId: ctx.tenantId` per call site (ADR §1: a missing filter should be
 * a build-time miss, not a runtime one). This is defense in depth *on top
 * of* Postgres RLS (migration 20260720040000_rls_and_audit_grants) — not a
 * substitute for it.
 */
export function scoped<T extends object>(ctx: SecurityContext, where: T): T & { tenantId: string } {
  return { ...where, tenantId: ctx.tenantId };
}
