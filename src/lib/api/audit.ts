import type { Db } from "@/lib/db";
import type { SecurityContext } from "@/lib/security-context";

export interface AuditEventInput {
  action: string; // e.g. "incident.status_changed", "rule.version_created"
  targetType: string;
  targetId?: string;
  payloadRef?: unknown;
}

/**
 * Every sensitive read and every mutation writes exactly one AuditEvent row
 * in the same transaction as the operation it records (FR-08: "Immutable
 * audit events for reads of sensitive evidence and all mutations"). Callers
 * pass the same `db` transaction handle they used for the mutation so a
 * failed write can never produce an orphaned audit row or vice versa.
 */
export async function recordAuditEvent(db: Db, ctx: SecurityContext, event: AuditEventInput): Promise<void> {
  await db.auditEvent.create({
    data: {
      tenantId: ctx.tenantId,
      actorId: ctx.userId,
      actorType: "user",
      action: event.action,
      targetType: event.targetType,
      targetId: event.targetId,
      payloadRef: event.payloadRef === undefined ? undefined : (event.payloadRef as object),
    },
  });
}
