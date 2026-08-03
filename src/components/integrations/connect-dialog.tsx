"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { Field, inputClassName } from "@/components/ui/form";
import { api, ApiClientError } from "@/lib/api/browser-client";
import { CONNECTOR_SUGGESTIONS } from "@/lib/view/connector-suggestions";

const ALL_SCOPES = ["read:events", "read:users", "read:devices", "read:alerts", "read:audit_log"];

export function ConnectDialog() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(1);
  const [connectorType, setConnectorType] = useState("");
  const [name, setName] = useState("");
  const [scopes, setScopes] = useState<string[]>([]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();

  function reset() {
    setOpen(false);
    setStep(1);
    setConnectorType("");
    setName("");
    setScopes([]);
    setError(undefined);
  }

  function toggleScope(scope: string) {
    setScopes((prev) => (prev.includes(scope) ? prev.filter((s) => s !== scope) : [...prev, scope]));
  }

  async function onConnect() {
    setError(undefined);
    setPending(true);
    try {
      const integration = await api.post<{ id: string }>("/api/v1/integrations", {
        connectorType,
        name,
        scopes,
      });
      reset();
      router.push(`/integrations/${integration.id}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Failed to connect integration.");
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-2 rounded-md bg-brand-primary px-4 py-2 text-sm font-medium text-white hover:opacity-90"
      >
        <Plus size={16} aria-hidden />
        Connect integration
      </button>

      {open ? (
        <Modal title={`Connect a data source (step ${step} of 3)`} onClose={reset}>
          {error ? (
            <p role="alert" className="mb-3 rounded-md border border-status-error/40 bg-status-error/10 px-3 py-2 text-sm text-status-error">
              {error}
            </p>
          ) : null}

          {step === 1 ? (
            <div className="flex flex-col gap-4">
              <Field label="Connector type" name="connectorType">
                <input
                  id="connectorType"
                  list="connector-suggestions"
                  value={connectorType}
                  onChange={(e) => setConnectorType(e.target.value)}
                  placeholder="e.g. okta, crowdstrike, aws_cloudtrail"
                  className={inputClassName()}
                />
                <datalist id="connector-suggestions">
                  {CONNECTOR_SUGGESTIONS.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.category}
                    </option>
                  ))}
                </datalist>
              </Field>
              <Field label="Display name" name="name">
                <input
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Production Okta"
                  className={inputClassName()}
                />
              </Field>
              <button
                type="button"
                disabled={!connectorType.trim() || !name.trim()}
                onClick={() => setStep(2)}
                className="self-start rounded-md bg-brand-primary px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
              >
                Next
              </button>
            </div>
          ) : null}

          {step === 2 ? (
            <div className="flex flex-col gap-4">
              <div>
                <p className="mb-2 text-sm font-medium text-text-primary">Least-privilege scopes</p>
                <p className="mb-3 text-xs text-text-secondary">Nothing is pre-checked — grant only what this integration needs.</p>
                <div className="flex flex-col gap-2">
                  {ALL_SCOPES.map((scope) => (
                    <label key={scope} className="flex items-center gap-2 text-sm text-text-primary">
                      <input
                        type="checkbox"
                        checked={scopes.includes(scope)}
                        onChange={() => toggleScope(scope)}
                        className="h-4 w-4 rounded border-border-default"
                      />
                      {scope}
                    </label>
                  ))}
                </div>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => setStep(1)} className="rounded-md px-3 py-2 text-sm text-text-secondary hover:bg-surface">
                  Back
                </button>
                <button type="button" onClick={() => setStep(3)} className="rounded-md bg-brand-primary px-4 py-2 text-sm font-medium text-white">
                  Next
                </button>
              </div>
            </div>
          ) : null}

          {step === 3 ? (
            <div className="flex flex-col gap-4">
              <dl className="flex flex-col gap-2 rounded-md border border-border-default p-3 text-sm">
                <div className="flex justify-between">
                  <dt className="text-text-secondary">Connector</dt>
                  <dd className="text-text-primary">{connectorType}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-text-secondary">Name</dt>
                  <dd className="text-text-primary">{name}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-text-secondary">Scopes</dt>
                  <dd className="text-text-primary">{scopes.length ? scopes.join(", ") : "None"}</dd>
                </div>
              </dl>
              <p className="text-xs text-text-secondary">
                Credentials are exchanged after this step, on the integration&apos;s detail page — never entered here.
              </p>
              <div className="flex gap-2">
                <button type="button" onClick={() => setStep(2)} className="rounded-md px-3 py-2 text-sm text-text-secondary hover:bg-surface">
                  Back
                </button>
                <button
                  type="button"
                  disabled={pending}
                  onClick={onConnect}
                  className="rounded-md bg-brand-primary px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
                >
                  {pending ? "Connecting…" : "Connect"}
                </button>
              </div>
            </div>
          ) : null}
        </Modal>
      ) : null}
    </>
  );
}
