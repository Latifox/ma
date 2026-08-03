"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RuleStageChip } from "@/components/ui/badge";
import { formatDateTime } from "@/lib/view/format";
import { api, ApiClientError } from "@/lib/api/browser-client";
import type { RuleVersionItem } from "@/lib/view/rules";

export function VersionsPanel({
  ruleId,
  versions,
  currentVersionId,
}: {
  ruleId: string;
  versions: RuleVersionItem[];
  currentVersionId: string | null;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();
  const [busyVersionId, setBusyVersionId] = useState<string>();

  function deploy(versionId: string, stage: "STAGED" | "ENABLED") {
    if (stage === "ENABLED" && !window.confirm("Enabling in Production will start generating signals immediately. Continue?")) {
      return;
    }
    setError(undefined);
    setBusyVersionId(versionId);
    startTransition(async () => {
      try {
        await api.post(`/api/v1/rules/${ruleId}/deployments`, { versionId, stage });
        router.refresh();
      } catch (err) {
        setError(err instanceof ApiClientError ? err.message : "Failed to deploy version.");
      }
    });
  }

  function rollback(toVersionId: string) {
    setError(undefined);
    setBusyVersionId(toVersionId);
    startTransition(async () => {
      try {
        await api.post(`/api/v1/rules/${ruleId}/rollback`, { toVersionId });
        router.refresh();
      } catch (err) {
        setError(err instanceof ApiClientError ? err.message : "Failed to restore version.");
      }
    });
  }

  return (
    <div className="flex flex-col gap-3">
      {error ? (
        <p role="alert" className="text-sm text-status-error">
          {error}
        </p>
      ) : null}
      <ul className="flex flex-col divide-y divide-border-default">
        {versions.map((version) => {
          const isCurrent = version.id === currentVersionId;
          const isBusy = pending && busyVersionId === version.id;
          return (
            <li key={version.id} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-col gap-1">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-text-primary">v{version.sequence}</span>
                  <RuleStageChip stage={version.status} />
                  {isCurrent ? <span className="text-xs text-brand-primary">Live</span> : null}
                </div>
                <p className="text-xs text-text-secondary">
                  {version.changeNote || "No change note"} &middot; {formatDateTime(version.createdAt)}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {version.status === "DRAFT" ? (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => deploy(version.id, "STAGED")}
                    className="rounded-md border border-border-default px-2.5 py-1 text-xs font-medium text-text-primary hover:bg-surface disabled:opacity-60"
                  >
                    Stage
                  </button>
                ) : null}
                {version.status !== "ENABLED" ? (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => deploy(version.id, "ENABLED")}
                    className="rounded-md border border-border-default px-2.5 py-1 text-xs font-medium text-text-primary hover:bg-surface disabled:opacity-60"
                  >
                    Enable in production
                  </button>
                ) : null}
                {version.status === "ARCHIVED" ? (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => rollback(version.id)}
                    className="rounded-md border border-border-default px-2.5 py-1 text-xs font-medium text-text-primary hover:bg-surface disabled:opacity-60"
                    title="Restores this version as live — a pointer swap, not a data rewrite."
                  >
                    Restore this version
                  </button>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
