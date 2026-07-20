// RFC 9457 "Problem Details for HTTP APIs" error format, used by every
// /api/v1/* route per the architecture doc §9 API contract.

export interface ProblemDetails {
  type: string;
  title: string;
  status: number;
  detail?: string;
  instance?: string;
  errors?: Record<string, string[]>;
}

const BASE_TYPE_URL = "https://maxpertise.dev/problems";

export function problem(
  status: number,
  title: string,
  opts: { type?: string; detail?: string; instance?: string; errors?: Record<string, string[]> } = {}
): Response {
  const body: ProblemDetails = {
    type: opts.type ?? `${BASE_TYPE_URL}/${status}`,
    title,
    status,
    ...(opts.detail ? { detail: opts.detail } : {}),
    ...(opts.instance ? { instance: opts.instance } : {}),
    ...(opts.errors ? { errors: opts.errors } : {}),
  };
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/problem+json" },
  });
}

export const Problems = {
  unauthenticated: (detail?: string) =>
    problem(401, "Unauthenticated", { type: `${BASE_TYPE_URL}/unauthenticated`, detail }),
  forbidden: (detail?: string) =>
    problem(403, "Forbidden", { type: `${BASE_TYPE_URL}/forbidden`, detail }),
  notFound: (detail?: string) =>
    problem(404, "Not Found", { type: `${BASE_TYPE_URL}/not-found`, detail }),
  conflict: (detail?: string) =>
    problem(409, "Conflict", { type: `${BASE_TYPE_URL}/conflict`, detail }),
  validation: (errors: Record<string, string[]>, detail = "Request validation failed") =>
    problem(422, "Unprocessable Entity", {
      type: `${BASE_TYPE_URL}/validation-error`,
      detail,
      errors,
    }),
  idempotencyKeyReused: (detail?: string) =>
    problem(422, "Idempotency-Key reused with a different request body", {
      type: `${BASE_TYPE_URL}/idempotency-key-conflict`,
      detail,
    }),
  internal: (detail?: string) =>
    problem(500, "Internal Server Error", { type: `${BASE_TYPE_URL}/internal`, detail }),
};
