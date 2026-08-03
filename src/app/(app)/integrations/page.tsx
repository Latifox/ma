import { resolveSecurityContext } from "@/lib/security-context";
import { withTenant } from "@/lib/db";
import { IntegrationRepository } from "@/lib/repositories/integration-repository";
import { toIntegrationListItem } from "@/lib/view/integrations";
import { IntegrationGrid } from "@/components/integrations/integration-grid";
import { ConnectDialog } from "@/components/integrations/connect-dialog";
import { CursorPagination } from "@/components/ui/pagination";

export const metadata = { title: "Integrations · Maxpertise" };

export default async function IntegrationsPage({
  searchParams,
}: {
  searchParams: Promise<{ cursor?: string }>;
}) {
  const { cursor } = await searchParams;
  const ctx = await resolveSecurityContext();
  if (!ctx) return null;

  const page = await withTenant(ctx.tenantId, (db) => IntegrationRepository.list(ctx, db, { cursor, limit: 25 }));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-text-primary">Integrations</h1>
          <p className="text-sm text-text-secondary">Connect and monitor your security data sources.</p>
        </div>
        <ConnectDialog />
      </div>

      <IntegrationGrid integrations={page.data.map(toIntegrationListItem)} />

      <CursorPagination basePath="/integrations" currentParams={{}} nextCursor={page.nextCursor} onFirstPage={!cursor} />
    </div>
  );
}
