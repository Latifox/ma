"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Field, inputClassName } from "@/components/ui/form";
import { api, ApiClientError } from "@/lib/api/browser-client";
import { CREDENTIAL_KINDS } from "@/lib/domain-enums";

export function CredentialForm({ integrationId, hasExisting }: { integrationId: string; hasExisting: boolean }) {
  const router = useRouter();
  const [kind, setKind] = useState<(typeof CREDENTIAL_KINDS)[number]>("API_KEY");
  const [secretRef, setSecretRef] = useState("");
  const [scopesInput, setScopesInput] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(undefined);
    setPending(true);
    try {
      await api.post(`/api/v1/integrations/${integrationId}/credentials`, {
        kind,
        secretRef,
        scopes: scopesInput.split(",").map((s) => s.trim()).filter(Boolean),
        expiresAt: expiresAt ? new Date(expiresAt).toISOString() : undefined,
      });
      setSecretRef("");
      setScopesInput("");
      setExpiresAt("");
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Failed to store credential.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3">
      {hasExisting ? (
        <p className="text-xs text-text-secondary">
          Adding a new credential rotates access — the previous one stays on record for audit but this integration
          will use the newest non-expired credential going forward.
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="rounded-md border border-status-error/40 bg-status-error/10 px-3 py-2 text-sm text-status-error">
          {error}
        </p>
      ) : null}
      <Field label="Credential kind" name="kind">
        <select
          id="kind"
          value={kind}
          onChange={(e) => setKind(e.target.value as (typeof CREDENTIAL_KINDS)[number])}
          className={inputClassName()}
        >
          {CREDENTIAL_KINDS.map((k) => (
            <option key={k} value={k}>
              {k}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Secret reference (pointer, never the raw secret)" name="secretRef">
        <input
          id="secretRef"
          value={secretRef}
          onChange={(e) => setSecretRef(e.target.value)}
          required
          placeholder="e.g. vault://secret/integrations/okta-prod"
          className={inputClassName()}
        />
      </Field>
      <Field label="Scopes (comma-separated)" name="scopes">
        <input
          id="scopes"
          value={scopesInput}
          onChange={(e) => setScopesInput(e.target.value)}
          placeholder="read:events, read:users"
          className={inputClassName()}
        />
      </Field>
      <Field label="Expires at (optional)" name="expiresAt">
        <input
          id="expiresAt"
          type="datetime-local"
          value={expiresAt}
          onChange={(e) => setExpiresAt(e.target.value)}
          className={inputClassName()}
        />
      </Field>
      <button
        type="submit"
        disabled={pending || !secretRef.trim()}
        className="self-start rounded-md bg-brand-primary px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
      >
        {pending ? "Saving…" : hasExisting ? "Rotate credential" : "Store credential"}
      </button>
    </form>
  );
}
