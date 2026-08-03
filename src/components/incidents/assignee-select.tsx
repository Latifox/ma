"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { api, ApiClientError } from "@/lib/api/browser-client";
import type { AssignableMember } from "@/lib/view/incidents";

export function AssigneeSelect({
  incidentId,
  version,
  assigneeId,
  members,
}: {
  incidentId: string;
  version: number;
  assigneeId: string | null;
  members: AssignableMember[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();

  function onChange(nextId: string) {
    setError(undefined);
    startTransition(async () => {
      try {
        await api.patch(`/api/v1/incidents/${incidentId}`, {
          expectedVersion: version,
          assigneeId: nextId || null,
        });
        router.refresh();
      } catch (err) {
        setError(err instanceof ApiClientError ? err.message : "Failed to update assignee.");
      }
    });
  }

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor="assignee" className="text-xs font-medium text-text-secondary">
        Assignee
      </label>
      <select
        id="assignee"
        value={assigneeId ?? ""}
        disabled={pending}
        onChange={(e) => onChange(e.target.value)}
        className="rounded-md border border-border-default bg-surface px-2 py-1.5 text-sm text-text-primary"
      >
        <option value="">Unassigned</option>
        {members.map((m) => (
          <option key={m.id} value={m.id}>
            {m.displayName} ({m.roleName})
          </option>
        ))}
      </select>
      {error ? (
        <p role="alert" className="text-xs text-status-error">
          {error}
        </p>
      ) : null}
    </div>
  );
}
