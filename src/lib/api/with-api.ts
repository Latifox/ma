import type { NextRequest } from "next/server";
import { resolveSecurityContext, type SecurityContext } from "@/lib/security-context";
import { withTenant, type Db } from "@/lib/db";
import { Problems } from "@/lib/api/problem";
import { hasPermission, type Permission } from "@/lib/permissions";

export class ApiError extends Error {
  constructor(public response: Response) {
    super("ApiError");
  }
}

interface HandlerArgs<TParams> {
  req: NextRequest;
  ctx: SecurityContext;
  db: Db;
  params: TParams;
}

type Handler<TParams> = (args: HandlerArgs<TParams>) => Promise<Response>;

/**
 * Shared entry point for every /api/v1/* route handler:
 *  1. Resolve SecurityContext from the session cookie (401 if absent).
 *  2. Enforce the route's required permission, deny-by-default (403 if
 *     missing) — see lib/permissions.ts.
 *  3. Run the handler inside `withTenant`, which pins a connection and sets
 *     `app.tenant_id` for the RLS backstop described in the ADR.
 *  4. Map thrown ApiError -> its Response; anything else -> a generic 500
 *     RFC 9457 problem body (never leak internals to the client).
 */
export function withApi<TParams = Record<string, never>>(
  requiredPermission: Permission | null,
  handler: Handler<TParams>
) {
  return async (
    req: NextRequest,
    routeContext?: { params: Promise<TParams> }
  ): Promise<Response> => {
    const ctx = await resolveSecurityContext();
    if (!ctx) return Problems.unauthenticated();

    if (requiredPermission && !hasPermission(ctx.role.permissions, requiredPermission)) {
      return Problems.forbidden(`missing permission: ${requiredPermission}`);
    }

    const params = routeContext ? await routeContext.params : ({} as TParams);

    try {
      return await withTenant(ctx.tenantId, (db) => handler({ req, ctx, db, params }));
    } catch (err) {
      if (err instanceof ApiError) return err.response;
      console.error("[api] unhandled error", err);
      return Problems.internal();
    }
  };
}
