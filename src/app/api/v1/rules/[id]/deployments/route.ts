import { z } from "zod";
import { withApi, ApiError } from "@/lib/api/with-api";
import { withIdempotency } from "@/lib/api/idempotency";
import { Problems } from "@/lib/api/problem";
import { recordAuditEvent } from "@/lib/api/audit";
import { RuleRepository, RuleNotFoundError } from "@/lib/repositories/rule-repository";
import { DEPLOYMENT_STAGES } from "@/lib/domain-enums";

interface RouteParams {
  id: string;
}

const bodySchema = z.object({
  versionId: z.string().uuid(),
  stage: z.enum(DEPLOYMENT_STAGES),
});

// Draft/staged/enabled transitions (FR-03). Enabling repoints the rule's
// currentVersionId at this version and archives whatever was previously
// enabled — see RuleRepository.deploy.
export const POST = withApi<RouteParams>("rule.deploy", async ({ req, ctx, db, params }) => {
  const rawBody = await req.text();
  const json = JSON.parse(rawBody || "{}");
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    throw new ApiError(Problems.validation(parsed.error.flatten().fieldErrors as Record<string, string[]>));
  }

  return withIdempotency(db, ctx, req, `/api/v1/rules/${params.id}/deployments`, rawBody, async () => {
    try {
      const deployment = await RuleRepository.deploy(ctx, db, params.id, parsed.data.versionId, parsed.data.stage, ctx.userId);
      await recordAuditEvent(db, ctx, {
        action: "rule.deployed",
        targetType: "rule",
        targetId: params.id,
        payloadRef: { versionId: parsed.data.versionId, stage: parsed.data.stage },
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
