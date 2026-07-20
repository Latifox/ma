import { withApi } from "@/lib/api/with-api";
import { Problems } from "@/lib/api/problem";
import { recordAuditEvent } from "@/lib/api/audit";
import { IntegrationRepository, IntegrationNotFoundError } from "@/lib/repositories/integration-repository";

interface RouteParams {
  id: string;
}

export const POST = withApi<RouteParams>("integration.test", async ({ ctx, db, params }) => {
  try {
    const integration = await IntegrationRepository.testConnection(ctx, db, params.id);
    await recordAuditEvent(db, ctx, {
      action: "integration.health_changed",
      targetType: "integration",
      targetId: integration.id,
      payloadRef: { healthStatus: integration.healthStatus },
    });
    return Response.json(integration);
  } catch (err) {
    if (err instanceof IntegrationNotFoundError) {
      return Problems.notFound("Integration not found.");
    }
    throw err;
  }
});
