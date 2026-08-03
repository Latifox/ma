import { notFound } from "next/navigation";
import { resolveSecurityContext } from "@/lib/security-context";
import { withTenant } from "@/lib/db";
import { IncidentRepository } from "@/lib/repositories/incident-repository";
import { getAssignableMembers, type IncidentNote } from "@/lib/view/incidents";
import { hasPermission } from "@/lib/permissions";
import { Card, CardHeader } from "@/components/ui/card";
import { SeverityBadge } from "@/components/ui/badge";
import { StatusStepper } from "@/components/incidents/status-stepper";
import { AssigneeSelect } from "@/components/incidents/assignee-select";
import { NoteForm } from "@/components/incidents/note-form";
import { Timeline } from "@/components/incidents/timeline";
import { EntitiesList, EvidenceList } from "@/components/incidents/evidence-list";
import { formatRelativeTime } from "@/lib/view/format";

export default async function IncidentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await resolveSecurityContext();
  if (!ctx) return null;

  const [incident, members] = await Promise.all([
    withTenant(ctx.tenantId, (db) => IncidentRepository.findById(ctx, db, id)),
    getAssignableMembers(ctx),
  ]);
  if (!incident) notFound();

  const notes = (Array.isArray(incident.notes) ? incident.notes : []) as unknown as IncidentNote[];
  const entities = Array.isArray(incident.entities) ? incident.entities : [];
  const evidenceRefs = Array.isArray(incident.evidenceRefs) ? incident.evidenceRefs : [];
  const canReopen = hasPermission(ctx.role.permissions, "incident.reopen");

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 border-b border-border-default pb-4">
        <div className="flex flex-wrap items-center gap-3">
          <SeverityBadge severity={incident.severity as never} />
          <h1 className="text-xl font-semibold text-text-primary">{incident.title}</h1>
        </div>
        <p className="text-sm text-text-secondary">
          Opened {formatRelativeTime(incident.createdAt)} from {incident.source} &middot; Confidence {incident.confidence}%
        </p>
        <StatusStepper incidentId={incident.id} status={incident.status} version={incident.version} canReopen={canReopen} />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="flex flex-col gap-6 lg:col-span-2">
          <Card>
            <CardHeader title="Timeline" />
            <Timeline
              createdAt={incident.createdAt.toISOString()}
              resolvedAt={incident.resolvedAt ? incident.resolvedAt.toISOString() : null}
              reopenedCount={incident.reopenedCount}
              notes={notes}
              source={incident.source}
            />
            <div className="mt-4 border-t border-border-default pt-4">
              <NoteForm incidentId={incident.id} version={incident.version} />
            </div>
          </Card>

          <Card>
            <CardHeader title="Containment" />
            <p className="text-sm text-text-secondary">
              Containment preview and response actions require the automation/action pipeline, which lands in
              Phase 2/3 (Agent automations). No destructive action is available on this incident yet — this
              placeholder exists so the acceptance criteria for a preview-before-execute flow stay visible for
              that build-out.
            </p>
          </Card>
        </div>

        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader title="Assignment" />
            <AssigneeSelect
              incidentId={incident.id}
              version={incident.version}
              assigneeId={incident.assigneeId}
              members={members}
            />
          </Card>

          <Card>
            <CardHeader title="Evidence graph" />
            <p className="mb-3 text-xs text-text-secondary">
              Shown as a list — the accessible primary view for entity relationships (no graph visualization in
              Phase 1).
            </p>
            <div className="flex flex-col gap-4">
              <EntitiesList entities={entities} />
              <EvidenceList evidenceRefs={evidenceRefs} />
            </div>
          </Card>
        </div>
      </div>

      <details className="rounded-lg border border-border-default bg-surface-raised p-4">
        <summary className="cursor-pointer text-sm font-medium text-text-secondary">Full audit trail</summary>
        <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 font-mono text-xs text-text-secondary">
          <dt>Incident ID</dt>
          <dd>{incident.id}</dd>
          <dt>Dedupe key</dt>
          <dd>{incident.dedupeKey}</dd>
          <dt>Correlation window</dt>
          <dd>{incident.correlationWindowMinutes} minutes</dd>
          <dt>Version</dt>
          <dd>{incident.version}</dd>
          <dt>Created</dt>
          <dd>{incident.createdAt.toISOString()}</dd>
          <dt>Last updated</dt>
          <dd>{incident.updatedAt.toISOString()}</dd>
        </dl>
      </details>
    </div>
  );
}
