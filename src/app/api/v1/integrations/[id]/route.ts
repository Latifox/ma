import { z } from "zod";
import { withApi, ApiError } from "@/lib/api/with-api";
import { withIdempotency } from "@/lib/api/idempotency";
import { Problems } from "@/lib/api/problem";
import { recordAuditEvent } from "@/lib/api/audit";
import { IntegrationRepository, VersionConflictError } from "@/lib/repositories/integration-repository";
import { INTEGRATION_STATUSES } from "@/lib/domain-enums";

interface RouteParams {
  id: string;
}

export const GET = withApi<RouteParams>("integration.read", async ({ ctx, db, params }) => {
  const integration = await IntegrationRepository.findById(ctx, db, params.id);
  if (!integration) return Problems.notFound("Integration not found.");
  return Response.json(integration);
});

const patchSchema = z.object({
  expectedVersion: z.number().int().min(1),
  name: z.string().min(1).max(200).optional(),
  scopes: z.array(z.string()).optional(),
  status: z.enum(INTEGRATION_STATUSES).optional(),
});

export const PATCH = withApi<RouteParams>("integration.write", async ({ req, ctx, db, params }) => {
  const rawBody = await req.text();
  const json = JSON.parse(rawBody || "{}");
  const parsed = patchSchema.safeParse(json);
  if (!parsed.success) {
    throw new ApiError(Problems.validation(parsed.error.flatten().fieldErrors as Record<string, string[]>));
  }

  return withIdempotency(db, ctx, req, `/api/v1/integrations/${params.id}`, rawBody, async () => {
    try {
      const updated = await IntegrationRepository.update(ctx, db, params.id, parsed.data);
      if (!updated) {
        return { status: 404, body: { type: "about:blank", title: "Not Found", status: 404 } };
      }
      await recordAuditEvent(db, ctx, {
        action: "integration.updated",
        targetType: "integration",
        targetId: updated.id,
        payloadRef: { status: updated.status, version: updated.version },
      });
      return { status: 200, body: updated };
    } catch (err) {
      if (err instanceof VersionConflictError) {
        return { status: 409, body: { type: "about:blank", title: "Version conflict", status: 409, detail: err.message } };
      }
      throw err;
    }
  });
});
