import { resolveSecurityContext } from "@/lib/security-context";
import { prisma, withTenant } from "@/lib/db";
import { Problems } from "@/lib/api/problem";

// GET /api/auth/session — the "who am I / what can I do" check the
// frontend calls on load to decide between the signed-out and signed-in UI.
export async function GET(): Promise<Response> {
  const ctx = await resolveSecurityContext();
  if (!ctx) return Problems.unauthenticated();

  // `workspaces` is RLS-protected, so its lookup must run inside
  // withTenant; `users` is a global identity table and is safe unscoped
  // (see the warning on withTenant in lib/db.ts).
  const [user, workspace] = await Promise.all([
    prisma.user.findUnique({ where: { id: ctx.userId } }),
    withTenant(ctx.tenantId, (db) => db.workspace.findUnique({ where: { id: ctx.workspaceId } })),
  ]);
  if (!user || !workspace) return Problems.unauthenticated();

  return Response.json({
    user: { id: user.id, email: user.email, displayName: user.displayName },
    workspace: { id: workspace.id, name: workspace.name, slug: workspace.slug },
    role: { key: ctx.role.key, permissions: ctx.role.permissions },
  });
}
