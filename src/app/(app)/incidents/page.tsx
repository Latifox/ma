import { resolveSecurityContext } from "@/lib/security-context";
import { withTenant } from "@/lib/db";
import { IncidentRepository } from "@/lib/repositories/incident-repository";
import { toIncidentListItem } from "@/lib/view/incidents";
import { IncidentQueueTable } from "@/components/incidents/incident-queue-table";
import { FilterTabs } from "@/components/ui/filter-tabs";
import { CursorPagination } from "@/components/ui/pagination";
import { INCIDENT_STATUSES } from "@/lib/domain-enums";

export const metadata = { title: "Incidents · Maxpertise" };

const STATUS_OPTIONS = [
  { value: "", label: "All" },
  ...INCIDENT_STATUSES.map((s) => ({ value: s, label: s.charAt(0) + s.slice(1).toLowerCase() })),
];

export default async function IncidentsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; cursor?: string }>;
}) {
  const { status, cursor } = await searchParams;
  const ctx = await resolveSecurityContext();
  if (!ctx) return null;

  const validStatus = status && (INCIDENT_STATUSES as readonly string[]).includes(status) ? status : undefined;

  const page = await withTenant(ctx.tenantId, (db) =>
    IncidentRepository.list(ctx, db, { status: validStatus as never, cursor, limit: 25 })
  );

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-semibold text-text-primary">Incidents</h1>
        <p className="text-sm text-text-secondary">Queue of open work across your workspace.</p>
      </div>

      <FilterTabs basePath="/incidents" paramName="status" options={STATUS_OPTIONS} active={validStatus} />

      <IncidentQueueTable incidents={page.data.map(toIncidentListItem)} />

      <CursorPagination
        basePath="/incidents"
        currentParams={{ status: validStatus }}
        nextCursor={page.nextCursor}
        onFirstPage={!cursor}
      />
    </div>
  );
}
