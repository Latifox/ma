import { describe, it, expect } from "vitest";
import { buildCursorPage, parsePagination, DEFAULT_PAGE_LIMIT, MAX_PAGE_LIMIT } from "@/lib/api/pagination";

describe("buildCursorPage", () => {
  it("returns nextCursor=null when there is no extra row", () => {
    const rows = [{ id: "a" }, { id: "b" }];
    const page = buildCursorPage(rows, 2);
    expect(page.data).toHaveLength(2);
    expect(page.nextCursor).toBeNull();
  });

  it("trims the lookahead row and returns its predecessor's id as the cursor", () => {
    const rows = [{ id: "a" }, { id: "b" }, { id: "c" }];
    const page = buildCursorPage(rows, 2);
    expect(page.data.map((r) => r.id)).toEqual(["a", "b"]);
    expect(page.nextCursor).toBe("b");
  });
});

describe("parsePagination", () => {
  it("defaults to DEFAULT_PAGE_LIMIT with no cursor", () => {
    const { cursor, limit } = parsePagination(new URLSearchParams());
    expect(cursor).toBeUndefined();
    expect(limit).toBe(DEFAULT_PAGE_LIMIT);
  });

  it("clamps limit to MAX_PAGE_LIMIT", () => {
    const { limit } = parsePagination(new URLSearchParams("limit=99999"));
    expect(limit).toBe(MAX_PAGE_LIMIT);
  });

  it("clamps limit to a minimum of 1", () => {
    const { limit } = parsePagination(new URLSearchParams("limit=0"));
    expect(limit).toBe(1);
  });

  it("falls back to the default for a non-numeric limit", () => {
    const { limit } = parsePagination(new URLSearchParams("limit=not-a-number"));
    expect(limit).toBe(DEFAULT_PAGE_LIMIT);
  });

  it("passes through an explicit cursor", () => {
    const { cursor } = parsePagination(new URLSearchParams("cursor=abc-123"));
    expect(cursor).toBe("abc-123");
  });
});
