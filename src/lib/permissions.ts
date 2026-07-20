// Deny-by-default permission model (PRD §3, ADR §1). A role's permission
// list is the *only* source of grants — there is no implicit admin bypass.
// "*" is the sole wildcard and is reserved for the org_owner seed role.

export const PERMISSIONS = [
  "incident.read",
  "incident.write",
  "incident.reopen",
  "rule.read",
  "rule.write",
  "rule.deploy",
  "integration.read",
  "integration.write",
  "integration.credential.write",
  "integration.test",
  "audit.read",
  "audit.export",
  "role.manage",
  "membership.manage",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

export const WILDCARD_PERMISSION = "*";

// The 7 PRD §3 roles, seeded per workspace at creation time (see
// src/lib/workspace-seed.ts). `key` is stable and unique per workspace;
// orgs may add further custom roles with their own permission subsets on
// top of these.
export const SYSTEM_ROLES: Record<
  string,
  { name: string; permissions: readonly string[] }
> = {
  org_owner: {
    name: "Organization owner",
    permissions: [WILDCARD_PERMISSION],
  },
  security_admin: {
    name: "Security administrator",
    permissions: [
      "integration.read",
      "integration.write",
      "integration.credential.write",
      "integration.test",
      "role.manage",
      "membership.manage",
      "audit.read",
      "incident.read",
      "rule.read",
    ],
  },
  soc_manager: {
    name: "SOC manager",
    permissions: ["incident.read", "incident.write", "incident.reopen", "rule.read", "audit.read"],
  },
  detection_engineer: {
    name: "Detection engineer",
    permissions: ["rule.read", "rule.write", "rule.deploy", "incident.read"],
  },
  analyst: {
    name: "Analyst",
    permissions: ["incident.read", "incident.write", "incident.reopen", "rule.read", "integration.read"],
  },
  executive_viewer: {
    name: "Executive viewer",
    permissions: ["incident.read", "rule.read", "integration.read", "audit.read"],
  },
  // Time-bound access windows are called out in PRD §3 but are not enforced
  // in Phase 1 — auditor sessions currently follow the same session policy
  // as every other role. Tracked as follow-up for the admin/session module.
  auditor: {
    name: "Auditor",
    permissions: ["audit.read", "audit.export", "incident.read", "rule.read", "integration.read"],
  },
};

export function hasPermission(permissions: readonly string[], required: Permission): boolean {
  return permissions.includes(WILDCARD_PERMISSION) || permissions.includes(required);
}
