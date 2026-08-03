import { notFound } from "next/navigation";
import { resolveSecurityContext } from "@/lib/security-context";
import { withTenant } from "@/lib/db";
import { IntegrationRepository } from "@/lib/repositories/integration-repository";
import { getIntegrationCredentials } from "@/lib/view/integrations";
import { titleCase, formatRelativeTime, formatDateTime, isOlderThan } from "@/lib/view/format";
import { Card, CardHeader } from "@/components/ui/card";
import { IntegrationStatusChip, HealthChip } from "@/components/ui/badge";
import { TestConnectionButton } from "@/components/integrations/test-connection-button";
import { StatusToggle } from "@/components/integrations/status-toggle";
import { CredentialForm } from "@/components/integrations/credential-form";

export default async function IntegrationDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await resolveSecurityContext();
  if (!ctx) return null;

  const [integration, credentials] = await Promise.all([
    withTenant(ctx.tenantId, (db) => IntegrationRepository.findById(ctx, db, id)),
    getIntegrationCredentials(ctx, id),
  ]);
  if (!integration) notFound();

  const isLagging =
    integration.status === "ACTIVE" &&
    integration.healthCheckedAt !== null &&
    isOlderThan(integration.healthCheckedAt, 60 * 60 * 1000);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-default pb-4">
        <div>
          <h1 className="text-xl font-semibold text-text-primary">{integration.name}</h1>
          <p className="text-sm text-text-secondary">{titleCase(integration.connectorType)}</p>
        </div>
        <div className="flex items-center gap-2">
          <IntegrationStatusChip status={integration.status} />
          <HealthChip health={integration.healthStatus} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="flex flex-col gap-6 lg:col-span-2">
          <Card>
            <CardHeader title="Health" />
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
              <dt className="text-text-secondary">Status</dt>
              <dd className="text-text-primary"><IntegrationStatusChip status={integration.status} /></dd>
              <dt className="text-text-secondary">Health</dt>
              <dd className="text-text-primary"><HealthChip health={integration.healthStatus} /></dd>
              <dt className="text-text-secondary">Last checked</dt>
              <dd className="text-text-primary">
                {integration.healthCheckedAt ? formatRelativeTime(integration.healthCheckedAt) : "Never"}
              </dd>
              {integration.healthDetail ? (
                <>
                  <dt className="text-text-secondary">Detail</dt>
                  <dd className="text-text-primary">{integration.healthDetail}</dd>
                </>
              ) : null}
            </dl>
            {isLagging ? (
              <p className="mt-3 rounded-md border border-status-warning/40 bg-status-warning/10 px-3 py-2 text-sm text-status-warning">
                No successful check in over an hour — expected roughly every check interval. Run a test connection.
              </p>
            ) : null}
            <div className="mt-4">
              <TestConnectionButton integrationId={integration.id} />
            </div>
          </Card>

          <Card>
            <CardHeader title="Schema mapping" />
            <p className="text-sm text-text-secondary">
              Raw → canonical field mapping (schema version {integration.schemaMappingVersion}) is generated once
              per-connector adapters land — Phase 1 retains all raw evidence unmapped in the meantime, so nothing
              is discarded.
            </p>
          </Card>
        </div>

        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader title="Status" />
            <StatusToggle integrationId={integration.id} status={integration.status} version={integration.version} />
          </Card>

          <Card>
            <CardHeader title="Permissions & scopes" />
            {integration.scopes.length === 0 ? (
              <p className="text-sm text-text-secondary">No scopes recorded.</p>
            ) : (
              <ul className="flex flex-wrap gap-1.5">
                {integration.scopes.map((scope) => (
                  <li key={scope} className="rounded-full border border-border-default px-2 py-0.5 text-xs text-text-secondary">
                    {scope}
                  </li>
                ))}
              </ul>
            )}
            {credentials.length > 0 ? (
              <ul className="mt-3 flex flex-col gap-2 border-t border-border-default pt-3 text-xs text-text-secondary">
                {credentials.map((c) => (
                  <li key={c.id} className="flex justify-between">
                    <span>{c.kind}</span>
                    <span>{c.expiresAt ? `Expires ${formatDateTime(c.expiresAt)}` : "No expiry"}</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </Card>

          <Card>
            <CardHeader title={credentials.length > 0 ? "Rotate credentials" : "Add credential"} />
            <CredentialForm integrationId={integration.id} hasExisting={credentials.length > 0} />
          </Card>
        </div>
      </div>
    </div>
  );
}
