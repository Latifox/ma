import Link from "next/link";

export function FilterTabs({
  basePath,
  paramName,
  options,
  active,
}: {
  basePath: string;
  paramName: string;
  options: Array<{ value: string; label: string }>;
  active?: string;
}) {
  return (
    <div className="flex flex-wrap gap-2" role="tablist" aria-label={paramName}>
      {options.map((opt) => {
        const isActive = (active ?? "") === opt.value;
        const href = opt.value ? `${basePath}?${paramName}=${opt.value}` : basePath;
        return (
          <Link
            key={opt.value || "all"}
            href={href}
            role="tab"
            aria-selected={isActive}
            className={`rounded-full border px-3 py-1 text-sm font-medium transition-colors motion-reduce:transition-none ${
              isActive
                ? "border-brand-primary bg-brand-primary/10 text-brand-primary"
                : "border-border-default text-text-secondary hover:text-text-primary"
            }`}
          >
            {opt.label}
          </Link>
        );
      })}
    </div>
  );
}
