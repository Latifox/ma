import { describe, it, expect } from "vitest";
import { scoped } from "@/lib/repositories/scope";
import type { SecurityContext } from "@/lib/security-context";

const ctx: SecurityContext = {
  tenantId: "tenant-1",
  workspaceId: "tenant-1",
  organizationId: "org-1",
  userId: "user-1",
  membershipId: "membership-1",
  role: { id: "role-1", key: "analyst", permissions: ["incident.read"] },
};

describe("scoped", () => {
  it("injects tenantId alongside the given where clause", () => {
    expect(scoped(ctx, { status: "OPEN" })).toEqual({ status: "OPEN", tenantId: "tenant-1" });
  });

  it("cannot be overridden by a stray caller-supplied tenantId (ctx always wins)", () => {
    const where = scoped(ctx, { tenantId: "attacker-tenant", status: "OPEN" });
    expect(where.tenantId).toBe("tenant-1");
  });
});
