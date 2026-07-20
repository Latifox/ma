import { z } from "zod";
import { withApi, ApiError } from "@/lib/api/with-api";
import { withIdempotency } from "@/lib/api/idempotency";
import { Problems } from "@/lib/api/problem";
import { recordAuditEvent } from "@/lib/api/audit";
import { RuleRepository, RuleNotFoundError } from "@/lib/repositories/rule-repository";

interface RouteParams {
  id: string;
}

const bodySchema = z.object({ toVersionId: z.string().uuid() });

export const POST = withApi<RouteParams>("rule.deploy", async ({ req, ctx, db, params }) => {
  const rawBody = await req.text();
  const json = JSON.parse(rawBody || "{}");
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    throw new ApiError(Problems.validation(parsed.error.flatten().fieldErrors as Record<string, string[]>));
  }

  return withIdempotency(db, ctx, req, `/api/v1/rules/${params.id}/rollback`, rawBody, async () => {
    try {
      const deployment = await RuleRepository.rollback(ctx, db, params.id, parsed.data.toVersionId, ctx.userId);
      await recordAuditEvent(db, ctx, {
        action: "rule.rolled_back",
        targetType: "rule",
        targetId: params.id,
        payloadRef: { toVersionId: parsed.data.toVersionId },
      });
      return { status: 201, body: deployment };
    } catch (err) {
      if (err instanceof RuleNotFoundError) {
        return { status: 404, body: { type: "about:blank", title: "Not Found", status: 404, detail: "Rule or version not found." } };
      }
      throw err;
    }
  });
});
