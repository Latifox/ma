import { randomUUID } from "node:crypto";
import type { Db } from "@/lib/db";
import type { SecurityContext } from "@/lib/security-context";
import { scoped } from "@/lib/repositories/scope";
import { buildCursorPage, type CursorPage } from "@/lib/api/pagination";
import type { IncidentStatus, Severity } from "@/generated/prisma/enums";
import type { Prisma } from "@/generated/prisma/client";

const OPEN_STATUSES: IncidentStatus[] = ["OPEN", "INVESTIGATING"];

function toInputJson(value: unknown[]): Prisma.InputJsonValue {
  return value as unknown as Prisma.InputJsonValue;
}

export interface IngestSignalInput {
  title: string;
  severity: Severity;
  confidence: number;
  source: string;
  dedupeKey?: string;
  correlationWindowMinutes?: number;
  entities?: unknown[];
  evidenceRefs?: unknown[];
  ruleDeploymentId?: string;
  occurredAt?: Date;
}

const DEFAULT_CORRELATION_WINDOW_MINUTES = 15;

// Lifecycle per FR-02: open -> investigating -> contained -> resolved,
// resolved -> investigating only via the dedicated reopen operation below.
const ALLOWED_TRANSITIONS: Record<IncidentStatus, IncidentStatus[]> = {
  OPEN: ["INVESTIGATING", "CONTAINED", "RESOLVED"],
  INVESTIGATING: ["CONTAINED", "RESOLVED", "OPEN"],
  CONTAINED: ["RESOLVED", "INVESTIGATING"],
  RESOLVED: [],
};

export class InvalidTransitionError extends Error {}
export class VersionConflictError extends Error {}

