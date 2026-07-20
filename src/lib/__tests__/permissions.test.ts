import { describe, it, expect } from "vitest";
import { hasPermission, SYSTEM_ROLES, PERMISSIONS } from "@/lib/permissions";

describe("hasPermission", () => {
  it("denies by default when the permission is absent", () => {
    expect(hasPermission([], "incident.write")).toBe(false);
    expect(hasPermission(["incident.read"], "incident.write")).toBe(false);
  });

  it("grants when the exact permission is present", () => {
    expect(hasPermission(["incident.read", "incident.write"], "incident.write")).toBe(true);
  });

  it("treats '*' as a wildcard grant", () => {
    expect(hasPermission(["*"], "audit.export")).toBe(true);
  });
});

describe("SYSTEM_ROLES", () => {
  it("seeds exactly the 7 PRD §3 roles", () => {
    expect(Object.keys(SYSTEM_ROLES).sort()).toEqual(
      [
        "org_owner",
        "security_admin",
        "soc_manager",
        "detection_engineer",
        "analyst",
        "executive_viewer",
        "auditor",
      ].sort()
    );
  });

  it("only org_owner carries the wildcard", () => {
    for (const [key, role] of Object.entries(SYSTEM_ROLES)) {
      const isWildcard = role.permissions.includes("*");
      expect(isWildcard).toBe(key === "org_owner");
    }
  });

  it("never grants a permission outside the known permission set", () => {
    const known = new Set<string>([...PERMISSIONS, "*"]);
    for (const role of Object.values(SYSTEM_ROLES)) {
      for (const permission of role.permissions) {
        expect(known.has(permission)).toBe(true);
      }
    }
  });

  it("gives analyst incident write/reopen but not rule.deploy or role.manage", () => {
    const analyst = SYSTEM_ROLES.analyst!;
    expect(analyst.permissions).toContain("incident.write");
    expect(analyst.permissions).toContain("incident.reopen");
    expect(analyst.permissions).not.toContain("rule.deploy");
    expect(analyst.permissions).not.toContain("role.manage");
  });

  it("gives executive_viewer and auditor read-only access", () => {
    for (const key of ["executive_viewer", "auditor"] as const) {
      const role = SYSTEM_ROLES[key]!;
      for (const permission of role.permissions) {
        expect(permission.endsWith(".read") || permission.endsWith(".export")).toBe(true);
      }
    }
  });
});
