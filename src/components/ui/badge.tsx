import type { LucideIcon } from "lucide-react";
import {
  AlertTriangle,
  AlertOctagon,
  Info,
  CircleDot,
  CheckCircle2,
  Circle,
  XCircle,
  Clock,
} from "lucide-react";
import type { Severity } from "@/generated/prisma/enums";

// Severity/status is never color-only (WCAG SC 1.4.1, MAX-5 design tenet):
// every badge pairs a color with an icon and a text label.

const SEVERITY_META: Record<Severity, { label: string; className: string; Icon: LucideIcon }> = {
  CRITICAL: { label: "Critical", className: "text-severity-critical", Icon: AlertOctagon },
  HIGH: { label: "High", className: "text-severity-high", Icon: AlertTriangle },
  MEDIUM: { label: "Medium", className: "text-severity-medium", Icon: CircleDot },
  LOW: { label: "Low", className: "text-severity-low", Icon: Info },
};

export function SeverityBadge({ severity }: { severity: Severity }) {
  const { label, className, Icon } = SEVERITY_META[severity];
  return (
    <span className={`inline-flex items-center gap-1.5 text-sm font-medium ${className}`}>
      <Icon size={14} aria-hidden />
      {label}
    </span>
  );
}

const STATUS_CHIP_BASE =
  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium";

const INCIDENT_STATUS_META: Record<
  string,
  { label: string; className: string; Icon: LucideIcon }
> = {
  OPEN: { label: "Open", className: "border-severity-critical/40 text-severity-critical", Icon: Circle },
  INVESTIGATING: { label: "Investigating", className: "border-severity-medium/40 text-severity-medium", Icon: Clock },
  CONTAINED: { label: "Contained", className: "border-status-warning/40 text-status-warning", Icon: AlertTriangle },
  RESOLVED: { label: "Resolved", className: "border-status-success/40 text-status-success", Icon: CheckCircle2 },
};

export function IncidentStatusChip({ status }: { status: string }) {
  const meta = INCIDENT_STATUS_META[status] ?? { label: status, className: "text-text-secondary", Icon: Circle };
  const { label, className, Icon } = meta;
  return (
    <span className={`${STATUS_CHIP_BASE} ${className}`}>
      <Icon size={12} aria-hidden />
      {label}
    </span>
  );
}

const RULE_STAGE_META: Record<string, { label: string; className: string; Icon: LucideIcon }> = {
  DRAFT: { label: "Draft", className: "border-text-secondary/40 text-text-secondary", Icon: Circle },
  STAGED: { label: "Staged", className: "border-status-warning/40 text-status-warning", Icon: Clock },
  ENABLED: { label: "Enabled", className: "border-status-success/40 text-status-success", Icon: CheckCircle2 },
  ARCHIVED: { label: "Archived", className: "border-text-secondary/40 text-text-secondary", Icon: XCircle },
};

export function RuleStageChip({ stage }: { stage: string }) {
  const meta = RULE_STAGE_META[stage] ?? { label: stage, className: "text-text-secondary", Icon: Circle };
  const { label, className, Icon } = meta;
  return (
    <span className={`${STATUS_CHIP_BASE} ${className}`}>
      <Icon size={12} aria-hidden />
      {label}
    </span>
  );
}

const INTEGRATION_STATUS_META: Record<
  string,
  { label: string; className: string; Icon: LucideIcon }
> = {
  PENDING: { label: "Not connected", className: "border-text-secondary/40 text-text-secondary", Icon: Circle },
  ACTIVE: { label: "Connected", className: "border-status-success/40 text-status-success", Icon: CheckCircle2 },
  DISABLED: { label: "Disabled", className: "border-text-secondary/40 text-text-secondary", Icon: XCircle },
  ERROR: { label: "Error", className: "border-status-error/40 text-status-error", Icon: AlertOctagon },
};

export function IntegrationStatusChip({ status }: { status: string }) {
  const meta = INTEGRATION_STATUS_META[status] ?? { label: status, className: "text-text-secondary", Icon: Circle };
  const { label, className, Icon } = meta;
  return (
    <span className={`${STATUS_CHIP_BASE} ${className}`}>
      <Icon size={12} aria-hidden />
      {label}
    </span>
  );
}

const HEALTH_META: Record<string, { label: string; className: string; Icon: LucideIcon }> = {
  UNKNOWN: { label: "Unknown", className: "border-text-secondary/40 text-text-secondary", Icon: Circle },
  HEALTHY: { label: "Healthy", className: "border-status-success/40 text-status-success", Icon: CheckCircle2 },
  DEGRADED: { label: "Degraded", className: "border-status-warning/40 text-status-warning", Icon: AlertTriangle },
  UNHEALTHY: { label: "Unhealthy", className: "border-status-error/40 text-status-error", Icon: AlertOctagon },
};

export function HealthChip({ health }: { health: string }) {
  const meta = HEALTH_META[health] ?? { label: health, className: "text-text-secondary", Icon: Circle };
  const { label, className, Icon } = meta;
  return (
    <span className={`${STATUS_CHIP_BASE} ${className}`}>
      <Icon size={12} aria-hidden />
      {label}
    </span>
  );
}
