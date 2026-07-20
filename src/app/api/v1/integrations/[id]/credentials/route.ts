import { z } from "zod";
import { withApi, ApiError } from "@/lib/api/with-api";
import { withIdempotency } from "@/lib/api/idempotency";
import { Problems } from "@/lib/api/problem";
import { recordAuditEvent } from "@/lib/api/audit";
import { IntegrationRepository, IntegrationNotFoundError } from "@/lib/repositories/integration-repository";
import { CREDENTIAL_KINDS } from "@/lib/domain-enums";

interface RouteParams {
  id: string;
}

const bodySchema = z.object({
  kind: z.enum(CREDENTIAL_KINDS),
  // Pointer into the secrets service (e.g. a Vault/KMS path or reference
  // id) — never the raw secret. See IntegrationRepository.addCredential.
  secretRef: z.string().min(1).max(500),
  scopes: z.array(z.string()).default([]),
  expiresAt: z.string().datetime().optional(),
});

export const POST = withApi<RouteParams>("integration.credential.write", async ({ req, ctx, db, params }) => {
  const rawBody = await req.text();
  const json = JSON.parse(rawBody || "{}");
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    throw new ApiError(Problems.validation(parsed.error.flatten().fieldErrors as Record<string, string[]>));
  }

  return withIdempotency(db, ctx, req, `/api/v1/integrations/${params.id}/credentials`, rawBody, async () => {
    try {
      const credential = await IntegrationRepository.addCredential(
        ctx,
        db,
        params.id,
        { ...parsed.data, expiresAt: parsed.data.expiresAt ? new Date(parsed.data.expiresAt) : undefined },
        ctx.userId
      );
      await recordAuditEvent(db, ctx, {
        action: "integration.credential_added",
        targetType: "integration",
        targetId: params.id,
        payloadRef: { credentialId: credential.id, kind: credential.kind },
      });
      // secretRef is a pointer, not a secret, so it's safe to echo back —
      // still never returned alongside the actual secret material.
      return { status: 201, body: credential };
    } catch (err) {
      if (err instanceof IntegrationNotFoundError) {
        return { status: 404, body: { type: "about:blank", title: "Not Found", status: 404, detail: "Integration not found." } };
      }
      throw err;
    }
  });
});
