import { notFound } from "next/navigation";
import { resolveSecurityContext } from "@/lib/security-context";
import { withTenant } from "@/lib/db";
import { RuleRepository } from "@/lib/repositories/rule-repository";
import { toRuleVersionItem } from "@/lib/view/rules";
import { titleCase } from "@/lib/view/format";
import { Card, CardHeader } from "@/components/ui/card";
import { RuleStageChip } from "@/components/ui/badge";
import { Tabs } from "@/components/ui/tabs";
import { VersionsPanel } from "@/components/rules/versions-panel";
import { CreateVersionForm } from "@/components/rules/create-version-form";

export default async function RuleDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await resolveSecurityContext();
  if (!ctx) return null;

  const rule = await withTenant(ctx.tenantId, (db) => RuleRepository.findById(ctx, db, id));
  if (!rule) notFound();

  const versions = rule.versions.map(toRuleVersionItem);
  const latestDefinition = versions[0]?.definition ?? {};

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2 border-b border-border-default pb-4">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-xl font-semibold text-text-primary">{rule.name}</h1>
          <RuleStageChip stage={rule.currentVersion?.status ?? "DRAFT"} />
        </div>
        <p className="text-sm text-text-secondary">{titleCase(rule.ruleType)} rule</p>
      </div>

      <Card>
        <Tabs
          tabs={[
            {
              label: "Current definition",
              content: (
                <div className="flex flex-col gap-3">
                  {rule.currentVersion ? (
                    <p className="text-sm text-text-secondary">
                      Live version v{rule.currentVersion.sequence} — {rule.currentVersion.status}
                    </p>
                  ) : (
                    <p className="text-sm text-text-secondary">Nothing is deployed yet.</p>
                  )}
                  <pre className="overflow-x-auto rounded-md border border-border-default bg-canvas p-3 font-mono text-xs text-text-primary">
                    {JSON.stringify(rule.currentVersion ? versions.find((v) => v.id === rule.currentVersion?.id)?.definition : latestDefinition, null, 2)}
                  </pre>
                </div>
              ),
            },
            {
              label: "Versions & deployment",
              content: <VersionsPanel ruleId={rule.id} versions={versions} currentVersionId={rule.currentVersionId} />,
            },
            {
              label: "New version",
              content: <CreateVersionForm ruleId={rule.id} latestDefinition={latestDefinition} />,
            },
          ]}
        />
      </Card>

      <Card>
        <CardHeader title="Coverage" />
        <p className="text-sm text-text-secondary">
          MITRE technique / coverage tagging and rule simulation land in Phase 2 (rule execution and
          false-positive sampling depend on the event pipeline, which isn&apos;t built yet).
        </p>
      </Card>
    </div>
  );
}
