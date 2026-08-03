"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { Field, inputClassName, FormErrorSummary } from "@/components/ui/form";

export default function LoginPage() {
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
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: formData.get("email"),
          password: formData.get("password"),
        }),
      });
      if (!res.ok) {
        const problem = await res.json();
        if (problem.errors) setFieldErrors(problem.errors);
        else setFormError(problem.detail ?? problem.title ?? "Sign in failed.");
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
      <h1 className="mb-1 text-xl font-semibold text-text-primary">Sign in</h1>
      <p className="mb-6 text-sm text-text-secondary">Welcome back to Maxpertise.</p>
      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        {formError ? (
          <p role="alert" className="rounded-md border border-status-error/40 bg-status-error/10 px-3 py-2 text-sm text-status-error">
            {formError}
          </p>
        ) : null}
        <FormErrorSummary errors={fieldErrors} />
        <Field label="Email" name="email" errors={fieldErrors?.email}>
          <input
            id="email"
            name="email"
            type="email"
            required
            autoComplete="email"
            aria-describedby={fieldErrors?.email ? "email-error" : undefined}
            className={inputClassName(Boolean(fieldErrors?.email))}
          />
        </Field>
        <Field label="Password" name="password" errors={fieldErrors?.password}>
          <input
            id="password"
            name="password"
            type="password"
            required
            autoComplete="current-password"
            aria-describedby={fieldErrors?.password ? "password-error" : undefined}
            className={inputClassName(Boolean(fieldErrors?.password))}
          />
        </Field>
        <button
          type="submit"
          disabled={pending}
          className="mt-2 inline-flex items-center justify-center rounded-md bg-brand-primary px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-60"
        >
          {pending ? "Signing in…" : "Sign in"}
        </button>
      </form>
      <p className="mt-6 text-center text-sm text-text-secondary">
        Don&apos;t have a workspace yet?{" "}
        <Link href="/register" className="font-medium text-brand-primary">
          Create one
        </Link>
      </p>
    </Card>
  );
}
