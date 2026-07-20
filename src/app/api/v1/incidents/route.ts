import { z } from "zod";
import { withApi, ApiError } from "@/lib/api/with-api";
import { withIdempotency } from "@/lib/api/idempotency";
import { parsePagination } from "@/lib/api/pagination";
import { Problems } from "@/lib/api/problem";
import { recordAuditEvent } from "@/lib/api/audit";
import { IncidentRepository } from "@/lib/repositories/incident-repository";
import { INCIDENT_STATUSES, SEVERITIES } from "@/lib/domain-enums";

export const GET = withApi("incident.read", async ({ req, ctx, db }) => {
  const searchParams = req.nextUrl.searchParams;
  const { cursor, limit } = parsePagination(searchParams);
  const statusParam = searchParams.get("status");
  if (statusParam && !INCIDENT_STATUSES.includes(statusParam as never)) {
    return Problems.validation({ status: [`must be one of ${INCIDENT_STATUSES.join(", ")}`] });
  }

  const page = await IncidentRepository.list(ctx, db, {
    status: statusParam ? (statusParam as never) : undefined,
    cursor,
    limit,
  });

  await recordAuditEvent(db, ctx, { action: "incident.list_read", targetType: "incident" });

  return Response.json({ data: page.data, nextCursor: page.nextCursor });
});

const createSchema = z.object({
  title: z.string().min(1).max(300),
  severity: z.enum(SEVERITIES),
  confidence: z.number().int().min(0).max(100),
  source: z.string().min(1).max(200),
  dedupeKey: z.string().min(1).max(300).optional(),
  correlationWindowMinutes: z.number().int().min(1).max(24 * 60).optional(),
  entities: z.array(z.unknown()).optional(),
  evidenceRefs: z.array(z.unknown()).optional(),
  ruleDeploymentId: z.string().uuid().optional(),
  occurredAt: z.string().datetime().optional(),
});

export const POST = withApi("incident.write", async ({ req, ctx, db }) => {
  const rawBody = await req.text();
  const json = JSON.parse(rawBody || "{}");
  const parsed = createSchema.safeParse(json);
  if (!parsed.success) {
    throw new ApiError(Problems.validation(parsed.error.flatten().fieldErrors as Record<string, string[]>));
  }
  const input = parsed.data;

  return withIdempotency(db, ctx, req, "/api/v1/incidents", rawBody, async () => {
    const { incident, merged } = await IncidentRepository.ingestSignal(
      ctx,
      db,
      { ...input, occurredAt: input.occurredAt ? new Date(input.occurredAt) : undefined },
      ctx.userId
    );

    await recordAuditEvent(db, ctx, {
      action: merged ? "incident.signal_correlated" : "incident.created",
      targetType: "incident",
      targetId: incident.id,
    });

    return { status: merged ? 200 : 201, body: incident };
  });
});
