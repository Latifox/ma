import type { ReactNode } from "react";

export function Field({
  label,
  name,
  errors,
  children,
}: {
  label: string;
  name: string;
  errors?: string[];
  children: ReactNode;
}) {
  const errorId = `${name}-error`;
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={name} className="text-sm font-medium text-text-primary">
        {label}
      </label>
      {children}
      {errors && errors.length > 0 ? (
        <p id={errorId} className="text-xs text-status-error">
          {errors[0]}
        </p>
      ) : null}
    </div>
  );
}

export function inputClassName(hasError?: boolean): string {
  return `rounded-md border bg-surface px-3 py-2 text-sm text-text-primary placeholder:text-text-secondary focus:border-brand-primary ${
    hasError ? "border-status-error" : "border-border-default"
  }`;
}

export function FormErrorSummary({ errors }: { errors: Record<string, string[]> | undefined }) {
  const entries = errors ? Object.entries(errors) : [];
  if (entries.length === 0) return null;
  return (
    <div
      role="alert"
      className="flex flex-col gap-1 rounded-md border border-status-error/40 bg-status-error/10 px-3 py-2 text-sm text-status-error"
    >
      <p className="font-medium">Please fix the following:</p>
      <ul className="list-inside list-disc">
        {entries.map(([field, messages]) => (
          <li key={field}>
            <a href={`#${field}`} className="underline">
              {field}
            </a>
            : {messages[0]}
          </li>
        ))}
      </ul>
    </div>
  );
}
