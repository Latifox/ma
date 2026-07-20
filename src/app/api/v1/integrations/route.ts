import { z } from "zod";
import { withApi, ApiError } from "@/lib/api/with-api";
import { withIdempotency } from "@/lib/api/idempotency";
import { parsePagination } from "@/lib/api/pagination";
import { Problems } from "@/lib/api/problem";
import { recordAuditEvent } from "@/lib/api/audit";
import { IntegrationRepository } from "@/lib/repositories/integration-repository";

export const GET = withApi("integration.read", async ({ req, ctx, db }) => {
  const { cursor, limit } = parsePagination(req.nextUrl.searchParams);
  const page = await IntegrationRepository.list(ctx, db, { cursor, limit });
  return Response.json({ data: page.data, nextCursor: page.nextCursor });
});

const createSchema = z.object({
  connectorType: z.string().min(1).max(100),
  name: z.string().min(1).max(200),
  scopes: z.array(z.string()).default([]),
});

export const POST = withApi("integration.write", async ({ req, ctx, db }) => {
  const rawBody = await req.text();
  const json = JSON.parse(rawBody || "{}");
  const parsed = createSchema.safeParse(json);
  if (!parsed.success) {
    throw new ApiError(Problems.validation(parsed.error.flatten().fieldErrors as Record<string, string[]>));
  }

  return withIdempotency(db, ctx, req, "/api/v1/integrations", rawBody, async () => {
    const integration = await IntegrationRepository.create(ctx, db, parsed.data, ctx.userId);
    await recordAuditEvent(db, ctx, {
      action: "integration.created",
      targetType: "integration",
      targetId: integration.id,
    });
    return { status: 201, body: integration };
  });
});
