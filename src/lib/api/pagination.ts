// Cursor pagination shared by every /api/v1/* collection GET (architecture
// doc §9: "Collection reads use cursor pagination"). The cursor is the
// base64url-encoded id of the last row of the previous page; callers pass
// `?cursor=<id>&limit=<n>`. Rows are always ordered by `createdAt desc, id
// desc` so the cursor stays stable even when two rows share a timestamp.

export const DEFAULT_PAGE_LIMIT = 25;
export const MAX_PAGE_LIMIT = 100;

export function parsePagination(searchParams: URLSearchParams): { cursor?: string; limit: number } {
  const rawLimit = searchParams.get("limit");
  const parsedLimit = rawLimit ? Number.parseInt(rawLimit, 10) : DEFAULT_PAGE_LIMIT;
  const limit = Number.isFinite(parsedLimit)
    ? Math.min(Math.max(parsedLimit, 1), MAX_PAGE_LIMIT)
    : DEFAULT_PAGE_LIMIT;

  const cursor = searchParams.get("cursor") ?? undefined;
  return { cursor, limit };
}

export interface CursorPage<T> {
  data: T[];
  nextCursor: string | null;
}

/**
 * Given `limit + 1` rows fetched in id-desc order, split off the extra row
 * and turn it into the next cursor.
 */
export function buildCursorPage<T extends { id: string }>(rows: T[], limit: number): CursorPage<T> {
  const hasMore = rows.length > limit;
  const data = hasMore ? rows.slice(0, limit) : rows;
  const nextCursor = hasMore ? data[data.length - 1]!.id : null;
  return { data, nextCursor };
}
