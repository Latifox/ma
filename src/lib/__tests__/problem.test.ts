import { describe, it, expect } from "vitest";
import { Problems, problem } from "@/lib/api/problem";

describe("RFC 9457 problem responses", () => {
  it("sets the problem+json content type and status", async () => {
    const res = Problems.notFound("Incident not found.");
    expect(res.status).toBe(404);
    expect(res.headers.get("Content-Type")).toBe("application/problem+json");
    const body = await res.json();
    expect(body).toMatchObject({ title: "Not Found", status: 404, detail: "Incident not found." });
  });

  it("includes a field-level errors map for validation problems", async () => {
    const res = Problems.validation({ email: ["must be a valid email"] });
    expect(res.status).toBe(422);
    const body = await res.json();
    expect(body.errors).toEqual({ email: ["must be a valid email"] });
  });

  it("generic problem() defaults the type to the base problems namespace", async () => {
    const res = problem(418, "I'm a teapot");
    const body = await res.json();
    expect(body.type).toBe("https://maxpertise.dev/problems/418");
  });
});
