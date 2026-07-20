import type { Db } from "@/lib/db";
import type { SecurityContext } from "@/lib/security-context";
import { scoped } from "@/lib/repositories/scope";
import { buildCursorPage, type CursorPage } from "@/lib/api/pagination";
import type { RuleType } from "@/generated/prisma/enums";

export class RuleNotFoundError extends Error {}

export const RuleRepository = {
  async list(
    ctx: SecurityContext,
    db: Db,
    opts: { cursor?: string; limit: number }
  ): Promise<CursorPage<Awaited<ReturnType<typeof db.rule.findMany>>[number]>> {
    const rows = await db.rule.findMany({
      where: scoped(ctx, {}),
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: opts.limit + 1,
      include: { currentVersion: true },
      ...(opts.cursor ? { cursor: { id: opts.cursor }, skip: 1 } : {}),
    });
    return buildCursorPage(rows, opts.limit);
  },

  findById(ctx: SecurityContext, db: Db, id: string) {
    return db.rule.findFirst({
      where: scoped(ctx, { id }),
      include: { versions: { orderBy: { sequence: "desc" } }, currentVersion: true },
    });
  },

  /** Creates a Rule with its first RuleVersion (sequence 1, status DRAFT). Nothing is "current" (live) until an explicit deploy. */
  async create(
    ctx: SecurityContext,
    db: Db,
    input: { name: string; ruleType: RuleType; definition: unknown; changeNote?: string },
    authorId: string
  ) {
    const rule = await db.rule.create({
      data: { tenantId: ctx.tenantId, name: input.name, ruleType: input.ruleType, createdBy: authorId },
    });
    const version = await db.ruleVersion.create({
      data: {
        tenantId: ctx.tenantId,
        ruleId: rule.id,
        sequence: 1,
        definition: input.definition as object,
        status: "DRAFT",
        authorId,
        changeNote: input.changeNote,
      },
    });
    return { rule, version };
  },

  /** Immutable snapshot per edit (ADR §2) — never mutates a prior RuleVersion row. */
  async createVersion(
    ctx: SecurityContext,
    db: Db,
    ruleId: string,
    input: { definition: unknown; changeNote?: string },
    authorId: string
  ) {
    const rule = await db.rule.findFirst({ where: scoped(ctx, { id: ruleId }) });
    if (!rule) throw new RuleNotFoundError(ruleId);

    const latest = await db.ruleVersion.findFirst({
      where: scoped(ctx, { ruleId }),
      orderBy: { sequence: "desc" },
    });
    const nextSequence = (latest?.sequence ?? 0) + 1;

    return db.ruleVersion.create({
      data: {
        tenantId: ctx.tenantId,
        ruleId,
        sequence: nextSequence,
        definition: input.definition as object,
        status: "DRAFT",
        authorId,
        changeNote: input.changeNote,
      },
    });
  },

  /**
   * Promotes a version to STAGED or ENABLED, recording a RuleDeployment
   * event either way. Enabling repoints Rule.currentVersionId at the new
   * version (a pointer swap) and archives whichever version was previously
   * enabled — no row is rewritten, so rolling back is the same pointer swap
   * run in reverse via `rollback` below.
   */
  async deploy(
    ctx: SecurityContext,
    db: Db,
    ruleId: string,
    versionId: string,
    stage: "STAGED" | "ENABLED",
    actorId: string
  ) {
    const rule = await db.rule.findFirst({ where: scoped(ctx, { id: ruleId }) });
    if (!rule) throw new RuleNotFoundError(ruleId);
    const version = await db.ruleVersion.findFirst({ where: scoped(ctx, { id: versionId, ruleId }) });
    if (!version) throw new RuleNotFoundError(versionId);

    if (stage === "STAGED") {
      await db.ruleVersion.update({ where: { id: versionId }, data: { status: "STAGED" } });
    } else {
      if (rule.currentVersionId && rule.currentVersionId !== versionId) {
        await db.ruleVersion.update({ where: { id: rule.currentVersionId }, data: { status: "ARCHIVED" } });
      }
      await db.ruleVersion.update({ where: { id: versionId }, data: { status: "ENABLED" } });
      await db.rule.update({ where: { id: ruleId }, data: { currentVersionId: versionId, version: { increment: 1 } } });
    }

    return db.ruleDeployment.create({
      data: {
        tenantId: ctx.tenantId,
        ruleVersionId: versionId,
        stage,
        enabledAt: stage === "ENABLED" ? new Date() : null,
        createdBy: actorId,
      },
    });
  },

  /** Repoints currentVersionId at an older, already-ENABLED-before version — a pointer swap, not a data rewrite. */
  async rollback(ctx: SecurityContext, db: Db, ruleId: string, toVersionId: string, actorId: string) {
    const rule = await db.rule.findFirst({ where: scoped(ctx, { id: ruleId }) });
    if (!rule) throw new RuleNotFoundError(ruleId);
    const target = await db.ruleVersion.findFirst({ where: scoped(ctx, { id: toVersionId, ruleId }) });
    if (!target) throw new RuleNotFoundError(toVersionId);

    if (rule.currentVersionId && rule.currentVersionId !== toVersionId) {
      await db.ruleVersion.update({ where: { id: rule.currentVersionId }, data: { status: "ARCHIVED" } });
    }
    await db.ruleVersion.update({ where: { id: toVersionId }, data: { status: "ENABLED" } });
    await db.rule.update({ where: { id: ruleId }, data: { currentVersionId: toVersionId, version: { increment: 1 } } });

    return db.ruleDeployment.create({
      data: {
        tenantId: ctx.tenantId,
        ruleVersionId: toVersionId,
        stage: "ROLLED_BACK",
        enabledAt: new Date(),
        createdBy: actorId,
      },
    });
  },
};
