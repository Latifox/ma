import "server-only";

export interface RuleListItem {
  id: string;
  name: string;
  ruleType: string;
  currentVersionStatus: string | null;
  createdAt: string;
}

interface RawRule {
  id: string;
  name: string;
  ruleType: string;
  createdAt: Date;
  currentVersion: { status: string } | null;
}

export interface RuleVersionItem {
  id: string;
  sequence: number;
  status: string;
  changeNote: string | null;
  createdAt: string;
  definition: unknown;
}

interface RawRuleVersion {
  id: string;
  sequence: number;
  status: string;
  changeNote: string | null;
  createdAt: Date;
  definition: unknown;
}

export function toRuleVersionItem(row: RawRuleVersion): RuleVersionItem {
  return {
    id: row.id,
    sequence: row.sequence,
    status: row.status,
    changeNote: row.changeNote,
    createdAt: row.createdAt.toISOString(),
    definition: row.definition,
  };
}

export function toRuleListItem(row: RawRule): RuleListItem {
  return {
    id: row.id,
    name: row.name,
    ruleType: row.ruleType,
    currentVersionStatus: row.currentVersion?.status ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}
