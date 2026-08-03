import "server-only";
import { withTenant, type Db } from "@/lib/db";
import type { SecurityContext } from "@/lib/security-context";
import { hasPermission } from "@/lib/permissions";

// UI view model for an incident row — decoupled from the Prisma row shape
// (dates as ISO strings so it serializes cleanly across the server/client
// boundary, JSON columns narrowed to what the UI actually reads).
export interface IncidentListItem {
  id: string;
  title: string;
  severity: string;
  status: string;
  confidence: number;
  source: string;
  assigneeId: string | null;
  entityCount: number;
  createdAt: string;
  version: number;
}

interface RawIncident {
  id: string;
  title: string;
  severity: string;
  status: string;
  confidence: number;
  source: string;
  assigneeId: string | null;
  entities: unknown;
  createdAt: Date;
  version: number;
}

export function toIncidentListItem(row: RawIncident): IncidentListItem {
  return {
    id: row.id,
    title: row.title,
    severity: row.severity,
    status: row.status,
    confidence: row.confidence,
    source: row.source,
    assigneeId: row.assigneeId,
    entityCount: Array.isArray(row.entities) ? row.entities.length : 0,
    createdAt: row.createdAt.toISOString(),
    version: row.version,
  };
}

export interface IncidentNote {
  authorId: string;
  body: string;
  at: string;
}

export interface AssignableMember {
  id: string;
  displayName: string;
  roleName: string;
}

/**
 * Members whose role carries `incident.write` — the design spec's "Analyst /
 * SOC Manager / Security Administrator" assignee combobox, expressed as a
 * permission check rather than a hardcoded role-key list so it stays correct
 * if a workspace's custom roles diverge from the seeded system roles.
 */
export async function getAssignableMembers(ctx: SecurityContext): Promise<AssignableMember[]> {
  return withTenant(ctx.tenantId, async (db: Db) => {
    const memberships = await db.membership.findMany({
      where: { tenantId: ctx.tenantId, status: "ACTIVE" },
      include: { user: true, role: true },
    });
    return memberships
      .filter((m) => hasPermission(m.role.permissions, "incident.write"))
      .map((m) => ({ id: m.userId, displayName: m.user.displayName, roleName: m.role.name }));
  });
}
