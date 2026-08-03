import "server-only";
import { withTenant } from "@/lib/db";
import type { SecurityContext } from "@/lib/security-context";

// Read-only view model for the Overview dashboard (FR-01). This composes
// data across incidents/rules/integrations for display purposes only — it
// does not belong to any single domain repository, so it lives here rather
// than in src/lib/repositories/* (kept independent of provider payloads per
// the architecture doc's repository-evolution guidance).

export interface OverviewData {
  activeIncidents: number;
  criticalIncidents: number;
  enabledRules: number;
  totalRules: number;
  healthyIntegrations: number;
  totalIntegrations: number;
  priorityIncidents: Array<{
    id: string;
    title: string;
    severity: string;
    confidence: number;
    status: string;
    createdAt: Date;
    assigneeId: string | null;
  }>;
  ruleCoverage: { draft: number; staged: number; enabled: number };
  dailyIncidentVolume: Array<{ day: string; count: number }>;
}

const SEVERITY_ORDER = ["CRITICAL", "HIGH", "MEDIUM", "LOW"] as const;

export async function getOverviewData(ctx: SecurityContext): Promise<OverviewData> {
  return withTenant(ctx.tenantId, async (db) => {
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    const [
      activeIncidents,
      criticalIncidents,
      enabledRules,
      totalRules,
      draftVersions,
      stagedVersions,
      healthyIntegrations,
      totalIntegrations,
      priorityIncidentsRaw,
      recentIncidents,
    ] = await Promise.all([
      db.incident.count({
        where: { tenantId: ctx.tenantId, status: { in: ["OPEN", "INVESTIGATING"] } },
      }),
      db.incident.count({
        where: { tenantId: ctx.tenantId, severity: "CRITICAL", status: { not: "RESOLVED" } },
      }),
      db.rule.count({ where: { tenantId: ctx.tenantId, currentVersionId: { not: null } } }),
      db.rule.count({ where: { tenantId: ctx.tenantId } }),
      db.ruleVersion.count({ where: { tenantId: ctx.tenantId, status: "DRAFT" } }),
      db.ruleVersion.count({ where: { tenantId: ctx.tenantId, status: "STAGED" } }),
      db.integration.count({ where: { tenantId: ctx.tenantId, healthStatus: "HEALTHY" } }),
      db.integration.count({ where: { tenantId: ctx.tenantId } }),
      db.incident.findMany({
        where: { tenantId: ctx.tenantId, status: { in: ["OPEN", "INVESTIGATING"] } },
        orderBy: [{ createdAt: "desc" }],
        take: 20,
      }),
      db.incident.findMany({
        where: { tenantId: ctx.tenantId, createdAt: { gte: sevenDaysAgo } },
        select: { createdAt: true },
      }),
    ]);

    const priorityIncidents = priorityIncidentsRaw
      .sort((a, b) => {
        const sevDiff = SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity);
        if (sevDiff !== 0) return sevDiff;
        return b.createdAt.getTime() - a.createdAt.getTime();
      })
      .slice(0, 5)
      .map((incident) => ({
        id: incident.id,
        title: incident.title,
        severity: incident.severity,
        confidence: incident.confidence,
        status: incident.status,
        createdAt: incident.createdAt,
        assigneeId: incident.assigneeId,
      }));

    const dayBuckets = new Map<string, number>();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
      dayBuckets.set(d.toISOString().slice(0, 10), 0);
    }
    for (const row of recentIncidents) {
      const key = row.createdAt.toISOString().slice(0, 10);
      if (dayBuckets.has(key)) dayBuckets.set(key, (dayBuckets.get(key) ?? 0) + 1);
    }

    return {
      activeIncidents,
      criticalIncidents,
      enabledRules,
      totalRules,
      healthyIntegrations,
      totalIntegrations,
      priorityIncidents,
      ruleCoverage: { draft: draftVersions, staged: stagedVersions, enabled: enabledRules },
      dailyIncidentVolume: Array.from(dayBuckets.entries()).map(([day, count]) => ({ day, count })),
    };
  });
}
