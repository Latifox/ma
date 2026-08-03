import type { LucideIcon } from "lucide-react";
import Link from "next/link";

export function EmptyState({
  Icon,
  title,
  description,
  actionHref,
  actionLabel,
}: {
  Icon: LucideIcon;
  title: string;
  description: string;
  actionHref?: string;
  actionLabel?: string;
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-border-default bg-surface px-6 py-12 text-center">
      <Icon size={28} className="text-text-secondary" aria-hidden />
      <p className="text-base font-medium text-text-primary">{title}</p>
      <p className="max-w-sm text-sm text-text-secondary">{description}</p>
      {actionHref && actionLabel ? (
        <Link
          href={actionHref}
          className="mt-2 inline-flex items-center rounded-md bg-brand-primary px-4 py-2 text-sm font-medium text-white hover:opacity-90"
        >
          {actionLabel}
        </Link>
      ) : null}
    </div>
  );
}
