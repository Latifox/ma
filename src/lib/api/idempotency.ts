import { createHash } from "node:crypto";
import type { Db } from "@/lib/db";
import type { SecurityContext } from "@/lib/security-context";
import { Problems } from "@/lib/api/problem";

export interface IdempotentResult {
  status: number;
  body: unknown;
}

/**
 * Implements the `Idempotency-Key` write contract (architecture doc §9:
 * "All writes accept Idempotency-Key"). A request replayed with the same
 * tenant + key + identical body returns the original response verbatim
 * instead of re-running `run()`; the same key reused with a different body
 * is a 422, not a silent overwrite.
 */
export async function withIdempotency(
  db: Db,
  ctx: SecurityContext,
  req: Request,
  path: string,
  rawBody: string,
  run: () => Promise<IdempotentResult>
): Promise<Response> {
  const key = req.headers.get("Idempotency-Key");
  if (!key) {
    const result = await run();
    return Response.json(result.body, { status: result.status });
  }

  const requestHash = createHash("sha256").update(rawBody).digest("hex");

  const existing = await db.idempotencyKey.findUnique({
    where: { tenantId_key: { tenantId: ctx.tenantId, key } },
  });

  if (existing) {
    if (existing.requestHash !== requestHash) {
      return Problems.idempotencyKeyReused(
        `Idempotency-Key "${key}" was already used with a different request body.`
      );
    }
    return Response.json(existing.responseBody, { status: existing.responseStatus });
  }

  const result = await run();

  // Only cache non-5xx outcomes — a transient server error should stay
  // retryable under the same key rather than being pinned forever.
  if (result.status < 500) {
    await db.idempotencyKey.create({
      data: {
        tenantId: ctx.tenantId,
        key,
        method: req.method,
        path,
        requestHash,
        responseStatus: result.status,
        responseBody: result.body as object,
      },
    });
  }

  return Response.json(result.body, { status: result.status });
}