export const IncidentRepository = {
  async list(
    ctx: SecurityContext,
    db: Db,
    opts: { status?: IncidentStatus; cursor?: string; limit: number }
  ): Promise<CursorPage<Awaited<ReturnType<typeof db.incident.findMany>>[number]>> {
    const rows = await db.incident.findMany({
      // `status: undefined` omits the filter; `status: null` would be
      // rejected by Prisma (the column isn't nullable) — never forward a
      // raw `?status=` query value here without normalizing null first.
      where: scoped(ctx, opts.status ? { status: opts.status } : {}),
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: opts.limit + 1,
      ...(opts.cursor ? { cursor: { id: opts.cursor }, skip: 1 } : {}),
    });
    return buildCursorPage(rows, opts.limit);
  },

  findById(ctx: SecurityContext, db: Db, id: string) {
    return db.incident.findFirst({ where: scoped(ctx, { id }) });
  },

  /**
   * Ingest+dedupe entry point (FR-02): a matching, still-open incident with
   * the same dedupeKey inside the correlation window absorbs this signal;
   * otherwise a new incident opens. Correlation is keyed on
   * (tenantId, dedupeKey) and windowed on the *incident's* createdAt, not
   * the signal's occurredAt, so the window can't be extended indefinitely
   * by a steady drip of matching signals.
   */
  async ingestSignal(ctx: SecurityContext, db: Db, input: IngestSignalInput, createdBy: string) {
    const dedupeKey = input.dedupeKey ?? randomUUID();
    const windowMinutes = input.correlationWindowMinutes ?? DEFAULT_CORRELATION_WINDOW_MINUTES;
    const occurredAt = input.occurredAt ?? new Date();
    const windowStart = new Date(Date.now() - windowMinutes * 60_000);

    const existing = await db.incident.findFirst({
      where: scoped(ctx, {
        dedupeKey,
        status: { in: OPEN_STATUSES },
        createdAt: { gte: windowStart },
      }),
      orderBy: { createdAt: "desc" },
    });

    let incident;
    if (existing) {
      incident = await db.incident.update({
        where: { id: existing.id },
        data: {
          version: { increment: 1 },
          confidence: Math.max(existing.confidence, input.confidence),
          severity: severityRank(input.severity) > severityRank(existing.severity) ? input.severity : existing.severity,
          entities: mergeJsonArrays(existing.entities, input.entities),
          evidenceRefs: mergeJsonArrays(existing.evidenceRefs, input.evidenceRefs),
        },
      });
    } else {
      incident = await db.incident.create({
        data: {
          tenantId: ctx.tenantId,
          title: input.title,
          status: "OPEN",
          severity: input.severity,
          confidence: input.confidence,
          source: input.source,
          dedupeKey,
          correlationWindowMinutes: windowMinutes,
          entities: toInputJson(input.entities ?? []),
          evidenceRefs: toInputJson(input.evidenceRefs ?? []),
          createdBy,
        },
      });
    }

    if (input.ruleDeploymentId) {
      await db.signal.create({
        data: {
          tenantId: ctx.tenantId,
          ruleDeploymentId: input.ruleDeploymentId,
          incidentId: incident.id,
          dedupeKey,
          severity: input.severity,
          confidence: input.confidence,
          payload: { entities: input.entities ?? [], evidenceRefs: input.evidenceRefs ?? [] } as unknown as Prisma.InputJsonValue,
          occurredAt,
        },
      });
    }

    return { incident, merged: Boolean(existing) };
  },

  /** Ordinary field updates + lifecycle transitions; not the reopen path. */
  async update(
    ctx: SecurityContext,
    db: Db,
    id: string,
    input: {
      expectedVersion: number;
      status?: IncidentStatus;
      severity?: Severity;
      confidence?: number;
      assigneeId?: string | null;
      addNote?: { authorId: string; body: string };
    }
  ) {
    const current = await db.incident.findFirst({ where: scoped(ctx, { id }) });
    if (!current) return null;
    if (current.version !== input.expectedVersion) {
      throw new VersionConflictError(
        `expected version ${input.expectedVersion}, current version is ${current.version}`
      );
    }

    if (input.status && input.status !== current.status) {
      if (!ALLOWED_TRANSITIONS[current.status].includes(input.status)) {
        throw new InvalidTransitionError(`cannot transition from ${current.status} to ${input.status}`);
      }
    }

    const notes = input.addNote
      ? mergeJsonArrays(current.notes, [
          { authorId: input.addNote.authorId, body: input.addNote.body, at: new Date().toISOString() },
        ])
      : current.notes;

    const updated = await db.incident.update({
      where: { id },
      data: {
        version: { increment: 1 },
        status: input.status ?? undefined,
        severity: input.severity ?? undefined,
        confidence: input.confidence ?? undefined,
        assigneeId: input.assigneeId === undefined ? undefined : input.assigneeId,
        resolvedAt: input.status === "RESOLVED" ? new Date() : input.status ? null : undefined,
        notes: notes as Prisma.InputJsonValue,
      },
    });

    return updated;
  },

  /** Resolved incidents can only return to INVESTIGATING through this — the audit trail of prior resolution stays immutable. */
  async reopen(ctx: SecurityContext, db: Db, id: string, expectedVersion: number) {
    const current = await db.incident.findFirst({ where: scoped(ctx, { id }) });
    if (!current) return null;
    if (current.status !== "RESOLVED") {
      throw new InvalidTransitionError("only a resolved incident can be reopened");
    }
    if (current.version !== expectedVersion) {
      throw new VersionConflictError(`expected version ${expectedVersion}, current version is ${current.version}`);
    }

    return db.incident.update({
      where: { id },
      data: {
        version: { increment: 1 },
        status: "INVESTIGATING",
        resolvedAt: null,
        reopenedCount: { increment: 1 },
      },
    });
  },
};

function severityRank(severity: Severity): number {
  return { LOW: 0, MEDIUM: 1, HIGH: 2, CRITICAL: 3 }[severity];
}

function mergeJsonArrays(existing: unknown, incoming: unknown[] | undefined): Prisma.InputJsonValue {
  const base = Array.isArray(existing) ? existing : [];
  if (!incoming || incoming.length === 0) return toInputJson(base);
  return toInputJson([...base, ...incoming]);
}
