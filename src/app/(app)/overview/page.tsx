import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { resolveSecurityContext } from "@/lib/security-context";
import { getOverviewData } from "@/lib/view/overview";
import { KpiCard } from "@/components/ui/kpi-card";
import { Card, CardHeader } from "@/components/ui/card";
import { BarChart } from "@/components/ui/bar-chart";
import { SeverityBadge, IncidentStatusChip } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { formatRelativeTime } from "@/lib/view/format";

export const metadata = { title: "Overview · Maxpertise" };

export default async function OverviewPage() {
  const ctx = await resolveSecurityContext();
  if (!ctx) return null;
  const data = await getOverviewData(ctx);

  const hasAnyData = data.totalIntegrations > 0 || data.totalRules > 0 || data.priorityIncidents.length > 0;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold text-text-primary">Overview</h1>
        <p className="text-sm text-text-secondary">What needs your attention right now.</p>
      </div>

      {!hasAnyData ? (
        <EmptyState
          Icon={ShieldAlert}
          title="Connect your first integration to start seeing signals"
          description="Once a data source is streaming events, incidents, rule coverage, and posture will show up here."
          actionHref="/integrations"
          actionLabel="Go to integrations"
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard label="Active incidents" value={data.activeIncidents} href="/incidents?status=OPEN" />
            <KpiCard
              label="Critical"
              value={data.criticalIncidents}
              href="/incidents"
              tone={data.criticalIncidents > 0 ? "critical" : "neutral"}
            />
            <KpiCard label="Enabled rules" value={`${data.enabledRules} / ${data.totalRules}`} href="/rules" />
            <KpiCard
              label="Integrations healthy"
              value={`${data.healthyIntegrations} / ${data.totalIntegrations}`}
              href="/integrations"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader title="Threat volume (7 days)" />
              <BarChart
                title="Incidents opened per day"
                data={data.dailyIncidentVolume.map((d) => ({
                  label: new Date(d.day).toLocaleDateString(undefined, { weekday: "short" }),
                  value: d.count,
                }))}
              />
            </Card>

            <Card>
              <CardHeader title="Rule coverage" />
              {data.totalRules === 0 ? (
                <p className="text-sm text-text-secondary">No rules created yet.</p>
              ) : (
                <div className="flex flex-col gap-3">
                  <div className="flex h-2 overflow-hidden rounded-full bg-surface-raised">
                    <div
                      className="bg-status-success"
                      style={{ width: `${(data.ruleCoverage.enabled / data.totalRules) * 100}%` }}
                    />
                    <div
                      className="bg-status-warning"
                      style={{ width: `${(data.ruleCoverage.staged / data.totalRules) * 100}%` }}
                    />
                    <div
                      className="bg-text-secondary"
                      style={{ width: `${(data.ruleCoverage.draft / data.totalRules) * 100}%` }}
                    />
                  </div>
                  <dl className="flex flex-col gap-1 text-sm">
                    <div className="flex justify-between">
                      <dt className="text-text-secondary">Enabled</dt>
                      <dd className="text-text-primary">{data.ruleCoverage.enabled}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-text-secondary">Staged</dt>
                      <dd className="text-text-primary">{data.ruleCoverage.staged}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-text-secondary">Draft</dt>
                      <dd className="text-text-primary">{data.ruleCoverage.draft}</dd>
                    </div>
                  </dl>
                  <Link href="/rules" className="text-sm font-medium text-brand-primary">
                    View rule catalog
                  </Link>
                </div>
              )}
            </Card>
          </div>

          <Card>
            <CardHeader title="Priority incidents" action={<Link href="/incidents" className="text-sm font-medium text-brand-primary">View all</Link>} />
            {data.priorityIncidents.length === 0 ? (
              <p className="text-sm text-text-secondary">No open or investigating incidents.</p>
            ) : (
              <ul className="flex flex-col divide-y divide-border-default">
                {data.priorityIncidents.map((incident) => (
                  <li key={incident.id}>
                    <Link
                      href={`/incidents/${incident.id}`}
                      className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
                        <SeverityBadge severity={incident.severity as never} />
                        <span className="text-sm font-medium text-text-primary">{incident.title}</span>
                      </div>
                      <div className="flex items-center gap-3 text-sm text-text-secondary">
                        <IncidentStatusChip status={incident.status} />
                        <span>{formatRelativeTime(incident.createdAt)}</span>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <CardHeader title="Agent automations" />
            <p className="text-sm text-text-secondary">
              Automation impact reporting arrives in Phase 3 (Sentinel copilot &amp; agent runtime).
            </p>
          </Card>
        </>
      )}
    </div>
  );
}
