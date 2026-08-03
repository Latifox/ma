"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { api, ApiClientError } from "@/lib/api/browser-client";

export function TestConnectionButton({ integrationId }: { integrationId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();

  function onTest() {
    setError(undefined);
    startTransition(async () => {
      try {
        await api.post(`/api/v1/integrations/${integrationId}/test`);
        router.refresh();
      } catch (err) {
        setError(err instanceof ApiClientError ? err.message : "Connection test failed to run.");
      }
    });
  }

  return (
    <div className="flex flex-col gap-1">
      <button
        type="button"
        disabled={pending}
        onClick={onTest}
        className="inline-flex items-center gap-2 self-start rounded-md border border-border-default px-3 py-1.5 text-sm font-medium text-text-primary hover:bg-surface disabled:opacity-60"
      >
        <RefreshCw size={14} className={pending ? "animate-spin motion-reduce:animate-none" : ""} aria-hidden />
        {pending ? "Testing…" : "Test connection"}
      </button>
      {error ? (
        <p role="alert" className="text-xs text-status-error">
          {error}
        </p>
      ) : null}
    </div>
  );
}
