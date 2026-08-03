// Plain client-safe data (no "server-only" import) — kept out of
// src/lib/view/integrations.ts so client components referencing this list
// don't pull the Prisma/pg server module into the browser bundle.
export const CONNECTOR_SUGGESTIONS = [
  { value: "okta", category: "Identity" },
  { value: "azure_ad", category: "Identity" },
  { value: "crowdstrike", category: "Endpoint" },
  { value: "sentinelone", category: "Endpoint" },
  { value: "aws_cloudtrail", category: "Cloud" },
  { value: "gcp_audit_log", category: "Cloud" },
  { value: "palo_alto_firewall", category: "Network" },
  { value: "okta_system_log", category: "SaaS" },
] as const;
