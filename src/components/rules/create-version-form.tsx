"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Field, inputClassName } from "@/components/ui/form";
import { api, ApiClientError } from "@/lib/api/browser-client";

export function CreateVersionForm({
  ruleId,
  latestDefinition,
}: {
  ruleId: string;
  latestDefinition: unknown;
}) {
  const router = useRouter();
  const [definition, setDefinition] = useState(() => JSON.stringify(latestDefinition ?? {}, null, 2));
  const [changeNote, setChangeNote] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(undefined);

    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(definition);
    } catch {
      setError("Definition must be valid JSON.");
      return;
    }

    setPending(true);
    try {
      await api.post(`/api/v1/rules/${ruleId}/versions`, { definition: parsed, changeNote: changeNote || undefined });
      setChangeNote("");
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Failed to save new version.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3">
      {error ? (
        <p role="alert" className="rounded-md border border-status-error/40 bg-status-error/10 px-3 py-2 text-sm text-status-error">
          {error}
        </p>
      ) : null}
      <Field label="Definition (JSON)" name="new-version-definition">
        <textarea
          id="new-version-definition"
          value={definition}
          onChange={(e) => setDefinition(e.target.value)}
          rows={8}
          className={`${inputClassName()} font-mono`}
        />
      </Field>
      <Field label="Change note" name="new-version-note">
        <input
          id="new-version-note"
          value={changeNote}
          onChange={(e) => setChangeNote(e.target.value)}
          className={inputClassName()}
        />
      </Field>
      <button
        type="submit"
        disabled={pending}
        className="self-start rounded-md bg-brand-primary px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
      >
        {pending ? "Saving…" : "Save as new draft version"}
      </button>
    </form>
  );
}
