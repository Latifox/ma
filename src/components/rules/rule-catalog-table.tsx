"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { RuleStageChip } from "@/components/ui/badge";
import { SearchBox } from "@/components/ui/search-box";
import { EmptyState } from "@/components/ui/empty-state";
import { formatRelativeTime, titleCase } from "@/lib/view/format";
import type { RuleListItem } from "@/lib/view/rules";
import { RULE_TYPES } from "@/lib/domain-enums";
import { FileCode2 } from "lucide-react";

export function RuleCatalogTable({ rules }: { rules: RuleListItem[] }) {
  const [search, setSearch] = useState("");
  const [ruleType, setRuleType] = useState("");

  const filtered = useMemo(() => {
    return rules.filter((rule) => {
      if (ruleType && rule.ruleType !== ruleType) return false;
      if (search && !rule.name.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    });
  }, [rules, search, ruleType]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <SearchBox value={search} onChange={setSearch} placeholder="Search rules by name" />
        <select
          value={ruleType}
          onChange={(e) => setRuleType(e.target.value)}
          aria-label="Filter by rule type"
          className="rounded-md border border-border-default bg-surface px-3 py-2 text-sm text-text-primary"
        >
          <option value="">All types</option>
          {RULE_TYPES.map((t) => (
            <option key={t} value={t}>
              {titleCase(t)}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          Icon={FileCode2}
          title="No rules match"
          description="Try a different search term or type filter, or create a new detection rule."
        />
      ) : (
        <>
          <table className="hidden w-full text-sm md:table">
            <thead>
              <tr className="text-left text-text-secondary">
                <th scope="col" className="border-b border-border-default py-2 font-medium">Name</th>
                <th scope="col" className="border-b border-border-default py-2 font-medium">Type</th>
                <th scope="col" className="border-b border-border-default py-2 font-medium">Stage</th>
                <th scope="col" className="border-b border-border-default py-2 font-medium">Created</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((rule) => (
                <tr key={rule.id} className="hover:bg-surface-raised">
                  <td className="border-b border-border-default py-2 font-medium text-text-primary">
                    <Link href={`/rules/${rule.id}`} className="hover:underline">
                      {rule.name}
                    </Link>
                  </td>
                  <td className="border-b border-border-default py-2 text-text-secondary">{titleCase(rule.ruleType)}</td>
                  <td className="border-b border-border-default py-2">
                    {rule.currentVersionStatus ? (
                      <RuleStageChip stage={rule.currentVersionStatus} />
                    ) : (
                      <RuleStageChip stage="DRAFT" />
                    )}
                  </td>
                  <td className="border-b border-border-default py-2 text-text-secondary">
                    {formatRelativeTime(rule.createdAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <ul className="flex flex-col gap-3 md:hidden">
            {filtered.map((rule) => (
              <li key={rule.id}>
                <Link
                  href={`/rules/${rule.id}`}
                  className="flex flex-col gap-2 rounded-lg border border-border-default bg-surface p-4"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-text-primary">{rule.name}</span>
                    <RuleStageChip stage={rule.currentVersionStatus ?? "DRAFT"} />
                  </div>
                  <div className="flex items-center justify-between text-xs text-text-secondary">
                    <span>{titleCase(rule.ruleType)}</span>
                    <span>{formatRelativeTime(rule.createdAt)}</span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
