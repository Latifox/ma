import { z } from "zod";
import { withApi, ApiError } from "@/lib/api/with-api";
import { withIdempotency } from "@/lib/api/idempotency";
import { Problems } from "@/lib/api/problem";
import { recordAuditEvent } from "@/lib/api/audit";
import { RuleRepository, RuleNotFoundError } from "@/lib/repositories/rule-repository";

interface RouteParams {
  id: string;
}

const bodySchema = z.object({
  definition: z.record(z.string(), z.unknown()),
  changeNote: z.string().max(2000).optional(),
});

export const POST = withApi<RouteParams>("rule.write", async ({ req, ctx, db, params }) => {
  const rawBody = await req.text();
  const json = JSON.parse(rawBody || "{}");
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    throw new ApiError(Problems.validation(parsed.error.flatten().fieldErrors as Record<string, string[]>));
  }

  return withIdempotency(db, ctx, req, `/api/v1/rules/${params.id}/versions`, rawBody, async () => {
    try {
      const version = await RuleRepository.createVersion(ctx, db, params.id, parsed.data, ctx.userId);
      await recordAuditEvent(db, ctx, {
        action: "rule.version_created",
        targetType: "rule",
        targetId: params.id,
        payloadRef: { versionId: version.id, sequence: version.sequence },
      });
      return { status: 201, body: version };
    } catch (err) {
      if (err instanceof RuleNotFoundError) {
        return { status: 404, body: { type: "about:blank", title: "Not Found", status: 404, detail: "Rule not found." } };
      }
      throw err;
    }
  });
});
