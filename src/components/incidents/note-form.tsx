"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { api, ApiClientError } from "@/lib/api/browser-client";

export function NoteForm({ incidentId, version }: { incidentId: string; version: number }) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!body.trim()) return;
    setError(undefined);
    startTransition(async () => {
      try {
        await api.patch(`/api/v1/incidents/${incidentId}`, {
          expectedVersion: version,
          addNote: { body: body.trim() },
        });
        setBody("");
        router.refresh();
      } catch (err) {
        setError(err instanceof ApiClientError ? err.message : "Failed to add note.");
      }
    });
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-2">
      <label htmlFor="note-body" className="text-xs font-medium text-text-secondary">
        Add a note
      </label>
      <textarea
        id="note-body"
        value={body}
        onChange={(e) => setBody(e.target.value)}
        rows={2}
        placeholder="Log an observation or action taken…"
        className="rounded-md border border-border-default bg-surface px-3 py-2 text-sm text-text-primary placeholder:text-text-secondary"
      />
      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={pending || !body.trim()}
          className="self-start rounded-md bg-brand-primary px-3 py-1.5 text-sm font-medium text-white disabled:opacity-60"
        >
          Add note
        </button>
        {error ? (
          <p role="alert" className="text-sm text-status-error">
            {error}
          </p>
        ) : null}
      </div>
    </form>
  );
}
