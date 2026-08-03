"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { api, ApiClientError } from "@/lib/api/browser-client";

const STEPS = ["OPEN", "INVESTIGATING", "CONTAINED", "RESOLVED"] as const;

const ALLOWED_TRANSITIONS: Record<string, string[]> = {
  OPEN: ["INVESTIGATING", "CONTAINED", "RESOLVED"],
  INVESTIGATING: ["CONTAINED", "RESOLVED", "OPEN"],
  CONTAINED: ["RESOLVED", "INVESTIGATING"],
  RESOLVED: [],
};

export function StatusStepper({
  incidentId,
  status,
  version,
  canReopen,
}: {
  incidentId: string;
  status: string;
  version: number;
  canReopen: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();
  const [reopenReason, setReopenReason] = useState("");
  const [showReopenForm, setShowReopenForm] = useState(false);

  function transitionTo(next: string) {
    setError(undefined);
    startTransition(async () => {
      try {
        await api.patch(`/api/v1/incidents/${incidentId}`, { expectedVersion: version, status: next });
        router.refresh();
      } catch (err) {
        setError(err instanceof ApiClientError ? err.message : "Failed to update status.");
      }
    });
  }

  function reopen() {
    setError(undefined);
    startTransition(async () => {
      try {
        // The reopen reason isn't yet part of the API contract's reopen
        // body — captured here for the analyst's own record via a note.
        if (reopenReason.trim()) {
          await api.patch(`/api/v1/incidents/${incidentId}`, {
            expectedVersion: version,
            addNote: { body: `Reopen reason: ${reopenReason.trim()}` },
          }).catch(() => undefined);
        }
        await api.patch(`/api/v1/incidents/${incidentId}`, { expectedVersion: version, reopen: true });
        setShowReopenForm(false);
        setReopenReason("");
        router.refresh();
      } catch (err) {
        setError(err instanceof ApiClientError ? err.message : "Failed to reopen incident.");
      }
    });
  }

  const allowedNext = ALLOWED_TRANSITIONS[status] ?? [];

  return (
    <div className="flex flex-col gap-3">
      <ol className="flex items-center gap-2 text-sm" aria-label="Incident lifecycle">
        {STEPS.map((step, i) => {
          const currentIndex = STEPS.indexOf(status as (typeof STEPS)[number]);
          const isCurrent = step === status;
          const isPast = i < currentIndex;
          return (
            <li key={step} className="flex items-center gap-2">
              <span
                className={`rounded-full px-3 py-1 font-medium ${
                  isCurrent
                    ? "bg-brand-primary text-white"
                    : isPast
                      ? "bg-status-success/15 text-status-success"
                      : "bg-surface-raised text-text-secondary"
                }`}
              >
                {step.charAt(0) + step.slice(1).toLowerCase()}
              </span>
              {i < STEPS.length - 1 ? <span className="text-text-secondary">→</span> : null}
            </li>
          );
        })}
      </ol>

      {status === "RESOLVED" ? (
        canReopen ? (
          <div className="flex flex-col gap-2">
            {showReopenForm ? (
              <div className="flex flex-col gap-2 rounded-md border border-border-default p-3">
                <label htmlFor="reopen-reason" className="text-xs font-medium text-text-secondary">
                  Reason for reopening (required for the audit trail)
                </label>
                <textarea
                  id="reopen-reason"
                  value={reopenReason}
                  onChange={(e) => setReopenReason(e.target.value)}
                  rows={2}
                  className="rounded-md border border-border-default bg-surface px-2 py-1 text-sm text-text-primary"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={pending || !reopenReason.trim()}
                    onClick={reopen}
                    className="rounded-md bg-brand-primary px-3 py-1.5 text-sm font-medium text-white disabled:opacity-60"
                  >
                    Confirm reopen
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowReopenForm(false)}
                    className="rounded-md px-3 py-1.5 text-sm text-text-secondary hover:bg-surface-raised"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowReopenForm(true)}
                className="self-start rounded-md border border-border-default px-3 py-1.5 text-sm font-medium text-text-primary hover:bg-surface-raised"
              >
                Reopen incident
              </button>
            )}
          </div>
        ) : null
      ) : (
        <div className="flex flex-wrap gap-2">
          {allowedNext.map((next) => (
            <button
              key={next}
              type="button"
              disabled={pending}
              onClick={() => transitionTo(next)}
              className="rounded-md border border-border-default px-3 py-1.5 text-sm font-medium text-text-primary hover:bg-surface-raised disabled:opacity-60"
            >
              Move to {next.charAt(0) + next.slice(1).toLowerCase()}
            </button>
          ))}
        </div>
      )}

      {error ? (
        <p role="alert" className="text-sm text-status-error">
          {error}
        </p>
      ) : null}
    </div>
  );
}
