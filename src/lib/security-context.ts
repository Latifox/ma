import "server-only";
import { cookies } from "next/headers";
import { prisma, withTenant } from "@/lib/db";
import { hashSessionToken, SESSION_COOKIE } from "@/lib/auth/session";

// The single object every repository call and every route handler takes
// explicitly (ADR §1: "not ambient/thread-local"). tenantId is always a
// Workspace id — that's where day-to-day tenant scoping happens, per the
// architecture doc's Organization -> Workspace hierarchy.
export interface SecurityContext {
  tenantId: string;
  workspaceId: string;
  organizationId: string;
  userId: string;
  membershipId: string;
  role: { id: string; key: string; permissions: string[] };
}

/**
 * Resolves the caller's SecurityContext from the session cookie. Returns
 * null for "no session" / "expired" / "revoked" / "membership no longer
 * active" — callers treat all of those as unauthenticated, never as
 * distinguishable states (that distinction would leak info to the client).
 *
 * The browser never chooses tenant scope (architecture doc trust boundary
 * #1): tenantId always comes from the server-side Session row, never from a
 * request header/query/body the client controls.
 */
export async function resolveSecurityContext(): Promise<SecurityContext | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const tokenHash = hashSessionToken(token);
  // Sessions/Users are global identity tables, not tenant-scoped — this
  // lookup intentionally runs on the unscoped `prisma` client, before any
  // tenant is known.
  const session = await prisma.session.findUnique({ where: { tokenHash } });
  if (!session || session.revokedAt || session.expiresAt < new Date() || !session.workspaceId) {
    return null;
  }

  const workspaceId = session.workspaceId;

  return withTenant(workspaceId, async (db) => {
    const membership = await db.membership.findUnique({
      where: { tenantId_userId: { tenantId: workspaceId, userId: session.userId } },
      include: { role: true, workspace: true },
    });
    if (!membership || membership.status !== "ACTIVE") return null;

    return {
      tenantId: membership.tenantId,
      workspaceId: membership.tenantId,
      organizationId: membership.workspace.organizationId,
      userId: membership.userId,
      membershipId: membership.id,
      role: {
        id: membership.role.id,
        key: membership.role.key,
        permissions: membership.role.permissions,
      },
    };
  });
}
