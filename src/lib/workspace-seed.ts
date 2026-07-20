import { randomUUID } from "node:crypto";
import { withTenant } from "@/lib/db";
import { SYSTEM_ROLES } from "@/lib/permissions";

export interface BootstrapWorkspaceInput {
  organizationName: string;
  workspaceName: string;
  workspaceSlug: string;
  ownerUserId: string;
}

/**
 * Creates a brand-new Organization + Workspace, seeds the 7 PRD §3 system
 * roles for it, and grants the creating user the org_owner role.
 *
 * The workspace id is generated up front so it can be used as the RLS
 * tenant context (`withTenant`) for its own INSERT — the `workspaces` RLS
 * policy's WITH CHECK compares the row's own `id` against
 * current_setting('app.tenant_id'), so setting that to the not-yet-inserted
 * id and then inserting a row with that same id satisfies the check.
 */
export async function bootstrapOrganizationAndWorkspace(input: BootstrapWorkspaceInput) {
  const workspaceId = randomUUID();

  return withTenant(workspaceId, async (db) => {
    const organization = await db.organization.create({
      data: { name: input.organizationName, createdBy: input.ownerUserId },
    });

    const workspace = await db.workspace.create({
      data: {
        id: workspaceId,
        organizationId: organization.id,
        name: input.workspaceName,
        slug: input.workspaceSlug,
        createdBy: input.ownerUserId,
      },
    });

    const roles = await Promise.all(
      Object.entries(SYSTEM_ROLES).map(([key, def]) =>
        db.role.create({
          data: {
            tenantId: workspace.id,
            key,
            name: def.name,
            permissions: [...def.permissions],
            isSystem: true,
            createdBy: input.ownerUserId,
          },
        })
      )
    );

    const ownerRole = roles.find((role) => role.key === "org_owner");
    if (!ownerRole) throw new Error("org_owner system role failed to seed");

    const membership = await db.membership.create({
      data: {
        tenantId: workspace.id,
        userId: input.ownerUserId,
        roleId: ownerRole.id,
        createdBy: input.ownerUserId,
      },
    });

    return { organization, workspace, membership, ownerRole };
  });
}
