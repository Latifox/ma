"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { api, ApiClientError } from "@/lib/api/browser-client";

export function StatusToggle({
  integrationId,
  status,
  version,
}: {
  integrationId: string;
  status: string;
  version: number;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();

  function setStatus(next: "ACTIVE" | "DISABLED") {
    setError(undefined);
    startTransition(async () => {
      try {
        await api.patch(`/api/v1/integrations/${integrationId}`, { expectedVersion: version, status: next });
        router.refresh();
      } catch (err) {
        setError(err instanceof ApiClientError ? err.message : "Failed to update status.");
      }
    });
  }

  if (status === "PENDING" || status === "ERROR") {
    return <p className="text-xs text-text-secondary">Add a credential and run a connection test to activate this integration.</p>;
  }

  return (
    <div className="flex flex-col gap-1">
      <div className="flex gap-2">
        <button
          type="button"
          disabled={pending || status === "ACTIVE"}
          onClick={() => setStatus("ACTIVE")}
          className="rounded-md border border-border-default px-3 py-1.5 text-sm font-medium text-text-primary hover:bg-surface disabled:opacity-60"
        >
          Enable
        </button>
        <button
          type="button"
          disabled={pending || status === "DISABLED"}
          onClick={() => setStatus("DISABLED")}
          className="rounded-md border border-border-default px-3 py-1.5 text-sm font-medium text-text-primary hover:bg-surface disabled:opacity-60"
        >
          Disable
        </button>
      </div>
      {error ? (
        <p role="alert" className="text-xs text-status-error">
          {error}
        </p>
      ) : null}
    </div>
  );
}
