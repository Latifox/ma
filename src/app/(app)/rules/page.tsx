import { resolveSecurityContext } from "@/lib/security-context";
import { withTenant } from "@/lib/db";
import { RuleRepository } from "@/lib/repositories/rule-repository";
import { toRuleListItem } from "@/lib/view/rules";
import { RuleCatalogTable } from "@/components/rules/rule-catalog-table";
import { CreateRuleDialog } from "@/components/rules/create-rule-dialog";
import { CursorPagination } from "@/components/ui/pagination";

export const metadata = { title: "Detection rules · Maxpertise" };

export default async function RulesPage({
  searchParams,
}: {
  searchParams: Promise<{ cursor?: string }>;
}) {
  const { cursor } = await searchParams;
  const ctx = await resolveSecurityContext();
  if (!ctx) return null;

  const page = await withTenant(ctx.tenantId, (db) => RuleRepository.list(ctx, db, { cursor, limit: 25 }));
  // RuleRepository.list's declared return type doesn't reflect its own
  // `include: { currentVersion: true }` (the type param on
  // `Awaited<ReturnType<typeof db.rule.findMany>>` has no include info) —
  // the relation is present at runtime; this cast just matches what the
  // repository actually returns without editing that (Backend-owned) file.
  const rows = page.data as unknown as Parameters<typeof toRuleListItem>[0][];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-text-primary">Detection rules</h1>
          <p className="text-sm text-text-secondary">Catalog, coverage, and deployment lifecycle.</p>
        </div>
        <CreateRuleDialog />
      </div>

      <RuleCatalogTable rules={rows.map(toRuleListItem)} />

      <CursorPagination basePath="/rules" currentParams={{}} nextCursor={page.nextCursor} onFirstPage={!cursor} />
    </div>
  );
}
