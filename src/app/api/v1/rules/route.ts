import { z } from "zod";
import { withApi, ApiError } from "@/lib/api/with-api";
import { withIdempotency } from "@/lib/api/idempotency";
import { parsePagination } from "@/lib/api/pagination";
import { Problems } from "@/lib/api/problem";
import { recordAuditEvent } from "@/lib/api/audit";
import { RuleRepository } from "@/lib/repositories/rule-repository";
import { RULE_TYPES } from "@/lib/domain-enums";

export const GET = withApi("rule.read", async ({ req, ctx, db }) => {
  const { cursor, limit } = parsePagination(req.nextUrl.searchParams);
  const page = await RuleRepository.list(ctx, db, { cursor, limit });
  return Response.json({ data: page.data, nextCursor: page.nextCursor });
});

const createSchema = z.object({
  name: z.string().min(1).max(300),
  ruleType: z.enum(RULE_TYPES),
  definition: z.record(z.string(), z.unknown()),
  changeNote: z.string().max(2000).optional(),
});

export const POST = withApi("rule.write", async ({ req, ctx, db }) => {
  const rawBody = await req.text();
  const json = JSON.parse(rawBody || "{}");
  const parsed = createSchema.safeParse(json);
  if (!parsed.success) {
    throw new ApiError(Problems.validation(parsed.error.flatten().fieldErrors as Record<string, string[]>));
  }

  return withIdempotency(db, ctx, req, "/api/v1/rules", rawBody, async () => {
    const { rule, version } = await RuleRepository.create(ctx, db, parsed.data, ctx.userId);

    await recordAuditEvent(db, ctx, {
      action: "rule.version_created",
      targetType: "rule",
      targetId: rule.id,
      payloadRef: { versionId: version.id, sequence: version.sequence },
    });

    return { status: 201, body: { ...rule, currentVersion: null, versions: [version] } };
  });
});
