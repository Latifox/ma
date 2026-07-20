import type { Db } from "@/lib/db";
import type { SecurityContext } from "@/lib/security-context";
import { scoped } from "@/lib/repositories/scope";
import { buildCursorPage, type CursorPage } from "@/lib/api/pagination";
import type { CredentialKind } from "@/generated/prisma/enums";

export class IntegrationNotFoundError extends Error {}
export class VersionConflictError extends Error {}

export const IntegrationRepository = {
  async list(
    ctx: SecurityContext,
    db: Db,
    opts: { cursor?: string; limit: number }
  ): Promise<CursorPage<Awaited<ReturnType<typeof db.integration.findMany>>[number]>> {
    const rows = await db.integration.findMany({
      where: scoped(ctx, {}),
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: opts.limit + 1,
      ...(opts.cursor ? { cursor: { id: opts.cursor }, skip: 1 } : {}),
    });
    return buildCursorPage(rows, opts.limit);
  },

  findById(ctx: SecurityContext, db: Db, id: string) {
    return db.integration.findFirst({ where: scoped(ctx, { id }) });
  },

  create(
    ctx: SecurityContext,
    db: Db,
    input: { connectorType: string; name: string; scopes: string[] },
    createdBy: string
  ) {
    return db.integration.create({
      data: {
        tenantId: ctx.tenantId,
        connectorType: input.connectorType,
        name: input.name,
        scopes: input.scopes,
        status: "PENDING",
        createdBy,
      },
    });
  },

  async update(
    ctx: SecurityContext,
    db: Db,
    id: string,
    input: { expectedVersion: number; name?: string; scopes?: string[]; status?: "ACTIVE" | "DISABLED" }
  ) {
    const current = await db.integration.findFirst({ where: scoped(ctx, { id }) });
    if (!current) return null;
    if (current.version !== input.expectedVersion) {
      throw new VersionConflictError(`expected version ${input.expectedVersion}, current version is ${current.version}`);
    }
    return db.integration.update({
      where: { id },
      data: {
        version: { increment: 1 },
        name: input.name ?? undefined,
        scopes: input.scopes ?? undefined,
        status: input.status ?? undefined,
      },
    });
  },

  /**
   * Stores only a secrets-service pointer, never raw secret material (ADR
   * §1 / architecture doc trust boundary #5: "Integration credentials live
   * in a secrets service and are exchanged server-side").
   */
  async addCredential(
    ctx: SecurityContext,
    db: Db,
    integrationId: string,
    input: { kind: CredentialKind; secretRef: string; scopes: string[]; expiresAt?: Date },
    createdBy: string
  ) {
    const integration = await db.integration.findFirst({ where: scoped(ctx, { id: integrationId }) });
    if (!integration) throw new IntegrationNotFoundError(integrationId);

    return db.connectorCredential.create({
      data: {
        tenantId: ctx.tenantId,
        integrationId,
        kind: input.kind,
        secretRef: input.secretRef,
        scopes: input.scopes,
        expiresAt: input.expiresAt,
        createdBy,
      },
    });
  },

  /**
   * Phase 1 connection test: no real connector adapters exist yet, so this
   * checks the integration has at least one non-expired credential and
   * reports HEALTHY/UNHEALTHY accordingly. Real per-connector health probes
   * (rate/latency/schema-drift checks per FR-07) are a follow-up once
   * concrete connector adapters land.
   */
  async testConnection(ctx: SecurityContext, db: Db, id: string) {
    const integration = await db.integration.findFirst({
      where: scoped(ctx, { id }),
      include: { credentials: true },
    });
    if (!integration) throw new IntegrationNotFoundError(id);

    const now = new Date();
    const hasValidCredential = integration.credentials.some((c) => !c.expiresAt || c.expiresAt > now);
    const healthStatus = hasValidCredential ? "HEALTHY" : "UNHEALTHY";
    const healthDetail = hasValidCredential
      ? "At least one non-expired credential is configured."
      : "No valid (non-expired) credential is configured for this integration.";

    return db.integration.update({
      where: { id },
      data: {
        healthStatus,
        healthCheckedAt: now,
        healthDetail,
        status: hasValidCredential ? "ACTIVE" : "ERROR",
      },
    });
  },
};
