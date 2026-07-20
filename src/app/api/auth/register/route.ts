import { z } from "zod";
import type { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { Prisma } from "@/generated/prisma/client";
import { hashPassword } from "@/lib/auth/password";
import { createSession } from "@/lib/auth/create-session";
import { setSessionCookie } from "@/lib/auth/cookies";
import { bootstrapOrganizationAndWorkspace } from "@/lib/workspace-seed";
import { Problems } from "@/lib/api/problem";

const bodySchema = z.object({
  email: z.string().email(),
  password: z.string().min(12).max(200),
  displayName: z.string().min(1).max(200),
  organizationName: z.string().min(1).max(200),
  workspaceName: z.string().min(1).max(200),
  workspaceSlug: z
    .string()
    .min(2)
    .max(63)
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "must be lowercase alphanumeric with single hyphens"),
});

// Registers a new user and bootstraps their first Organization/Workspace,
// seeded with the 7 PRD §3 system roles; the caller becomes org_owner.
// This is the one endpoint in Phase 1 that runs before any SecurityContext
// exists, by construction.
export async function POST(req: NextRequest): Promise<Response> {
  const json = await req.json().catch(() => null);
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return Problems.validation(parsed.error.flatten().fieldErrors as Record<string, string[]>);
  }
  const input = parsed.data;

  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing) {
    return Problems.conflict("An account with this email already exists.");
  }

  // Workspace slug uniqueness can't be pre-checked with a plain SELECT: RLS
  // scopes every read to a single tenant, and no tenant exists yet for a
  // brand-new signup. The `workspaces.slug` unique index is the actual
  // enforcement point; a collision surfaces as a P2002 from
  // bootstrapOrganizationAndWorkspace below, which we translate to a 409.
  const passwordHash = await hashPassword(input.password);
  const user = await prisma.user.create({
    data: {
      email: input.email,
      passwordHash,
      displayName: input.displayName,
    },
  });

  try {
    const { workspace, ownerRole } = await bootstrapOrganizationAndWorkspace({
      organizationName: input.organizationName,
      workspaceName: input.workspaceName,
      workspaceSlug: input.workspaceSlug,
      ownerUserId: user.id,
    });

    await prisma.user.update({
      where: { id: user.id },
      data: { defaultWorkspaceId: workspace.id },
    });

    const token = await createSession(user.id, workspace.id);
    await setSessionCookie(token);

    return Response.json(
      {
        user: { id: user.id, email: user.email, displayName: user.displayName },
        workspace: { id: workspace.id, name: workspace.name, slug: workspace.slug },
        role: { key: ownerRole.key, name: ownerRole.name },
      },
      { status: 201 }
    );
  } catch (err) {
    // Roll back the orphaned user row rather than leaving a credential-less
    // account behind if workspace bootstrap failed.
    await prisma.user.delete({ where: { id: user.id } }).catch(() => {});
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return Problems.conflict("This workspace URL is already taken.");
    }
    throw err;
  }
}
