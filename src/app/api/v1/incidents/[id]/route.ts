import { z } from "zod";
import { withApi, ApiError } from "@/lib/api/with-api";
import { withIdempotency } from "@/lib/api/idempotency";
import { Problems } from "@/lib/api/problem";
import { recordAuditEvent } from "@/lib/api/audit";
import {
  IncidentRepository,
  InvalidTransitionError,
  VersionConflictError,
} from "@/lib/repositories/incident-repository";
import { hasPermission } from "@/lib/permissions";
import { INCIDENT_STATUSES, SEVERITIES } from "@/lib/domain-enums";

interface RouteParams {
  id: string;
}

export const GET = withApi<RouteParams>("incident.read", async ({ ctx, db, params }) => {
  const incident = await IncidentRepository.findById(ctx, db, params.id);
  if (!incident) return Problems.notFound("Incident not found.");

  await recordAuditEvent(db, ctx, {
    action: "incident.read",
    targetType: "incident",
    targetId: incident.id,
  });

  return Response.json(incident);
});

const patchSchema = z.object({
  expectedVersion: z.number().int().min(1),
  status: z.enum(INCIDENT_STATUSES).optional(),
  severity: z.enum(SEVERITIES).optional(),
  confidence: z.number().int().min(0).max(100).optional(),
  assigneeId: z.string().uuid().nullable().optional(),
  addNote: z.object({ body: z.string().min(1).max(4000) }).optional(),
  reopen: z.boolean().optional(),
});

export const PATCH = withApi<RouteParams>("incident.write", async ({ req, ctx, db, params }) => {
  const rawBody = await req.text();
  const json = JSON.parse(rawBody || "{}");
  const parsed = patchSchema.safeParse(json);
  if (!parsed.success) {
    throw new ApiError(Problems.validation(parsed.error.flatten().fieldErrors as Record<string, string[]>));
  }
  const input = parsed.data;

  if (input.reopen && !hasPermission(ctx.role.permissions, "incident.reopen")) {
    return Problems.forbidden("missing permission: incident.reopen");
  }

  return withIdempotency(db, ctx, req, `/api/v1/incidents/${params.id}`, rawBody, async () => {
    try {
      const updated = input.reopen
        ? await IncidentRepository.reopen(ctx, db, params.id, input.expectedVersion)
        : await IncidentRepository.update(ctx, db, params.id, {
            expectedVersion: input.expectedVersion,
            status: input.status,
            severity: input.severity,
            confidence: input.confidence,
            assigneeId: input.assigneeId,
            addNote: input.addNote ? { authorId: ctx.userId, body: input.addNote.body } : undefined,
          });

      if (!updated) {
        return { status: 404, body: { type: "about:blank", title: "Not Found", status: 404 } };
      }

      await recordAuditEvent(db, ctx, {
        action: input.reopen ? "incident.reopened" : "incident.status_changed",
        targetType: "incident",
        targetId: updated.id,
        payloadRef: { status: updated.status, version: updated.version },
      });

      return { status: 200, body: updated };
    } catch (err) {
      if (err instanceof InvalidTransitionError) {
        return { status: 409, body: { type: "about:blank", title: "Invalid transition", status: 409, detail: err.message } };
      }
      if (err instanceof VersionConflictError) {
        return { status: 409, body: { type: "about:blank", title: "Version conflict", status: 409, detail: err.message } };
      }
      throw err;
    }
  });
});
