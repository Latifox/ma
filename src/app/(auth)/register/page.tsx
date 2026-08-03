"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { Field, inputClassName, FormErrorSummary } from "@/components/ui/form";

export default function RegisterPage() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>();
  const [formError, setFormError] = useState<string>();

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setFieldErrors(undefined);
    setFormError(undefined);

    const formData = new FormData(e.currentTarget);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: formData.get("displayName"),
          email: formData.get("email"),
          password: formData.get("password"),
          organizationName: formData.get("organizationName"),
          workspaceName: formData.get("workspaceName"),
          workspaceSlug: formData.get("workspaceSlug"),
        }),
      });
      if (!res.ok) {
        const problem = await res.json();
        if (problem.errors) setFieldErrors(problem.errors);
        else setFormError(problem.detail ?? problem.title ?? "Registration failed.");
        return;
      }
      router.push("/overview");
      router.refresh();
    } catch {
      setFormError("Network error. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <Card>
      <h1 className="mb-1 text-xl font-semibold text-text-primary">Create your workspace</h1>
      <p className="mb-6 text-sm text-text-secondary">
        You&apos;ll be the organization owner for this workspace.
      </p>
      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        {formError ? (
          <p role="alert" className="rounded-md border border-status-error/40 bg-status-error/10 px-3 py-2 text-sm text-status-error">
            {formError}
          </p>
        ) : null}
        <FormErrorSummary errors={fieldErrors} />
        <Field label="Your name" name="displayName" errors={fieldErrors?.displayName}>
          <input
            id="displayName"
            name="displayName"
            type="text"
            required
            autoComplete="name"
            className={inputClassName(Boolean(fieldErrors?.displayName))}
          />
        </Field>
        <Field label="Email" name="email" errors={fieldErrors?.email}>
          <input
            id="email"
            name="email"
            type="email"
            required
            autoComplete="email"
            className={inputClassName(Boolean(fieldErrors?.email))}
          />
        </Field>
        <Field label="Password" name="password" errors={fieldErrors?.password}>
          <input
            id="password"
            name="password"
            type="password"
            required
            minLength={12}
            autoComplete="new-password"
            className={inputClassName(Boolean(fieldErrors?.password))}
          />
        </Field>
        <p className="-mt-2 text-xs text-text-secondary">At least 12 characters.</p>
        <Field label="Organization name" name="organizationName" errors={fieldErrors?.organizationName}>
          <input
            id="organizationName"
            name="organizationName"
            type="text"
            required
            className={inputClassName(Boolean(fieldErrors?.organizationName))}
          />
        </Field>
        <Field label="Workspace name" name="workspaceName" errors={fieldErrors?.workspaceName}>
          <input
            id="workspaceName"
            name="workspaceName"
            type="text"
            required
            className={inputClassName(Boolean(fieldErrors?.workspaceName))}
          />
        </Field>
        <Field label="Workspace URL" name="workspaceSlug" errors={fieldErrors?.workspaceSlug}>
          <input
            id="workspaceSlug"
            name="workspaceSlug"
            type="text"
            required
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            placeholder="acme-soc"
            className={inputClassName(Boolean(fieldErrors?.workspaceSlug))}
          />
        </Field>
        <button
          type="submit"
          disabled={pending}
          className="mt-2 inline-flex items-center justify-center rounded-md bg-brand-primary px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-60"
        >
          {pending ? "Creating…" : "Create workspace"}
        </button>
      </form>
      <p className="mt-6 text-center text-sm text-text-secondary">
        Already have a workspace?{" "}
        <Link href="/login" className="font-medium text-brand-primary">
          Sign in
        </Link>
      </p>
    </Card>
  );
}
