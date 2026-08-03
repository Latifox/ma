import type { ReactNode } from "react";
import Link from "next/link";

export function KpiCard({
  label,
  value,
  href,
  tone = "neutral",
}: {
  label: string;
  value: ReactNode;
  href?: string;
  tone?: "neutral" | "critical";
}) {
  const content = (
    <div className="rounded-lg border border-border-default bg-surface p-6 shadow-sm max-sm:p-4">
      <p className="text-sm text-text-secondary">{label}</p>
      <p
        className={`mt-2 text-3xl font-semibold ${
          tone === "critical" ? "text-severity-critical" : "text-text-primary"
        }`}
      >
        {value}
      </p>
    </div>
  );

  if (!href) return content;
  return (
    <Link href={href} className="block transition-colors motion-reduce:transition-none hover:border-brand-primary">
      {content}
    </Link>
  );
}
