import type { ReactNode } from "react";

export function Card({
  children,
  className = "",
  raised = true,
}: {
  children: ReactNode;
  className?: string;
  raised?: boolean;
}) {
  return (
    <div
      className={`rounded-lg border border-border-default bg-surface p-6 max-sm:p-4 ${
        raised ? "shadow-sm" : ""
      } ${className}`}
    >
      {children}
    </div>
  );
}

export function CardHeader({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-2">
      <h2 className="text-lg font-semibold text-text-primary">{title}</h2>
      {action}
    </div>
  );
}
