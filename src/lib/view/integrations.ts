import "server-only";
import { withTenant } from "@/lib/db";
import type { SecurityContext } from "@/lib/security-context";

export interface IntegrationListItem {
  id: string;
  connectorType: string;
  name: string;
  status: string;
  healthStatus: string;
  healthCheckedAt: string | null;
  scopes: string[];
  createdAt: string;
}

interface RawIntegration {
  id: string;
  connectorType: string;
  name: string;
  status: string;
  healthStatus: string;
  healthCheckedAt: Date | null;
  scopes: string[];
  createdAt: Date;
}

export function toIntegrationListItem(row: RawIntegration): IntegrationListItem {
  return {
    id: row.id,
    connectorType: row.connectorType,
    name: row.name,
    status: row.status,
    healthStatus: row.healthStatus,
    healthCheckedAt: row.healthCheckedAt ? row.healthCheckedAt.toISOString() : null,
    scopes: row.scopes,
    createdAt: row.createdAt.toISOString(),
  };
}

export interface CredentialListItem {
  id: string;
  kind: string;
  scopes: string[];
  rotatedAt: string | null;
  expiresAt: string | null;
  createdAt: string;
}

// Credentials aren't part of the GET /api/v1/integrations/:id response body
// (only returned inline from the POST .../credentials call) — read directly
// for the detail page's read-only "Permissions & scopes" panel rather than
// widening the API contract for a display-only need.
export async function getIntegrationCredentials(
  ctx: SecurityContext,
  integrationId: string
): Promise<CredentialListItem[]> {
  return withTenant(ctx.tenantId, async (db) => {
    const rows = await db.connectorCredential.findMany({
      where: { tenantId: ctx.tenantId, integrationId },
      orderBy: { createdAt: "desc" },
    });
    return rows.map((row) => ({
      id: row.id,
      kind: row.kind,
      scopes: row.scopes,
      rotatedAt: row.rotatedAt ? row.rotatedAt.toISOString() : null,
      expiresAt: row.expiresAt ? row.expiresAt.toISOString() : null,
      createdAt: row.createdAt.toISOString(),
    }));
  });
}
