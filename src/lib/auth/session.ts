import { randomBytes, createHash } from "node:crypto";

export const SESSION_COOKIE = "mx_session";
export const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12h

export function generateSessionToken(): string {
  return randomBytes(32).toString("base64url");
}

// Sessions store only a hash of the token (never the raw value) so a
// database read can't be turned into a usable session by itself.
export function hashSessionToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
