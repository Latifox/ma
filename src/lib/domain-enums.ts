// zod needs a plain string-literal tuple, not the Prisma-generated const
// object — these are kept in lockstep with prisma/schema.prisma by hand.

export const INCIDENT_STATUSES = ["OPEN", "INVESTIGATING", "CONTAINED", "RESOLVED"] as const;
export const SEVERITIES = ["LOW", "MEDIUM", "HIGH", "CRITICAL"] as const;
export const RULE_TYPES = ["QUERY", "THRESHOLD", "THREAT_MATCH", "CODE", "AI_ASSISTED"] as const;
export const DEPLOYMENT_STAGES = ["STAGED", "ENABLED"] as const;
export const CREDENTIAL_KINDS = ["OAUTH2", "API_KEY"] as const;
export const INTEGRATION_STATUSES = ["ACTIVE", "DISABLED"] as const;
