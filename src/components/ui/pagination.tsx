import Link from "next/link";

// Forward-only cursor pagination controls (matches the API contract's
// cursor pagination: no total count / offset is available to compute a
// "previous" page from). A "Start over" link is the escape hatch back to
// page one.
export function CursorPagination({
  basePath,
  currentParams,
  nextCursor,
  onFirstPage,
}: {
  basePath: string;
  currentParams: Record<string, string | undefined>;
  nextCursor: string | null;
  onFirstPage: boolean;
}) {
  if (!nextCursor && onFirstPage) return null;

  const nextParams = new URLSearchParams(
    Object.entries(currentParams).filter((entry): entry is [string, string] => Boolean(entry[1]))
  );
  if (nextCursor) nextParams.set("cursor", nextCursor);

  const firstParams = new URLSearchParams(
    Object.entries(currentParams).filter((entry): entry is [string, string] => Boolean(entry[1]) && entry[0] !== "cursor")
  );

  return (
    <div className="flex items-center justify-between border-t border-border-default pt-3 text-sm">
      <Link
        href={onFirstPage ? "#" : `${basePath}?${firstParams.toString()}`}
        aria-disabled={onFirstPage}
        className={onFirstPage ? "pointer-events-none text-text-secondary/50" : "font-medium text-brand-primary"}
      >
        Start over
      </Link>
      <Link
        href={nextCursor ? `${basePath}?${nextParams.toString()}` : "#"}
        aria-disabled={!nextCursor}
        className={!nextCursor ? "pointer-events-none text-text-secondary/50" : "font-medium text-brand-primary"}
      >
        Next page →
      </Link>
    </div>
  );
}
